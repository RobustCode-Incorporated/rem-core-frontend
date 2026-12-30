<template>
  <div class="history-module">
    <div class="header-section">
      <h2>{{ $t('salesHistory.title') }}</h2>
      <p class="subtitle">{{ $t('salesHistory.subtitle') }}</p>
    </div>
    
    <SalesViewSwitch v-model="view" />
    <CreditNoteRegister v-if="view === 'credits'" @open="openCreditNote" />

    <template v-else>
    <fieldset class="filter-zone no-print">
      <legend>{{ $t('salesHistory.filterLegend') }}</legend>
      <div class="filter-grid">
        <div class="search-box">
          <label for="search-input">{{ $t('salesHistory.searchLabel') }}</label>
          <input 
            id="search-input"
            v-model="searchQuery" 
            @input="triggerSearch"
            type="text" 
            :placeholder="$t('salesHistory.searchPlaceholder')" 
            class="input-field"
          />
        </div>

        <div class="filter-box">
          <label for="status-select">{{ $t('salesHistory.statusLabel') }}</label>
          <select id="status-select" v-model="selectedStatus" @change="resetAndFetch" class="input-field select-field">
            <option value="">{{ $t('salesHistory.allStatuses') }}</option>
            <option value="PAID">{{ $t('salesHistory.paid') }}</option>
            <option value="DRAFT">{{ $t('salesHistory.draft') }}</option>
            <option value="CANCELLED">{{ $t('salesHistory.cancelled') }}</option>
          </select>
        </div>
      </div>
    </fieldset>

    <div v-if="loading" class="state-feedback">
      <span class="spinner"></span> {{ $t('salesHistory.loading') }}
    </div>

    <div v-else-if="salesHistory.length === 0" class="state-feedback empty-state">
      {{ $t('salesHistory.empty') }}
    </div>

    <div v-else class="table-scroll" :class="{ 'no-print': isModalOpen }">
      <table class="data-table">
        <thead>
          <tr>
            <th>{{ $t('salesHistory.colInvoice') }}</th>
            <th>{{ $t('salesHistory.colType') }}</th>
            <th>{{ $t('salesHistory.colClient') }}</th>
            <th>{{ $t('salesHistory.colDate') }}</th>
            <th>{{ $t('salesHistory.colAmount') }}</th>
            <th>{{ $t('salesHistory.colStatus') }}</th>
            <th>{{ $t('salesHistory.colActions') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="doc in salesHistory" :key="doc.id">
            <td class="font-mono font-bold">{{ doc.invoice_number || doc.number || 'N/A' }}</td>
            <td>
              <span :class="['type-badge', String(doc.type).toLowerCase()]">
                {{ String(doc.type).toUpperCase().includes('RESTOCK') ? $t('salesHistory.typeRestock') : $t('salesHistory.typeSale') }}
              </span>
            </td>
            <td class="font-bold">
              {{ doc.client_name || doc.reseller_name || (String(doc.type).toUpperCase().includes('RESTOCK') ? $t('salesHistory.mainDepot') : $t('salesHistory.walkInClient')) }}
              <span v-if="doc.depot_name" class="depot-tag">({{ doc.depot_name }})</span>
            </td>
            <td>{{ formatDate(doc.created_at) }}</td>
            <td class="font-bold text-success">{{ formatMoney(doc.original_amount ?? doc.total_amount, doc.currency, locale) }}</td>
            <td>
              <span :class="['badge', String(doc.status || '').toLowerCase()]">
                {{ te(`sales.status.${doc.status}`) ? $t(`sales.status.${doc.status}`) : doc.status || $t('salesHistory.unknownStatus') }}
              </span>
              <span v-if="creditBadge(doc)" class="badge credited">{{ $t(creditBadge(doc)) }}</span>
            </td>
            <td>
              <button @click="openInvoice(doc)" class="action-btn btn-view" :title="$t('common.consult')">{{ $t('common.consult') }}</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    </template>

    <div v-if="isModalOpen" class="modal-overlay" @click.self="closeModal">
      <div class="modal-content">
        <div class="modal-actions-bar no-print">
          <button @click="printInvoice" class="btn-action-print">{{ $t('invoice.print') }}</button>
          <button @click="closeModal" class="btn-action-close">{{ $t('common.close') }}</button>
        </div>

        <InvoiceDocument :document-id="shown.id" :kind="shown.kind" @open-credit-note="openCreditNote" />
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import axios from 'axios';
import { useI18n } from 'vue-i18n';
import InvoiceDocument from './InvoiceDocument.vue';
import CreditNoteRegister from './CreditNoteRegister.vue';
import SalesViewSwitch from './SalesViewSwitch.vue';
import { creditBadge } from '../utils/creditNotes.js';
import { formatMoney } from '../utils/money.js';

const { locale, te } = useI18n();
const salesHistory = ref([]);
const searchQuery = ref('');
const selectedStatus = ref('');
const loading = ref(false);
let debounceTimeout = null;

const isModalOpen = ref(false);
const view = ref('sales'); // or 'credits', the register
const shown = ref(null); // { id, kind: 'invoice' | 'credit-note' }

const extractArray = (payload) => {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload;
  if (payload.data && Array.isArray(payload.data)) return payload.data;
  if (payload.documents && Array.isArray(payload.documents)) return payload.documents;
  const alternativeArray = Object.values(payload).find(val => Array.isArray(val));
  return alternativeArray || [];
};

const fetchSales = async () => {
  loading.value = true;
  const companyId = localStorage.getItem('companyId');
  
  console.group("📜 [REM DIAGNOSTIC] Historique Commercial");

  try {
    const queryParams = {};
    if (companyId) queryParams.company_id = companyId;
    if (searchQuery.value) queryParams.search = searchQuery.value;
    if (selectedStatus.value) queryParams.status = selectedStatus.value;

    const res = await axios.get(`${import.meta.env.VITE_API_URL}/sales/documents`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      params: queryParams
    });
    
    // Le tri de sécurité s'effectue directement en amont par le contrôleur SQL backend.
    salesHistory.value = extractArray(res.data);
    console.log("Documents injectés directement (Sécurisés par l'API) :", salesHistory.value);

  } catch (err) {
    console.error("❌ Échec historique :", err);
  } finally {
    console.groupEnd();
    loading.value = false;
  }
};

const triggerSearch = () => {
  clearTimeout(debounceTimeout);
  debounceTimeout = setTimeout(() => { fetchSales(); }, 350);
};

const resetAndFetch = () => { fetchSales(); };

const openInvoice = (sale) => {
  shown.value = { id: sale.id, kind: 'invoice' };
  isModalOpen.value = true;
};

const openCreditNote = (id) => {
  shown.value = { id, kind: 'credit-note' };
  isModalOpen.value = true;
};

const closeModal = () => {
  isModalOpen.value = false;
  shown.value = null;
};

const printInvoice = () => { window.print(); };

const formatDate = (dateString) => {
  if (!dateString) return '-';
  return new Date(dateString).toLocaleDateString(locale.value === 'en' ? 'en-US' : 'fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
  });
};

