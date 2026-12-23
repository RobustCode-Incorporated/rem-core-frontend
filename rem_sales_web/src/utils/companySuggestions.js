// Company-name suggestions (official registries) for the sign-up forms.
import { apiUrl } from './session'

const strip = (s) =>
  String(s || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

const CD = ['rdc', 'r d c', 'rd congo', 'dr congo', 'drc', 'cd', 'congo kinshasa', 'republique democratique du congo',
  'rep dem du congo', 'democratic republic of the congo', 'democratic republic of congo']
const BE = ['belgique', 'belgium', 'belgie', 'belgien', 'be']

/** Free-text country of the form → registry country code (CD, BE), or null (no suggestions). */
export function registryCountry(country) {
  const c = strip(country)
  if (!c) return null
  if (CD.includes(c)) return 'CD'
  if (BE.includes(c)) return 'BE'
  return null
}

const cache = new Map()

/** GET /company-suggestions; results cached per country + text for the page's lifetime. */
export async function fetchCompanySuggestions(country, q, signal) {
  const key = `${country}|${strip(q)}`
  if (cache.has(key)) return cache.get(key)
  const url = `${apiUrl()}/company-suggestions?country=${encodeURIComponent(country)}&q=${encodeURIComponent(q)}`
  const res = await fetch(url, { signal, headers: { Accept: 'application/json' } })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const data = await res.json()
  const list = Array.isArray(data) ? data : []
  cache.set(key, list)
  return list
}

/** dd/mm/yyyy from yyyy-mm-dd. */
export const frDate = (iso) => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '')
