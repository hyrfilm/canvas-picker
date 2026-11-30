import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { chromium } from 'playwright'
import { createServer } from 'vite'

let server
let browser
let url

before(async () => {
  server = await createServer({ server: { host: '127.0.0.1', port: 0 } })
  await server.listen()
  url = new URL('/', server.resolvedUrls.local[0])
  browser = await chromium.launch(process.env.CHROME_BIN
    ? { executablePath: process.env.CHROME_BIN }
    : { channel: 'chrome' })
})

after(async () => {
  try {
    await browser?.close()
  } finally {
    await server?.close()
  }
})

async function shapePoint(page, canvas, id, module, exportName) {
  await page.locator(canvas).scrollIntoViewIfNeeded()
  const point = await page.evaluate(async ({ id, module, exportName }) => {
    const { createLookup, findClientPoint } = await import('/src/testing.ts')
    const picker = (await import(module))[exportName]
    const target = createLookup(picker, {
      getId: target => typeof target === 'object' ? target.id : undefined,
    }).getTarget(id)
    return target === undefined ? undefined : findClientPoint(picker, target)
  }, { id, module, exportName })
  assert.ok(point, `Expected a visible hit point for "${id}"`)
  return point
}

async function clickShape(page, ...target) {
  const { x, y } = await shapePoint(page, ...target)
  await page.mouse.click(x, y)
}

test('clicks string targets after CSS resizing at 2x device scale', async () => {
  const page = await browser.newPage({ deviceScaleFactor: 2 })
  try {
    await page.goto(url.href)
    const canvas = '#ids'
    await page.locator(canvas).evaluate(element => {
      element.style.width = '156px'
      element.style.height = '90px'
    })
    await clickShape(page, canvas, 'rectangle', '/examples/basic.ts', 'shapeIdPicker')
    assert.equal(await page.locator('#ids-result').textContent(), 'ID: rectangle')
    await clickShape(page, canvas, 'circle', '/examples/basic.ts', 'shapeIdPicker')
    assert.equal(await page.locator('#ids-result').textContent(), 'ID: circle')
  } finally {
    await page.close()
  }
})

test('connects object targets, selects and drags a node, then clears the cable', async () => {
  const page = await browser.newPage({ viewport: { width: 680, height: 900 } })
  try {
    await page.goto(url.href)
    const status = page.locator('#connector-status')
    const target = id => ['#connector-field', id, '/examples/node-connector.ts', 'picker']
    const clickNodePart = id => clickShape(page, ...target(id))
    const pointFor = id => shapePoint(page, ...target(id))
    await clickNodePart('node-1-outlet-1')
    assert.equal(await status.textContent(), 'Choose an inlet on another node.')
    await clickNodePart('node-2-inlet-1')
    assert.equal(await status.textContent(), '1 connection')
    await clickNodePart('node-1-body')
    assert.equal(await status.textContent(), 'Node 1 selected. 1 connection')

    const body = await pointFor('node-1-body')
    const outlet = await pointFor('node-1-outlet-1')
    const bounds = await page.locator('#connector-field').boundingBox()
    const dx = body.x < bounds.x + bounds.width / 2 ? 24 : -24
    await page.mouse.move(body.x, body.y)
    await page.mouse.down()
    await page.mouse.move(body.x + dx, body.y, { steps: 4 })
    await page.mouse.up()

    const movedBody = await pointFor('node-1-body')
    const movedOutlet = await pointFor('node-1-outlet-1')
    assert.ok(Math.abs(movedBody.x - body.x - dx) <= 1)
    assert.ok(Math.abs(movedOutlet.x - outlet.x - dx) <= 1)
    assert.equal(await status.textContent(), 'Node 1 selected. 1 connection')

    await clickNodePart('node-1-outlet-1')
    assert.equal(await status.textContent(), 'Choose an inlet on another node.')
    await clickNodePart('node-2-inlet-1')
    assert.equal(await status.textContent(), 'Node 1 selected. 1 connection')
    await page.getByRole('button', { name: 'Clear connections' }).click()
    assert.equal(await status.textContent(), 'Node 1 selected. 0 connections')
  } finally {
    await page.close()
  }
})
