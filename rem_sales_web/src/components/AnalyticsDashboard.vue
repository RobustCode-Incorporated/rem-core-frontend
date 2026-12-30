<template>
  <div class="analytics-wrapper">
    
    <div class="analytics-lead">
      <h2>{{ $t('analytics.title') }}</h2>
      <p>{{ $t('analytics.subtitle') }} <span class="plan-badge">{{ currentPlan.toUpperCase() }}</span></p>
      <label v-if="currencies.length > 1" class="currency-choice">
        {{ $t('billing.currency') }}
        <select v-model="currency"><option v-for="c in currencies" :key="c" :value="c">{{ c }}</option></select>
      </label>
    </div>

    <div class="card-section-container">
      <ResellersMap />
    </div>

    <div class="metrics-grid">
      <div class="metric-card black-card">
        <span class="card-label">{{ $t('analytics.depositRevenue') }}</span>
        <h3 class="card-number total-direct">{{ formatCurrency(revenueDirect) }}</h3>
        <span class="card-status status-up">{{ $t('analytics.depositStatus') }}</span>
      </div>

      <div v-if="hasCentralSales" class="metric-card black-card">
        <span class="card-label">{{ $t('analytics.centralRevenue') }}</span>
        <h3 class="card-number total-central">{{ formatCurrency(revenueCentral) }}</h3>
        <span class="card-status status-up">{{ $t('analytics.centralStatus') }}</span>
      </div>
      
      <div class="metric-card black-card">
        <span class="card-label">{{ $t('analytics.resellerRevenue') }}</span>
        <h3 class="card-number total-reseller">{{ formatCurrency(revenueResellers) }}</h3>
        <span class="card-status status-reseller">{{ $t('analytics.resellerStatus') }}</span>
      </div>

      <div class="metric-card black-card">
        <span class="card-label">{{ $t('analytics.volumeTransactions') }}</span>
        <h3 class="card-number">{{ sales.length }}</h3>
        <span class="card-status status-sync">{{ $t('analytics.syncedItems') }}</span>
      </div>

      <div class="metric-card black-card">
        <span class="card-label">{{ $t('analytics.averageBasket') }}</span>
        <h3 class="card-number">{{ formatCurrency(averageBasket) }}</h3>
        <span class="card-status status-up">{{ $t('analytics.fluxIntensity') }}</span>
      </div>
    </div>

    <div class="charts-layout">
      
      <div class="side-column">
        <div class="chart-box clean-chart">
          <h3>{{ $t('analytics.restockStatuses') }}</h3>
          
          <div v-if="isStandardOrAbove">
            <div v-if="hasRestockData" class="chart-render-zone">
              <apexchart type="donut" :options="donutOptionsRestock" :series="restockSeries" height="250"></apexchart>
            </div>
            <div v-else class="empty-chart-fallback">📦 {{ $t('analytics.noRestock') }}</div>
          </div>
          
          <div v-else class="locked-premium-overlay">
            <div class="lock-blur"></div>
            <div class="lock-content">
              <span>🔒 {{ $t('analytics.planStandard') }}</span>
            </div>
          </div>
        </div>

        <div class="chart-box clean-chart">
          <h3>{{ $t('analytics.salesStatuses') }}</h3>
          
          <div v-if="isProOrAbove">
            <div v-if="hasSalesData" class="chart-render-zone">
              <apexchart type="donut" :options="donutOptionsSales" :series="salesSeries" height="250"></apexchart>
            </div>
            <div v-else class="empty-chart-fallback">💰 {{ $t('analytics.noSale') }}</div>
          </div>
          
          <div v-else class="locked-premium-overlay">
            <div class="lock-blur"></div>
            <div class="lock-content">
              <span>🔒 {{ $t('analytics.planPro') }}</span>
            </div>
          </div>
        </div>
      </div>

      <div class="center-column">
        <div class="chart-box clean-chart evolution-box">
          <h3>{{ $t('analytics.timeEvolution') }}</h3>
          <div class="evolution-render">
            <apexchart type="area" :options="lineOptions" :series="lineData.series" height="580"></apexchart>
          </div>
        </div>
      </div>

      <div class="side-column">
        <div class="chart-box clean-chart">
          <h3>{{ $t('analytics.revenueByProduct') }}</h3>
          
          <div v-if="isStandardOrAbove">
            <div v-if="productData.series.length > 0" class="chart-render-zone">
              <apexchart type="donut" :options="donutOptionsProduct" :series="productData.series" height="250"></apexchart>
            </div>
            <div v-else class="empty-chart-fallback">📊 {{ $t('analytics.loadingChart') }}</div>
          </div>
          
          <div v-else class="locked-premium-overlay">
            <div class="lock-blur"></div>
            <div class="lock-content">
              <span>🔒 {{ $t('analytics.planStandard') }}</span>
            </div>
          </div>
        </div>

        <div class="chart-box clean-chart">
          <h3>{{ $t('analytics.topResellers') }}</h3>
          
          <div v-if="isProOrAbove">
            <div v-if="resellerPerformanceData.series.length > 0" class="chart-render-zone">
              <apexchart type="donut" :options="donutOptionsResellerPerf" :series="resellerPerformanceData.series" height="250"></apexchart>
            </div>
            <div v-else class="empty-chart-fallback">👥 {{ $t('analytics.noActiveRevenue') }}</div>
          </div>
          
          <div v-else class="locked-premium-overlay">
            <div class="lock-blur"></div>
            <div class="lock-content">
              <span>🔒 {{ $t('analytics.planPro') }}</span>
            </div>
          </div>
        </div>
      </div>

    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useSalesStore } from '../stores/sales'
