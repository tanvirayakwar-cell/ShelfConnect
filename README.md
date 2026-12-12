# ShelfConnect

**An AI-assisted marketplace that connects local shopkeepers with the customers on their street.**

ShelfConnect is a web application built to make neighbourhood shops discoverable and easier to run. Customers get one place to find what nearby shops actually stock; shopkeepers get a workspace for their inventory, pricing and customer requests without giving up control of their business.

This repository contains a working React front end with live account registration, sign-in and role-based routing backed by Supabase. Shop listings, inventory and ordering are partially scaffolded and clearly marked as unfinished throughout the UI.

---

## The Problem

Local shopkeepers know their customers by name and their stock by heart, but they are largely invisible online. A customer looking for a specific item has no way to check whether the shop two streets away has it — so they either call around, walk there and hope, or drive to a large retailer instead.

At the same time, the shopkeeper is running inventory, pricing and customer requests out of notebooks and memory. The tools that large retailers take for granted are either too expensive, too complicated, or designed for businesses that look nothing like a corner shop.

The result is a double loss: customers waste trips, and local shops lose sales to businesses that are simply easier to find.

## Our Solution

ShelfConnect closes that gap from both directions in one shared platform.

**For customers**, it is a local-first discovery layer. Instead of searching the open internet and hoping for a nearby result, customers see the shops around them and what those shops stock. The intent is that a corner shop becomes as easy to check as a big retailer's website.

**For shopkeepers**, it is a single workspace. Inventory, pricing and incoming customer requests live in one place instead of being scattered across notebooks and messaging apps. Suggestions assist the shopkeeper's judgement — they do not replace it, and the shopkeeper stays in control of prices and stock.

The platform is deliberately built around a role split: an account is either a **customer** or a **shopkeeper**, and each lands in a different part of the app after signing in.

---

## Features That Are Actually Implemented

Everything listed in this section is working code in this repository. Items that are only planned are listed separately, below.

### Accounts and authentication

- **Customer registration** — name, email, optional phone, password with confirmation, validated in the browser before submission.
- **Shopkeeper registration** — the same form with an explicit account-type choice, so a shopkeeper account is created deliberately rather than inferred.
- **Sign in / sign out** — email and password authentication through Supabase Auth. Logout is available from the signed-in header on both the customer and shopkeeper screens.
- **Email confirmation support** — when Supabase requires the address to be confirmed, the app shows a dedicated "check your inbox" screen instead of pretending the account is active.

### Profiles

- A row is created in the **`profiles`** table for every signed-in user, holding full name, email, phone and role.
- Profile creation is idempotent: it reads the row first, inserts only when it is missing, tolerates a duplicate-key result (for example from a database trigger), and reads the row back. It runs on every auth state change, so an account that needed email confirmation still gets its profile on first sign-in.

### Role-based routing

- After authentication, the app routes by the stored role: customers go to the **customer marketplace**, shopkeepers go to the **shopkeeper dashboard**.
- The loading state deliberately waits for both the session *and* the profile before rendering, so a shopkeeper never briefly sees the customer marketplace while their role is still loading.

### Loading states and error handling

- Full-screen session check on first load.
- Per-form submitting states with disabled buttons and spinners.
- Field-level validation messages plus a form-level alert for anything the server rejects.
- Supabase error messages are translated into readable sentences (wrong password, unconfirmed email, duplicate account, weak password, rate limiting, network failure).

### Customer marketplace

- Reads the **`shops`** table directly from Supabase and renders whatever is really there, with a loading state and an honest empty state when the table has no rows. No sample or placeholder shops are invented.

### Shopkeeper dashboard

- Displays the signed-in shopkeeper's real profile row: full name, email, phone, account type and member-since date.
- The shop tools that are not built yet are shown in a panel explicitly labelled **"Not built yet"**, so the dashboard never implies working inventory or pricing.

### Connection diagnostics

- A credential-free connectivity check (`npm run test:supabase`) that verifies the project URL resolves and the publishable key is accepted by both the Auth and REST endpoints.
- It prints only the project host and the *type* of key — never the key itself — and exits non-zero when the connection fails.

### Marketing landing page

