const api = () => `${import.meta.env.VITE_API_URL}/sales`
export const creditNotesUrl = (path = '') => `${api()}/credit-notes${path}`
export const documentCreditNotesUrl = (documentId, path = '') => `${api()}/documents/${documentId}/credit-notes${path}`
export const authHeaders = () => ({ Authorization: `Bearer ${localStorage.getItem('token')}` })

/** Translated reason of a refusal: the API gives a code, its own text is only in French. */
export const creditError = (error, t, te) => {
  const key = `creditNote.errors.${error.response?.data?.code}`
  return te(key) ? t(key) : t('common.error')
}

export const isFullyCredited = (doc) =>
  Number(doc.credited_amount || 0) > 0 && Number(doc.credited_amount) >= Number(doc.original_amount)

/** Translation key of the badge shown next to an invoice, or null. */
export const creditBadge = (doc) => {
  if (!Number(doc.credited_amount || 0)) return null
  return isFullyCredited(doc) ? 'creditNote.badgeFull' : 'creditNote.badgePartial'
}

/**
 * Sales over time: each invoice counts in full on its own date, each credit note is deducted on the date it
 * was issued. (total_amount is already net of the credit notes: use one or the other, never both.)
 * Most recent first, like the list of the API.
 */
export const revenueEntries = (sales) => sales
  .flatMap((s) => [
    { date: s.created_at, amount: Number(s.original_amount ?? s.total_amount ?? 0) },
    ...(s.credit_notes || []).map((n) => ({ date: n.issued_at, amount: -Number(n.gross) }))
  ])
  .sort((a, b) => new Date(b.date) - new Date(a.date))