import ResellersMap from './ResellersMap.vue'
import { isFullyCredited, revenueEntries } from '../utils/creditNotes.js'
import axios from 'axios'

const { t } = useI18n()

const salesStore = useSalesStore()

// Récupération dynamique
const currentPlan = ref(localStorage.getItem('plan_type') || 'entrée')
const companyCurrency = ref(localStorage.getItem('companyCurrency') || 'USD')

// Helper pour extraire proprement les tableaux venant de l'API
const extractArray = (payload) => {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload;
  if (payload.data && Array.isArray(payload.data)) return payload.data;
  if (payload.documents && Array.isArray(payload.documents)) return payload.documents;
  if (payload.results && Array.isArray(payload.results)) return payload.results;
  const alternativeArray = Object.values(payload).find(val => Array.isArray(val));
  return alternativeArray || [];
};

onMounted(async () => {
  const companyId = localStorage.getItem('companyId')
  const token = localStorage.getItem('token')
  const headers = { Authorization: `Bearer ${token}` }

  try {
    // 🌟 MIGRATION HISTORIQUE SANS BRIDAGE : Requête non-paginée explicite
    const response = await axios.get(`${import.meta.env.VITE_API_URL}/sales/documents`, {
      params: { company_id: companyId, all: 'true' },
      headers
    })
    
    // Remplacement chirurgical des données du store Pinia pour déclencher la réactivité
    salesStore.sales = extractArray(response.data)
  } catch (err) {
    console.error("❌ Erreur lors de la récupération des indicateurs globaux :", err)
    // Sécurité : Fallback sur l'action par défaut si l'appel complet échoue
    if (salesStore.sales.length === 0) salesStore.fetchSales() 
  }

  salesStore.fetchProductAnalytics(companyId)
})

// Fonction universelle de formatage monétaire
const formatCurrency = (value) => {
  if (isNaN(value) || value === null) return '0'
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: currency.value,
    maximumFractionDigits: 2
  }).format(value)
}

// --- 🔐 LOGIQUE DE ROBUST FEATURE GATING ---
const isStandardOrAbove = computed(() => {
  return ['standard', 'pro', 'unlimited'].includes(currentPlan.value)
})

const isProOrAbove = computed(() => {
  return ['pro', 'unlimited'].includes(currentPlan.value)
})

// One currency at a time: francs and dollars are never added together.
const currencyOf = (s) => s.currency || companyCurrency.value
const currencies = computed(() => [...new Set([companyCurrency.value, ...salesStore.sales.map(currencyOf)])])
const currency = ref(companyCurrency.value)
const sales = computed(() => salesStore.sales.filter((s) => currencyOf(s) === currency.value))
const products = computed(() => salesStore.productAnalytics.filter((i) => currencyOf(i) === currency.value))

// --- 📊 CALCULS KPI ---
// The administrator's own sales: neither a reseller's nor a depot restock.
const hasCentralSales = computed(() => sales.value.some((s) => s.central_till))
const revenueCentral = computed(() => sales.value
  .filter((s) => s.central_till && ['SALE', 'VENTE'].includes(String(s.type).toUpperCase()) && s.status === 'PAID')
  .reduce((sum, s) => sum + Number(s.total_amount || 0), 0))
const revenueDirect = computed(() => {
  return sales.value
    .filter(s => {
      const type = String(s.type || '').toUpperCase()
      const status = String(s.status || '').toUpperCase()
      const isPaid = ['PAID', 'COMPLETED', 'PAYÉ', 'PAYE'].includes(status)
      const hasReseller = !!s.reseller_id || !!s.resellerId || !!s.reseller_name
      return isPaid && (type.includes('RESTOCK') || (['SALE', 'VENTE'].includes(type) && !hasReseller && !s.central_till))
    })
    .reduce((sum, s) => sum + Number(s.total_amount || 0), 0)
})

