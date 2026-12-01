import type { CanvasPicker } from '../src/index.js'

export function exposePointFor<T>(canvas: HTMLCanvasElement, picker: CanvasPicker<T>) {
  if (new URLSearchParams(location.search).has('e2e')) {
    Object.assign(canvas, { pointFor: (id: string) => picker.find(id) })
  }
}
