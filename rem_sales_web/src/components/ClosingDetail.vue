<template>
  <div>
    <div class="bar">
      <button type="button" class="fiscal-btn light" @click="$emit('close')">{{ $t('fiscal.back') }}</button>
      <button v-if="closing" type="button" class="fiscal-btn" @click="print">{{ $t('fiscal.print') }}</button>
    </div>
    <p v-if="error" class="fiscal-error" role="alert">{{ error }}</p>
    <p v-else-if="!closing" class="fiscal-empty">{{ $t('common.loading') }}</p>
    <article v-else ref="paper" class="paper">
      <header>
        <strong class="company">{{ company }}</strong>
        <h2>{{ $t(`fiscal.kindTitle.${closing.kind}`) }}</h2>
        <p>{{ periodLabel(closing, locale) }}</p>
      </header>
      <dl>
        <div><dt>{{ $t('fiscal.col.sequence') }}</dt><dd>{{ closing.sequence }}</dd></div>
        <div><dt>{{ $t('fiscal.period') }}</dt><dd>{{ formatDay(closing.period_start, locale) }} {{ $t('fiscal.to') }} {{ formatDay(closing.period_end, locale) }}</dd></div>
        <div><dt>{{ $t('fiscal.col.closedAt') }}</dt><dd>{{ formatMoment(closing.closed_at, locale, closing.time_zone) }} ({{ closing.time_zone }})</dd></div>
        <div><dt>{{ $t('fiscal.closedBy') }}</dt><dd>{{ closing.closed_by ? closing.closed_by_name || $t('fiscal.administrator') : $t('fiscal.automatic') }}</dd></div>
      </dl>
      <p v-if="closing.final" class="final">{{ $t('fiscal.final') }}</p>
      <ClosingFigures :totals="closing.totals" />
      <footer>
        <p>{{ $t('fiscal.scope') }}</p>
        <p>{{ $t('fiscal.previousHash') }}<br /><span class="hash">{{ closing.previous_hash }}</span></p>
        <p>{{ $t('fiscal.hash') }}<br /><span class="hash">{{ closing.hash }}</span></p>
      </footer>
    </article>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import ClosingFigures from './ClosingFigures.vue'
import { authHeaders } from '../utils/creditNotes.js'
import { fiscalError, fiscalGet, formatDay, formatMoment, periodLabel } from '../utils/fiscal.js'
import { usePrintCopy } from '../utils/printCopy.js'
import axios from 'axios'

const props = defineProps({ id: { type: String, required: true } })
defineEmits(['close'])
const { t, te, locale } = useI18n()
const closing = ref(null)
const company = ref('')
const error = ref('')
const paper = ref(null)
usePrintCopy(paper)
const print = () => window.print()

const load = async () => {
  try {
    const [found, owner] = await Promise.all([
      fiscalGet(`/closings/${props.id}`),
      axios.get(`${import.meta.env.VITE_API_URL}/auth/companies/${localStorage.getItem('companyId')}`, { headers: authHeaders() }).catch(() => null)
    ])
    company.value = (owner?.data?.company || owner?.data)?.name || ''
    closing.value = found.data
  } catch (e) {
    error.value = await fiscalError(e, t, te)
  }
}
load()
</script>

<style scoped>
.bar { display: flex; gap: 12px; margin-bottom: 16px; }
.paper { background: #fff; color: #111; border: 1px solid #eaeaea; border-radius: 8px; padding: 32px; max-width: 820px; font-size: 0.8rem; line-height: 1.5; }
.paper :deep(*) { font-family: 'ABeeZee', sans-serif; }
.paper header { border-bottom: 2px solid #000; padding-bottom: 14px; }
.company { font-size: 1.1rem; }
.paper h2 { font-family: 'Ysabeau Office', sans-serif; font-size: 1.5rem; color: #000; }
dl { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px 24px; margin: 16px 0; }
dt { color: #555; font-size: 0.7rem; }
dd { margin: 0; }
.final { border: 1px solid #000; padding: 8px 12px; }
footer { break-inside: avoid; margin-top: 24px; color: #555; font-size: 0.7rem; }
footer p { margin: 0 0 8px; }
.hash { font-family: ui-monospace, Menlo, monospace; overflow-wrap: anywhere; color: #111; }
@media (max-width: 700px) { .paper:not(.invoice-print-copy) { padding: 16px; } }
@media print { .invoice-print-copy.paper { border: none; max-width: none; } }
</style>
