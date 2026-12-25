// The party of an account. This browser keeps a copy under the account's name, and the server has the last word:
// it refuses a save that did not see the one before it, and the page then asks which party to keep.
import { t } from '../french.js'
import { call, host, sleep } from '../host.js'
import { send } from '../maps/send.js'
const OWN = /^data:image\/(jpeg|webp|png);base64,/
export function saved({ key, state, take, first, draw, flash }) {
  let at = null, // where this account's copy is, once the server has said who we are
    version = 0,
    dirty = false,
    line = '',
    question = null,
    label = '',
    tag = '', // the account this page was opened for: the server refuses the save when another one signed in since
    running = null
  const text = () => JSON.stringify({ seats: state.seats, heroes: state.heroes })
  const local = (k) => {
    try {
      return JSON.parse(localStorage.getItem(k))
    } catch {
      return null
    }
  }
  function store() {
    try {
      localStorage.setItem(at, JSON.stringify({ version, dirty, party: JSON.parse(text()) }))
    } catch {
      flash('This browser has no room left to keep the party.')
    }
  }
  const say = (words) => {
    line = words
    draw()
  }
  function ask(words, yes, no) {
    question = { words, yes, no }
    say('')
    flash('Open the party to choose which one to keep')
  }
  // A picture of one's own goes up before the party that names it.
  async function portraits() {
    if (!state.heroes.some((h) => OWN.test(h.face))) return
    // Another account signed in since this page was opened: its pictures stay here.
    if ((await call('/api/status')).online?.tag !== tag) throw Object.assign(Error('Your session has ended. Sign in again.'), { word: 'SIGN_IN' })
    for (const h of state.heroes)
      if (OWN.test(h.face)) {
        const was = h.face,
          file = await send(await jpeg(was)),
          { id } = await call('/api/faces', JSON.stringify({ file, words: h.name }))
        if (h.face === was) h.face = 'm:' + id
      }
  }
  async function write() {
    for (let wait = 4; dirty && !question; ) {
      try {
        await portraits()
        const now = text(),
          r = await call('/api/party', JSON.stringify({ version, text: now, tag }), undefined, {}, 'PUT')
        version = r.version
        dirty = text() !== now
        store()
        if (!dirty) say(t('Saved to your account'))
      } catch (e) {
        if (e.word === 'CHANGED') return conflict()
        if (e.word === 'SIGN_IN' || e.word === 'CLOSED' || e.word === 'FULL') return say(t(e.message))
        say(t('Not saved yet, trying again'))
        await sleep(wait * 1000)
        wait = Math.min(60, wait * 2)
      }
    }
  }
  const go = () => (running ||= sleep(700).then(write).finally(() => { running = null; if (dirty && !question && [t('Saved to your account'), t('Saving…')].includes(line)) go() }))
  async function conflict() {
    const theirs = await call('/api/party').catch(() => null)
    if (!theirs) return say(t('Not saved yet, trying again'))
    ask(
      t('This party was changed on another computer.'),
      [t('Keep this one'), () => { version = theirs.version; dirty = true; store(); go() }],
      [t('Take the other one'), () => { version = theirs.version; dirty = false; take(JSON.parse(theirs.text)); store(); say(t('Saved to your account')) }],
    )
  }
  async function start() {
    const h = await host()
    if (h?.online?.table !== true) return
    label = h.online.label
    tag = h.online.tag
    if (!tag) return
    const mine = await call('/api/party').catch(() => null)
    if (!mine) return
    const copy = local((at = key + '.' + tag)),
      guest = local(key)
    version = mine.version
    if (copy?.dirty) {
      take(copy.party)
      dirty = true
      if (copy.version !== mine.version) return conflict()
      return go()
    }
    if (mine.text) {
      take(JSON.parse(mine.text))
      store()
      return say(t('Saved to your account'))
    }
    if (guest && !copy) {
      // The party of this browser belongs to nobody yet. Nothing leaves before the person says so.
      return ask(
        t('Save this party to {name}?').replace('{name}', label),
        [t('Save it'), () => { dirty = true; store(); try { localStorage.removeItem(key) } catch {} ; go() }],
        [t('Start another one'), () => { take(first()); store(); say('') }],
      )
    }
    store()
  }
  return {
    start,
    // True when the account keeps the party. The caller then leaves the browser's own copy alone.
    keep() {
      if (!at) return false
      if (question) return true
      dirty = true
      store()
      if (line !== t('Saving…')) say(t('Saving…'))
      go()
      return true
    },
    html: () =>
      question
        ? `<div class="kept asks" role="alert"><span>${esc(question.words)}</span><button class="outline" data-act="keepYes">${esc(question.yes[0])}</button><button class="outline" data-act="keepNo">${esc(question.no[0])}</button></div>`
        : `<span class="kept" role="status">${esc(line)}</span>`,
    answer(yes) {
      const q = question
      question = null
      q?.[yes ? 'yes' : 'no'][1]()
      draw()
    },
  }
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)
const jpeg = (url) =>
  new Promise((ok, no) => {
    const i = new Image()
    i.onload = () => {
      const c = document.createElement('canvas')
      c.width = c.height = 384
      c.getContext('2d').drawImage(i, 0, 0, 384, 384)
      c.toBlob((b) => (b ? ok(b) : no(Error('This picture cannot be read.'))), 'image/jpeg', 0.88)
    }
    i.onerror = () => no(Error('This picture cannot be read.'))
    i.src = url
  })
