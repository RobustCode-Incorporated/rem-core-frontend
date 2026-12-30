import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { COUNTRY_CODES, countryCode, countryOptions, currenciesFor, mapCentre, positions } from '../src/utils/countries.js'
import { errorKey, errorText } from '../src/utils/errors.js'
import { outcomeUnknown, requestKeys } from '../src/utils/requestKeys.js'

test('pays écrits à la main : la RDC reconnue, le Congo-Brazzaville jamais confondu', () => {
  for (const text of ['CD', 'RDC', 'R.D.C.', 'rd congo', 'DRC', 'DR Congo', 'Congo RDC', 'Congo-Kinshasa', 'Congo (Kinshasa)', 'République démocratique du Congo', 'Republique Democratique du Congo', 'Democratic Republic of the Congo', 'RDC Kinshasa', 'Zaïre']) {
    assert.equal(countryCode(text), 'CD', text)
  }
  for (const text of ['Congo-Brazzaville', 'République du Congo', 'Republic of the Congo', 'CG']) assert.equal(countryCode(text), 'CG', text)
  for (const text of ['Congo', '', null, undefined, 'Atlantide']) assert.equal(countryCode(text), null)
  assert.deepEqual(['Belgique', 'BENIN', "Côte d'Ivoire"].map(countryCode), ['BE', 'BJ', 'CI'])
})

test('la RDC en premier, en francs ou en dollars', () => {
  for (const locale of ['fr', 'en']) {
    const options = countryOptions(locale)
    assert.equal(options[0].code, 'CD')
    assert.equal(options.length, COUNTRY_CODES.length)
    assert.ok(options.every((o) => countryCode(o.name) === o.code || /congo/i.test(o.name)))
  }
  assert.deepEqual(currenciesFor('CD'), ['CDF', 'USD'])
  assert.equal(currenciesFor('BE')[0], 'EUR')
})

test('carte : Kinshasa pour la RDC, jamais Bruxelles par défaut', () => {
  assert.deepEqual(mapCentre('CD').slice(0, 2), [-4.3217, 15.3125])
  assert.deepEqual(mapCentre(null), [2, 17, 3])
  assert.deepEqual(positions([{ latitude: '-4.3', longitude: '15.3' }, { latitude: null, longitude: null }, { latitude: 0, longitude: 0 }]), [[-4.3, 15.3]])
})

test('messages : réseau coupé, lent, serveur en panne, refus clair', () => {
  const t = (k) => k
  assert.equal(errorKey({ code: 'ERR_NETWORK' }), 'errors.offline')
  assert.equal(errorKey({ code: 'ECONNABORTED' }), 'errors.timeout')
  assert.equal(errorText(t, { response: { status: 500, data: { error: 'relation "x"' } } }), 'errors.server')
  assert.equal(errorText(t, { response: { status: 409, data: { message: 'Stock insuffisant' } } }), 'Stock insuffisant')
  assert.equal(errorText(t, { response: { status: 403, data: { error: 'Token invalide ou expiré.' } } }), 'errors.session')
})

test('une demande renvoyée garde sa clé, une demande modifiée en change', () => {
  const keys = requestKeys()
  const a = keys.for({ x: 1 })
  assert.equal(keys.for({ x: 1 }), a)
  assert.notEqual(keys.for({ x: 2 }), a)
  const b = keys.for({ x: 2 })
  keys.done()
  assert.notEqual(keys.for({ x: 2 }), b)
  const at = (status) => ({ response: { status } })
  assert.deepEqual([{}, at(500), at(504), at(403)].map(outcomeUnknown), [true, true, true, true])
  assert.deepEqual([400, 404, 409, 422].map((s) => outcomeUnknown(at(s))), [false, false, false, false])
})

test('toutes les langues ont les mêmes textes ; ni tiret cadratin ni promesse d’homologation', () => {
  const load = (l) => JSON.parse(readFileSync(new URL(`../src/i18n/locales/${l}.json`, import.meta.url), 'utf8'))
  const flat = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? flat(v, `${p}${k}.`) : [[p + k, v]]))
  const [fr, en] = [flat(load('fr')), flat(load('en'))]
  assert.deepEqual(fr.map(([k]) => k).sort(), en.map(([k]) => k).sort())
  for (const [k, v] of [...fr, ...en]) {
    assert.ok(!/[—–]/.test(v), k)
    if (k !== 'companyLegal.cdNote') assert.ok(!/homologu|certified|DGI/i.test(v), k)
  }
})