- Responsive single-page landing site: sticky navbar with mobile menu, hero, four feature cards, a three-step "how it works" section, an about section, a call-to-action band and a footer.
- The hero preview card and the call-to-action copy state plainly that shop listings, inventory and ordering are still being built.

---

## Not Built Yet

Listed here so the repository is not mistaken for a finished marketplace:

- **Product search and discovery** — no search query runs against the `products` table yet.
- **Inventory management** — no create, edit or delete for products or stock levels.
- **AI price suggestions** — no AI model, API or pricing service is integrated. The feature card on the landing page describes intended behaviour only.
- **Ordering and reservations** — the `orders` and `order_items` tables exist, but no UI reads or writes them.
- **Shop profile management** — a shopkeeper cannot yet create or edit their own shop row from the UI.
- **AI-powered anything** — the project describes itself as AI-assisted, but no AI integration exists in the code today.
- **Client-side routing** — the app switches views with React state in `App.jsx` rather than a router such as React Router. URLs are not shareable or bookmarkable.
- **Tests** — there is no automated test suite beyond the connection check script.
- **Admin, moderation and payments** — none exist.

---

## Technologies Used

| Layer | Technology | Version |
| --- | --- | --- |
| UI library | React | 19.3 |
| Build tool / dev server | Vite | 8.4 |
| Styling | Tailwind CSS (v4, via the Vite plugin) | 4.3 |
| Backend, auth and database | Supabase (`@supabase/supabase-js`) | 2.120 |
| Language | JavaScript (ES modules, JSX) | — |
| Runtime | Node.js 20.19+ or 22.12+ | — |

No router, state-management library or UI component kit is used. Styling is Tailwind utility classes written directly in the components.

---

## Project Structure

```text
ShelfConnect/
├── index.html                      HTML entry point; mounts the React app
├── package.json                    Dependencies and npm scripts
├── vite.config.js                  Vite config: React + Tailwind plugins
├── .env.example                    Template for the Supabase environment variables
├── .gitignore                      Ignores node_modules, dist and .env
├── public/
│   └── shelfconnect.svg            Favicon / logo mark
├── scripts/
│   └── test-supabase-connection.mjs   Terminal connectivity check
└── src/
    ├── main.jsx                    React root; imports the global stylesheet
    ├── App.jsx                     Landing page sections + view switching + role routing
    ├── index.css                   Tailwind import and base styles
    ├── components/
    │   ├── AppHeader.jsx           Signed-in header with logo and Logout
    │   ├── AuthLayout.jsx          Shared shell for the login and register screens
    │   ├── AuthProvider.jsx        Session + profile context, useAuth() hook
    │   ├── FormBits.jsx            Field, Alert, Spinner, SubmitButton
    │   └── Logo.jsx                The ShelfConnect wordmark, shared everywhere
    ├── pages/
    │   ├── Login.jsx               Sign-in screen
    │   ├── Register.jsx            Registration screen for both account types
    │   ├── CustomerMarketplace.jsx Customer landing view; reads the shops table
    │   └── ShopkeeperDashboard.jsx Shopkeeper landing view; shows the real profile
    └── services/
        ├── supabaseClient.js       Creates the Supabase client from env variables
        ├── supabaseConnection.js   Read-only connectivity and config validation
        └── auth.js                 signUp, signIn, signOut, ensureProfile, helpers
```

---

## Installation and Local Setup

### Prerequisites

- **Node.js 20.19 or newer** (or 22.12+). Check with `node --version`.
- **npm**, which ships with Node.
- A **Supabase project** with the `profiles` and `shops` tables created (see the next section).

### 1. Install dependencies

```bash
npm install
```

### 2. Create your environment file

Copy the template and fill in your own project values:

```bash
# macOS / Linux
cp .env.example .env

# Windows (Command Prompt)
copy .env.example .env
```

### 3. Start the development server

```bash
npm run dev
```

Vite prints a local URL, usually `http://localhost:5173`. Open it in your browser.

### 4. Create a production build

```bash
npm run build
```

The optimised output is written to `dist/`.

---

## Supabase Environment Variable Setup

The application reads exactly two variables, both from `.env` at the project root. Vite only exposes variables prefixed with `VITE_` to browser code, which is why both names start that way.

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_ANON_KEY
```

Both values come from your Supabase dashboard under **Project Settings → API**.

| Variable | What to put in it |
| --- | --- |
| `VITE_SUPABASE_URL` | Your **bare** project URL, e.g. `https://YOUR_PROJECT_REF.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | Your **publishable** (anon) key |

