import Logo from './Logo.jsx'

/**
 * The two-column shell used by the Login and Register screens.
 *
 * On small screens the gradient panel is dropped and only the form shows, so
 * nothing important is pushed below the fold on a phone.
 */
export default function AuthLayout({ eyebrow, title, description, children, footer }) {
  return (
    <div className="min-h-screen bg-white text-slate-900 antialiased">
      <div className="mx-auto grid min-h-screen max-w-6xl items-stretch gap-0 px-5 sm:px-8 lg:grid-cols-2 lg:gap-16 lg:py-10">
        {/* Brand panel - decorative, hidden on mobile */}
        <aside className="relative hidden overflow-hidden rounded-3xl bg-linear-to-br from-blue-600 via-violet-600 to-orange-500 p-10 text-white shadow-2xl shadow-violet-600/25 lg:flex lg:flex-col lg:justify-between">
          <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full bg-white/15 blur-2xl" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-20 -left-10 size-64 rounded-full bg-white/10 blur-2xl" />

          <div className="relative">
            <span className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight">
              <span className="grid size-9 place-items-center rounded-xl bg-white/20">
                <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M4 7h16M4 12h16M4 17h9" />
                  <circle cx="18" cy="17" r="1.6" fill="currentColor" stroke="none" />
                </svg>
              </span>
              ShelfConnect
            </span>
          </div>

          <div className="relative">
            <p className="text-2xl font-bold leading-snug">
              Your local shops, just a click away.
            </p>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/85">
              One account to discover what is on the shelves around the corner, or
              to run your own shop&apos;s inventory, pricing and customer requests.
            </p>
          </div>

          <p className="relative text-xs font-medium text-white/70">
            Neighbourhood shops, modern tools.
          </p>
        </aside>

        {/* Form panel */}
        <main className="flex flex-col justify-center py-12 lg:py-0">
          <div className="mx-auto w-full max-w-md">
            <div className="lg:hidden">
              <Logo href={null} />
            </div>

            {eyebrow && (
              <span className="mt-8 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3.5 py-1.5 text-xs font-semibold text-blue-700 lg:mt-0">
                <span className="size-1.5 rounded-full bg-blue-600" />
                {eyebrow}
              </span>
            )}

            <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              {title}
            </h1>
            {description && (
              <p className="mt-3 text-sm leading-relaxed text-slate-600">{description}</p>
            )}

            <div className="mt-8">{children}</div>

            {footer && <div className="mt-6 text-sm text-slate-600">{footer}</div>}
          </div>
        </main>
      </div>
    </div>
  )
}
