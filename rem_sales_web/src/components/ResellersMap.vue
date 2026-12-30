<template>
  <div class="map-module-container">
    <div class="map-header">
      <h3>{{ $t('map.title') }}</h3>
      <div class="map-actions">
        <div class="view-toggle">
          <button 
            @click="switchViewMode('standard')" 
            :class="['toggle-btn', { active: viewMode === 'standard' }]"
          >
            {{ $t('map.viewStandard') }}
          </button>
          <button 
            @click="switchViewMode('heatmap')" 
            :class="['toggle-btn', { active: viewMode === 'heatmap' }]"
          >
            {{ $t('map.viewHeatmap') }}
          </button>
        </div>
        <button @click="fetchResellers" class="refresh-btn" :disabled="loading">
          {{ loading ? $t('map.loading') : $t('map.refresh') }}
        </button>
      </div>
    </div>

    <div class="search-box-container">
      <input 
        v-model="searchQuery" 
        @keydown.enter="onSearchEnter"
        type="text" 
        :placeholder="$t('map.searchPlaceholder')" 
        class="search-input"
      />
      
      <ul v-if="searchResults.length > 0 && searchQuery" class="search-results-dropdown">
        <li 
          v-for="reseller in searchResults" 
          :key="reseller.id" 
          @click="focusOnReseller(reseller)"
          class="result-item"
        >
          <div class="result-main">
            <span>👤 {{ reseller.name }}</span> 
            <span class="deposit-tag">📦 {{ reseller.deposit_name || $t('map.noDepot') }}</span>
          </div>
          <div class="result-sub">
            📧 {{ reseller.email }} | 📞 {{ reseller.phone || $t('map.noPhone') }}
          </div>
        </li>
      </ul>
    </div>

    <div id="live-resellers-map" class="resellers-map"></div>
  </div>
</template>

<script setup>
import { onMounted, onBeforeUnmount, ref, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import axios from 'axios';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { companyCountry, mapCentre, positions } from '../utils/countries.js';
import { formatMoney } from '../utils/money.js';

const { t, locale } = useI18n();

const loading = ref(false);
const searchQuery = ref('');
const resellersList = ref([]);
const viewMode = ref('standard');
const markerMap = new Map();

let map = null;
let markerClusterGroup = null;
let heatmapLayer = null;
let pollInterval = null;

const defaultIcon = L.icon({
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34]
});

const loadLeafletPlugins = () => {
  return new Promise((resolve) => {
    if (window.L && window.L.markerClusterGroup && window.L.heatLayer) {
      resolve();
      return;
    }

    const clusterCss = document.createElement('link');
    clusterCss.rel = 'stylesheet';
    clusterCss.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/MarkerCluster.css';
    document.head.appendChild(clusterCss);

    const clusterDefaultCss = document.createElement('link');
    clusterDefaultCss.rel = 'stylesheet';
    clusterDefaultCss.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/MarkerCluster.Default.css';
    document.head.appendChild(clusterDefaultCss);

    const clusterJs = document.createElement('script');
    clusterJs.onerror = resolve;
    clusterJs.src = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/leaflet.markercluster.js';
    clusterJs.onload = () => {
      const heatmapJs = document.createElement('script');
      heatmapJs.onerror = resolve;
      heatmapJs.src = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet.heat/0.2.0/leaflet-heat.js';
      heatmapJs.onload = resolve;
      document.head.appendChild(heatmapJs);
    };
    document.head.appendChild(clusterJs);
  });
};

const searchResults = computed(() => {
  if (!searchQuery.value) return [];
  const query = searchQuery.value.toLowerCase();
  return resellersList.value.filter(r => 
    r.name.toLowerCase().includes(query) ||
    r.email.toLowerCase().includes(query) ||
    (r.phone && r.phone.toLowerCase().includes(query)) ||
    (r.deposit_name && r.deposit_name.toLowerCase().includes(query))
  );
});

// Opens on the company's resellers; without any position yet, on its country.
let placed = false;
const placeMap = () => {
  const points = positions(resellersList.value);
  if (placed || !map || !points.length) return;
  placed = true;
  map.fitBounds(L.latLngBounds(points), { padding: [40, 40], maxZoom: 13, animate: false });
};

