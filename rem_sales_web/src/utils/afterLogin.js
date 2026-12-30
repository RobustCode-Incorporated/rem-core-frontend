// Pages opened from REM Finance (buying credits, linking a company) may need a sign-in or a
// new account first. The page is kept for this tab and opened once the session exists,
// whatever the sign-in method (password, Google, Microsoft).
const KEY = 'rem-after-login'
const NEEDS_SESSION = (to) => to.path === '/finance-link' || (to.path === '/billing' && to.query.tab === 'finance')
const FIRST_SCREENS = ['/dashboard', '/billing', '/reseller-dashboard']

// Where to send this navigation instead, or null to let it go on.
export function detour(to, signedIn) {
  if (!signedIn) {
    if (!NEEDS_SESSION(to)) return null
    sessionStorage.setItem(KEY, to.fullPath)
    return '/login'
  }
  const wanted = sessionStorage.getItem(KEY)
  if (!wanted || !FIRST_SCREENS.includes(to.path)) return null
  sessionStorage.removeItem(KEY)
  return to.fullPath === wanted ? null : wanted
}
