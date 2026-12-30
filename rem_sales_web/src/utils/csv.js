/**
 * CSV that spreadsheets open directly: UTF-8 with a byte order mark, CRLF, and ";" in French (where "," is the
 * decimal separator). A text starting like a formula is neutralised: a customer name must not run in Excel.
 */
export function toCsv(rows, locale = 'fr') {
  const separator = locale === 'en' ? ',' : ';'
  const cell = (value) => {
    let text = String(value ?? '')
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`
    return /["\r\n]/.test(text) || text.includes(separator) ? `"${text.replace(/"/g, '""')}"` : text
  }
  return `\ufeff${rows.map((row) => row.map(cell).join(separator)).join('\r\n')}\r\n`
}

/** "1234.50" → "1234,50" in French. No thousands separator: the cell stays a number. */
export const csvAmount = (amount, locale = 'fr') => (locale === 'en' ? String(amount) : String(amount).replace('.', ','))

export const downloadCsv = (content, fileName) => downloadBlob(new Blob([content], { type: 'text/csv;charset=utf-8' }), fileName)

export function downloadBlob(blob, fileName) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = fileName
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
