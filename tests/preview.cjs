const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const read = name => fs.readFileSync('docs/' + name + '.js', 'utf8')

// Drive the actual scheduler with explicit animation frames and worker replies.
function scheduler(gpu) {
  const canvas = { hidden: true, addEventListener() {} }
  const controls = { livePreview: canvas, photo: { style: {} }, develop: { hidden: true } }
  const frames = new Map(), timers = new Map(), events = {}
  const drawn = [], sent = []
  let serial = 0, worker
  const listen = (type, fn) => { events[type] = fn }
  const context = vm.createContext({
    document: { addEventListener: listen, getElementById: key => controls[key] },
    window: { addEventListener: listen },
    requestAnimationFrame(fn) { frames.set(++serial, fn); return serial },
    cancelAnimationFrame(id) { frames.delete(id) },
    setTimeout(fn) { timers.set(++serial, fn); return serial },
    clearTimeout(id) { timers.delete(id) },
    Worker: class {
      constructor() { worker = this }
      postMessage(data) { sent.push(structuredClone(data)) }
    },
    createLivePreview: () => gpu ? {
      draw(im, v, look, a) { drawn.push(a.Exposure); return true }
    } : null,
    pixels: () => ({}),
    paint: (c, image) => drawn.push(image),
    updateHistogram() {},
    raf: 0, preview: {}, vision: {}, stats: {}, refBase: [], tiny: {},
    fx: { Angle: 0 }, adj: { Exposure: 0 }, automatic: true,
    batching: false, current: {}, activeLut: null
  })
  vm.runInContext(read('speed'), context)
  context.$ = key => controls[key]
  context.startPainter({})
  const down = () => events.pointerdown({target: {closest: () => true}, pointerId: 1})
  const up = () => events.pointerup({pointerId: 1})
  const slide = value => { context.adj.Exposure = value; context.render() }
  const tick = () => {
    assert.equal(frames.size, 1)
    const [[id, fn]] = frames
    frames.delete(id)
    fn()
  }
  const reply = (type, token, img) => worker.onmessage({data: {type, token, img}})
  down()
  for (let i = 0; i <= 50; i++) slide(i)
  tick()
  assert.equal(timers.size, 0)
  if (gpu) {
    assert.deepEqual(drawn, [50])
    assert.equal(canvas.hidden, false)
    for (let i = 51; i <= 90; i++) { slide(i); tick() }
    assert.equal(drawn.length, 41)
    assert.equal(sent.length, 1)
    up()
    const old = sent.at(-1)
    assert.equal(old.type, 'refine')
    down()
    slide(-24)
    assert.equal(sent.at(-1).type, 'cancel')
    reply('fine', old.token, 'stale')
    tick()
    assert.equal(drawn.at(-1), -24)
    assert.equal(drawn.includes('stale'), false)
    up()
    reply('fine', sent.at(-1).token, 'finished')
    assert.equal(canvas.hidden, true)
    assert.equal(drawn.at(-1), 'finished')
  } else {
    const first = sent.at(-1)
    assert.equal(first.type, 'frame')
    for (let i = 51; i <= 90; i++) { slide(i); tick() }
    assert.equal(sent.length, 2)
    reply('quick', first.token, first.a.Exposure)
    tick()
    const last = sent.at(-1)
    assert.equal(last.a.Exposure, 90)
    reply('quick', last.token, last.a.Exposure)
    assert.deepEqual(drawn, [50, 90])
    up()
    assert.equal(sent.at(-1).type, 'refine')
  }
}
scheduler(true)
scheduler(false)
console.log('Slider coalescing, interrupted refinement and fallback backpressure passed.')

// Run the worker in-process with deterministic task ordering.
class ImageData {
  constructor(width, height) {
    this.width = width
    this.height = height
    this.data = new Uint8ClampedArray(4 * width * height)
    for (let i = 0; i < this.data.length; i += 4) {
      this.data.set([i % 255, i % 167, i % 111, 255], i)
    }
  }
}
async function workerTest() {
  const thumb = new ImageData(60, 45)
  const view = new ImageData(240, 180)
  const tiny = new ImageData(32, 24)
  const s = analyze(thumb)
  s.scene = scene(thumb, s)
  const maps = inspectPhoto(thumb, s, null)
  await self.onmessage({data: {type:'source', preview:view, proxy:new ImageData(240,180),
    stats:s, vision:maps, refBase:matchData(thumb), thumb:tiny}})
  const p = optimize(createGrade(thumb, stats), tiny)
  const send = (type, token, value) => self.onmessage({data: {
    type, token, auto:true, p, fx:initial(), a:{...p.start.values, Exposure:value}
  }})
  await send('frame', 1, 0)
  assert.equal(output.at(-1).type, 'quick')
  await send('refine', 1, 0)
  await send('cancel', 2, -30)
  while (tasks.length) tasks.shift()()
  assert.equal(output.length, 1)
  await send('frame', 2, -30)
  await send('refine', 2, -30)
  while (tasks.length) tasks.shift()()
  assert.equal(output.at(-1).type, 'fine')
  assert.equal(output.at(-1).token, 2)
  const expected = finish(view, p, {...p.start.values, Exposure:-30})
  assert.deepEqual(output.at(-1).img.data, expected.data)
  console.log('New input stops earlier work. Final pixels match the export calculation.')
}
const tasks = [], output = []
class Channel {
  port1 = {}
  port2 = {postMessage: data => tasks.push(() => this.port1.onmessage({data}))}
}
const worker = read('processor').replace(/^importScripts\((.+)\)/, (_, names) =>
  names.split(',').map(n => read(n.split('.js')[0].slice(1))).join('\n'))
const run = new Function('ImageData','MessageChannel','self','postMessage','tasks','output','assert',
  worker + '\nreturn (' + workerTest + ')()')
run(ImageData, Channel, {}, msg => output.push(msg), tasks, output, assert)
  .catch(err => { console.error(err); process.exitCode = 1 })
