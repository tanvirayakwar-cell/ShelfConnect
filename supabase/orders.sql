-- ============================================================================
--  ShelfConnect — ordering migration
-- ============================================================================
--  Run this ONCE in Supabase → SQL Editor → New query → Run.
--  It is idempotent: re-running it is safe and changes nothing twice.
--
--  The `orders` and `order_items` tables already exist in this project. This
--  file does NOT recreate them. It adds only what the ordering feature needs:
--
--    1. customer snapshot columns on `orders`, so a shopkeeper can see who
--       ordered without needing read access to other people's `profiles` rows
--    2. a fixed set of order statuses
--    3. Row Level Security policies (customers: own orders, shopkeepers: own
--       shop's orders)
--    4. `place_order(...)` — one transaction: validate stock, write the order,
--       decrement stock. Two customers cannot buy the same last unit.
--    5. `set_order_status(...)` — shopkeeper only, restores stock on cancel and
--       refuses to move a cancelled order back into play.
--
--  Nothing here disables RLS and nothing here needs a service-role key.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Customer snapshot columns
-- ----------------------------------------------------------------------------
--  An order records who placed it at the time it was placed. Reading the
--  customer's profile at display time would depend on `profiles` RLS letting a
--  shopkeeper read a stranger's row, which it correctly does not.
alter table public.orders add column if not exists customer_name  text;
alter table public.orders add column if not exists customer_email text;
alter table public.orders add column if not exists customer_phone text;

-- A pickup order has no delivery address. Guarantee that is allowed.
alter table public.orders alter column delivery_address drop not null;

-- Guarantee the generated values place_order relies on. Each of these is the
-- standard default, so re-running changes nothing, but it removes any chance of
-- a NOT NULL insert failing because the column was created without one.
alter table public.orders      alter column id         set default gen_random_uuid();
alter table public.order_items alter column id         set default gen_random_uuid();
alter table public.orders      alter column created_at set default now();

-- ----------------------------------------------------------------------------
-- 2. Status
-- ----------------------------------------------------------------------------
update public.orders set status = 'Pending' where status is null;

alter table public.orders alter column status set default 'Pending';
alter table public.orders alter column status set not null;

-- NOT VALID so any pre-existing row cannot make this migration fail; every new
-- or updated row is still checked.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'orders_status_check'
      and conrelid = 'public.orders'::regclass
  ) then
    alter table public.orders
      add constraint orders_status_check
      check (status in ('Pending', 'Accepted', 'Completed', 'Cancelled'))
      not valid;
  end if;
end $$;

create index if not exists orders_customer_id_idx on public.orders (customer_id);
create index if not exists orders_shop_id_idx     on public.orders (shop_id);
create index if not exists order_items_order_idx  on public.order_items (order_id);

-- ----------------------------------------------------------------------------
-- 3. Row Level Security
-- ----------------------------------------------------------------------------
alter table public.orders      enable row level security;
alter table public.order_items enable row level security;

-- Customers see only their own orders.
drop policy if exists orders_select_customer on public.orders;
create policy orders_select_customer on public.orders
  for select to authenticated
  using (customer_id = auth.uid());

-- Shopkeepers see only orders addressed to a shop they own.
drop policy if exists orders_select_shopkeeper on public.orders;
create policy orders_select_shopkeeper on public.orders
  for select to authenticated
  using (
    exists (
      select 1 from public.shops s
      where s.id = orders.shop_id and s.owner_id = auth.uid()
    )
  );

-- A customer may only create an order in their own name.
drop policy if exists orders_insert_customer on public.orders;
create policy orders_insert_customer on public.orders
  for insert to authenticated
  with check (customer_id = auth.uid());

-- A shopkeeper may only change orders belonging to their own shop.
drop policy if exists orders_update_shopkeeper on public.orders;
create policy orders_update_shopkeeper on public.orders
  for update to authenticated
  using (
    exists (
      select 1 from public.shops s
      where s.id = orders.shop_id and s.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.shops s
      where s.id = orders.shop_id and s.owner_id = auth.uid()
    )
  );

-- Order lines are visible only when the parent order is visible to the caller.
drop policy if exists order_items_select on public.order_items;
create policy order_items_select on public.order_items
  for select to authenticated
  using (
    exists (
      select 1 from public.orders o
      where o.id = order_items.order_id
        and (
          o.customer_id = auth.uid()
          or exists (
            select 1 from public.shops s
            where s.id = o.shop_id and s.owner_id = auth.uid()
          )
        )
    )
  );

-- A customer may only add lines to an order that is already theirs.
drop policy if exists order_items_insert_customer on public.order_items;
create policy order_items_insert_customer on public.order_items
  for insert to authenticated
  with check (
    exists (
      select 1 from public.orders o
      where o.id = order_items.order_id and o.customer_id = auth.uid()
    )
  );

