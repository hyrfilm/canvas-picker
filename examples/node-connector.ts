import { createPicker, type Point } from '../src/index.js'
import { moveNode, selectNode, selectPort, type ConnectionState, type NodeWidget, type Port } from './connection-model.ts'

const canvas = document.querySelector<HTMLCanvasElement>('#connector-field')!
const status = document.querySelector<HTMLOutputElement>('#connector-status')!
const clear = document.querySelector<HTMLButtonElement>('#clear-connections')!
const ctx = canvas.getContext('2d')!
export const picker = createPicker<NodeWidget | Port>(canvas, { canDrag: target => target?.kind === 'body' })
const dark = matchMedia('(prefers-color-scheme: dark)')
const palette = ['#b5caaa', '#d8b78e', '#cba5a0', '#9dbfc0', '#b6afd0', '#9eabbf']

const randomInt = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1))
const slots = Array.from({ length: 12 }, (_, i) => i)
for (let i = slots.length - 1; i > 0; i--) {
  const j = randomInt(0, i)
  const slot = slots[i]
  slots[i] = slots[j]
  slots[j] = slot
}

const nodes = slots.slice(0, randomInt(7, 12)).map((slot, nodeIndex) => {
  const ports = (kind: Port['kind']): Port[] =>
    Array.from({ length: randomInt(1, 5) }, (_, portIndex) => ({
      id: `node-${nodeIndex + 1}-${kind}-${portIndex + 1}`, node: slot, kind, x: 0, y: 0,
    }))

  const widget: NodeWidget = {
    id: `node-${nodeIndex + 1}-body`,
    kind: 'body',
    x: 0,
    y: 0,
    inputs: ports('inlet'),
    outputs: ports('outlet'),
  }

  return {
    slot,
    widget,
    offsetX: Math.random() - .5,
    offsetY: Math.random() - .5,
    colour: palette[randomInt(0, palette.length - 1)],
  }
})

let width = 1, height = 1
let nodeWidth = 0
const nodeHeight = 38
let hovered: NodeWidget | Port | undefined
let dragOrigin: Point | undefined
let pointer: Point | undefined
const state: ConnectionState = { connections: [] }

function cable(from: Point, to: Point, colour: string, preview = false) {
  // Longer cables hang lower. The handles leave the outlet downwards and
  // round the bottom of the curve before lifting back up to the inlet.
  const length = Math.hypot(to.x - from.x, to.y - from.y)
  const sag = Math.min(length * .39, 108)
  const dx = to.x - from.x
  ctx.beginPath()
  ctx.moveTo(from.x, from.y)
  ctx.bezierCurveTo(from.x + dx * .13, from.y + sag, to.x - dx * .13, to.y + sag * .55, to.x, to.y)
  ctx.strokeStyle = colour
  ctx.lineWidth = preview ? 2 : 2.5
  ctx.setLineDash(preview ? [4, 4] : [])
  ctx.stroke()
  ctx.setLineDash([])
}

function bodyPath(node: NodeWidget) {
  const path = new Path2D()
  path.roundRect(node.x - nodeWidth / 2, node.y - nodeHeight / 2, nodeWidth, nodeHeight, 9)
  return path
}

for (const { widget } of nodes) {
  picker.set(widget, ctx => ctx.fill(bodyPath(widget)))
  for (const port of [...widget.inputs, ...widget.outputs]) {
    picker.set(port, ctx => {
      ctx.arc(port.x, port.y, 8, 0, Math.PI * 2)
      ctx.fill()
    })
  }
}

function render() {
  const { source, connections } = state
  const wire = dark.matches ? '#9bc7ba' : '#416d62'
  const edge = dark.matches ? '#1d2b28' : '#46564e'
  const inletFill = dark.matches ? '#eef5ef' : '#fbfaf6'
  ctx.clearRect(0, 0, width, height)

  for (const { from, to } of connections) cable(from, to, wire)
  if (source && pointer) {
    const end = hovered?.kind === 'inlet' && hovered.node !== source.node ? hovered : pointer
    cable(source, end, wire, true)
  }

  for (const node of nodes) {
    ctx.fillStyle = node.colour
    const body = bodyPath(node.widget)
    ctx.fill(body)
    ctx.lineWidth = state.selected === node.widget ? 3 : 1
    ctx.strokeStyle = edge
    ctx.stroke(body)
    ctx.lineWidth = 1
    for (const port of [...node.widget.inputs, ...node.widget.outputs]) {
      ctx.beginPath()
      ctx.arc(port.x, port.y, 4.5, 0, Math.PI * 2)
      ctx.fillStyle = port.kind === 'inlet' ? inletFill : edge
      ctx.strokeStyle = edge
      ctx.fill()
      ctx.stroke()
      if (port === source || port === hovered) {
        ctx.beginPath()
        ctx.arc(port.x, port.y, 7.5, 0, Math.PI * 2)
        ctx.strokeStyle = wire
        ctx.lineWidth = 2
        ctx.stroke()
        ctx.lineWidth = 1
      }
    }
  }
  canvas.style.cursor = dragOrigin ? 'grabbing' : hovered?.kind === 'body' ? 'grab' : hovered ? 'pointer' : ''
}

