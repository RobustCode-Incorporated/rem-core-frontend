// Stores the session returned by every sign-in method (password, Google, Microsoft)
// and opens the right screen. One place, so all methods behave the same.
export function storeSession(data, router) {
  localStorage.setItem('token', data.token)
  localStorage.setItem('companyId', data.user.companyId)
  localStorage.setItem('userRole', data.user.role)
  localStorage.setItem('userId', data.user.id)
  localStorage.setItem('resellerId', data.user.id)

  const companyData = data.company || data.user.company || {}
  const plan = companyData.plan_type || data.plan_type || 'entrée'
  localStorage.setItem('plan_type', plan)
  localStorage.setItem('chosen_plan', plan)
  if (companyData.currency) localStorage.setItem('companyCurrency', companyData.currency)

  // Always overwrite: a premium flag left by another account must never unlock this one.
  const isPremium = companyData.is_premium || data.is_premium || false
  localStorage.setItem('is_premium', isPremium ? 'true' : 'false')

  const role = data.user.role
  if (role === 'ADMIN') router.push('/dashboard')
  else if (role === 'STAFF') router.push('/reseller-dashboard')
  else router.push('/dashboard')
}

export const apiUrl = () => import.meta.env.VITE_API_URL || 'https://rem-core-backend.onrender.com/api'

export function startOAuth(provider) {
  window.location.href = `${apiUrl()}/auth/oauth/${provider}/start`
}