const revenueResellers = computed(() => {
  return sales.value
    .filter(s => {
      const type = String(s.type || '').toUpperCase()
      const status = String(s.status || '').toUpperCase()
      const isPaid = ['PAID', 'COMPLETED', 'PAYÉ', 'PAYE'].includes(status)
      const hasReseller = !!s.reseller_id || !!s.resellerId || !!s.reseller_name
      return isPaid && ['SALE', 'VENTE'].includes(type) && hasReseller
    })
    .reduce((sum, s) => sum + Number(s.total_amount || 0), 0)
})

const averageBasket = computed(() => {
  const totalPaid = sales.value.filter(s => !isFullyCredited(s) && ['PAID', 'COMPLETED', 'PAYÉ', 'PAYE'].includes(String(s.status || '').toUpperCase())).length
  return totalPaid ? (revenueDirect.value + revenueCentral.value + revenueResellers.value) / totalPaid : 0
})

// --- 🍩 SERIES DATA ---
const restockSeries = computed(() => {
  const restocks = sales.value.filter(s => String(s.type || '').toUpperCase().includes('STOCK'))
  return [
    restocks.filter(s => ['PAID', 'COMPLETED', 'PAYÉ', 'PAYE'].includes(String(s.status || '').toUpperCase())).length,
    restocks.filter(s => ['DRAFT', 'PENDING', 'EN_ATTENTE'].includes(String(s.status || '').toUpperCase())).length,
    restocks.filter(s => ['CANCELLED', 'ANNULE'].includes(String(s.status || '').toUpperCase())).length
  ]
})

const salesSeries = computed(() => {
  const list = sales.value.filter(s => {
    const type = String(s.type || '').toUpperCase()
    const hasReseller = !!s.reseller_id || !!s.resellerId || !!s.reseller_name
    return ['SALE', 'VENTE'].includes(type) && hasReseller
  })
  return [
    list.filter(s => ['PAID', 'COMPLETED', 'PAYÉ', 'PAYE'].includes(String(s.status || '').toUpperCase())).length,
    list.filter(s => ['DRAFT', 'PENDING'].includes(String(s.status || '').toUpperCase())).length,
    list.filter(s => ['CANCELLED', 'ANNULE'].includes(String(s.status || '').toUpperCase())).length
  ]
})

const productData = computed(() => ({
  labels: products.value.map(i => i.product_name),
  series: products.value.map(i => Number(i.total_revenue))
}))

const resellerPerformanceData = computed(() => {
  const map = {}
  sales.value
    .filter(s => ['PAID', 'COMPLETED', 'PAYÉ', 'PAYE'].includes(String(s.status || '').toUpperCase()) && s.reseller_name)
    .forEach(s => { map[s.reseller_name] = (map[s.reseller_name] || 0) + Number(s.total_amount || 0) })
  const sorted = Object.entries(map).sort((a, b) => b[1] - a[1])
  return { labels: sorted.map(i => i[0]), series: sorted.map(i => i[1]) }
})

const hasRestockData = computed(() => restockSeries.value.some(v => v > 0))
const hasSalesData = computed(() => salesSeries.value.some(v => v > 0))

// --- ⚙️ CHART OPTIONS ---
const baseDonutOptions = {
  stroke: { colors: ['#ffffff'], width: 2 },
  legend: { position: 'bottom', labels: { colors: '#111111' }, fontSize: '10px' },
  chart: { background: 'transparent' },
  dataLabels: { enabled: false }
}

const donutOptionsRestock = { ...baseDonutOptions, colors: ['#10b981', '#f59e0b', '#ef4444'], labels: [t('map.paid'), t('map.draft'), t('map.cancelled')] }
const donutOptionsSales = { ...baseDonutOptions, colors: ['#10b981', '#f59e0b', '#ef4444'], labels: [t('map.paid'), t('map.draft'), t('map.cancelled')] }
const donutOptionsProduct = computed(() => ({ ...baseDonutOptions, colors: ['#3b82f6', '#10b981', '#8b5cf6', '#f59e0b'], labels: productData.value.labels }))
const donutOptionsResellerPerf = computed(() => ({ ...baseDonutOptions, colors: ['#1e3a8a', '#3b82f6', '#93c5fd'], labels: resellerPerformanceData.value.labels }))

