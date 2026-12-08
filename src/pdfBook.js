const pdfLimit = 100 * 1024 * 1024

export async function importPdf(file) {
  if (file.size > pdfLimit) throw new Error('Choose a PDF up to 100 MB.')
  const header = await file.slice(0, 1024).text()
  if (!/%PDF-[12]\.\d/.test(header)) throw new Error('This file is missing its PDF header.')
  const bytes = await file.arrayBuffer()
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
    (byte) => byte.toString(16).padStart(2, '0')).join('')
  return { id: `pdf-${hash}`, format: 'pdf', title: file.name.replace(/\.pdf$/i, ''), author: '', genre: 'Personal PDF', cover: 'pine', file }
}
