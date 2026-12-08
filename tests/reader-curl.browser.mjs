import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const URL = process.env.ALEXANDRIA_TEST_URL || 'http://127.0.0.1:4173'
const engine = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const channel = process.env.PLAYWRIGHT_CHANNEL || undefined

async function open(page, simple = false) {
  await page.addInitScript(({ simple }) => {
    localStorage.setItem('alexandria-reader-preview', 'true')
    localStorage.setItem('alexandria-reader-preferences', JSON.stringify({ layout: 'single', size: '24', turnStyle: simple ? 'simple' : 'curl' }))
    localStorage.setItem('alexandria-reading-positions', JSON.stringify({ 1342: 4 }))
  }, { simple })
  await page.goto(URL + '/catalogue')
  await page.getByRole('button', { name: 'Resume Pride and Prejudice', exact: true }).click()
  await page.locator('.paged-spread .paged-sheet').first().waitFor()
  await page.locator('.paged-spread').scrollIntoViewIfNeeded()
}

async function dragStart(page) {
  const edge = page.locator('.paged-spread .reader-curl-next')
  await edge.waitFor()
  const box = await edge.boundingBox()
  const sheet = await page.locator('.paged-spread .paged-sheet').first().boundingBox()
  const x = box.x + box.width / 2
  const y = box.y + Math.min(box.height - 20, sheet.height * .49)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.locator('.reader-curl-canvas').waitFor()
  return { x, y, width: sheet.width }
}

const browser = await chromium.launch({ channel, args: engine })
try {
  const page = await browser.newPage({ viewport: { width: 1100, height: 950 } })
  page.setDefaultTimeout(10000)
  await open(page)
  const status = page.locator('.reader-position')
  const original = await status.innerText()
  const curl = page.locator('.reader-curl-canvas')
  let start = await dragStart(page)
  await page.mouse.move(start.x - start.width * 0.26, start.y, { steps: 10 })
  await page.waitForFunction(() => Number(document.querySelector('.reader-curl-canvas')?.dataset.progress) > .20)
  const partial = Number(await curl.getAttribute('data-progress'))
  assert(partial < .36)
  assert.equal(await status.innerText(), original)
  if (process.env.ALEXANDRIA_CURL_SCREENSHOT) await page.screenshot({ path: process.env.ALEXANDRIA_CURL_SCREENSHOT })
  await page.waitForTimeout(160)
  await page.mouse.up()
  await curl.waitFor({ state: 'detached' })
  assert.equal(await status.innerText(), original)

  start = await dragStart(page)
  await page.mouse.move(start.x - start.width * 0.65, start.y, { steps: 14 })
  await page.mouse.up()
  await curl.waitFor({ state: 'detached' })
  assert.notEqual(await status.innerText(), original)

  const turned = await status.innerText()
  start = await dragStart(page)
  await page.mouse.move(start.x - start.width * 0.28, start.y)
  await page.mouse.up()
  await curl.waitFor({ state: 'detached' })
  assert.notEqual(await status.innerText(), turned)

  await page.locator('.paged-spread').focus()
  await page.keyboard.press('ArrowLeft')
  await curl.waitFor()
  await page.keyboard.press('ArrowLeft')
  await page.waitForFunction((text) => document.querySelector('.reader-position').textContent === text &&
    !document.querySelector('.reader-curl-canvas'), original)

  assert(await page.locator('.paged-spread p').first().evaluate((paragraph) => {
    const range = document.createRange()
    range.selectNodeContents(paragraph)
    const selection = window.getSelection()
    selection.removeAllRanges()
    selection.addRange(range)
    const selected = selection.toString().length
    selection.removeAllRanges()
    return selected > 0
  }))
  await page.locator('.reader-settings > summary').click()
  await page.getByLabel('Page turns').selectOption('simple')
  await page.getByRole('button', { name: 'Next page' }).click()
  assert.equal(await curl.count(), 0)
  assert.notEqual(await status.innerText(), original)
  console.log('3D drag tracking, cancel, commit, flick, queued keys, text selection and simple turns passed')

  const touch = await browser.newPage({ viewport: { width: 390, height: 850 }, isMobile: true, hasTouch: true })
  await open(touch)
  const edge = touch.locator('.paged-spread .reader-curl-next')
  await edge.waitFor()
  const box = await edge.boundingBox()
  const width = (await touch.locator('.paged-spread .paged-sheet').boundingBox()).width
  const cdp = await touch.context().newCDPSession(touch)
  const touchStatus = touch.locator('.reader-position')
  const mobileOriginal = await touchStatus.innerText()
  const x = Math.round(box.x + box.width / 2)
  const y = Math.round(box.y + Math.min(box.height * .39, 260))
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  for (let i = 1; i <= 7; i++) await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchMove', touchPoints: [{ x: Math.round(x - width * i / 10), y }],
  })
  await touch.locator('.reader-curl-canvas').waitFor()
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await touch.locator('.reader-curl-canvas').waitFor({ state: 'detached' })
  assert.notEqual(await touchStatus.innerText(), mobileOriginal)
  console.log('Touch page drag and commit passed')

  const reduced = await browser.newPage({ reducedMotion: 'reduce' })
  await open(reduced)
  const before = await reduced.locator('.reader-position').innerText()
  await reduced.getByRole('button', { name: 'Next page' }).click()
  assert.equal(await reduced.locator('.reader-curl-canvas').count(), 0)
  assert.notEqual(await reduced.locator('.reader-position').innerText(), before)
  console.log('Reduced-motion navigation passed')
} finally {
  await browser.close()
}

const fallback = await chromium.launch({ channel, args: ['--disable-webgl'] })
try {
  const page = await fallback.newPage()
  await open(page)
  const before = await page.locator('.reader-position').innerText()
  await page.getByRole('button', { name: 'Next page' }).click()
  assert.equal(await page.locator('.reader-curl-canvas').count(), 0)
  assert.notEqual(await page.locator('.reader-position').innerText(), before)
  console.log('WebGL-disabled navigation passed')
} finally { await fallback.close() }
