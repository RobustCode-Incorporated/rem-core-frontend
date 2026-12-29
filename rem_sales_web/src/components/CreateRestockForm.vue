<template>
  <div class="restock-container">
    <div class="header-section">
      <h2>{{ $t('restockForm.title') }}</h2>
      <button @click="fetchProducts" class="refresh-btn">{{ $t('restockForm.refresh') }}</button>
    </div>

    <div v-if="loading" class="loader">{{ $t('restockForm.loading') }}</div>

    <div v-else class="table-scroll">
      <table class="stock-table">
        <thead>
          <tr>
            <th>{{ $t('restockForm.colProduct') }}</th>
            <th>{{ $t('restockForm.colPrice') }}</th>
            <th>{{ $t('restockForm.colQty') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="prod in products" :key="prod.id">
            <td>
              <div class="prod-name">{{ prod.name }}</div>
              <small class="prod-desc">{{ prod.description || $t('restockForm.noDescription') }}</small>
            </td>
            <td>{{ formatMoney(prod.purchase_price, prod.currency, locale) }}</td>
            <td>
              <input 
                type="number" 
                v-model.number="orderQtys[prod.id]" 
                placeholder="0" 
                class="qty-input"
                min="0"
              />
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="footer-actions">
      <button 
        @click="submitRestock" 
        class="btn-order" 
        :disabled="isSubmitting"
      >
        {{ isSubmitting ? $t('restockForm.processing') : $t('restockForm.submit') }}
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import axios from 'axios';
import { useI18n } from 'vue-i18n';
import { formatMoney } from '../utils/money.js';
import { requestKeys } from '../utils/requestKeys.js';
import { errorText } from '../utils/errors.js';

const { t, locale } = useI18n();
const keys = requestKeys();
const products = ref([]);
const orderQtys = ref({});
const loading = ref(false);
const isSubmitting = ref(false);

const emit = defineEmits(['submitted']);

const fetchProducts = async () => {
  loading.value = true;
  try {
    const companyId = localStorage.getItem('companyId'); 
    
    const res = await axios.get(`${import.meta.env.VITE_API_URL}/products`, {
      params: { 
        company_id: companyId 
      },
      headers: { 
        Authorization: `Bearer ${localStorage.getItem('token')}` 
      }
    });
    
    products.value = res.data;
  } catch (err) {
    console.error("Erreur lors du chargement des produits:", err.response?.data || err.message);
  } finally {
    loading.value = false;
  }
};

const submitRestock = async () => {
  const items = Object.entries(orderQtys.value)
    .filter(([_, qty]) => qty > 0)
    .map(([product_id, quantity]) => ({ product_id, quantity }));

  if (items.length === 0) return alert(t('restockForm.errorNoItems'));

  isSubmitting.value = true;
  try {
    const token = localStorage.getItem('token');
    await axios.post(`${import.meta.env.VITE_API_URL}/resellers/restock-request`, 
      { items },
      { headers: { Authorization: `Bearer ${token}`, 'X-Idempotency-Key': keys.for(items) } }
    );
    keys.done();
    
    alert(t('restockForm.successMessage'));
    orderQtys.value = {}; 
    emit('submitted');
  } catch (err) { 
    console.error(err);
    alert(errorText(t, err, t('restockForm.errorGeneric'))); 
  } finally {
    isSubmitting.value = false;
  }
};

onMounted(fetchProducts);
</script>

<style scoped>
.restock-container { padding: 20px; background: #fff; border-radius: 8px; }
.header-section { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
.stock-table { width: 100%; border-collapse: collapse; }
.stock-table th { text-align: left; padding: 12px; border-bottom: 2px solid #eee; }
.stock-table td { padding: 12px; border-bottom: 1px solid #eee; }
.prod-name { font-weight: bold; }
.prod-desc { color: #888; font-size: 0.8rem; }
.qty-input { width: 80px; padding: 8px; border: 1px solid #ddd; border-radius: 4px; }
.btn-order { margin-top: 20px; padding: 12px 25px; background: #000; color: #fff; border: none; border-radius: 6px; cursor: pointer; width: 100%; font-weight: bold; }
.refresh-btn { background: #eee; border: none; padding: 6px 12px; border-radius: 4px; cursor: pointer; }
.loader { text-align: center; padding: 20px; color: #666; }
.table-scroll { overflow-x: auto; }
.stock-table { min-width: 620px; }

@media (max-width: 768px) {
  .restock-container {
    padding: 14px;
  }
  .header-section {
    flex-direction: column;
    align-items: stretch;
    gap: 10px;
  }
}
</style>