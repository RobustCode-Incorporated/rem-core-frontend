import { onBeforeUnmount, onMounted } from 'vue'

/**
 * Printing: only the document, from a copy placed next to the application, so nothing around it
 * (menu, table, window height) ends up on paper. The print styles are in InvoiceDocument.vue.
 */
export function usePrintCopy(paper) {
  let copy = null
  const beforePrint = () => {
    if (!paper.value || copy) return
    copy = paper.value.cloneNode(true)
    copy.classList.add('invoice-print-copy')
    document.body.appendChild(copy)
    document.documentElement.classList.add('printing-invoice')
  }
  const afterPrint = () => {
    if (!copy) return
    copy.remove()
    copy = null
    document.documentElement.classList.remove('printing-invoice')
  }
  onMounted(() => {
    window.addEventListener('beforeprint', beforePrint)
    window.addEventListener('afterprint', afterPrint)
  })
  onBeforeUnmount(() => {
    window.removeEventListener('beforeprint', beforePrint)
    window.removeEventListener('afterprint', afterPrint)
    afterPrint()
  })
}
