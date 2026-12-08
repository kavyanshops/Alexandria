import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'
import { usePageTurn } from './usePageTurn'
import { paintPage } from './pageCurlTexture'
import { pageAt, pageSize, pageStarts, paragraphsIn } from './readerLayout'

export default function PagedText({ text, offset, sizing, settings, language, direction, title, artwork, progress, contentRef, onKeyDown, onLayout, getTurn, commitTurn, turnRef, showCover }) {
  const frame = useRef(null)
  const probe = useRef(null)
  const prepared = useRef(new Map())
  const introduced = useRef(false)
  const [cover, setCover] = useState(null)
  const [layout, setLayout] = useState(null)
  const { trim, mode, zoom, calibration } = sizing
  const { size, leading, font, spacing, width, layout: preferredLayout } = settings

  useLayoutEffect(() => {
    let active = true
    let fontsReady = false
    let lastWidth = 0
    let lastHeight = 0
    let lastSpread
    function measure() {
      if (!active || !fontsReady || !frame.current) return
      const available = frame.current.clientWidth
      const heightLimit = Math.max(360, window.innerHeight - 155)
      const spread = preferredLayout === 'book' && width !== 'narrow' && window.innerWidth > window.innerHeight &&
        available >= 670 && Number(size) < 30
      if (!available || (available === lastWidth && heightLimit === lastHeight && spread === lastSpread)) return
      lastWidth = available
      lastHeight = heightLimit
      lastSpread = spread
      const dimensions = pageSize({ trim, mode, zoom, calibration, available, heightLimit, spread })
      const measurePage = probe.current
      const margin = Math.min(30, Math.max(9, Math.round(dimensions.width * 0.068)))
      measurePage.style.setProperty('--sheet-margin', `${margin}px`)
      measurePage.style.width = `${dimensions.width}px`
      measurePage.style.height = `${dimensions.height}px`
      const starts = measuredStarts(measurePage, text)
      const next = { ...dimensions, margin, spread, starts, text }
      setLayout(next)
      onLayout(next)
    }
    const observer = new ResizeObserver(measure)
    observer.observe(frame.current)
    window.addEventListener('resize', measure)
    Promise.resolve(document.fonts?.ready).then(() => { fontsReady = true; measure() })
    return () => {
      active = false
      window.removeEventListener('resize', measure)
      observer.disconnect()
    }
  }, [text, trim, mode, zoom, calibration, preferredLayout, width, size, leading, font, spacing, onLayout])

  const measured = layout?.text === text
  const starts = measured ? layout.starts : [0]
  const page = pageAt(starts, offset)
  const first = measured && layout.spread ? (page % 2 ? page : Math.max(0, page - 1)) : page
  const shown = measured && layout.spread && page > 0 ? starts.slice(first, first + 2) : starts.slice(first, first + 1)
  function makeLeaf(directionToTurn) {
    const target = getTurn(directionToTurn)
    if (!measured || !target || !probe.current || !contentRef.current) return null
    const sheets = contentRef.current.querySelectorAll('.paged-sheet')
    const active = directionToTurn > 0 ? sheets[sheets.length - 1] : sheets[0]
    if (!active) return null
    const rect = active.getBoundingClientRect()
    const side = directionToTurn * (direction === 'rtl' ? -1 : 1)
    let images = prepared.current.get(directionToTurn)
    if (!images) {
      const measurePage = probe.current
      const nextStarts = target.text === text ? starts : measuredStarts(measurePage, target.text)
      const targetPage = pageAt(nextStarts, target.offset)
      const left = layout.spread && targetPage > 0 ? targetPage - (targetPage % 2 ? 0 : 1) : targetPage
      function capture(index) {
        setPageContent(measurePage, target.text, nextStarts[index], nextStarts[index + 1], title, index + 1)
        measurePage.classList.add('paged-capture')
        try { return paintPage(measurePage) }
        finally { measurePage.classList.remove('paged-capture') }
      }
      const other = layout.spread && left > 0 && left + 1 < nextStarts.length ? left + 1 : left
      const back = capture(directionToTurn > 0 ? left : other)
      const beneath = other === left ? back : capture(directionToTurn > 0 ? other : left)
      images = { front: paintPage(active), back, beneath }
      prepared.current.set(directionToTurn, images)
    }
    return { ...images, rect, side, hide() {
      active.style.visibility = 'hidden'
      return () => { active.style.visibility = '' }
    } }
  }

  const curl = usePageTurn({
    enabled: settings.turnStyle !== 'simple',
    prepare: makeLeaf,
    commit: commitTurn,
    effects: { sound: settings.turnSound, haptics: settings.turnHaptics },
  })
  useImperativeHandle(turnRef, () => curl)
  useEffect(() => {
    prepared.current.clear()
    if (!curl.ready || !measured) return
    const preload = () => { makeLeaf(-1); makeLeaf(1) }
    if (typeof requestIdleCallback === 'function') {
      const task = requestIdleCallback(preload, { timeout: 480 })
      return () => cancelIdleCallback(task)
    }
    const timer = setTimeout(preload, 120)
    return () => clearTimeout(timer)
    // Page images are only valid for the current position, type settings and viewport.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [curl.ready, measured, layout, first, text, settings.paper, settings.theme])
  useEffect(() => {
    if (!artwork || !showCover || !curl.ready || !measured || introduced.current) return
    const image = new Image()
    let active = true
    image.src = `${import.meta.env.BASE_URL}${artwork.image}`
    image.decode().then(() => { if (active) setCover(image) }).catch(() => {})
    return () => { active = false }
  }, [artwork, showCover, curl.ready, measured])
  useEffect(() => {
    if (!cover || !showCover || !curl.ready || introduced.current || !contentRef.current) return
    const sheet = contentRef.current.querySelector('.paged-sheet')
    if (!sheet) return
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || introduced.current) return
      introduced.current = true
      const rect = sheet.getBoundingClientRect()
      const closed = document.createElement('canvas')
      closed.width = Math.round(rect.width * 1.5)
      closed.height = Math.round(rect.height * 1.5)
      closed.getContext('2d').drawImage(cover, 0, 0, closed.width, closed.height)
      const page = paintPage(sheet)
      curl.open({ rect, side: direction === 'rtl' ? -1 : 1, front: closed, back: page, beneath: page, rigid: true })
      observer.disconnect()
    }, { threshold: 0.55 })
    observer.observe(sheet)
    return () => observer.disconnect()
  }, [cover, showCover, curl, contentRef, direction])
  const style = { '--paged-font': `${size}px`, '--paged-leading': leading }
  return <div ref={frame} className="paged-frame" data-font={font} data-spacing={spacing} style={style}>
    <div ref={probe} className="paged-sheet paged-probe" lang={language} aria-hidden="true" />
    <article className="paged-spread" ref={contentRef} tabIndex={0} lang={language} aria-label="Book text" onKeyDown={onKeyDown}
      dir={direction || 'ltr'} data-spread={Boolean(measured && layout.spread)} data-right-only={Boolean(measured && layout.spread && first === 0)}
      style={measured ? { '--sheet-width': `${layout.width}px`, '--sheet-height': `${layout.height}px`, '--sheet-margin': `${layout.margin}px` } : undefined}>
      {measured ? shown.map((start, index) => <div key={start} className="paged-sheet" data-page-start={start} data-page-end={starts[first + index + 1] ?? text.length}
        style={{ '--leaves-read': `${Math.round(progress * 10)}px`, '--leaves-left': `${Math.round((1 - progress) * 10)}px` }}>
        {curl.ready && index === 0 && getTurn(-1) && <span aria-hidden="true" className="reader-curl-grip reader-curl-prev" {...curl.handle(-1)} />}
        {curl.ready && index === shown.length - 1 && getTurn(1) && <span aria-hidden="true" className="reader-curl-grip reader-curl-next" {...curl.handle(1)} />}
        {measured && layout.margin >= 18 && <span className="paged-running-title" aria-hidden="true">{title}</span>}
        {paragraphsIn(text, start, starts[first + index + 1]).map((part) =>
          <p key={part.offset} data-annotation-start={part.offset} data-continued={part.continued}>{part.text}</p>)}
        <span className="paged-folio" aria-hidden="true">{first + index + 1}</span>
      </div>) : <p role="status">Setting the pages…</p>}
    </article>
  </div>
}

function setPageContent(element, text, start = 0, end = text.length, title, folio) {
  const nodes = paragraphsIn(text, start, end).map((part) => {
    const paragraph = document.createElement('p')
    paragraph.textContent = part.text
    if (part.continued) paragraph.dataset.continued = 'true'
    return paragraph
  })
  element.replaceChildren(...nodes)
  if (title && element.clientWidth >= 270) {
    const heading = document.createElement('span')
    heading.className = 'paged-running-title'
    heading.textContent = title
    element.prepend(heading)
  }
  if (folio !== undefined) {
    const number = document.createElement('span')
    number.className = 'paged-folio'
    number.textContent = folio
    element.append(number)
  }
}

function measuredStarts(element, text) {
  return pageStarts(text, (start, end) => {
    setPageContent(element, text, start, end)
    return element.scrollHeight <= element.clientHeight + 1
  })
}