**Use the bare project URL.** Do not paste the REST endpoint with `/rest/v1/` on the end. The client appends its own API paths, so a suffix produces malformed requests such as `/rest/v1/auth/v1/token`. `src/services/supabaseConnection.js` strips a stray suffix as a safety net, but the clean value is what belongs in `.env`.

**Only the publishable / anon key belongs in this file.** It is designed to be public, because Row Level Security decides what each signed-in user can read and write. The `service_role` or secret key bypasses RLS and must never appear in a browser application.

`.env` is already listed in `.gitignore`. Never commit it.

### Verifying the connection

```bash
npm run test:supabase
```

This probes the Auth health endpoint and a deliberately non-existent table through PostgREST. A successful run reports the project host, the key type and two PASS lines. It never prints the key itself.

### Database expectations

The application uses these tables:

| Table | Used by the app for |
| --- | --- |
| `profiles` | Reading and creating the signed-in user's profile row |
| `shops` | Reading the shop list on the customer marketplace |

The `products`, `orders` and `order_items` tables exist in the database and have relationships defined, but no current UI reads or writes them.

**Row Level Security is enabled and relied upon.** The application never disables it, never uses a secret key, and never contains hardcoded credentials. If registration fails with a `42501` policy error on insert, the missing piece is an `INSERT` policy on `profiles` for authenticated users.

---

## How to Run the Project Locally

```bash
npm install          # install dependencies
copy .env.example .env   # then fill in your Supabase values
npm run dev          # start the dev server with hot reload
```

Then open the URL Vite prints, typically `http://localhost:5173`.

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the Vite dev server with hot module reloading |
| `npm run build` | Produces an optimised production build in `dist/` |
| `npm run preview` | Serves the built `dist/` folder locally for a final check |
| `npm run test:supabase` | Checks that Supabase is reachable and the key is accepted |

To try the app, register an account and choose **I am a customer** or **I run a shop**. Depending on that choice you will land in the customer marketplace or the shopkeeper dashboard. If your Supabase project requires email confirmation, you will be asked to confirm your address before signing in.

---

## Current Development Status

**Stage:** functional foundation. Authentication, profiles and role-based routing are complete and verified. The marketplace and shopkeeping tools are deliberately stubs with honest empty states.

**Verified in this repository:**

- Production build completes without errors (`npm run build`).
- Supabase connectivity check passes against a live project.
- Unauthenticated inserts into `profiles` are rejected with a `42501` Row Level Security error, confirming RLS is enforcing.
- Invalid credentials are rejected by Supabase Auth as expected.

**Not verified end-to-end:** a full registration flow with a real email account, including the authenticated insert into `profiles`. This depends on the `INSERT` policy configured in your Supabase project.

### Future Improvements

1. **Client-side routing** — move from state-based view switching to React Router so URLs are shareable and the browser back button works.
2. **Shop profile management** — let a shopkeeper create and edit their own row in `shops` from the dashboard.
3. **Inventory CRUD** — full create, read, update and delete for products and stock levels.
4. **Product search** — query the `products` table across shops, with plain-language matching.
5. **Ordering flow** — write `orders` and `order_items` from a customer reservation, and give shopkeepers a request queue.
6. **Price suggestions** — an actual pricing service behind the existing UI concept, using comparable local items.
7. **Profile editing** — allow a user to update their name and phone number.
8. **Automated tests** — unit and integration coverage for the auth helpers and the routing rules.
9. **Accessibility and UX polish** — audit focus states, keyboard navigation and screen-reader labels across the signed-in screens.

---

## Security Notes

- Credentials live in `.env`, which is git-ignored. No key, password or URL is hardcoded in the source.
- Only the publishable (anon) key is used. The secret / `service_role` key is never referenced.
- Row Level Security is enabled and is the mechanism that protects data; the application does not disable or work around it.
- The connectivity script reports the project host and key *type* only, never the key value.
- Authentication is handled entirely by Supabase Auth. Passwords are never stored or inspected by this application.

---

## License

No license has been declared for this project.
