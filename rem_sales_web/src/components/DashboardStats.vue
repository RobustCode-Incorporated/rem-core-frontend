<template>
  <div class="dashboard-stats-container">
    <div class="header-section">
      <h2>{{ $t('dashboardStats.title') }}</h2>
      <p class="subtitle">{{ $t('dashboardStats.subtitle') }}</p>
    </div>

    <div v-if="isLoading && productsStock.length === 0" class="loader">
      <span class="spinner"></span> {{ $t('dashboardStats.loading') }}
    </div>

    <div v-else>
      <div class="stats-grid">
        <div class="stat-card black-card">
          <div class="card-icon stock-icon">📦</div>
          <div class="card-content">
            <h3>{{ $t('dashboardStats.stockCardTitle') }}</h3>
            <div class="metric">{{ totalStock }} <span class="unit">{{ $t('dashboardStats.unitPieces') }}</span></div>
            <p class="trend">{{ $t('dashboardStats.stockTrend') }}</p>
          </div>
        </div>

        <div class="stat-card black-card">
          <div class="card-icon revenue-icon">💰</div>
          <div class="card-content">
            <h3>{{ $t('dashboardStats.revenueCardTitle') }}</h3>
            <div class="metric"><div v-for="[currency, sum] in revenues" :key="currency">{{ formatMoney(sum, currency, locale) }}</div></div>
            <p class="trend">{{ $t('dashboardStats.revenueTrend') }}</p>
          </div>
        </div>
      </div>

      <div class="inventory-section">
        <div class="section-title-zone">
          <h3>{{ $t('dashboardStats.inventoryTitle') }}</h3>
          <p class="section-subtitle">{{ $t('dashboardStats.inventorySubtitle') }}</p>
        </div>

        <div v-if="productsStock.length === 0" class="empty-stock">
          <p>{{ $t('dashboardStats.emptyStock') }}</p>
        </div>

        <div v-else class="inventory-grid">
          <div v-for="item in productsStock" :key="item.id" class="inventory-card">
            <div class="donut-wrapper">
              <div class="mini-donut" :style="getDonutStyle(item)">
                <div class="donut-center">
                  <span class="donut-qty">{{ item.quantity }}</span>
                </div>
              </div>
            </div>
            <div class="inventory-details">
              <h4>{{ item.products?.name || item.product_name || $t('dashboardStats.unknownProduct') }}</h4>
              <span :class="['stock-badge', getStockStatusClass(item.stock_status)]">
                {{ getStockStatusText(item.stock_status, item.optimal_threshold) }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
import axios from 'axios';
import { useI18n } from 'vue-i18n';
import { formatMoney } from '../utils/money.js';

const { t, locale } = useI18n();
const totalStock = ref(0);
// One total per currency: francs and dollars are never added together.
const companyCurrency = localStorage.getItem('companyCurrency') || 'USD';
const revenues = ref([[companyCurrency, 0]]);
const productsStock = ref([]);
const isLoading = ref(true);
let refreshInterval = null;

const extractArray = (payload) => {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload;
  if (payload.data && Array.isArray(payload.data)) return payload.data;
  if (payload.documents && Array.isArray(payload.documents)) return payload.documents;
  if (payload.results && Array.isArray(payload.results)) return payload.results;
  const alternativeArray = Object.values(payload).find(val => Array.isArray(val));
  return alternativeArray || [];
};

const getCurrentUserId = () => {
  const token = localStorage.getItem('token');
  if (!token) return null;
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(window.atob(base64));
    return payload.id || payload.userId || payload.user_id || payload.staffId || payload.staff_id || payload.sub;
  } catch (e) {
    return null;
  }
};

