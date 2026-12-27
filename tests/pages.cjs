const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')

const base = new URL('https://example.org/lumin/')
const html = fs.readFileSync('docs/index.html', 'utf8')
const ids = [...html.matchAll(/\bid=["']?([\w-]+)/g)].map(m => m[1])
assert.equal(ids.length, new Set(ids).size, 'Duplicate HTML ids')
const worker = fs.readFileSync('docs/offline.js', 'utf8')
const assets = vm.runInNewContext(worker + '\nassets', { self: { addEventListener() {} } })
const cached = new Set(assets.map(name => new URL(name, base).href))
const manifest = JSON.parse(fs.readFileSync('docs/manifest.webmanifest', 'utf8'))
for (const key of ['scope', 'start_url']) assert.equal(new URL(manifest[key], base).href, base.href)
for (const url of cached) {
  assert.ok(url.startsWith(base.href))
  assert.ok(fs.existsSync('docs/' + url.slice(base.href.length)), url)
}
for (const match of html.matchAll(/(?:src|href)=["']?([^"' >]+)/g)) {
  if (!match[1].startsWith('https://')) assert.ok(cached.has(new URL(match[1].split('?')[0], base).href), match[1])
}
for (const file of fs.readdirSync('docs', { recursive: true })) {
  if (!fs.statSync('docs/' + file).isFile() || ['.nojekyll', 'offline.js'].includes(file)) continue
  assert.ok(cached.has(new URL(file, base).href), file)
  if (file.endsWith('.wasm')) assert.ok(WebAssembly.validate(fs.readFileSync('docs/' + file)))
}
console.log('Project paths, offline assets and WebAssembly passed.')
