<template>
  <div class="login-container">
    <div class="left-panel">
      <div class="branding">
        <img src="../assets/RobustCodelogowhite.png" alt="Logo REM" class="logo-rem" />
        <h1 class="title">ROBUST ENTERPRISE MANAGEMENT</h1>
      </div>
    </div>

    <div class="right-panel">
      <div class="form-wrapper">
        <h1 class="form-title">{{ $t('oauth.onboardingTitle') }}</h1>
        <p v-if="profile" class="hello">
          {{ $t('oauth.onboardingHello', { name: profile.firstName || profile.email, provider: providerName }) }}
          <br /><span class="email">{{ profile.email }}</span>
        </p>

        <form class="login-form" @submit.prevent="submit">
          <label for="onboarding-company-name">{{ $t('register.companyName') }}</label>
          <CompanyNameCombobox
            v-model="form.companyName"
            input-id="onboarding-company-name"
            :country="registryCountry(form.country)"
            :placeholder="$t('register.companyPlaceholder')"
            required
            @select="onRegistrySelect"
          />

          <div class="name-row">
            <div class="input-half">
              <label>{{ $t('register.country') }}</label>
              <input v-model="form.country" :placeholder="$t('register.countryPlaceholder')" required />
            </div>
            <div class="input-half">
              <label>{{ $t('register.currency') }}</label>
              <select v-model="form.currency" class="currency-select" required>
                <option value="USD">Dollar Américain (USD)</option>
                <option value="EUR">Euro (EUR)</option>
                <option value="CDF">Franc Congolais (CDF)</option>
                <option value="XOF">Franc CFA (XOF)</option>
              </select>
            </div>
          </div>

          <div class="consent-block">
            <label class="consent-label">
              <input v-model="form.acceptedConfidentialityAgreement" type="checkbox" />
              <span>
                {{ $t('register.consentBefore') }}
                <router-link to="/confidentiality-agreement" target="_blank">{{ $t('register.consentLink') }}</router-link>
                {{ $t('register.consentAfter') }}
              </span>
            </label>
          </div>

          <div v-if="error" class="error-msg">{{ error }}</div>

          <button type="submit" :disabled="loading || !form.acceptedConfidentialityAgreement">
            {{ loading ? $t('oauth.submitLoading') : $t('oauth.submit') }}
          </button>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import axios from 'axios'
import { apiUrl } from '../utils/session'
import CompanyNameCombobox from '../components/CompanyNameCombobox.vue'
import { registryCountry } from '../utils/companySuggestions'

const router = useRouter()
const { t } = useI18n()
const loading = ref(false)
const error = ref('')
const profile = ref(null)
const ticket = sessionStorage.getItem('oauthSignupTicket')

const form = reactive({
  companyName: '',
  country: 'République Démocratique du Congo',
  currency: 'USD',
  acceptedConfidentialityAgreement: false,
  // Filled only when a suggestion from the official registry is picked.
  registryId: null,
  registrySource: null,
})

const onRegistrySelect = (ref) => {
  form.registryId = ref?.registryId || null
  form.registrySource = ref?.registrySource || null
}

const providerName = computed(() => (profile.value?.provider === 'microsoft' ? 'Microsoft' : 'Google'))

onMounted(async () => {
  if (!ticket) {
    router.replace('/login')
    return
  }
  try {
    const res = await axios.post(`${apiUrl()}/auth/oauth/signup-ticket`, { ticket })
    profile.value = res.data
  } catch {
    sessionStorage.removeItem('oauthSignupTicket')
    router.replace({ path: '/login', query: { oauth_error: 'expired' } })
  }
})

const submit = async () => {
  loading.value = true
  error.value = ''
  try {
    const res = await axios.post(`${apiUrl()}/auth/oauth/complete-signup`, { ticket, ...form })
    sessionStorage.removeItem('oauthSignupTicket')
    const data = res.data
    localStorage.setItem('token', data.token)
    localStorage.setItem('companyId', data.user.companyId)
    localStorage.setItem('userRole', data.user.role)
    localStorage.setItem('userId', data.user.id)
    localStorage.setItem('resellerId', data.user.id)
    localStorage.setItem('plan_type', data.company.plan_type)
    localStorage.setItem('chosen_plan', data.company.plan_type)
    localStorage.setItem('companyCurrency', data.company.currency)
    localStorage.setItem('is_premium', data.company.is_premium ? 'true' : 'false')
    // A new company has no subscription yet: straight to the plans.
    router.push('/billing')
  } catch (err) {
    error.value = err.response?.data?.error || t('common.error')
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.login-container { display: flex; min-height: 100svh; font-family: 'ABeeZee', sans-serif; }
.left-panel { width: 40%; background-color: #000; display: flex; align-items: center; justify-content: center; padding: 0 10%; box-sizing: border-box; }
.branding { display: flex; flex-direction: column; align-items: center; text-align: center; width: 100%; }
.logo-rem { width: 100%; max-width: 320px; height: auto; margin-bottom: 25px; }
.title { color: #FFFAFA; font-size: min(1.8vw, 30px); letter-spacing: 2px; font-weight: 300; white-space: nowrap; font-family: 'Ysabeau Office', sans-serif; margin: 0; }
.right-panel { flex: 1; background-color: #FFFAFA; display: flex; align-items: center; justify-content: center; padding: 24px; }
.form-wrapper { width: 100%; max-width: 450px; }
.form-title { font-size: 22px; font-weight: bold; margin-bottom: 12px; color: #000; }
.hello { color: #444; margin: 0 0 22px; line-height: 1.5; }
.email { color: #777; font-size: 0.9rem; }
.login-form label { font-weight: 600; margin-bottom: 5px; display: block; color: #333; font-size: 0.9rem; }
.login-form input:not([type="checkbox"]), .currency-select { width: 100%; padding: 12px; margin-bottom: 20px; border: 1px solid #ddd; border-radius: 8px; box-sizing: border-box; font-family: inherit; }
.currency-select { background-color: #fff; cursor: pointer; }
.name-row { display: flex; gap: 15px; }
.input-half { flex: 1; }
.consent-block { margin-bottom: 18px; }
.consent-label { display: flex !important; gap: 10px; align-items: flex-start; font-weight: 400 !important; color: #444; line-height: 1.4; }
.consent-label input { margin-top: 3px; }
.consent-label a { color: #000; font-weight: bold; }
.error-msg { color: #b91c1c; margin-bottom: 14px; font-size: 0.9rem; }
.login-form button[type="submit"] { width: 100%; background-color: #000; color: #fff; padding: 15px; border: none; border-radius: 8px; font-weight: bold; cursor: pointer; }
.login-form button[type="submit"]:disabled { opacity: 0.5; cursor: not-allowed; }
@media (max-width: 768px) {
  .login-container { display: block; }
  .left-panel { display: none; }
  .right-panel { min-height: 100svh; align-items: flex-start; padding: 28px 16px; }
  .name-row { flex-direction: column; gap: 0; }
}
</style>