let resizeFrame = 0

function resize() {
  resizeFrame = 0
  const rect = canvas.getBoundingClientRect()
  const nextWidth = Math.max(1, Math.round(rect.width))
  const nextHeight = Math.max(1, Math.round(rect.height))
  const nextBitmapWidth = Math.max(1, Math.round(nextWidth * devicePixelRatio))
  const nextBitmapHeight = Math.max(1, Math.round(nextHeight * devicePixelRatio))
  if (
    nextWidth === width &&
    nextHeight === height &&
    canvas.width === nextBitmapWidth &&
    canvas.height === nextBitmapHeight
  ) return
  width = nextWidth
  height = nextHeight
  canvas.width = nextBitmapWidth
  canvas.height = nextBitmapHeight
  ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0)
  picker.resize(width, height)

  const columns = width >= 800 ? 4 : width >= 490 ? 3 : 2
  const cellWidth = width / columns
  const cellHeight = height / (12 / columns)
  nodeWidth = Math.min(138, cellWidth * .7)
  for (const node of nodes) {
    const x = (node.slot % columns + .5) * cellWidth + node.offsetX * Math.min(38, cellWidth * .22)
    const y = (Math.floor(node.slot / columns) + .5) * cellHeight + node.offsetY * 25
    node.widget.x = x
    node.widget.y = y
    for (const ports of [node.widget.inputs, node.widget.outputs]) {
      ports.forEach((port, i) => {
        port.x = x + (i - (ports.length - 1) / 2) * Math.min(19, nodeWidth / 5)
        port.y = y + (port.kind === 'inlet' ? -.5 : .5) * nodeHeight
      })
    }
  }
  picker.invalidate()
  hovered = pointer = undefined
  render()
}

function updateStatus(message?: string) {
  const { source, connections } = state
  const count = connections.length
  const summary = `${count} connection${count === 1 ? '' : 's'}`
  status.textContent = message ?? (source ? 'Choose an inlet on another node.'
    : state.selected ? `Node ${state.selected.id.split('-')[1]} selected. ${summary}` : summary)
  clear.disabled = !count && !source
  render()
}

picker.on('move', ({ target, x, y }) => { hovered = target; pointer = { x, y }; render() })
canvas.addEventListener('pointerleave', () => { hovered = pointer = undefined; render() })
picker.on('click', ({ target, x, y }) => {
  pointer = { x, y }
  if (!target || target.kind === 'body') {
    selectNode(state, target)
    updateStatus()
  } else {
    updateStatus(selectPort(state, target))
  }
})
picker.on('dragstart', ({ target }) => {
  if (target?.kind !== 'body') return
  dragOrigin = { x: target.x, y: target.y }
  selectNode(state, target)
  updateStatus()
})
picker.on('drag', ({ target, dx, dy }) => {
  if (target?.kind !== 'body' || !dragOrigin) return
  const x = Math.max(nodeWidth / 2, Math.min(width - nodeWidth / 2, dragOrigin.x + dx))
  const y = Math.max(nodeHeight / 2 + 8, Math.min(height - nodeHeight / 2 - 8, dragOrigin.y + dy))
  moveNode(target, x, y)
  picker.invalidate()
  render()
})
function stopDragging() {
  dragOrigin = undefined
  render()
}
picker.on('dragend', stopDragging)
picker.on('dragcancel', stopDragging)
canvas.addEventListener('keydown', event => {
  if (event.key === 'Escape') { selectNode(state, undefined); updateStatus() }
})
clear.addEventListener('click', () => { state.source = undefined; state.connections.length = 0; updateStatus() })
dark.addEventListener('change', render)

new ResizeObserver(() => {
  if (!resizeFrame) resizeFrame = requestAnimationFrame(resize)
}).observe(canvas)
resize()
updateStatus()
