<template>
  <div class="caisse-container">
    <div v-if="pending" class="pending-sale" role="alert">
      <h3>{{ $t('quickSale.pendingTitle') }}</h3>
      <p>{{ $t('quickSale.pendingText', { client: pending.payload.client.name, count: pending.payload.items.reduce((n, i) => n + i.quantity, 0) }) }}</p>
      <p v-if="pendingError" class="pending-error">{{ pendingError }}</p>
      <div class="pending-actions">
        <button type="button" class="pending-retry" :disabled="isSubmitting" @click="sendSale">{{ $t(isSubmitting ? 'quickSale.submitProcessing' : 'quickSale.pendingRetry') }}</button>
        <button type="button" class="pending-drop" :disabled="isSubmitting" @click="abandonSale">{{ $t('quickSale.pendingDrop') }}</button>
      </div>
    </div>
    <div class="left-panel">
      <div class="panel-section">
        <h3>{{ $t('quickSale.clientInfoTitle') }}</h3>
        <div class="client-form">
          <div class="form-group">
            <label>{{ $t('quickSale.fullNameLabel') }}</label>
            <input v-model="clientForm.name" type="text" :placeholder="$t('quickSale.fullNamePlaceholder')" />
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>{{ $t('quickSale.phoneLabel') }}</label>
              <input v-model="clientForm.phone" type="text" :placeholder="$t('quickSale.phonePlaceholder')" />
            </div>
            <div class="form-group">
              <label>{{ $t('quickSale.emailLabel') }}</label>
              <input v-model="clientForm.email" type="email" :placeholder="$t('quickSale.emailPlaceholder')" />
            </div>
          </div>
          <div class="form-group">
            <label>{{ $t('quickSale.addressLabel') }}</label>
            <textarea v-model="clientForm.address" :placeholder="$t('quickSale.addressPlaceholder')"></textarea>
          </div>
          <div class="form-group">
            <label>{{ $t('quickSale.taxIdLabel') }}</label>
            <input v-model="clientForm.tax_id" type="text" maxlength="40" :placeholder="$t('quickSale.taxIdPlaceholder')" />
          </div>
        </div>
      </div>

      <div class="panel-section current-stock-section">
        <h3>{{ $t('quickSale.stockSectionTitle') }}</h3>
        <div v-if="loadingStock" class="mini-loader">{{ $t('quickSale.loadingStock') }}</div>

        <div v-else-if="stockError" class="mini-error">{{ stockError }}</div>

        <div v-else-if="resellerStock.length === 0" class="mini-empty">
          {{ $t('quickSale.emptyStock') }}
        </div>

        <div v-else class="products-selection-grid">
          <div 
            v-for="item in resellerStock" 
            :key="item.id" 
            class="product-selection-card"
            :class="{ 'out-of-stock': item.quantity <= 0 }"
            @click="addItemToCart(item)"
          >
            <div class="p-info">
              <span class="p-name">{{ item.products?.name || item.product_name }}</span>
              <span class="p-qty">{{ $t('quickSale.available') }} <strong>{{ item.quantity }}</strong> {{ $t('quickSale.units') }}</span>
            </div>
            <button class="add-btn" :disabled="item.quantity <= 0">＋</button>
          </div>
        </div>
      </div>
    </div>

    <div class="right-panel">
      <div class="checkout-card">
        <h3>{{ $t('quickSale.cartTitle') }}</h3>
        
        <div v-if="cart.length === 0" class="empty-cart">
          <p>{{ $t('quickSale.emptyCart') }}</p>
        </div>

        <div v-else class="cart-items-list">
          <div v-for="(cartItem, index) in cart" :key="cartItem.product_id" class="cart-item">
            <div class="item-meta">
              <h4>{{ cartItem.name }}</h4>
              <p>{{ $t('quickSale.stockMax') }} {{ cartItem.maxAvailable }}</p>
            </div>
            <div class="item-actions">
              <input 
                type="number" 
                v-model.number="cartItem.selectedQty" 
                min="1" 
                :max="cartItem.maxAvailable"
                @change="validateCartQty(index)"
              />
              <button @click="removeSrcItem(index)" class="delete-btn">🗑️</button>
            </div>
          </div>
        </div>

        <div class="price-summary">
          <div class="summary-row">
            <span>{{ $t('quickSale.totalArticles') }}</span>
            <strong>{{ totalArticlesCount }}</strong>
          </div>
        </div>

        <button 
          @click="processCheckout" 
          class="checkout-submit-btn" 
          :disabled="cart.length === 0 || !clientForm.name || isSubmitting || Boolean(pending)"
        >
          {{ isSubmitting ? $t('quickSale.submitProcessing') : $t('quickSale.submitButton') }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import axios from 'axios';
import { useI18n } from 'vue-i18n';
import { formatMoney } from '../utils/money.js';
import { errorText } from '../utils/errors.js';
import { clearPendingSale, newKey, outcomeUnknown, pendingSale, savePendingSale } from '../utils/requestKeys.js';

const { t, locale } = useI18n();
const resellerStock = ref([]);
const loadingStock = ref(true);
const stockError = ref('');
const isSubmitting = ref(false);
const cart = ref([]);

const clientForm = ref({
  name: '',
  phone: '',
  email: '',
  address: '',
  tax_id: ''
});

const headers = { Authorization: `Bearer ${localStorage.getItem('token')}` };

const fetchResellerInventory = async () => {
  loadingStock.value = true;
  stockError.value = '';
  try {
    const res = await axios.get(`${import.meta.env.VITE_API_URL}/resellers/me/stock`, { headers });
    const payload = res.data;
    if (Array.isArray(payload)) {
      resellerStock.value = payload;
    } else if (Array.isArray(payload?.data)) {
      resellerStock.value = payload.data;
    } else if (Array.isArray(payload?.stock)) {
      resellerStock.value = payload.stock;
    } else if (Array.isArray(payload?.documents)) {
      resellerStock.value = payload.documents;
    } else {
      resellerStock.value = [];
    }
  } catch (err) {
    console.error("Erreur chargement stock caisse:", err);
    resellerStock.value = [];
    stockError.value = errorText(t, err, t('quickSale.stockLoadError'));
  } finally {
    loadingStock.value = false;
  }
};

const addItemToCart = (stockItem) => {
  if (stockItem.quantity <= 0) return;

  const existingIndex = cart.value.findIndex(c => c.product_id === stockItem.product_id);
  if (existingIndex > -1) {
    if (cart.value[existingIndex].selectedQty < stockItem.quantity) {
      cart.value[existingIndex].selectedQty++;
    }
  } else {
    cart.value.push({
      product_id: stockItem.product_id,
      name: stockItem.products?.name || stockItem.product_name,
      selectedQty: 1,
      maxAvailable: stockItem.quantity
    });
  }
};

const validateCartQty = (index) => {
  const item = cart.value[index];
  if (item.selectedQty > item.maxAvailable) {
    item.selectedQty = item.maxAvailable;
    alert(t('quickSale.qtyLimitAlert', { max: item.maxAvailable }));
  }
  if (item.selectedQty < 1 || !item.selectedQty) item.selectedQty = 1;
};

const removeSrcItem = (index) => {
  cart.value.splice(index, 1);
};

const totalArticlesCount = computed(() => {
  return cart.value.reduce((acc, item) => acc + item.selectedQty, 0);
});

// A sale is kept on the device, with its key, until the server has answered. Sent again, it is the same sale:
// the server records it once, whatever happened to the first answer.
const pending = ref(pendingSale());
const pendingError = ref('');

const processCheckout = () => {
  if (!clientForm.value.name || pending.value || isSubmitting.value) return;
  const sale = {
    key: newKey(),
    payload: {
      client: { ...clientForm.value, company_id: localStorage.getItem('companyId') },
      items: cart.value.map(item => ({ product_id: item.product_id, quantity: item.selectedQty }))
    }
  };
  savePendingSale(sale);
  return sendSale(sale);
};

const sendSale = async (event) => {
  const sale = event?.key && event.payload ? event : pending.value;
  isSubmitting.value = true;
  pendingError.value = '';
  try {
    const { data } = await axios.post(`${import.meta.env.VITE_API_URL}/sales/retail-checkout`, sale.payload, {
      headers: { ...headers, 'X-Idempotency-Key': sale.key }
    });
    clearPendingSale();
    pending.value = null;
    window.dispatchEvent(new CustomEvent('sales-updated'));
    alert(t('quickSale.successMessage') + '\n' + t('quickSale.totalCharged', { amount: formatMoney(data.totalAmount, data.currency, locale.value) }));
    cart.value = [];
    clientForm.value = { name: '', phone: '', email: '', address: '', tax_id: '' };
    await fetchResellerInventory();
  } catch (err) {
    if (outcomeUnknown(err)) {
      pending.value = sale;
      pendingError.value = errorText(t, err, t('errors.server'));
    } else {
      // A clear refusal: nothing was recorded, the cart can be corrected.
      clearPendingSale();
      pending.value = null;
      alert(t('quickSale.errorGeneric') + errorText(t, err, t('errors.server')));
    }
  } finally {
    isSubmitting.value = false;
  }
};

const abandonSale = () => {
  if (!confirm(t('quickSale.pendingDropConfirm'))) return;
  clearPendingSale();
  pending.value = null;
  fetchResellerInventory();
};

onMounted(() => {
  fetchResellerInventory();
});
</script>

<style scoped>
.pending-sale { grid-column: 1 / -1; flex-basis: 100%; background: #111; color: #fffafa; border-radius: 12px; padding: 18px; box-sizing: border-box; }
.pending-sale h3 { margin: 0 0 6px; font-size: 1rem; color: #fffafa; }
.pending-sale p { margin: 0 0 10px; font-size: 0.9rem; line-height: 1.45; }
.pending-error { color: #fbbf24; }
.pending-actions { display: flex; flex-wrap: wrap; gap: 10px; }
.pending-actions button { padding: 12px 18px; border-radius: 8px; font-weight: 700; cursor: pointer; border: 1px solid #fffafa; }
.pending-actions button:disabled { opacity: 0.6; cursor: wait; }
.pending-retry { background: #fffafa; color: #111; }
.pending-drop { background: transparent; color: #fffafa; }
.caisse-container { display: grid; grid-template-columns: 1fr 400px; gap: 30px; max-width: 1200px; margin: 0 auto; padding: 20px 0; }
.panel-section { background: #fff; border: 1px solid #eee; border-radius: 12px; padding: 25px; margin-bottom: 25px; }
.panel-section h3 { margin: 0 0 20px 0; font-size: 1.1rem; color: #111; border-bottom: 1px solid #f5f5f5; padding-bottom: 10px; }

.client-form { display: flex; flex-direction: column; gap: 15px; }
.form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 15px; }
.form-group { display: flex; flex-direction: column; gap: 5px; }
.form-group label { font-size: 0.8rem; color: #666; font-weight: 600; text-transform: uppercase; }
.form-group input, .form-group textarea { padding: 10px; border: 1px solid #ddd; border-radius: 6px; font-size: 0.95rem; }
.form-group textarea { height: 60px; resize: none; }

.products-selection-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 15px; }
.mini-loader, .mini-empty { text-align: center; color: #888; font-size: 0.9rem; padding: 30px 0; }
.mini-error { text-align: center; color: #dc2626; font-size: 0.9rem; padding: 20px; background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; }
.product-selection-card { background: #fafafa; border: 1px solid #eee; padding: 15px; border-radius: 8px; display: flex; justify-content: space-between; align-items: center; cursor: pointer; transition: all 0.2s; }
.product-selection-card:hover { border-color: #111; background: #fff; }
.out-of-stock { opacity: 0.5; cursor: not-allowed; background: #f5f5f5; }
.p-info { display: flex; flex-direction: column; gap: 4px; }
.p-name { font-weight: bold; color: #111; font-size: 0.95rem; }
.p-qty { font-size: 0.8rem; color: #666; }
.add-btn { background: #111; color: #fff; border: none; width: 30px; height: 30px; border-radius: 6px; font-weight: bold; cursor: pointer; }

/* Panier */
.checkout-card { background: #111; color: #fff; border-radius: 12px; padding: 25px; position: sticky; top: 20px; }
.checkout-card h3 { margin: 0 0 20px 0; font-size: 1.1rem; color: #fff; border-bottom: 1px solid #222; padding-bottom: 10px; }
.empty-cart { text-align: center; color: #666; font-size: 0.9rem; padding: 40px 0; }
.cart-items-list { max-height: 300px; overflow-y: auto; margin-bottom: 20px; display: flex; flex-direction: column; gap: 12px; }
.cart-item { background: #1c1c1c; padding: 12px; border-radius: 8px; display: flex; justify-content: space-between; align-items: center; }
.item-meta h4 { margin: 0 0 4px 0; font-size: 0.9rem; color: #fff; }
.item-meta p { margin: 0; font-size: 0.75rem; color: #888; }
.item-actions { display: flex; align-items: center; gap: 10px; }
.item-actions input { width: 60px; padding: 6px; background: #222; border: 1px solid #333; color: #fff; border-radius: 4px; text-align: center; }
.delete-btn { background: none; border: none; cursor: pointer; font-size: 1.1rem; }

.price-summary { border-top: 1px solid #222; padding-top: 15px; margin-bottom: 20px; }
.summary-row { display: flex; justify-content: space-between; font-size: 0.95rem; }
.checkout-submit-btn { width: 100%; padding: 15px; background: #10b981; color: white; border: none; border-radius: 8px; font-weight: bold; font-size: 1rem; cursor: pointer; transition: background 0.2s; }
.checkout-submit-btn:disabled { background: #333; color: #666; cursor: not-allowed; }

@media (max-width: 1024px) {
  .caisse-container {
    grid-template-columns: 1fr;
    gap: 18px;
  }
  .checkout-card {
    position: static;
  }
}

@media (max-width: 640px) {
  .panel-section,
  .checkout-card {
    padding: 16px;
  }
  .form-row {
    grid-template-columns: 1fr;
  }
  .products-selection-grid {
    grid-template-columns: 1fr;
  }
  .cart-item {
    align-items: flex-start;
    flex-direction: column;
    gap: 8px;
  }
  .item-actions {
    width: 100%;
    justify-content: flex-end;
  }
}
</style>