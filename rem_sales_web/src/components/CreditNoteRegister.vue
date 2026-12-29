<template>
  <div>
    <fieldset class="filter-zone">
      <legend>{{ $t('creditNote.register') }}</legend>
      <div class="filter-grid">
        <label><span>{{ $t('creditNote.from') }}</span><input v-model="from" type="date" :max="to || undefined" class="input-field" /></label>
        <label><span>{{ $t('creditNote.to') }}</span><input v-model="to" type="date" :min="from || undefined" class="input-field" /></label>
        <label class="wide"><span>{{ $t('creditNote.search') }}</span><input v-model="search" type="text" :placeholder="$t('creditNote.searchPlaceholder')" class="input-field" /></label>
        <button type="button" class="export-btn" :disabled="exporting || !totalItems" @click="exportCsv">{{ $t('creditNote.export') }}</button>
      </div>
    </fieldset>
    <p v-if="error" class="register-error" role="alert">{{ error }}</p>

    <p v-if="loading" class="state-feedback">{{ $t('common.loading') }}</p>
    <p v-else-if="!rows.length" class="state-feedback">{{ $t('creditNote.empty') }}</p>
    <div v-else class="table-scroll">
      <table class="register-table">
        <thead>
          <tr>
            <th v-for="c in columns" :key="c.key" :class="{ num: c.amount }">{{ $t(`creditNote.col.${c.key}`) }}</th>
            <th>{{ $t('sales.colActions') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="note in rows" :key="note.id">
            <td class="nowrap"><strong>{{ note.number }}</strong></td>
            <td class="nowrap">{{ day(note.date) }}</td>
            <td class="nowrap">{{ note.invoice_number }}</td>
            <td class="nowrap">{{ day(note.invoice_date) }}</td>
            <td>{{ note.customer || $t('salesHistory.walkInClient') }}</td>
            <td class="reason-cell">{{ note.reason }}</td>
            <td class="num">{{ formatMoney(note.net, note.currency, locale) }}</td>
            <td class="num">{{ formatMoney(note.vat, note.currency, locale) }}</td>
            <td class="num"><strong>{{ formatMoney(note.gross, note.currency, locale) }}</strong></td>
            <td><button type="button" class="action-btn" @click="$emit('open', note.id)">{{ $t('common.consult') }}</button></td>
          </tr>
        </tbody>
        <tfoot>
          <tr v-for="total in totals" :key="total.currency">
            <td colspan="6">{{ $t('creditNote.periodTotal', { count: total.count, currency: total.currency }) }}</td>
            <td class="num">{{ formatMoney(total.net, total.currency, locale) }}</td>
            <td class="num">{{ formatMoney(total.vat, total.currency, locale) }}</td>
            <td class="num">{{ formatMoney(total.gross, total.currency, locale) }}</td>
            <td></td>
          </tr>
        </tfoot>
      </table>
    </div>

    <div v-if="totalPages > 1" class="pagination-bar">
      <button type="button" class="pag-btn" :disabled="page === 1" @click="load(page - 1)">{{ $t('common.previous') }}</button>
      <span>{{ $t('common.page') }} <strong>{{ page }}</strong> {{ $t('common.of') }} <strong>{{ totalPages }}</strong></span>
      <button type="button" class="pag-btn" :disabled="page === totalPages" @click="load(page + 1)">{{ $t('common.next') }}</button>
    </div>
  </div>
</template>

<script setup>
import { onBeforeUnmount, ref, watch } from 'vue'
import axios from 'axios'
import { useI18n } from 'vue-i18n'
import { formatMoney } from '../utils/money.js'
import { authHeaders, creditError, creditNotesUrl } from '../utils/creditNotes.js'
import { csvAmount, downloadCsv, toCsv } from '../utils/csv.js'

defineEmits(['open'])
const { t, te, locale } = useI18n()

const columns = [
  { key: 'number' }, { key: 'date' }, { key: 'invoice' }, { key: 'invoiceDate' }, { key: 'customer' }, { key: 'reason' },
  { key: 'net', amount: true }, { key: 'vat', amount: true }, { key: 'gross', amount: true }
]
const from = ref('')
const to = ref('')
const search = ref('')
const rows = ref([])
const totals = ref([])
const totalItems = ref(0)
const totalPages = ref(1)
const page = ref(1)
const loading = ref(false)
const exporting = ref(false)
const error = ref('')

const fetchRegister = async (extra) => (await axios.get(creditNotesUrl(), {
  headers: authHeaders(),
  params: { from: from.value || undefined, to: to.value || undefined, search: search.value || undefined, ...extra }
})).data

let latest = 0
const load = async (wanted = 1) => {
  const ticket = ++latest
  loading.value = true
  error.value = ''
  try {
    const result = await fetchRegister({ page: wanted, limit: 15 })
    if (ticket !== latest) return
    rows.value = result.data
    totals.value = result.totals
    totalItems.value = result.meta.totalItems
    totalPages.value = result.meta.totalPages
    page.value = wanted
  } catch (e) {
    if (ticket !== latest) return
    rows.value = []
    totalItems.value = 0
    error.value = creditError(e, t, te)
  } finally {
    if (ticket === latest) loading.value = false
  }
}

const day = (value) => new Date(`${value}T00:00:00`)
  .toLocaleDateString(locale.value === 'en' ? 'en-GB' : 'fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })

// Every credit note of the period, not only the page on screen.
const exportCsv = async () => {
  exporting.value = true
  error.value = ''
  try {
    const { data } = await fetchRegister({ all: 'true' })
    const amount = (value) => csvAmount(value, locale.value)
    const header = [...columns.map((c) => t(`creditNote.col.${c.key}`)), t('creditNote.col.currency'), t('creditNote.col.customerTaxId')]
    const lines = data.map((n) => [
      n.number, n.date, n.invoice_number, n.invoice_date, n.customer || t('salesHistory.walkInClient'), n.reason,
      amount(n.net), amount(n.vat), amount(n.gross), n.currency, n.customer_tax_id
    ])
    const period = [from.value, to.value].filter(Boolean).join('_')
    downloadCsv(toCsv([header, ...lines], locale.value), `${t('creditNote.fileName')}${period ? `_${period}` : ''}.csv`)
  } catch (e) {
    error.value = creditError(e, t, te)
  } finally {
    exporting.value = false
  }
}

let timer = null
watch([from, to, search], () => {
  clearTimeout(timer)
  timer = setTimeout(() => load(1), 300)
})
onBeforeUnmount(() => { clearTimeout(timer); latest++ })
load()
defineExpose({ reload: () => load(page.value) })
</script>

<style scoped>
.filter-zone { border: 1px solid #cbd5e1; border-radius: 6px; padding: 16px; margin-bottom: 20px; }
.filter-zone legend { font-size: 0.8rem; font-weight: bold; text-transform: uppercase; padding: 0 8px; }
.filter-grid { display: flex; flex-wrap: wrap; gap: 16px; align-items: flex-end; }
.filter-grid label { display: flex; flex-direction: column; gap: 6px; font-size: 0.75rem; font-weight: 600; color: #475569; }
.filter-grid .wide { flex: 1; min-width: 220px; }
.input-field { padding: 10px 14px; border: 1px solid #cbd5e1; border-radius: 4px; font-size: 0.9rem; outline: none; background: #fff; color: #111; }
.input-field:focus { border-color: #000; }
.export-btn, .pag-btn { background: #000; color: #fff; border: none; border-radius: 4px; padding: 11px 16px; font-size: 0.8rem; font-weight: 600; cursor: pointer; }
.export-btn:disabled, .pag-btn:disabled { background: #cbd5e1; color: #64748b; cursor: not-allowed; }
.register-error { color: #c62828; font-size: 0.85rem; }
.state-feedback { text-align: center; padding: 40px; color: #64748b; }
.table-scroll { overflow-x: auto; }
.register-table { width: 100%; min-width: 1080px; border-collapse: collapse; text-align: left; font-size: 0.85rem; }
.register-table th { background: #f8fafc; color: #475569; font-weight: 600; padding: 12px; border-bottom: 2px solid #e2e8f0; }
.register-table td { padding: 12px; border-bottom: 1px solid #edf2f7; color: #1e293b; }
.register-table tfoot td { border-top: 2px solid #000; font-weight: 700; }
.register-table .num { text-align: right; white-space: nowrap; }
.nowrap { white-space: nowrap; }
.reason-cell { max-width: 260px; overflow-wrap: anywhere; }
.action-btn { background: #f8fafc; border: 1px solid #cbd5e1; cursor: pointer; font-size: 0.8rem; font-weight: 600; color: #0f172a; padding: 6px 10px; border-radius: 4px; }
.action-btn:hover { background: #e2e8f0; }
.pagination-bar { display: flex; justify-content: center; align-items: center; gap: 16px; margin-top: 24px; font-size: 0.85rem; color: #334155; }
</style>
