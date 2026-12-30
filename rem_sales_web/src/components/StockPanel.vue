<template>
  <!-- Central stock of one item: goods received, inventory correction, history. Administrators only (the API refuses everyone else). -->
  <div class="stock-overlay" @click.self="close">
    <section class="stock-panel" role="dialog" aria-modal="true" :aria-label="$t('stock.title', { name: item.name })">
      <header>
        <div>
          <h2>{{ item.name }}</h2>
          <p v-if="product">{{ $t('stock.now') }} <strong class="stock-now">{{ product.stock }}</strong></p>
        </div>
        <button type="button" class="close" @click="close">{{ $t('common.close') }}</button>
      </header>
      <nav>
        <button v-for="v in ['receipt', 'correction', 'history']" :key="v" type="button" :class="{ active: view === v }" :aria-pressed="view === v" @click="show(v)">{{ $t(`stock.${v}`) }}</button>
      </nav>

      <p v-if="message" class="message" :class="{ failed }" role="status">{{ message }}</p>
      <p v-if="!product && !loadError" class="hint">{{ $t('common.loading') }}</p>
      <div v-else-if="!product">
        <p class="message failed">{{ loadError }}</p>
        <button type="button" class="submit" @click="load()">{{ $t('inventory.retry') }}</button>
      </div>

      <form v-else-if="view === 'receipt'" @submit.prevent="send">
        <label>{{ $t('stock.received') }}
          <input v-model.number="receipt.quantity" name="quantity" type="number" inputmode="numeric" min="1" max="1000000" step="1" required />
        </label>
        <label>{{ $t('stock.supplierRef') }}
          <input v-model="receipt.note" name="note" type="text" maxlength="250" />
        </label>
        <label>{{ $t('stock.newPrice', { currency: product.currency }) }}
          <input v-model.number="receipt.purchasePrice" name="purchasePrice" type="number" inputmode="decimal" min="0" step="0.01" :placeholder="String(product.purchase_price)" />
          <small>{{ $t('stock.priceHint') }}</small>
        </label>
        <p v-if="receipt.quantity > 0" class="preview">{{ product.stock }} + {{ receipt.quantity }} = <strong>{{ product.stock + receipt.quantity }}</strong></p>
        <button type="submit" class="submit" :disabled="sending">{{ $t(sending ? 'stock.sending' : 'stock.saveReceipt') }}</button>
      </form>

      <form v-else-if="view === 'correction'" @submit.prevent="send">
        <label>{{ $t('stock.counted') }}
          <input v-model.number="correction.counted" name="counted" type="number" inputmode="numeric" min="0" max="1000000" step="1" required />
          <small>{{ $t('stock.countHint') }}</small>
        </label>
        <label>{{ $t('stock.reason') }}
          <select v-model="correction.reason" name="reason" required>
            <option value="" disabled>{{ $t('stock.chooseReason') }}</option>
            <option v-for="r in REASONS" :key="r" :value="r">{{ $t(`stock.reasons.${r}`) }}</option>
          </select>
        </label>
        <label>{{ $t(correction.reason === 'OTHER' ? 'stock.detailRequired' : 'stock.detail') }}
          <input v-model="correction.note" name="note" type="text" maxlength="250" :required="correction.reason === 'OTHER'" />
        </label>
        <p v-if="Number.isInteger(correction.counted)" class="preview">{{ product.stock }} → <strong>{{ correction.counted }}</strong> ({{ signed(correction.counted - product.stock) }})</p>
        <button type="submit" class="submit" :disabled="sending">{{ $t(sending ? 'stock.sending' : 'stock.saveCorrection') }}</button>
      </form>

      <div v-else>
        <p class="hint">{{ $t('stock.coverage') }}</p>
        <p v-if="!movements.length" class="empty">{{ $t('stock.noHistory') }}</p>
        <ol v-else class="movements">
          <li v-for="m in movements" :key="m.id">
            <div class="line">
              <strong>{{ $t(`stock.kinds.${m.kind}`) }}</strong>
              <span class="numbers">{{ m.quantity_before }} <b>{{ signed(m.change) }}</b> = {{ m.quantity_after }}</span>
            </div>
            <p>{{ when(m.created_at) }}<template v-if="m.actor"> · {{ m.actor }}</template></p>
            <p v-if="details(m)">{{ details(m) }}</p>
          </li>
        </ol>
        <button v-if="more" type="button" class="submit" :disabled="loadingMore" @click="load(movements.at(-1).id)">{{ $t('stock.older') }}</button>
      </div>
    </section>
  </div>
</template>

<script>
import { requestKeys } from '../utils/requestKeys.js'
// Outside the component: closing the panel after a lost answer and sending the same entry again stays the same request.
const keys = requestKeys()
</script>

<script setup>
import { onMounted, ref } from 'vue'
import axios from 'axios'
import { useI18n } from 'vue-i18n'
import { errorText } from '../utils/errors.js'
import { formatMoney } from '../utils/money.js'
import { outcomeUnknown } from '../utils/requestKeys.js'

const props = defineProps({
  item: { type: Object, required: true }, // { id, name }
  start: { type: String, default: 'receipt' }
})
const emit = defineEmits(['close', 'changed'])
const { t, locale } = useI18n()

const REASONS = ['LOSS', 'BREAKAGE', 'THEFT', 'EXPIRED', 'COUNT_ERROR', 'OTHER']
const emptyReceipt = () => ({ quantity: '', note: '', purchasePrice: '' })
const emptyCorrection = () => ({ counted: '', reason: '', note: '' })

