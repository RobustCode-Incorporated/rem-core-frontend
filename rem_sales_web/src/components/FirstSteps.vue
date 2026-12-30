<template>
  <section v-if="steps" class="first-steps">
    <h2>{{ $t('firstSteps.title') }}</h2>
    <ol>
      <li v-for="(step, i) in steps" :key="step.tab" :class="{ done: step.done, next: step === next }">
        <button type="button" :aria-current="step === next ? 'step' : undefined" @click="$emit('go', step.tab)">
          <span class="mark" aria-hidden="true">{{ step.done ? '✓' : i + 1 }}</span>
          <span><strong>{{ $t(`firstSteps.${step.tab}`) }}</strong><small>{{ $t(`firstSteps.${step.tab}Text`) }}</small></span>
        </button>
      </li>
    </ol>
  </section>
</template>

<script setup>
// Shown until the first sale: who sells, what is sold, then the till.
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import axios from 'axios'
import { useCatalogStore } from '../stores/catalog'

const props = defineProps({ tab: { type: String, required: true } })
defineEmits(['go'])

const catalog = useCatalogStore()
const state = ref(null)
const steps = computed(() => state.value && [
  { tab: 'settings', done: state.value.legal },
  { tab: 'products', done: state.value.product || catalog.products.length > 0 },
  { tab: 'till', done: false }
])
const next = computed(() => steps.value.find((s) => !s.done))

const load = async () => {
  const api = import.meta.env.VITE_API_URL
  const headers = { Authorization: `Bearer ${localStorage.getItem('token')}` }
  try {
    const [legal, products, sales] = await Promise.all([
      axios.get(`${api}/company/legal`, { headers }),
      axios.get(`${api}/products`, { headers }),
      axios.get(`${api}/sales/documents`, { headers, params: { limit: 1, status: 'PAID' } })
    ])
    state.value = sales.data.meta.totalItems ? null : { legal: !legal.data.missing.length, product: products.data.length > 0 }
  } catch {
    state.value = null // only a guide: never in the way
  }
}

onMounted(() => {
  load()
  window.addEventListener('company-legal-saved', load)
})
onBeforeUnmount(() => window.removeEventListener('company-legal-saved', load))
watch(() => props.tab, () => { if (state.value) load() })
</script>

<style scoped>
.first-steps { max-width: 1200px; margin: 0 auto 24px; background: #111; color: #fffafa; border-radius: 12px; padding: 20px; box-sizing: border-box; }
.first-steps h2 { margin: 0 0 14px; font-size: 1.05rem; font-weight: 600; color: #fffafa; }
.first-steps ol { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
.first-steps button { width: 100%; height: 100%; display: flex; gap: 12px; align-items: flex-start; text-align: left; background: transparent; color: #fffafa; border: 1px solid #444; border-radius: 10px; padding: 14px; font: inherit; cursor: pointer; }
.next button { background: #fffafa; color: #111; border-color: #fffafa; }
.done button { color: #b5b5b5; }
.mark { flex: none; width: 26px; height: 26px; line-height: 26px; border-radius: 50%; border: 1px solid currentColor; text-align: center; font-size: 0.85rem; }
.first-steps strong { display: block; font-size: 0.95rem; }
.first-steps small { display: block; margin-top: 4px; font-size: 0.8rem; line-height: 1.4; }
@media (max-width: 767px) { .first-steps ol { grid-template-columns: 1fr; } }
</style>
