import { createPicker, type Point } from '../src/index.js'
import { createConnector } from './connection-model.ts'
import { bodyPath, createNode, registerNode, type NodeWidget, type Port } from './node-widget.ts'
import { exposePointFor } from './test-bridge.ts'

const canvas = document.querySelector<HTMLCanvasElement>('#connector-field')!
const status = document.querySelector<HTMLOutputElement>('#connector-status')!
const clear = document.querySelector<HTMLButtonElement>('#clear-connections')!
const ctx = canvas.getContext('2d')!
const picker = createPicker<NodeWidget | Port>(canvas, { canDrag: target => target.kind === 'body' })
exposePointFor(canvas, picker)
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

const nodes = slots.slice(0, randomInt(7, 12)).map((slot, i) => ({
  slot,
  widget: createNode(i + 1, randomInt(1, 5), randomInt(1, 5)),
  offsetX: Math.random() - .5,
  offsetY: Math.random() - .5,
  colour: palette[randomInt(0, palette.length - 1)],
}))
const widgets = nodes.map(node => node.widget)
const ports = widgets.flatMap(node => [...node.inputs, ...node.outputs])
const connector = createConnector(widgets)
let width = 1, height = 1
let pointer: Point | undefined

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

function render() {
  const { source, connections } = connector
  const wire = dark.matches ? '#9bc7ba' : '#416d62'
  const edge = dark.matches ? '#1d2b28' : '#46564e'
  const inletFill = dark.matches ? '#eef5ef' : '#fbfaf6'
  ctx.clearRect(0, 0, width, height)

  for (const { from, to } of connections) cable(from, to, wire)
  const hovered = ports.find(port => port.hovered)
  if (source && pointer) {
    const end = hovered?.kind === 'inlet' && hovered.node !== source.node ? hovered : pointer
    cable(source, end, wire, true)
  }

  for (const node of nodes) {
    ctx.fillStyle = node.colour
    const body = bodyPath(node.widget)
    ctx.fill(body)
    ctx.lineWidth = node.widget.selected ? 3 : 1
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
      if (port === source || port.hovered) {
        ctx.beginPath()
        ctx.arc(port.x, port.y, 7.5, 0, Math.PI * 2)
        ctx.strokeStyle = wire
        ctx.lineWidth = 2
        ctx.stroke()
        ctx.lineWidth = 1
      }
    }
  }
  canvas.style.cursor = widgets.some(node => node.dragging) ? 'grabbing'
    : hovered ? 'pointer' : widgets.some(node => node.hovered) ? 'grab' : ''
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
  const nodeWidth = Math.min(138, cellWidth * .7)
  for (const node of nodes) {
    const x = (node.slot % columns + .5) * cellWidth + node.offsetX * Math.min(38, cellWidth * .22)
    const y = (Math.floor(node.slot / columns) + .5) * cellHeight + node.offsetY * 25
    Object.assign(node.widget.frame, { x, y, width: nodeWidth })
  }
  picker.invalidate()
  pointer = undefined
  render()
}

function updateStatus(message?: string) {
  const { selected, source, connections } = connector
  const count = connections.length
  const summary = `${count} connection${count === 1 ? '' : 's'}`
  status.textContent = message ?? (source ? 'Choose an inlet on another node.'
    : selected ? `Node ${selected.number} selected. ${summary}` : summary)
  clear.disabled = !count && !source
  render()
}

for (const node of widgets) {
  registerNode(picker, node)
  picker.on(node, 'enter', () => node.send('enter'))
  picker.on(node, 'leave', () => node.send('leave'))
  picker.on(node, 'click', () => { connector.select(node); updateStatus() })
  picker.on(node, 'dragstart', () => {
    connector.select(node)
    node.send('dragstart')
    updateStatus()
  })
  picker.on(node, 'drag', ({ dx, dy }) => {
    node.drag(dx, dy, { width, height })
    picker.invalidate()
  })
  // Both events go back to the node that started the drag, even on release outside it.
  const release = () => { node.send('release'); render() }
  picker.on(node, 'dragend', release)
  picker.on(node, 'dragcancel', release)

  for (const outlet of node.outputs) {
    picker.on(outlet, 'click', ({ x, y }) => {
      pointer = { x, y }
      connector.chooseOutlet(outlet)
      updateStatus()
    })
  }
  for (const inlet of node.inputs) {
    picker.on(inlet, 'click', () => {
      const result = connector.chooseInlet(inlet)
      updateStatus(result === 'same-node' ? 'Choose an inlet on a different node.' : undefined)
    })
  }
}
for (const port of ports) {
  picker.on(port, 'enter', () => { port.hovered = true })
  picker.on(port, 'leave', () => { port.hovered = false })
}

// The preview follows the pointer across every target and the background.
picker.on('move', ({ x, y }) => { pointer = { x, y }; render() })
canvas.addEventListener('pointerleave', () => { pointer = undefined; render() })
function clearSelection() {
  connector.select()
  updateStatus()
}
picker.on(undefined, 'click', clearSelection)
canvas.addEventListener('keydown', event => { if (event.key === 'Escape') clearSelection() })
clear.addEventListener('click', () => { connector.clear(); updateStatus() })
dark.addEventListener('change', render)

new ResizeObserver(() => {
  if (!resizeFrame) resizeFrame = requestAnimationFrame(resize)
}).observe(canvas)
resize()
updateStatus()
