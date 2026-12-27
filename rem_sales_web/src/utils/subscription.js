import axios from 'axios'

// The server decides whether the company's access is open; this copy only drives the router.
export function storeAccess(company) {
  localStorage.setItem('is_premium', company?.is_premium ? 'true' : 'false')
  if (company?.plan_type) localStorage.setItem('plan_type', company.plan_type)
  if (company?.chosen_plan) localStorage.setItem('chosen_plan', company.chosen_plan)
}

export const hasAccess = (company) => company?.plan_type === 'unlimited' || company?.is_premium === true

// 402 SUBSCRIPTION_REQUIRED: the subscription ended while this session was open.
export function redirectWhenSubscriptionEnds(router) {
  axios.interceptors.response.use(undefined, (error) => {
    if (error.response?.status === 402 && error.response.data?.code === 'SUBSCRIPTION_REQUIRED') {
      localStorage.setItem('is_premium', 'false')
      if (router.currentRoute.value.path !== '/billing') router.push('/billing')
    }
    return Promise.reject(error)
  })
}
