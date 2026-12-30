<template>
  <div class="dashboard-container">
    <!-- Bandeau de succès d'activation (Dynamique) -->
    <div v-if="daysRemaining !== null && daysRemaining > 0" class="success-activation-banner">
      <div class="success-banner-content">
        <span>
          🚀 <strong>{{ $t('dashboard.trialBanner', { n: daysRemaining }) }}</strong>
          <span class="plan-badge">{{ $t('dashboard.trialPlan', { plan: formattedTargetPlan }) }}</span>
        </span>
      </div>
    </div>

    <!-- FlexPaie : accès payé qui se termine bientôt -->
    <div v-if="renewalDaysLeft !== null" class="success-activation-banner renewal-banner">
      <div class="success-banner-content">
        <span>
          <strong>{{ $t('dashboard.accessEnds', { n: renewalDaysLeft }) }}</strong>
          <router-link to="/billing" class="renew-link">{{ $t('billing.renewTitle') }}</router-link>
        </span>
      </div>
    </div>

    <!-- REM Finance : jetons épuisés (retour depuis REM Finance ou lien refusé) -->
    <div v-if="creditsExhausted" class="credits-exhausted-banner" role="alert">
      <div class="credits-exhausted-content">
        <div>
          <strong>{{ $t('credits.exhaustedTitle') }}</strong>
          <span class="credits-exhausted-text">{{ $t('credits.exhaustedText') }}</span>
        </div>
        <div class="credits-exhausted-actions">
          <router-link to="/billing?tab=finance" class="credits-recharge-btn">{{ $t('credits.recharge') }}</router-link>
          <button type="button" class="credits-dismiss-btn" @click="creditsExhausted = false">{{ $t('credits.dismiss') }}</button>
        </div>
      </div>
    </div>

    <header class="top-navbar">
      <!-- Branding : Logo et Titre -->
      <div class="brand-zone">
        <img src="../assets/RobustCodelogowhite.png" alt="Logo REM" class="logo-top" />
        <h1 class="brand-title">ROBUST ENTERPRISE MANAGEMENT</h1>
      </div>

      <button class="mobile-menu-toggle" @click="toggleMobileMenu" aria-label="Ouvrir le menu">
        {{ $t(isMobileMenuOpen ? 'common.close' : 'common.menu') }}
      </button>

      <!-- Navigation Droite : Minimaliste restaurée -->
      <div class="nav-right desktop-nav-right">
        <nav class="nav-menu">
          <button v-for="link in menuItems" :key="link.id" 
                  :class="['nav-item', { active: currentTab === link.id }]"
                  @click="currentTab = link.id">
            {{ $t(link.translationKey) }}
          </button>
        </nav>
        <div class="lang-btn-group">
          <button @click="setLocale('fr')" :class="['lang-btn', { 'lang-btn-active': currentLocale === 'fr' }]">FR</button>
          <button @click="setLocale('en')" :class="['lang-btn', { 'lang-btn-active': currentLocale === 'en' }]">EN</button>
        </div>
        <div class="finance-zone">
          <button @click="openFinance" :disabled="openingFinance" class="logout-btn">{{ openingFinance ? $t('finance.opening') : $t('finance.open') }}</button>
          <router-link v-if="financeCredits" to="/billing?tab=finance" :class="['credit-pill', { empty: financeCredits.balance <= 0 }]">{{ $t('credits.count', financeCredits.balance) }}</router-link>
        </div>
        <button @click="logout" class="logout-btn">{{ $t('common.logout') }}</button>
      </div>
    </header>

    <Transition name="mobile-overlay-fade">
      <div v-if="isMobileMenuOpen" class="mobile-menu-overlay" @click="closeMobileMenu"></div>
    </Transition>

    <Transition name="mobile-menu-slide">
      <aside v-if="isMobileMenuOpen" class="mobile-menu-panel" @click.stop>
        <nav class="mobile-nav-menu">
          <button
            v-for="link in menuItems"
            :key="`mobile-${link.id}`"
            :class="['mobile-nav-item', { active: currentTab === link.id }]"
            @click="selectTab(link.id)"
          >
            {{ $t(link.translationKey) }}
          </button>
        </nav>
        <div class="mobile-lang-group">
          <button @click="setLocale('fr')" :class="['mobile-lang-btn', { active: currentLocale === 'fr' }]">FR</button>
          <button @click="setLocale('en')" :class="['mobile-lang-btn', { active: currentLocale === 'en' }]">EN</button>
        </div>
        <button @click="openFinance" :disabled="openingFinance" class="mobile-logout-btn">
          {{ openingFinance ? $t('finance.opening') : $t('finance.open') }}<span v-if="financeCredits"> · {{ $t('credits.count', financeCredits.balance) }}</span>
        </button>
        <button @click="logoutAndCloseMenu" class="mobile-logout-btn">{{ $t('common.logout') }}</button>
      </aside>
    </Transition>

    <main class="content-area">
      <section class="content-body">
        <div v-if="activation" class="activation-panel" role="status">
          <h2>{{ $t(activation === 'waiting' ? 'activation.waitingTitle' : 'activation.lateTitle') }}</h2>
          <p>{{ $t(activation === 'waiting' ? 'activation.waitingText' : 'activation.lateText') }}</p>
          <button v-if="activation === 'late'" type="button" class="activation-retry" @click="loadCompany">{{ $t('activation.retry') }}</button>
        </div>
        <template v-else-if="activeComponent">
          <FirstSteps v-if="isAdmin && ['dashboard', 'products', 'settings'].includes(currentTab)" :tab="currentTab" @go="currentTab = $event" />
          <component :is="activeComponent" v-bind="currentTab === 'till' ? { central: true } : {}" @open-settings="currentTab = 'settings'" @open-products="currentTab = 'products'" />
        </template>
        <div v-else class="error-component">Erreur : Impossible de charger ce module.</div>
      </section>
    </main>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { setLocale } from '../i18n.js'
