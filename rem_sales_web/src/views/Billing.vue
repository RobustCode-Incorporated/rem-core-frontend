<template>
  <div class="billing-container">
    <header class="billing-header">
      <img src="../assets/RobustCodelogowhite.png" alt="Logo REM" class="brand-logo" />
      <h1 class="main-title">{{ $t('billing.title') }}</h1>
      <p class="subtitle">{{ $t('billing.subtitle') }}</p>
    </header>
    
    <div v-if="errorMessage" class="error-banner">
      <span class="error-icon">⚠️</span> {{ errorMessage }}
    </div>

    <div v-if="canSubscribe || showFinanceTab" class="provider-switch" role="tablist">
      <template v-if="canSubscribe">
        <button type="button" :class="['provider-btn', { active: provider === 'flexpaie' }]" @click="provider = 'flexpaie'">
          {{ $t('billing.methodFlexpaie') }}
        </button>
        <button type="button" :class="['provider-btn', { active: provider === 'stripe' }]" @click="provider = 'stripe'">
          {{ $t('billing.methodStripe') }}
        </button>
      </template>
      <button v-else type="button" :class="['provider-btn', { active: provider !== 'finance' }]" @click="provider = 'stripe'">
        {{ $t('billing.tabSubscription') }}
      </button>
      <button v-if="showFinanceTab" type="button" :class="['provider-btn', { active: provider === 'finance' }]" @click="provider = 'finance'">
        {{ $t('credits.tab') }}
      </button>
    </div>

    <!-- Rien à souscrire ici, mais les jetons restent accessibles dans leur onglet. -->
    <div v-if="!canSubscribe && provider !== 'finance'" class="access-notice" role="status">
      <p>{{ $t(isAdmin ? 'billing.alreadySubscribed' : 'billing.adminOnly') }}</p>
      <router-link v-if="stripeActive" :to="homePath" class="notice-link">{{ $t('billing.backToDashboard') }}</router-link>
    </div>

    <template v-else-if="provider === 'stripe'">
    <div class="billing-mode-selector">
      <button 
        type="button" 
        class="selector-btn"
        :class="{ active: !skipTrialMode }" 
        @click="skipTrialMode = false"
      >
        {{ $t('billing.option1') }}
      </button>
      <button 
        type="button" 
        class="selector-btn"
        :class="{ active: skipTrialMode }" 
        @click="skipTrialMode = true"
      >
        {{ $t('billing.option2') }}
      </button>
    </div>

    <div class="plans-grid">
      <div class="plan-card" :class="{ 'disabled-card': activeLoadingId && activeLoadingId !== PLAN_IDS.ENTREE }">
        <div class="plan-header">
          <h3>{{ $t('billing.entreeTitle') }}</h3>
          <p class="plan-desc">{{ $t('billing.entreeDesc') }}</p>
        </div>
        <div class="price-container">
          <span class="currency">€</span>
          <span class="amount">249</span>
          <span class="period">{{ $t('billing.perMonth') }}</span>
        </div>
        <ul class="features-list">
          <li>{{ $t('billing.entreeF1') }}</li>
          <li>{{ $t('billing.entreeF2') }}</li>
          <li>{{ $t('billing.entreeF3') }}</li>
          <li v-if="skipTrialMode" class="immediate-activation">{{ $t('billing.immediateActivation') }}</li>
          <li v-else>{{ $t('billing.freeTrial') }}</li>
        </ul>
        <button 
          @click="handleSubscription(PLAN_IDS.ENTREE)" 
          :disabled="activeLoadingId !== null"
          class="btn-plan base-btn"
        >
          <span v-if="activeLoadingId === PLAN_IDS.ENTREE" class="loader"></span>
          <span v-else>{{ skipTrialMode ? $t('billing.payAndActivate') : $t('billing.selectPlan') }}</span>
        </button>
      </div>

      <div class="plan-card featured" :class="{ 'disabled-card': activeLoadingId && activeLoadingId !== PLAN_IDS.STANDARD }">
        <div class="pop-badge">{{ $t('billing.recommended') }}</div>
        <div class="plan-header">
          <h3>{{ $t('billing.standardTitle') }}</h3>
          <p class="plan-desc">{{ $t('billing.standardDesc') }}</p>
        </div>
        <div class="price-container">
          <span class="currency">€</span>
          <span class="amount">549</span>
          <span class="period">{{ $t('billing.perMonth') }}</span>
        </div>
        <ul class="features-list">
          <li>{{ $t('billing.standardF1') }}</li>
          <li>{{ $t('billing.standardF2') }}</li>
          <li>{{ $t('billing.standardF3') }}</li>
          <li v-if="skipTrialMode" class="immediate-activation">{{ $t('billing.immediateActivation') }}</li>
          <li v-else>{{ $t('billing.freeTrial') }}</li>
        </ul>
        <button 
          @click="handleSubscription(PLAN_IDS.STANDARD)" 
          :disabled="activeLoadingId !== null"
          class="btn-plan featured-btn"
        >
          <span v-if="activeLoadingId === PLAN_IDS.STANDARD" class="loader loader-dark"></span>
          <span v-else>{{ skipTrialMode ? $t('billing.payAndActivate') : $t('billing.selectPlan') }}</span>
        </button>
      </div>

      <div class="plan-card" :class="{ 'disabled-card': activeLoadingId && activeLoadingId !== PLAN_IDS.PRO }">
        <div class="plan-header">
          <h3>{{ $t('billing.proTitle') }}</h3>
          <p class="plan-desc">{{ $t('billing.proDesc') }}</p>
        </div>
        <div class="price-container">
          <span class="currency">€</span>
          <span class="amount">899</span>
          <span class="period">{{ $t('billing.perMonth') }}</span>
        </div>
        <ul class="features-list">
          <li>{{ $t('billing.proF1') }}</li>
          <li>{{ $t('billing.proF2') }}</li>
          <li>{{ $t('billing.proF3') }}</li>
          <li v-if="skipTrialMode" class="immediate-activation">{{ $t('billing.immediateActivation') }}</li>
          <li v-else>{{ $t('billing.freeTrial') }}</li>
        </ul>
        <button 
          @click="handleSubscription(PLAN_IDS.PRO)" 
          :disabled="activeLoadingId !== null"
          class="btn-plan base-btn"
        >
          <span v-if="activeLoadingId === PLAN_IDS.PRO" class="loader"></span>
          <span v-else>{{ skipTrialMode ? $t('billing.payAndActivate') : $t('billing.selectPlan') }}</span>
        </button>
      </div>
    </div>
    </template>

    <!-- FlexPaie : mobile money & carte (RDC). Pas de prélèvement automatique :
         chaque paiement prolonge l'accès du nombre de mois choisi. -->
    <section v-else-if="provider === 'flexpaie'" class="flex-section">
      <p class="flex-intro">{{ $t('billing.flexIntro') }}</p>

      <p v-if="accessLine" class="access-line">{{ accessLine }}</p>

      <div v-if="flexStatus" :class="['flex-status', flexStatus.kind]">
        <span v-if="flexStatus.kind === 'waiting'" class="loader"></span>
        {{ flexStatus.text }}
      </div>

      <div v-if="overview && !flexEnabled" class="flex-disabled">
        <p>{{ $t(overview.flexpaie?.trialEligible ? 'billing.flexNotEnabledTrial' : 'billing.flexNotEnabled') }}</p>
        <button v-if="overview.flexpaie?.trialEligible" type="button" class="btn-plan featured-btn" :disabled="flexBusy" @click="startTrial">{{ $t('billing.trialCta') }}</button>
      </div>

      <template v-if="flexEnabled">
        <div class="plans-grid">
          <button
            v-for="plan in flexPlans"
            :key="plan.key"
            type="button"
            :class="['plan-card', 'flex-plan', { featured: plan.key === 'standard', selected: selectedPlan === plan.key }]"
            @click="selectedPlan = plan.key"
          >
            <div v-if="plan.key === 'standard'" class="pop-badge">{{ $t('billing.recommended') }}</div>
            <div class="plan-header">
              <h3>{{ $t(plan.title) }}</h3>
              <p class="plan-desc">{{ $t(plan.desc) }}</p>
            </div>
            <div class="price-container">
              <span class="amount">{{ formatMoney(plan.price, flexCurrency) }}</span>
              <span class="period">{{ $t('billing.perMonth') }}</span>
            </div>
            <ul class="features-list">
              <li v-for="f in plan.features" :key="f">{{ $t(f) }}</li>
            </ul>
          </button>
        </div>

        <div class="flex-form">
          <div class="flex-row">
            <label>
              {{ $t('billing.duration') }}
              <select v-model.number="months">
                <option v-for="m in overview.flexpaie.months" :key="m" :value="m">{{ durationLabel(m) }}</option>
              </select>
            </label>
            <label v-if="currencies.length > 1">
              {{ $t('billing.currency') }}
              <select v-model="flexCurrency">
                <option v-for="c in currencies" :key="c" :value="c">{{ c }}</option>
              </select>
            </label>
          </div>

          <div class="method-row">
            <span class="method-label">{{ $t('billing.payWith') }}</span>
            <label :class="['method-option', { active: method === 'mobile' }]">
              <input v-model="method" type="radio" value="mobile" /> {{ $t('billing.mobile') }}
            </label>
            <label :class="['method-option', { active: method === 'card' }]">
              <input v-model="method" type="radio" value="card" /> {{ $t('billing.card') }}
            </label>
          </div>

          <label v-if="method === 'mobile'" class="phone-field">
            {{ $t('billing.phoneLabel') }}
            <input v-model="phone" type="tel" inputmode="tel" :placeholder="$t('billing.phonePlaceholder')" />
          </label>

          <div class="total-row">
            <span>{{ $t('billing.total') }}</span>
            <strong>{{ formatMoney(total, flexCurrency) }}</strong>
          </div>

          <button type="button" class="btn-plan featured-btn" :disabled="flexBusy || (method === 'mobile' && !phone)" @click="payWithFlexpaie">
            <span v-if="flexBusy" class="loader loader-dark"></span>
            <span v-else>{{ $t('billing.payAmount', { amount: formatMoney(total, flexCurrency) }) }}</span>
          </button>

          <div v-if="overview.flexpaie.trialEligible" class="trial-box">
            <button type="button" class="btn-plan base-btn" :disabled="flexBusy" @click="startTrial">{{ $t('billing.trialCta') }}</button>
            <p>{{ $t('billing.trialNote') }}</p>
          </div>
        </div>
      </template>
    </section>

    <!-- REM Finance : jetons prépayés. FlexPaie en RDC, carte (Stripe) pour les entreprises en euros. -->
    <section v-else-if="provider === 'finance'" class="flex-section credits-section">
      <!-- Nothing is counted today. What the company already has stays visible. -->
      <template v-if="credits && !credits.metered">
        <p class="flex-intro">{{ $t(credits.paused ? 'credits.freeForNow' : 'credits.included') }}</p>
        <div v-if="creditStatus" :class="['flex-status', creditStatus.kind]">
          <span v-if="creditStatus.kind === 'waiting'" class="loader"></span>
          {{ creditStatus.text }}
          <button v-if="creditStatus.order" type="button" class="status-retry" @click="waitForCardPayment(creditStatus.order)">{{ $t('activation.retry') }}</button>
        </div>
        <div v-if="credits.balance > 0" class="credit-balance">
          <span class="credit-balance-label">{{ $t('credits.balance') }}</span>
          <strong class="credit-balance-value">{{ $t('credits.count', credits.balance) }}</strong>
          <span class="credit-balance-expiry">{{ $t('credits.kept') }}</span>
        </div>
        <CreditInvoices v-if="payByCard && isAdmin" ref="creditInvoices" />
      </template>
      <p v-else-if="creditsError" class="flex-disabled">{{ creditsError }}</p>
      <div v-else-if="!credits" class="flex-status waiting"><span class="loader"></span></div>

      <template v-else>
        <p class="flex-intro">{{ $t(payByCard ? 'credits.introCard' : 'credits.intro') }}</p>

        <div class="credit-balance">
          <span class="credit-balance-label">{{ $t('credits.balance') }}</span>
          <strong class="credit-balance-value">{{ $t('credits.count', credits.balance) }}</strong>
          <span v-if="credits.expiresAt && credits.balance > 0" class="credit-balance-expiry">
            {{ $t('credits.expiresOn', { date: formatDate(credits.expiresAt) }) }}
          </span>
        </div>
        <p class="credit-note">{{ $t('credits.validityNote', { welcome: credits.welcomeCredits, months: credits.validityMonths }) }}</p>

        <div v-if="creditStatus" :class="['flex-status', creditStatus.kind]">
          <span v-if="creditStatus.kind === 'waiting'" class="loader"></span>
          {{ creditStatus.text }}
          <button v-if="creditStatus.order" type="button" class="status-retry" @click="waitForCardPayment(creditStatus.order)">{{ $t('activation.retry') }}</button>
        </div>

        <p v-if="!credits.paymentEnabled" class="flex-disabled">{{ $t(payByCard ? 'credits.cardUnavailable' : 'billing.flexNotEnabled') }}</p>
        <p v-else-if="!credits.canPurchase" class="flex-disabled">{{ $t('credits.adminOnly') }}</p>
        <!-- The invoice carries the customer's legal identity: asked for before paying. -->
        <div v-else-if="missingIdentity.length" class="identity-notice" role="status">
          <strong>{{ $t('credits.identity.title') }}</strong>
          <p>{{ $t('credits.identity.text', { fields: missingIdentity.map((f) => $t(`companyLegal.fields.${f}`)).join(', ') }) }}</p>
          <button type="button" class="status-retry" @click="identityOpen = true">{{ $t('credits.identity.open') }}</button>
        </div>

        <div v-if="credits.packs.length" class="plans-grid credit-packs">
          <button
            v-for="pack in credits.packs"
            :key="pack.id"
            type="button"
            :disabled="!canBuyCredits"
            :class="['plan-card', 'flex-plan', 'credit-pack', { selected: creditPack === pack.id }]"
            @click="creditPack = pack.id"
          >
            <div v-if="pack.bonusPercent > 0" class="pop-badge">{{ $t('credits.bonus', { n: pack.bonusPercent }) }}</div>
            <div class="plan-header">
              <h3>{{ $t(`credits.packs.${pack.id}`) }}</h3>
              <p class="plan-desc">{{ $t('credits.count', pack.credits) }}</p>
            </div>
            <div class="credit-prices">
              <span v-for="(c, i) in creditCurrencies" :key="c" :class="i === 0 ? 'credit-price-main' : 'credit-price-alt'">
                {{ formatMoney(packAmount(pack, c), c) }}
              </span>
            </div>
          </button>
        </div>

        <div v-if="canBuyCredits && selectedPack" class="flex-form">
          <div v-if="!payByCard" class="flex-row">
            <label>
              {{ $t('billing.currency') }}
              <select v-model="creditCurrency">
                <option v-for="c in creditCurrencies" :key="c" :value="c">{{ c }}</option>
              </select>
            </label>
          </div>

          <div v-if="!payByCard" class="method-row">
            <span class="method-label">{{ $t('billing.payWith') }}</span>
            <label :class="['method-option', { active: creditMethod === 'mobile' }]">
              <input v-model="creditMethod" type="radio" value="mobile" /> {{ $t('billing.mobile') }}
            </label>
            <label :class="['method-option', { active: creditMethod === 'card' }]">
              <input v-model="creditMethod" type="radio" value="card" /> {{ $t('billing.card') }}
            </label>
          </div>

          <label v-if="creditByPhone" class="phone-field">
            {{ $t('billing.phoneLabel') }}
            <input v-model="creditPhone" type="tel" inputmode="tel" :placeholder="$t('billing.phonePlaceholder')" />
          </label>

          <div class="total-row">
            <span>{{ $t('billing.total') }}</span>
            <strong>{{ formatMoney(packAmount(selectedPack, creditCurrency), creditCurrency) }}</strong>
          </div>
          <p v-if="payByCard" class="credit-note card-note">{{ taxNote }} {{ $t('credits.cardNote') }}</p>

          <button type="button" class="btn-plan featured-btn" :disabled="creditBusy || (creditByPhone && !creditPhone)" @click="buyCredits">
            <span v-if="creditBusy" class="loader loader-dark"></span>
            <span v-else>{{ $t('credits.buy', { credits: $t('credits.count', selectedPack.credits), amount: formatMoney(packAmount(selectedPack, creditCurrency), creditCurrency) }) }}</span>
          </button>
        </div>

        <CreditInvoices v-if="payByCard && isAdmin" ref="creditInvoices" />

        <div class="credit-costs">
          <h4>{{ $t('credits.costsTitle') }}</h4>
          <ul>
            <li v-for="key in ['document', 'statement', 'paymentOrder', 'closingExport', 'report']" :key="key">{{ $t(`credits.costs.${key}`) }}</li>
          </ul>
        </div>

        <div class="credit-history">
          <h4>{{ $t('credits.historyTitle') }}</h4>
          <p v-if="!credits.history.length" class="credit-note">{{ $t('credits.historyEmpty') }}</p>
          <table v-else>
            <tbody>
              <tr v-for="(row, i) in credits.history" :key="i">
                <td>{{ formatDate(row.createdAt) }}</td>
                <td>{{ $t(`credits.kinds.${row.kind}`) }}<span v-if="row.action" class="credit-action"> · {{ row.action }}</span></td>
                <td :class="['credit-delta', row.delta >= 0 ? 'plus' : 'minus']">{{ row.delta > 0 ? '+' : '' }}{{ row.delta }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </section>

    <!-- The same form as in the settings, which are out of reach without a REM subscription. -->
    <div v-if="identityOpen" class="identity-overlay" @click.self="closeIdentity">
      <div class="identity-modal" role="dialog" aria-modal="true">
        <button type="button" class="identity-close" @click="closeIdentity">{{ $t('credits.identity.back') }}</button>
        <CompanyLegalSettings />
      </div>
    </div>
  </div>
</template>

<script setup>
import { countryCode } from '../utils/countries.js'
import { errorText } from '../utils/errors.js'
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import axios from 'axios'
import { apiUrl } from '../utils/session'
import { hasAccess, storeAccess } from '../utils/subscription.js'
import { formatRate } from '../utils/money.js'
import CompanyLegalSettings from '../components/CompanyLegalSettings.vue'
import CreditInvoices from '../components/CreditInvoices.vue'

const { t, locale } = useI18n()

// Centralisation des IDs Stripe
const PLAN_IDS = {
  ENTREE: 'price_1UEEPPJIC2dbGq3pDr7dpZaZ',
  STANDARD: 'price_1UEEWCJIC2dbGq3puVWcPNbT',
  PRO: 'price_1UEEUbJIC2dbGq3p5cpzerQR'
}

const CHECKOUT_ERRORS = {
  ALREADY_SUBSCRIBED: 'billing.alreadySubscribed',
  ACTIVATION_PENDING: 'billing.activationPending',
  ADMIN_ONLY: 'billing.adminOnly'
}

// Only the administrator pays (checked by the server too).
const isAdmin = localStorage.getItem('userRole') === 'ADMIN'
const homePath = localStorage.getItem('userRole') === 'STAFF' ? '/reseller-dashboard' : '/dashboard'

const activeLoadingId = ref(null)
const errorMessage = ref('')

// 🌟 État local réactif : Contrôle si on passe l'essai ou non
const skipTrialMode = ref(false)

const handleSubscription = async (priceId) => {
  activeLoadingId.value = priceId
  errorMessage.value = ''
  
  try {
    const token = localStorage.getItem('token')
    const targetUrl = `${import.meta.env.VITE_API_URL}/stripe/checkout`
    
    // ✨ On envoie la valeur exacte sélectionnée sur l'écran au backend
    const response = await axios.post(
      targetUrl,
      { 
        planPriceId: priceId,
        skipTrial: skipTrialMode.value 
      },
      { headers: { Authorization: `Bearer ${token}` } }
    )
    
    if (response.data.url) {
      window.location.href = response.data.url
    } else {
      throw new Error("L'API de paiement n'a renvoyé aucune URL valide.")
    }
  } catch (err) {
    const known = CHECKOUT_ERRORS[err.response?.data?.code]
    errorMessage.value = known ? t(known) : err.response?.data?.error || t('billing.stripeError')
    activeLoadingId.value = null
  }
}
// ── FlexPaie ────────────────────────────────────────────────────────────────
const route = useRoute()
const router = useRouter()
const apiBase = apiUrl()
const authHeaders = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } })

