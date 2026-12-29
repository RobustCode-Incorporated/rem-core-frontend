<template>
  <form class="credit-form" @submit.prevent="submit">
    <h2>{{ $t('creditNote.formTitle', { number: invoiceNumber }) }}</h2>
    <p class="hint">{{ $t(credit.full_only ? 'creditNote.regularise' : 'creditNote.formText') }}</p>

    <fieldset v-if="!credit.full_only">
      <legend>{{ $t('creditNote.what') }}</legend>
      <label v-for="m in ['full', 'quantity', 'discount']" :key="m" class="choice">
        <input v-model="mode" type="radio" name="mode" :value="m" /> {{ $t(`creditNote.mode.${m}`) }}
      </label>
    </fieldset>

    <div v-if="mode !== 'full'" class="table-scroll">
      <table>
        <thead>
          <tr>
            <th>{{ $t('invoice.productDesc') }}</th>
            <th class="num">{{ $t('creditNote.leftQuantity') }}</th>
            <th class="num">{{ $t('creditNote.leftAmount') }}</th>
            <th class="num">{{ $t(mode === 'quantity' ? 'creditNote.quantity' : 'creditNote.reduction', { currency }) }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="line in openLines" :key="line.id">
            <td>{{ line.description || $t('salesHistory.article') }}</td>
            <td class="num">{{ line.quantity }}</td>
            <td class="num">{{ money(line.gross) }}</td>
            <td class="num">
              <input
                v-if="mode === 'quantity'" v-model.number="quantities[line.id]" type="number" min="0" step="1" :max="line.quantity"
                :aria-label="`${$t('creditNote.quantity')} ${line.description || ''}`" class="input-field"
              />
              <input
                v-else v-model="amounts[line.id]" type="text" inputmode="decimal"
                :aria-label="`${$t('creditNote.reduction', { currency })} ${line.description || ''}`" class="input-field"
              />
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- No default: whether the goods came back is a decision, not an assumption. -->
    <fieldset v-if="asksRestock">
      <legend>{{ $t('creditNote.restockQuestion') }}</legend>
      <label class="choice"><input v-model="restock" type="radio" name="restock" :value="true" /> {{ $t('creditNote.restockYes') }}</label>
      <label class="choice"><input v-model="restock" type="radio" name="restock" :value="false" /> {{ $t('creditNote.restockNo') }}</label>
    </fieldset>

    <label class="reason">
      <span>{{ $t('creditNote.reasonLabel') }}</span>
      <textarea v-model="reason" rows="2" maxlength="500" required :placeholder="$t('creditNote.reasonPlaceholder')" class="input-field"></textarea>
    </label>

    <div class="summary" aria-live="polite">
      <template v-if="preview">
        <p v-for="g in preview.breakdown" :key="g.rate">
          <span>{{ $t('creditNote.groupLine', { rate: formatRate(g.rate, locale) }) }}</span><span>{{ money(g.net) }} + {{ money(g.vat) }}</span>
        </p>
        <p class="summary-total"><span>{{ $t('creditNote.amount') }}</span><span>{{ money(preview.gross) }}</span></p>
      </template>
      <p v-else>{{ $t('creditNote.nothingSelected') }}</p>
    </div>
    <p v-if="error" class="form-error" role="alert">{{ error }}</p>

    <div class="form-actions">
      <button type="button" class="btn-secondary" :disabled="saving" @click="$emit('cancel')">{{ $t('creditNote.back') }}</button>
      <button type="submit" class="btn-primary" :disabled="!ready">{{ $t(saving ? 'common.loading' : 'creditNote.submit') }}</button>
    </div>
  </form>
</template>

<script setup>
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import axios from 'axios'
import { useI18n } from 'vue-i18n'
import { formatMoney, formatRate } from '../utils/money.js'
import { authHeaders, creditError, documentCreditNotesUrl } from '../utils/creditNotes.js'

const props = defineProps({
  documentId: { type: String, required: true },
  invoiceNumber: { type: String, required: true },
  currency: { type: String, required: true },
  credit: { type: Object, required: true }
})
const emit = defineEmits(['created', 'cancel'])

const { t, te, locale } = useI18n()
const mode = ref('full')
const quantities = reactive({})
const amounts = reactive({})
const restock = ref(null)
const reason = ref('')
const preview = ref(null)
const error = ref('')
const saving = ref(false)
// One key for this form: a double click or a retry after a network failure cannot issue two credit notes.
const idempotencyKey = crypto.randomUUID()

const money = (value) => formatMoney(value, props.currency, locale.value)
const openLines = computed(() => props.credit.lines.filter((l) => l.quantity > 0))
const asksRestock = computed(() => props.credit.can_restock && mode.value !== 'discount')

const lines = computed(() => {
  if (mode.value === 'full') return []
  return openLines.value
    .map(({ id }) => (mode.value === 'quantity' ? { id, quantity: quantities[id] } : { id, amount: String(amounts[id] ?? '').trim() }))
    .filter((l) => l.quantity || l.amount)
})
const content = computed(() => ({ mode: mode.value, lines: lines.value, restock: asksRestock.value && restock.value === true }))
const ready = computed(() =>
  !saving.value && Boolean(preview.value) && Boolean(reason.value.trim()) && (!asksRestock.value || restock.value !== null))

// The amounts always come from the server: the form does no arithmetic of its own.
let timer = null
let latest = 0
const refresh = async () => {
  const ticket = ++latest
  if (mode.value !== 'full' && !lines.value.length) return
  try {
    const { data } = await axios.post(documentCreditNotesUrl(props.documentId, '/preview'), content.value, { headers: authHeaders() })
    if (ticket === latest) preview.value = data.data
  } catch (e) {
    if (ticket === latest) error.value = creditError(e, t, te)
  }
}
watch(() => JSON.stringify([mode.value, lines.value]), () => {
  latest++
  preview.value = null
  error.value = ''
  clearTimeout(timer)
  timer = setTimeout(refresh, 250)
}, { immediate: true })
onBeforeUnmount(() => { clearTimeout(timer); latest++ })

const submit = async () => {
  if (!ready.value || !window.confirm(t('creditNote.confirm', { amount: money(preview.value.gross) }))) return
  saving.value = true
  error.value = ''
  try {
    const { data } = await axios.post(documentCreditNotesUrl(props.documentId), { ...content.value, reason: reason.value.trim() }, {
      headers: { ...authHeaders(), 'X-Idempotency-Key': idempotencyKey }
    })
    emit('created', data.data)
  } catch (e) {
    error.value = creditError(e, t, te)
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.credit-form { overflow-y: auto; background: #FFFAFA; color: #111; padding: 28px 40px; text-align: left; font-family: 'ABeeZee', sans-serif; font-size: 0.85rem; display: flex; flex-direction: column; gap: 16px; }
.credit-form h2 { font-family: 'Ysabeau Office', sans-serif; font-size: 1.4rem; font-weight: 600; color: #000; margin: 0; }
.hint { color: #555; line-height: 1.5; margin: 0; }
fieldset { border: 1px solid #ddd; border-radius: 8px; background: #fff; padding: 10px 16px 14px; display: flex; flex-wrap: wrap; gap: 8px 24px; }
legend { font-size: 0.75rem; color: #555; padding: 0 6px; }
.choice { display: flex; align-items: center; gap: 8px; cursor: pointer; }
.choice input { accent-color: #000; }
.table-scroll { overflow-x: auto; flex-shrink: 0; }
table { width: 100%; border-collapse: collapse; background: #fff; }
th { background: #000; color: #fff; font-weight: 400; font-size: 0.7rem; text-align: left; padding: 8px 10px; }
td { padding: 8px 10px; border-bottom: 1px solid #e5e5e5; }
.num { text-align: right; white-space: nowrap; }
.input-field { padding: 8px 10px; border: 1px solid #ccc; border-radius: 6px; font: inherit; background: #fff; color: #111; }
.input-field:focus { border-color: #000; outline: none; }
td .input-field { width: 110px; text-align: right; }
.reason { display: flex; flex-direction: column; gap: 6px; }
.reason span { font-size: 0.75rem; color: #555; }
.summary { border-top: 2px solid #000; padding-top: 12px; }
.summary p { display: flex; justify-content: space-between; gap: 16px; margin: 2px 0; color: #555; }
.summary .summary-total { font-size: 1.05rem; font-weight: 700; color: #000; }
.form-error { color: #c62828; margin: 0; }
.form-actions { display: flex; justify-content: flex-end; gap: 12px; }
.form-actions button { border-radius: 20px; padding: 10px 20px; font: inherit; cursor: pointer; border: 1px solid #000; }
.form-actions button:disabled { opacity: 0.4; cursor: not-allowed; }
.btn-primary { background: #000; color: #fff; }
.btn-secondary { background: #fff; color: #000; }
@media (max-width: 700px) { .credit-form { padding: 16px; } }
</style>
