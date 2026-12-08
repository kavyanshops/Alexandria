import { useEffect, useRef } from 'react'

function stroke(ctx, points, width, height) {
  if (!points.length) return
  const first = points[0]
  ctx.fillStyle = ctx.strokeStyle = '#354b92'
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.arc(first.x * width, first.y * height, 0.7 + first.pressure * 1.35, 0, Math.PI * 2)
  ctx.fill()
  for (let i = 1; i < points.length; i++) {
    const before = points[i - 1]
    const point = points[i]
    ctx.lineWidth = 1 + point.pressure * 3
    ctx.beginPath()
    ctx.moveTo(before.x * width, before.y * height)
    ctx.lineTo(point.x * width, point.y * height)
    ctx.stroke()
  }
}

export default function AnnotationInk({ mode, drawings, onSave, onErase }) {
  const canvas = useRef(null)
  const draft = useRef(null)
  const pointer = useRef(null)
  function draw() {
    const element = canvas.current
    if (!element) return
    const ctx = element.getContext('2d')
    const { clientWidth: width, clientHeight: height } = element
    if (!width || !height) return
    const ratio = Math.min(window.devicePixelRatio || 1, 2)
    const rasterWidth = Math.round(width * ratio)
    const rasterHeight = Math.round(height * ratio)
    if (element.width !== rasterWidth) element.width = rasterWidth
    if (element.height !== rasterHeight) element.height = rasterHeight
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.clearRect(0, 0, width, height)
    for (const drawing of drawings) stroke(ctx, drawing.points, width, height)
    if (draft.current?.length) stroke(ctx, draft.current, width, height)
  }
  useEffect(() => {
    const observer = new ResizeObserver(draw)
    observer.observe(canvas.current)
    draw()
    return () => observer.disconnect()
    // The drawing list is the only data read during a repaint.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawings])

  function point(event) {
    const box = event.currentTarget.getBoundingClientRect()
    return {
      x: Math.max(0, Math.min(1, (event.clientX - box.left) / box.width)),
      y: Math.max(0, Math.min(1, (event.clientY - box.top) / box.height)),
      pressure: event.pointerType === 'pen' ? event.pressure || 0.4 : 0.5,
    }
  }

  return <canvas ref={canvas} className="annotation-ink" data-active={Boolean(mode)} data-mode={mode || undefined}
    aria-label={mode === 'erase' ? 'Erase handwritten strokes' : 'Handwritten notes layer'}
    aria-hidden={!mode}
    onPointerDown={(event) => {
      if (!mode || !event.isPrimary || event.button !== 0) return
      event.stopPropagation()
      const next = point(event)
      if (mode === 'erase') {
        const hit = drawings.findLast((item) => item.points.some((sample) => Math.hypot(sample.x - next.x, sample.y - next.y) < 0.028))
        if (hit) onErase(hit)
        return
      }
      event.currentTarget.setPointerCapture(event.pointerId)
      pointer.current = event.pointerId
      draft.current = [next]
      draw()
    }}
    onPointerMove={(event) => {
      if (pointer.current !== event.pointerId || !draft.current) return
      const next = point(event)
      const last = draft.current.at(-1)
      if (draft.current.length >= 1200 || Math.hypot(next.x - last.x, next.y - last.y) < 0.0025) return
      draft.current.push(next)
      draw()
    }}
    onPointerUp={(event) => {
      if (pointer.current !== event.pointerId) return
      event.stopPropagation()
      if (draft.current?.length) onSave(draft.current)
      draft.current = null
      pointer.current = null
      draw()
    }}
    onLostPointerCapture={() => { draft.current = null; pointer.current = null; draw() }} />
}
