export interface Port {
  id: string
  node: number
  kind: 'inlet' | 'outlet'
  x: number
  y: number
}

export interface NodeWidget {
  id: string
  kind: 'body'
  x: number
  y: number
  inputs: Port[]
  outputs: Port[]
}

export interface Connection {
  from: Port
  to: Port
}

export interface ConnectionState {
  selected?: NodeWidget
  source?: Port
  connections: Connection[]
}

export function selectPort(state: ConnectionState, target: Port | undefined): string | undefined {
  if (!target) {
    state.source = undefined
  } else if (target.kind === 'outlet') {
    state.source = state.source === target ? undefined : target
  } else if (state.source) {
    const from = state.source
    if (from.node === target.node) return 'Choose an inlet on a different node.'
    if (!state.connections.some(connection => connection.from === from && connection.to === target)) {
      state.connections.push({ from, to: target })
    }
    state.source = undefined
  }
}

export function selectNode(state: ConnectionState, node: NodeWidget | undefined) {
  state.selected = node
  state.source = undefined
}

export function moveNode(node: NodeWidget, x: number, y: number) {
  const dx = x - node.x
  const dy = y - node.y
  node.x = x
  node.y = y
  // Cables keep references to these ports, so their endpoints move too.
  for (const port of [...node.inputs, ...node.outputs]) {
    port.x += dx
    port.y += dy
  }
}
