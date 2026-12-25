// The maps of an account: what is saved, what is on its way, and who can open each one.
import { t } from '../french.js'
import { call, host, follow } from '../host.js'
import { send } from './send.js'
export const fill = (text, facts) => t(text).replace(/\{(\w+)\}/g, (_, k) => facts[k])
const STATES = { link: 'Shared by link', wait: 'Waiting for approval', public: 'In the library' }
const megabytes = (n) => Math.max(1, Math.round(n / 1024 ** 2))
const cut = (text) =>
  String(text)
    .replace(/ · r\d+$/, '')
    .replace(/[^\p{L}\p{Nd} ’'.-]/gu, ' ')
    .replace(/ +/g, ' ')
    .trim()
    .slice(0, 42) || t('Map')
// A small picture of the map, for its card.
const small = (bitmap) =>
  new Promise((ok) => {
    const c = document.createElement('canvas'),
      k = 640 / bitmap.width
    c.width = 640
    c.height = Math.round(bitmap.height * k)
    c.getContext('2d').drawImage(bitmap, 0, 0, c.width, c.height)
    c.toBlob(ok, 'image/jpeg', 0.82)
  })
export function mine({ flash, changed, moved, keep, drop }) {
  let can = null,
    shares = [],
    licences = [],
    queue = Promise.resolve()
  const saving = new Map(),
    failed = new Map()
  const on = () => can?.online?.table === true
  async function learnShares() {
    if (can?.online?.sharing !== true) return
    const o = await call('/api/shares')
    shares = o.shares
    licences = o.licences
  }
  const started = host().then(async (h) => {
    can = h
    if (h?.hosted) await learnShares().catch(() => {})
    changed()
  })
  const shareOf = (r) => shares.find((s) => s.map === r.key)
  // The words on the card. A map that is on its way says how much of it has arrived.
  function state(r) {
    const s = saving.get(r.signature)
    if (s) return fill('Saving, {n} of {of} MB', { n: Math.min(megabytes(s.sent), megabytes(s.size)), of: megabytes(s.size) })
    if (!on()) return ''
    if (failed.has(r.signature) || !r.key) return t('Not saved')
    return t(STATES[shareOf(r)?.state] || (r.by ? 'Kept from a share' : 'Private'))
  }
  function save(p, file) {
    if (!on() || saving.has(p.signature)) return
    const job = { sent: 0, size: file.size }
    saving.set(p.signature, job)
    failed.delete(p.signature)
    changed()
    queue = queue.then(async () => {
      try {
        const step = (n) => {
          job.sent = n
          moved(p.signature)
        }
        const card = {
          title: cut(p.title),
          wide: Math.round(p.size[0]),
          high: Math.round(p.size[1]),
          zones: p.areas.length,
          file: await send(file, step),
          picture: await send(await small(p.bitmap)),
        }
        const { key } = await call('/api/mine', JSON.stringify(card))
        saving.delete(p.signature)
        keep({ key, title: card.title, grid: p.size, zones: card.zones, signature: p.signature, url: `/maps/${key}.orrery`, thumb: `/maps/${key}.jpg` })
        flash('The map is saved in My maps')
      } catch (e) {
        saving.delete(p.signature)
        const full = e.word === 'FULL' && (e.why === 'maps' ? 'Your account holds 50 maps. This one stays on the table until you close it.' : 'Your account is full. This map stays on the table until you close it.')
        failed.set(p.signature, full || e.message)
        flash(full || e.message)
      }
      changed()
    })
  }
  return {
    started,
    on,
    state,
    save,
    shareOf,
    licences: () => licences,
    sharing: () => can?.online?.sharing === true,
    owner: () => can?.online?.owner === true,
    hosted: () => can?.hosted === true,
    why: (r) => failed.get(r.signature),
    part: (r) => {
      const s = saving.get(r.signature)
      return s ? s.sent / s.size : null
    },
    most: () => can?.space?.maps ?? 50,
    busy: () => saving.size > 0,
    async remove(r) {
      await call('/api/mine/' + r.key, null, undefined, {}, 'DELETE')
      shares = shares.filter((s) => s.map !== r.key)
      drop(r)
    },
    async keepShared(from, r) {
      const o = await call('/api/keep', JSON.stringify({ map: from }))
      if (!o.again || !shareOf({ key: o.key }))
        keep({ key: o.key, title: r.title, by: r.by, rights: r.rights, from, grid: r.grid, zones: r.zones, signature: r.signature, url: `/maps/${o.key}.orrery`, thumb: `/maps/${o.key}.jpg` })
      return o
    },
    // The machine writes a clean copy, which takes about a minute. `once` makes a second press the same request.
    async share(r, { wish, by, licence }, once, step) {
      const { id } = await call('/api/share', JSON.stringify({ map: r.key, wish, by, licence: wish === 'library' ? licence : '', rights: 'yes' }), undefined, { 'X-Once': once })
      await follow(id, step, 120)
      await learnShares()
      return shareOf(r)
    },
    async change(s, what) {
      await call('/api/shares/' + s.id, JSON.stringify({ what }))
      await learnShares()
    },
  }
}
