import { expect, test } from 'vitest'
import { createNode, registerNode, type NodeWidget, type Port } from '../../examples/node-widget.ts'
import { createPicker } from '../../src/index.js'

test('the port wins over its node body and follows a drag in the size-only picker', () => {
  const picker = createPicker<NodeWidget | Port>({ width: 240, height: 160 })
  const node = createNode(1, 1, 1)
  Object.assign(node.frame, { x: 60, y: 60, width: 70 })
  registerNode(picker, node)
  const [outlet] = node.outputs

  // Two pixels above the outlet centre, both the port and the body cover this pixel.
  expect(picker.pick(outlet.x, outlet.y - 2)).toBe(outlet)
  expect(picker.pick(outlet.x, outlet.y - 2, { ignore: [outlet] })).toBe(node)
  const before = picker.find(outlet.id)
  node.send('dragstart')
  node.drag(100, 0, { width: 240, height: 160 })
  picker.invalidate()
  expect(picker.pick(before.x, before.y)).toBeUndefined()
  expect(picker.pick(outlet.x, outlet.y - 2)).toBe(outlet)
  const after = picker.find(outlet.id)
  expect(picker.pick(after.x, after.y)).toBe(outlet)
})
