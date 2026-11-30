import assert from 'node:assert/strict'
import { test } from 'node:test'
import { moveNode, selectNode, selectPort } from '../../examples/connection-model.ts'

const outlet = { id: 'output', kind: 'outlet', node: 1, x: 0, y: 0 }
const sameNodeInlet = { id: 'same-node-input', kind: 'inlet', node: 1, x: 0, y: 0 }
const inlet = { id: 'input', kind: 'inlet', node: 2, x: 0, y: 0 }

test('a same-node inlet leaves the outlet selected', () => {
  const state = { connections: [] }
  selectPort(state, outlet)
  assert.equal(selectPort(state, sameNodeInlet), 'Choose an inlet on a different node.')
  assert.equal(state.source, outlet)
  assert.deepEqual(state.connections, [])
})

test('connecting the same ports twice creates one connection', () => {
  const state = { connections: [] }
  for (let repetition = 0; repetition < 2; repetition++) {
    selectPort(state, outlet)
    assert.equal(selectPort(state, inlet), undefined)
    assert.equal(state.source, undefined)
  }
  assert.deepEqual(state.connections, [{ from: outlet, to: inlet }])
})

test('empty space or a second click on the outlet clears the selection', () => {
  const state = { connections: [] }
  for (const target of [undefined, outlet]) {
    selectPort(state, outlet)
    assert.equal(state.source, outlet)
    selectPort(state, target)
    assert.equal(state.source, undefined)
  }
})

test('selecting and moving a node keeps the cable attached to its port', () => {
  const output = { ...outlet }
  const node = { id: 'node-1-body', kind: 'body', x: 10, y: 20, inputs: [], outputs: [output] }
  const state = { connections: [] }
  selectPort(state, output)
  selectPort(state, inlet)
  selectNode(state, node)
  moveNode(node, 35, 29)

  assert.equal(state.selected, node)
  assert.deepEqual({ x: node.x, y: node.y }, { x: 35, y: 29 })
  assert.equal(state.connections[0].from, output)
  assert.deepEqual({ x: output.x, y: output.y }, { x: 25, y: 9 })
  assert.equal(state.connections[0].to, inlet)
})
