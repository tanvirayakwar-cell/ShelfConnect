import { useState } from 'react'
import Logo from './components/Logo.jsx'
import { AuthProvider, useAuth } from './components/AuthProvider.jsx'
import { Spinner } from './components/FormBits.jsx'
import { ROLES, destinationFor } from './services/auth.js'
import Login from './pages/Login.jsx'
import Register from './pages/Register.jsx'
import ForgotPassword from './pages/ForgotPassword.jsx'
import ResetPassword from './pages/ResetPassword.jsx'
import CustomerMarketplace from './pages/CustomerMarketplace.jsx'
import ShopkeeperDashboard from './pages/ShopkeeperDashboard.jsx'

/* ------------------------------------------------------------------ */
/* Icons                                                               */
/* ------------------------------------------------------------------ */

function IconSearch(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  )
}

function IconBox(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M3 8.5 12 3l9 5.5v7L12 21l-9-5.5z" />
      <path d="M3 8.5 12 14l9-5.5M12 14v7" />
    </svg>
  )
}

function IconSpark(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8" />
    </svg>
  )
}

function IconBag(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M6 8h12l-1 12H7L6 8z" />
      <path d="M9 8V6a3 3 0 0 1 6 0v2" />
    </svg>
  )
}

function IconArrow(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  )
}

function IconMenu(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  )
}

function IconClose(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  )
}

/* ------------------------------------------------------------------ */
/* Content                                                             */
/* ------------------------------------------------------------------ */

const NAV_LINKS = [
  { label: 'Home', href: '#home' },
  { label: 'Features', href: '#features' },
  { label: 'About', href: '#about' },
]

const FEATURES = [
  {
    title: 'Smart Product Discovery',
    description:
      'Describe what you need in everyday words. ShelfConnect matches that against what nearby shops actually stock, so you stop calling around.',
    icon: IconSearch,
    iconClass: 'text-blue-600',
    iconBg: 'bg-blue-50 ring-blue-100',
    hover: 'hover:border-blue-200',
  },
  {
    title: 'Inventory Management',
    description:
      'Shopkeepers keep one live view of what is on the shelf, what is running low and what needs reordering, instead of juggling notebooks.',
    icon: IconBox,
    iconClass: 'text-violet-600',
    iconBg: 'bg-violet-50 ring-violet-100',
    hover: 'hover:border-violet-200',
  },
  {
    title: 'AI Price Suggestions',
    description:
      'Get a suggested price band for each product based on local demand and comparable items, so pricing decisions take minutes, not guesswork.',
    icon: IconSpark,
    iconClass: 'text-orange-600',
    iconBg: 'bg-orange-50 ring-orange-100',
    hover: 'hover:border-orange-200',
  },
  {
    title: 'Easy Ordering',
    description:
      'Customers reserve or request an item from the shop in a few taps, and shopkeepers see every request in one queue.',
    icon: IconBag,
    iconClass: 'text-blue-600',
    iconBg: 'bg-blue-50 ring-blue-100',
    hover: 'hover:border-blue-200',
  },
]

const STEPS = [
  {
    number: '01',
    title: 'Tell us what you need',
    description:
      'Search for a product in plain language, or browse the shops in your neighbourhood.',
  },
  {
    number: '02',
    title: 'ShelfConnect finds the match',
    description:
      'We look across participating shopkeepers to see who has it in stock, and at what price.',
  },
  {
    number: '03',
    title: 'Reserve and pick it up',
    description:
      'Send your request to the shop and collect it locally. No delivery detours, no wasted trips.',
  },
]

/* ------------------------------------------------------------------ */
/* Sections                                                            */
/* ------------------------------------------------------------------ */

