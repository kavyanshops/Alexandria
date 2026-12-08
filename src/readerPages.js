export function readerPages(text) {
  const body = text.replace(/\r\n?/g, '\n')
    .replace(/^[\s\S]*?^\*\*\* START OF[^\n]*\n/m, '')
    .replace(/^\*\*\* END OF[\s\S]*$/m, '')
    .trim()
  const pages = []
  let page = ''
  for (const paragraph of body.split(/\n\s*\n/)) {
    if (page && page.length + paragraph.length > 3200) {
      pages.push(page)
      page = ''
    }
    page += (page ? '\n\n' : '') + paragraph
  }
  if (page) pages.push(page)
  return pages
}
