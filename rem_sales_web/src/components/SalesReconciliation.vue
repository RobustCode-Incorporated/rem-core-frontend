<template>
  <div class="sales-module-container">
    <SalesViewSwitch v-model="view" />
    <CreditNoteRegister v-if="view === 'credits'" ref="registerRef" @open="openCreditNote" />

    <template v-else>
    <fieldset class="filter-zone no-print">
      <legend>{{ $t('sales.legend') }}</legend>
      <div class="filter-grid">
        <div class="search-box">
          <label for="search-input">{{ $t('sales.searchLabel') }}</label>
          <input 
            id="search-input"
            v-model="searchQuery" 
            @input="triggerSearch"
            type="text" 
            :placeholder="$t('sales.searchPlaceholder')"
            class="input-field"
          />
        </div>

        <div class="filter-box">
          <label for="status-select">{{ $t('sales.statusLabel') }}</label>
          <select id="status-select" v-model="selectedStatus" @change="resetAndFetch" class="input-field select-field">
            <option value="">{{ $t('sales.allStatuses') }}</option>
            <option value="PAID">{{ $t('sales.paid') }}</option>
            <option value="DRAFT">{{ $t('sales.draft') }}</option>
            <option value="CANCELLED">{{ $t('sales.cancelled') }}</option>
          </select>
        </div>
      </div>
    </fieldset>

    <div class="results-meta no-print" v-if="metaData">
      <p><strong>{{ metaData.totalItems }}</strong> {{ $t('sales.found') }}</p>
    </div>

    <div class="table-wrapper" :class="{ 'no-print': isModalOpen }">
      <div v-if="loading" class="state-feedback loading-state">
        {{ $t('sales.loadingData') }}
      </div>
      
      <div v-else-if="salesList.length === 0" class="state-feedback empty-state">
        {{ $t('sales.noResult') }}
      </div>

      <table v-else class="sales-table">
        <thead>
          <tr>
            <th>{{ $t('sales.colInvoice') }}</th>
            <th>{{ $t('sales.colType') }}</th>
            <th>{{ $t('sales.colBeneficiary') }}</th>
            <th>{{ $t('sales.colDate') }}</th>
            <th class="text-left">{{ $t('sales.colAmount') }}</th>
            <th>{{ $t('sales.colStatus') }}</th>
            <th>{{ $t('sales.colActions') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="sale in salesList" :key="sale.id">
            <td class="font-mono font-bold">{{ sale.invoice_number || sale.number }}</td>
            <td>
              <span :class="['type-badge', sale.type?.toLowerCase()]">
                {{ sale.type === 'RESTOCK_REQUEST' ? '📦 ' + $t('sales.typeRestock') : '💼 ' + $t('sales.typeSale') }}
              </span>
            </td>
            <td class="font-bold">
              {{ sale.client_name || sale.reseller_name }}
              <span v-if="sale.depot_name" class="depot-tag">
                ({{ sale.depot_name }})
              </span>
              <span v-if="sale.central_till" class="depot-tag">({{ $t('sales.centralTill') }}{{ sale.seller_name ? `, ${sale.seller_name}` : '' }})</span>
            </td>
            <td>{{ formatDate(sale.created_at) }}</td>
            <td class="text-left font-bold">{{ formatMoney(sale.original_amount ?? sale.total_amount, sale.currency, locale) }}</td>
            <td>
              <span :class="['badge', sale.status.toLowerCase()]">
                {{ te(`sales.status.${sale.status}`) ? $t(`sales.status.${sale.status}`) : sale.status }}
              </span>
              <span v-if="creditBadge(sale)" class="badge credited">{{ $t(creditBadge(sale)) }}</span>
            </td>
            <td>
              <button @click="openInvoice(sale)" class="action-btn btn-view" :title="$t('common.consult')">{{ $t('common.consult') }}</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="pagination-bar no-print" v-if="metaData && metaData.totalPages > 1">
      <button @click="changePage(currentPage - 1)" :disabled="currentPage === 1" class="pag-btn">{{ $t('common.previous') }}</button>
      <span class="page-indicator">{{ $t('common.page') }} <strong>{{ currentPage }}</strong> {{ $t('common.of') }} <strong>{{ metaData.totalPages }}</strong></span>
      <button @click="changePage(currentPage + 1)" :disabled="currentPage === metaData.totalPages" class="pag-btn">{{ $t('common.next') }}</button>
    </div>
    </template>

    <div v-if="isModalOpen" class="modal-overlay" @click.self="closeModal">
      <div class="modal-content">
        
        <CreditNoteForm
          v-if="isCrediting"
          :document-id="shown.id"
          :invoice-number="loaded.invoice_number"
          :currency="loaded.currency"
          :credit="loaded.credit"
          @cancel="isCrediting = false"
          @created="onCredited"
        />

        <template v-else>
        <div class="modal-actions-bar no-print">
          <button @click="printInvoice" class="btn-action-print">{{ $t('invoice.print') }}</button>
          <button @click="sendViaWhatsapp" class="btn-action-whatsapp" :disabled="isGeneratingPdf">💬 {{ isGeneratingPdf ? $t('invoice.generating') : 'WhatsApp' }}</button>
          <button @click="sendViaEmail" class="btn-action-email" :disabled="isGeneratingPdf">✉️ {{ isGeneratingPdf ? $t('invoice.generating') : 'Email' }}</button>
          
          <button 
            v-if="loaded?.status === 'DRAFT' && !isSettled && userRole !== 'STAFF'" 
            @click="handleCollectPayment(shown.id)" 
            class="btn-action-collect"
          >
            {{ $t('invoice.collect') }}
          </button>
          
          <button 
            v-if="['DRAFT', 'PAID'].includes(loaded?.status) && !loaded.issued && userRole !== 'STAFF'" 
            @click="handleCancelInvoice(shown.id)" 
            class="btn-action-cancel-invoice"
          >
            {{ $t('invoice.cancel') }}
          </button>

          <!-- An issued invoice is never cancelled: a credit note corrects it -->
          <button v-if="loaded?.credit?.can_credit" @click="startCredit" class="btn-action-cancel-invoice">{{ $t('creditNote.create') }}</button>
          <button v-if="loaded?.credit_note" @click="shown = { id: loaded.credit_note.document_id, kind: 'invoice' }" class="btn-action-email">{{ $t('creditNote.openInvoice') }}</button>

          <button @click="closeModal" class="btn-action-close">{{ $t('invoice.close') }}</button>
        </div>

        <InvoiceDocument
          ref="invoiceRef"
          :document-id="shown.id"
          :kind="shown.kind"
          @open-settings="$emit('open-settings')"
          @open-credit-note="openCreditNote"
          @issued="fetchPaginatingSales"
        />
        </template>

      </div>
    </div>

  </div>
</template>

<script setup>
import { errorText } from '../utils/errors.js'
import { ref, computed, onMounted, watch } from 'vue'
import axios from 'axios'
import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'
import { useSalesStore } from '../stores/sales'

import InvoiceDocument from './InvoiceDocument.vue'
import CreditNoteForm from './CreditNoteForm.vue'
import CreditNoteRegister from './CreditNoteRegister.vue'
import SalesViewSwitch from './SalesViewSwitch.vue'
import { creditBadge } from '../utils/creditNotes.js'
import { formatMoney } from '../utils/money.js'
import { useI18n } from 'vue-i18n'

defineEmits(['open-settings'])
const { t, locale, te } = useI18n()

// ⚡ Définition des propriétés d'injection pour le filtrage par contexte d'onglet
const props = defineProps({
  defaultType: {
    type: String,
    default: '' // 'SALE' ou 'RESTOCK_REQUEST' ou vide pour tout charger
  }
})

const salesStore = useSalesStore()

// 🛡️ Récupération dynamique et réactive du rôle utilisateur depuis le stockage local
const userRole = computed(() => localStorage.getItem('userRole') || '')

const salesList = ref([])
const metaData = ref(null)
const currentPage = ref(1)
const searchQuery = ref('')
const selectedStatus = ref('')
const loading = ref(false)
let debounceTimeout = null

const isModalOpen = ref(false)
const view = ref('sales') // or 'credits', the register
const shown = ref(null) // { id, kind: 'invoice' | 'credit-note' }
const invoiceRef = ref(null)
const registerRef = ref(null)
const isCrediting = ref(false)
// What the server says about the document on screen, not the row of the table: it may be older.
const current = computed(() => invoiceRef.value?.invoice || null)
const loaded = ref(null) // kept while the form replaces the document
watch(current, (invoice) => { if (invoice || !isCrediting.value) loaded.value = invoice })
const isSettled = computed(() => Boolean(loaded.value?.credit) && !loaded.value.credit.lines.some((l) => l.quantity > 0))
const isGeneratingPdf = ref(false)

// 🔄 Forcer la réinitialisation de la pagination et le rechargement si l'onglet change
watch(() => props.defaultType, () => {
  currentPage.value = 1
  fetchPaginatingSales()
})

const fetchPaginatingSales = async () => {
  loading.value = true
  try {
    const token = localStorage.getItem('token')
    const urlParams = new URLSearchParams(window.location.search)
    const companyId = urlParams.get('company_id') || localStorage.getItem('companyId') || '943e411e-9c4c-484f-9dde-9db708f5159a'

    const response = await axios.get(`${import.meta.env.VITE_API_URL}/sales/documents`, {
      headers: { Authorization: `Bearer ${token}` },
      params: {
        page: currentPage.value,
        limit: 15,
        search: searchQuery.value,
        status: selectedStatus.value,
        company_id: companyId,
        type: props.defaultType || undefined // Envoi du filtre type à l'API
      }
    })

    const rawData = response.data.data || response.data
    
    // Double sécurité : Filtrage côté client si l'API ne supporte pas le paramètre type
    if (props.defaultType) {
      salesList.value = rawData.filter(d => d.type === props.defaultType)
    } else {
      salesList.value = rawData
    }

    metaData.value = response.data.meta
  } catch (error) {
    console.error("❌ [UX ERROR] Échec de la récupération des ventes paginées:", error)
  } finally {
    loading.value = false
  }
}

// 🟢 FONCTION DE TRAITEMENT DU PAIEMENT ENCAISSÉ
const handleCollectPayment = async (id) => {
  try {
    await salesStore.collectPayment(id)
    await invoiceRef.value?.reload()
    await fetchPaginatingSales() // Synchronisation asynchrone du tableau global
    alert(t('sales.collectDone'))
  } catch (error) {
    alert(errorText(t, error, t('sales.collectError')))
  }
}

// 🔴 FONCTION D'ANNULATION DU DOCUMENT DE VENTE
const handleCancelInvoice = async (id) => {
  if (confirm(t('sales.cancelConfirm'))) {
    try {
      await salesStore.cancelInvoice(id)
      await invoiceRef.value?.reload()
      await fetchPaginatingSales() // Synchronisation asynchrone du tableau global
      alert(t('sales.cancelDone'))
    } catch (error) {
      alert(errorText(t, error, t('sales.cancelError')))
    }
  }
}

const triggerSearch = () => {
  clearTimeout(debounceTimeout)
  debounceTimeout = setTimeout(() => {
    currentPage.value = 1
    fetchPaginatingSales()
  }, 350)
}

const resetAndFetch = () => {
  currentPage.value = 1
  fetchPaginatingSales()
}

const changePage = (newPage) => {
  if (newPage >= 1 && newPage <= metaData.value.totalPages) {
    currentPage.value = newPage
    fetchPaginatingSales()
  }
}

const formatDate = (dateString) => {
  if (!dateString) return '-'
  return new Date(dateString).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}

const openInvoice = (sale) => {
  shown.value = { id: sale.id, kind: 'invoice' }
  isModalOpen.value = true
}

const openCreditNote = (id) => {
  shown.value = { id, kind: 'credit-note' }
  isModalOpen.value = true
}

const startCredit = () => { isCrediting.value = true }

// The new credit note is shown at once, ready to be printed.
const onCredited = async ({ id }) => {
  isCrediting.value = false
  loaded.value = null
  openCreditNote(id)
  await Promise.all([fetchPaginatingSales(), registerRef.value?.reload()])
}

const closeModal = () => {
  isModalOpen.value = false
  isCrediting.value = false
  loaded.value = null
  shown.value = null
}

const printInvoice = () => {
  window.print()
}

// 📄 Génère un PDF de la facture affichée à partir du rendu HTML de la modale
const generateInvoicePdf = async () => {
  const element = invoiceRef.value.paper
  const canvas = await html2canvas(element, { scale: 2, useCORS: true, backgroundColor: '#ffffff' })
  const imgData = canvas.toDataURL('image/png')

  const pdf = new jsPDF('p', 'mm', 'a4')
  const pageWidth = pdf.internal.pageSize.getWidth()
  const pageHeight = pdf.internal.pageSize.getHeight()
  const imgWidth = pageWidth
  const imgHeight = (canvas.height * imgWidth) / canvas.width

  let heightLeft = imgHeight
  let position = 0
  pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight)
  heightLeft -= pageHeight

  while (heightLeft > 0) {
    position = heightLeft - imgHeight
    pdf.addPage()
    pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight)
    heightLeft -= pageHeight
  }

  return pdf
}