function Navbar({ onLogin, onRegister, onJoinShopkeeper }) {
  const [open, setOpen] = useState(false)

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/70 bg-white/85 backdrop-blur-md">
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8" aria-label="Main">
        <Logo />

        <ul className="hidden items-center gap-8 md:flex">
          {NAV_LINKS.map((link) => (
            <li key={link.label}>
              <a
                href={link.href}
                className="text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
              >
                {link.label}
              </a>
            </li>
          ))}
        </ul>

        <div className="hidden items-center gap-2 md:flex">
          <button
            type="button"
            onClick={onLogin}
            className="rounded-full px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            Login
          </button>
          <button
            type="button"
            onClick={onRegister}
            className="rounded-full bg-linear-to-r from-blue-600 to-violet-600 px-4 py-2 text-sm font-semibold text-white shadow-md shadow-violet-600/20 transition hover:shadow-lg hover:shadow-violet-600/30"
          >
            Get Started
          </button>
        </div>

        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
          className="grid size-10 place-items-center rounded-xl border border-slate-200 text-slate-700 transition-colors hover:bg-slate-50 md:hidden"
        >
          {open ? <IconClose className="size-5" /> : <IconMenu className="size-5" />}
        </button>
      </nav>

      {open && (
        <div id="mobile-menu" className="border-t border-slate-200/70 bg-white px-5 pb-5 pt-3 md:hidden">
          <ul className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => (
              <li key={link.label}>
                <a
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className="block rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                onLogin()
              }}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                onRegister()
              }}
              className="rounded-xl bg-linear-to-r from-blue-600 to-violet-600 px-4 py-2.5 text-center text-sm font-semibold text-white shadow-md shadow-violet-600/20"
            >
              Get Started
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                onJoinShopkeeper()
              }}
              className="rounded-xl px-4 py-2 text-center text-xs font-semibold text-slate-500 hover:text-slate-700"
            >
              Join as a Shopkeeper
            </button>
          </div>
        </div>
      )}
    </header>
  )
}

