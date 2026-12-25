// The two screens of a share: who can open the map, then the link.
import { t } from '../french.js'
import { safe } from '../table/effects.js'
import { fill } from './mine.js'
const NAME = 'orrery.name.1'
const known = () => {
  try {
    return localStorage.getItem(NAME) || ''
  } catch {
    return ''
  }
}
export function form(r, { by = known(), wish = 'link', licences }) {
  const choice = (value, title, more = '') =>
    `<label class="choice"><input type="radio" name="wish" value="${value}" ${wish === value ? 'checked' : ''}><span>${t(title)}${more ? `<em>${t(more)}</em>` : ''}</span></label>`
  return `<form class="shareForm"><h1 id="catalog-title">${safe(r.title)}</h1><p>${t('Who can open it')}</p>
  ${choice('link', 'Anyone with the link')}${choice('library', 'Everyone, in the library', 'After approval. The link works meanwhile.')}
  <label class="line">${t('Name shown with the map')}<input name="by" minlength="2" maxlength="42" autocomplete="nickname" required value="${safe(by)}"></label>
  <label class="line licence" ${wish === 'library' ? '' : 'hidden'}>${t('Licence')}<select name="licence">${licences.map((l) => `<option value="${safe(l)}">${safe(l)} · ${t(l.startsWith('CC0') ? 'Everyone may use it freely' : 'Everyone may use it with your name')}</option>`).join('')}</select></label>
  <label class="choice"><input type="checkbox" name="rights" required><span>${t('I made this map, or I have the right to share it')}</span></label>
  <div class="acts"><button class="openBoard" type="submit">${t('Share')}</button><button type="button" class="plainAct" data-act="info">${t('Cancel')}</button></div><p class="shareSaid" role="status"></p></form>`
}
export function read(f) {
  const v = new FormData(f),
    by = String(v.get('by')).trim()
  if (!/^[\p{L}\p{Nd} ’'.-]{2,42}$/u.test(by)) throw Error('Write the name with letters, figures and spaces.')
  try {
    localStorage.setItem(NAME, by)
  } catch {}
  return { wish: v.get('wish'), by, licence: v.get('licence') }
}
const TOLD = { link: 'Anyone with this link can open it', wait: 'Anyone with this link can open it. It waits for approval in the library.', public: 'It is in the library, and anyone with this link can open it' }
export function linked(r, s, open) {
  return `<h1 id="catalog-title">${safe(r.title)}</h1><p>${t(TOLD[s.state])}</p>
  ${s.link ? `<div class="linkLine"><input readonly aria-label="${t('Link')}" value="${safe(s.link)}"><button class="openBoard" data-act="copy">${t('Copy')}</button></div>` : ''}
  ${open}<div class="acts">${s.state === 'link' ? act('offer', 'Offer it to the library') : act('unlist', 'Take it out of the library')}${act('unshare', 'Close the link')}${act('remove', 'Remove the map')}</div><p class="shareSaid" role="status"></p>`
}
export const act = (name, label) => `<button type="button" class="plainAct" data-act="${name}">${t(label)}</button>`
export const waiting = (n) => fill('The clean copy is being written. This takes about a minute.', { n })