const lineData = computed(() => {
  const dataMap = {}
  revenueEntries(sales.value.filter(s => ['PAID', 'COMPLETED', 'PAYÉ', 'PAYE'].includes(String(s.status || '').toUpperCase())))
    .forEach(s => {
      const d = new Date(s.date)
      const key = `${d.toLocaleString('default', { month: 'short' })} ${d.getFullYear().toString().slice(-2)}`
      dataMap[key] = (dataMap[key] || 0) + s.amount
    })
  return { series: [{ name: `CA (${currency.value})`, data: Object.values(dataMap) }], categories: Object.keys(dataMap) }
})

const lineOptions = computed(() => ({
  chart: { toolbar: { show: false }, background: 'transparent' },
  stroke: { curve: 'smooth', colors: ['#111111'], width: 3 },
  xaxis: { categories: lineData.value.categories, labels: { style: { colors: '#777' } } },
  yaxis: { labels: { style: { colors: '#777' } } },
  fill: { type: 'gradient', gradient: { opacityFrom: 0.2, opacityTo: 0 } },
  grid: { borderColor: '#f1f1f1' }
}))
</script>

<style scoped>
.analytics-wrapper { display: flex; flex-direction: column; gap: 32px; padding-bottom: 40px; }
.analytics-lead h2 { font-size: 1.4rem; font-weight: 700; text-transform: uppercase; margin-bottom: 4px; display: flex; align-items: center; gap: 10px; }
.analytics-lead p { font-size: 0.85rem; color: #707070; }
.currency-choice { display: inline-flex; align-items: center; gap: 8px; margin-top: 10px; font-size: 0.85rem; font-weight: 600; }
.currency-choice select { padding: 6px 10px; border: 1px solid #ddd; border-radius: 8px; background: #fff; }
.plan-badge { background: #000; color: #fff; padding: 2px 8px; border-radius: 4px; font-size: 0.7rem; font-weight: bold; letter-spacing: 0.5px; }

.metrics-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 20px; }
.black-card { background: #111111; color: #ffffff; border-radius: 12px; padding: 24px; display: flex; flex-direction: column; gap: 8px; }
.card-label { font-size: 0.72rem; text-transform: uppercase; color: #888888; font-weight: 600; }
.card-number { font-size: 1.8rem; font-weight: 700; margin: 0; }
.card-status { font-size: 0.72rem; font-weight: bold; }
.card-status.status-up { color: #10b981; }
.card-status.status-reseller { color: #3b82f6; }
.card-status.status-sync { color: #a855f7; }

.charts-layout { display: grid; grid-template-columns: 1fr 1.6fr 1fr; gap: 24px; align-items: start; }
.side-column { display: flex; flex-direction: column; gap: 24px; }
.center-column { height: 100%; }
.clean-chart { background: #ffffff; border: 1px solid #e5e5e5; border-radius: 12px; padding: 24px; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05); position: relative; overflow: hidden; min-height: 315px; }
.evolution-box { height: 100%; display: flex; flex-direction: column; min-height: auto; }

.clean-chart h3 { font-size: 0.78rem; font-weight: 800; text-transform: uppercase; border-bottom: 1px solid #f0f0f0; padding-bottom: 12px; margin-bottom: 20px; color: #1a1a1a; }
.empty-chart-fallback { height: 180px; display: flex; align-items: center; justify-content: center; color: #999; background: #fafafa; border: 1px dashed #e2e8f0; border-radius: 8px; font-size: 0.75rem; }

.locked-premium-overlay { position: absolute; top: 50px; left: 0; right: 0; bottom: 0; display: flex; align-items: center; justify-content: center; z-index: 10; }
.lock-blur { position: absolute; width: 100%; height: 100%; background: rgba(255, 255, 255, 0.7); backdrop-filter: blur(4px); }
.lock-content { position: relative; z-index: 11; background: #000; color: #fff; padding: 8px 16px; border-radius: 20px; font-size: 0.75rem; font-weight: bold; text-transform: uppercase; letter-spacing: 1px; box-shadow: 0 4px 12px rgba(0,0,0,0.15); }

@media (max-width: 1200px) {
  .charts-layout { grid-template-columns: 1fr; }
  .center-column { order: -1; }
}

@media (max-width: 768px) {
  .analytics-wrapper {
    gap: 18px;
  }
  .analytics-lead h2 {
    font-size: 1.1rem;
    line-height: 1.35;
    align-items: flex-start;
    flex-direction: column;
  }
  .clean-chart {
    padding: 14px;
    min-height: 260px;
  }
  .evolution-render :deep(.apexcharts-canvas),
  .evolution-render :deep(svg) {
    width: 100% !important;
  }
}
</style>