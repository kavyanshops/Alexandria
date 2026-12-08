export function curlPoint(u, v, width, height, progress, grab, out) {
  const slant = (grab - 0.5) * 0.19 * Math.sin(progress * Math.PI)
  const nx = Math.cos(slant)
  const ny = Math.sin(slant)
  const drift = Math.abs(ny) * height / nx
  const fold = Math.max(drift, width * (1 - progress * 1.38))
  const distance = (u - fold) * nx + (v - height * grab) * ny
  const radius = Math.max(0.01, width * 0.145 * Math.sin(progress * Math.PI))
  if (distance <= 0) {
    out[0] = u
    out[1] = v
    out[2] = 0
    return
  }
  const angle = Math.min(distance / radius, Math.PI)
  const tangent = Math.max(0, distance - angle * radius)
  const shift = radius * Math.sin(angle) + tangent * Math.cos(angle) - distance
  out[0] = u + shift * nx
  out[1] = v + shift * ny
  out[2] = radius * (1 - Math.cos(angle)) + tangent * Math.sin(angle)
}

export function curlProgressForDrag(drag, grab, width, height) {
  let low = 0
  let high = 1
  const target = width * (1 - drag)
  const point = []
  for (let i = 0; i < 12; i++) {
    const middle = (low + high) / 2
    curlPoint(width, grab * height, width, height, middle, grab, point)
    if (point[0] > target) low = middle
    else high = middle
  }
  return drag ? (low + high) / 2 : 0
}

export function resolveTurn(progress, velocity) {
  return progress >= 0.5 || (progress > 0.07 && velocity > 1.7)
}
