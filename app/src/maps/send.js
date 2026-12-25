// The page's half of a file that goes to the server: whole when it is small, in parts when it is large.
// The name of a file comes from its content, so the same file dropped again goes on from the parts that arrived.
import { call, insist, refused } from '../host.js'
const WHOLE = 20 * 1024 ** 2
export const printOf = async (bytes) =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (v) => v.toString(16).padStart(2, '0')).join('')
const named = (print) => print.slice(0, 32).replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5')
// A request that says how far it is, which fetch cannot do for what it sends.
const put = (path, blob, step) =>
  new Promise((ok, no) => {
    const x = new XMLHttpRequest()
    x.open('PUT', path)
    x.setRequestHeader('X-Orrery', '1')
    x.upload.onprogress = (e) => step(e.loaded)
    x.onerror = () => no(Object.assign(Error('The server has stopped.'), { lost: true }))
    x.onload = () => {
      let o = {}
      try {
        o = JSON.parse(x.responseText)
      } catch {}
      if (x.status < 300) ok(o)
      else no(refused(x.status, o))
    }
    x.send(blob)
  })
export async function send(blob, step = () => {}) {
  const print = await printOf(await blob.arrayBuffer()),
    at = '/api/files/' + named(print)
  if (blob.size <= WHOLE) await insist(() => put(at, blob, step))
  else {
    const o = await insist(() => call(at + '/open', JSON.stringify({ size: blob.size, sha256: print })))
    if (!o.done) {
      let sent = 0
      for (let n = 1, from = 0; from < blob.size; n++, from += o.part) {
        const piece = blob.slice(from, from + o.part)
        if (!o.have.includes(n)) await insist(() => put(`${at}/parts/${n}`, piece, (v) => step(sent + v)))
        sent += piece.size
        step(sent)
      }
      await insist(() => call(at + '/close', '{}'))
    }
  }
  return named(print)
}
