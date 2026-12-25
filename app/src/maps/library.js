// The library: the maps that people offered to everybody. Its list and its files are data, checked before they are used.
import { t } from '../french.js'
import { call, host, refused } from '../host.js'
import { printOf } from './send.js'
const text = (v, n) => typeof v === 'string' && v.length > 0 && v.length <= n
const FILE = /^library\/m-[0-9a-f]{12}-[0-9a-f]{16}\.(orrery|jpg)$/
export function shaped(o) {
  if (!Array.isArray(o?.maps)) throw Error('The library cannot be read.')
  return o.maps
    .filter(
      (m) =>
        /^m-[0-9a-f]{12}$/.test(m?.id) &&
        text(m.title, 60) &&
        text(m.by, 60) &&
        text(m.rights, 400) &&
        typeof m.licence === 'string' &&
        FILE.test(m.file) &&
        FILE.test(m.picture) &&
        /^[0-9a-f]{64}$/.test(m.signature) &&
        Array.isArray(m.grid) &&
        m.grid.length === 2 &&
        m.grid.every((n) => Number.isInteger(n) && n > 0 && n <= 200),
    )
    .map((m) => ({ id: m.id, title: m.title, by: m.by, rights: m.rights, licence: m.licence.slice(0, 20), grid: m.grid, zones: Number(m.zones) || 0, signature: m.signature, url: '/' + m.file, thumb: '/' + m.picture }))
}
async function read(path) {
  let r
  try {
    r = await fetch(path)
  } catch {
    throw Error('The connection was lost. Try again.')
  }
  if (!r.ok) throw refused(r.status, r.status === 404 ? { error: 'NOT_FOUND' } : await r.json().catch(() => ({})))
  return r
}
// A map file is used only when it is the one that its card names.
async function whole(path, print) {
  const bytes = await (await read(path)).arrayBuffer()
  if ((await printOf(bytes)) !== print) throw Error('This file is not the one that was shared.')
  return new File([bytes], 'shared.orrery')
}
export function library({ changed }) {
  let list = null,
    state = 'closed',
    said = '',
    asked = null
  async function load() {
    if (asked) return asked
    state = 'loading'
    changed()
    asked = (async () => {
      const h = await host(),
        o = h?.hosted ? await (await read('/library.json')).json().catch(() => null) : await call('/api/library')
      list = shaped(o)
      state = 'open'
    })()
      .catch((e) => {
        state = 'failed'
        said = e.word === 'NOT_FOUND' ? ((list = []), (state = 'open'), '') : e.message
      })
      .finally(() => {
        asked = null
        changed()
      })
    return asked
  }
  return {
    load,
    state: () => state,
    said: () => said,
    find: (id) => list?.find((m) => m.id === id),
    list(words = '') {
      const w = words.trim().toLocaleLowerCase()
      return (list || []).filter((m) => !w || (m.title + ' ' + m.by).toLocaleLowerCase().includes(w))
    },
    file: (r) => whole(r.url, r.signature),
    // What a link opens: its card first, then the file that the card names.
    async linked(code) {
      const c = await (await read(`/m/${code}/card.json`)).json()
      if (!text(c?.title, 60) || !text(c.by, 60) || !/^[0-9a-f]{64}$/.test(c.signature)) throw Error('Unsupported map format')
      return { card: { title: c.title, by: c.by, rights: String(c.rights || ''), grid: c.grid, zones: c.zones, signature: c.signature }, file: await whole(`/m/${code}/map.orrery`, c.signature) }
    },
  }
}
export const seeing = () => t('See the library')