-- ----------------------------------------------------------------------------
-- 4. place_order — atomic: validate, insert, decrement
-- ----------------------------------------------------------------------------
--  SECURITY DEFINER is required because the stock decrement is an UPDATE on
--  `products`, and customers must never be granted UPDATE on that table.
--  The function is deliberately narrow: it reads one product, writes one order
--  for auth.uid() only, and can only ever move stock downwards by the quantity
--  it just validated. It grants no general access to anyone.
create or replace function public.place_order(
  p_product_id       uuid,
  p_quantity         integer,
  p_delivery_address text default null
)
returns public.orders
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid     uuid := auth.uid();
  v_product public.products;
  v_profile public.profiles;
  v_order   public.orders;
  v_qty     integer := coalesce(p_quantity, 0);
begin
  if v_uid is null then
    raise exception 'You must be signed in to place an order.'
      using errcode = '28000';
  end if;

  if p_product_id is null then
    raise exception 'That product could not be identified.'
      using errcode = '22023';
  end if;

  if v_qty < 1 then
    raise exception 'Choose a quantity of at least 1.'
      using errcode = '22023';
  end if;

  select * into v_profile from public.profiles where id = v_uid;
  if v_profile.id is null then
    raise exception 'Your profile could not be found, so the order was not saved. Try signing out and back in.'
      using errcode = '23503';
  end if;

  -- Lock the row so two simultaneous orders cannot both pass the stock check.
  select * into v_product from public.products where id = p_product_id for update;
  if v_product.id is null then
    raise exception 'That product no longer exists.'
      using errcode = 'P0002';
  end if;

  if v_product.is_available is false then
    raise exception 'That product is not available right now.'
      using errcode = 'P0001';
  end if;

  if v_product.stock is null or v_product.stock < v_qty then
    raise exception 'Only % left in stock.', coalesce(v_product.stock, 0)
      using errcode = 'P0001';
  end if;

  if v_product.price is null then
    raise exception 'That product has no price set, so it cannot be ordered.'
      using errcode = 'P0001';
  end if;

  insert into public.orders (
    shop_id, customer_id, total_amount, status, delivery_address,
    customer_name, customer_email, customer_phone
  ) values (
    v_product.shop_id,
    v_uid,
    v_product.price * v_qty,
    'Pending',
    nullif(btrim(coalesce(p_delivery_address, '')), ''),
    coalesce(nullif(btrim(coalesce(v_profile.full_name, '')), ''), v_profile.email, 'Customer'),
    v_profile.email,
    v_profile.phone
  )
  returning * into v_order;

  insert into public.order_items (order_id, product_id, quantity, price_at_order)
  values (v_order.id, v_product.id, v_qty, v_product.price);

  update public.products
     set stock        = v_product.stock - v_qty,
         is_available = (v_product.stock - v_qty) > 0
   where id = v_product.id;

  return v_order;
end;
$$;

revoke all on function public.place_order(uuid, integer, text) from public;
grant execute on function public.place_order(uuid, integer, text) to authenticated;

-- ----------------------------------------------------------------------------
-- 5. set_order_status — shopkeeper only, restores stock on cancel
-- ----------------------------------------------------------------------------
create or replace function public.set_order_status(
  p_order_id uuid,
  p_status   text
)
returns public.orders
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid    uuid := auth.uid();
  v_order  public.orders;
  v_status text := initcap(btrim(coalesce(p_status, '')));
  v_item   record;
begin
  if v_uid is null then
    raise exception 'You must be signed in.'
      using errcode = '28000';
  end if;

  if v_status not in ('Pending', 'Accepted', 'Completed', 'Cancelled') then
    raise exception 'Unknown order status.'
      using errcode = '22023';
  end if;

  select o.* into v_order
    from public.orders o
    join public.shops s on s.id = o.shop_id
   where o.id = p_order_id
     and s.owner_id = v_uid
   for update of o;

  if v_order.id is null then
    raise exception 'That order does not belong to your shop.'
      using errcode = '42501';
  end if;

  if v_order.status = v_status then
    return v_order;
  end if;

  if v_order.status = 'Cancelled' then
    raise exception 'A cancelled order cannot be changed.'
      using errcode = 'P0001';
  end if;

  -- Cancelling returns the reserved stock. Stock only ever moves up here, so it
  -- cannot go negative.
  if v_status = 'Cancelled' then
    for v_item in
      select product_id, quantity from public.order_items where order_id = v_order.id
    loop
      update public.products
         set stock        = coalesce(stock, 0) + v_item.quantity,
             is_available = true
       where id = v_item.product_id;
    end loop;
  end if;

  update public.orders
     set status = v_status
   where id = v_order.id
  returning * into v_order;

  return v_order;
end;
$$;

revoke all on function public.set_order_status(uuid, text) from public;
grant execute on function public.set_order_status(uuid, text) to authenticated;

-- ----------------------------------------------------------------------------
-- 6. Make PostgREST see the new columns and functions immediately
-- ----------------------------------------------------------------------------
notify pgrst, 'reload schema';

-- ============================================================================
--  Done. Verify with:
--    select column_name, data_type from information_schema.columns
--    where table_name = 'orders' order by ordinal_position;
-- ============================================================================
