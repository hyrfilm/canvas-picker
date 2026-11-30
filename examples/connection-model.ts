export interface Port {
  id: string
  node: number
  kind: 'inlet' | 'outlet'
  x: number
  y: number
}

export interface Connection {
  from: Port
  to: Port
}

export interface ConnectionState {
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