const initMap = (centre) => {
  map = L.map('live-resellers-map', { zoomControl: false }).setView(centre.slice(0, 2), centre[2]);
  L.control.zoom({ position: 'bottomleft' }).addTo(map);

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap contributors'
  }).addTo(map);

  // Without the grouping script (network cut), plain markers.
  markerClusterGroup = L.markerClusterGroup
    ? L.markerClusterGroup({ spiderfyOnMaxZoom: true, showCoverageOnHover: false, zoomToBoundsOnClick: true })
    : L.layerGroup();
  
  map.addLayer(markerClusterGroup);
};

const fetchResellers = async () => {
  const token = localStorage.getItem('token');
  if (!token) {
    console.warn("⚠️ [UX WARN] Aucun token valide, chargement des resellers annulé.");
    return;
  }

  loading.value = true;
  try {
    const companyId = localStorage.getItem('companyId');

    const response = await axios.get(`${import.meta.env.VITE_API_URL}/sales/resellers-location`, {
      headers: { Authorization: `Bearer ${token}` },
      params: { company_id: companyId }
    });

    resellersList.value = response.data.data;
    renderLayers();
    placeMap();
  } catch (error) {
    if (error.response?.status === 401 || error.response?.status === 403) {
      // Token invalide/expiré : on arrête le polling plutôt que de spammer l'API en boucle.
      if (pollInterval) {
        clearInterval(pollInterval);
        pollInterval = null;
      }
    }
    console.error("❌ [UX ERROR] Erreur lors du chargement des resellers :", error);
  } finally {
    loading.value = false;
  }
};

const escapeHtml = (text) => String(text ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// 🎯 GENERATEUR DE REPARTITION FINANCIERE ET DONUT SVG POUR LE POPUP NATIF
const generatePopupContent = async (reseller, popup) => {
  const baseUrl = import.meta.env.VITE_API_URL;

  // Contenu d'attente (Loader) le temps de fetch l'analytics Neon
  const skeletonContent = `
    <div style="font-family: sans-serif; width: 240px; padding: 4px; text-align: center; color: #64748b;">
      <p style="margin: 0; font-size: 11px; font-weight: 500;">${t('map.popupLoading')}</p>
    </div>
  `;
  popup.setContent(skeletonContent);

  try {
    const { data: result } = await axios.get(`${baseUrl}/sales/resellers/${reseller.id}/performance`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    });

    if (result.success) {
      // Sales only: a restock is stock received, not revenue of the reseller.
      const financials = (result.analytics.financials || []).filter((f) => !String(f.type || '').includes('RESTOCK'));
      
      // Amounts by currency (francs and dollars are never added); the ring counts documents.
      const rows = (status) => financials.filter((f) => f.status === status);
      const count = (status) => rows(status).reduce((sum, f) => sum + Number(f.total_invoices || 0), 0);
      const paid = count('PAID');
      const draft = count('DRAFT');
      const cancelled = count('CANCELLED');
      const total = paid + draft + cancelled;

      // Calcul des pourcentages pour les segments du Donut SVG
      const paidPct = total ? (paid / total) * 100 : 0;
      const draftPct = total ? (draft / total) * 100 : 0;
      const cancelPct = total ? (cancelled / total) * 100 : 0;

      const fallback = localStorage.getItem('companyCurrency') || 'USD';
      const amounts = (status) => {
        const byCurrency = {};
        for (const f of rows(status)) byCurrency[f.currency || fallback] = (byCurrency[f.currency || fallback] || 0) + Number(f.total_revenue || 0);
        const all = Object.entries(byCurrency);
        return (all.length ? all : [[fallback, 0]]).map(([currency, sum]) => escapeHtml(formatMoney(sum, currency, locale.value))).join('<br>');
      };

      // Génération du HTML complet incluant le mini-Donut SVG à droite
      const content = `
        <div style="font-family: sans-serif; width: 260px; color: #1e293b; padding: 2px;">
          <h4 style="margin: 0 0 2px 0; font-size: 13px; font-weight: 700; color: #0f172a;">👤 ${escapeHtml(reseller.name)}</h4>
          <p style="margin: 0 0 6px 0; color: #64748b; font-size: 11px;">📦 ${t('map.popupDepot')} ${escapeHtml(reseller.deposit_name || t('map.popupNoDepot'))}</p>
          
          <div style="border-top: 1px solid #f1f5f9; margin-bottom: 8px;"></div>
          
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px;">
            <div style="flex: 1;">
              <div style="font-size: 10px; color: #059669; font-weight: 600; margin-bottom: 2px;">
                ● ${t('map.paid')} : <span style="color:#0f172a">${amounts('PAID')}</span>
              </div>
              <div style="font-size: 10px; color: #d97706; font-weight: 600; margin-bottom: 2px;">
                ● ${t('map.draft')} : <span style="color:#0f172a">${amounts('DRAFT')}</span>
              </div>
              <div style="font-size: 10px; color: #dc2626; font-weight: 600;">
                ● ${t('map.cancelled')} : <span style="color:#0f172a">${amounts('CANCELLED')}</span>
              </div>
            </div>

            <div style="position: relative; width: 56px; height: 56px; flex-shrink: 0;">
              <svg style="width: 100%; height: 100%; transform: rotate(-90deg);" viewBox="0 0 42 42">
                <circle cx="21" cy="21" r="15.915" fill="transparent" stroke="#f1f5f9" stroke-width="5"></circle>
                <circle cx="21" cy="21" r="15.915" fill="transparent" stroke="#10b981" stroke-width="5"
                  stroke-dasharray="${paidPct} ${100 - paidPct}" stroke-dashoffset="0"></circle>
                <circle cx="21" cy="21" r="15.915" fill="transparent" stroke="#f59e0b" stroke-width="5"
                  stroke-dasharray="${draftPct} ${100 - draftPct}" stroke-dashoffset="-${paidPct}"></circle>
                <circle cx="21" cy="21" r="15.915" fill="transparent" stroke="#f43f5e" stroke-width="5"
                  stroke-dasharray="${cancelPct} ${100 - cancelPct}" stroke-dashoffset="-${paidPct + draftPct}"></circle>
              </svg>
              <div style="position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; flex-direction: column; line-height: 1;">
                <span style="font-size: 9px; font-weight: 700; color: #0f172a;">${total}</span>
              </div>
            </div>
          </div>

          <div style="border-top: 1px solid #f1f5f9; margin: 8px 0 4px 0;"></div>
          <p style="margin: 1px 0; font-size: 10px; color: #64748b;">📞 ${escapeHtml(reseller.phone || t('map.popupNoPhone'))}</p>
          <p style="margin: 1px 0; font-size: 10px; color: #64748b; text-transform: lowercase;">📧 ${escapeHtml(reseller.email)}</p>
        </div>
      `;
      popup.setContent(content);
    } else throw new Error('Réponse inattendue');
  } catch (error) {
    console.error("❌ Échec de génération de l'analytics popup :", error);
    popup.setContent(`<p style="margin:0;font-size:11px;color:#dc2626;">${t('map.popupError')}</p>`);
  }
};

