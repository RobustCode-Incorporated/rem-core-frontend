import { onBeforeUnmount, ref, watch } from 'vue'

/** A filtered list of the API, page by page. Changing a filter goes back to page 1; a late answer is ignored. */
export function usePagedList(fetchPage, filters, describeError) {
  const rows = ref([])
  const page = ref(1)
  const totalPages = ref(1)
  const totalItems = ref(0)
  const loading = ref(false)
  const error = ref('')
  let latest = 0
  const load = async (wanted = 1) => {
    const ticket = ++latest
    loading.value = true
    error.value = ''
    try {
      const { data, meta } = await fetchPage({ page: wanted, limit: 15 })
      if (ticket !== latest) return
      rows.value = data
      totalItems.value = meta.totalItems
      totalPages.value = meta.totalPages
      page.value = wanted
    } catch (e) {
      const text = await describeError(e)
      if (ticket !== latest) return
      rows.value = []
      totalItems.value = 0
      totalPages.value = 1
      error.value = text
    } finally {
      if (ticket === latest) loading.value = false
    }
  }
  let timer = null
  watch(filters, () => {
    clearTimeout(timer)
    timer = setTimeout(() => load(1), 300)
  })
  onBeforeUnmount(() => { clearTimeout(timer); latest++ })
  load()
  return { rows, page, totalPages, totalItems, loading, error, load }
}
