<template>
  <div class="view-switch no-print" role="group">
    <button v-for="view in ['sales', 'credits']" :key="view" type="button" :aria-pressed="modelValue === view" :class="{ active: modelValue === view }" @click="$emit('update:modelValue', view)">
      {{ $t(`creditNote.view.${view}`) }}
    </button>
  </div>
</template>

<script setup>
defineProps({ modelValue: { type: String, required: true } })
defineEmits(['update:modelValue'])
</script>

<style scoped>
.view-switch { display: flex; gap: 8px; margin-bottom: 18px; }
.view-switch button { background: #fff; color: #000; border: 1px solid #000; border-radius: 20px; padding: 8px 18px; font-size: 0.8rem; cursor: pointer; }
.view-switch .active { background: #000; color: #fff; }
</style>