const switchViewMode = (mode) => {
  viewMode.value = mode;
  renderLayers();
};

const renderLayers = () => {
  if (!map || !markerClusterGroup) return;

  markerClusterGroup.clearLayers();
  markerMap.clear();
  if (heatmapLayer) {
    map.removeLayer(heatmapLayer);
    heatmapLayer = null;
  }

  if (viewMode.value === 'standard') {
    resellersList.value.forEach(reseller => {
      const lat = parseFloat(reseller.latitude);
      const lng = parseFloat(reseller.longitude);
      if (isNaN(lat) || isNaN(lng)) return;

      // On crée un popup vide lié au marqueur
      const popup = L.popup({ minWidth: 260 });
      const marker = L.marker([lat, lng], { icon: defaultIcon }).bindPopup(popup);

      // Interception du clic : on ouvre le popup et on lance la compilation dynamique du Donut dedans
      marker.on('click', () => {
        marker.openPopup();
        generatePopupContent(reseller, popup);
        map.panTo([lat, lng]);
      });

      markerClusterGroup.addLayer(marker);
      markerMap.set(reseller.id, marker);
    });
  } else if (viewMode.value === 'heatmap') {
    const heatPoints = resellersList.value
      .map(reseller => {
        const lat = parseFloat(reseller.latitude);
        const lng = parseFloat(reseller.longitude);
        if (isNaN(lat) || isNaN(lng)) return null;
        return [lat, lng, 0.7];
      })
      .filter(p => p !== null);

    if (window.L && window.L.heatLayer && heatPoints.length > 0) {
      heatmapLayer = window.L.heatLayer(heatPoints, {
        radius: 25,
        blur: 15,
        maxZoom: 15
      }).addTo(map);
    }
  }
};

