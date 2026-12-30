<template>
  <div>
    <section class="fiscal-card">
      <h3>{{ $t('fiscal.verify.title') }}</h3>
      <p>{{ $t('fiscal.verify.text') }}</p>
      <button type="button" class="fiscal-btn" :disabled="checking" @click="verify">{{ $t(checking ? 'fiscal.verify.running' : 'fiscal.verify.run') }}</button>
      <p v-if="checkError" class="fiscal-error" role="alert">{{ checkError }}</p>
      <div v-if="result" class="result" role="status">
        <p :class="result.ok ? 'fiscal-done' : 'fiscal-error'"><strong>{{ $t(result.ok ? 'fiscal.verify.ok' : 'fiscal.verify.bad') }}</strong></p>
        <p>{{ $t('fiscal.verify.checked', { log: result.checked.log, closings: result.checked.closings, invoices: result.checked.invoices, credits: result.checked.credit_notes, at: formatMoment(result.checked.at, locale) }) }}</p>
        <ul v-if="!result.ok">
          <li v-for="(p, i) in result.problems" :key="i">{{ $t(`fiscal.area.${p.area}`) }} {{ p.reference }} : {{ $t(`fiscal.problem.${p.problem}`) }}</li>
        </ul>
      </div>
    </section>

    <section class="fiscal-card">
      <h3>{{ $t('fiscal.archive.title') }}</h3>
      <p>{{ $t('fiscal.archive.text') }}</p>
      <form class="period" @submit.prevent="download">
        <label>{{ $t('creditNote.from') }}<input v-model="from" type="date" required :max="to || undefined" class="fiscal-input" /></label>
        <label>{{ $t('creditNote.to') }}<input v-model="to" type="date" required :min="from || undefined" class="fiscal-input" /></label>
        <button type="submit" class="fiscal-btn" :disabled="building">{{ $t(building ? 'fiscal.archive.building' : 'fiscal.archive.download') }}</button>
      </form>
      <p v-if="archiveError" class="fiscal-error" role="alert">{{ archiveError }}</p>
      <p v-if="digest" class="result" role="status">{{ $t('fiscal.archive.digest') }}<br /><span class="fiscal-hash">{{ digest }}</span></p>
    </section>

    <section class="fiscal-card">
      <h3>{{ $t('fiscal.limits.title') }}</h3>
      <p>{{ $t('fiscal.limits.scope') }}</p>
      <p>{{ $t('companyLegal.cdNote') }} {{ $t('fiscal.limits.returns') }}</p>
    </section>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { downloadBlob } from '../utils/csv.js'
import { fiscalError, fiscalGet, fiscalPost, formatMoment, sha256 } from '../utils/fiscal.js'

const { t, te, locale } = useI18n()

const checking = ref(false)
const checkError = ref('')
const result = ref(null)
const verify = async () => {
  checking.value = true
  checkError.value = ''
  result.value = null
  try {
    result.value = (await fiscalGet('/verify')).data
  } catch (e) {
    checkError.value = await fiscalError(e, t, te)
  } finally {
    checking.value = false
  }
}

const pad = (n) => String(n).padStart(2, '0')
const now = new Date()
const from = ref(`${now.getFullYear()}-${pad(now.getMonth() + 1)}-01`)
const to = ref(`${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`)
const building = ref(false)
const archiveError = ref('')
const digest = ref('')
const download = async () => {
  building.value = true
  archiveError.value = digest.value = ''
  try {
    const file = await fiscalPost('/archive', { from: from.value, to: to.value }, { responseType: 'blob' })
    downloadBlob(file, `${t('fiscal.archive.fileName')}_${from.value}_${to.value}.zip`)
    digest.value = await sha256(file)
  } catch (e) {
    archiveError.value = await fiscalError(e, t, te)
  } finally {
    building.value = false
  }
}
</script>

<style scoped>
.period { display: flex; flex-wrap: wrap; gap: 16px; align-items: flex-end; }
.fiscal-card .result { margin: 14px 0 0; }
.result ul { margin: 0; padding-left: 20px; font-size: 0.85rem; }
</style>
