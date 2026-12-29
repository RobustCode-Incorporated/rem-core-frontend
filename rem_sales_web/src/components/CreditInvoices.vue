<template>
  <!-- Invoices of REM's publisher for the credit packs bought by card. Administrators only. -->
  <div class="credit-invoices">
    <h4>{{ $t('credits.invoices.title') }}</h4>
    <p v-if="failed" class="empty" role="alert">{{ $t('credits.invoices.loadError') }}</p>
    <p v-else-if="invoices && !invoices.length" class="empty">{{ $t('credits.invoices.empty') }}</p>
    <ul v-else-if="invoices">
      <li v-for="row in rows" :key="row.id" :class="{ note: row.kind === 'note' }">
        <span class="what">
          {{ $t(`credits.invoices.${row.kind}`, { number: row.number }) }}
          <small>{{ day(row.date) }}<template v-if="row.credits"> · {{ $t('credits.count', row.credits) }}</template></small>
        </span>
        <span class="amount">{{ row.kind === 'note' ? '-' : '' }}{{ formatMoney(row.gross, row.currency, locale) }}</span>
        <button type="button" @click="shown = row">{{ $t('common.consult') }}</button>
      </li>
    </ul>

    <div v-if="shown" class="invoice-overlay" @click.self="shown = null">
      <div class="invoice-modal" role="dialog" aria-modal="true" :aria-label="shown.number">
        <div class="invoice-actions">
          <button type="button" @click="print">{{ $t('credits.invoices.print') }}</button>
          <button type="button" :disabled="saving" @click="download">{{ $t(saving ? 'invoice.generating' : 'credits.invoices.download') }}</button>
          <button type="button" class="close" @click="shown = null">{{ $t('common.close') }}</button>
        </div>
        <p v-if="pdfFailed" class="pdf-error" role="alert">{{ $t('invoice.pdfError') }}</p>
        <InvoiceDocument ref="paper" :document-id="shown.id" kind="credits" />
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import axios from 'axios'
import InvoiceDocument from './InvoiceDocument.vue'
import { apiUrl } from '../utils/session'
import { formatMoney } from '../utils/money.js'

const { locale } = useI18n()
const invoices = ref(null)
const failed = ref(false)
const shown = ref(null)
const paper = ref(null)
const saving = ref(false)
const pdfFailed = ref(false)

const rows = computed(() => (invoices.value || []).flatMap((invoice) => [
  { ...invoice, kind: 'invoice' },
  ...invoice.creditNotes.map((note) => ({ ...note, kind: 'note' }))
]))
const day = (value) => new Date(`${value}T00:00:00`).toLocaleDateString(locale.value === 'en' ? 'en-GB' : 'fr-FR')

async function load() {
  try {
    const { data } = await axios.get(`${apiUrl()}/billing/finance-credits/invoices`, { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } })
    invoices.value = data.data
    failed.value = false
  } catch {
    failed.value = true
  }
}

const print = () => window.print()
async function download() {
  if (!paper.value?.paper) return
  saving.value = true
  pdfFailed.value = false
  try {
    // Loaded on demand: most visits to this page never make a PDF.
    const { elementToPdf } = await import('../utils/pdf.js')
    const pdf = await elementToPdf(paper.value.paper)
    pdf.save(`${shown.value.number}.pdf`)
  } catch (error) {
    console.error('PDF', error)
    pdfFailed.value = true
  } finally {
    saving.value = false
  }
}

watch(shown, () => { pdfFailed.value = false })
onMounted(load)
defineExpose({ reload: load })
</script>

<style scoped>
.credit-invoices { width: 100%; max-width: 520px; margin-top: 30px; text-align: left; }
h4 { font-family: 'Ysabeau Office', sans-serif; font-weight: 400; font-size: 1.2rem; margin: 0 0 10px; color: #fff; }
.empty { color: #888; font-size: 0.85rem; }
ul { list-style: none; margin: 0; padding: 0; }
li { display: flex; align-items: center; gap: 12px; padding: 10px 6px; border-bottom: 1px solid #2a2a2a; color: #d1d1d1; font-size: 0.9rem; }
li.note { padding-left: 22px; }
.what { flex: 1; min-width: 0; }
.what small { display: block; color: #888; font-size: 0.8rem; margin-top: 2px; }
.amount { font-weight: 700; white-space: nowrap; }
li button { background: transparent; color: #fff; border: 1px solid #555; border-radius: 20px; padding: 6px 14px; font: inherit; font-size: 0.8rem; cursor: pointer; }
li button:hover { border-color: #fff; }

.invoice-overlay { position: fixed; inset: 0; z-index: 9999; display: flex; align-items: center; justify-content: center; background: rgba(0, 0, 0, 0.6); }
.invoice-modal { width: 94%; max-width: 800px; max-height: 92vh; display: flex; flex-direction: column; overflow: hidden; background: #fffafa; border-radius: 8px; }
.invoice-actions { display: flex; flex-wrap: wrap; gap: 10px; padding: 12px 20px; background: #000; }
.invoice-actions button { background: #fff; color: #000; border: 1px solid #fff; border-radius: 20px; padding: 8px 16px; font: inherit; font-size: 0.85rem; cursor: pointer; }
.invoice-actions .close { margin-left: auto; background: transparent; color: #fff; border-color: #555; }
.invoice-actions button:disabled { opacity: 0.6; cursor: default; }
.pdf-error { margin: 0; padding: 10px 20px; background: #ffebee; color: #c62828; font-size: 0.85rem; }
</style>
