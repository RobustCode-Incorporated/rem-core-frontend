// Messages a customer understands when the network or the server fails.
const CODES = ['EMAIL_TAKEN', 'IDEMPOTENCY_MISMATCH', 'PAYMENT_PENDING', 'PAYMENT_IN_PROGRESS', 'PAYMENT_UNCERTAIN', 'ALREADY_PAID', 'FLEXPAIE_UNREACHABLE',
  'RESTOCK_SOLD', 'INVALID_QUANTITY', 'INVALID_PRICE', 'REASON_REQUIRED']

export function errorKey(err) {
  const response = err?.response
  if (!response) return ['ECONNABORTED', 'ETIMEDOUT'].includes(err?.code) ? 'errors.timeout' : 'errors.offline'
  const code = response.data?.code
  if (CODES.includes(code)) return `errors.${code}`
  if (/token/i.test(response.data?.error || '')) return 'errors.session'
  if (response.status === 429) return 'errors.busy'
  return null
}

export function errorText(t, err, fallback) {
  const key = errorKey(err)
  if (key) return t(key)
  const { status, data } = err.response
  const said = typeof data?.message === 'string' && data.message ? data.message : typeof data?.error === 'string' ? data.error : ''
  // A 5xx without a code is a technical failure: its text says nothing useful.
  if (status >= 500 && !data?.code) return fallback || t('errors.server')
  return said || fallback || t('errors.server')
}
