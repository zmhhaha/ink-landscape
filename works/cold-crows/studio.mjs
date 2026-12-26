import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'

const modules = /^\/(crows|gaze|strokes|winter-wood|limbs|bark|crown|finishing|upper|pair|footing|colophon|sizing|scroll(?:-bank|-birds|-marks|-wood)?)\.mjs$/
const server = createServer(async (req, res) => {
  if (req.method !== 'GET') return res.writeHead(405, { Allow: 'GET' }).end()
  res.setHeader('Cache-Control', 'no-store')
  try {
    const { pathname } = new URL(req.url, 'http://localhost')
    if (pathname === '/') {
      res.setHeader('Content-Type', 'text/html; charset=utf-8')
      res.end(await readFile(new URL('./studio.html', import.meta.url)))
    } else if (pathname === '/layers.json' || pathname === '/original/layers.json') {
      const data = await readFile(new URL('.' + pathname + '.gz', import.meta.url))
      res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Encoding': 'gzip' }).end(data)
    } else if (/^\/dist\/[a-z-]+\.js$/.test(pathname) || modules.test(pathname)) {
      const file = (pathname.startsWith('/dist/') ? '../..' : '.') + pathname
      res.setHeader('Content-Type', 'text/javascript')
      res.end(await readFile(new URL(file, import.meta.url)))
    } else {
      res.writeHead(404).end()
    }
  } catch {
    res.writeHead(404).end()
  }
})

server.listen(0, '127.0.0.1', () => {
  const url = 'http://127.0.0.1:' + server.address().port + '/'
  console.log('Full scroll (frozen layers):', url)
  console.log('Full scroll (source):', url + '?source')
  console.log('Original:', url + '?original')
  console.log('Crow study:', url + '?study')
})
