import * as T from 'three'

const width = 1.54
const height = 2.20
const ink = ['#5b4632', '#73271f', '#27554d']
const choreography = [
  [[-0.48, -0.24, -1.5, -0.12, 0.55, 0.25], [-2.42, 0.14, 0.15, 0.14, -0.18, 0.18],
    [-3.08, -0.18, 1.42, -0.23, -1.1, -0.21], [-2.23, 0.35, -0.12, 0.10, 0.32, 0.17],
    [-2.23, -0.10, 0.02, -0.03, 0.19, 0.06]],
  [[0.14, 0.04, 0.90, -0.12, -0.52, -0.17], [0.09, 0.24, 1.65, 0.12, 0.26, -0.09],
    [0.53, -0.19, 1.42, -0.15, 0.33, 0.05], [0.04, 0.16, 0.34, 0.08, -0.45, -0.13],
    [0, 0.01, 0.60, 0.03, -0.17, 0]],
  [[0.46, 0.16, -1.8, 0.18, -0.55, -0.25], [2.32, 0.20, 0.04, -0.12, 0.25, -0.20],
    [2.96, 0.37, 1.0, 0.26, 1.12, 0.32], [2.32, -0.04, -0.22, -0.12, -0.30, -0.12],
    [2.23, -0.10, 0.01, 0.04, -0.18, -0.06]],
]

