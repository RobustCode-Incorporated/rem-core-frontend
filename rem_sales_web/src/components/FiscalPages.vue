<template>
  <div v-if="total > 1" class="fiscal-pages">
    <button type="button" class="fiscal-btn" :disabled="page === 1" @click="$emit('go', page - 1)">{{ $t('common.previous') }}</button>
    <span>{{ $t('common.page') }} <strong>{{ page }}</strong> {{ $t('common.of') }} <strong>{{ total }}</strong></span>
    <button type="button" class="fiscal-btn" :disabled="page === total" @click="$emit('go', page + 1)">{{ $t('common.next') }}</button>
  </div>
</template>

<script setup>
defineProps({ page: { type: Number, required: true }, total: { type: Number, required: true } })
defineEmits(['go'])
</script>
