<template>
  <div class="legal-card">
    <h3 class="card-title">{{ $t('companyLegal.title') }}</h3>
    <p class="card-subtitle">{{ $t('companyLegal.subtitle') }}</p>

    <p v-if="loadError" class="msg error">{{ $t('companyLegal.loadError') }}</p>
    <form v-else-if="form" class="legal-form" novalidate @submit.prevent="save">
      <p :class="['msg', missing.length ? 'todo' : 'ready']">
        {{ missing.length ? $t('companyLegal.todo') + ' ' + missing.map((f) => $t(`companyLegal.fields.${f}`)).join(', ') + '.' : $t('companyLegal.ready') }}
      </p>

      <label>
        {{ $t('companyLegal.fields.legal_country') }} *
        <select v-model="country" name="legal_country" @change="countryChanged">
          <option :value="null" disabled>{{ $t('companyLegal.choose') }}</option>
          <option v-for="c in countries" :key="c.code" :value="c.code">{{ c.name }}</option>
        </select>
        <span v-if="errors.legal_country" class="field-error">{{ $t(`companyLegal.errors.${errors.legal_country}`) }}</span>
      </label>

      <label v-for="field in fields" :key="field.name">
        {{ $t(`companyLegal.fields.${field.name}`) }}{{ field.required ? ' *' : '' }}
        <input v-model="form[field.name]" :name="field.name" :type="field.name === 'legal_email' ? 'email' : 'text'" :placeholder="placeholder(field.name)" />
        <span v-if="errors[field.name]" class="field-error">{{ $t(`companyLegal.errors.${errors[field.name]}`) }}</span>
      </label>

      <div class="logo-row">
        <span class="label">{{ $t('companyLegal.logo') }}</span>
        <img v-if="form.logo" :src="form.logo" alt="" class="logo-preview" />
        <input type="file" accept="image/png,image/jpeg,image/webp" :aria-label="$t('companyLegal.logo')" @change="pickLogo" />
        <button v-if="form.logo" type="button" class="link-btn" @click="setLogo(null)">{{ $t('companyLegal.removeLogo') }}</button>
        <span v-if="errors.logo" class="field-error">{{ $t(`companyLegal.errors.${errors.logo}`) }}</span>
      </div>

      <fieldset>
        <legend>{{ $t('companyLegal.fields.vat_liable') }} *</legend>
        <label class="radio"><input v-model="form.vat_liable" name="vat_liable" type="radio" :value="true" />{{ $t('companyLegal.liableYes') }}</label>
        <label class="radio"><input v-model="form.vat_liable" name="vat_liable" type="radio" :value="false" />{{ $t('companyLegal.liableNo') }}</label>
        <span v-if="errors.vat_liable" class="field-error">{{ $t('companyLegal.errors.required') }}</span>
      </fieldset>

      <template v-if="form.vat_liable">
        <label>
          {{ $t('companyLegal.fields.vat_rate') }} *
          <input v-model="form.vat_rate" name="vat_rate" type="text" inputmode="decimal" list="vat-rates" />
          <datalist id="vat-rates"><option v-for="r in rates[form.legal_country] || []" :key="r" :value="String(r)" /></datalist>
          <span class="hint">{{ $t(`companyLegal.rateHint.${form.legal_country || 'ZZ'}`) }}</span>
          <span v-if="errors.vat_rate" class="field-error">{{ $t('companyLegal.errors.invalid') }}</span>
        </label>

        <fieldset>
          <legend>{{ $t('companyLegal.pricesTitle') }} *</legend>
          <label class="radio"><input v-model="form.prices_include_vat" name="prices" type="radio" :value="true" />{{ $t('companyLegal.pricesGross') }}</label>
          <label class="radio"><input v-model="form.prices_include_vat" name="prices" type="radio" :value="false" />{{ $t('companyLegal.pricesNet') }}</label>
          <p v-if="!form.prices_include_vat" class="msg todo">{{ $t('companyLegal.pricesNetWarning') }}</p>
        </fieldset>
      </template>

      <label>
        {{ $t('companyLegal.fields.vat_exemption_mention') }}
        <input v-model="form.vat_exemption_mention" name="vat_exemption_mention" type="text" :placeholder="form.vat_liable ? '' : mentions[form.legal_country] || ''" />
        <span class="hint">{{ $t(form.vat_liable ? 'companyLegal.mentionHintLiable' : 'companyLegal.mentionHint') }}</span>
        <span v-if="errors.vat_exemption_mention" class="field-error">{{ $t(`companyLegal.errors.${errors.vat_exemption_mention}`) }}</span>
      </label>

      <p class="hint">{{ $t('companyLegal.frozenNote') }}</p>
      <p v-if="form.legal_country === 'CD'" class="hint">{{ $t('companyLegal.cdNote') }}</p>
      <button type="submit" class="btn-submit" :disabled="saving">{{ saving ? $t('common.loading') : $t('common.save') }}</button>
      <p v-if="message" :class="['msg', failed ? 'error' : 'ready']" role="status">{{ message }}</p>
    </form>
    <p v-else>{{ $t('common.loading') }}</p>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import axios from 'axios'
