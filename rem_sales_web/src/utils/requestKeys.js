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
// One place per account and company: people sharing a device never send each other's sales.
const PREFIX = 'pendingSale:'
const slot = () => `${PREFIX}${localStorage.getItem('companyId')}:${localStorage.getItem('userId')}`

/** The till keeps the account it was opened with, even if someone else signs in from another tab. */
export function pendingSales() {
  const key = slot()
  return {
    read() {
      try {
        return JSON.parse(localStorage.getItem(key))
      } catch {
        return null
      }
    },
    save: (sale) => localStorage.setItem(key, JSON.stringify(sale)),
    clear: () => localStorage.removeItem(key)
  }
}
export const pendingSale = () => pendingSales().read()

/** Signs out. The unconfirmed sales of the other accounts of this device stay, for when they sign in again. */
export function clearSession() {
  const own = slot()
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(PREFIX) || key === own) localStorage.removeItem(key)
  }
}
