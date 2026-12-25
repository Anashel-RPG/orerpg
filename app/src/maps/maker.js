// A map file from another program becomes a living map here, on this computer. One asks, sees the price, then plays on while it is made.
import { t, fr } from '../french.js'
import { served, host, again, call, follow, connect } from '../host.js'
import { safe } from '../table/effects.js'
import { progress } from './progress.js'
// A button that needs the key first asks for it, then becomes what it was.
export async function join(b, name, flash) {
  b.disabled = true
  b.textContent = t('Waiting for OpenRouter')
  let ok = false
  try {
    ok = await connect()
  } catch (x) {
    flash(x.message)
  }
  b.disabled = false
  if (ok) b.removeAttribute('data-join')
  b.textContent = t(ok ? name : 'Connect OpenRouter')
}
export function maker({ flash, ready }) {
  const page = document.getElementById('makeMap')
  let file = null,
    busy = false
  const money = (v) => (fr ? v.toFixed(2).replace('.', ',') + ' $ US' : 'US$' + v.toFixed(2))
  const range = ([a, b]) => (fr ? money(a).replace(' $ US', '') + ' à ' + money(b) : money(a) + ' to ' + b.toFixed(2))
  const seen = progress({ price: money })
  async function watch(id, title, image) {
    busy = true
    seen.begin(title, image)
    try {
      const r = await follow(id, seen.show)
      // A room that waits belongs to the assistant that asked for it.
      if (r.bare) seen.clear()
      else seen.end({ state: 'done', part: 1, title: r.title }, ready(r))
    } catch (e) {
      seen.end({ state: 'failed', error: e.message })
      flash(t('The map stopped.') + ' ' + t(e.message))
    }
    busy = false
    again()
  }
  async function receive(f) {
    if (!served) {
      flash('Start OreRPG with its local server to turn this file into a map.')
      return
    }
    if (busy) {
      flash('A map is already being made.')
      return
    }
    const h = await again()
    if (!h) {
      flash('The server has stopped.')
      return
    }
    if (h.hosted && h.online?.paid !== true) {
      flash('Painting with AI is for paid accounts. They are not open yet.')
      return
    }
    if (!h.tools) {
      flash('This computer cannot make maps yet. Run: npm run setup')
      return
    }
    let v, size
    try {
      v = JSON.parse(await f.text())
      size = [v.resolution.map_size.x, v.resolution.map_size.y]
      if (typeof v.image !== 'string' || !v.image || !Array.isArray(v.line_of_sight) || !Array.isArray(v.portals))
        throw 0
    } catch {
      flash('This is not a Universal VTT file with its picture inside.')
      return
    }
    const [a, b] = size,
      long = Math.max(a, b),
      short = Math.min(a, b)
    if (!size.every(Number.isInteger) || short < 8 || a > 64 || b > 54 || long > 3 * short) {
      flash('This map must be 8 × 8 to 64 × 54 whole squares, and at most three times longer than wide.')
      return
    }
    file = f
    const title =
      f.name
        .replace(/\.[^.]+$/, '')
        .replace(/[^\p{L}\p{Nd} ’'.-]+/gu, ' ')
        .trim()
        .slice(0, 42) || t('New map')
    const image = /^[A-Za-z0-9+/=\s]+$/.test(v.image)
      ? 'data:image/' +
        (v.image.startsWith('/9j') ? 'jpeg' : v.image.startsWith('UklG') ? 'webp' : 'png') +
        ';base64,' +
        v.image
      : ''
    page.innerHTML = `<form method="dialog"><h1>${t('New map')}</h1><img alt="" src="${image}">
  <label>${t('Name')}<input name="title" maxlength="42" autocomplete="off" value="${safe(title)}"></label>
  <p>${size[0]} × ${size[1]} ${fr ? 'cases' : 'squares'} · ${v.portals.length} ${fr ? 'ouvertures' : 'openings'}</p>
  <p><strong>${range(h.price.map)}</strong> · ${fr ? 'environ 10 minutes' : 'about 10 minutes'}</p>
  <footer><button class="outline" value="no">${t('Cancel')}</button><button class="send" value="yes" ${h.portraits ? '' : 'data-join'}>${t(h.portraits ? 'Create the map' : 'Connect OpenRouter')}</button></footer></form>`
    page.returnValue = ''
    page.showModal()
    page.querySelector('[value=yes]').focus()
  }
  page.addEventListener('click', (e) => {
    const b = e.target.closest('[data-join]')
    if (!b) return
    e.preventDefault()
    join(b, 'Create the map', flash)
  })
  page.addEventListener('close', async () => {
    const title = page.querySelector('input')?.value.trim(),
      image = page.querySelector('img')?.getAttribute('src'),
      f = file
    file = null
    page.innerHTML = ''
    if (page.returnValue !== 'yes' || !f) return
    try {
      const j = await call(
        '/api/maps?title=' + encodeURIComponent(title || t('New map')),
        f,
        'application/octet-stream',
      )
      watch(j.id, title || t('New map'), image)
    } catch (e) {
      flash(e.message)
    }
  })
  host().then((h) => {
    if (h?.running) watch(h.running.id, h.running.title)
  })
  return { receive, mount: seen.mount, close: seen.close }
}
