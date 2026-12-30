import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { CLOSING_COLUMNS, EVENTS, KINDS, changes, closingLines, fiscalError, periodLabel, sha256 } from '../src/utils/fiscal.js'

const load = (l) => JSON.parse(readFileSync(new URL(`../src/i18n/locales/${l}.json`, import.meta.url), 'utf8'))
const flat = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? flat(v, `${p}${k}.`) : [[p + k, v]]))
const totals = {
  currency: 'USD',
  invoices: { count: 2, first: 'F-1', last: 'F-2', net: '100.00', vat: '16.00', gross: '116.00' },
  credit_notes: { count: 0, first: null, last: null, net: '0.00', vat: '0.00', gross: '0.00' },
  result: { net: '100.00', vat: '16.00', gross: '116.00' }, rates: [], payments: { count: 1, amount: '58.00' },
  cumulative: { invoiced_gross: '216.00', credited_gross: '0.00' }
}
const closing = { sequence: 1, kind: 'DAY', period_start: '2026-12-29', period_end: '2026-12-29', time_zone: 'Africa/Kinshasa', closed_at: 'x', previous_hash: 'a', hash: 'b' }

test('export des clôtures : une ligne par devise, et une ligne à zéro sans vente', () => {
  const lines = closingLines([{ ...closing, totals: [totals, { ...totals, currency: 'CDF' }] }, { ...closing, sequence: 2, totals: [] }], 'fr')
  assert.deepEqual(lines.map((l) => [l[0], l[6], l[7]]), [[1, 'USD', 2], [1, 'CDF', 2], [2, undefined, 0]])
  for (const l of lines) assert.equal(l.length, CLOSING_COLUMNS.length)
  const at = (name) => lines[0][CLOSING_COLUMNS.indexOf(name)]
  assert.deepEqual([at('lastInvoice'), at('invoicesGross'), at('creditCount'), at('resultVat'), at('paymentAmount'), at('cumulativeInvoiced'), at('hash')],
    ['F-2', '116,00', 0, '16,00', '58,00', '216,00', 'b'])
})

test('période lisible dans les deux langues', () => {
  assert.equal(periodLabel(closing, 'fr'), '29/12/2026')
  assert.equal(periodLabel({ kind: 'MONTH', period_start: '2026-12-01' }, 'fr'), 'décembre 2026')
  assert.equal(periodLabel({ kind: 'MONTH', period_start: '2026-12-01' }, 'en'), 'December 2026')
  assert.equal(periodLabel({ kind: 'YEAR', period_start: '2026-01-01' }, 'fr'), '2026')
})

test('journal : avant et après, champ par champ', () => {
  assert.deepEqual(changes({ before: null, after: { a: 1 } }), [{ key: 'a', before: null, after: 1 }])
  assert.deepEqual(changes({ before: { a: false }, after: { a: true } }), [{ key: 'a', before: false, after: true }])
  assert.deepEqual(changes({ before: null, after: null }), [])
})

test('le code d’un téléchargement refusé est lu dans le fichier reçu', async () => {
  const refused = (body) => ({ response: { data: new Blob([body]) } })
  const te = (k) => k === 'fiscal.errors.ARCHIVE_TOO_LARGE'
  assert.equal(await fiscalError(refused('{"code":"ARCHIVE_TOO_LARGE"}'), (k) => k, te), 'fiscal.errors.ARCHIVE_TOO_LARGE')
  assert.equal(await fiscalError(refused('<html>'), (k) => k, te), 'common.error')
  assert.equal(await fiscalError(new Error('network'), (k) => k, te), 'common.error')
  assert.equal(await sha256(new Blob(['abc'])), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
})

test('toutes les langues ont les mêmes textes, sans tiret cadratin', () => {
  const pick = (d) => flat({ fiscal: d.fiscal, danger: d.settings.danger, menu: { fiscal: d.dashboard.fiscal } })
  const [fr, en] = [pick(load('fr')), pick(load('en'))]
  assert.deepEqual(fr.map(([k]) => k), en.map(([k]) => k))
  for (const [k, v] of [...fr, ...en]) assert.ok(v && !/[—–]/.test(v), k)
  for (const { fiscal } of [load('fr'), load('en')]) {
    assert.deepEqual(Object.keys(fiscal.event).sort(), [...EVENTS].sort())
    assert.deepEqual(Object.keys(fiscal.kind), KINDS)
    assert.deepEqual(Object.keys(fiscal.csv.closings), CLOSING_COLUMNS)
  }
})
