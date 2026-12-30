import axios from 'axios'
import { authHeaders } from './creditNotes.js'
import { csvAmount } from './csv.js'

export const KINDS = ['DAY', 'MONTH', 'YEAR']
export const EVENTS = [
  'INVOICE_ISSUED', 'INVOICE_PAID', 'CREDIT_NOTE_ISSUED', 'SALE_CANCELLED', 'SALE_REOPENED', 'SALE_CHANGED',
  'SETTINGS_CHANGED', 'PRODUCT_CREATED', 'PRODUCT_CHANGED', 'CLOSING_CREATED', 'ARCHIVE_EXPORTED',
  'INVOICE_BASELINE', 'CREDIT_NOTE_BASELINE', 'COMPANY_CLOSED'
]

const url = (path) => `${import.meta.env.VITE_API_URL}/fiscal${path}`
export const fiscalGet = async (path, params) => (await axios.get(url(path), { headers: authHeaders(), params })).data
export const fiscalPost = async (path, body = {}, options = {}) => (await axios.post(url(path), body, { headers: authHeaders(), ...options })).data

/** Translated reason of a refusal. A refused download answers with a Blob: its code is inside. */
export async function fiscalError(error, t, te) {
  let data = error.response?.data
  if (data instanceof Blob) data = await data.text().then(JSON.parse).catch(() => null)
  const key = `fiscal.errors.${data?.code}`
  return te(key) ? t(key) : t('common.error')
}

const language = (locale) => (locale === 'en' ? 'en-GB' : 'fr-FR')
export const formatDay = (value, locale) => new Date(`${value}T00:00:00`)
  .toLocaleDateString(language(locale), { day: '2-digit', month: '2-digit', year: 'numeric' })
export const formatMoment = (value, locale, timeZone) => new Date(value)
  .toLocaleString(language(locale), { dateStyle: 'short', timeStyle: 'medium', timeZone })

/** "29/12/2026", "décembre 2026" or "2026". */
export function periodLabel({ kind, period_start: start }, locale) {
  if (kind === 'YEAR') return start.slice(0, 4)
  if (kind === 'MONTH') return new Date(`${start}T00:00:00`).toLocaleDateString(language(locale), { month: 'long', year: 'numeric' })
  return formatDay(start, locale)
}

/** What a log entry changed: one line per field, whatever the event. */
export function changes({ before, after }) {
  const keys = [...new Set([...Object.keys(before || {}), ...Object.keys(after || {})])]
  return keys.map((key) => ({ key, before: before?.[key] ?? null, after: after?.[key] ?? null }))
}
export const asText = (value) => (value !== null && typeof value === 'object' ? JSON.stringify(value) : String(value ?? ''))

// Same order as the fiscal.csv.closings labels.
export const CLOSING_COLUMNS = [
  'sequence', 'kind', 'start', 'end', 'timeZone', 'closedAt', 'currency',
  'invoiceCount', 'firstInvoice', 'lastInvoice', 'invoicesNet', 'invoicesVat', 'invoicesGross',
  'creditCount', 'firstCredit', 'lastCredit', 'creditsNet', 'creditsVat', 'creditsGross',
  'resultNet', 'resultVat', 'resultGross', 'paymentCount', 'paymentAmount', 'cumulativeInvoiced', 'cumulativeCredited',
  'previousHash', 'hash'
]

/** One line per closing and currency. A closing without any sale keeps its line: a missing day must show. */
export function closingLines(closings, locale) {
  const amount = (value) => (value === undefined ? '' : csvAmount(value, locale))
  return closings.flatMap((c) => (c.totals.length ? c.totals : [null]).map((x) => [
    c.sequence, c.kind, c.period_start, c.period_end, c.time_zone, c.closed_at, x?.currency,
    ...['invoices', 'credit_notes'].flatMap((k) => [x?.[k].count ?? 0, x?.[k].first, x?.[k].last, amount(x?.[k].net), amount(x?.[k].vat), amount(x?.[k].gross)]),
    amount(x?.result.net), amount(x?.result.vat), amount(x?.result.gross), x?.payments.count ?? 0, amount(x?.payments.amount),
    amount(x?.cumulative?.invoiced_gross), amount(x?.cumulative?.credited_gross), c.previous_hash, c.hash
  ]))
}

export async function sha256(blob) {
  const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}
