export function tiltBook(event) {
  if (event.pointerType !== 'mouse' || !matchMedia('(prefers-reduced-motion: no-preference)').matches) return
  const target = event.currentTarget
  const bounds = target.getBoundingClientRect()
  const x = (event.clientX - bounds.left) / bounds.width - 0.5
  const y = (event.clientY - bounds.top) / bounds.height - 0.5
  target.style.setProperty('--book-turn', `${x * 26}deg`)
  target.style.setProperty('--book-pitch', `${y * -18}deg`)
}