const provider = ref('stripe')
const overview = ref(null)
const selectedPlan = ref('standard')
const months = ref(1)
const flexCurrency = ref('USD')
const method = ref('mobile')
const phone = ref('')
const flexBusy = ref(false)
const flexStatus = ref(null)

// A running card subscription renews by itself: nothing to buy here.
const stripeActive = computed(() => overview.value?.company?.billing_provider === 'stripe' && hasAccess(overview.value.company))
// Subscribing is for the administrator of a company without a running card subscription.
const canSubscribe = computed(() => isAdmin && !stripeActive.value)
const flexEnabled = computed(() => Boolean(overview.value?.flexpaie?.enabled))
const currencies = computed(() => Object.keys(overview.value?.flexpaie?.prices || {}))
const priceTable = computed(() => overview.value?.flexpaie?.prices?.[flexCurrency.value] || {})
const flexPlans = computed(() => [
  { key: 'entree', price: priceTable.value['entrée'], title: 'billing.entreeTitle', desc: 'billing.entreeDesc', features: ['billing.entreeF1', 'billing.entreeF2', 'billing.entreeF3'] },
  { key: 'standard', price: priceTable.value.standard, title: 'billing.standardTitle', desc: 'billing.standardDesc', features: ['billing.standardF1', 'billing.standardF2', 'billing.standardF3'] },
  { key: 'pro', price: priceTable.value.pro, title: 'billing.proTitle', desc: 'billing.proDesc', features: ['billing.proF1', 'billing.proF2', 'billing.proF3'] },
])
// Totals come from the server (prepayment discounts included) so the page shows
// exactly what FlexPaie will charge.
const PLAN_KEY = { entree: 'entrée', standard: 'standard', pro: 'pro' }
const total = computed(() => {
  const t = overview.value?.flexpaie?.totals?.[flexCurrency.value]?.[PLAN_KEY[selectedPlan.value]]?.[months.value]
  if (t !== undefined) return t
  const plan = flexPlans.value.find((p) => p.key === selectedPlan.value)
  return (plan?.price || 0) * months.value
})
function durationLabel(m) {
  const base = t('billing.monthsOption', { n: m })
  if (m === 1) return base
  if (m === 12) return `${base} · ${t('billing.twoFree')}`
  const factor = overview.value?.flexpaie?.monthFactors?.[m]
  return factor && factor < 1 ? `${base} · −${Math.round((1 - factor) * 100)} %` : base
}

