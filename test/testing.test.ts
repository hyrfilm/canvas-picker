import { expect, test, vi } from 'vitest'
import { createPicker } from '../src/index.js'
import { createLookup, findClientPoint, findPoint } from '../src/testing.js'

test('resolves string and object IDs from current registrations', () => {
  const picker = createPicker<string | { id: string }>({ width: 20, height: 20 })
  const object = { id: 'output' }
  const lookup = createLookup(picker, {
    getId: target => typeof target === 'string' ? undefined : target.id,
  })
  const draw = (ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D) => ctx.fillRect(0, 0, 8, 8)
  picker.set('reset', draw)
  picker.set(object, draw)
  expect(lookup.getTarget('reset')).toBe('reset')
  expect(lookup.getTarget('output')).toBe(object)
  picker.set('output', draw)
  expect(() => lookup.getTarget('output')).toThrow('Multiple picker targets')
  picker.delete('output')
  expect(findPoint(picker, object)).toBeDefined()
  expect(findPoint(picker, 'reset')).toBeUndefined()
  picker.delete(object)
  expect(lookup.getTarget('output')).toBeUndefined()
  expect(findPoint(picker, 'reset')).toBeDefined()
})

test('returns viewport points for the current transform and DOM hit area', () => {
  const canvas = document.createElement('canvas')
  canvas.style.cssText = 'position:fixed;left:20px;top:20px;width:80px;height:80px;border:4px solid;padding:4px'
  document.body.append(canvas)
  const picker = createPicker(canvas, { width: 40, height: 40 })
  try {
    picker.set('reset', ctx => ctx.fillRect(0, 0, 8, 8))
    picker.setTransform({ e: 10, f: 10 })
    const point = findClientPoint(picker, 'reset')
    expect(point).toEqual({ x: 49, y: 49 })
    const handler = vi.fn()
    picker.on('reset', 'move', handler)
    canvas.dispatchEvent(new PointerEvent('pointermove', { isPrimary: true, clientX: point!.x, clientY: point!.y }))
    expect(handler).toHaveBeenCalledOnce()
  } finally {
    picker.dispose()
    canvas.remove()
  }
})
