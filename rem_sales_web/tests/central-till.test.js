import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { clearSession, pendingSale, pendingSales } from '../src/utils/requestKeys.js'

// Like a browser: the stored keys are the properties of the object.
class Storage {
  getItem(k) { return Object.hasOwn(this, k) ? this[k] : null }
  setItem(k, v) { this[k] = String(v) }
  removeItem(k) { delete this[k] }
}
const signIn = (companyId, userId) => { localStorage.setItem('companyId', companyId); localStorage.setItem('userId', userId); localStorage.setItem('token', 't') }
beforeEach(() => { globalThis.localStorage = new Storage() })

test('administrator and reseller on one device never see each other\'s unconfirmed sale', () => {
  signIn('c1', 'admin')
  const till = pendingSales()
  till.save({ key: 'A' })
  signIn('c1', 'reseller')
  assert.equal(pendingSale(), null)
  // The administrator's till, still open in the other tab, keeps writing to its own place.
  till.save({ key: 'A2' })
  assert.equal(pendingSale(), null)
  signIn('c2', 'admin')
  assert.equal(pendingSale(), null)
  signIn('c1', 'admin')
  assert.deepEqual(pendingSale(), { key: 'A2' })
})

test('signing out removes the session, not the unconfirmed sale of another account', () => {
  signIn('c1', 'reseller')
  pendingSales().save({ key: 'R' })
  signIn('c1', 'admin')
  pendingSales().save({ key: 'A' })
  clearSession()
  assert.deepEqual(Object.keys(localStorage), ['pendingSale:c1:reseller'])
})
