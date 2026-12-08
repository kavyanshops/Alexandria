import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { strToU8, zipSync } from 'fflate'

const url = process.env.ALEXANDRIA_TEST_URL || 'http://127.0.0.1:4173'
const testCurl = process.env.ALEXANDRIA_TEST_FORMAT_CURL === '1'
const testMarks = process.env.ALEXANDRIA_TEST_FORMAT_MARKS === '1'
const browser = await chromium.launch({
  channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
  args: testCurl ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [],
})
function pdfFixture() {
  const stream = 'BT /F1 18 Tf 26 75 Td (Alexandria PDF test) Tj ET'
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R 6 0 R] /Count 2 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 216 144] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 216 144] /Contents 7 0 R >>',
    '<< /Length 0 >>\nstream\nendstream']
  let content='%PDF-1.7\n'
  const offsets=[0]
  for (const [number,body] of objects.entries()) {offsets.push(content.length); content+=`${number+1} 0 obj\n${body}\nendobj\n`}
  const xref=content.length
  content+=`xref\n0 ${offsets.length}\n0000000000 65535 f \n${offsets.slice(1).map(p=>String(p).padStart(10,'0')+' 00000 n ').join('\n')}\ntrailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`
  return Buffer.from(content)
}
async function upload(page,name,mimeType,buffer) {
  if(!await page.getByLabel('Import EPUB or PDF').isVisible()) await page.getByText('Import an EPUB or export your reading data',{exact:true}).click()
  await page.getByLabel('Import EPUB or PDF').setInputFiles({name,mimeType,buffer})
}
try {
  const page=await browser.newPage({viewport:{width:1366,height:820},reducedMotion:'reduce',deviceScaleFactor:2})
  page.setDefaultTimeout(12000)
  page.on('pageerror', e=>console.log('page error:',e.message))
  await page.goto(url+'/catalogue')
  await page.getByRole('button',{name:'Read Pride and Prejudice',exact:true}).click()
  await page.getByRole('button',{name:'Next section'}).click()
  await page.getByRole('button',{name:'Bookmark section'}).click()
  await page.locator('.reader-settings > summary').click()
  await page.getByLabel('New reader (preview)').check()
  await page.getByLabel('Text size').selectOption('24')
  await page.locator('.paged-spread .paged-sheet').first().waitFor()
  await page.getByRole('button',{name:'Next page'}).click()
  const mark=await page.evaluate(()=>JSON.parse(localStorage.getItem('alexandria-reader-anchors'))['1342'])
  assert.equal(mark.section,1)
  assert(mark.offset>0)
  await page.setViewportSize({width:390,height:844})
  await page.locator('.paged-spread .paged-sheet').first().waitFor()
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('alexandria-reader-anchors'))['1342']),mark)
  await page.getByText('Calibrate actual size',{exact:true}).click()
  await page.getByLabel('Card width').fill('250')
  await page.getByRole('button',{name:'Save calibration'}).click()
  await page.waitForFunction(()=>document.querySelector('.paged-spread .paged-sheet')?.clientWidth>=442)
  assert.equal(await page.getByLabel('View size').inputValue(),'actual')
  await page.getByLabel('View size').selectOption('fit')
  await page.getByRole('button',{name:'Back to library'}).click()
  await page.reload()
  await page.getByRole('button',{name:'Resume Pride and Prejudice',exact:true}).click()
  await page.locator('.paged-spread .paged-sheet').first().waitFor()
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('alexandria-reader-anchors'))['1342']),mark)
  await page.locator('.reader-settings > summary').click()
  await page.getByLabel('New reader (preview)').uncheck()
  assert.equal(await page.getByRole('button',{name:/Bookmarked/}).getAttribute('aria-pressed'),'true')
  await page.getByLabel('New reader (preview)').check()
  console.log('Bundled text: preview, legacy bookmark, anchor reflow and resume, card calibration passed')

  if (testCurl) await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto(url+'/library')
  await upload(page,'Fixture.pdf','application/pdf',pdfFixture())
  await page.getByRole('button',{name:'Read Fixture',exact:true}).click()
  try { await page.locator('.reader-pdf-text').getByText('Alexandria PDF test',{exact:true}).waitFor({timeout:5000}) }
  catch(error) { console.log(await page.locator('main').innerText()); throw error }
  if (testMarks) {
    const pdfText = page.locator('.reader-pdf-text').getByText('Alexandria PDF test', { exact: true })
    await pdfText.evaluate((item) => {
      const range = document.createRange()
      range.selectNodeContents(item)
      const selection = document.getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
    })
    await page.getByRole('button', { name: 'Highlight rose' }).click()
    await page.waitForFunction(() => CSS.highlights.has('alexandria-rose'))
  }
  const ratio=await page.locator('.reader-pdf-sheet canvas').evaluate(el=>el.width/el.clientWidth)
  assert(ratio>1.9)
  assert(Math.abs(await page.locator('.reader-pdf-sheet canvas').evaluate(el=>el.clientWidth/el.clientHeight)-1.5)<0.02)
  if (testCurl) {
    await page.locator('.reader-pdf-sheet .reader-curl-next').waitFor()
    await page.waitForTimeout(250)
  }
  await page.getByRole('button',{name:'Next page'}).click()
  if (testCurl) await page.locator('.reader-curl-canvas').waitFor()
  await page.getByText(/OCR is needed/).waitFor()
  await page.getByRole('button',{name:'Back to library'}).click()
  await page.getByRole('button',{name:'Resume Fixture',exact:true}).click()
  await page.getByText('Page 2 of 2',{exact:true}).waitFor()
  console.log('PDF: Fixed-layout PDF rendering, high-DPI canvas, selectable text, scan notice and resume passed')

  const files={
    mimetype:'application/epub+zip',
    'META-INF/container.xml':'<container><rootfiles><rootfile full-path="book.opf"/></rootfiles></container>',
    'book.opf':'<package><metadata><title>Styled EPUB</title></metadata><manifest><item id="a" href="a.xhtml" media-type="application/xhtml+xml"/><item id="b" href="b.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="a"/><itemref idref="b"/></spine></package>',
    'a.xhtml':'<html><head><link rel="stylesheet" href="print.css"/></head><body><h1>First styled chapter</h1><script>parent.__epubRan=true</script>'+Array.from({length:55},(_,i)=>`<p>Passage ${i}. The daylight lay across the road and reached down through the leaves of the oak tree.</p>`).join('')+'</body></html>',
    'b.xhtml':'<html><body><h1>Second styled chapter</h1><p>Later.</p></body></html>',
    'print.css':'p {color: rgb(22, 34, 108); font-size: 17px;}',
  }
  await page.goto(url+'/library')
  await upload(page,'Styled.epub','application/epub+zip',Buffer.from(zipSync(Object.fromEntries(Object.entries(files).map(([name,content])=>[name,strToU8(content)])))))
  await page.getByRole('button',{name:'Read Styled EPUB',exact:true}).click()
  const frame=page.frameLocator('.publisher-page-stage iframe')
  try { await frame.getByText('First styled chapter',{exact:true}).waitFor({timeout:4500}) }
  catch(error) { console.log(await page.locator('main').innerText()); throw error }
  await page.getByRole('navigation',{name:'Publisher page navigation'}).waitFor()
  assert.equal(await frame.locator('p').first().evaluate(el=>getComputedStyle(el).color),'rgb(22, 34, 108)')
  assert.equal(await page.evaluate(()=>window.__epubRan),undefined)
  if (testCurl) await page.locator('.publisher-epub .reader-curl-next').waitFor()
  await page.getByRole('navigation',{name:'Publisher page navigation'}).getByRole('button',{name:'Next page'}).click()
  if (testCurl) {
    try { await page.locator('.reader-curl-canvas').waitFor({ timeout: 2200 }) }
    catch(error) {
      console.log(await page.locator('.publisher-epub').innerText())
      console.log(await page.locator('.publisher-page-stage iframe').boundingBox())
      throw error
    }
  }
  await page.getByRole('status').filter({hasText:/Chapter 1 · Page 2/}).waitFor()
  if (testMarks) {
    await frame.locator('p').nth(17).evaluate((item) => {
      const doc = item.ownerDocument
      const range = doc.createRange()
      range.selectNodeContents(item)
      const selection = doc.getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
    })
    await page.getByRole('button', { name: 'Highlight gold' }).click()
    const anchors = await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('alexandria-reader-annotations'))).flat()
      .flatMap((record) => record.ranges ?? []))
    assert(anchors.some((anchor) => anchor.format === 'pdf' && anchor.index === 0 && anchor.quote === 'Alexandria PDF test'))
    assert(anchors.some((anchor) => anchor.format === 'epub' && anchor.startCfi?.startsWith('epubcfi(') && anchor.endCfi?.startsWith('epubcfi(')))
  }
  const scrollX=await frame.locator('html').evaluate(el=>el.ownerDocument.defaultView.scrollX)
  assert(scrollX>0,'EPUB should advance to the next physical page')
  await page.reload()
  await page.getByRole('button',{name:'Resume Styled EPUB',exact:true}).click()
  await page.getByRole('status').filter({hasText:/Chapter 1 · Page 2/}).waitFor()
  console.log('EPUB: publisher stylesheet, script isolation, next page and reload passed')
  if (testCurl) {
    const riffle = page.getByLabel('Riffle through this chapter')
    const last = await riffle.getAttribute('max')
    await riffle.fill(last)
    await page.getByRole('status').getByText(`Chapter 1 · Page ${last} of ${last}`, {exact:true}).waitFor()
    const preload = page.locator('.publisher-preload').last()
    await preload.waitFor({state:'attached'})
    await page.waitForTimeout(350)
    await page.getByRole('navigation',{name:'Publisher page navigation'}).getByRole('button',{name:'Next page'}).click()
    await page.locator('.reader-curl-canvas').waitFor()
    await page.getByRole('status').filter({hasText:/Chapter 2 · Page 1/}).waitFor()
    console.log('PDF and EPUB curl transitions, including EPUB chapter boundary, passed')
  }
} finally {await browser.close()}
