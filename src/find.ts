import { decodePixel } from './color-index.js'
import { contentBox, type Point } from './coordinates.js'

// Visit the middle of an inclusive integer range first.
function* middleFirst(first: number, last: number) {
  if (first > last) return
  const middle = Math.floor((first + last) / 2)
  yield middle
  for (let distance = 1; middle - distance >= first || middle + distance <= last; distance++) {
    if (middle - distance >= first) yield middle - distance
    if (middle + distance <= last) yield middle + distance
  }
}

function receivesPointer(canvas: HTMLCanvasElement, x: number, y: number) {
  let element: Element = canvas
  let root = element.getRootNode()
  while (root instanceof ShadowRoot) {
    if (root.elementFromPoint(x, y) !== element) return false
    element = root.host
    root = element.getRootNode()
  }
  return canvas.ownerDocument.elementFromPoint(x, y) === element
}

export function findHitPoint(
  ctx: OffscreenCanvasRenderingContext2D,
  index: number,
  canvas: HTMLCanvasElement | undefined,
  verify: (bufferX: number, bufferY: number) => Point | undefined,
): Point | undefined {
  const { width, height } = ctx.canvas
  const box = canvas ? contentBox(canvas) : { left: 0, top: 0, width, height }
  const view = canvas?.ownerDocument.defaultView
  const left = Math.max(0, Math.ceil(box.left))
  const top = Math.max(0, Math.ceil(box.top))
  const right = Math.ceil(Math.min(view?.innerWidth ?? width, box.left + box.width)) - 1
  const bottom = Math.ceil(Math.min(view?.innerHeight ?? height, box.top + box.height)) - 1
  if (!(left <= right && top <= bottom)) return

  // Sample whole viewport pixels for real clicks, or pixel centres on a size-only picker.
  const offset = canvas ? 0 : 0.5
  const bufferX = (x: number) => (x + offset - box.left) * width / box.width
  const bufferY = (y: number) => (y + offset - box.top) * height / box.height
  const { data } = ctx.getImageData(0, 0, width, height)
  const matches = (x: number, row: number) => decodePixel(data, row + Math.floor(bufferX(x))) === index

  const rows: number[] = []
  for (let y = top; y <= bottom; y++) {
    const row = Math.floor(bufferY(y)) * width
    for (let x = left; x <= right; x++) {
      if (matches(x, row)) {
        rows.push(y)
        break
      }
    }
  }

  // Try the middle of a solid span on the middle occupied row. Holes, thin
  // strokes and DOM overlays can split the hittable part into several pieces.
  for (const i of middleFirst(0, rows.length - 1)) {
    const y = rows[i]
    const row = Math.floor(bufferY(y)) * width
    let x = left
    while (x <= right) {
      while (x <= right && !matches(x, row)) x++
      const start = x
      while (x <= right && matches(x, row)) x++
      for (const hitX of middleFirst(start, x - 1)) {
        if (canvas && !receivesPointer(canvas, hitX, y)) continue
        const point = verify(bufferX(hitX), bufferY(y))
        if (point) return canvas ? { x: hitX, y } : point
      }
    }
  }
}
