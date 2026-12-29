import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { csvAmount, toCsv } from '../src/utils/csv.js'
import { creditBadge, isFullyCredited, revenueEntries } from '../src/utils/creditNotes.js'

test('CSV : séparateur, guillemets et formules', () => {
  assert.equal(toCsv([['N°', 'Motif'], ['A-1', 'a;b "c"\nd']]), '\ufeffN°;Motif\r\nA-1;"a;b ""c""\nd"\r\n')
  assert.equal(toCsv([['a', 'b,c']], 'en'), '\ufeffa,"b,c"\r\n')
  assert.equal(toCsv([['=1+1', '@x', null]]), "\ufeff'=1+1;'@x;\r\n")
  assert.equal(csvAmount('1234.50'), '1234,50')
  assert.equal(csvAmount('1234.50', 'en'), '1234.50')
})

test('chiffre d’affaires : l’avoir est déduit une fois, à sa date', () => {
  const sale = {
    created_at: '2026-11-30T10:00:00Z', total_amount: '60.00', original_amount: '100.00', credited_amount: '40.00',
    credit_notes: [{ issued_at: '2026-12-02T10:00:00Z', gross: '40.00' }]
  }
  const old = { created_at: '2026-10-01T10:00:00Z', total_amount: '5' } // answer of the previous API
  assert.deepEqual(revenueEntries([old, sale]).map((e) => e.amount), [-40, 100, 5])
})

test('badge des factures créditées', () => {
  const doc = (credited_amount) => ({ original_amount: '100.00', credited_amount })
  assert.equal(creditBadge(doc('0')), null)
  assert.equal(creditBadge({}), null)
  assert.equal(creditBadge(doc('99.99')), 'creditNote.badgePartial')
  assert.equal(creditBadge(doc('100.00')), 'creditNote.badgeFull')
  assert.equal(isFullyCredited({ original_amount: '0', credited_amount: '0' }), false)
})

test('toutes les langues ont les mêmes textes, sans tiret cadratin', () => {
  const load = (l) => JSON.parse(readFileSync(new URL(`../src/i18n/locales/${l}.json`, import.meta.url), 'utf8')).creditNote
  const flat = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? flat(v, `${p}${k}.`) : [[p + k, v]]))
  const [fr, en] = [flat(load('fr')), flat(load('en'))]
  assert.deepEqual(fr.map(([k]) => k), en.map(([k]) => k))
  for (const [k, v] of [...fr, ...en]) assert.ok(v && !v.includes('—'), k)
})
