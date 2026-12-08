import * as T from 'three'
import { curlPoint } from './pageCurlMath'

export function createPageCurl(onLoss) {
  const canvas = document.createElement('canvas')
  canvas.className = 'reader-curl-canvas'
  canvas.setAttribute('aria-hidden', 'true')
  function lost(event) { event.preventDefault(); onLoss() }
  canvas.addEventListener('webglcontextlost', lost)
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' })
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5))
  renderer.outputColorSpace = T.SRGBColorSpace
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(0, 1, 1, 0, 0.1, 2000)
  camera.position.z = 1000
  const ambient = new T.AmbientLight('#ffffff', 1.65)
  const key = new T.DirectionalLight('#fff9ea', 1.08)
  key.position.set(-1, 1, 2)
  scene.add(ambient, key)
  const geometry = new T.PlaneGeometry(1, 1, 42, 16)
  const backingGeometry = new T.PlaneGeometry(1, 1)
  const position = geometry.attributes.position
  const uvs = geometry.attributes.uv
  const point = [0, 0, 0]
  const surface = new T.MeshLambertMaterial({ side: T.FrontSide })
  const reverse = new T.MeshLambertMaterial({ side: T.BackSide })
  const backing = new T.MeshBasicMaterial()
  const shadow = new T.MeshBasicMaterial({ transparent: true, depthWrite: false })
  const top = new T.Mesh(geometry, surface)
  const bottom = new T.Mesh(geometry, reverse)
  const under = new T.Mesh(backingGeometry, backing)
  const shade = new T.Mesh(backingGeometry, shadow)
  for (const mesh of [top, bottom, under, shade]) mesh.frustumCulled = false
  scene.add(under, shade, top, bottom)
  const grain = document.createElement('canvas')
  grain.width = 128
  grain.height = 32
  const ctx = grain.getContext('2d')
  const grad = ctx.createLinearGradient(0, 0, 128, 0)
  grad.addColorStop(0, 'transparent')
  grad.addColorStop(0.52, '#1b110bd0')
  grad.addColorStop(0.75, '#1b110b51')
  grad.addColorStop(1, 'transparent')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 128, 32)
  shadow.map = new T.CanvasTexture(grain)
  let turn
  let textures = []

  function texture(image, flip = false) {
    const value = new T.CanvasTexture(image)
    value.colorSpace = T.SRGBColorSpace
    value.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy())
    if (flip) { value.repeat.x = -1; value.offset.x = 1 }
    textures.push(value)
    return value
  }

  function end() {
    canvas.remove()
    turn = null
    textures.forEach((image) => image.dispose())
    textures = []
    surface.map = reverse.map = backing.map = null
  }

  function begin({ rect, front, back, beneath, side, grab, rigid }) {
    end()
    const width = rect.width
    const height = rect.height
    const x = width + (side < 0 ? width : 0)
    turn = { width, height, x, side, grab, rigid }
    surface.map = texture(front)
    const printedBack = document.createElement('canvas')
    printedBack.width = back.width
    printedBack.height = back.height
    const ink = printedBack.getContext('2d')
    ink.drawImage(back, 0, 0)
    ink.globalAlpha = 0.045
    ink.translate(printedBack.width, 0)
    ink.scale(-1, 1)
    ink.drawImage(front, 0, 0, printedBack.width, printedBack.height)
    reverse.map = texture(printedBack, true)
    backing.map = texture(beneath)
    for (const material of [surface, reverse, backing]) material.needsUpdate = true
    camera.right = width * 3
    camera.top = height + width * 0.5
    camera.updateProjectionMatrix()
    under.scale.set(width, height, 1)
    under.position.set(width * 1.5, camera.top / 2, -2)
    shade.position.z = -1
    renderer.setSize(camera.right, camera.top)
    canvas.style.left = `${rect.left - width}px`
    canvas.style.top = `${rect.top - width * 0.25}px`
    document.body.append(canvas)
    draw(0)
  }

  function draw(progress, drag = progress) {
    if (!turn) return
    const { width, height, x, side, grab, rigid } = turn
    for (let i = 0; i < position.count; i++) {
      const ratio = uvs.getX(i)
      const u = width * (side > 0 ? ratio : 1 - ratio)
      const v = height * uvs.getY(i)
      if (rigid) {
        point[0] = u * Math.cos(progress * Math.PI)
        point[1] = v
        point[2] = u * Math.sin(progress * Math.PI)
      } else curlPoint(u, v, width, height, progress, grab, point)
      position.setXYZ(i, x + side * point[0], width * 0.25 + point[1], point[2])
    }
    position.needsUpdate = true
    geometry.computeVertexNormals()
    shade.scale.set(width * (0.24 + 0.28 * progress), height, 1)
    shade.position.set(x + side * width * (0.82 - progress), camera.top / 2, -1)
    shadow.opacity = Math.sin(Math.PI * progress) * 0.76
    canvas.dataset.progress = drag.toFixed(3)
    renderer.render(scene, camera)
  }

  return {
    begin, draw, end,
    dispose() {
      end()
      canvas.removeEventListener('webglcontextlost', lost)
      geometry.dispose()
      backingGeometry.dispose()
      shadow.map.dispose()
      for (const material of [surface, reverse, backing, shadow]) material.dispose()
      renderer.dispose()
    },
  }
}
