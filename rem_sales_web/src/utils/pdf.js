import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'

/** A4 PDF of a document shown on screen (the "paper" of InvoiceDocument). */
export async function elementToPdf(element) {
  // Laid out as on a computer, even from a phone: the whole table has to fit on the page.
  const windowWidth = Math.max(1024, window.innerWidth)
  const canvas = await html2canvas(element, { scale: 2, useCORS: true, backgroundColor: '#ffffff', windowWidth })
  const imgData = canvas.toDataURL('image/png')

  const pdf = new jsPDF({ compress: true }) // A4, millimetres
  const imgWidth = pdf.internal.pageSize.getWidth()
  const pageHeight = pdf.internal.pageSize.getHeight()
  const imgHeight = (canvas.height * imgWidth) / canvas.width

  let heightLeft = imgHeight
  let position = 0
  pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight)
  heightLeft -= pageHeight

  while (heightLeft > 0) {
    position = heightLeft - imgHeight
    pdf.addPage()
    pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight)
    heightLeft -= pageHeight
  }

  return pdf
}
