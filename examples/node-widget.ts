import type { Picker, Point, Size } from '../src/index.js'

export const nodeHeight = 38
export const portRadius = 8

type State = 'idle' | 'hovered' | 'selected' | 'selectedAway' | 'dragging' | 'draggingAway'
type Action = 'enter' | 'leave' | 'select' | 'deselect' | 'dragstart' | 'release'
type Transitions = Record<Action, State>
type TransitionTable = Record<State, Transitions>

function stay(state: State): Transitions {
  return { enter: state, leave: state, select: state, deselect: state, dragstart: state, release: state }
}

const transitions: TransitionTable = {
  idle:         { ...stay('idle'), enter: 'hovered', select: 'selectedAway', dragstart: 'draggingAway' },
  hovered:      { ...stay('hovered'), leave: 'idle', select: 'selected', dragstart: 'dragging' },
  selected:     { ...stay('selected'), leave: 'selectedAway', deselect: 'hovered', dragstart: 'dragging' },
  selectedAway: { ...stay('selectedAway'), enter: 'selected', deselect: 'idle', dragstart: 'draggingAway' },
  dragging:     { ...stay('dragging'), leave: 'draggingAway', release: 'selected', deselect: 'hovered' },
  draggingAway: { ...stay('draggingAway'), enter: 'dragging', release: 'selectedAway', deselect: 'idle' },
}

export interface Port extends Point {
  id: string
  node: number
  kind: 'inlet' | 'outlet'
  hovered: boolean
}

export function createNode(number: number, inputs: number, outputs: number) {
  let state: State = 'idle'
  const frame = { x: 0, y: 0, width: 0 }
  let origin: Point

  function ports(kind: Port['kind'], count: number): Port[] {
    return Array.from({ length: count }, (_, i) => ({
      id: `node-${number}-${kind}-${i + 1}`, node: number, kind, hovered: false,
      get x() { return frame.x + (i - (count - 1) / 2) * Math.min(19, frame.width / 5) },
      get y() { return frame.y + (kind === 'inlet' ? -nodeHeight / 2 : nodeHeight / 2) },
    }))
  }

  return {
    id: `node-${number}-body`, kind: 'body' as const, number, frame,
    inputs: ports('inlet', inputs),
    outputs: ports('outlet', outputs),
    get selected() { return state !== 'idle' && state !== 'hovered' },
    get hovered() { return state === 'hovered' || state === 'selected' || state === 'dragging' },
    get dragging() { return state === 'dragging' || state === 'draggingAway' },
    send(action: Action) {
      const next = transitions[state][action]
      if (next === state) return
      if (action === 'dragstart') origin = { x: frame.x, y: frame.y }
      state = next
    },
    drag(dx: number, dy: number, stage: Size) {
      if (!this.dragging) return
      const marginY = nodeHeight / 2 + portRadius
      frame.x = Math.max(frame.width / 2, Math.min(stage.width - frame.width / 2, origin.x + dx))
      frame.y = Math.max(marginY, Math.min(stage.height - marginY, origin.y + dy))
    },
  }
}

export type NodeWidget = ReturnType<typeof createNode>

export function bodyPath({ frame }: NodeWidget) {
  const path = new Path2D()
  path.roundRect(frame.x - frame.width / 2, frame.y - nodeHeight / 2, frame.width, nodeHeight, 9)
  return path
}

export function registerNode(picker: Picker<NodeWidget | Port>, node: NodeWidget) {
  picker.set(node, ctx => ctx.fill(bodyPath(node)))
  for (const port of [...node.inputs, ...node.outputs]) {
    picker.set(port, ctx => {
      ctx.arc(port.x, port.y, portRadius, 0, Math.PI * 2)
      ctx.fill()
    })
  }
}
