import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createConnector } from '../../examples/connection-model.ts'
import { createNode } from '../../examples/node-widget.ts'

function patch() {
  const oscillator = createNode(1, 1, 1)
  const filter = createNode(2, 1, 1)
  return { oscillator, filter, connector: createConnector([oscillator, filter]) }
}

test('releasing a drag outside preserves selection until another node is selected', () => {
  const { oscillator, filter, connector } = patch()
  oscillator.send('enter')
  connector.select(oscillator)
  oscillator.send('dragstart')
  oscillator.send('leave')
  filter.send('enter')
  assert.ok(oscillator.dragging)
  assert.equal(oscillator.hovered, false)
  oscillator.send('release')
  assert.equal(oscillator.dragging, false)
  assert.equal(oscillator.hovered, false)
  assert.equal(connector.selected, oscillator)
  connector.select(filter)
  assert.equal(oscillator.selected, false)
  assert.equal(connector.selected, filter)
  connector.select()
  assert.equal(filter.selected, false)
  assert.ok(filter.hovered)
})

test('re-entering during a drag restores hover on release', () => {
  const node = createNode(1, 1, 1)
  node.send('dragstart')
  node.send('enter')
  node.send('leave')
  node.send('enter')
  node.send('release')
  assert.ok(node.hovered)
  assert.ok(node.selected)
  assert.equal(node.dragging, false)
})

test('a same-node inlet keeps the outlet armed and a repeated patch keeps just one cable', () => {
  const { oscillator, filter, connector } = patch()
  const [outlet] = oscillator.outputs
  const [inlet] = filter.inputs
  connector.chooseOutlet(outlet)
  assert.equal(connector.chooseInlet(oscillator.inputs[0]), 'same-node')
  assert.equal(connector.source, outlet)
  assert.deepEqual(connector.connections, [])
  connector.chooseInlet(inlet)
  assert.equal(connector.source, undefined)
  connector.chooseOutlet(outlet)
  connector.chooseInlet(inlet)
  assert.deepEqual(connector.connections, [{ from: outlet, to: inlet }])
})

test('a second outlet click, background selection, and clear each cancel a pending patch', () => {
  const { oscillator, filter, connector } = patch()
  const [outlet] = oscillator.outputs
  connector.chooseOutlet(outlet)
  connector.chooseOutlet(outlet)
  assert.equal(connector.source, undefined)
  connector.chooseOutlet(outlet)
  connector.select()
  connector.chooseInlet(filter.inputs[0])
  assert.deepEqual(connector.connections, [])

  connector.select(oscillator)
  connector.chooseOutlet(outlet)
  connector.chooseInlet(filter.inputs[0])
  connector.chooseOutlet(outlet)
  connector.clear()
  assert.equal(connector.source, undefined)
  assert.deepEqual(connector.connections, [])
  assert.equal(connector.selected, oscillator)
})

test('drag deltas use the original position, clamp to the stage and carry connected endpoints', () => {
  const { oscillator, filter, connector } = patch()
  Object.assign(oscillator.frame, { x: 80, y: 60, width: 40 })
  const stage = { width: 200, height: 120 }
  connector.chooseOutlet(oscillator.outputs[0])
  connector.chooseInlet(filter.inputs[0])
  const [cable] = connector.connections
  oscillator.send('dragstart')
  oscillator.drag(12, 4, stage)
  oscillator.send('dragstart') // a repeated start keeps the same origin
  oscillator.drag(20, 10, stage)
  assert.deepEqual([oscillator.frame.x, oscillator.frame.y], [100, 70])
  assert.deepEqual([cable.from.x, cable.from.y], [100, 89])
  oscillator.drag(200, -200, stage)
  assert.deepEqual([oscillator.frame.x, oscillator.frame.y], [180, 27])
  oscillator.send('release')
  oscillator.drag(0, 0, stage)
  assert.deepEqual([cable.from.x, cable.from.y], [180, 46])
  assert.equal(cable.to, filter.inputs[0])
})