const formatDate = (value) => new Date(value).toLocaleDateString(locale.value === 'en' ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
function formatMoney(amount, currency) {
  if (amount === undefined || amount === null) return ''
  if (currency === 'EUR') return new Intl.NumberFormat(locale.value === 'en' ? 'en-IE' : 'fr-BE', { style: 'currency', currency: 'EUR' }).format(amount)
  return currency === 'CDF'
    ? `${Math.round(amount).toLocaleString('fr-FR')} FC`
    : `$${Number(amount).toLocaleString('en-US', { maximumFractionDigits: 2 })}`
}

const accessLine = computed(() => {
  const c = overview.value?.company
  if (!c || c.billing_provider !== 'flexpaie') return ''
  if (c.paid_until && new Date(c.paid_until) > new Date()) return t('billing.accessUntil', { date: formatDate(c.paid_until) })
  if (c.trial_ends_at && new Date(c.trial_ends_at) > new Date()) return t('billing.trialUntil', { date: formatDate(c.trial_ends_at) })
  return ''
})

async function loadOverview() {
  try {
    const res = await axios.get(`${apiBase}/billing/overview`, authHeaders())
    overview.value = res.data
    const c = res.data.company || {}
    if (hasAccess(c)) storeAccess(c)
    if (c.billing_provider === 'flexpaie' || countryCode(c.country) === 'CD') provider.value = 'flexpaie'
    if (c.currency === 'CDF' && currencies.value.includes('CDF')) flexCurrency.value = 'CDF'
    if (!currencies.value.includes(flexCurrency.value) && currencies.value.length) flexCurrency.value = currencies.value[0]
  } catch (err) {
    console.error('Aperçu abonnement indisponible', err)
    errorMessage.value = errorText(t, err)
  }
}

// Polls a FlexPaie payment every 4 s (up to 45 tries). The same route serves the
// subscription and the REM Finance credit packs; `product` says which part of the
// page shows the result.
let pollTimer = null
async function pollPayment(reference, attempt = 0, product = 'subscription') {
  clearTimeout(pollTimer)
  const forCredits = product === 'finance_credits'
  const setStatus = (value) => { if (forCredits) creditStatus.value = value; else flexStatus.value = value }
  const setBusy = (value) => { if (forCredits) creditBusy.value = value; else flexBusy.value = value }
  try {
    const res = await axios.get(`${apiBase}/billing/flexpaie/payments/${reference}`, authHeaders())
    const { status, company } = res.data
    if (status === 'paid') {
      setBusy(false)
      if (forCredits) {
        const before = credits.value?.balance ?? 0
        await loadCredits()
        const after = credits.value?.balance ?? before
        setStatus({ kind: 'success', text: t('credits.paid', { credits: t('credits.count', Math.max(after - before, 0)), balance: t('credits.count', after) }) })
        return
      }
      storeAccess(company)
      setStatus({ kind: 'success', text: t('billing.paid', { date: formatDate(company.paid_until) }) })
      setTimeout(() => router.push('/dashboard'), 2500)
      return
    }
    if (status === 'failed' || status === 'cancelled' || status === 'refunded') {
      setStatus({ kind: 'error', text: t(status === 'cancelled' ? 'billing.cancelled' : 'billing.failed') })
      setBusy(false)
      return
    }
  } catch (err) {
    console.error('Vérification FlexPaie', err)
  }
  if (attempt >= 45) {
    setStatus({ kind: 'info', text: t('billing.stillPending') })
    setBusy(false)
    return
  }
  pollTimer = setTimeout(() => pollPayment(reference, attempt + 1, product), 4000)
}

async function payWithFlexpaie() {
  flexBusy.value = true
  errorMessage.value = ''
  flexStatus.value = null
  try {
    const res = await axios.post(
      `${apiBase}/billing/flexpaie/checkout`,
      { plan: selectedPlan.value, months: months.value, currency: flexCurrency.value, method: method.value, phone: phone.value },
      authHeaders(),
    )
    if (res.data.method === 'card' && res.data.url) {
      window.location.href = res.data.url
      return
    }
    flexStatus.value = { kind: 'waiting', text: t('billing.waitingPhone', { phone: phone.value }) }
    pollPayment(res.data.reference)
  } catch (err) {
    const { reference } = err.response?.data || {}
    if (reference) {
      // A payment is already open, or FlexPaie has not answered: follow it, never ask to pay again.
      flexStatus.value = { kind: 'waiting', text: errorText(t, err) }
      pollPayment(reference)
      return
    }
    errorMessage.value = errorText(t, err, err.response?.data?.error || t('billing.flexError'))
    flexBusy.value = false
  }
}

async function startTrial() {
  flexBusy.value = true
  errorMessage.value = ''
  try {
    const res = await axios.post(`${apiBase}/billing/flexpaie/trial`, { plan: selectedPlan.value }, authHeaders())
    storeAccess(res.data.company)
    router.push('/dashboard')
  } catch (err) {
    errorMessage.value = errorText(t, err, t('billing.trialError'))
    flexBusy.value = false
  }
}

// ── REM Finance : jetons ────────────────────────────────────────────────────
const credits = ref(null)
const creditsError = ref('')
const financeRequested = ref(route.query.tab === 'finance')
const creditPack = ref('essentiel')
const creditCurrency = ref('USD')
const creditMethod = ref('mobile')
const creditPhone = ref('')
const creditBusy = ref(false)
const creditStatus = ref(null)

const showFinanceTab = computed(() => Boolean(credits.value?.metered || credits.value?.balance > 0) || financeRequested.value)
const canBuyCredits = computed(() => Boolean(credits.value?.canPurchase && credits.value?.paymentEnabled && !missingIdentity.value.length))
const missingIdentity = computed(() => credits.value?.missingIdentity || [])
const identityOpen = ref(false)
const closeIdentity = () => {
  identityOpen.value = false
  loadCredits()
}
const creditInvoices = ref(null)
// VAT as it will be on the invoice: never announced when none is charged.
const taxNote = computed(() => {
  const tax = credits.value?.tax
  if (!tax) return ''
  return tax.regime === 'vat' ? t('credits.taxIncluded', { rate: formatRate(tax.rate, locale.value) }) : t('credits.taxNone', { mention: tax.mention.replace(/\.$/, '') })
})
// Euro companies pay by card on Stripe's page; the DRC pays with FlexPaie.
const payByCard = computed(() => credits.value?.paymentProvider === 'stripe')
const creditByPhone = computed(() => !payByCard.value && creditMethod.value === 'mobile')
// DRC: both prices on every pack; francs first for a company that keeps its books in CDF.
const creditCurrencies = computed(() => (payByCard.value ? ['EUR'] : credits.value?.currency === 'CDF' ? ['CDF', 'USD'] : ['USD', 'CDF']))
const selectedPack = computed(() => credits.value?.packs?.find((p) => p.id === creditPack.value) || null)
const packAmount = (pack, currency) => pack[currency.toLowerCase()]

async function loadCredits() {
  try {
    const res = await axios.get(`${apiBase}/billing/finance-credits`, authHeaders())
    credits.value = res.data
    creditsError.value = ''
    if (!creditCurrencies.value.includes(creditCurrency.value)) creditCurrency.value = creditCurrencies.value[0]
    if (!selectedPack.value) creditPack.value = res.data.packs[0]?.id || ''
  } catch (err) {
    console.error('Jetons REM Finance indisponibles', err)
    creditsError.value = err.response?.data?.error || t('credits.loadError')
  }
}

async function buyCredits() {
  creditBusy.value = true
  errorMessage.value = ''
  creditStatus.value = null
  try {
    const res = await axios.post(
      `${apiBase}/billing/finance-credits/checkout`,
      payByCard.value
        ? { pack: creditPack.value }
        : { pack: creditPack.value, currency: creditCurrency.value, method: creditMethod.value, phone: creditPhone.value },
      authHeaders(),
    )
    if (res.data.method === 'card' && res.data.url) {
      window.location.href = res.data.url
      return
    }
    creditStatus.value = { kind: 'waiting', text: t('billing.waitingPhone', { phone: creditPhone.value }) }
    pollPayment(res.data.reference, 0, 'finance_credits')
  } catch (err) {
    // The identity was changed elsewhere since this page was loaded: show what is missing.
    if (err.response?.data?.code === 'IDENTITY_INCOMPLETE') {
      creditBusy.value = false
      await loadCredits()
      return
    }
    const known = CREDIT_ERRORS[err.response?.data?.code]
    creditStatus.value = {
      kind: 'error',
      text: known ? t(known) : err.response?.data?.error || t(payByCard.value ? 'credits.cardError' : 'billing.flexError'),
    }
    creditBusy.value = false
  }
}
const CREDIT_ERRORS = { CARD_NOT_AVAILABLE: 'credits.cardUnavailable', CARD_ERROR: 'credits.cardError' }

// Back from Stripe's page. Coming back proves nothing: the server credits the pack when
// Stripe's webhook confirms the payment, and this page only waits for it.
const CARD_TRIES = 30
const CARD_DELAY_MS = 2000
async function waitForCardPayment(order, attempt = 0) {
  clearTimeout(pollTimer)
  creditBusy.value = true
  creditStatus.value = { kind: 'waiting', text: t('credits.cardWaiting') }
  let result = null
  try {
    result = (await axios.get(`${apiBase}/billing/finance-credits/orders/${encodeURIComponent(order)}`, authHeaders())).data
  } catch (err) {
    if (err.response?.status === 404) {
      creditBusy.value = false
      creditStatus.value = null
      return
    }
    console.error('Commande de jetons illisible', err)
  }
  if (result && result.status !== 'pending') {
    creditBusy.value = false
    if (result.status === 'paid') {
      await Promise.all([loadCredits(), creditInvoices.value?.reload()])
      creditStatus.value = {
        kind: 'success',
        text: t('credits.paid', { credits: t('credits.count', result.credits), balance: t('credits.count', credits.value?.balance ?? 0) }),
      }
    } else {
      creditStatus.value = { kind: 'error', text: t(['failed', 'expired'].includes(result.status) ? 'billing.failed' : 'credits.cardReview') }
    }
    return
  }
  if (attempt + 1 >= CARD_TRIES) {
    creditBusy.value = false
    creditStatus.value = { kind: 'info', text: t('credits.cardLate'), order }
    return
  }
  pollTimer = setTimeout(() => waitForCardPayment(order, attempt + 1), CARD_DELAY_MS)
}

onMounted(async () => {
  const query = { ...route.query }
  await Promise.all([loadOverview(), loadCredits()])
  if (credits.value?.currency === 'CDF') creditCurrency.value = 'CDF'
  const forCredits = query.tab === 'finance'
  if (forCredits) provider.value = 'finance'
  if (query.finance === 'credits_exhausted') {
    provider.value = 'finance'
    financeRequested.value = true
    if (credits.value?.metered !== false) creditStatus.value = { kind: 'error', text: t('credits.exhaustedNotice') }
  }
  // Back from the FlexPaie card page: ?[tab=finance&]flexpaie=approved|cancelled|declined&ref=…
  const ref_ = query.ref
  if (query.flexpaie && typeof ref_ === 'string') {
    if (!forCredits) provider.value = 'flexpaie'
    const setStatus = (value) => { if (forCredits) creditStatus.value = value; else flexStatus.value = value }
    if (query.flexpaie === 'cancelled') setStatus({ kind: 'error', text: t('billing.cancelled') })
    else {
      if (forCredits) creditBusy.value = true
      else flexBusy.value = true
      setStatus({ kind: 'waiting', text: t('billing.checking') })
    }
    pollPayment(ref_, 0, forCredits ? 'finance_credits' : 'subscription')
  }
  // Back from Stripe for a pack: ?tab=finance&card=success|cancelled&order=…
  if (query.card === 'success' && typeof query.order === 'string') waitForCardPayment(query.order)
  else if (query.card === 'cancelled') creditStatus.value = { kind: 'info', text: t('credits.cardCancelled') }
  if (Object.keys(query).length) router.replace({ query: {} })
})
onBeforeUnmount(() => clearTimeout(pollTimer))
</script>

<style scoped>
.billing-container { 
  padding: 60px 20px; 
  text-align: center; 
  font-family: 'ABeeZee', sans-serif; 
  background: linear-gradient(135deg, #0f0f0f 0%, #1a1a1a 50%, #0a0a0a 100%);
  color: #ffffff;
  min-height: 100vh; 
  display: flex;
  flex-direction: column;
  align-items: center;
}

.billing-header {
  margin-bottom: 35px;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.brand-logo {
  width: 280px;
  max-width: 100%;
  margin-bottom: 24px;
  filter: drop-shadow(0px 4px 10px rgba(255, 255, 255, 0.1));
}

.main-title { 
  font-family: 'Ysabeau Office', sans-serif; 
  font-size: 2.8rem; 
  margin-bottom: 10px; 
  font-weight: 300;
  letter-spacing: 1px;
}

.subtitle {
  color: #a0a0a0;
  font-size: 1.1rem;
  max-width: 600px;
  line-height: 1.5;
}

/* 🌟 STYLE DU NOUVEAU SÉLECTEUR BOUTON (Design Minimaliste Noir & Blanc) */
.billing-mode-selector {
  display: inline-flex;
  flex-wrap: wrap;
  background-color: #1c1c1e;
  padding: 6px;
  border-radius: 30px;
  margin-bottom: 50px;
  border: 1px solid #333;
}

.selector-btn {
  background: transparent;
  border: none;
  color: #a0a0a0;
  padding: 10px 18px;
  font-size: 0.95rem;
  font-weight: bold;
  border-radius: 25px;
  cursor: pointer;
  transition: all 0.2s ease;
  font-family: inherit;
}

.selector-btn:hover {
  color: #fff;
}

/* État actif : Style haut contraste Noir & Blanc pur */
.selector-btn.active {
  background-color: #ffffff;
  color: #000000;
  box-shadow: 0 4px 12px rgba(255, 255, 255, 0.1);
}

.provider-switch { display: inline-flex; flex-wrap: wrap; gap: 6px; background: #111; border: 1px solid #333; border-radius: 14px; padding: 6px; margin-bottom: 28px; }
.provider-btn { background: transparent; border: none; color: #a0a0a0; padding: 12px 18px; border-radius: 10px; font-weight: bold; font-family: inherit; font-size: 0.95rem; cursor: pointer; }
.provider-btn.active { background: #fff; color: #000; }
.flex-section { width: 100%; max-width: 1100px; display: flex; flex-direction: column; align-items: center; }
.flex-intro { color: #a0a0a0; max-width: 640px; line-height: 1.5; margin: 0 0 18px; }
.access-line { color: #6ee7b7; font-weight: bold; margin: 0 0 18px; }
.flex-disabled { color: #fffa00; margin: 10px auto 30px; max-width: 620px; line-height: 1.5; }
.flex-disabled .btn-plan { max-width: 340px; margin: 14px auto 0; }
.flex-section:has(.flex-disabled) .flex-intro { display: none; } /* not payable yet: do not explain how to pay */
.flex-status { max-width: 640px; width: 100%; box-sizing: border-box; padding: 14px 18px; border-radius: 10px; margin-bottom: 26px; display: flex; align-items: center; justify-content: center; gap: 12px; font-weight: 600; }
.flex-status.waiting, .flex-status.info { background: rgba(255,255,255,0.06); border: 1px solid #444; color: #eee; }
.flex-status.success { background: rgba(16,185,129,0.12); border: 1px solid #10b981; color: #6ee7b7; }
.flex-status.error { background: rgba(220,38,38,0.1); border: 1px solid #dc2626; color: #fca5a5; }
.flex-section .plans-grid { margin-top: 22px; }
.flex-plan { font-family: inherit; color: inherit; cursor: pointer; }
.flex-plan .features-list { margin-bottom: 0; }
.plan-card.selected { border-color: #fff; box-shadow: 0 0 0 2px #fff, 0 10px 30px rgba(0,0,0,0.5); }
.plan-card.featured.selected { box-shadow: 0 0 0 2px #fffa00, 0 15px 40px rgba(255,250,0,0.15); }
.flex-form { width: 100%; max-width: 520px; margin-top: 40px; background: #1c1c1e; border: 1px solid #333; border-radius: 16px; padding: 28px; box-sizing: border-box; text-align: left; display: flex; flex-direction: column; gap: 18px; }
.flex-row { display: flex; gap: 16px; }
.flex-row label, .phone-field { flex: 1; display: flex; flex-direction: column; gap: 6px; color: #d1d1d1; font-size: 0.9rem; font-weight: 600; }
.flex-form select, .flex-form input[type="tel"] { background: #0f0f0f; color: #fff; border: 1px solid #444; border-radius: 8px; padding: 12px; font-family: inherit; font-size: 1rem; }
.method-row { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
.method-label { color: #d1d1d1; font-size: 0.9rem; font-weight: 600; width: 100%; }
.method-option { flex: 1; min-width: 160px; display: flex; align-items: center; gap: 8px; border: 1px solid #444; border-radius: 8px; padding: 12px; cursor: pointer; color: #d1d1d1; }
.method-option.active { border-color: #fffa00; color: #fff; }
.total-row { display: flex; justify-content: space-between; align-items: baseline; border-top: 1px solid #333; padding-top: 16px; color: #a0a0a0; }
.total-row strong { color: #fff; font-size: 1.6rem; }
.trial-box { border-top: 1px solid #333; padding-top: 18px; }
.trial-box p { color: #888; font-size: 0.85rem; margin: 10px 0 0; line-height: 1.45; }

.credits-section .plans-grid { gap: 22px; }
.credit-balance { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: center; gap: 12px; background: #1c1c1e; border: 1px solid #333; border-radius: 16px; padding: 18px 26px; margin-bottom: 10px; }
.credit-balance-label { color: #a0a0a0; font-weight: 600; }
.credit-balance-value { font-size: 2rem; color: #fffa00; }
.credit-balance-expiry { color: #a0a0a0; font-size: 0.9rem; }
.credit-note { color: #888; font-size: 0.85rem; margin: 0 0 18px; max-width: 640px; line-height: 1.45; }
.credit-pack { max-width: 230px; padding: 30px 20px 22px; }
.card-note { margin: 0; }
.flex-form .total-row:first-child { border-top: none; padding-top: 0; }
.status-retry { background: #fff; color: #000; border: none; border-radius: 20px; padding: 8px 16px; font-family: inherit; font-weight: 700; cursor: pointer; white-space: nowrap; }
.identity-notice { max-width: 640px; box-sizing: border-box; padding: 18px 20px; margin-bottom: 26px; border: 1px solid #fffa00; border-radius: 10px; color: #eee; text-align: left; line-height: 1.5; }
.identity-notice p { margin: 6px 0 14px; color: #d1d1d1; font-size: 0.92rem; }
.identity-overlay { position: fixed; inset: 0; z-index: 9999; overflow-y: auto; padding: 24px 12px; background: rgba(0, 0, 0, 0.7); }
.identity-modal { max-width: 640px; margin: 0 auto; text-align: left; }
.identity-close { display: block; margin: 0 0 12px auto; background: #fff; color: #000; border: none; border-radius: 20px; padding: 10px 18px; font-family: inherit; font-weight: 700; cursor: pointer; }
.credit-pack .plan-header { margin-bottom: 14px; }
.credit-pack .plan-header h3 { font-size: 1.25rem; }
.credit-pack .plan-desc { color: #d1d1d1; font-size: 1rem; font-weight: 600; }
.credit-pack:disabled { cursor: default; }
.credit-prices { display: flex; flex-direction: column; gap: 4px; border-top: 1px solid #333; padding-top: 14px; }
.credit-price-main { font-size: 1.6rem; font-weight: 800; color: #fff; }
.credit-price-alt { color: #888; font-size: 0.95rem; }
.credit-costs, .credit-history { width: 100%; max-width: 520px; margin-top: 30px; text-align: left; }
.credit-costs h4, .credit-history h4 { font-family: 'Ysabeau Office', sans-serif; font-weight: 400; font-size: 1.2rem; margin: 0 0 10px; color: #fff; }
.credit-costs ul { list-style: none; padding: 0; margin: 0; color: #d1d1d1; display: grid; gap: 6px; }
.credit-history table { width: 100%; border-collapse: collapse; font-size: 0.9rem; }
.credit-history td { border-bottom: 1px solid #2a2a2a; padding: 10px 6px; color: #d1d1d1; }
.credit-action { color: #777; font-size: 0.8rem; }
.credit-delta { text-align: right; font-weight: 700; white-space: nowrap; }
.credit-delta.plus { color: #6ee7b7; }
.credit-delta.minus { color: #fca5a5; }

.error-banner { 
  max-width: 600px; 
  width: 100%;
  margin: 0 auto 40px auto; 
  background-color: rgba(220, 38, 38, 0.1); 
  border: 1px solid #dc2626; 
  color: #fca5a5; 
  padding: 16px 20px; 
  border-radius: 8px; 
  display: flex;
  align-items: center;
  gap: 12px;
  font-weight: 600; 
  font-size: 0.95rem; 
  text-align: left; 
  animation: fadeIn 0.4s ease-in-out; 
}

.plans-grid { 
  display: flex; 
  gap: 30px; 
  justify-content: center; 
  max-width: 1100px; 
  width: 100%;
  flex-wrap: wrap; 
}

.plan-card { 
  background: #1c1c1e; 
  border: 1px solid #333; 
  padding: 40px 30px; 
  border-radius: 16px; 
  width: 100%;
  max-width: 340px;
  text-align: left; 
  position: relative; 
  box-shadow: 0 10px 30px rgba(0,0,0,0.5); 
  transition: transform 0.3s ease, border-color 0.3s ease; 
  display: flex;
  flex-direction: column;
}

.plan-card:hover {
  transform: translateY(-8px);
  border-color: #555;
}

.plan-card.featured { 
  background: linear-gradient(180deg, #2a2a2a 0%, #1c1c1e 100%);
  border: 1px solid #fffa00; 
  transform: scale(1.05); 
  box-shadow: 0 15px 40px rgba(255, 250, 0, 0.15); 
}

.plan-card.featured:hover {
  transform: scale(1.05) translateY(-8px);
}

.pop-badge { 
  position: absolute; 
  top: -14px; 
  left: 50%;
  transform: translateX(-50%);
  background: #fffa00; 
  color: #000; 
  font-weight: 800; 
  padding: 6px 16px; 
  border-radius: 20px; 
  font-size: 0.75rem; 
  letter-spacing: 1px;
  box-shadow: 0 4px 10px rgba(255, 250, 0, 0.3); 
}

.disabled-card { 
  opacity: 0.5; 
  pointer-events: none; 
}

.plan-header { margin-bottom: 24px; }
.plan-header h3 { font-size: 1.5rem; margin: 0 0 8px 0; color: #fff; }
.plan-desc { font-size: 0.85rem; color: #888; margin: 0; }

.price-container {
  display: flex;
  align-items: baseline;
  margin-bottom: 30px;
  border-bottom: 1px solid #333;
  padding-bottom: 24px;
}

.currency { font-size: 1.5rem; font-weight: bold; color: #fff; margin-right: 4px; }
.amount { font-size: 3.5rem; font-weight: 800; line-height: 1; color: #fff; }
.period { font-size: 1rem; color: #888; margin-left: 8px; }

.features-list { list-style: none; padding: 0; margin: 0 0 40px 0; flex-grow: 1; }
.features-list li { margin-bottom: 16px; font-size: 0.95rem; display: flex; align-items: center; color: #d1d1d1; }
.features-list li::before { 
  content: "✓"; 
  margin-right: 12px; 
  color: #10b981; 
  font-weight: bold; 
  font-size: 1.1rem;
}
.plan-card.featured .features-list li::before { color: #fffa00; }

/* Style vert émeraude doux pour l'indicateur d'activation immédiate */
.immediate-activation {
  color: #6ee7b7 !important;
  font-weight: bold;
}
.plan-card.featured .immediate-activation {
  color: #fffa00 !important;
}

.btn-plan { 
  width: 100%; 
  padding: 16px; 
  font-weight: bold; 
  border-radius: 8px; 
  cursor: pointer; 
  transition: all 0.2s ease; 
  font-size: 1rem; 
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 52px;
}

.base-btn {
  background: transparent;
  color: #fff;
  border: 1px solid #555;
}
.base-btn:hover { background: #fff; color: #000; border-color: #fff; }

.featured-btn {
  background: #fffa00;
  color: #000;
  border: 1px solid #fffa00;
}
.featured-btn:hover {
  background: #e6e000;
  box-shadow: 0 4px 15px rgba(255, 250, 0, 0.4);
}

.btn-plan:disabled { opacity: 0.7; cursor: not-allowed; }

.loader {
  border: 3px solid rgba(255,255,255,0.3);
  border-top: 3px solid #fff;
  border-radius: 50%;
  width: 20px;
  height: 20px;
  animation: spin 1s linear infinite;
}
.loader-dark {
  border: 3px solid rgba(0,0,0,0.2);
  border-top: 3px solid #000;
}

@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
@keyframes fadeIn { from { opacity: 0; transform: translateY(-10px); } to { opacity: 1; transform: translateY(0); } }

@media (max-width: 1024px) {
  .plan-card.featured { transform: scale(1); }
  .plan-card.featured:hover { transform: translateY(-8px); }
}

@media (max-width: 768px) {
  .provider-switch { width: 100%; }
  .provider-btn { flex: 1 1 100%; }
  .flex-row { flex-direction: column; }
  .flex-form { padding: 20px 16px; }
  .billing-container {
    padding: 32px 14px;
  }
  .main-title {
    font-size: 1.8rem;
    line-height: 1.25;
  }
  .subtitle {
    font-size: 0.95rem;
  }
  .billing-mode-selector {
    width: 100%;
    border-radius: 14px;
    margin-bottom: 28px;
  }
  .selector-btn {
    flex: 1 1 100%;
    width: 100%;
    border-radius: 10px;
    font-size: 0.85rem;
    padding: 10px 12px;
  }
  .plans-grid {
    gap: 18px;
  }
  .plan-card {
    max-width: none;
    padding: 34px 18px 22px;
  }
  .amount {
    font-size: 2.8rem;
  }
}
.access-notice { max-width: 620px; margin: 30px auto; padding: 24px; text-align: center; line-height: 1.5; background: #fff; color: #111; border: 1px solid #ddd; border-radius: 12px; }
.notice-link { display: inline-block; margin-top: 14px; color: #000; text-decoration: underline; }
</style>