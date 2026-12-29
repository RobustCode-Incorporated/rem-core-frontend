<template>
  <div class="invoice-scroll">
    <p v-if="loading" class="invoice-state">{{ $t('common.loading') }}</p>
    <p v-else-if="error" class="invoice-state invoice-state-error">{{ error }}</p>

    <template v-else-if="invoice">
      <!-- On screen only: what to do before this sale can become an invoice -->
      <div v-if="!invoice.issued && invoice.missing.length" class="notice">
        <strong>{{ $t('invoice.incompleteTitle') }}</strong>
        <p>{{ isAdmin ? $t('invoice.incompleteText') : $t('invoice.incompleteStaff') }}</p>
        <template v-if="isAdmin">
          <ul>
            <li v-for="field in invoice.missing" :key="field">{{ $t(`companyLegal.fields.${field}`) }}</li>
          </ul>
          <button type="button" class="notice-btn" @click="$emit('open-settings')">{{ $t('invoice.openSettings') }}</button>
        </template>
      </div>
      <div v-else-if="invoice.can_issue" class="notice">
        <strong>{{ $t('invoice.notIssuedTitle') }}</strong>
        <p>{{ $t('invoice.notIssuedText') }}</p>
        <p v-if="issueError" class="notice-error">{{ issueError }}</p>
        <button type="button" class="notice-btn" :disabled="issuing" @click="issue">{{ $t('invoice.issue') }}</button>
      </div>

      <!-- On screen only: an issued invoice never changes, its credit notes are separate documents -->
      <div v-if="creditNotes.length" class="notice">
        <strong>{{ $t('creditNote.onInvoice') }}</strong>
        <ul>
          <li v-for="note in creditNotes" :key="note.id">
            <button type="button" class="notice-link" @click="$emit('open-credit-note', note.id)">{{ note.number }}</button>
            {{ $t('creditNote.onInvoiceLine', { date: day(note.date), amount: money(note.gross), reason: note.reason }) }}
          </li>
        </ul>
        <p>{{ $t('creditNote.left', { amount: money(invoice.credit.remaining) }) }}</p>
      </div>
      <div v-else-if="invoice.credit?.full_only" class="notice">
        <strong>{{ $t('creditNote.missingTitle') }}</strong>
        <p>{{ $t('creditNote.missingText') }}</p>
      </div>

      <article ref="paper" class="invoice-paper">
        <header class="invoice-header">
          <div class="issuer">
            <img v-if="invoice.issuer.logo" :src="invoice.issuer.logo" alt="" class="issuer-logo" />
            <p class="issuer-name">{{ invoice.issuer.name }}</p>
            <p v-for="line in issuerLines" :key="line">{{ line }}</p>
          </div>
          <div class="meta">
            <h2>{{ title }}</h2>
            <p v-if="invoice.issued"><strong>{{ $t('invoice.number') }}</strong> {{ invoice.invoice_number }}</p>
            <p v-if="invoice.issued"><strong>{{ $t('invoice.date') }}</strong> {{ day(invoice.invoice_date) }}</p>
            <p v-if="note"><strong>{{ $t('creditNote.originalInvoice') }}</strong> {{ $t('creditNote.originalRef', { number: note.invoice_number, date: day(note.invoice_date) }) }}</p>
            <template v-else>
              <p><strong>{{ $t(isRestock ? 'invoice.date' : 'invoice.saleDate') }}</strong> {{ day(invoice.created_at) }}</p>
              <p><strong>{{ $t('invoice.reference') }}</strong> {{ invoice.reference }}</p>
              <p><strong>{{ $t('invoice.status') }}</strong> {{ statusLabel }}</p>
            </template>
          </div>
        </header>

        <p v-if="invoice.status === 'CANCELLED'" class="banner">{{ $t('invoice.cancelledBanner') }}</p>
        <p v-else-if="!invoice.issued && !isRestock && !isQuote" class="banner">{{ $t('invoice.notAnInvoice') }}</p>

        <p v-if="note" class="credit-reason"><strong>{{ $t('creditNote.reason') }}</strong> {{ note.reason }}</p>

        <section class="bill-to">
          <h3>{{ $t(note ? 'creditNote.customer' : isRestock ? 'invoice.requestingDepot' : 'invoice.billedTo') }}</h3>
          <p class="client-name">
            {{ invoice.customer.name || $t('salesHistory.walkInClient') }}
            <span v-if="invoice.customer.depot">({{ invoice.customer.depot }})</span>
          </p>
          <template v-if="forCredits">
            <p v-for="line in partyLines(invoice.customer)" :key="line">{{ line }}</p>
          </template>
          <template v-else>
          <p v-if="invoice.customer.address">{{ invoice.customer.address }}</p>
          <p v-if="invoice.customer.tax_id">{{ $t(`invoice.customerTaxId.${country}`) }} {{ invoice.customer.tax_id }}</p>
          <p v-if="invoice.customer.phone || invoice.customer.email">{{ [invoice.customer.phone, invoice.customer.email].filter(Boolean).join(' · ') }}</p>
          </template>
        </section>

        <table class="items">
          <thead>
            <tr>
              <th>{{ $t('invoice.productDesc') }}</th>
              <th class="num">{{ $t('invoice.qty') }}</th>
              <th class="num">{{ $t(withVat ? 'invoice.unitNet' : 'invoice.unitPrice') }}</th>
              <th v-if="withVat" class="num">{{ $t('invoice.vatRate') }}</th>
              <th class="num">{{ $t(withVat ? 'invoice.lineNet' : 'invoice.total') }}</th>
              <th v-if="withVat" class="num">{{ $t('invoice.lineGross') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="line in invoice.lines" :key="line.id">
              <td>{{ line.description || $t('salesHistory.article') }}<span v-if="note && !line.quantity"> ({{ $t('creditNote.reductionLine') }})</span></td>
              <td class="num">{{ note && !line.quantity ? '' : line.quantity }}</td>
              <td class="num">{{ note && !line.quantity ? '' : money(withVat ? line.unit_net : line.unit_price, 2) }}</td>
              <td v-if="withVat" class="num">{{ formatRate(line.vat_rate, locale) }}</td>
              <td class="num">{{ money(withVat ? line.net : line.total) }}</td>
              <td v-if="withVat" class="num">{{ money(line.gross) }}</td>
            </tr>
            <tr v-if="!invoice.lines.length">
              <td :colspan="withVat ? 6 : 4">{{ $t('invoice.noItems') }}</td>
            </tr>
          </tbody>
        </table>

        <section class="totals">
          <table v-if="withVat">
            <thead>
              <tr>
                <th>{{ $t('invoice.vatRate') }}</th>
                <th class="num">{{ $t('invoice.taxBase') }}</th>
                <th class="num">{{ $t('invoice.vatAmount') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="group in invoice.totals.breakdown" :key="group.rate">
                <td>{{ formatRate(group.rate, locale) }}</td>
                <td class="num">{{ money(group.net) }}</td>
                <td class="num">{{ money(group.vat) }}</td>
              </tr>
            </tbody>
          </table>
          <div v-if="withVat" class="total-row"><span>{{ $t('invoice.netAmount') }}</span><span>{{ money(invoice.totals.net) }}</span></div>
          <div v-if="withVat" class="total-row"><span>{{ $t('invoice.vat') }}</span><span>{{ money(invoice.totals.vat) }}</span></div>
          <div class="total-row grand-total">
            <span>{{ $t(`${note ? 'creditNote' : 'invoice'}.${withVat ? 'grandTotalVat' : 'grandTotal'}`) }}</span><span>{{ money(invoice.totals.gross) }}</span>
          </div>
        </section>

        <p v-if="invoice.vat_mention" class="vat-mention">{{ invoice.vat_mention }}</p>

        <!-- DRC: room for the data of an approved fiscal device. REM is not one: the frame stays empty. -->
        <section v-if="invoice.issued && country === 'CD' && !forCredits" class="fiscal-frame">
          <span class="fiscal-qr"></span>
          <p>{{ $t('invoice.fiscalReserved') }}</p>
        </section>

        <footer class="invoice-footer">
          <p v-if="!note">{{ $t('invoice.thankYou') }}</p>
          <p class="small">{{ $t('invoice.generatedBy') }}</p>
        </footer>
      </article>
    </template>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import axios from 'axios'
import { useI18n } from 'vue-i18n'
import '@fontsource/abeezee/latin.css'
import '@fontsource/ysabeau-office/latin-600.css'
import { formatMoney, formatRate } from '../utils/money.js'
import { creditNotesUrl } from '../utils/creditNotes.js'

const props = defineProps({
  documentId: { type: String, required: true },
  // The same paper prints both: a credit note carries the same legal identity as an invoice.
  // 'credits': invoice or credit note of REM's publisher to this company, for REM Finance credits.
  kind: { type: String, default: 'invoice' } // or 'credit-note', 'credits'
})
const emit = defineEmits(['open-settings', 'issued', 'open-credit-note'])

const { t, locale } = useI18n()
const invoice = ref(null)
const loading = ref(true)
const error = ref('')
const issuing = ref(false)
const issueError = ref('')
const paper = ref(null)
const isAdmin = localStorage.getItem('userRole') === 'ADMIN'

const forCredits = computed(() => props.kind === 'credits')
const endpoint = () => (props.kind === 'credit-note'
  ? creditNotesUrl(`/${props.documentId}`)
  : forCredits.value
  ? `${import.meta.env.VITE_API_URL}/billing/finance-credits/invoices/${props.documentId}`
  : `${import.meta.env.VITE_API_URL}/sales/documents/${props.documentId}/invoice`)
const headers = () => ({ Authorization: `Bearer ${localStorage.getItem('token')}` })

const load = async () => {
  loading.value = !invoice.value
  error.value = ''
  try {
    invoice.value = (await axios.get(endpoint(), { headers: headers() })).data.data
  } catch {
    invoice.value = null
    error.value = t('invoice.loadError')
  } finally {
    loading.value = false
  }
}

const issue = async () => {
  if (!window.confirm(t('invoice.issueConfirm'))) return
  issuing.value = true
  issueError.value = ''
  try {
    await axios.post(endpoint(), {}, { headers: headers() })
    emit('issued')
  } catch (e) {
    issueError.value = e.response?.data?.error || t('common.error')
  } finally {
    issuing.value = false
  }
  await load()
}

const note = computed(() => invoice.value.credit_note || null)
const creditNotes = computed(() => invoice.value.credit?.notes || [])
const isRestock = computed(() => String(invoice.value.type).toUpperCase().includes('RESTOCK'))
const isQuote = computed(() => invoice.value.type === 'QUOTE')
const withVat = computed(() => invoice.value.vat_liable === true)
const country = computed(() => invoice.value.issuer.country || 'ZZ')
const title = computed(() => {
  if (note.value) return t('creditNote.title')
  if (isRestock.value) return t('invoice.purchaseOrder')
  if (isQuote.value) return t('invoice.quote')
  return invoice.value.issued ? t('invoice.invoice') : t('salesHistory.saleReceiptTitle')
})
const statusLabel = computed(() => {
  const key = { PAID: 'statusPaid', CANCELLED: 'statusCancelled' }[invoice.value.status]
  return t(`invoice.${key || (invoice.value.issued ? 'statusDue' : 'statusDraft')}`)
})
const money = (value, extra) => formatMoney(value, invoice.value.currency, locale.value, extra)

const day = (value) => {
  if (!value) return ''
  // "2026-12-27" is a calendar day, not midnight UTC.
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00`) : new Date(value)
  return date.toLocaleDateString(locale.value === 'en' ? 'en-GB' : 'fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

const label = (key, value) => (value ? `${t(`companyLegal.short.${key}`)} ${value}` : null)
const cityLine = (p) => [p.postal_code, p.city].filter(Boolean).join(' ')
// Seller and customer can be in two countries: each shows its own country and every number it has.
const countryName = (p) => p.country_name || (p.country === 'ZZ' || !p.country ? null : new Intl.DisplayNames([locale.value], { type: 'region' }).of(p.country))
const partyLines = (p) => [
  p.address, cityLine(p), countryName(p), label('bce', p.bce), label('vat_number', p.vat_number), label('rccm', p.rccm),
  label(p.country === 'CD' ? 'nif' : 'tax_id', p.nif), label('id_nat', p.id_nat), p.phone, p.email
].filter(Boolean)
const issuerLines = computed(() => {
  const i = invoice.value.issuer
  if (forCredits.value) return partyLines(i)
  const ids = {
    BE: [label('bce', i.bce), label('vat_number', i.vat_number), i.register_court],
    CD: [label('rccm', i.rccm), label('nif', i.nif), label('id_nat', i.id_nat)],
  }[i.country] || [label('rccm', i.rccm), label('tax_id', i.nif)]
  return [i.address, cityLine(i), ...ids, i.phone, i.email].filter(Boolean)
})

// Printing: only the document, from a copy placed next to the application, so nothing around it
// (menu, table, window height) ends up on paper.
let copy = null
const beforePrint = () => {
  if (!paper.value || copy) return
  copy = paper.value.cloneNode(true)
  copy.classList.add('invoice-print-copy')
  document.body.appendChild(copy)
  document.documentElement.classList.add('printing-invoice')
}
const afterPrint = () => {
  copy?.remove()
  copy = null
  document.documentElement.classList.remove('printing-invoice')
}
onMounted(() => {
  window.addEventListener('beforeprint', beforePrint)
  window.addEventListener('afterprint', afterPrint)
})
onBeforeUnmount(() => {
  window.removeEventListener('beforeprint', beforePrint)
  window.removeEventListener('afterprint', afterPrint)
  afterPrint()
})

watch(() => [props.kind, props.documentId], () => { invoice.value = null; load() }, { immediate: true })
defineExpose({ invoice, paper, reload: load, money })
</script>

<style scoped>
.invoice-scroll { flex: 1; overflow-y: auto; background: #FFFAFA; text-align: left; }
.invoice-scroll *, .invoice-print-copy, .invoice-print-copy * { font-family: 'ABeeZee', sans-serif; }
.invoice-scroll h2, .invoice-print-copy h2, .invoice-scroll .issuer-name, .invoice-print-copy .issuer-name { font-family: 'Ysabeau Office', sans-serif; }
.invoice-state { padding: 60px 20px; text-align: center; color: #555; }
.invoice-state-error, .notice-error { color: #c62828; }

.notice { margin: 20px 40px 0; padding: 16px 20px; background: #fff; border: 1px solid #000; border-radius: 8px; font-size: 0.85rem; line-height: 1.5; color: #222; }
.notice ul { margin: 8px 0; padding-left: 20px; }
.notice p { margin-top: 4px; }
.notice-link { background: none; border: none; padding: 0; font: inherit; font-weight: 700; color: #000; text-decoration: underline; cursor: pointer; }
.credit-reason { margin-top: 16px; padding: 8px 12px; border: 1px solid #000; overflow-wrap: anywhere; }
.notice-btn { margin-top: 10px; background: #000; color: #fff; border: none; border-radius: 20px; padding: 8px 18px; font-size: 0.8rem; cursor: pointer; }
.notice-btn:disabled { opacity: 0.5; }

.invoice-paper { font-synthesis: weight; background: #fff; color: #111; padding: 40px; font-size: 0.8rem; line-height: 1.5; }
.invoice-header { display: flex; justify-content: space-between; gap: 32px; padding-bottom: 20px; border-bottom: 2px solid #000; }
.issuer { overflow-wrap: anywhere; }
.issuer-logo { display: block; max-width: 180px; max-height: 80px; margin-bottom: 10px; }
.issuer-name { font-size: 1.25rem; font-weight: 600; line-height: 1.3; }
.meta { text-align: right; flex-shrink: 0; }
.meta h2 { font-size: 1.6rem; font-weight: 600; color: #000; letter-spacing: 1px; margin-bottom: 6px; }
.banner { margin-top: 16px; padding: 8px 12px; border: 1px solid #000; text-align: center; font-weight: 700; }
.bill-to { margin-top: 20px; }
.bill-to h3 { font-size: 0.7rem; text-transform: uppercase; letter-spacing: 1px; color: #555; font-weight: 400; }
.client-name { font-size: 1rem; font-weight: 700; }
.client-name span { font-weight: 400; font-size: 0.85rem; }

.items { width: 100%; border-collapse: collapse; margin-top: 24px; }
.items th { background: #000; color: #fff; padding: 8px 10px; font-size: 0.7rem; font-weight: 400; text-align: left; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.items td { padding: 10px; border-bottom: 1px solid #e5e5e5; vertical-align: top; }
.items tr { break-inside: avoid; }
.items .num, .totals .num { text-align: right; white-space: nowrap; }

.totals { width: 58%; margin: 20px 0 0 auto; break-inside: avoid; }
.totals table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
.totals th { font-size: 0.7rem; font-weight: 400; color: #555; text-align: left; padding: 4px 0; border-bottom: 1px solid #ccc; }
.totals td { padding: 4px 0; }
.total-row { display: flex; justify-content: space-between; gap: 16px; padding: 3px 0; }
.total-row span:last-child { white-space: nowrap; }
.grand-total { margin-top: 6px; padding-top: 8px; border-top: 2px solid #000; font-size: 1.05rem; font-weight: 700; }
.vat-mention { margin-top: 20px; font-weight: 700; }

.fiscal-frame { display: flex; align-items: center; gap: 16px; margin-top: 24px; padding: 12px; border: 1px dashed #999; color: #555; font-size: 0.7rem; break-inside: avoid; }
.fiscal-qr { flex-shrink: 0; width: 72px; height: 72px; border: 1px dashed #bbb; }
.invoice-footer { margin-top: 32px; text-align: center; color: #555; }
.small { font-size: 0.65rem; margin-top: 4px; }

@media (max-width: 700px) {
  .notice { margin: 12px 12px 0; }
  .invoice-paper:not(.invoice-print-copy) { padding: 16px; overflow-x: auto; }
  .invoice-paper:not(.invoice-print-copy) .invoice-header { flex-direction: column; gap: 16px; }
  .invoice-paper:not(.invoice-print-copy) .meta { text-align: left; }
  .invoice-paper:not(.invoice-print-copy) .totals { width: 100%; }
}
</style>

<style>
.invoice-print-copy { display: none; }
@media print {
  @page { size: A4; margin: 14mm; }
  .printing-invoice body { background: #fff; }
  .printing-invoice body > :not(.invoice-print-copy) { display: none !important; }
  .printing-invoice .invoice-print-copy { display: block; padding: 0; }
}
</style>
