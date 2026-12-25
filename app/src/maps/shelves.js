// The three shelves of the atlas: the maps of OreRPG, one's own, and the library.
import { t } from '../french.js'
import { safe } from '../table/effects.js'
import { fill } from './mine.js'
const SHELVES = [
  ['ore', 'OreRPG'],
  ['mine', 'My maps'],
  ['library', 'Library'],
]
export const tabs = (on) =>
  `<nav class="shelves" aria-label="${t('Shelves')}">${SHELVES.map(([id, name]) => `<button data-act="shelf" data-shelf="${id}" ${id === on ? 'aria-current="page"' : ''}>${t(name)}</button>`).join('')}</nav>`
export const search = (words) => `<input class="find" type="search" placeholder="${t('Title or name')}" aria-label="${t('Title or name')}" maxlength="60" value="${safe(words)}">`
export const account = () => `<a class="toAccount" href="/account">${t('Account')}</a>`
export function line(shelf, n, { on, most }) {
  if (shelf === 'mine') return on ? fill(n === 1 ? '{n} of {of} maps' : '{n} of {of} maps, the newest first', { n, of: most }) : fill(n === 1 ? '{n} map' : '{n} maps, the newest first', { n })
  return fill(n === 1 ? '{n} map' : '{n} maps, the newest first', { n })
}
export const nothing = (title, text, button = '') => `<div class="noMaps"><h2>${t(title)}</h2>${text ? `<p>${t(text)}</p>` : ''}${button}</div>`
