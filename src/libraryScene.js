import * as T from 'three'
import { bays } from './libraryFloor'

const base = import.meta.env.BASE_URL
const aisleEdge = 2.49
const shelfEdge = 2.58
const eye = 1.64
const palette = ['#3d2627', '#721e24', '#886d44', '#304d45', '#c1a77a', '#3a3c4b', '#492c18', '#5e4f31', '#ad8a58', '#343735', '#785144', '#a39a77']

export function createLibraryScene(canvas, { onNearby, onBook, onFocus, onUnavailable }) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.2
  const room = new T.Scene()
  room.background = new T.Color('#221813')
  room.fog = new T.Fog('#4d392b', 15, 32)
  const camera = new T.PerspectiveCamera(57, 1, 0.05, 44)
  camera.rotation.order = 'YXZ'
  camera.position.set(0, eye, 6.65)
  const resources = new Set()
  const retain = (resource) => { resources.add(resource); return resource }
  const cube = retain(new T.BoxGeometry())
  const loader = new T.TextureLoader()
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const keys = new Set()
  const pickable = []
  const copies = new Map()
  const ray = new T.Raycaster()
  const pointer = new T.Vector2()
  const next = new T.Vector3()
  const dummy = new T.Object3D()
  const color = new T.Color()
  let yaw = 0
  let pitch = 0
  let travel = null
  let selected = null
  let nearby = null
  let currentFocus = ''
  let frame = 0
  let previous = 0
  let disposed = false

  function surface(name, repeat, paint, normal) {
    function load(file, srgb) {
      const image = retain(loader.load(`${base}hall/${file}.webp`, () => schedule()))
      if (srgb) image.colorSpace = T.SRGBColorSpace
      image.wrapS = image.wrapT = T.RepeatWrapping
      image.repeat.set(...repeat)
      image.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8)
      return image
    }
    return retain(new T.MeshStandardMaterial({
      color: paint, map: load(name, true), roughness: 0.83,
      normalMap: normal ? load(normal, false) : null, normalScale: new T.Vector2(0.25, 0.25),
    }))
  }

  const wood = surface('oak', [0.95, 1], '#fff0d8', 'oak-normal')
  const floor = surface('floor', [3, 8], '#e3c9a8', 'floor-normal')
  const plaster = surface('plaster', [8, 10], '#caba9c')
  const dark = retain(new T.MeshStandardMaterial({ color: '#2e1e15', roughness: 0.92 }))
  const brass = retain(new T.MeshStandardMaterial({ color: '#8d6737', metalness: 0.3, roughness: 0.47 }))
  const paper = retain(new T.MeshStandardMaterial({ color: '#ba9f75', roughness: 0.95 }))
  const windowImage = document.createElement('canvas')
  windowImage.width = 128
  windowImage.height = 256
  const pane = windowImage.getContext('2d')
  const sky = pane.createLinearGradient(0, 0, 0, 245)
  sky.addColorStop(0, '#bdcbd3')
  sky.addColorStop(0.64, '#fbecd1')
  sky.addColorStop(1, '#cbb884')
  pane.fillStyle = sky
  pane.fillRect(0, 0, 128, 256)
  pane.filter = 'blur(6px)'
  for (let i = 0; i < 58; i++) {
    pane.fillStyle = i % 2 ? '#736d4777' : '#9186598c'
    pane.beginPath()
    pane.arc(i * 31 % 136, 153 + i * 41 % 116, 7 + i * 19 % 23, 0, Math.PI * 2)
    pane.fill()
  }
  const windowMap = retain(new T.CanvasTexture(windowImage))
  windowMap.colorSpace = T.SRGBColorSpace
  const glass = retain(new T.MeshBasicMaterial({ map: windowMap }))
  const lamp = retain(new T.MeshBasicMaterial({ color: '#fff0ce' }))
  const foliage = retain(new T.MeshStandardMaterial({ color: '#3a4b29', roughness: 0.95 }))
  const carpet = retain(new T.MeshStandardMaterial({ color: '#55483a', roughness: 1 }))
  const grain = document.createElement('canvas')
  grain.width = 128
  grain.height = 512
  const ink = grain.getContext('2d')
  ink.fillStyle = '#fff9e8'
  ink.fillRect(0, 0, 128, 512)
  for (let i = 0; i < 880; i++) {
    ink.fillStyle = i % 2 ? '#604b3134' : '#33271948'
    ink.fillRect((i * 73) % 128, (i * 197) % 512, 1 + i % 2, 1 + i % 5)
  }
  ink.fillStyle = '#21150755'
  ink.fillRect(0, 0, 10, 512)
  ink.fillRect(119, 0, 9, 512)
  ink.fillStyle = '#b49d72'
  for (const y of [23, 32, 82, 105, 435, 478]) ink.fillRect(10, y, 108, 3)
  ink.fillStyle = '#97835d'
  ink.fillRect(25, 451, 78, 26)
  const grainMap = retain(new T.CanvasTexture(grain))
  grainMap.colorSpace = T.SRGBColorSpace
  const jackets = retain(new T.MeshStandardMaterial({ map: grainMap, roughness: 0.88 }))
  const spines = retain(new T.InstancedMesh(cube, jackets, 4800))
  room.add(spines)
  let spineCount = 0

  function block(x, y, z, width, height, depth, material, parent = room) {
    const item = new T.Mesh(cube, material)
    item.position.set(x, y, z)
    item.scale.set(width, height, depth)
    parent.add(item)
    return item
  }

  function label(text, width, height, background, fontSize, inkColor = '#f2e2bd') {
    const image = document.createElement('canvas')
    image.width = 512
    image.height = Math.max(64, Math.round(512 * height / width))
    const context = image.getContext('2d')
    context.fillStyle = background
    context.fillRect(0, 0, image.width, image.height)
    context.strokeStyle = '#ae905699'
    context.lineWidth = 4
    context.strokeRect(8, 8, image.width - 16, image.height - 16)
    context.font = `${fontSize}px Georgia`
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.fillStyle = inkColor
    context.fillText(text, image.width / 2, image.height / 2, image.width - 37)
    const map = retain(new T.CanvasTexture(image))
    map.colorSpace = T.SRGBColorSpace
    return new T.Mesh(retain(new T.PlaneGeometry(width, height)), retain(new T.MeshBasicMaterial({ map })))
  }

  block(0, -0.075, -4.2, 7.3, 0.14, 24, floor)
  block(0, 4.23, -4.2, 7.3, 0.16, 24, plaster)
  block(0, 2.08, 7.65, 7.3, 4.25, 0.18, plaster)
  block(0, 2.08, -15.75, 7.3, 4.25, 0.18, plaster)
  block(0, 0.009, -3.35, 2.15, 0.015, 18.5, carpet)
  for (const side of [-1, 1]) {
    block(side * 3.52, 2.08, -4.2, 0.16, 4.25, 24, plaster)
    block(side * 3.39, 0.31, -4.2, 0.16, 0.62, 23.6, dark)
    block(side * 1.04, 0.019, -3.35, 0.025, 0.01, 18.35, brass)
    block(side * 3.38, 3.89, -4.2, 0.23, 0.14, 23.6, wood)
  }
  room.add(new T.HemisphereLight('#fff1da', '#a1886e', 1.72))
  for (const side of [-1, 1]) {
    const shelfLight = new T.DirectionalLight('#ffead1', side === -1 ? 0.9 : 0.72)
    shelfLight.position.set(side * 5, 4, 2)
    room.add(shelfLight)
  }
  const daylight = new T.DirectionalLight('#fff1da', 1.3)
  daylight.position.set(0, 4, -13)
  room.add(daylight)
  for (const z of [5.65, 1.85, -1.35, -4.55, -7.75, -11.2, -14.15]) {
    block(0, 4.03, z + 1.27, 7.14, 0.17, 0.11, wood)
    block(0, 3.79, z, 0.85, 0.08, 0.24, brass)
    block(0, 3.73, z, 0.71, 0.055, 0.19, lamp)
  }
  for (const x of [-2.04, 0, 2.04]) {
    block(x, 2.34, -15.63, 1.38, 2.79, 0.04, dark)
    block(x, 2.34, -15.59, 1.23, 2.64, 0.04, glass)
    block(x, 2.34, -15.55, 0.06, 2.67, 0.05, wood)
    for (const y of [1.66, 2.34, 3.02]) block(x, y, -15.55, 1.25, 0.045, 0.05, wood)
    block(x, 0.965, -15.48, 1.48, 0.075, 0.28, wood)
  }
  for (const x of [-2.35, 2.35]) {
    block(x, 0.77, -13.74, 1.18, 0.09, 1.92, wood)
    for (const dx of [-0.48, 0.48]) {
      for (const dz of [-0.79, 0.79]) block(x + dx, 0.35, -13.74 + dz, 0.08, 0.7, 0.08, dark)
    }
    block(x, 0.82, -13.75, 0.22, 0.025, 0.33, paper)
    block(x, 0.91, -14.37, 0.19, 0.22, 0.19, dark)
    const leaves = new T.Mesh(retain(new T.IcosahedronGeometry(0.24, 1)), foliage)
    leaves.position.set(x, 1.16, -14.37)
    leaves.scale.set(0.7, 1.35, 0.8)
    room.add(leaves)
  }
  const sign = label('A L E X A N D R I A', 2.7, 0.31, '#312820', 64)
  sign.position.set(0, 3.88, -15.48)
  room.add(sign)

  for (const [index, bay] of bays.entries()) {
    const { side, z, books, name } = bay
    const cabinet = new T.Group()
    cabinet.position.set(side * shelfEdge, 0, z)
    cabinet.rotation.y = -side * Math.PI / 2
    room.add(cabinet)
    block(0, 1.74, -0.64, 3.18, 3.48, 0.08, dark, cabinet)
    block(0, 0.14, -0.31, 3.15, 0.28, 0.64, wood, cabinet)
    block(0, 3.4, -0.3, 3.19, 0.25, 0.7, wood, cabinet)
    block(0, 3.56, -0.3, 3.19, 0.075, 0.75, dark, cabinet)
    for (const x of [-1.57, 0, 1.57]) block(x, 1.82, -0.29, x ? 0.125 : 0.065, 3.24, 0.66, wood, cabinet)
    const plaque = label(name, Math.min(2.18, 0.42 + name.length * 0.087), 0.19, '#392a1b', 57)
    plaque.position.set(0, 3.405, 0.057)
    cabinet.add(plaque)
    for (let row = 0; row < 6; row++) {
      const y = 0.27 + row * 0.492
      block(0, y, -0.31, 3.12, 0.062, 0.63, wood, cabinet)
      block(0, y - 0.07, -0.093, 3.10, 0.027, 0.145, dark, cabinet)
      for (const half of [-1, 1]) {
        let x = half < 0 ? -1.493 : 0.044
        const end = half < 0 ? -0.04 : 1.495
        let number = 0
        const slot = half < 0 ? 0 : 1
        while (x < end - 0.055) {
          const seed = (index * 31 + row * 173 + number++ * 73 + slot * 81) % 121
          const book = row >= 2 && row <= 3 && number >= 3 && number <= 12 && number % 3 === 0
            ? books[(row - 2) * 8 + slot * 4 + number / 3 - 1] : null
          const width = Math.min(book ? 0.12 : 0.023 + (seed % 19) / 380, end - x)
          const height = book ? 0.353 : 0.205 + (seed % 39) / 202
          const front = book ? -0.018 : -0.04 - (seed % 13) / 230
          const depth = 0.20 + (seed % 12) / 90
          const centerX = x + width / 2
          const centerY = y + 0.034 + height / 2
          x += width + (seed % 11 === 0 ? 0.032 : 0.005)
          if (book && !copies.has(book.id)) {
            const copy = new T.Group()
            copy.position.set(centerX, centerY, front - depth / 2)
            cabinet.add(copy)
            const binding = retain(new T.MeshStandardMaterial({ color: palette[seed % palette.length], roughness: 0.88 }))
            block(0, 0, 0, width, height, depth, binding, copy)
            block(0, 0, -depth / 2, width - 0.019, height - 0.023, 0.013, paper, copy)
            const spine = label(book.title, height - 0.025, width - 0.009, palette[seed % palette.length], 68)
            spine.rotation.z = -Math.PI / 2
            spine.position.z = depth / 2 + 0.002
            copy.add(spine)
            copy.userData = { book, bay: index, front: copy.position.z, height: copy.position.y }
            copies.set(book.id, copy)
            pickable.push(copy)
            continue
          }
          dummy.position.set(side * (shelfEdge - front + depth / 2), centerY, z + side * centerX)
          dummy.rotation.set(seed % 17 === 0 ? 0.075 : 0, -side * Math.PI / 2, 0)
          dummy.scale.set(width, height, depth)
          dummy.updateMatrix()
          spines.setMatrixAt(spineCount, dummy.matrix)
          spines.setColorAt(spineCount++, color.set(palette[seed % palette.length]).multiplyScalar(0.74 + (seed % 19) / 36))
        }
      }
    }
  }
  spines.count = spineCount
  spines.instanceMatrix.needsUpdate = true
  spines.instanceColor.needsUpdate = true

  function schedule() {
    if (!frame && !disposed) frame = requestAnimationFrame(draw)
  }

  function aimAt(copy) {
    copy.getWorldPosition(next)
    next.sub(camera.position)
    return [Math.atan2(-next.x, -next.z), Math.atan2(next.y, Math.hypot(next.x, next.z))]
  }

  function walkTo(index, book) {
    const bay = bays[index]
    keys.clear()
    const copy = book ? copies.get(book.id) : null
    const z = copy ? copy.getWorldPosition(next).z : bay.z
    travel = { x: bay.side * 1.07, z, yaw: -bay.side * Math.PI / 2, copy }
    schedule()
  }

  function look(dx, dy) {
    travel = null
    yaw += dx
    pitch = T.MathUtils.clamp(pitch + dy, -0.87, 0.87)
    schedule()
  }

  function advance(x, z, distance) {
    camera.position.x = T.MathUtils.clamp(camera.position.x + x * distance, -aisleEdge, aisleEdge)
    camera.position.z = T.MathUtils.clamp(camera.position.z + z * distance, -12.45, 7.18)
  }

  function hit(x = 0, y = 0) {
    pointer.set(x, y)
    ray.setFromCamera(pointer, camera)
    ray.far = 3.5
    const result = ray.intersectObjects(pickable, true)[0]
    return result?.object.parent
  }

  function choose(x, y) {
    const copy = hit(x, y)
    if (!copy) return
    onBook(copy.userData.book, copy.userData.bay)
  }

  function highlight(book) {
    selected = book ? copies.get(book.id) : null
    schedule()
  }

  function draw(now) {
    frame = 0
    const delta = previous ? Math.min((now - previous) / 1000, 0.045) : 1 / 60
    previous = now
    const walk = keys.has('w') - keys.has('s')
    const strafe = keys.has('d') - keys.has('a')
    const turn = keys.has('arrowleft') - keys.has('arrowright')
    const tilt = keys.has('arrowup') - keys.has('arrowdown')
    let moving = false
    if (travel) {
      const dx = travel.x - camera.position.x
      const dz = travel.z - camera.position.z
      const distance = Math.hypot(dx, dz)
      const step = Math.min(distance, 3.6 * delta)
      const [targetYaw, targetPitch] = distance < 0.55
        ? travel.copy ? aimAt(travel.copy) : [travel.yaw, -0.075]
        : [Math.atan2(-dx, -dz), 0]
      const angle = Math.atan2(Math.sin(targetYaw - yaw), Math.cos(targetYaw - yaw))
      if (motion.matches) {
        advance(dx, dz, 1)
        const [heading, inclination] = travel.copy ? aimAt(travel.copy) : [travel.yaw, -0.075]
        yaw = heading
        pitch = inclination
        travel = null
      } else {
        yaw += angle * Math.min(1, 5 * delta)
        pitch += (targetPitch - pitch) * Math.min(1, 5 * delta)
        if (distance > 0.015) { advance(dx / distance, dz / distance, step); moving = true }
        else if (Math.abs(angle) < 0.012 && Math.abs(targetPitch - pitch) < 0.012) travel = null
      }
    } else {
      yaw += turn * delta * 1.55
      pitch = T.MathUtils.clamp(pitch + tilt * delta * 1.1, -0.87, 0.87)
      if (walk || strafe) {
        const length = Math.hypot(walk, strafe)
        advance((-Math.sin(yaw) * walk + Math.cos(yaw) * strafe) / length,
          (-Math.cos(yaw) * walk - Math.sin(yaw) * strafe) / length, delta * 2.45)
        moving = true
      }
    }
    camera.position.y = eye + (moving && !motion.matches ? Math.sin(now * 0.013) * 0.012 : 0)
    camera.rotation.set(pitch, yaw, 0)
    let pulling = false
    for (const copy of pickable) {
      const goal = copy.userData.front + (copy === selected ? 0.24 : 0)
      const lift = copy.userData.height + (copy === selected ? 0.06 : 0)
      pulling ||= Math.abs(copy.position.z - goal) > 0.004
      const ease = motion.matches ? 1 : Math.min(1, 9 * delta)
      copy.position.z += (goal - copy.position.z) * ease
      copy.position.y += (lift - copy.position.y) * ease
    }
    renderer.render(room, camera)
    const book = hit()?.userData.book
    const closest = Math.abs(camera.position.x) < 0.65 || camera.position.z > 4.87 || camera.position.z < -11.15 ? null :
      bays.findIndex((bay) => bay.side === Math.sign(camera.position.x) && Math.abs(bay.z - camera.position.z) <= 1.61)
    if (currentFocus !== (book?.id ?? '')) { currentFocus = book?.id ?? ''; onFocus(book ?? null) }
    if (nearby !== closest) { nearby = closest; onNearby(closest >= 0 ? closest : null) }
    if (keys.size || pulling || travel) schedule()
    else previous = 0
  }

  const resize = new ResizeObserver(() => {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false)
    camera.aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight)
    camera.updateProjectionMatrix()
    schedule()
  })
  resize.observe(canvas)
  function contextLost(event) { event.preventDefault(); onUnavailable() }
  canvas.addEventListener('webglcontextlost', contextLost)
  schedule()
  return {
    look, walkTo, choose, highlight,
    move(key, active) {
      if (active) { travel = null; keys.add(key) }
      else keys.delete(key)
      schedule()
    },
    stop() { keys.clear(); schedule() },
    dispose() {
      disposed = true
      cancelAnimationFrame(frame)
      resize.disconnect()
      canvas.removeEventListener('webglcontextlost', contextLost)
      spines.dispose()
      resources.forEach((resource) => resource.dispose())
      renderer.dispose()
    },
  }
}
