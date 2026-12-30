<template>
  <ClosingDetail v-if="openId" :id="openId" @close="openId = null" />
  <div v-show="!openId">
    <section class="fiscal-card">
      <h3>{{ $t('fiscal.current') }}</h3>
      <p v-if="currentError" class="fiscal-error" role="alert">{{ currentError }}</p>
      <template v-else-if="current">
        <p>{{ $t('fiscal.currentText', { from: formatDay(current.start, locale), to: formatDay(current.end, locale), zone: current.time_zone }) }}</p>
        <ClosingFigures :totals="current.totals" />
      </template>
      <p v-else-if="current === null">{{ $t('fiscal.nothingYet') }}</p>
      <p v-else>{{ $t('common.loading') }}</p>
      <template v-if="current?.pending">
        <p class="pending">{{ $t('fiscal.pending') }}</p>
        <button type="button" class="fiscal-btn" :disabled="closing" @click="closeNow">{{ $t(closing ? 'fiscal.closing' : 'fiscal.closeNow') }}</button>
      </template>
      <p v-if="closeMessage" class="fiscal-done" role="status">{{ closeMessage }}</p>
      <p v-if="closeError" class="fiscal-error" role="alert">{{ closeError }}</p>
    </section>

    <div class="fiscal-filters">
      <label>{{ $t('fiscal.col.kind') }}
        <select v-model="kind" class="fiscal-input">
          <option value="">{{ $t('fiscal.all') }}</option>
          <option v-for="k in KINDS" :key="k" :value="k">{{ $t(`fiscal.kind.${k}`) }}</option>
        </select>
      </label>
      <label>{{ $t('creditNote.from') }}<input v-model="from" type="date" :max="to || undefined" class="fiscal-input" /></label>
      <label>{{ $t('creditNote.to') }}<input v-model="to" type="date" :min="from || undefined" class="fiscal-input" /></label>
      <button type="button" class="fiscal-btn" :disabled="exporting || !totalItems" @click="exportCsv">{{ $t('fiscal.exportCsv') }}</button>
    </div>
    <p v-if="error || exportError" class="fiscal-error" role="alert">{{ error || exportError }}</p>
    <p v-if="loading" class="fiscal-empty">{{ $t('common.loading') }}</p>
    <p v-else-if="!rows.length" class="fiscal-empty">{{ $t('fiscal.noClosing') }}</p>
    <div v-else class="fiscal-scroll">
      <table class="fiscal-table">
        <thead><tr><th v-for="c in ['sequence', 'kind', 'period', 'invoices', 'credits', 'result', 'closedAt']" :key="c" :class="{ num: ['invoices', 'credits', 'result'].includes(c) }">{{ $t(`fiscal.col.${c}`) }}</th><th></th></tr></thead>
        <tbody>
          <tr v-for="c in rows" :key="c.id">
            <td>{{ c.sequence }}</td>
            <td class="nowrap">{{ $t(`fiscal.kind.${c.kind}`) }}</td>
            <td class="nowrap"><strong>{{ periodLabel(c, locale) }}</strong></td>
            <td class="num">{{ c.invoice_count }}</td>
            <td class="num">{{ c.credit_note_count }}</td>
            <td class="num"><div v-for="x in c.totals" :key="x.currency">{{ formatMoney(x.result.gross, x.currency, locale) }}</div><template v-if="!c.totals.length">0</template></td>
            <td class="nowrap">{{ formatMoment(c.closed_at, locale, c.time_zone) }}</td>
            <td><button type="button" class="fiscal-btn light" @click="openId = c.id">{{ $t('common.consult') }}</button></td>
          </tr>
        </tbody>
      </table>
    </div>
    <FiscalPages :page="page" :total="totalPages" @go="load" />
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import ClosingDetail from './ClosingDetail.vue'
import ClosingFigures from './ClosingFigures.vue'
import FiscalPages from './FiscalPages.vue'
import { downloadCsv, toCsv } from '../utils/csv.js'
import { CLOSING_COLUMNS, KINDS, closingLines, fiscalError, fiscalGet, fiscalPost, formatDay, formatMoment, periodLabel } from '../utils/fiscal.js'
import { formatMoney } from '../utils/money.js'
import { usePagedList } from '../utils/pagedList.js'

const { t, te, locale } = useI18n()
const describe = (e) => fiscalError(e, t, te)
const openId = ref(null)

const kind = ref('')
const from = ref('')
const to = ref('')
const fetchClosings = (extra) => fiscalGet('/closings', { kind: kind.value || undefined, from: from.value || undefined, to: to.value || undefined, ...extra })
const { rows, page, totalPages, totalItems, loading, error, load } = usePagedList(fetchClosings, [kind, from, to], describe)

const current = ref() // undefined while loading, null when there is nothing to close
const currentError = ref('')
const loadCurrent = async () => {
  try {
    current.value = (await fiscalGet('/closings/current')).data
    currentError.value = ''
  } catch (e) {
    currentError.value = await describe(e)
  }
}
loadCurrent()

const closing = ref(false)
const closeMessage = ref('')
const closeError = ref('')
const closeNow = async () => {
  closing.value = true
  closeMessage.value = closeError.value = ''
  try {
    const { data } = await fiscalPost('/closings')
    closeMessage.value = t(data.complete ? 'fiscal.closed' : 'fiscal.closedPartly', { count: data.closed })
  } catch (e) {
    closeError.value = await describe(e)
  }
  await Promise.all([loadCurrent(), load(1)])
  closing.value = false
}

const exporting = ref(false)
const exportError = ref('')
const exportCsv = async () => {
  exporting.value = true
  exportError.value = ''
  try {
    const { data } = await fetchClosings({ all: 'true' })
    const header = CLOSING_COLUMNS.map((c) => t(`fiscal.csv.closings.${c}`))
    const lines = closingLines(data, locale.value).map((l) => [l[0], t(`fiscal.kind.${l[1]}`), ...l.slice(2)])
    downloadCsv(toCsv([header, ...lines], locale.value), `${[t('fiscal.csv.closingsFile'), from.value, to.value].filter(Boolean).join('_')}.csv`)
  } catch (e) {
    exportError.value = await describe(e)
  } finally {
    exporting.value = false
  }
}
</script>

<style scoped>
.pending { margin-top: 12px; }
</style>