const fetchDashboardData = async (silent = false) => {
  if (!silent) isLoading.value = true;
  
  const token = localStorage.getItem('token');
  const companyId = localStorage.getItem('companyId');
  const currentUserId = getCurrentUserId();
  const headers = { Authorization: `Bearer ${token}` };

  try {
    // 1. Récupération des Stocks
    const stockRes = await axios.get(`${import.meta.env.VITE_API_URL}/resellers/me/stock`, { headers });
    const stockArray = extractArray(stockRes.data);
    productsStock.value = stockArray;
    totalStock.value = stockArray.reduce((acc, item) => acc + Number(item.quantity || 0), 0);

    // 2. Récupération de TOUS les documents de vente
    const queryParams = {};
    if (companyId) queryParams.company_id = companyId;

    const docsRes = await axios.get(`${import.meta.env.VITE_API_URL}/sales/documents`, { 
      params: { 
        ...queryParams,
        all: 'true' // Demande explicite à l'API d'ignorer la pagination pour le calcul total
      }, 
      headers 
    });
    
    const myDocuments = extractArray(docsRes.data);

    // 3. Calcul du Chiffre d'Affaires global
    const byCurrency = myDocuments
      .filter(doc => {
        const type = String(doc.type || '').toUpperCase();
        const status = String(doc.status || '').toUpperCase();
        
        const matchesType = type.includes('SALE') || type.includes('VENTE') || type.includes('FACTURE') || (!type.includes('RESTOCK') && type !== '');
        const matchesStatus = status.includes('PAID') || status.includes('PAY') || status.includes('COMPLETED') || status.includes('VALID');
        
        return matchesType && matchesStatus;
      })
      .reduce((acc, doc) => {
        const amount = doc.total_amount ?? doc.totalAmount ?? doc.amount ?? 0;
        const currency = doc.currency || companyCurrency;
        acc[currency] = (acc[currency] || 0) + Number(amount);
        return acc;
      }, {});
    revenues.value = Object.keys(byCurrency).length ? Object.entries(byCurrency) : [[companyCurrency, 0]];

  } catch (err) {
    console.error("❌ Erreur lors de la récupération des indicateurs :", err);
  } finally {
    isLoading.value = false;
  }
};

const getDonutStyle = (item) => {
  const percentage = item.percentage || 0;
  const deg = (percentage / 100) * 360;
  let color = '#10b981';
  if (item.stock_status === 'CRITICAL') color = '#ef4444';
  else if (item.stock_status === 'WARNING') color = '#f59e0b';
  return { background: `conic-gradient(${color} ${deg}deg, #222 ${deg}deg)` };
};

const getStockStatusText = (status, optimalThreshold) => {
  if (status === 'CRITICAL') return t('dashboardStats.statusCritical');
  if (status === 'WARNING') return t('dashboardStats.statusWarning');
  return t('dashboardStats.statusOptimal', { threshold: optimalThreshold || 0 });
};

const getStockStatusClass = (status) => {
  if (status === 'CRITICAL') return 'status-danger';
  if (status === 'WARNING') return 'status-warning';
  return 'status-success';
};

onMounted(() => {
  fetchDashboardData();
  refreshInterval = setInterval(() => fetchDashboardData(true), 30000);
  window.addEventListener('sales-updated', () => fetchDashboardData(true));
});

onUnmounted(() => {
  clearInterval(refreshInterval);
  window.removeEventListener('sales-updated', fetchDashboardData);
});
</script>

<style scoped>
/* 🌟 Sécurité globale anti-débordement */
.dashboard-stats-container { 
  max-width: 1200px; 
  margin: 0 auto; 
  width: 100%; 
  box-sizing: border-box; 
}
.header-section { margin-bottom: 25px; }
.header-section h2 { font-size: 1.5rem; color: #111; margin-bottom: 5px; font-weight: bold; }
.subtitle { color: #666; font-size: 0.95rem; }

/* 🌟 Grille principale dynamique : calcul chirurgical de la place dispo */
.stats-grid { 
  display: grid; 
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr)); 
  gap: 20px; 
  margin-bottom: 40px; 
  width: 100%;
  box-sizing: border-box;
}