const focusOnReseller = (reseller) => {
  const lat = parseFloat(reseller.latitude);
  const lng = parseFloat(reseller.longitude);
  if (isNaN(lat) || isNaN(lng)) return;

  searchQuery.value = reseller.name;

  if (viewMode.value === 'heatmap') {
    viewMode.value = 'standard';
    renderLayers();
  }

  map.flyTo([lat, lng], 15, { animate: true, duration: 1.2 });

  const marker = markerMap.get(reseller.id);
  if (marker) {
    setTimeout(() => {
      const show = markerClusterGroup.zoomToShowLayer?.bind(markerClusterGroup) || ((_, open) => open());
      show(marker, () => {
        const popup = marker.getPopup();
        marker.openPopup();
        generatePopupContent(reseller, popup);
      });
    }, 1300);
  }
};

const onSearchEnter = () => {
  if (searchResults.value.length > 0) {
    focusOnReseller(searchResults.value[0]);
  }
};

onMounted(async () => {
  const [country] = await Promise.all([companyCountry(), loadLeafletPlugins()]);
  if (left) return;
  initMap(mapCentre(country));
  await fetchResellers();
  if (left) return;
  pollInterval = setInterval(fetchResellers, 45000);
});

let left = false;
onBeforeUnmount(() => {
  left = true;
  if (pollInterval) clearInterval(pollInterval);
  if (map) map.remove();
});
</script>

<style scoped>
.map-module-container { background: #ffffff; padding: 24px; border-radius: 4px; border: 1px solid #e5e5e5; margin-bottom: 24px; position: relative; overflow: hidden; }
.map-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; flex-wrap: wrap; gap: 12px; }
.map-header h3 { font-size: 0.85rem; font-weight: 700; color: #000000; margin: 0; text-transform: uppercase; letter-spacing: 0.5px; }
.map-actions { display: flex; align-items: center; gap: 12px; }
.view-toggle { display: flex; background: #f5f5f5; padding: 4px; border-radius: 6px; border: 1px solid #e5e5e5; }
.toggle-btn { background: transparent; border: none; padding: 6px 12px; font-size: 0.75rem; font-weight: 600; cursor: pointer; border-radius: 4px; transition: all 0.2s; color: #666; }
.toggle-btn.active { background: #ffffff; color: #000000; box-shadow: 0 2px 4px rgba(0,0,0,0.05); }
.refresh-btn { background: #000000; color: #ffffff; border: none; padding: 8px 14px; border-radius: 4px; font-weight: 600; font-size: 0.75rem; cursor: pointer; }
.refresh-btn:disabled { background: #666; cursor: not-allowed; }
.search-box-container { position: relative; margin-bottom: 20px; z-index: 1; }
.search-input { width: 100%; padding: 12px 16px; border: 1px solid #e5e5e5; border-radius: 4px; font-size: 0.85rem; box-sizing: border-box; outline: none; }
.search-input:focus { border-color: #000000; }
.search-results-dropdown { position: absolute; top: 100%; left: 0; right: 0; background: #ffffff; border: 1px solid #e5e5e5; border-top: none; list-style: none; padding: 0; margin: 0; max-height: 260px; overflow-y: auto; box-shadow: 0 4px 12px rgba(0,0,0,0.08); z-index: 5; }
.result-item { padding: 12px 16px; cursor: pointer; border-bottom: 1px solid #f9f9f9; }
.result-item:hover { background: #f5f5f5; }
.result-main { font-size: 0.85rem; font-weight: 700; color: #000000; display: flex; justify-content: space-between; }
.deposit-tag { font-size: 0.7rem; color: #707070; background: #f0f0f0; padding: 2px 8px; border-radius: 12px; }
.result-sub { font-size: 0.75rem; color: #707070; margin-top: 4px; }
.resellers-map { width: 100%; height: 520px; border-radius: 4px; border: 1px solid #e5e5e5; z-index: 1; }

@media (max-width: 768px) {
  .map-module-container {
    padding: 14px;
  }
  .map-actions {
    width: 100%;
    flex-wrap: wrap;
  }
  .view-toggle {
    width: 100%;
    display: grid;
    grid-template-columns: 1fr 1fr;
  }
  .toggle-btn {
    padding: 8px 6px;
    font-size: 0.7rem;
  }
  .refresh-btn {
    width: 100%;
  }
  .search-input {
    font-size: 0.8rem;
    padding: 10px 12px;
  }
  .resellers-map {
    height: 360px;
  }
}
</style>