import axios from 'axios'
import { hasAccess, storeAccess } from '../utils/subscription.js'
import { clearSession, pendingSale } from '../utils/requestKeys.js'
import QuickSale from '../components/QuickSale.vue'
import FirstSteps from '../components/FirstSteps.vue'
import SalesReconciliation from '../components/SalesReconciliation.vue'
import InventoryAlerts from '../components/InventoryAlerts.vue'
import ProductForm from '../components/ProductForm.vue'
import ResellerForm from '../components/ResellerForm.vue'
import AnalyticsDashboard from '../components/AnalyticsDashboard.vue'
import Settings from '../components/Settings.vue'
import FiscalRecords from '../components/FiscalRecords.vue'
import GevGlobeMap from '../components/GevGlobeMap.vue'

const router = useRouter()
const route = useRoute()
const { locale, t } = useI18n()
const currentLocale = computed(() => locale.value)
const currentTab = ref('dashboard')
const isMobileMenuOpen = ref(false)
const targetPlan = ref('')
const daysRemaining = ref(null)
const renewalDaysLeft = ref(null)

const isAdmin = localStorage.getItem('userRole') === 'ADMIN'
const menuItems = [
  { id: 'dashboard', translationKey: 'dashboard.stats' },
  // The administrator's own till, on the central stock.
  ...(isAdmin ? [{ id: 'till', translationKey: 'dashboard.till' }] : []),
  { id: 'pos', translationKey: 'dashboard.quickSale' },
  { id: 'inventory', translationKey: 'dashboard.inventory' },
  { id: 'products', translationKey: 'dashboard.products' },
  { id: 'Resellers', translationKey: 'dashboard.resellers' },
  { id: 'globe3d', translationKey: 'dashboard.globe3d' },
  // Tax records: administrators only (the API refuses everyone else).
  ...(localStorage.getItem('userRole') === 'ADMIN' ? [{ id: 'fiscal', translationKey: 'dashboard.fiscal' }] : []),
  { id: 'settings', translationKey: 'dashboard.settings' }
]

const activeComponent = computed(() => {
  const components = {
    dashboard: AnalyticsDashboard,
    till: QuickSale,
    pos: SalesReconciliation,
    inventory: InventoryAlerts,
    products: ProductForm,
    Resellers: ResellerForm,
    globe3d: GevGlobeMap,
    fiscal: FiscalRecords,
    settings: Settings
  }
  return components[currentTab.value]
})

const formattedTargetPlan = computed(() => {
  if (!targetPlan.value) return ''
  return targetPlan.value.charAt(0).toUpperCase() + targetPlan.value.slice(1)
})

