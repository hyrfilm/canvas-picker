import type { NodeWidget, Port } from './node-widget.ts'

export function createConnector(nodes: readonly NodeWidget[]) {
  const connections: { from: Port; to: Port }[] = []
  let source: Port | undefined

  return {
    connections,
    get source() { return source },
    get selected() { return nodes.find(node => node.selected) },
    select(node?: NodeWidget) {
      const previous = this.selected
      if (previous !== node) previous?.send('deselect')
      node?.send('select')
      source = undefined
    },
    chooseOutlet(outlet: Port) {
      source = source === outlet ? undefined : outlet
    },
    chooseInlet(inlet: Port) {
      if (!source) return
      if (source.node === inlet.node) return 'same-node'
      if (!connections.some(cable => cable.from === source && cable.to === inlet)) {
        connections.push({ from: source, to: inlet })
      }
      source = undefined
    },
    clear() {
      connections.length = 0
      source = undefined
    },
  }
}