onMounted(fetchSales);
</script>

<style scoped>
.history-module { background: #fff; padding: 24px; border-radius: 8px; border: 1px solid #e2e8f0; }
.header-section { margin-bottom: 20px; }
.header-section h2 { font-size: 1.4rem; color: #111; font-weight: bold; margin: 0 0 4px 0; }
.subtitle { color: #64748b; font-size: 0.88rem; margin: 0; }
.filter-zone { border: 1px solid #cbd5e1; border-radius: 6px; padding: 18px; margin-bottom: 25px; background-color: #fafafa; }
.filter-grid { display: grid; grid-template-columns: 2fr 1fr; gap: 16px; }
.search-box, .filter-box { display: flex; flex-direction: column; gap: 6px; }
.input-field { padding: 10px 14px; border: 1px solid #cbd5e1; border-radius: 4px; font-size: 0.88rem; outline: none; }
.data-table { width: 100%; border-collapse: collapse; margin-top: 10px; }
.data-table th { background: #f8fafc; color: #475569; padding: 14px; border-bottom: 2px solid #e2e8f0; text-align: left; }
.data-table td { padding: 14px; border-bottom: 1px solid #f1f5f9; }
.font-bold { font-weight: bold; }
.text-success { color: #10b981; }
.type-badge { padding: 3px 8px; border-radius: 4px; font-size: 0.68rem; font-weight: 700; background: #e2e8f0; }
.badge { padding: 4px 8px; border-radius: 4px; font-size: 0.72rem; font-weight: bold; }
.badge.credited { background: #000; color: #fff; margin-left: 6px; white-space: nowrap; }
.action-btn { background: #f8fafc; border: 1px solid #cbd5e1; cursor: pointer; font-size: 0.8rem; font-weight: 600; color: #0f172a; padding: 6px 10px; border-radius: 4px; }
.action-btn:hover { background: #e2e8f0; }
.modal-overlay { position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; background: rgba(0,0,0,0.4); display: flex; justify-content: center; align-items: center; z-index: 9999; }
.modal-content { background: #fff; width: 90%; max-width: 800px; max-height: 90vh; border-radius: 8px; overflow: hidden; display: flex; flex-direction: column; }
.modal-actions-bar { background: #000; padding: 12px 24px; display: flex; gap: 12px; }
.btn-action-print { background: #3b82f6; color: #fff; padding: 8px 16px; border-radius: 4px; border: none; cursor: pointer; }
.btn-action-close { background: #333; color: #fff; padding: 8px 16px; border-radius: 4px; border: none; cursor: pointer; margin-left: auto; }
.state-feedback { text-align: center; padding: 40px; color: #64748b; font-style: italic; }
.spinner { width: 16px; height: 16px; border: 2px solid #e2e8f0; border-top-color: #000; border-radius: 50%; animation: spin 0.8s linear infinite; display: inline-block; margin-right: 8px; vertical-align: middle; }
@keyframes spin { to { transform: rotate(360deg); } }

.table-scroll { overflow-x: auto; }
.data-table { min-width: 820px; }

@media (max-width: 768px) {
  .history-module {
    padding: 14px;
  }
  .filter-grid {
    grid-template-columns: 1fr;
  }
  .modal-content {
    width: 96%;
  }
}
</style>