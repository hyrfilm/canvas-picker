export interface Point { x: number; y: number }
export interface Size { width: number; height: number }
export type ClientPoint = Pick<MouseEvent, 'clientX' | 'clientY'>

// Map a viewport pointer/mouse coordinate on `canvas` into buffer pixels.
// Handles borders, padding, content-box/border-box, fractional CSS sizes,
// positive axis-aligned CSS scaling, scrolling, and Retina DPR.
export function canvasPoint(canvas: HTMLCanvasElement, event: ClientPoint, size?: Size): Point
export function canvasPoint(canvas: HTMLCanvasElement, event: ClientPoint, width: number, height: number): Point
export function canvasPoint(
  canvas: HTMLCanvasElement,
  event: ClientPoint,
  widthOrSize?: number | Size,
  height?: number,
): Point {
  const width = typeof widthOrSize === 'number' ? widthOrSize : (widthOrSize?.width ?? canvas.width)
  const bufferHeight = typeof widthOrSize === 'number' ? height! : (widthOrSize?.height ?? canvas.height)
  const box = contentBox(canvas)
  return {
    x: (event.clientX - box.left) * width / box.width,
    y: (event.clientY - box.top) * bufferHeight / box.height,
  }
}

// The drawable content box in viewport CSS pixels, including any CSS scale.
export function contentBox(canvas: HTMLCanvasElement) {
  const rect = canvas.getBoundingClientRect()
  if (!(rect.width > 0 && rect.height > 0)) return { left: NaN, top: NaN, width: NaN, height: NaN }
  const css = getComputedStyle(canvas)
  const left = parseFloat(css.borderLeftWidth) + parseFloat(css.paddingLeft)
  const right = parseFloat(css.borderRightWidth) + parseFloat(css.paddingRight)
  const top = parseFloat(css.borderTopWidth) + parseFloat(css.paddingTop)
  const bottom = parseFloat(css.borderBottomWidth) + parseFloat(css.paddingBottom)
  const borderBox = css.boxSizing === 'border-box'
  const x = contentAxis(rect.left, rect.width, css.width, left, right, borderBox)
  const y = contentAxis(rect.top, rect.height, css.height, top, bottom, borderBox)
  return { left: x.start, top: y.start, width: x.length, height: y.length }
}

function contentAxis(
  edge: number,
  displayed: number,
  size: string,
  before: number,
  after: number,
  borderBox: boolean,
) {
  const raw = parseFloat(size)
  const content = Number.isFinite(raw)
    ? raw - (borderBox ? before + after : 0)
    : displayed - before - after
  const scale = content > 0 && displayed > 0 ? displayed / (content + before + after) : NaN
  return { start: edge + before * scale, length: content * scale }
}
