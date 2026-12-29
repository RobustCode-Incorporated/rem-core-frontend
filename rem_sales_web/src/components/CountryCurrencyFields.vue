<template>
  <div>
    <div>
      <label for="country">{{ $t('register.country') }}</label>
      <select id="country" class="currency-select" :value="country" required @change="changeCountry($event.target.value)">
        <option v-for="c in countries" :key="c.code" :value="c.code">{{ c.name }}</option>
      </select>
    </div>
    <div>
      <label for="currency">{{ $t('register.currency') }}</label>
      <select id="currency" class="currency-select" :value="currency" required @change="$emit('update:currency', $event.target.value)">
        <option v-for="c in currenciesFor(country)" :key="c" :value="c">{{ $t(`currencies.${c}`) }}</option>
      </select>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { countryOptions, currenciesFor } from '../utils/countries.js'

defineProps({ country: { type: String, required: true }, currency: { type: String, required: true } })
const emit = defineEmits(['update:country', 'update:currency'])
const { locale } = useI18n()
const countries = computed(() => countryOptions(locale.value))

const changeCountry = (code) => {
  emit('update:country', code)
  emit('update:currency', currenciesFor(code)[0])
}
</script>

<style scoped>
label { font-weight: 600; margin-bottom: 5px; display: block; color: #333; font-size: 0.9rem; }
.currency-select { width: 100%; padding: 12px; margin-bottom: 20px; border: 1px solid #ddd; border-radius: 8px; box-sizing: border-box; font-family: inherit; background-color: #fff; cursor: pointer; text-overflow: ellipsis; }
</style>