import { useI18n } from 'vue-i18n'
import { countryCode, countryOptions } from '../utils/countries.js'
import { errorText } from '../utils/errors.js'

const { t, locale } = useI18n()
const url = `${import.meta.env.VITE_API_URL}/company/legal`
const headers = { Authorization: `Bearer ${localStorage.getItem('token')}` }

const form = ref(null)
// ISO code of the company's country. The legal form follows from it: DRC, Belgium, or the general one (ZZ).
const country = ref(null)
const countries = computed(() => countryOptions(locale.value))
const missing = ref([])
const rates = ref({})
const mentions = ref({})
const errors = ref({})
const saving = ref(false)
const failed = ref(false)
const message = ref('')
const loadError = ref(false)
let logoTouched = false

// [field, required]; 'vat' = required when the company is subject to VAT
const FIELDS = {
  CD: [['legal_name', true], ['legal_address', true], ['legal_city', true], ['legal_rccm', true], ['legal_nif', true], ['legal_id_nat'], ['legal_phone'], ['legal_email']],
  BE: [['legal_name', true], ['legal_address', true], ['legal_postal_code', true], ['legal_city', true], ['legal_bce', true], ['legal_vat_number', 'vat'], ['legal_register_court'], ['legal_phone'], ['legal_email']],
  ZZ: [['legal_name', true], ['legal_address', true], ['legal_postal_code'], ['legal_city', true], ['legal_rccm'], ['legal_nif', true], ['legal_phone'], ['legal_email']]
}
const fields = computed(() =>
  (FIELDS[form.value.legal_country] || []).map(([name, required]) => ({ name, required: required === 'vat' ? form.value.vat_liable === true : required === true }))
)
const placeholder = (name) => {
  if (name === 'legal_nif' && form.value.legal_country !== 'CD') return ''
  return {
    legal_rccm: 'CD/KNG/RCCM/00-B-00000', legal_nif: 'A0000000X',
    legal_bce: '0123.456.749', legal_vat_number: 'BE0123456749', legal_register_court: 'RPM Bruxelles'
  }[name] || ''
}

const formOf = (code) => (code ? (['CD', 'BE'].includes(code) ? code : 'ZZ') : null)

const apply = (data) => {
  missing.value = data.missing
  rates.value = data.rates
  mentions.value = data.default_mentions
  const s = { ...data.settings }
  if (s.vat_rate !== null) s.vat_rate = String(Number(s.vat_rate))
  const known = countryCode(data.company.country)
  // The legal choice already saved wins over a country typed by hand at sign-up.
  country.value = ['CD', 'BE'].includes(s.legal_country) ? s.legal_country : known
  s.legal_country = s.legal_country || formOf(known)
  s.legal_name = s.legal_name || data.company.name
  form.value = s
  logoTouched = false
}

const countryChanged = () => {
  form.value.legal_country = formOf(country.value)
  // The standard rate of the chosen country; still editable.
  const standard = rates.value[form.value.legal_country]?.[0]
  form.value.vat_rate = standard === undefined ? '' : String(standard)
}

const setLogo = (value) => {
  form.value.logo = value
  logoTouched = true
  delete errors.value.logo
}