// Back from Stripe (?status=success): the payment opens the access through Stripe's
// webhook, usually within seconds. 'waiting', then 'late' if it takes longer.
const activation = ref(route.query.status === 'success' ? 'waiting' : null)
const ACTIVATION_TRIES = 20
const ACTIVATION_DELAY_MS = 2000
let left = false
onBeforeUnmount(() => { left = true })

async function fetchCompany() {
  const apiUrl = import.meta.env.VITE_API_URL || '/api'
  const response = await axios.get(`${apiUrl}/auth/companies/${localStorage.getItem('companyId')}`, {
    headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
  })
  return response.data.company || response.data
}

async function waitForActivation() {
  activation.value = 'waiting'
  for (let i = 0; i < ACTIVATION_TRIES && !left; i++) {
    const company = await fetchCompany().catch(() => null)
    if (hasAccess(company)) {
      storeAccess(company)
      activation.value = null
      router.replace({ query: {} })
      return
    }
    await new Promise((resolve) => setTimeout(resolve, ACTIVATION_DELAY_MS))
  }
  activation.value = 'late'
}

const loadCompany = async () => {
  if (activation.value) await waitForActivation()
  if (activation.value || left) return

  if (localStorage.getItem('companyId') && localStorage.getItem('token')) {
    try {
      const company = await fetchCompany()

      // Subscription, paid period or trial over: the subscription page takes over.
      if (!hasAccess(company)) {
        storeAccess(company)
        router.push('/billing')
        return
      }
      if (company.billing_provider === 'flexpaie' && company.paid_until) {
        const left = Math.ceil((new Date(company.paid_until).getTime() - Date.now()) / 86400000)
        renewalDaysLeft.value = left >= 0 && left <= 7 ? left : null
      }

      if (company.trial_ends_at) {
        const end = new Date(company.trial_ends_at)
        const now = new Date()
        const diffTime = end.getTime() - now.getTime()
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
        
        daysRemaining.value = diffDays > 0 ? diffDays : 0
      }

      if (company.chosen_plan) {
        targetPlan.value = company.chosen_plan
        localStorage.setItem('chosen_plan', company.chosen_plan)
      }
    } catch (err) {
      console.error("Erreur lors de la récupération des données de l'essai :", err)
      targetPlan.value = localStorage.getItem('chosen_plan') || 'entrée'
      daysRemaining.value = null
    }
  }
}
onMounted(() => {
  if (route.query.finance === 'credits_exhausted') {
    creditsExhausted.value = true
    router.replace({ query: {} })
  }
  if (localStorage.getItem('token')) loadFinanceCredits()
  loadCompany()
})

// REM Finance (foa.robust-code.com): the backend signs a one-minute link that
// opens it already signed in, in the same company.
const openingFinance = ref(false)
const openFinance = async () => {
  openingFinance.value = true
  try {
    const apiUrl = import.meta.env.VITE_API_URL || '/api'
    const response = await axios.post(`${apiUrl}/auth/finance-handoff`, {}, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    })
    window.location.assign(response.data.url)
  } catch (error) {
    openingFinance.value = false
    // DRC companies pay REM Finance with credits: none left → top-up page.
    if (error.response?.status === 402) {
      router.push('/billing?tab=finance&finance=credits_exhausted')
      return
    }
    window.alert(t('finance.unavailable'))
  }
}

// REM Finance credits: shown next to the button only for metered companies (DRC, euros).
const financeCredits = ref(null)
const creditsExhausted = ref(false)
async function loadFinanceCredits() {
  const apiUrl = import.meta.env.VITE_API_URL || '/api'
  try {
    const response = await axios.get(`${apiUrl}/billing/finance-credits`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    })
    financeCredits.value = response.data?.metered ? { balance: response.data.balance } : null
    // Free for now: an old link to this page must not announce that credits ran out.
    if (response.data?.metered === false) creditsExhausted.value = false
  } catch (error) {
    financeCredits.value = null
  }
}

const logout = () => {
  // Signing out clears the device: an unconfirmed sale would be lost.
  if (pendingSale() && !window.confirm(t('quickSale.pendingLogout'))) return
  clearSession()
  router.push('/login')
}

const toggleMobileMenu = () => {
  isMobileMenuOpen.value = !isMobileMenuOpen.value
}

const closeMobileMenu = () => {
  isMobileMenuOpen.value = false
}