// Partage la facture au format PDF : partage natif du fichier, ou repli téléchargement puis lien.
const sharePdf = async (openLink) => {
  if (!invoiceRef.value?.paper || isGeneratingPdf.value) return
  isGeneratingPdf.value = true
  try {
    const { invoice, money } = invoiceRef.value
    const number = invoice.invoice_number || invoice.reference
    const pdf = await generateInvoicePdf()
    const fileName = `${number}.pdf`
    const text = t('invoice.shareText', { number, amount: money(invoice.totals.gross) })
    const subject = t('invoice.shareSubject', { issuer: invoice.issuer.name, number })
    const file = new File([pdf.output('blob')], fileName, { type: 'application/pdf' })

    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], text, title: subject })
    } else {
      pdf.save(fileName)
      openLink(`${text}\n\n${t('invoice.attachNote')}`, subject)
    }
  } catch (error) {
    console.error("Échec de l'envoi de la facture PDF:", error)
    if (error?.name !== 'AbortError') alert(t('invoice.pdfError'))
  } finally {
    isGeneratingPdf.value = false
  }
}

const sendViaWhatsapp = () => sharePdf((text) =>
  window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank'))
const sendViaEmail = () => sharePdf((text, subject) => {
  window.location.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`
})

onMounted(() => {
  fetchPaginatingSales()
})
</script>

<style scoped>
.depot-tag { font-weight: normal; font-size: 0.8rem; color: #64748b; font-style: italic; margin-left: 6px; }

.sales-module-container { background: #fff; padding: 24px; border-radius: 8px; border: 1px solid #e2e8f0; box-shadow: 0 1px 3px rgba(0,0,0,0.05); }
.filter-zone { border: 1px solid #cbd5e1; border-radius: 6px; padding: 16px; margin-bottom: 20px; }
.filter-zone legend { font-size: 0.8rem; font-weight: bold; text-transform: uppercase; padding: 0 8px; }
.filter-grid { display: grid; grid-template-columns: 2fr 1fr; gap: 16px; }
.search-box, .filter-box { display: flex; flex-direction: column; gap: 6px; }
.search-box label, .filter-box label { font-size: 0.75rem; font-weight: 600; color: #475569; }
.input-field { padding: 10px 14px; border: 1px solid #cbd5e1; border-radius: 4px; font-size: 0.9rem; outline: none; }
.input-field:focus { border-color: #000; }
.select-field { cursor: pointer; }
.results-meta { font-size: 0.85rem; color: #64748b; margin-bottom: 12px; }
.table-wrapper { overflow-x: auto; min-height: 200px; }
.sales-table { width: 100%; border-collapse: collapse; text-align: left; font-size: 0.9rem; }
.sales-table th { background: #f8fafc; color: #475569; font-weight: 600; padding: 12px; border-bottom: 2px solid #e2e8f0; }
.sales-table td { padding: 12px; border-bottom: 1px solid #edf2f7; color: #1e293b; }
.font-mono { font-family: monospace; }
.font-bold { font-weight: bold; }
.text-right { text-align: right; }
.text-left { text-align: left; }
.text-center { text-align: center; }
.text-muted { color: #64748b; font-style: italic; }

.badge { padding: 4px 8px; border-radius: 4px; font-size: 0.75rem; font-weight: bold; text-transform: uppercase; }
.badge.paid { background: #d1fae5; color: #065f46; }
.badge.draft { background: #fef3c7; color: #92400e; }
.badge.cancelled { background: #fee2e2; color: #991b1b; }
.badge.credited { background: #000; color: #fff; margin-left: 6px; white-space: nowrap; }


.type-badge { padding: 2px 6px; border-radius: 4px; font-size: 0.7rem; font-weight: 700; background: #e2e8f0; color: #334155; }
.type-badge.restock_request { background: #dbeafe; color: #1e40af; }

.action-btn { background: #f8fafc; border: 1px solid #cbd5e1; cursor: pointer; font-size: 0.8rem; font-weight: 600; color: #0f172a; padding: 6px 10px; border-radius: 4px; }
.action-btn:hover { background: #e2e8f0; }
.state-feedback { text-align: center; padding: 40px; color: #64748b; }
.pagination-bar { display: flex; justify-content: center; align-items: center; gap: 16px; margin-top: 24px; padding-top: 16px; border-top: 1px solid #e2e8f0; }
.pag-btn { background: #000; color: #fff; border: none; padding: 8px 16px; border-radius: 4px; font-size: 0.8rem; font-weight: 600; cursor: pointer; }
.pag-btn:disabled { background: #cbd5e1; color: #94a3b8; cursor: not-allowed; }
.page-indicator { font-size: 0.85rem; color: #334155; }

.modal-overlay { position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; background: rgba(15, 23, 42, 0.6); backdrop-filter: blur(4px); display: flex; justify-content: center; align-items: center; z-index: 9999; }
.modal-content { background: #f8fafc; width: 90%; max-width: 850px; max-height: 90vh; border-radius: 12px; box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1); display: flex; flex-direction: column; overflow: hidden; }
.modal-actions-bar { background: #000; padding: 12px 24px; display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
.modal-actions-bar button, .modal-actions-bar a { padding: 8px 16px; border-radius: 6px; font-size: 0.85rem; font-weight: 600; text-decoration: none; cursor: pointer; border: none; transition: background 0.2s ease; }
.modal-actions-bar button:disabled { opacity: 0.6; cursor: not-allowed; }

.btn-action-print { background: #3b82f6; color: white; }
.btn-action-print:hover { background: #2563eb; }
.btn-action-whatsapp { background: #22c55e; color: white; }
.btn-action-whatsapp:hover { background: #16a34a; }
.btn-action-email { background: #64748b; color: white; }
.btn-action-email:hover { background: #475569; }

.btn-action-collect { background: #10b981; color: white; }
.btn-action-collect:hover { background: #059669; }
.btn-action-cancel-invoice { background: #f97316; color: white; }
.btn-action-cancel-invoice:hover { background: #ea580c; }

.btn-action-close { background: #ef4444; color: white; margin-left: auto; }
.btn-action-close:hover { background: #dc2626; }

@media (max-width: 900px) {
  .sales-module-container {
    padding: 14px;
  }
  .filter-grid {
    grid-template-columns: 1fr;
  }
  .sales-table {
    min-width: 920px;
  }
  .modal-content {
    width: 96%;
  }
}

</style>