// Reduced in the browser: an invoice does not need more than 480 × 200 pixels.
const pickLogo = async (event) => {
  const file = event.target.files[0]
  event.target.value = ''
  if (!file) return
  try {
    const bitmap = await createImageBitmap(file)
    const ratio = Math.min(1, 480 / bitmap.width, 200 / bitmap.height)
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio))
    canvas.height = Math.max(1, Math.round(bitmap.height * ratio))
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    setLogo(canvas.toDataURL('image/png'))
  } catch {
    errors.value = { ...errors.value, logo: 'invalid' }
  }
}

const save = async () => {
  saving.value = true
  message.value = ''
  errors.value = {}
  try {
    const { logo, ...rest } = { ...form.value, ...(country.value ? { country: country.value } : {}) }
    // Fields hidden for the chosen country are not kept.
    const shown = new Set(fields.value.map((f) => f.name))
    for (const key of Object.keys(rest)) {
      if (key.startsWith('legal_') && key !== 'legal_country' && !shown.has(key)) rest[key] = null
    }
    const { data } = await axios.put(url, logoTouched ? { ...rest, logo } : rest, { headers })
    apply(data)
    failed.value = false
    message.value = t('companyLegal.saved')
    window.dispatchEvent(new CustomEvent('company-legal-saved'))
    if (country.value) localStorage.setItem('companyCountry', country.value)
  } catch (e) {
    failed.value = true
    errors.value = e.response?.data?.errors || {}
    message.value = Object.keys(errors.value).length ? t('companyLegal.fixErrors') : errorText(t, e, t('common.error'))
  } finally {
    saving.value = false
  }
}

onMounted(async () => {
  try {
    apply((await axios.get(url, { headers })).data)
    if (form.value.legal_country && form.value.vat_rate === null) countryChanged()
  } catch {
    loadError.value = true
  }
})
</script>

<style scoped>
.legal-card { padding: 25px; border-radius: 8px; background: #fff; border: 1px solid #eaeaea; box-shadow: 0 2px 8px rgba(0,0,0,0.05); }
.card-title { font-size: 1.2rem; font-weight: bold; color: #333; margin-bottom: 12px; }
.card-subtitle { color: #555; font-size: 0.95rem; margin-bottom: 16px; }
.legal-form { display: flex; flex-direction: column; gap: 15px; }
.legal-form > label, .label, legend { font-size: 0.85rem; color: #444; font-weight: bold; }
.legal-form input:not([type=radio]):not([type=file]), .legal-form select { display: block; width: 100%; margin-top: 5px; padding: 10px; border: 1px solid #ccc; border-radius: 4px; background: #fff; color: #111; font-size: 0.95rem; }
.legal-form input:focus, .legal-form select:focus { outline: none; border-color: #000; }
fieldset { border: 1px solid #ddd; border-radius: 6px; padding: 12px 14px; }
legend { padding: 0 6px; }
.radio { display: flex; gap: 8px; align-items: baseline; padding: 4px 0; font-size: 0.9rem; font-weight: normal; color: #333; }
.logo-row { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; color: #333; font-size: 0.85rem; }
.logo-preview { max-width: 160px; max-height: 70px; border: 1px solid #eee; }
.link-btn { background: none; border: none; text-decoration: underline; cursor: pointer; color: #333; }
.hint { display: block; margin-top: 4px; font-size: 0.8rem; font-weight: normal; color: #666; line-height: 1.5; }
.field-error { display: block; margin-top: 4px; font-size: 0.8rem; font-weight: normal; color: #c62828; }
.msg { font-size: 0.88rem; line-height: 1.5; padding: 10px 12px; border-radius: 6px; }
.todo { background: #fff8e1; color: #6d4c00; }
.ready { background: #e8f5e9; color: #2e7d32; }
.error { background: #ffebee; color: #c62828; }
.btn-submit { background: #000; color: #fff; border: none; padding: 12px 24px; font-weight: bold; border-radius: 6px; cursor: pointer; }
.btn-submit:disabled { background: #999; }
@media (max-width: 768px) { .legal-card { padding: 16px; } }
</style>