const selectTab = (tabId) => {
  currentTab.value = tabId
  closeMobileMenu()
}

const logoutAndCloseMenu = () => {
  closeMobileMenu()
  logout()
}
</script>

<style scoped>
.dashboard-container { display: flex; flex-direction: column; min-height: 100svh; background: #FFFAFA; font-family: 'ABeeZee', sans-serif; }
.success-activation-banner { background: linear-gradient(90deg, #111111, #1b5e20); color: #ffffff; padding: 14px 20px; font-size: 0.9rem; box-shadow: 0 4px 12px rgba(0,0,0,0.2); animation: slideDown 0.4s ease-out; text-align: center; }
.success-banner-content { max-width: 1200px; margin: 0 auto; line-height: 1.4; }
.plan-badge { background: #fffa00; color: #000; padding: 2px 8px; border-radius: 4px; font-weight: bold; font-size: 0.8rem; margin-left: 10px; display: inline-block; margin-top: 5px; }

/* Header */
.top-navbar { background: #000; display: flex; justify-content: space-between; align-items: center; padding: 10px 20px; flex-wrap: wrap; gap: 15px; }
.brand-zone { display: flex; flex-direction: column; align-items: center; min-width: 150px; }
.logo-top { width: 120px; height: auto; margin-bottom: 2px; }
.brand-title { color: #FFFAFA; font-size: 0.6rem; letter-spacing: 1px; font-weight: 400; white-space: nowrap; text-transform: uppercase; margin: 0; }

.mobile-menu-toggle {
  display: none;
  background: transparent;
  border: 1px solid #333;
  color: #fff;
  padding: 6px 12px;
  border-radius: 20px;
  font-size: 0.75rem;
  cursor: pointer;
}

.nav-right { display: flex; align-items: center; gap: 15px; flex: 1; justify-content: flex-end; overflow: hidden; }

/* Menu de navigation */
/* Two lines rather than an entry hidden on the right. */
.nav-menu { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 4px 20px; white-space: nowrap; }

/* 🌟 STYLE MINIMALISTE RESTAURÉ (Pas de ligne sous les onglets, pas de texte en gras) */
.nav-item { 
  background: transparent; 
  color: #A0A0A0; 
  border: none; 
  cursor: pointer; 
  font-size: 0.85rem; 
  transition: color 0.2s ease; 
  padding: 5px 0;
}
/* Changement subtil de couleur au survol et à l'état actif, pur et épuré */
.nav-item:hover, .nav-item.active { 
  color: #fff; 
}

.logout-btn { background: transparent; color: #fff; border: 1px solid #333; padding: 6px 12px; border-radius: 20px; font-size: 0.75rem; cursor: pointer; transition: 0.3s; white-space: nowrap; }
.logout-btn:hover { background: #fff; color: #000; }

.lang-btn-group { display: flex; gap: 4px; }
.lang-btn { background: transparent; color: #fff; border: 1px solid #555; padding: 6px 10px; border-radius: 20px; font-size: 0.72rem; cursor: pointer; transition: 0.3s; white-space: nowrap; }
.lang-btn:hover { background: #fff; color: #000; border-color: #fff; }
.lang-btn-active { background: #fff !important; color: #000 !important; border-color: #fff !important; }

.mobile-lang-group { display: flex; gap: 8px; margin-bottom: 12px; }
.mobile-lang-btn { background: transparent; color: #c1c1c1; border: 1px solid #333; border-radius: 10px; padding: 8px 16px; font-size: 0.85rem; cursor: pointer; flex: 1; }
.mobile-lang-btn.active { color: #fff; border-color: #fff; background: #111; }

.mobile-menu-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.55);
  z-index: 9998;
}

.mobile-menu-panel {
  position: fixed;
  top: 0;
  right: 0;
  width: min(86vw, 340px);
  height: 100vh;
  background: #070707;
  border-left: 1px solid #222;
  z-index: 9999;
}

.mobile-nav-menu {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.mobile-nav-item {
  text-align: left;
  background: transparent;
  color: #c1c1c1;
  border: 1px solid transparent;
  border-radius: 10px;
  padding: 12px 10px;
  font-size: 0.95rem;
  cursor: pointer;
}

.mobile-nav-item.active,
.mobile-nav-item:hover {
  color: #fff;
  border-color: #2f2f2f;
  background: #101010;
}

.mobile-logout-btn {
  margin-top: auto;
  background: transparent;
  color: #fff;
  border: 1px solid #333;
  padding: 10px 12px;
  border-radius: 10px;
  font-size: 0.9rem;
  cursor: pointer;
}

.mobile-overlay-fade-enter-active,
.mobile-overlay-fade-leave-active {
  transition: opacity 0.25s ease;
}

.mobile-overlay-fade-enter-from,
.mobile-overlay-fade-leave-to {
  opacity: 0;
}

.mobile-menu-slide-enter-active,
.mobile-menu-slide-leave-active {
  transition: transform 0.3s ease;
}

.mobile-menu-slide-enter-from,
.mobile-menu-slide-leave-to {
  transform: translateX(100%);
}

.content-area { flex: 1; padding: 20px 15px; overflow-y: auto; overflow-x: hidden; }
.error-component { color: #d32f2f; font-weight: bold; padding: 4px; text-align: center; }

@keyframes slideDown { from { transform: translateY(-100%); opacity: 0; } to { transform: translateY(0); opacity: 1; } }

@media (min-width: 768px) {
  .top-navbar { padding: 10px 40px; flex-wrap: nowrap; }
  .content-area { padding: 30px 50px; }
  .logo-top { width: 140px; }
  .brand-title { font-size: 0.65rem; letter-spacing: 1.5px; }
}
@media (max-width: 900px) {
  .top-navbar {
    padding: 10px 14px;
    flex-wrap: nowrap;
  }

  .brand-zone {
    min-width: 0;
    align-items: flex-start;
  }

  .logo-top {
    width: 105px;
  }

  .brand-title {
    font-size: 0.52rem;
    letter-spacing: 0.8px;
    white-space: normal;
    line-height: 1.2;
  }

  .content-area {
    padding: 14px 12px 20px;
  }
}

@media (max-width: 767px) {
  .desktop-nav-right {
    display: none;
  }

  .mobile-menu-toggle {
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .top-navbar {
    align-items: flex-start;
    gap: 10px;
  }

  .nav-right {
    width: 100%;
    justify-content: space-between;
    gap: 10px;
  }

  .nav-menu {
    gap: 14px;
    overflow-x: auto;
    padding-bottom: 4px;
  }

  .content-area {
    padding: 16px 12px;
  }
}
.renewal-banner { background: #fffa00; color: #000; }
.renew-link { margin-left: 10px; color: #000; font-weight: bold; text-decoration: underline; }
.finance-zone { display: flex; align-items: center; gap: 6px; }
.credit-pill { background: #fffa00; color: #000; border-radius: 20px; padding: 5px 10px; font-size: 0.72rem; font-weight: bold; text-decoration: none; white-space: nowrap; }
.credit-pill.empty { background: #dc2626; color: #fff; }
.credits-exhausted-banner { background: linear-gradient(90deg, #111111, #7f1d1d); color: #fff; padding: 16px 20px; box-shadow: 0 4px 12px rgba(0,0,0,0.2); animation: slideDown 0.4s ease-out; }
.credits-exhausted-content { max-width: 1200px; margin: 0 auto; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; line-height: 1.4; }
.credits-exhausted-content strong { font-size: 1rem; margin-right: 8px; }
.credits-exhausted-text { color: #f3d4d4; font-size: 0.9rem; }
.credits-exhausted-actions { display: flex; gap: 8px; flex-wrap: wrap; }
.credits-recharge-btn { background: #fffa00; color: #000; font-weight: bold; text-decoration: none; padding: 10px 18px; border-radius: 20px; font-size: 0.9rem; white-space: nowrap; }
.credits-recharge-btn:hover { background: #fff; }
.credits-dismiss-btn { background: transparent; color: #fff; border: 1px solid #555; padding: 9px 14px; border-radius: 20px; font-size: 0.8rem; cursor: pointer; }
.activation-panel { max-width: 520px; margin: 60px auto; text-align: center; }
.activation-panel h2 { font-size: 1.2rem; margin-bottom: 10px; }
.activation-panel p { color: #555; line-height: 1.5; }
.activation-retry { margin-top: 20px; background: #000; color: #fff; border: none; border-radius: 20px; padding: 10px 22px; cursor: pointer; }
</style>