const view = ref(props.start)
const product = ref(null) // as the server knows it: a correction is compared with this stock
const movements = ref([])
const more = ref(false)
const loadError = ref('')
const loadingMore = ref(false)
const receipt = ref(emptyReceipt())
const correction = ref(emptyCorrection())
const sending = ref(false)
const message = ref('')
const failed = ref(false)

const url = (path) => `${import.meta.env.VITE_API_URL}/products/${props.item.id}/${path}`
const headers = { Authorization: `Bearer ${localStorage.getItem('token')}` }

const load = async (before) => {
  loadingMore.value = true
  loadError.value = ''
  try {
    const { data } = await axios.get(url('stock-movements'), { headers, params: before ? { before } : {} })
    movements.value = before ? [...movements.value, ...data.movements] : data.movements
    more.value = data.more
    if (!before) product.value = data.product
  } catch (err) {
    const text = errorText(t, err, t('errors.server'))
    if (product.value) say(text, true)
    else loadError.value = text
  } finally {
    loadingMore.value = false
  }
}

const say = (text, bad = false) => { message.value = text; failed.value = bad }
const show = (v) => {
  view.value = v
  say('')
  load()
}
const close = () => { if (!sending.value) emit('close') }

const send = async () => {
  const isReceipt = view.value === 'receipt'
  const body = isReceipt
    ? { quantity: receipt.value.quantity, note: receipt.value.note, purchasePrice: receipt.value.purchasePrice }
    : { counted: correction.value.counted, expected: product.value.stock, reason: correction.value.reason, note: correction.value.note }
  const path = isReceipt ? 'stock-receipts' : 'stock-corrections'
  sending.value = true
  say('')
  try {
    const { data } = await axios.post(url(path), body, { headers: { ...headers, 'X-Idempotency-Key': keys.for([localStorage.getItem('userId'), url(path), body]) } })
    keys.done()
    receipt.value = emptyReceipt()
    correction.value = emptyCorrection()
    await load()
    say(t(data.replayed ? 'stock.alreadySaved' : 'stock.saved', { stock: product.value.stock }))
    emit('changed')
  } catch (err) {
    if (err.response?.data?.code === 'STOCK_CHANGED') {
      // A sale or a receipt during the count: the count stays on screen, to be checked against the new stock.
      const before = product.value.stock
      await load()
      say(t('stock.changedWhileCounting', { before, now: product.value.stock }), true)
      emit('changed')
    } else say(errorText(t, err, t('errors.server')) + (outcomeUnknown(err) ? ` ${t('stock.sendAgain')}` : ''), true)
  } finally {
    sending.value = false
  }
}

const signed = (n) => (n > 0 ? `+${n}` : String(n))
const when = (value) => new Date(value).toLocaleString(locale.value === 'en' ? 'en-GB' : 'fr-FR', { dateStyle: 'short', timeStyle: 'short' })
const money = (value) => formatMoney(value, product.value.currency, locale.value)
const details = (m) => [
  m.reason && t(`stock.reasons.${m.reason}`), m.note, m.document, m.reseller,
  m.new_purchase_price !== null && t('stock.priceChange', { before: money(m.old_purchase_price), after: money(m.new_purchase_price) })
].filter(Boolean).join(' · ')

onMounted(() => load())
</script>

<style scoped>
.stock-overlay { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.5); z-index: 9999; display: flex; justify-content: center; align-items: center; padding: 12px; box-sizing: border-box; }
.stock-panel { background: #fffafa; color: #111; width: 100%; max-width: 520px; max-height: 92svh; overflow-y: auto; border-radius: 12px; padding: 22px; box-sizing: border-box; font-family: 'ABeeZee', sans-serif; font-size: 0.9rem; text-align: left; }
header { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
h2 { margin: 0; font-size: 1.2rem; overflow-wrap: anywhere; }
header p { margin: 4px 0 0; color: #555; }
button { font: inherit; cursor: pointer; }
.close { flex: none; background: transparent; border: 1px solid #999; border-radius: 20px; padding: 8px 14px; color: #111; }
nav { display: flex; gap: 6px; margin: 16px 0; }
nav button { flex: 1; padding: 11px 6px; border: 1px solid #111; border-radius: 8px; background: transparent; color: #111; font-size: 0.85rem; }
nav button.active { background: #111; color: #fffafa; }
form { display: flex; flex-direction: column; gap: 14px; }
label { display: flex; flex-direction: column; gap: 5px; font-weight: 600; }
/* 16px: the phone does not zoom in on the field. */
input, select { padding: 12px; border: 1px solid #bbb; border-radius: 8px; font: inherit; font-size: 16px; font-weight: 400; background: #fff; color: #111; width: 100%; box-sizing: border-box; }
small, .hint { font-weight: 400; color: #555; line-height: 1.45; font-size: 0.8rem; }
.preview { margin: 0; padding: 10px 12px; background: #f1ecec; border-radius: 8px; }
.submit { width: 100%; padding: 14px; background: #111; color: #fffafa; border: none; border-radius: 8px; font-weight: 700; }
.submit:disabled { opacity: 0.5; cursor: wait; }
.message { margin: 0 0 14px; padding: 10px 12px; border-radius: 8px; background: #e6f4ea; color: #137333; line-height: 1.45; }
.message.failed { background: #fce8e6; color: #a31515; }
.movements { list-style: none; margin: 12px 0; padding: 0; }
.movements li { padding: 11px 0; border-bottom: 1px solid #e2dcdc; }
.movements p { margin: 3px 0 0; color: #555; font-size: 0.8rem; overflow-wrap: anywhere; }
.line { display: flex; justify-content: space-between; gap: 10px; }
.numbers { white-space: nowrap; }
.empty { padding: 20px 0; text-align: center; color: #555; }
</style>
