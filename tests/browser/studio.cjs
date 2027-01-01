const assert = require('node:assert/strict')
const fs = require('node:fs')
const { chromium, webkit } = require('playwright')

async function run() {
  const safariEngine = process.env.BROWSER === 'webkit'
  console.log(safariEngine ? 'WebKit' : 'Chromium')
  const browser = safariEngine ? await webkit.launch() : await chromium.launch({
    executablePath: process.env.CHROME_PATH || undefined,
    args: ['--enable-unsafe-swiftshader']
  })
  const errors = [], copies = new Map()
  let requests = 0
  async function open() {
    const page = await browser.newPage({
      viewport: { width: 393, height: 852 }, isMobile: true,
      hasTouch: true, serviceWorkers: 'block'
    })
    page.setDefaultTimeout(30000)
    page.on('pageerror', e => errors.push(e.message))
    // No test data leaves localhost. Use separate browser storage per device.
    // Leave browser-local blob URLs alone so WebKit can decode local files.
    await page.route(/^https?:\/\//, async route => {
      const request = route.request()
      const url = new URL(request.url())
      if (url.hostname === '127.0.0.1') return route.continue()
      if (url.pathname !== '/rest/v1/rpc/lumin_sync') return route.abort()
      requests++
      const { token, place, operation, body } = request.postDataJSON()
      const key = token + ':' + place
      if (operation === 'write') copies.set(key, { body, revision: 1, changed: new Date().toISOString() })
      if (operation === 'remove') copies.delete(key)
      return route.fulfill({ json: operation === 'remove' ? { removed: true } : copies.get(key) || {} })
    })
    await page.goto('http://127.0.0.1:8275/')
    await page.waitForFunction(() => document.querySelector('#decision').textContent.includes('trials')
      && document.querySelector('#mapping').hidden)
    assert.match(await page.textContent('#sceneChip'), /Night lights/)
    return page
  }
  const submit = async page => {
    await page.tap('#submit')
    try {
      await page.waitForSelector('#modal', { state: 'hidden' })
    } catch (error) {
      console.error(await page.textContent('#heading'), await page.textContent('#info'))
      throw error
    }
  }
  const sync = async page => {
    await page.tap('#projects')
    await page.tap('#syncProject')
    await page.waitForSelector('#syncCode')
  }
  const status = (page, message) => page.waitForFunction(
    text => document.querySelector('#syncStatus').textContent.startsWith(text), message)
  try {
    const page = await open()
    console.log('Scene and initial grade passed')
    assert.deepEqual(await page.evaluate(() => [
      picks.length, picks.every(p => p.adaptive), new Set(picks.map(p => p.name)).size,
      document.querySelectorAll('#strip button').length
    ]), [5, true, 5, 5])
    assert.equal(await page.isVisible('#strip'),false)
    assert.equal(await page.locator('#quickDock button').count(),4)
    await page.tap('#tunePhoto')
    const baselineValue=await page.inputValue('#Exposure')
    const bounds=await page.locator('#viewport').boundingBox()
    const mx=bounds.x+bounds.width*.3,my=bounds.y+bounds.height*.5
    await page.mouse.move(mx,my)
    await page.mouse.down()
    await page.mouse.move(mx+80,my)
    await page.mouse.up()
    assert.notEqual(await page.inputValue('#Exposure'),baselineValue)
    await page.tap('#tuneColor')
    await page.tap('#discardTool')
    assert.equal(await page.inputValue('#Exposure'),baselineValue)
    assert.equal(await page.evaluate(()=>historyList.length),0)
    await page.tap('#seeLooks')
    await page.tap('#strip button:nth-child(2)')
    assert.equal(await page.evaluate(() => current === picks[1]), true)
    await page.tap('#films')
    await page.tap('#browseFilms')
    assert.equal(await page.locator('.filmCell').count(), 96)
    await page.fill('#filmSearch', 'Drive')
    await page.tap('[aria-label="Favorite Drive"]')
    await page.tap('.filmCell button:first-child')
    assert.equal(await page.textContent('#look'), 'Drive')
    await page.tap('#mobileAuto')
    assert.ok(await page.isVisible('#smart'))
    assert.equal(await page.textContent('#look'), 'Auto grade')
    await page.tap('#acceptTool')
    const tool = async name => {
      await page.tap('#seeTools')
      await page.tap('[data-tool=' + name + ']')
    }
    const tapPhoto = async (x, y) => {
      const v = await page.locator('#viewport').boundingBox()
      await page.touchscreen.tap(v.x + x * v.width, v.y + y * v.height)
    }
    await tool('light')
    await tapPhoto(.7,.3)
    await page.tap('[data-setting=tint]')
    await page.tap('[data-color="88d4ff"]')
    await page.tap('#localDone')
    assert.equal(await page.evaluate(() => fx.layers[0].tint), '88d4ff')
    await tool('pin')
    await tapPhoto(.2,.55)
    await page.tap('[aria-label="Cancel and return to tools"]')
    await page.tap('[data-tool=brush]')
    await tapPhoto(.65,.58)
    await page.tap('#localUndo')
    assert.equal(await page.evaluate(() => fx.layers[1].strokes.length), 0)
    await page.tap('#localRedo')
    await page.tap('#localDone')
    await tool('erase')
    await page.getByText('+ Brush', {exact:true}).tap()
    await tapPhoto(.34,.78)
    await page.tap('#localDone')
    await page.tap('.fills button:nth-child(2)')
    await page.tap('#localDone')
    assert.deepEqual(await page.evaluate(() => [fx.layers.length, fx.heals.length, fx.heals[0].pixels.length>0]), [2,1,true])
    await page.tap('#seeLooks')
    await page.tap('#mobileAuto')
    await page.tap('#acceptTool')
    assert.equal(await page.evaluate(() => fx.heals.length), 1)
    for(let i=0; i<4; i++) await page.tap('#undo')
    assert.deepEqual(await page.evaluate(() => [fx.layers.length, fx.heals.length]), [0,0])
    console.log('Auto alternatives, film search, pin cancellation, light, brush, erase and undo passed')
    await page.tap('#gradeTag')
    await page.waitForSelector('.briefMetrics')
    await submit(page)
    await page.tap('#tunePhoto')
    await page.tap('#focusAdjust')
    await page.waitForSelector('body.focusEdit #Exposure')
    for (const [width, height] of [[320,568], [430,932], [393,852]]) {
      await page.setViewportSize({ width, height })
      const rect = await page.locator('#Exposure').boundingBox()
      assert.ok(rect && rect.x >= 0 && rect.x + rect.width <= width && rect.y + rect.height <= height)
      const photo = await page.locator('#photo').boundingBox()
      assert.ok(photo && photo.height > 100 && photo.y + photo.height <= rect.y + 1)
    }
    const slider = page.locator('#Exposure')
    const start = await slider.inputValue()
    const { x, y, width, height } = await slider.boundingBox()
    await page.mouse.move(x + width * .45, y + height / 2)
    await page.mouse.down()
    await page.mouse.move(x + width * .74, y + height / 2, { steps: 6 })
    await page.waitForFunction(() => !document.querySelector('#livePreview').hidden ||
      (document.querySelector('#photo').width > 0 && document.querySelector('#photo').width <= 240))
    assert.notEqual(await slider.inputValue(), start)
    await page.mouse.up()
    await page.tap('#exitZoom')
    await page.tap('#undo')
    assert.equal(await slider.inputValue(), start)
    await page.tap('[data-key=Relight]')
    assert.ok(await page.locator('#phoneRange [data-fx=Relight]').isVisible())
    await page.tap('[data-key=Exposure]')
    await page.tap('[data-key=Separation]')
    assert.ok(await page.locator('#phoneRange [data-fx=Separation]').isVisible())
    await page.tap('#acceptTool')
    await tool('More')
    await page.tap('#pickStyle')
    await page.waitForSelector('#styleCards [data-key=bold]:enabled')
    await page.tap('#styleCards [data-key=bold]')
    await submit(page)
    assert.equal(await page.evaluate(() => current.autoStyle), 'bold')
    await page.tap('#undo')
    assert.equal(await page.evaluate(() => current.autoStyle), 'balanced')
    await page.fill('#prompt', 'slightly lift shadows, cooler sky, warmer lights, keep skin natural, no grain')
    await page.tap('#direction button')
    assert.deepEqual(await page.evaluate(() => [
      adj.Shadows, fx.lab.local[2][0], fx.lab.local[5][0], fx.lab.protect, adj.Grain
    ]), [10, -26, 26, 100, 0])
    await page.tap('#undo')
    assert.equal(await page.evaluate(() => fx.lab.local[2][0]), 0)
    console.log('Auto style previews, selective directions and undo passed')
    // Saving a lesson must never overwrite the image at partial strength.
    await page.evaluate(() => {
      const old = { ...adj }
      for (const strength of [0, 50]) {
        Object.assign(adj, { Intensity: strength, Warmth: 45 })
        const before = finish(tiny, current).data
        document.getElementById('teach').click()
        const after = finish(tiny, current).data
        if (!after.every((v, i) => v === before[i])) throw Error('Learn changed the displayed grade')
      }
      Object.assign(adj, old)
      sliders()
    })
    console.log('Phone layout, Relight, live preview, learning and undo passed')
    await page.tap('#acceptTool')
    await page.tap('#seeLooks')
    await page.tap('#learn')
    await page.fill('#nickname', 'Evening')
    await page.setInputFiles('#refs', 'docs/sample.jpg')
    assert.ok(await page.isChecked('#refareas'))
    assert.ok(await page.isChecked('#reflighting'))
    await submit(page)
    assert.match(await page.textContent('#look'), /Evening/)
    await page.tap('#acceptTool')
    await page.tap('#tunePhoto')
    await page.tap('#plus')
    const held = await slider.inputValue()
    await page.tap('#acceptTool')
    await tool('radial')
    await page.tap('#localDone')
    await tool('erase')
    await page.getByText('+ Brush', {exact:true}).tap()
    await tapPhoto(.53,.46)
    await page.tap('#localDone')
    await page.waitForSelector('.fills')
    await page.tap('#localDone')
    await page.tap('#projects')
    await page.fill('#projectName', 'Street lights')
    await submit(page)
    await sync(page)
    await page.tap('#newCode')
    const code = await page.inputValue('#syncCode')
    assert.equal(code.length, 43)
    assert.equal(requests, 0)
    await page.tap('#sendCopy')
    await status(page, 'Sent.')
    await page.selectOption('#syncSlot', '1')
    page.once('dialog', d => d.dismiss())
    await page.tap('#sendCopy')
    await status(page, 'No photo sent.')
    assert.equal(copies.size, 1)
    page.once('dialog', d => d.accept())
    await page.tap('#sendCopy')
    await status(page, 'Sent.')
    assert.equal(copies.size, 2)
    assert.ok(!JSON.stringify([...copies]).includes(code))
    await page.close()
    console.log('Reference match, local save and opt-in transfer passed')
    const second = await open()
    await sync(second)
    await second.fill('#syncCode', code)
    await second.tap('#receiveCopy')
    await status(second, 'Preferences merged.')
    await second.selectOption('#syncSlot', '1')
    await second.tap('#receiveCopy')
    await status(second, 'Received.')
    second.once('dialog', d => d.accept())
    await second.tap('#clearCopy')
    await status(second, 'Cloud copy removed.')
    assert.equal(copies.size, 1)
    await submit(second)
    await second.tap('#projects')
    await second.getByText('Street lights', { exact: true }).tap()
    await second.waitForFunction(() => document.querySelector('#look').textContent.includes('Evening'))
    await second.tap('#tunePhoto')
    assert.equal(await second.inputValue('#Exposure'), held)
    assert.deepEqual(await second.evaluate(() => [
      fx.layers[0].kind,fx.heals[0].pixels instanceof Uint8ClampedArray,
      fx.heals[0].pixels.some(x=>x>0)
    ]), ['radial',true,true])
    await second.setViewportSize({ width: 1365, height: 820 })
    await second.waitForSelector('body:not(.phoneMode) #save')
    await second.click('#save')
    const wide = await second.evaluate(() => {
      try {
        const ctx = document.createElement('canvas').getContext('2d', { colorSpace: 'display-p3' })
        return ctx.getImageData(0, 0, 1, 1, { colorSpace: 'display-p3' }).colorSpace === 'display-p3'
      } catch { return false }
    })
    assert.equal(await second.locator('#format option[value=p3]').count(), wide ? 1 : 0)
    const downloading = second.waitForEvent('download')
    await second.click('#submit')
    const file = await downloading
    const jpeg = fs.readFileSync(await file.path())
    assert.equal(jpeg.readUInt16BE(0), 0xffd8)
    assert.equal(jpeg.readUInt16BE(jpeg.length - 2), 0xffd9)
    assert.ok(jpeg.length > 10000)
    assert.deepEqual(errors, [])
    console.log('Second device, restored edit and JPEG export passed')
  } finally {
    await browser.close()
  }
}
run().catch(err => { console.error(err); process.exitCode = 1 })
