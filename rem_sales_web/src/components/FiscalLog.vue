<template>
  <div>
    <div class="fiscal-filters">
      <label>{{ $t('fiscal.col.event') }}
        <select v-model="event" class="fiscal-input">
          <option value="">{{ $t('fiscal.all') }}</option>
          <option v-for="e in EVENTS" :key="e" :value="e">{{ $t(`fiscal.event.${e}`) }}</option>
        </select>
      </label>
      <label>{{ $t('creditNote.from') }}<input v-model="from" type="date" :max="to || undefined" class="fiscal-input" /></label>
      <label>{{ $t('creditNote.to') }}<input v-model="to" type="date" :min="from || undefined" class="fiscal-input" /></label>
      <button type="button" class="fiscal-btn" :disabled="exporting || !totalItems" @click="exportCsv">{{ $t('fiscal.exportCsv') }}</button>
    </div>
    <p v-if="error || exportError" class="fiscal-error" role="alert">{{ error || exportError }}</p>
    <p v-if="loading" class="fiscal-empty">{{ $t('common.loading') }}</p>
    <p v-else-if="!rows.length" class="fiscal-empty">{{ $t('fiscal.noEntry') }}</p>
    <div v-else class="fiscal-scroll">
      <table class="fiscal-table">
        <thead><tr><th v-for="c in ['sequence', 'when', 'event', 'item', 'actor']" :key="c">{{ $t(`fiscal.col.${c}`) }}</th><th></th></tr></thead>
        <tbody>
          <template v-for="e in rows" :key="e.sequence">
            <tr>
              <td>{{ e.sequence }}</td>
              <td class="nowrap">{{ formatMoment(e.occurred_at, locale) }}</td>
              <td>{{ $t(`fiscal.event.${e.event}`) }}</td>
              <td>{{ e.entity_label }}</td>
              <td>{{ e.actor_name || $t('fiscal.system') }}</td>
              <td><button type="button" class="fiscal-btn light" :aria-expanded="open === e.sequence" @click="open = open === e.sequence ? null : e.sequence">{{ $t(open === e.sequence ? 'common.close' : 'common.consult') }}</button></td>
            </tr>
            <tr v-if="open === e.sequence">
              <td colspan="6" class="entry">
                <table v-if="changes(e).length">
                  <thead><tr><th></th><th>{{ $t('fiscal.before') }}</th><th>{{ $t('fiscal.after') }}</th></tr></thead>
                  <tbody><tr v-for="c in changes(e)" :key="c.key"><td>{{ fieldLabel(c.key) }}</td><td>{{ asText(c.before) }}</td><td>{{ asText(c.after) }}</td></tr></tbody>
                </table>
                <p>{{ $t('fiscal.previousHash') }}<br /><span class="fiscal-hash">{{ e.previous_hash }}</span></p>
                <p>{{ $t('fiscal.hash') }}<br /><span class="fiscal-hash">{{ e.hash }}</span></p>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>
    <FiscalPages :page="page" :total="totalPages" @go="load" />
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import FiscalPages from './FiscalPages.vue'
import { downloadCsv, toCsv } from '../utils/csv.js'
import { EVENTS, asText, changes, fiscalError, fiscalGet, formatMoment } from '../utils/fiscal.js'
import { usePagedList } from '../utils/pagedList.js'

const { t, te, locale } = useI18n()
const describe = (e) => fiscalError(e, t, te)
const event = ref('')
const from = ref('')
const to = ref('')
const open = ref(null)
const fetchLog = (extra) => fiscalGet('/audit', { event: event.value || undefined, from: from.value || undefined, to: to.value || undefined, ...extra })
const { rows, page, totalPages, totalItems, loading, error, load } = usePagedList(fetchLog, [event, from, to], describe)

// Fields come from the database: one without a label shows its own name.
const fieldLabel = (key) => (te(`fiscal.field.${key}`) ? t(`fiscal.field.${key}`) : key)

const exporting = ref(false)
const exportError = ref('')
const CSV = ['sequence', 'when', 'event', 'item', 'actor', 'role', 'before', 'after', 'previousHash', 'hash']
const exportCsv = async () => {
  exporting.value = true
  exportError.value = ''
  try {
    const { data } = await fetchLog({ all: 'true' })
    const lines = data.map((e) => [e.sequence, e.occurred_at, t(`fiscal.event.${e.event}`), e.entity_label, e.actor_name, e.actor_role, asText(e.before), asText(e.after), e.previous_hash, e.hash])
    downloadCsv(toCsv([CSV.map((c) => t(`fiscal.csv.log.${c}`)), ...lines], locale.value), `${[t('fiscal.csv.logFile'), from.value, to.value].filter(Boolean).join('_')}.csv`)
  } catch (e) {
    exportError.value = await describe(e)
  } finally {
    exporting.value = false
  }
}
</script>

<style scoped>
.entry { background: #f8fafc; }
.entry table { border-collapse: collapse; margin-bottom: 12px; font-size: 0.8rem; }
.entry th, .entry td { background: transparent; padding: 4px 20px 4px 0; border: none; font-weight: 400; overflow-wrap: anywhere; }
.entry p { margin: 0 0 8px; font-size: 0.75rem; color: #475569; }
</style>
