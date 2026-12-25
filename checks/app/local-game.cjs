// Stream only the explicitly listed artifacts to an isolated headless browser.
// Avoid materializing another copy of each high-resolution board in the test protocol.
const http = require('node:http'),
  fs = require('node:fs'),
  path = require('node:path')
module.exports = async function mount(browser, file) {
  const base = 'http://127.0.0.1/table'
  const pages = new Map([[new URL(base).pathname, file]])
  const server = http.createServer((req, res) => {
    const target = pages.get(new URL(req.url, base).pathname)
    if (!target || !fs.existsSync(target)) {
      res.writeHead(204)
      res.end()
      return
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Length': fs.statSync(target).size })
    fs.createReadStream(target).pipe(res)
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  server.unref()
  browser.once('disconnected', () => {
    server.close()
    server.closeAllConnections?.()
  })
  return base.replace('127.0.0.1', '127.0.0.1:' + server.address().port)
}
