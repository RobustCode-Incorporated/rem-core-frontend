<template>
  <div class="company-combobox" ref="root">
    <input
      :id="inputId"
      ref="input"
      :value="modelValue"
      :placeholder="placeholder"
      :required="required"
      type="text"
      autocomplete="organization"
      role="combobox"
      aria-autocomplete="list"
      :aria-expanded="open ? 'true' : 'false'"
      :aria-controls="listId"
      :aria-activedescendant="active >= 0 ? `${listId}-${active}` : undefined"
      :aria-describedby="hintId"
      @input="onInput"
      @keydown="onKeydown"
      @focus="onFocus"
      @blur="onBlur"
    />
    <span :id="hintId" class="sr-only">
      {{ country ? $t('companySuggest.hint') : '' }}
    </span>

    <div v-show="open" class="suggest-panel">
      <ul :id="listId" role="listbox" :aria-label="$t('companySuggest.listLabel')" class="suggest-list">
        <li
          v-for="(s, i) in items"
          :id="`${listId}-${i}`"
          :key="`${s.source}-${s.registryId || s.name}`"
          role="option"
          :aria-selected="i === active ? 'true' : 'false'"
          :class="['suggest-item', { active: i === active }]"
          @mousedown.prevent="select(s)"
          @mousemove="active = i"
        >
          <span class="suggest-name">{{ s.name }}</span>
          <span class="suggest-meta">
            <span v-if="s.legalForm">{{ s.legalForm }}</span>
            <span v-if="s.city">{{ s.postalCode ? `${s.postalCode} ` : '' }}{{ s.city }}</span>
            <span v-if="s.registryId" class="suggest-id">{{ registryLabel(s) }} {{ s.registryId }}</span>
          </span>
        </li>
      </ul>
      <p v-if="attribution" class="suggest-source">{{ attribution }}</p>
    </div>
    <p class="sr-only" aria-live="polite">{{ liveMessage }}</p>
  </div>
</template>

<script setup>
// Accessible combobox (WAI-ARIA 1.2 pattern): free text always allowed, suggestions from the
// official registry of the chosen country (BCE/KBO for Belgium, public DRC lists).
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { fetchCompanySuggestions, frDate } from '../utils/companySuggestions'

const props = defineProps({
  modelValue: { type: String, default: '' },
  /** Registry country code (BE, CD) or null: no suggestions. */
  country: { type: String, default: null },
  placeholder: { type: String, default: '' },
  required: { type: Boolean, default: false },
  inputId: { type: String, default: 'company-name' },
})
const emit = defineEmits(['update:modelValue', 'select'])
const { t } = useI18n()

const listId = `${props.inputId}-suggestions`
const hintId = `${props.inputId}-hint`
const items = ref([])
const active = ref(-1)
const focused = ref(false)
const liveMessage = ref('')
let timer = null
let controller = null

const open = computed(() => focused.value && items.value.length > 0)

const attribution = computed(() => {
  const s = items.value.find((x) => x.source === 'KBO')
  if (s) return t('companySuggest.sourceKbo', { date: frDate(s.sourceUpdatedAt) })
  const d = items.value.find((x) => x.source === 'DGI-SFE')
  if (d) return t('companySuggest.sourceDgi', { date: frDate(d.sourceUpdatedAt) })
  return ''
})

const registryLabel = (s) => (s.source === 'KBO' ? t('companySuggest.kboNumber') : s.country === 'CD' ? t('companySuggest.nif') : '')

function close() {
  items.value = []
  active.value = -1
}

async function search(q) {
  if (controller) controller.abort()
  if (!props.country || q.trim().length < 2) {
    close()
    return
  }
  controller = new AbortController()
  try {
    const list = await fetchCompanySuggestions(props.country, q.trim(), controller.signal)
    if (q !== props.modelValue) return // the text changed meanwhile
    items.value = list
    active.value = -1
    liveMessage.value = list.length ? t('companySuggest.count', { n: list.length }) : ''
  } catch (e) {
    if (e?.name !== 'AbortError') close() // suggestions are a convenience: fail silently
  }
}

function onInput(e) {
  const value = e.target.value
  emit('update:modelValue', value)
  emit('select', null) // typed text: no registry entry picked (any more)
  clearTimeout(timer)
  timer = setTimeout(() => search(value), 250)
}

function select(s) {
  emit('update:modelValue', s.name)
  emit('select', s.registryId && s.source !== 'REM' ? { registryId: s.registryId, registrySource: s.source } : null)
  liveMessage.value = t('companySuggest.selected', { name: s.name })
  close()
}

function onKeydown(e) {
  if (!open.value) {
    if (e.key === 'ArrowDown' && props.modelValue.trim().length >= 2) search(props.modelValue)
    return
  }
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    active.value = (active.value + 1) % items.value.length
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    active.value = active.value <= 0 ? items.value.length - 1 : active.value - 1
  } else if (e.key === 'Enter') {
    if (active.value >= 0) {
      e.preventDefault() // pick the suggestion instead of submitting the form
      select(items.value[active.value])
    } else close()
  } else if (e.key === 'Escape') {
    e.preventDefault()
    close()
  } else if (e.key === 'Tab') close()
}

function onFocus() {
  focused.value = true
}
function onBlur() {
  focused.value = false
  active.value = -1
}

// Another country: the suggestions shown no longer apply.
watch(() => props.country, () => {
  close()
  emit('select', null)
})

onBeforeUnmount(() => {
  clearTimeout(timer)
  if (controller) controller.abort()
})
</script>

<style scoped>
.company-combobox { position: relative; width: 100%; }
.company-combobox input {
  width: 100%; padding: 12px; margin-bottom: 20px; border: 1px solid #ddd; border-radius: 8px;
  box-sizing: border-box; font-family: inherit; font-size: 1rem; background: #fff;
}
.company-combobox input:focus { outline: none; border-color: #000; }
.suggest-panel {
  position: absolute; top: calc(100% - 16px); left: 0; right: 0; z-index: 30;
  background: #fff; border: 1px solid #000; border-radius: 8px; box-shadow: 0 10px 24px rgba(0, 0, 0, 0.12);
  overflow: hidden;
}
.suggest-list { list-style: none; margin: 0; padding: 4px 0; max-height: min(320px, 50svh); overflow-y: auto; }
.suggest-item { display: flex; flex-direction: column; gap: 2px; padding: 10px 12px; cursor: pointer; min-height: 44px; box-sizing: border-box; }
.suggest-item.active { background: #000; color: #FFFAFA; }
.suggest-name { font-weight: 600; font-size: 0.95rem; }
.suggest-meta { display: flex; flex-wrap: wrap; gap: 4px 10px; font-size: 0.8rem; color: #707070; }
.suggest-item.active .suggest-meta { color: #d6d6d6; }
.suggest-id { font-variant-numeric: tabular-nums; }
.suggest-source { margin: 0; padding: 6px 12px; font-size: 0.72rem; color: #8a8a8a; border-top: 1px solid #eee; background: #FFFAFA; }
.sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
</style>
