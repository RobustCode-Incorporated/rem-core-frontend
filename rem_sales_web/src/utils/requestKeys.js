// The key sent with a request that must not be recorded twice (header X-Idempotency-Key).
export function newKey() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID()
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
}

// Sent again without any change = the same request. Something changed = a new one.
export function requestKeys() {
  let last = null
  return {
    for(payload) {
      const text = JSON.stringify(payload)
      if (last?.text !== text) last = { text, key: newKey() }
      return last.key
    },
    done() { last = null }
  }
}

// Did the server record it? Unknown without an answer, after a server error, and when a retry was turned away
// before reaching the sale (expired session, subscription, too many requests).
export const outcomeUnknown = (err) => {
  const status = err?.response?.status
  return !status || status >= 500 || [401, 402, 403, 408, 429].includes(status)
}

// The sale whose answer never came. Kept on the device: closing the page must not lose it.
const slot = () => `pendingSale:${localStorage.getItem('companyId')}:${localStorage.getItem('userId')}`
export function pendingSale() {
  try {
    return JSON.parse(localStorage.getItem(slot()))
  } catch {
    return null
  }
}
export const savePendingSale = (sale) => localStorage.setItem(slot(), JSON.stringify(sale))
export const clearPendingSale = () => localStorage.removeItem(slot())
