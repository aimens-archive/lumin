const fs = require('node:fs')
const assert = require('node:assert/strict')

class ImageData {
  constructor(width, height) {
    this.width = width
    this.height = height
    this.data = new Uint8ClampedArray(width * height * 4)
  }
}
const read = name => fs.readFileSync('docs/' + name + '.js', 'utf8')
const engine = ['network','vision','pro','studio','smart','adaptive','engine','color'].map(read).join('\n')
const worker = read('processor')
const preview = worker.slice(worker.indexOf('let levels='), worker.indexOf('function refinePreview'))

function bench() {
  function sample(n) {
    const im = new ImageData(n, Math.round(n * .75))
    for (let i = 0; i < im.width * im.height; i++) {
      const x = (i % n) / n, y = Math.floor(i / n) / im.height
      im.data.set([x * 209 + 18, 200 * y + 20, 180 * (1 - x * y) + 20, 255], i * 4)
    }
    im.cacheable = true
    return im
  }
  mini = sample(300)
  stats = analyze(mini)
  stats.scene = scene(mini, stats)
  vision = inspectPhoto(mini, stats, null)
  refBase = matchData(mini)
  current = optimize(createGrade(mini, stats), sample(72))
  const a = { ...current.start.values }
  for (const mode of ['Exposure', 'Mixer, film and local adjustments']) {
    const complex = mode !== 'Exposure'
    if (complex) {
      fx.lab.stock = 1
      fx.lab.wheels[0] = [12, -13]
      fx.lab.hsl[2][0] = -57
      fx.zones[1] = 19
    }
    const times = []
    proxy = sample(240)
    levels = [null, null, proxy]
    level = 1
    frames = meanTime = 0
    let count = 0
    sendImage = (type, token, image) => {
      assert.equal(type, 'quick')
      assert.ok(image.width >= 120 && image.width <= 240)
      count++
    }
    for (let i = -12; i < 50; i++) {
      a.Exposure = 2 * i - 30
      if (complex) fx.lab.hsl[2][1] = i
      const start = performance.now()
      paintProxy({ token: i, a })
      if (i >= 0) times.push(performance.now() - start)
    }
    assert.equal(count, 62)
    times.sort((a, b) => a - b)
    console.log(mode, 'CPU preview median', times[24].toFixed(1), 'ms, p90', times[44].toFixed(1), 'ms')
    // A regression guard with headroom for shared CI machines. Excludes paint and input.
    assert.ok(times[44] < 65, mode + ' CPU fallback is too slow')
  }
}

new Function('ImageData', 'assert', engine + '\nlet proxy,sendImage;\n' + preview + '\n(' + bench + ')()')(ImageData, assert)
