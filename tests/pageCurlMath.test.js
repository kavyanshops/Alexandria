import assert from 'node:assert/strict'
import { test } from 'node:test'
import { curlPoint, curlProgressForDrag, resolveTurn } from '../src/pageCurlMath.js'

test('the spine stays attached at every grab and turn position', () => {
  const point = []
  for (const grab of [0, 0.2, 0.5, 0.9, 1]) {
    for (const progress of [0, 0.2, 0.5, 0.88, 1]) {
      for (const y of [0, 130, 400]) {
        curlPoint(0, y, 280, 400, progress, grab, point)
        assert(Math.abs(point[0]) < 1e-8)
        assert.equal(point[1], y)
        assert(Math.abs(point[2]) < 1e-8)
      }
    }
  }
})

test('curl preserves the arc length across the page', () => {
  let length = 0
  const point = []
  let previous = [0, 0, 0]
  for (let x = 0; x <= 300; x += 0.25) {
    curlPoint(x, 0, 300, 420, 0.51, 0.5, point)
    length += Math.hypot(point[0] - previous[0], point[1] - previous[1], point[2] - previous[2])
    previous = [...point]
  }
  assert(Math.abs(length - 300) < 0.03)
})

test('turn threshold accepts past center or a forward flick', () => {
  assert.equal(resolveTurn(0.49, 0.2), false)
  assert.equal(resolveTurn(0.5, 0), true)
  assert.equal(resolveTurn(0.2, 2), true)
  assert.equal(resolveTurn(0.2, -2), false)
})

test('the lifted edge follows the horizontal pointer drag', () => {
  const p = []
  for (const drag of [0.12, 0.28, 0.49, 0.65, 0.9]) {
    for (const grab of [0.04, 0.49, 0.96]) {
      const progress = curlProgressForDrag(drag, grab, 290, 440)
      curlPoint(290, grab * 440, 290, 440, progress, grab, p)
      assert(Math.abs(p[0] - 290 * (1 - drag)) < 0.25)
    }
  }
})