.black-card { 
  background: #111; 
  color: #fff; 
  border-radius: 12px; 
  padding: 20px; 
  display: flex; 
  align-items: flex-start; 
  gap: 15px; 
  border: 1px solid #222; 
  overflow: hidden; 
  width: 100%;
  box-sizing: border-box;
}
.card-icon { font-size: 1.8rem; background: #1c1c1c; width: 50px; height: 50px; display: flex; align-items: center; justify-content: center; border-radius: 10px; flex-shrink: 0; }

/* 🌟 Emplacement de la sécurité min-width: 0 pour éviter la poussée du texte */
.card-content { flex: 1; min-width: 0; }
.card-content h3 { font-size: 0.8rem; color: #888; margin: 0 0 8px 0; text-transform: uppercase; letter-spacing: 1px; white-space: nowrap; text-overflow: ellipsis; overflow: hidden; }
.metric { font-size: 1.6rem; font-weight: bold; margin: 0 0 4px 0; white-space: nowrap; text-overflow: ellipsis; overflow: hidden; }
.unit { font-size: 0.9rem; color: #666; }
.trend { font-size: 0.8rem; color: #10b981; margin: 0; white-space: nowrap; text-overflow: ellipsis; overflow: hidden; }

.inventory-section { 
  background: #fff; 
  border: 1px solid #eee; 
  border-radius: 14px; 
  padding: 20px; 
  box-sizing: border-box; 
  width: 100%; 
}
.section-title-zone { margin-bottom: 25px; }
.section-title-zone h3 { font-size: 1.1rem; color: #111; margin: 0 0 5px 0; line-height: 1.3; }
.section-subtitle { color: #777; font-size: 0.85rem; line-height: 1.4; }

/* 🌟 Grille d'inventaire chirurgicale : s'adapte à 100% de la largeur disponible */
.inventory-grid { 
  display: grid; 
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 230px), 1fr)); 
  gap: 15px; 
  width: 100%;
  box-sizing: border-box;
}

.inventory-card { 
  background: #fafafa; 
  border: 1px solid #f0f0f0; 
  border-radius: 10px; 
  padding: 15px; 
  display: flex; 
  align-items: center; 
  gap: 15px; 
  overflow: hidden; 
  width: 100%;
  box-sizing: border-box;
}

/* 🌟 Protection totale du Donut : Interdiction absolue de rétrécir ou de s'écraser */
.donut-wrapper { 
  flex-shrink: 0; 
  display: flex; 
  align-items: center; 
  justify-content: center; 
}
.mini-donut { width: 50px; height: 50px; border-radius: 50%; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.donut-center { width: 38px; height: 38px; background: #fafafa; border-radius: 50%; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.donut-qty { font-size: 0.9rem; font-weight: bold; }

/* 🌟 Protection des textes de détails : si le titre du produit est trop long, il se coupe (...) au lieu de pousser la carte */
.inventory-details { 
  flex: 1; 
  min-width: 0; 
  overflow: hidden; 
}
.inventory-details h4 { 
  font-size: 0.9rem; 
  color: #111; 
  margin: 0 0 6px 0; 
  white-space: nowrap; 
  text-overflow: ellipsis; 
  overflow: hidden; 
}
.stock-badge { font-size: 0.7rem; padding: 4px 8px; border-radius: 20px; font-weight: bold; text-transform: uppercase; display: inline-block; white-space: nowrap; }

.status-success { background: #e6f4ea; color: #137333; }
.status-warning { background: #fef7e0; color: #b06000; }
.status-danger { background: #fce8e6; color: #c5221f; }
.empty-stock { padding: 20px; text-align: center; color: #777; border: 1px dashed #ddd; border-radius: 8px; }
.loader { display: flex; align-items: center; gap: 15px; padding: 40px 0; }
.spinner { width: 22px; height: 22px; border: 3px solid #eee; border-top-color: #111; border-radius: 50%; animation: spin 1s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

@media (min-width: 768px) {
  .header-section h2 { font-size: 1.8rem; }
  .inventory-section { padding: 30px; }
}
</style>