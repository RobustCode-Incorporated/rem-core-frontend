// Amounts are always shown in the currency of the document, never a hard-coded one.
const NO_DECIMALS = ['XOF', 'XAF', 'RWF', 'BIF']

export const formatNumber = (value, locale = 'fr', min = 0, max = min) =>
  new Intl.NumberFormat(locale === 'en' ? 'en-GB' : 'fr-FR', { minimumFractionDigits: min, maximumFractionDigits: max })
    .format(Number(value || 0))

export function formatMoney(value, currency, locale = 'fr', extraDecimals = 0) {
  const decimals = NO_DECIMALS.includes(currency) ? 0 : 2
  return `${formatNumber(value, locale, decimals, decimals + extraDecimals)}\u00a0${currency === 'EUR' ? '€' : currency || ''}`.trim()
}

// "21.00" → "21 %"
export const formatRate = (rate, locale = 'fr') => `${formatNumber(rate, locale, 0, 2)}\u00a0%`
