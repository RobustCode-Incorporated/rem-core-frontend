<template>
  <div class="fiscal">
    <h2 class="fiscal-title">{{ $t('fiscal.title') }}</h2>
    <p class="fiscal-lead">{{ $t('fiscal.lead') }}</p>
    <div class="fiscal-switch" role="group" :aria-label="$t('fiscal.title')">
      <button v-for="name in ['closings', 'log', 'archive']" :key="name" type="button" :aria-pressed="view === name" :class="{ active: view === name }" @click="view = name">
        {{ $t(`fiscal.view.${name}`) }}
      </button>
    </div>
    <FiscalClosings v-if="view === 'closings'" />
    <FiscalLog v-else-if="view === 'log'" />
    <FiscalArchive v-else />
  </div>
</template>

<script setup>
import { ref } from 'vue'
import FiscalClosings from './FiscalClosings.vue'
import FiscalLog from './FiscalLog.vue'
import FiscalArchive from './FiscalArchive.vue'

const view = ref('closings')
</script>

<style>
/* Shared by the three views of this area. */
.fiscal { text-align: left; padding-bottom: 40px; }
.fiscal-title { color: #000; font-family: 'Ysabeau Office', sans-serif; font-size: 2rem; margin: 0 0 8px; }
.fiscal-lead { color: #475569; font-size: 0.9rem; line-height: 1.5; max-width: 760px; margin: 0 0 20px; }
.fiscal-switch { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 18px; }
.fiscal-switch button { background: #fff; color: #000; border: 1px solid #000; border-radius: 20px; padding: 8px 18px; font-size: 0.8rem; cursor: pointer; }
.fiscal-switch .active { background: #000; color: #fff; }
.fiscal-card { background: #fff; border: 1px solid #eaeaea; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.05); padding: 20px; margin-bottom: 20px; }
.fiscal-card h3 { font-size: 1.05rem; margin: 0 0 6px; color: #000; }
.fiscal-card p { color: #475569; font-size: 0.85rem; line-height: 1.5; margin: 0 0 12px; }
.fiscal-filters { display: flex; flex-wrap: wrap; gap: 16px; align-items: flex-end; border: 1px solid #cbd5e1; border-radius: 6px; padding: 16px; margin-bottom: 20px; }
.fiscal-filters label, .fiscal-card label { display: flex; flex-direction: column; gap: 6px; font-size: 0.75rem; font-weight: 600; color: #475569; }
.fiscal-input { padding: 10px 14px; border: 1px solid #cbd5e1; border-radius: 4px; font-size: 0.9rem; background: #fff; color: #111; }
.fiscal-input:focus { border-color: #000; outline: none; }
.fiscal-btn { background: #000; color: #fff; border: 1px solid #000; border-radius: 4px; padding: 11px 16px; font-size: 0.8rem; font-weight: 600; cursor: pointer; }
.fiscal-btn.light { background: #fff; color: #000; }
.fiscal-btn:disabled { background: #cbd5e1; border-color: #cbd5e1; color: #64748b; cursor: not-allowed; }
.fiscal .fiscal-error { color: #c62828; font-size: 0.85rem; }
.fiscal .fiscal-done { color: #1b5e20; font-size: 0.85rem; }
.fiscal-empty { text-align: center; padding: 40px; color: #64748b; }
.fiscal-scroll { overflow-x: auto; }
.fiscal-table { width: 100%; border-collapse: collapse; text-align: left; font-size: 0.85rem; }
.fiscal-table th { background: #f8fafc; color: #475569; font-weight: 600; padding: 12px; border-bottom: 2px solid #e2e8f0; }
.fiscal-table td { padding: 12px; border-bottom: 1px solid #edf2f7; color: #1e293b; vertical-align: top; }
.fiscal-table .num { text-align: right; white-space: nowrap; }
.fiscal-table .nowrap { white-space: nowrap; }
.fiscal-hash { font-family: ui-monospace, Menlo, monospace; font-size: 0.72rem; overflow-wrap: anywhere; }
.fiscal-pages { display: flex; justify-content: center; align-items: center; gap: 16px; margin-top: 24px; font-size: 0.85rem; color: #334155; }
</style>
