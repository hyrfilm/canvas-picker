import { afterEach, expect, test, vi } from 'vitest'
import { createPicker } from '../src/index.js'

afterEach(() => document.body.replaceChildren())

test('find resolves current registrations by ID or predicate and distinguishes lookup failures', () => {
  const picker = createPicker<string | { id: string }>({ width: 40, height: 40 })
  const jack = { id: 'output' }
  const draw = (ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D) => ctx.fillRect(0, 0, 10, 10)
  picker.set('reset', draw)
  picker.set(jack, draw)
  picker.setTransform({ a: 2, d: 2, e: 7, f: 9 })
  for (const point of [picker.find('output'), picker.find(target => target === jack)]) {
    expect(point.x).toBeGreaterThan(3)
    expect(point.x).toBeLessThan(7)
    expect(point.y).toBeGreaterThan(3)
    expect(point.y).toBeLessThan(7)
    expect(picker.pick(point.x, point.y)).toBe(jack)
  }
  expect(() => picker.find('reset')).toThrow('no visible hit point')
  picker.set('output', draw)
  expect(() => picker.find('output')).toThrow('Multiple picker targets')
  expect(() => picker.find(() => true)).toThrow('Multiple picker targets')
  picker.delete('output')
  picker.delete(jack)
  expect(() => picker.find('output')).toThrow('No picker target')
  const point = picker.find('reset')
  expect(picker.pick(point.x, point.y)).toBe('reset')
  picker.clear()
  expect(() => picker.find('reset')).toThrow('No picker target')
})

test('find hits the remaining stroke of a hollow shape after a resize and an ignored pick', () => {
  const picker = createPicker<number | null>({ width: 40, height: 40 })
  picker.set(NaN, ctx => {
    ctx.lineWidth = 2
    ctx.strokeRect(6, 6, 18, 18)
  })
  picker.set(null, ctx => ctx.fillRect(0, 0, 20, 40))
  picker.resize(35, 40)
  expect(picker.pick(6, 15, { ignore: [null] })).toBeNaN()
  const point = picker.find(Number.isNaN)
  expect(point.x).toBeGreaterThanOrEqual(20)
  expect(picker.pick(point.x, point.y)).toBeNaN()
  const cover = picker.find(target => target === null)
  expect(picker.pick(cover.x, cover.y)).toBeNull()
})

test('find uses the exposed CSS pixel of an enlarged buffer pixel, including padding and transform', () => {
  const canvas = document.createElement('canvas')
  canvas.style.cssText = 'position:fixed;left:20px;top:20px;width:80px;height:80px;border:4px solid;padding:4px;box-sizing:content-box'
  document.body.append(canvas)
  const picker = createPicker(canvas, { width: 10, height: 10 })
  const overlay = document.createElement('div')
  // The target occupies viewport [60,68) on both axes. Only x=67 is reachable.
  overlay.style.cssText = 'position:fixed;left:60px;top:60px;width:7px;height:8px'
  document.body.append(overlay)
  try {
    picker.set('jack', ctx => ctx.fillRect(1, 1, 1, 1))
    picker.setTransform({ e: 3, f: 3 })
    const handler = vi.fn()
    picker.on('jack', 'click', handler)
    const { x, y } = picker.find('jack')
    expect(x).toBe(67)
    expect(Number.isInteger(y)).toBe(true)
    expect(document.elementFromPoint(x, y)).toBe(canvas)
    canvas.dispatchEvent(new MouseEvent('click', { clientX: x, clientY: y }))
    expect(handler).toHaveBeenCalledOnce()
    overlay.style.width = '8px'
    expect(() => picker.find('jack')).toThrow('no visible hit point')
    overlay.remove()
    canvas.style.display = 'none'
    expect(() => picker.find('jack')).toThrow('no visible hit point')
  } finally {
    picker.dispose()
  }
  expect(() => picker.find('jack')).toThrow('disposed')
})

test('custom input mapping reports why viewport lookup is unavailable', () => {
  const canvas = document.createElement('canvas')
  const picker = createPicker(canvas, { mapPoint: () => ({ x: 1, y: 1 }) })
  try {
    picker.set('jack', ctx => ctx.fillRect(0, 0, 4, 4))
    expect(() => picker.find('jack')).toThrow('custom mapPoint')
  } finally {
    picker.dispose()
  }
})
