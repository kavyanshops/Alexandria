import { unzipSync } from 'fflate'
import DOMPurify from 'dompurify'
import { highlightRules } from './annotationDom'

const types = new Map([
  ['png', 'image/png'], ['jpg', 'image/jpeg'], ['jpeg', 'image/jpeg'], ['gif', 'image/gif'], ['webp', 'image/webp'],
  ['woff', 'font/woff'], ['woff2', 'font/woff2'], ['ttf', 'font/ttf'], ['otf', 'font/otf'],
])
const decoder = new TextDecoder()

function resolve(path, base = '/') {
  if (!path) return ''
  try {
    const url = new URL(path, new URL(base, 'https://epub.invalid/'))
    return url.origin === 'https://epub.invalid' ? decodeURIComponent(url.pathname.slice(1)) : ''
  } catch { return '' }
}

export async function openPublisherEpub(file) {
  let expanded = 0
  const archive = unzipSync(new Uint8Array(await file.arrayBuffer()), { filter(entry) {
    expanded += Math.max(entry.originalSize, entry.size)
    if (expanded > 48 * 1024 * 1024) throw new Error('This EPUB is too large to unpack safely.')
    return true
  } })
  const read = (path) => decoder.decode(archive[path])
  function xml(path) {
    const input = read(path)
    if (/<!ENTITY/i.test(input)) throw new Error('Unsupported EPUB markup.')
    const parsed = new DOMParser().parseFromString(input, 'application/xml')
    if (parsed.querySelector('parsererror')) throw new Error('Invalid EPUB package.')
    return parsed
  }
  const path = resolve(xml('META-INF/container.xml').querySelector('rootfile')?.getAttribute('full-path'))
  const opf = xml(path)
  const fields = (name) => Array.from(opf.getElementsByTagNameNS('*', name))
  const manifest = new Map(fields('item').map((item) => [item.getAttribute('id'), item]))
  const spineElement = fields('spine')[0]
  const spineStep = (Array.from(opf.documentElement.children).indexOf(spineElement) + 1) * 2
  const chapters = fields('itemref').map((item, spine) => {
    const target = manifest.get(item.getAttribute('idref'))
    const href = resolve(target?.getAttribute('href'), path)
    return { href, spine, cfi: `/${spineStep}/${(spine + 1) * 2}` }
  }).filter(({ href }) => archive[href])
  if (!chapters.length) throw new Error('This EPUB contains no supported pages.')

  const assets = new Map()
  function resource(url, base) {
    const assetPath = resolve(url, base)
    const mime = types.get(assetPath.split('.').at(-1).toLowerCase())
    if (!mime || !archive[assetPath]) return ''
    if (!assets.has(assetPath)) assets.set(assetPath, URL.createObjectURL(new Blob([archive[assetPath]], { type: mime })))
    return assets.get(assetPath)
  }

  function style(source, base) {
    return source.replace(/@import\b[^;]*;?/gi, '')
      .replace(/url\(\s*['"]?([^'")]+)['"]?\s*\)/gi, (_, value) => `url("${resource(value.trim(), base)}")`)
      .replace(/<\/style/gi, '')
  }

  function chapter(index) {
    const { href, cfi } = chapters[index]
    const doc = xml(href)
    const body = doc.getElementsByTagNameNS('*', 'body')[0]
    if (!body) throw new Error('Missing EPUB body.')
    function annotate(element, path) {
      element.setAttribute('data-epub-path', path)
      Array.from(element.children).forEach((child, position) => annotate(child, `${path}/${(position + 1) * 2}`))
    }
    annotate(body, `/${(Array.from(doc.documentElement.children).indexOf(body) + 1) * 2}`)
    const styles = Array.from(doc.querySelectorAll('style, link[rel="stylesheet"]')).map((element) => {
      if (element.localName === 'style') return style(element.textContent, href)
      const sheet = resolve(element.getAttribute('href'), href)
      return sheet ? style(read(sheet), sheet) : ''
    }).join('\n')
    for (const node of body.querySelectorAll('[src], [srcset], [poster], [background]')) {
      if (node.localName === 'img' && node.hasAttribute('src')) node.setAttribute('data-reader-image', node.getAttribute('src'))
      for (const attribute of ['src', 'srcset', 'poster', 'background']) node.removeAttribute(attribute)
    }
    const clean = DOMPurify.sanitize(body.innerHTML, {
      RETURN_DOM_FRAGMENT: true,
      USE_PROFILES: { html: true },
      FORBID_TAGS: ['style', 'link', 'meta', 'iframe', 'form', 'input', 'button', 'video', 'audio', 'source', 'picture'],
      FORBID_ATTR: ['srcset', 'ping', 'autofocus', 'target', 'background', 'poster'],
    })
    for (const node of clean.querySelectorAll('[data-reader-image], [href], [style]')) {
      if (node.localName === 'img' && node.hasAttribute('data-reader-image')) {
        const asset = resource(node.getAttribute('data-reader-image'), href)
        node.removeAttribute('data-reader-image')
        if (asset) node.src = asset
      }
      if (node.hasAttribute('href') && !node.getAttribute('href').startsWith('#')) node.removeAttribute('href')
      if (node.hasAttribute('style')) node.setAttribute('style', style(node.getAttribute('style'), href))
    }
    const output = document.createElement('div')
    output.append(clean)
    const direction = doc.documentElement.getAttribute('dir') === 'rtl' || opf.querySelector('spine')?.getAttribute('page-progression-direction') === 'rtl' ? 'rtl' : 'ltr'
    const language = doc.documentElement.getAttribute('lang') || fields('language')[0]?.textContent.trim() || 'en'
    const text = '<!doctype html><html><head><meta charset="utf-8">' +
      '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src blob:; font-src blob:; style-src \'unsafe-inline\'; form-action \'none\'; base-uri \'none\'">' +
      `<style>${styles}
${highlightRules}
.annotation-fallback-layer { position:absolute; inset:0; pointer-events:none; } .annotation-fallback-layer span { position:absolute; background:#f7cc4f70; } .annotation-fallback-layer [data-color="rose"] { background:#ed87a370; } .annotation-fallback-layer [data-color="mint"] { background:#73cdb170; } .annotation-fallback-layer [data-color="blue"] { background:#7bb5ec70; } .annotation-fallback-layer [data-color="underline"] { background:transparent;border-bottom:2px solid #c97728;box-sizing:border-box; }</style></head><body><div id="alexandria-publisher-body" data-epub-path="${body.getAttribute('data-epub-path')}">${output.innerHTML}</div></body></html>`
    return { text, direction, language, cfi }
  }
  return { chapters, chapter, dispose() { for (const url of assets.values()) URL.revokeObjectURL(url) } }
}