export function createBookFlight(canvas, books, { onReady, onUnavailable }) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65))
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.25
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(32, 1, 0.1, 32)
  const resources = []
  const box = keep(new T.BoxGeometry())
  const loader = new T.TextureLoader()
  const textureTasks = []
  let progress = 0
  let aspect = 1
  let disposed = false

  function keep(resource) {
    resources.push(resource)
    return resource
  }

  function texture(w, h, paint) {
    const image = document.createElement('canvas')
    image.width = w
    image.height = h
    paint(image.getContext('2d'))
    const map = keep(new T.CanvasTexture(image))
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8)
    return map
  }

  function material(options) {
    return keep(new T.MeshStandardMaterial(options))
  }

  function part(parent, x, y, z, w, h, d, surface) {
    const mesh = new T.Mesh(box, surface)
    mesh.position.set(x, y, z)
    mesh.scale.set(w, h, d)
    parent.add(mesh)
    return mesh
  }

  const edge = texture(256, 256, (ctx) => {
    ctx.fillStyle = '#e6d5ae'
    ctx.fillRect(0, 0, 256, 256)
    for (let i = 1; i < 256; i += 4) {
      ctx.fillStyle = i % 9 ? '#ad967860' : '#92795f9b'
      ctx.fillRect(i, 0, i % 7 ? 1 : 2, 256)
    }
  })
  const horizontalEdge = keep(edge.clone())
  horizontalEdge.center.set(0.5, 0.5)
  horizontalEdge.rotation = Math.PI / 2
  horizontalEdge.needsUpdate = true
  const paperEdge = material({ map: edge, roughness: 0.91 })
  const headEdge = material({ map: horizontalEdge, roughness: 0.91 })
  const endpaper = material({ color: '#a79674', roughness: 0.89 })
  const softer = new T.HemisphereLight('#fff1d8', '#6f594e', 2.05)
  const key = new T.DirectionalLight('#ffe5c0', 2.3)
  key.position.set(-4, 6, 7)
  const rim = new T.DirectionalLight('#acc1e6', 1.65)
  rim.position.set(3, 2, -4)
  scene.add(softer, key, rim)

  const volumes = books.map((book, index) => {
    const volume = new T.Group()
    const cover = new T.Group()
    const depth = [0.25, 0.31, 0.21][index]
    const trim = material({ color: ink[index], roughness: 0.75 })
    const jacket = material({ color: '#e5dbc4', roughness: 0.7 })
    textureTasks.push(loader.loadAsync(`${import.meta.env.BASE_URL}${book.artwork.image}`).then((map) => {
      if (disposed) { map.dispose(); return }
      keep(map)
      map.colorSpace = T.SRGBColorSpace
      map.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8)
      jacket.color.set('#ffffff')
      jacket.map = map
      jacket.needsUpdate = true
    }).catch(() => {}))

    const leaf = material({
      roughness: 0.85,
      map: texture(512, 704, (ctx) => {
        ctx.fillStyle = '#deccb0'
        ctx.fillRect(0, 0, 512, 704)
        ctx.strokeStyle = '#92765a'
        ctx.strokeRect(31, 30, 450, 644)
        ctx.textAlign = 'center'
        ctx.fillStyle = '#3b3026'
        ctx.font = '25px Georgia'
        const words = book.title.split(' ')
        const half = Math.ceil(words.length / 2)
        ctx.fillText(words.slice(0, half).join(' '), 256, 304, 420)
        ctx.fillText(words.slice(half).join(' '), 256, 341, 420)
        ctx.font = '17px Georgia'
        ctx.fillText(book.author, 256, 415, 425)
      }),
    })
    const spine = material({
      roughness: 0.76,
      map: texture(256, 1024, (ctx) => {
        ctx.fillStyle = ink[index]
        ctx.fillRect(0, 0, 256, 1024)
        ctx.strokeStyle = '#bb9960'
        ctx.lineWidth = 3
        ctx.strokeRect(14, 19, 228, 986)
        ctx.translate(128, 512)
        ctx.rotate(-Math.PI / 2)
        ctx.fillStyle = '#e4c592'
        ctx.font = '35px Georgia'
        ctx.textAlign = 'center'
        ctx.fillText(book.title, 0, 10, 870)
      }),
    })
    part(volume, 0.012, 0, 0, width - 0.10, height - 0.10, depth, [paperEdge, paperEdge, headEdge, headEdge, leaf, endpaper])
    part(volume, -width / 2 + 0.026, 0, 0, 0.067, height, depth + 0.075, [trim, spine, trim, trim, trim, trim])
    part(volume, 0, 0, -depth / 2 - 0.028, width, height, 0.054, trim)
    cover.position.set(-width / 2 + 0.027, 0, depth / 2 + 0.025)
    part(cover, width / 2 - 0.023, 0, 0, width - 0.046, height, 0.054, [trim, trim, trim, trim, jacket, endpaper])
    volume.add(cover)
    scene.add(volume)
    const path = new T.CatmullRomCurve3(choreography[index].map(([x, y, z]) => new T.Vector3(x, y, z)))
    return { volume, cover, path }
  })

  function draw(value) {
    if (disposed) return
    progress = value
    const stage = Math.min(3, Math.floor(value * 4))
    const blend = T.MathUtils.smoothstep(value * 4 - stage, 0, 1)
    const spread = T.MathUtils.clamp(0.53 + (aspect - 0.63) * 0.58, 0.53, 1)
    const stagger = (1 - spread) * T.MathUtils.smoothstep(value, 0.05, 0.23)
    for (let i = 0; i < volumes.length; i++) {
      const { volume, cover, path } = volumes[i]
      const a = choreography[i][stage]
      const b = choreography[i][stage + 1]
      path.getPoint(value, volume.position)
      volume.position.x *= spread
      volume.position.y += (i - 1) * stagger
      volume.rotation.set(T.MathUtils.lerp(a[3], b[3], blend), T.MathUtils.lerp(a[4], b[4], blend),
        T.MathUtils.lerp(a[5], b[5], blend))
      cover.rotation.y = i === 1 ? -1.55 * T.MathUtils.smoothstep(value, 0.25, 0.54) * (1 - T.MathUtils.smoothstep(value, 0.57, 0.83)) : 0
    }
    camera.position.set(Math.sin(value * Math.PI * 1.4) * 0.46, 0.34 - value * 0.46,
      Math.max(7.65, 8.75 / aspect) - Math.sin(value * Math.PI) * 0.74)
    camera.lookAt(0, 0.05, 0)
    renderer.render(scene, camera)
  }

  const resize = new ResizeObserver(() => {
    const { clientWidth, clientHeight } = canvas
    if (!clientWidth || !clientHeight) return
    aspect = clientWidth / clientHeight
    camera.aspect = aspect
    camera.updateProjectionMatrix()
    renderer.setSize(clientWidth, clientHeight, false)
    draw(progress)
  })
  resize.observe(canvas)
  function loseContext(event) { event.preventDefault(); onUnavailable() }
  canvas.addEventListener('webglcontextlost', loseContext)
  Promise.all(textureTasks).then(() => { if (!disposed) { draw(progress); onReady() } })
  return {
    draw,
    dispose() {
      disposed = true
      resize.disconnect()
      canvas.removeEventListener('webglcontextlost', loseContext)
      resources.forEach((resource) => resource.dispose())
      renderer.dispose()
    },
  }
}
