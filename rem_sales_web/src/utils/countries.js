import axios from 'axios'
import { apiUrl } from './session.js'

// Same list and same recognition as the server: src/services/country.service.ts.
export const COUNTRY_CODES = (
  'CD AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ '
  + 'CA CC CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA '
  + 'GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP '
  + 'KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS '
  + 'MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS '
  + 'RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW '
  + 'TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'
).split(' ')

const compact = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '')

const ALIASES = {
  cod: 'CD', rdc: 'CD', drc: 'CD', zaire: 'CD', kinshasa: 'CD', cog: 'CG', bel: 'BE', belgie: 'BE', belgium: 'BE',
  cotedivoire: 'CI', ivorycoast: 'CI', usa: 'US', etatsunis: 'US', uk: 'GB', angleterre: 'GB', england: 'GB', hollande: 'NL'
}

let names = null
function lookup() {
  if (names) return names
  names = new Map(Object.entries(ALIASES))
  for (const locale of ['fr', 'en']) {
    const display = new Intl.DisplayNames([locale], { type: 'region' })
    for (const code of COUNTRY_CODES) names.set(compact(display.of(code) || code), code)
  }
  for (const code of COUNTRY_CODES) names.set(code.toLowerCase(), code)
  return names
}

// ISO code of a country typed by hand on an older account, or null. "Congo" alone is ambiguous: null.
export function countryCode(value) {
  const text = compact(String(value ?? ''))
  if (!text) return null
  if (text.includes('congo')) {
    if (text.includes('brazza')) return 'CG'
    if (/kinshasa|dem|^(rd|dr)c?(du|of|ofthe)?congo|^congo(rd|dr)c?$/.test(text)) return 'CD'
    if (/^(la|the)?(republique|republic|rep)(du|of|ofthe)congo$/.test(text)) return 'CG'
    return null
  }
  if (/^(rdc|drc)/.test(text)) return 'CD' // "RDC Kinshasa"
  return lookup().get(text) ?? null
}

// The DRC first, then the others by name.
export function countryOptions(locale = 'fr') {
  const display = new Intl.DisplayNames([locale === 'en' ? 'en' : 'fr'], { type: 'region' })
  const all = COUNTRY_CODES.map((code) => ({ code, name: display.of(code) || code }))
  all[0].name = locale === 'en' ? 'Democratic Republic of the Congo' : 'République démocratique du Congo'
  return [all[0], ...all.slice(1).sort((a, b) => a.name.localeCompare(b.name, locale))]
}

const EURO = 'AT BE CY DE EE ES FI FR GR HR IE IT LT LU LV MT NL PT SI SK'.split(' ')
const CFA = 'BF BJ CI GW ML NE SN TG'.split(' ')

// Currencies offered to a new company; the first one is preselected.
export function currenciesFor(country) {
  if (country === 'CD') return ['CDF', 'USD']
  if (EURO.includes(country)) return ['EUR', 'USD']
  if (CFA.includes(country)) return ['XOF', 'EUR', 'USD']
  return ['USD', 'EUR', 'CDF', 'XOF']
}

// Where a map opens: [latitude, longitude, zoom]. Kinshasa for the DRC, the capital or centre for the others.
const CENTRES = {
  CD: [-4.3217, 15.3125, 11], CG: [-4.2634, 15.2429, 11], BE: [50.6, 4.6, 8], FR: [46.6, 2.4, 6], LU: [49.75, 6.1, 9], NL: [52.2, 5.3, 7],
  CH: [46.8, 8.2, 8], BJ: [6.4, 2.4, 10], CI: [5.35, -4.02, 11], SN: [14.72, -17.45, 11], TG: [6.13, 1.22, 11], BF: [12.37, -1.52, 11],
  ML: [12.64, -8, 11], CM: [3.85, 11.5, 11], GA: [0.42, 9.47, 11], AO: [-8.84, 13.23, 11], RW: [-1.94, 30.06, 10], BI: [-3.38, 29.36, 10],
  UG: [0.35, 32.58, 10], TZ: [-6.8, 39.28, 10], ZM: [-15.4, 28.3, 10]
}
export const mapCentre = (country) => CENTRES[country] || [2, 17, 3]

export const positions = (resellers) => (resellers || [])
  .map((r) => [parseFloat(r.latitude), parseFloat(r.longitude)])
  .filter(([lat, lng]) => Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0))

// ISO country of the signed-in company, kept for the session (localStorage is cleared at sign-out).
export async function companyCountry() {
  const known = localStorage.getItem('companyCountry')
  if (known) return known
  try {
    const { data } = await axios.get(`${apiUrl()}/auth/companies/${localStorage.getItem('companyId')}`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    })
    const code = countryCode((data.company || data).country)
    if (code) localStorage.setItem('companyCountry', code)
    return code
  } catch {
    return null
  }
}
