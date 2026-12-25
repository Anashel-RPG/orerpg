// The local server behind the page. Opened as a plain file, the page has no server and keeps every game feature.
export const served = typeof SERVED !== 'undefined' && SERVED
const HEAD = { 'X-Orrery': '1' }
// An error that says `lost` is a fault of the network: the same request may go again. Any other one is an answer.
// One word of the server, as a sentence. The page writes it in its own language.
const SAID = {
  BAD_REQUEST: 'This is not written as expected.',
  SIGN_IN: 'Your session has ended. Sign in again.',
  CLOSED: 'This is closed for now.',
  NOT_FOUND: 'This is not here any more.',
  CHANGED: 'This has changed since. Load the page again.',
  FULL: 'Your account is full.',
  TOO_LARGE: 'This file is too large.',
  WAIT: 'There were too many requests. Wait a little, then try again.',
  TRY_AGAIN: 'This did not work. Try again in a moment.',
}
export const refused = (code, o) =>
  Object.assign(Error(SAID[o.error] || o.error || 'The server refused.'), {
    code,
    word: o.error,
    why: o.why,
    lost: code > 501 && (!o.error || o.error === 'TRY_AGAIN'),
  })
export const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms))
export async function call(path, body, type = 'application/json', more = {}, method = 'POST') {
  let r
  try {
    r = await fetch(
      path,
      body === undefined
        ? { headers: HEAD }
        : { method, headers: { ...HEAD, 'Content-Type': type, ...more }, ...(body !== null && { body }) },
    )
  } catch {
    throw Object.assign(Error('The server has stopped.'), { lost: true })
  }
  const o = await r.json().catch(() => ({}))
  if (!r.ok) throw refused(r.status, o)
  return o
}
// What this computer can do: { portraits, maps, tools, price: { portrait, map }, faces: [...], library: [...] }
let asked
export const host = () => (asked ||= served ? call('/api/status').catch(() => null) : Promise.resolve(null))
export const again = () => {
  asked = null
  return host()
}
// The person signs in at OpenRouter in another tab. Resolves once this computer has the key, or after ten minutes without one.
export async function connect() {
  const tab = window.open('', '_blank') // opened within the click, or the browser blocks it
  try {
    const { url } = await call('/api/connect', '{}')
    if (tab) tab.location = url
    else location.href = url
  } catch (e) {
    tab?.close()
    throw e
  }
  for (let i = 0; i < 300; i++) {
    await new Promise((r) => setTimeout(r, 2000))
    if ((await again())?.portraits) return true
  }
  return false
}
// Tries again after a fault of the network, for `seconds` at most.
export async function insist(work, seconds = 120) {
  for (const end = Date.now() + seconds * 1000; ;) {
    try {
      return await work()
    } catch (e) {
      if (!e.lost || Date.now() > end) throw e
    }
    await new Promise((r) => setTimeout(r, 2000))
  }
}
// Follows one job until it ends. `step` receives its state at each answer.
export async function follow(id, step = () => {}, seconds = 0) {
  for (;;) {
    const j = await insist(() => call('/api/jobs/' + id), seconds)
    step(j)
    if (j.state === 'done') return j.result
    if (j.state === 'failed') throw Object.assign(Error(j.error), { failed: true })
    await new Promise((r) => setTimeout(r, 1500))
  }
}
// A large picture or a map kept beside the page, inside it or on the server.
export async function piece(id, type) {
  const tag = document.getElementById(id)
  if (tag) {
    if (type === 'text') return tag.textContent
    const s = atob(tag.textContent),
      v = new Uint8Array(s.length)
    for (let i = 0; i < v.length; i++) v[i] = s.charCodeAt(i)
    return new Blob([v], { type })
  }
  const r = await fetch(EXTRA.later[id])
  if (!r.ok) throw Error('Could not load this map')
  return type === 'text' ? r.text() : r.blob()
}
