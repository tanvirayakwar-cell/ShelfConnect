/**
 * The ShelfConnect wordmark. Shared by the landing page, the auth screens and
 * the signed-in headers so the branding stays identical everywhere.
 *
 * `href` renders a link; omit it (or pass null) for a plain, non-clickable mark.
 */
export default function Logo({ href = '#home', size = 'md', className = '' }) {
  const markSize = size === 'sm' ? 'size-8' : 'size-9'
  const textSize = size === 'sm' ? 'text-base' : 'text-lg'

  const content = (
    <>
      <span
        className={`relative grid ${markSize} place-items-center rounded-xl bg-linear-to-br from-blue-600 via-violet-600 to-orange-500 shadow-lg shadow-violet-600/25`}
      >
        <svg
          viewBox="0 0 24 24"
          className="size-5 text-white"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M4 7h16M4 12h16M4 17h9" />
          <circle cx="18" cy="17" r="1.6" fill="currentColor" stroke="none" />
        </svg>
      </span>
      <span className={`${textSize} font-bold tracking-tight text-slate-900`}>
        Shelf
        <span className="bg-linear-to-r from-blue-600 to-violet-600 bg-clip-text text-transparent">
          Connect
        </span>
      </span>
    </>
  )

  if (!href) {
    return <span className={`inline-flex items-center gap-2.5 ${className}`}>{content}</span>
  }

  return (
    <a href={href} className={`group inline-flex items-center gap-2.5 ${className}`}>
      {content}
    </a>
  )
}
