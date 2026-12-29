import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'

const files = new Map([
  ['/', './studio.html'],
  ['/layers.json', './layers.json.gz'],
  ['/cold-crows/strokes.mjs', '../cold-crows/strokes.mjs']
])
for (const name of ['jiangcun', 'stone', 'heights', 'falls', 'river', 'pines', 'lodge', 'verse', 'accents', 'relief']) {
  files.set('/' + name + '.mjs', './' + name + '.mjs')
}
for (const name of [
  'core', 'path', 'canvas', 'canvas-contact', 'cun-techniques', 'refine-brush', 'tuft-cohesion',
  'brush-state', 'brush-contact', 'brush-depletion', 'brush-rebound', 'brush-mixing', 'brush-twist'
]) {
  files.set('/dist/' + name + '.js', '../../dist/' + name + '.js')
}

const server = createServer(async (req, res) => {
  if (req.method !== 'GET') return res.writeHead(405, { Allow: 'GET' }).end()
  const file = files.get(req.url.split('?')[0])
  if (!file) return res.writeHead(404).end()
  try {
    const data = await readFile(new URL(file, import.meta.url))
    res.setHeader('Cache-Control', 'no-store')
    if (file.endsWith('.gz')) {
      res.setHeader('Content-Type', 'application/json')
      res.setHeader('Content-Encoding', 'gzip')
    } else {
      res.setHeader('Content-Type', file.endsWith('.html') ? 'text/html; charset=utf-8' : 'text/javascript')
    }
    res.end(data)
  } catch {
    res.writeHead(404).end()
  }
})

server.listen(0, '127.0.0.1', () => {
  const url = 'http://127.0.0.1:' + server.address().port + '/'
  console.log('Preview', url)
  console.log('Full resolution (frozen layers)', url + '?full')
  console.log('Full resolution (source)', url + '?full&source')
})
