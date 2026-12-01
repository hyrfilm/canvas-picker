import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { chromium } from 'playwright'
import { build, preview } from 'vite'
import { chromeLaunchOptions } from '../chrome.mjs'

let outDir
let server
let browser
let url

before(async () => {
  outDir = await mkdtemp(join(tmpdir(), 'canvas-picker-gallery-'))
  await build({ build: { outDir }, logLevel: 'error' })
  server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 0 } })
  url = new URL('?e2e=1', server.resolvedUrls.local[0])
  browser = await chromium.launch(chromeLaunchOptions)
})

after(async () => {
  try {
    await browser?.close()
  } finally {
    await server?.close()
    if (outDir) await rm(outDir, { recursive: true, force: true })
  }
})

async function pointFor(canvas, id) {
  await canvas.scrollIntoViewIfNeeded()
  return canvas.evaluate((element, id) => element.pointFor(id), id)
}

async function clickShape(page, canvas, id) {
  const { x, y } = await pointFor(canvas, id)
  await page.mouse.click(x, y)
}

test('clicks string targets after CSS resizing at 2x device scale', async () => {
  const page = await browser.newPage({ deviceScaleFactor: 2 })
  try {
    await page.goto(url.href)
    const canvas = page.locator('#ids')
    await canvas.evaluate(element => {
      element.style.width = '156px'
      element.style.height = '90px'
    })
    await clickShape(page, canvas, 'rectangle')
    assert.equal(await page.locator('#ids-result').textContent(), 'ID: rectangle')
    await clickShape(page, canvas, 'circle')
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
    const canvas = page.locator('#connector-field')
    const clickNodePart = id => clickShape(page, canvas, id)
    await clickNodePart('node-1-outlet-1')
    assert.equal(await status.textContent(), 'Choose an inlet on another node.')
    await clickNodePart('node-2-inlet-1')
    assert.equal(await status.textContent(), '1 connection')
    await clickNodePart('node-1-body')
    assert.equal(await status.textContent(), 'Node 1 selected. 1 connection')

    const body = await pointFor(canvas, 'node-1-body')
    const outlet = await pointFor(canvas, 'node-1-outlet-1')
    const bounds = await canvas.boundingBox()
    const dx = body.x < bounds.x + bounds.width / 2 ? 24 : -24
    await page.mouse.move(body.x, body.y)
    await page.mouse.down()
    await page.mouse.move(body.x + dx, body.y, { steps: 4 })
    await page.mouse.up()

    const movedBody = await pointFor(canvas, 'node-1-body')
    const movedOutlet = await pointFor(canvas, 'node-1-outlet-1')
    assert.notDeepEqual(movedBody, body)
    assert.notDeepEqual(movedOutlet, outlet)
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
