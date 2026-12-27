<template>
  <div class="form-container">
    <div class="form-header">
      <h2>{{ $t('product.addTitle') }}</h2>
      <p>{{ $t('product.addSubtitle') }}</p>
    </div>

    <div v-if="isSuccess" class="banner success">{{ $t('product.saveSuccess') }}</div>
    <div v-if="errorMessage" class="banner error">{{ errorMessage }}</div>

    <form @submit.prevent="handleSubmit" class="product-form">
      <div class="form-group">
        <label for="name">{{ $t('product.nameLabel') }}</label>
        <input id="name" v-model="form.name" type="text" :placeholder="$t('product.namePlaceholder')" required />
      </div>

      <div class="form-row">
        <div class="form-group">
          <label for="purchasePrice">{{ $t('product.purchasePrice') }}</label>
          <input id="purchasePrice" v-model.number="form.purchasePrice" type="number" step="0.01" placeholder="0.00" min="0" required />
        </div>
        <div class="form-group">
          <label for="sellingPrice">{{ $t('product.sellingPrice') }}<template v-if="legal?.vat_liable"> ({{ $t(legal.prices_include_vat ? 'product.priceGross' : 'product.priceNet') }})</template></label>
          <input id="sellingPrice" v-model.number="form.sellingPrice" type="number" step="0.01" placeholder="0.00" min="1" required />
        </div>
      </div>

      <div class="form-row">
        <div class="form-group">
          <label for="stock">{{ $t('product.initialQty') }}</label>
          <input id="stock" v-model.number="form.stockQuantity" type="number" :placeholder="$t('product.qtyPlaceholder')" min="0" required />
        </div>
        <div class="form-group">
          <label for="currency">{{ $t('product.currency') }}</label>
          <select id="currency" v-model="form.currency">
            <option value="USD">USD ($)</option>
            <option value="EUR">EUR (€)</option>
            <option value="CDF">CDF (FC)</option>
            <option value="XOF">XOF (FCFA)</option>
          </select>
        </div>
      </div>

      <div v-if="legal?.vat_liable" class="form-group">
        <label for="vatRate">{{ $t('product.vatRate') }}</label>
        <select id="vatRate" v-model="form.vatRate">
          <option :value="null">{{ $t('product.vatDefault') }} ({{ formatRate(legal.vat_rate, locale) }})</option>
          <option v-for="r in rateOptions(null)" :key="r" :value="r">{{ formatRate(r, locale) }}</option>
        </select>
      </div>

      <div class="form-group">
        <label for="alert">{{ $t('product.alertThreshold') }}</label>
        <input id="alert" v-model.number="form.minStockAlert" type="number" min="1" required />
      </div>

      <button type="submit" :disabled="catalogStore.loading" class="btn-submit">
        {{ catalogStore.loading ? $t('product.submitLoading') : $t('product.submit') }}
      </button>
    </form>

    <hr class="divider" />
    <div class="list-section">
      <h3>{{ $t('product.catalogTitle') }}</h3>
      <div class="table-scroll">
        <table class="product-table">
          <thead>
            <tr>
              <th>{{ $t('product.colName') }}</th>
              <th>{{ $t('product.colStock') }}</th>
              <th>{{ $t('product.colPurchase') }}</th>
              <th>{{ $t('product.colSale') }}</th>
              <th>{{ $t('product.colCurrency') }}</th>
              <th v-if="legal?.vat_liable">{{ $t('product.vatRate') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="product in catalogStore.products" :key="product.id">
              <td class="prod-name">{{ product.name }}</td>
              <td>{{ product.stock_quantity }}</td>
              <td>{{ product.purchase_price }}</td>
              <td>{{ product.selling_price }}</td>
              <td><span class="currency-tag">{{ product.currency }}</span></td>
              <td v-if="legal?.vat_liable">
                <select class="rate-select" :value="product.vat_rate == null ? '' : String(Number(product.vat_rate))" :aria-label="$t('product.vatRate')" @change="changeRate(product, $event)">
                  <option value="">{{ $t('product.vatDefault') }}</option>
                  <option v-for="r in rateOptions(product.vat_rate)" :key="r" :value="String(r)">{{ formatRate(r, locale) }}</option>
                </select>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import axios from 'axios'
import { useCatalogStore } from '../stores/catalog'
import { formatRate } from '../utils/money.js'

const catalogStore = useCatalogStore()
const { t, locale } = useI18n()

const initialFormState = {
  name: '',
  purchasePrice: null,
  sellingPrice: null,
  stockQuantity: null,
  minStockAlert: 5,
  // The company's own currency: one sale cannot mix currencies.
  currency: localStorage.getItem('companyCurrency') || 'USD',
  vatRate: null
}

const form = ref({ ...initialFormState })
const isSuccess = ref(false)
const errorMessage = ref('')

// VAT settings of the company (administrator only; without them the VAT fields stay hidden).
const legal = ref(null)
const suggestedRates = ref([])
const company = `${import.meta.env.VITE_API_URL}/company`
const headers = { Authorization: `Bearer ${localStorage.getItem('token')}` }

const rateOptions = (current) => {
  const all = [...suggestedRates.value, Number(legal.value.vat_rate)]
  if (current != null) all.push(Number(current))
  return [...new Set(all)].sort((a, b) => b - a)
}

const changeRate = async (product, event) => {
  errorMessage.value = ''
  try {
    await axios.patch(`${company}/products/${product.id}/vat-rate`, { vatRate: event.target.value || null }, { headers })
  } catch {
    errorMessage.value = t('product.vatError')
  }
  catalogStore.fetchProducts()
}

onMounted(async () => {
  catalogStore.fetchProducts()
  if (localStorage.getItem('userRole') !== 'ADMIN') return
  try {
    const { data } = await axios.get(`${company}/legal`, { headers })
    legal.value = data.settings
    suggestedRates.value = data.rates[data.settings.legal_country] || []
  } catch {
    legal.value = null
  }
})

const handleSubmit = async () => {
  errorMessage.value = ''
  isSuccess.value = false

  // Correction cruciale : Le store doit utiliser une URL robuste
  const success = await catalogStore.saveProduct(form.value)

  if (success) {
    isSuccess.value = true
    form.value = { ...initialFormState }
    setTimeout(() => { isSuccess.value = false }, 3000)
  } else {
    errorMessage.value = catalogStore.error || t('product.saveError')
  }
}
</script>

<style scoped>
/* Tes styles restent inchangés */
.form-container { background: white; padding: 40px; border-radius: 8px; max-width: 700px; margin: 0 auto; font-family: 'ABeeZee', sans-serif; }
.form-header { margin-bottom: 30px; }
.product-form { display: flex; flex-direction: column; gap: 20px; }
.form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
label { font-size: 0.85rem; font-weight: 600; color: #333; display: block; margin-bottom: 8px; }
input, select { width: 100%; padding: 12px; border: 1px solid #ddd; border-radius: 6px; box-sizing: border-box; }
.rate-select { width: auto; padding: 6px 8px; background: #fff; color: #111; }
.divider { border: 0; border-top: 1px solid #eee; margin: 40px 0; }
.product-table { width: 100%; border-collapse: collapse; }
.product-table th, .product-table td { padding: 12px; border-bottom: 1px solid #eee; text-align: left; font-size: 0.9rem; }
.currency-tag { font-size: 0.75rem; color: #000; font-weight: bold; background: #e0e0e0; padding: 4px 8px; border-radius: 4px; }
.btn-submit { background: #000; color: #fff; border: none; padding: 15px; border-radius: 6px; font-weight: bold; cursor: pointer; margin-top: 10px; }
.banner { padding: 12px; margin-bottom: 20px; border-radius: 6px; font-weight: 600; }
.success { background: #e8f5e9; color: #2e7d32; }
.error { background: #ffebee; color: #c62828; }
.table-scroll { overflow-x: auto; }
.product-table { min-width: 560px; }

@media (max-width: 768px) {
  .form-container {
    padding: 16px;
  }
  .form-row {
    grid-template-columns: 1fr;
    gap: 12px;
  }
}
</style>