function Hero({ onExploreShops, onJoinShopkeeper }) {
  return (
    <section id="home" className="relative overflow-hidden scroll-mt-20">
      {/* Decorative background */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-32 left-1/2 size-[34rem] -translate-x-1/2 rounded-full bg-blue-500/10 blur-3xl" />
        <div className="absolute -left-24 top-24 size-80 rounded-full bg-violet-500/10 blur-3xl" />
        <div className="absolute -right-24 top-40 size-80 rounded-full bg-orange-400/10 blur-3xl" />
      </div>

      <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 pb-20 pt-16 sm:px-8 sm:pt-20 lg:grid-cols-[1.05fr_0.95fr] lg:pb-28 lg:pt-24">
        <div className="text-center lg:text-left">
          <span className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3.5 py-1.5 text-xs font-semibold text-blue-700">
            <span className="size-1.5 rounded-full bg-blue-600" />
            AI-powered local marketplace
          </span>

          <h1 className="mt-6 text-4xl font-extrabold leading-[1.1] tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
            Your Local Shops,{' '}
            <span className="bg-linear-to-r from-blue-600 via-violet-600 to-orange-500 bg-clip-text text-transparent">
              Just a Click Away
            </span>
          </h1>

          <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg lg:mx-0">
            ShelfConnect helps customers find what they need in the shops around
            the corner instead of driving across town. For shopkeepers, it brings
            inventory, pricing and customer requests into one simple workspace, so
            running the business takes less time and guesswork.
          </p>

          <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:justify-center lg:justify-start">
            <button
              type="button"
              onClick={onExploreShops}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-linear-to-r from-blue-600 to-violet-600 px-7 py-3.5 text-sm font-semibold text-white shadow-lg shadow-violet-600/25 transition hover:-translate-y-0.5 hover:shadow-xl hover:shadow-violet-600/30"
            >
              Explore Shops
              <IconArrow className="size-4" />
            </button>
            <button
              type="button"
              onClick={onJoinShopkeeper}
              className="inline-flex items-center justify-center rounded-full border border-slate-300 bg-white px-7 py-3.5 text-sm font-semibold text-slate-800 transition hover:-translate-y-0.5 hover:border-slate-400 hover:shadow-md"
            >
              Join as a Shopkeeper
            </button>
          </div>

          <p className="mt-6 text-xs text-slate-500">
            Built for neighbourhood shops. No commission games, no hidden fees.
          </p>
        </div>

        {/* Preview card */}
        <div className="relative mx-auto w-full max-w-md lg:max-w-none">
          <div aria-hidden="true" className="absolute -inset-4 -z-10 rounded-[2rem] bg-linear-to-tr from-blue-500/15 via-violet-500/15 to-orange-400/15 blur-2xl" />

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl shadow-slate-900/10">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="grid size-8 place-items-center rounded-lg bg-linear-to-br from-blue-600 to-violet-600">
                  <svg viewBox="0 0 24 24" className="size-4 text-white" fill="none"
                    stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                    <path d="M4 7h16M4 12h16M4 17h9" />
                  </svg>
                </span>
                <span className="text-sm font-semibold text-slate-900">ShelfConnect</span>
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Preview
              </span>
            </div>

            <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Search nearby
              </p>
              <div className="mt-2 flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5">
                <IconSearch className="size-4 text-slate-400" />
                <span className="text-sm text-slate-400">e.g. fresh basil, AA batteries</span>
              </div>
            </div>

            <ul className="mt-4 space-y-2.5">
              {[
                { icon: IconSearch, label: 'Discover what is in stock nearby', tone: 'text-blue-600 bg-blue-50' },
                { icon: IconBox, label: 'Keep inventory current', tone: 'text-violet-600 bg-violet-50' },
                { icon: IconBag, label: 'Take requests in one queue', tone: 'text-orange-600 bg-orange-50' },
              ].map(({ icon: Icon, label, tone }) => (
                <li key={label} className="flex items-center gap-3 rounded-xl border border-slate-100 bg-white px-3 py-2.5">
                  <span className={`grid size-8 shrink-0 place-items-center rounded-lg ${tone}`}>
                    <Icon className="size-4" />
                  </span>
                  <span className="text-sm font-medium text-slate-700">{label}</span>
                </li>
              ))}
            </ul>

            <p className="mt-4 text-[11px] leading-relaxed text-slate-400">
              Illustrative preview. Marketplace data and accounts are not connected yet.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

function Features() {
  return (
    <section id="features" className="scroll-mt-20 border-t border-slate-100 bg-slate-50/60">
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-24">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600">
            Features
          </span>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Everything a local shop needs, in one place
          </h2>
          <p className="mt-4 text-base leading-relaxed text-slate-600">
            Four connected tools that make it easier for customers to find you and
            easier for you to keep the shelves in order.
          </p>
        </div>

        <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(({ title, description, icon: Icon, iconClass, iconBg, hover }) => (
            <article
              key={title}
              className={`group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-lg ${hover}`}
            >
              <span className={`grid size-11 place-items-center rounded-xl ring-1 ${iconBg} ${iconClass}`}>
                <Icon className="size-5" />
              </span>
              <h3 className="mt-5 text-base font-semibold text-slate-900">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-20">
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-24">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-xs font-bold uppercase tracking-[0.18em] text-violet-600">
            How it works
          </span>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Three steps from search to doorstep
          </h2>
          <p className="mt-4 text-base leading-relaxed text-slate-600">
            No app switching, no phone calls, no wasted trips across town.
          </p>
        </div>

        <ol className="mt-14 grid gap-6 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <li key={step.number} className="relative rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
              <span className="grid size-11 place-items-center rounded-xl bg-linear-to-br from-blue-600 via-violet-600 to-orange-500 text-sm font-bold text-white shadow-md shadow-violet-600/20">
                {step.number}
              </span>
              <h3 className="mt-5 text-base font-semibold text-slate-900">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{step.description}</p>
              {index < STEPS.length - 1 && (
                <span
                  aria-hidden="true"
                  className="absolute -right-3 top-1/2 hidden size-6 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-400 md:flex"
                >
                  <IconArrow className="size-3" />
                </span>
              )}
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

function About() {
  return (
    <section id="about" className="scroll-mt-20 border-y border-slate-100 bg-slate-50/60">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 sm:px-8 sm:py-24 lg:grid-cols-2">
        <div>
          <span className="text-xs font-bold uppercase tracking-[0.18em] text-orange-600">
            About ShelfConnect
          </span>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Built for the shops on your street
          </h2>
          <p className="mt-4 text-base leading-relaxed text-slate-600">
            Local shopkeepers know their customers by name and their stock by heart,
            but they are often invisible online. ShelfConnect closes that gap: a
            shared place where customers can see what is available nearby, and where
            shopkeepers get modern tools without giving up control of their business.
          </p>
          <p className="mt-4 text-base leading-relaxed text-slate-600">
            The goal is simple. Make the corner shop as easy to check as a big
            retailer, and make running it feel less like admin.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {[
            { title: 'Neighbourhood first', body: 'Discovery is local by design, so nearby shops win over distant warehouses.', accent: 'border-t-blue-500' },
            { title: 'Shopkeeper in control', body: 'Prices, stock and availability stay yours. ShelfConnect suggests, you decide.', accent: 'border-t-violet-500' },
            { title: 'AI that assists', body: 'Suggestions support your judgement rather than replacing it.', accent: 'border-t-orange-500' },
            { title: 'No lock-in', body: 'Keep serving walk-in customers exactly as you always have.', accent: 'border-t-blue-500' },
          ].map((item) => (
            <div
              key={item.title}
              className={`rounded-2xl border border-slate-200 border-t-4 bg-white p-5 shadow-sm ${item.accent}`}
            >
              <h3 className="text-sm font-semibold text-slate-900">{item.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{item.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function GetStarted({ onExploreShops, onJoinShopkeeper }) {
  return (
    <section id="get-started" className="scroll-mt-20">
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-24">
        <div className="relative overflow-hidden rounded-3xl bg-linear-to-br from-blue-600 via-violet-600 to-orange-500 px-6 py-14 text-center shadow-2xl shadow-violet-600/25 sm:px-12 sm:py-16">
          <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full bg-white/15 blur-2xl" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-20 -left-10 size-64 rounded-full bg-white/10 blur-2xl" />

          <div className="relative">
            <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Bring your shop online, or find one nearby
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-white/90">
              Create an account in a minute - as a customer looking for what is on
              the shelves nearby, or as a shopkeeper bringing your shop online.
              Sign-up and sign-in are live. Shop listings, inventory and ordering
              are still being built.
            </p>

            <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
              <button
                type="button"
                onClick={onExploreShops}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-7 py-3.5 text-sm font-semibold text-violet-700 shadow-lg transition hover:-translate-y-0.5"
              >
                Explore Shops
                <IconArrow className="size-4" />
              </button>
              <button
                type="button"
                onClick={onJoinShopkeeper}
                className="inline-flex items-center justify-center rounded-full border border-white/50 px-7 py-3.5 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                Join as a Shopkeeper
              </button>
            </div>

            <p className="mt-6 text-xs font-medium text-white/75">
              Accounts are live. Shop listings, inventory and ordering are still
              being built.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-6 px-5 py-10 sm:px-8 md:flex-row md:justify-between">
        <div className="flex flex-col items-center gap-2 md:items-start">
          <Logo />
          <p className="text-xs text-slate-500">
            An AI-powered marketplace for local shopkeepers and their customers.
          </p>
        </div>

        <nav aria-label="Footer" className="flex items-center gap-6">
          {NAV_LINKS.map((link) => (
            <a
              key={link.label}
              href={link.href}
              className="text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
            >
              {link.label}
            </a>
          ))}
          <a
            href="#get-started"
            className="text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
          >
            Get Started
          </a>
        </nav>
      </div>

      <div className="border-t border-slate-100">
        <p className="mx-auto max-w-6xl px-5 py-5 text-center text-xs text-slate-400 sm:px-8 md:text-left">
          © {new Date().getFullYear()} ShelfConnect. Accounts are live; shop
          listings and ordering are still being built.
        </p>
      </div>
    </footer>
  )
}

/* ------------------------------------------------------------------ */
/* App                                                                 */
/* ------------------------------------------------------------------ */

function LandingPage({ onLogin, onRegister, onJoinShopkeeper }) {
  return (
    <div className="min-h-screen bg-white text-slate-900 antialiased">
      <Navbar
        onLogin={onLogin}
        onRegister={onRegister}
        onJoinShopkeeper={onJoinShopkeeper}
      />
      <main>
        <Hero onExploreShops={onRegister} onJoinShopkeeper={onJoinShopkeeper} />
        <Features />
        <HowItWorks />
        <About />
        <GetStarted onExploreShops={onRegister} onJoinShopkeeper={onJoinShopkeeper} />
      </main>
      <Footer />
    </div>
  )
}

function FullScreenLoader() {
  return (
    <div className="grid min-h-screen place-items-center bg-white text-slate-900 antialiased">
      <div className="flex flex-col items-center gap-4">
        <Logo href={null} />
        <p className="flex items-center gap-2 text-sm font-medium text-slate-500">
          <Spinner className="size-4 text-violet-600" />
          Checking your session…
        </p>
      </div>
    </div>
  )
}

function ShelfConnect() {
  const { session, role, loading, recovering, clearRecovery } = useAuth()
  const [view, setView] = useState('landing')
  const [registerRole, setRegisterRole] = useState(ROLES.CUSTOMER)
  // A recovery email points at /reset-password. Reading the path once at
  // start-up is enough because no router is installed.
  const [onResetPath, setOnResetPath] = useState(
    () => typeof window !== 'undefined' && window.location.pathname === '/reset-password',
  )
  const [resetComplete, setResetComplete] = useState(false)

  // Wait for both the session and its profile, otherwise a shopkeeper would
  // briefly land on the customer marketplace.
  if (loading) return <FullScreenLoader />

  // A recovery link signs the user in just long enough to pick a new password.
  // This must come before the role-based redirect below, otherwise they would
  // be sent to the marketplace or dashboard instead of the reset form.
  if ((recovering || onResetPath) && !resetComplete) {
    return (
      <ResetPassword
        hasSession={Boolean(session) || recovering}
        onResetComplete={() => {
          setResetComplete(true)
          setOnResetPath(false)
          clearRecovery()
        }}
        onRequestNewLink={() => {
          setOnResetPath(false)
          clearRecovery()
          setView('forgot-password')
        }}
      />
    )
  }

  // Signed in: always send them to the destination their role decides.
  if (session) {
    return destinationFor({ role }) === 'dashboard' ? (
      <ShopkeeperDashboard />
    ) : (
      <CustomerMarketplace />
    )
  }

  if (view === 'login') {
    return (
      <Login
        onSwitchToRegister={() => setView('register')}
        onForgotPassword={() => setView('forgot-password')}
        onBackToLanding={() => setView('landing')}
      />
    )
  }

  if (view === 'forgot-password') {
    return (
      <ForgotPassword
        onBackToLogin={() => setView('login')}
        onBackToLanding={() => setView('landing')}
      />
    )
  }

  if (view === 'register') {
    return (
      <Register
        initialRole={registerRole}
        onSwitchToLogin={() => setView('login')}
        onBackToLanding={() => setView('landing')}
      />
    )
  }

  const openRegister = (nextRole) => {
    setRegisterRole(nextRole)
    setView('register')
  }

  return (
    <LandingPage
      onLogin={() => setView('login')}
      onRegister={() => openRegister(ROLES.CUSTOMER)}
      onJoinShopkeeper={() => openRegister(ROLES.SHOPKEEPER)}
    />
  )
}

export default function App() {
  return (
    <AuthProvider>
      <ShelfConnect />
    </AuthProvider>
  )
}
