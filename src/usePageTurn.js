import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { curlProgressForDrag, resolveTurn } from './pageCurlMath'

function sound(context, speed) {
  const duration = 0.16
  const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * duration), context.sampleRate)
  const values = buffer.getChannelData(0)
  for (let i = 0; i < values.length; i++) values[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / values.length) ** 2
  const source = context.createBufferSource()
  const filter = context.createBiquadFilter()
  const gain = context.createGain()
  filter.type = 'bandpass'
  filter.frequency.value = 800 + Math.random() * 300
  gain.gain.value = Math.min(0.12, 0.03 + Math.abs(speed) * 0.017)
  source.buffer = buffer
  source.connect(filter).connect(gain).connect(context.destination)
  source.start()
}

export function usePageTurn({ enabled, prepare, commit, effects }) {
  const [motionDisabled, setMotionDisabled] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const reduced = motionDisabled
  useEffect(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = (event) => setMotionDisabled(event.matches)
    preference.addEventListener('change', onChange)
    return () => preference.removeEventListener('change', onChange)
  }, [])
  const engine = useRef(null)
  const interaction = useRef(null)
  const pending = useRef(0)
  const latest = useRef({ prepare, commit })
  const audio = useRef(null)
  const [ready, setReady] = useState(false)

  useEffect(() => { latest.current = { prepare, commit } }, [prepare, commit])

  function clear() {
    const current = interaction.current
    if (current) {
      cancelAnimationFrame(current.frame)
      current.reveal?.()
    }
    interaction.current = null
    pending.current = 0
    engine.current?.end()
  }

  useEffect(() => {
    if (!enabled || reduced) return
    let live = true
    let unavailable = false
    import('./pageCurlScene').then(({ createPageCurl }) => {
      if (!live) return
      try {
        engine.current = createPageCurl(() => {
          clear()
          engine.current?.dispose()
          engine.current = null
          setReady(false)
        })
        setReady(true)
      }
      catch { unavailable = true }
    }).catch(() => { unavailable = true })
    const cancel = () => { if (interaction.current) clear() }
    const onScroll = () => { if (interaction.current && !interaction.current.settling) clear() }
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', cancel)
    return () => {
      live = false
      clear()
      engine.current?.dispose()
      engine.current = null
      if (!unavailable) setReady(false)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', cancel)
    }
  }, [enabled, reduced])

  useEffect(() => () => { void audio.current?.close().catch(() => {}) }, [])

  function start(direction, y, opening) {
    if (!engine.current || !enabled || reduced) return null
    let leaf
    try { leaf = opening ?? latest.current.prepare(direction) } catch { return null }
    if (!leaf) return null
    const { rect } = leaf
    if (rect.width < 20 || rect.height < 20 || rect.bottom < 0 || rect.top > innerHeight) return null
    const grab = y === undefined ? 0.42 : Math.max(0, Math.min(1, 1 - (y - rect.top) / rect.height))
    try { engine.current.begin({ ...leaf, grab }) } catch { engine.current.end(); return null }
    const state = { leaf, direction, progress: 0, grab, velocity: 0, settling: false, frame: 0, opening: Boolean(opening) }
    state.reveal = leaf.hide?.()
    interaction.current = state
    if (!opening && effects?.sound && window.AudioContext) {
      try {
        audio.current ??= new AudioContext()
        if (audio.current.state === 'suspended') void audio.current.resume().catch(() => {})
      } catch { /* Sound is optional. */ }
    }
    return state
  }

  function finish(state, target, animateTap = false) {
    state.settling = true
    const startTime = performance.now()
    let previous = startTime
    let value = state.visual ?? state.progress
    let velocity = target ? Math.min(4, Math.max(0, state.velocity)) : Math.min(0, state.velocity)
    const duration = state.opening ? 770 : 550

    if (target && !state.opening) {
      if (effects?.sound && audio.current?.state === 'running') sound(audio.current, animateTap ? 1 : velocity)
      if (effects?.haptics) navigator.vibrate?.(10)
    }

    function animate(now) {
      if (interaction.current !== state) return
      if (animateTap) {
        const time = Math.min(1, (now - startTime) / duration)
        value = time * time * (3 - 2 * time)
      } else {
        const elapsed = Math.min(0.022, (now - previous) / 1000)
        velocity += ((target - value) * 130 - velocity * 22) * elapsed
        value += velocity * elapsed
      }
      previous = now
      engine.current?.draw(Math.max(0, Math.min(1, value)))
      if (now - startTime < (animateTap ? duration : 620) &&
        (animateTap || Math.abs(target - value) > 0.006 || Math.abs(velocity) > 0.04)) {
        state.frame = requestAnimationFrame(animate)
        return
      }
      interaction.current = null
      if (target && !state.opening) flushSync(() => latest.current.commit(state.direction))
      state.reveal?.()
      engine.current?.end()
      const queued = pending.current
      pending.current = 0
      if (queued) {
        requestAnimationFrame(() => {
          if (interaction.current) return
          const direction = Math.sign(queued)
          if (!turn(direction)) latest.current.commit(direction)
          else pending.current = queued - direction
        })
      }
    }
    state.frame = requestAnimationFrame(animate)
  }

  function turn(direction) {
    if (interaction.current) {
      if (interaction.current.settling) pending.current = Math.max(-2, Math.min(2, pending.current + direction))
      return true
    }
    const state = start(direction)
    if (!state) return false
    finish(state, 1, true)
    return true
  }

  function open(leaf) {
    if (!interaction.current) {
      const state = start(1, undefined, leaf)
      if (state) finish(state, 1, true)
    }
  }

  function handle(direction) {
    return {
      onPointerDown(event) {
        if (!event.isPrimary || event.button !== 0 || interaction.current ||
          event.currentTarget.ownerDocument.getSelection()?.toString()) return
        const state = start(direction, event.clientY)
        if (!state) return
        event.stopPropagation()
        event.currentTarget.setPointerCapture(event.pointerId)
        state.pointer = event.pointerId
        state.x = event.clientX
        state.time = performance.now()
      },
      onPointerMove(event) {
        const state = interaction.current
        if (!state || state.pointer !== event.pointerId || state.settling) return
        const now = performance.now()
        const progress = Math.max(0, Math.min(1, (state.x - event.clientX) * state.leaf.side / state.leaf.rect.width))
        state.velocity = (progress - state.progress) / Math.max(0.009, (now - state.time) / 1000)
        state.time = now
        state.progress = progress
        state.visual = curlProgressForDrag(progress, state.grab, state.leaf.rect.width, state.leaf.rect.height)
        if (!state.frame) state.frame = requestAnimationFrame(() => {
          state.frame = 0
          engine.current?.draw(state.visual, state.progress)
        })
      },
      onPointerUp(event) {
        const state = interaction.current
        if (!state || state.pointer !== event.pointerId || state.settling) return
        event.stopPropagation()
        cancelAnimationFrame(state.frame)
        const velocity = performance.now() - state.time < 95 ? state.velocity : 0
        state.velocity = velocity
        const tap = state.progress < 0.025
        finish(state, tap || resolveTurn(state.progress, velocity) ? 1 : 0, tap)
      },
      onPointerCancel(event) {
        const state = interaction.current
        if (state?.pointer === event.pointerId && !state.settling) clear()
      },
      onLostPointerCapture(event) {
        const state = interaction.current
        if (state?.pointer === event.pointerId && !state.settling) clear()
      },
    }
  }

  return { ready: ready && enabled && !reduced, turn, handle, open }
}
