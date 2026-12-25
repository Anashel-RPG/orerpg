// Offline atlas. Trusted destinations come from the checked-in index. A dropped
// file can never supply a link, a CSS selector, executable code or a frame URL.
import { ico } from '../icons.js'
import { maps } from '../../engine/atlas.mjs'
import { fr } from '../french.js'
import { packageFiles, unpack } from './import.js'
import { host, piece, served, refused } from '../host.js'
import { t } from '../french.js'
import { safe } from '../table/effects.js'
import { mine } from './mine.js'
import { library } from './library.js'
import { account, line, nothing, search, tabs } from './shelves.js'
import { act, form, linked, read, waiting } from './share.js'
const tr = (a, b) => (fr ? a : b)
export const records = EXTRA.gallery.map((r) => (fr ? r : { ...r, ...r.en }))
export const indexOfMap = (m) => records.findIndex((r) => !r.gone && (r.main === m || r.signature === maps[m]?.signature))
const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16M13 5l7 7-7 7"/></svg>'
const logo =
  '<svg viewBox="0 0 48 48" aria-hidden="true"><g stroke-width="1.15"><circle cx="24" cy="24" r="18"/><ellipse cx="24" cy="24" rx="10" ry="22" transform="rotate(42 24 24)"/><ellipse cx="24" cy="24" rx="10" ry="22" transform="rotate(-42 24 24)"/><path d="m24 10 2 12 11 2-11 2-2 12-2-12-11-2 11-2Z" fill="currentColor"/></g></svg>'
const close =
  '<button type="button" data-act="close" class="exitAtlas" aria-label="' +
  tr('Fermer', 'Close') +
  '">' +
  ico('close') +
  '</button>'
const getBoard = (r) => r.main ?? maps.findIndex((m) => m.signature === r.signature)
const userBoards = () =>
  maps.flatMap((v, i) =>
    i >= 4 && indexOfMap(i) < 0
      ? [
          {
            title: v.title,
            signature: v.signature,
            main: i,
            grid: v.size,
            thumb: v.source,
            group: 'imports',
            by: tr('Importation', 'Imported'),
            zones: v.areas.length,
          },
        ]
      : [],
  )
export function previews(active) {
  return [...records, ...userBoards()]
    .map((r, i) => {
      if (r.gone) return ''
      const m = getBoard(r),
        cmd = m >= 0 ? 'map' + m : 'kit' + i
      const bg = r.key ? '--preview-' + i : '--art-' + maps[m].image
      const label = !fr && m >= 0 && m < 4 ? maps[m].name : m === 0 ? 'Labyrinthe' : r.title
      return (
        '<button data-custom data-do="' +
        cmd +
        '" class="atlasTile' +
        (m < 0 ? ' appended' : '') +
        '" aria-pressed="' +
        (active === m) +
        '"><i style="background:var(' +
        bg +
        ') ' +
        (maps[m]?.crop || 'center / cover') +
        '"></i><span>' +
        safe(label) +
        '</span></button>'
      )
    })
    .join('')
}
export function collection({ current, choose, add, flash, draw: make, refresh }) {
  const sheet = document.getElementById('collection')
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.orrery,.zip,.uvtt,.dd2vtt,.df2vtt,application/json,application/zip'
  input.multiple = true
  input.hidden = true
  document.body.append(input)
  document.documentElement.style.setProperty('--atlas-ground', 'url("' + records[0].thumb + '")')
  const browse = () => input.click()
  let pos = 0,
    detail = -1
  let pool = records.slice(),
    active = 0,
    shelf = 'ore',
    words = ''
  // Where the maps of an account are, and the library. A page opened as a plain file has neither, and keeps one shelf.
  const own = served ? mine({ flash, keep, drop, changed: () => sheet.open && detail < 0 && draw(), moved }) : null
  const shared = served ? library({ changed: () => sheet.open && detail < 0 && shelf === 'library' && draw() }) : null
  for (const [i, r] of records.entries()) {
    document.body.style.setProperty('--preview-' + i, 'url("' + r.thumb + '")')
    document.body.style.setProperty('--places-' + i, 'url("' + r.areasImage + '")')
  }
  // All selection paths converge here, so the first opened board keeps its state.
  async function commit(file) {
    const p = await unpack(file)
    const builtin = records.find((r) => r.signature === p.signature)
    const old = builtin?.main ?? maps.findIndex((m) => m.id === p.id)
    if (old >= 0) {
      URL.revokeObjectURL(p.source)
      if (builtin?.main === undefined && maps[old].signature !== p.signature)
        throw Error('Map ID in use · increase its revision')
      return old
    }
    if (builtin) {
      p.name = p.title = builtin.title
      if (builtin.dungeon) p.dungeon = builtin.dungeon
    }
    return add(p)
  }
  let queue = Promise.resolve()
  function serial(work) {
    queue = queue.then(work).catch((e) => flash(e.message || 'Could not load this map'))
    return queue
  }
  const select = (i) => open([...records, ...userBoards()][i])
  function open(r) {
    if (!r) return
    return serial(async () => {
      let m = getBoard(r)
      if (m < 0) {
        const text = r.id
          ? ''
          : r.url
          ? await fetch(r.url).then((q) => {
              if (!q.ok) throw refused(q.status, q.status === 404 ? { error: 'NOT_FOUND' } : {})
              return q.text()
            })
          : await piece('pack-' + r.key, 'text')
        m = await commit(r.id ? await shared.file(r) : new File([text], r.key + '.orrery'))
      }
      if (sheet.open) sheet.close()
      choose(m, true)
    })
  }
  function receive(files) {
    if (!files.length) return
    const plan = files.find((f) => /\.(uvtt|dd2vtt|df2vtt)$/i.test(f.name))
    if (plan) {
      make(plan)
      return
    }
    return serial(async () => {
      const valid = new Set(),
        problems = []
      for (const f of files) {
        try {
          for await (const entry of packageFiles(f)) {
            try {
              const m = await commit(entry)
              valid.add(m)
              // A map that a person brings to the hosted table is saved in their account.
              if (own?.on() && maps[m].bitmap && indexOfMap(m) < 0) own.save(maps[m], entry)
            } catch (e) {
              problems.push(e.message)
            }
          }
        } catch (e) {
          problems.push(e.message)
        }
      }
      if (valid.size) {
        const m = valid.values().next().value
        choose(m)
        if (valid.size > 1) show()
        const msg =
          valid.size === 1
            ? tr('Carte ouverte · ', 'Map open · ') + maps[m].title
            : valid.size + tr(' cartes prêtes', ' maps ready')
        announce(
          msg + (problems.length ? ' · ' + problems.length + tr(' fichier(s) à vérifier', ' invalid file(s)') : ''),
        )
      } else if (problems.length) flash(problems[0])
    })
  }
  function announce(msg) {
    if (!sheet.open) {
      flash(msg)
      return
    }
    const note = sheet.querySelector('.readingHint')
    if (note) note.textContent = msg
  }
  input.onchange = () => {
    const files = Array.from(input.files)
    input.value = ''
    if (files.length) {
      if (sheet.open) sheet.close()
      receive(files)
    }
  }
  let level = 0
  const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes('Files')
  const dropZone = document.createElement('div')
  dropZone.id = 'dropMap'
  dropZone.hidden = true
  dropZone.innerHTML =
    '<strong>' +
    tr('Déposez vos cartes ici', 'Drop maps here') +
    '</strong><span>.orrery · .zip · .uvtt · .dd2vtt &nbsp; / &nbsp; ' +
    tr('Ouverture en privé', 'Private preview') +
    '</span>'
  document.body.append(dropZone)
  const clearDrop = () => {
    level = 0
    dropZone.hidden = true
  }
  document.addEventListener('dragenter', (e) => {
    if (!hasFiles(e)) return
    e.preventDefault()
    level++
    const modal = document.querySelector('dialog[open]')
    if (modal && modal !== sheet) modal.close()
    const owner = sheet.open ? sheet : document.body
    if (dropZone.parentNode !== owner) owner.append(dropZone)
    dropZone.hidden = false
  })
  document.addEventListener('dragover', (e) => {
    if (hasFiles(e)) {
      e.preventDefault()
      e.dataTransfer.dropEffect = 'copy'
    }
  })
  document.addEventListener('dragleave', () => {
    if (--level <= 0) clearDrop()
  })
  window.addEventListener('blur', clearDrop)
  document.addEventListener('dragend', clearDrop)
  document.addEventListener('drop', (e) => {
    clearDrop()
    e.preventDefault()
    const files = Array.from(e.dataTransfer?.files || [])
    if (!files.length) return
    if (sheet.open) sheet.close()
    receive(files)
  })
  // How much of a map has arrived, on its card, without drawing the others again.
  function moved(signature) {
    const i = pool.findIndex((r) => r.signature === signature),
      el = sheet.open && sheet.querySelector(`.vista[data-i="${i}"] small`)
    if (!el || shelf !== 'mine') return
    el.firstChild.data = own.state(pool[i])
    el.style.setProperty('--part', own.part(pool[i]) ?? 1)
  }
  function badge(r, live) {
    const now = shelf === 'mine' && own?.state(r)
    if (now) return `<small ${own.part(r) === null ? '' : `class="going" style="--part:${own.part(r)}"`}>${now}</small>`
    return live ? '<small>' + tr('Sur ma table', 'On my table') + '</small>' : ''
  }
  const maker = (r) => (shelf === 'ore' || !r.by || r.group === 'imports' ? '' : `<em>${t('by')} ${safe(r.by)}${r.licence ? ', ' + safe(r.licence) : ''}</em>`)
  function card(r, i) {
    const live = active === getBoard(r)
    return `<article class="atlasCard${live ? ' current' : ''}">
   <button data-act="open" data-i="${i}" class="vista" aria-label="${tr('Ouvrir', 'Open')} · ${safe(r.title)}" aria-current="${live}">
    <img draggable="false" src="${r.thumb}" alt="">
    ${badge(r, live)}
    <span class="legend"><strong>${safe(r.title)}</strong>${maker(r)}</span>${arrow}
   </button>
   <button data-act="details" class="plateInfo" data-i="${i}" aria-label="${safe(r.title)} · ${tr('Détails et modèle', 'Details & template')}" title="${tr('Détails et modèle', 'Details & template')}"><span>i</span></button></article>`
  }
  function listed() {
    if (!served) return [...records, ...userBoards()]
    if (shelf === 'ore') return records.filter((r) => !r.gone && r.group !== 'imports')
    if (shelf === 'library') return shared.list(words)
    return [...records.filter((r) => !r.gone && r.group === 'imports'), ...userBoards()].reverse()
  }
  function shown() {
    if (pool.length) return `<div class="atlasGrid">${pool.map(card).join('')}</div>`
    if (shelf === 'mine') return nothing('No map here yet', 'Import a map file, or drop it on the table.')
    const now = shared?.state()
    if (now === 'closed')
      return nothing('Maps that people share', 'The list comes from orerpg.com when you ask for it.', `<button class="openBoard" data-act="see">${t('See the library')}</button>`)
    if (now === 'loading') return nothing('The library is opening', '')
    if (now === 'failed') return nothing('The library did not open', shared.said(), `<button class="openBoard" data-act="see">${t('Try again')}</button>`)
    return words ? nothing('No map has this title or this name', '') : nothing('The library is empty', '')
  }
  const count = () =>
    shelf === 'ore' || (shelf === 'library' && shared.state() !== 'open') ? '' : line(shelf, pool.length, { on: own.on(), most: own.most() })
  function draw() {
    detail = -1
    pool = listed()
    const typing = sheet.contains(document.activeElement) && document.activeElement.className === 'find'
    if (typing) {
      // The person goes on writing: only the maps under the field change.
      sheet.querySelector('.atlasScroll').innerHTML = shown()
      sheet.querySelector('.shelfLine').textContent = count()
      return
    }
    sheet.innerHTML = `<div class="atlasIndex">
   <header class="${served ? 'withShelves' : ''}"><div class="atlasIdentity">${logo}<div><h1 id="catalog-title">${tr('Atlas des cartes', 'Map atlas')}</h1></div></div>
   ${served ? tabs(shelf) : ''}${served && shelf === 'library' ? search(words) : ''}${own?.hosted() ? account() : ''}
   <button class="addPack" data-act="import">${ico('plus')} ${tr('Importer', 'Import')}</button>${close}</header>
   ${served && shelf !== 'ore' ? `<p class="shelfLine">${count()}</p>` : ''}
   <div class="atlasScroll">${shown()}</div>
   <div class="atlasHint"><span class="readingHint" role="status"></span></div>
  </div>`
  }
  function show(which) {
    if (typeof which === 'string' && served) shelf = which
    active = current()
    if (shelf === 'library' && own.hosted() && shared.state() === 'closed') shared.load()
    draw()
    if (!sheet.open) sheet.showModal()
    sheet.querySelector('.atlasScroll').tabIndex = 0
    const scroll = sheet.querySelector('.atlasScroll')
    scroll.focus({ preventScroll: true })
    scroll.scrollTop = pos
  }
  // The right side of a map's own page: what one may do with it, on this shelf.
  function acts(r, i) {
    const go = `<button data-act="open" data-i="${i}" class="openBoard">${ico('map')} ${tr('Ouvrir sur ma table', 'Open on my table')}</button>`,
      head = (text) => `<h1 id="catalog-title">${safe(r.title)}</h1><p>${text}</p>`,
      said = '<p class="shareSaid" role="status"></p>'
    if (r.id)
      return (
        head(`${t('by')} ${safe(r.by)}`) +
        `<p>${safe(r.rights)}</p>${go}<div class="acts">${own.on() ? act('take', 'Keep in my maps') : ''}<a class="plainAct" target="_blank" rel="noopener" href="${own.hosted() ? '' : 'https://orerpg.com'}/report?map=${r.id}">${t('Report this map')}</a></div>${said}`
      )
    if (shelf !== 'mine' || !own.on() || !r.key)
      return head(safe(own?.why(r) ? t(own.why(r)) : r.summary || tr('Cette carte est disponible dans cette séance.', 'Available for this session.'))) + go
    const s = own.shareOf(r)
    if (s) return linked(r, s, go)
    const kept = r.by ? `${t('by')} ${safe(r.by)}</p><p>${safe(r.rights || '')}` : t('Only you can open it')
    return head(kept) + go + `<div class="acts">${own.sharing() && !r.by ? act('share', 'Share') : ''}${act('remove', 'Remove the map')}</div>${said}`
  }
  function details(i, side) {
    const r = pool[i]
    if (!r) return
    pos = sheet.querySelector('.atlasScroll')?.scrollTop || 0
    detail = i
    sheet.innerHTML = `<div class="atlasIndex">
    <header><button data-act="back" class="goBack">${ico('back')} ${shelf === 'mine' ? t('My maps') : shelf === 'library' ? t('Library') : tr('Atlas', 'Atlas')}</button>${close}</header>
    <div class="atlasScroll"><div class="atlasDetail">
    <figure><img src="${r.thumb}" alt=""></figure>
    <section>${side || acts(r, i)}</section></div></div></div>`
    sheet.querySelector('.goBack').focus()
  }
  const told = (text) => {
    const el = sheet.querySelector('.shareSaid')
    if (el) el.textContent = t(text)
  }
  // One act of a map's own page. What goes wrong is said there, and nothing changes.
  async function does(what, el) {
    const r = pool[detail],
      s = own.shareOf(r)
    if (what === 'share' || what === 'offer') return details(detail, form(r, { wish: what === 'offer' ? 'library' : 'link', by: s?.by, licences: own.licences() }))
    if (what === 'copy') {
      const field = sheet.querySelector('.linkLine input')
      field.select()
      await navigator.clipboard.writeText(field.value)
      return told('The link is copied')
    }
    // Two acts cannot be undone: the first press asks, the second one does it.
    if ((what === 'remove' || what === 'unshare') && !el.dataset.sure) {
      el.dataset.sure = 1
      el.textContent = t(what === 'remove' ? 'Remove it for good' : 'Close it for good')
      return told(what === 'unshare' ? 'The link and its copy are erased. A new share makes a new link.' : s ? 'This also closes its link.' : 'The map leaves your account.')
    }
    el.disabled = true
    try {
      if (what === 'take') {
        const o = await own.keepShared(r.id, r)
        return told(o.again ? 'It is already in My maps' : 'It is in My maps')
      }
      if (what === 'remove') {
        await own.remove(r)
        return show('mine')
      }
      await own.change(s, what === 'unshare' ? 'remove' : 'link')
      details(detail)
    } finally {
      el.disabled = false
    }
  }
  let once = '',
    asked = ''
  sheet.addEventListener('submit', async (e) => {
    e.preventDefault()
    const f = e.target,
      button = f.querySelector('[type=submit]'),
      r = pool[detail],
      i = detail
    if (button.disabled) return
    button.disabled = true
    try {
      const given = read(f)
      // The number of a lost request serves the same map and the same choice only.
      if (asked !== (asked = JSON.stringify([r.key, given]))) once = ''
      once ||= Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, '0')).join('')
      told(waiting())
      await own.share(r, given, once)
      once = ''
      if (sheet.open && detail === i && pool[i] === r) details(i)
      else flash('The link is ready in My maps')
    } catch (x) {
      if (!x.lost) once = ''
      if (sheet.open && detail === i) told(x.message)
      else flash(x.message)
    }
    button.disabled = false
  })
  sheet.addEventListener('input', (e) => {
    if (e.target.className === 'find') {
      words = e.target.value
      draw()
    }
    if (e.target.name === 'wish') sheet.querySelector('.licence').hidden = e.target.value !== 'library'
  })
  sheet.addEventListener('change', (e) => e.stopPropagation())
  sheet.addEventListener('cancel', (e) => {
    if (detail >= 0) {
      e.preventDefault()
      show()
    }
  })
  sheet.onclick = (e) => {
    const el = e.target.closest('button')
    if (!el) return
    const { act, i } = el.dataset
    if (act === 'close') {
      pos = sheet.querySelector('.atlasScroll')?.scrollTop ?? pos
      sheet.close()
    }
    if (act === 'back') show()
    if (act === 'shelf') {
      pos = 0
      show(el.dataset.shelf)
    }
    if (act === 'see') shared.load()
    if (act === 'info') details(detail)
    if (['share', 'offer', 'copy', 'remove', 'unshare', 'unlist', 'take'].includes(act)) does(act, el).catch((x) => told(x.message))
    if (act === 'import') browse()
    if (act === 'open') {
      pos = sheet.querySelector('.atlasScroll')?.scrollTop ?? pos
      open(pool[+i])
    }
    if (act === 'details') details(+i)
  }
  // Maps made on this computer join the atlas. Their pictures load when one opens them.
  function keep(r) {
    const opens = () => open(records.find((q) => q.key === r.key && !q.gone))
    if (records.some((q) => q.key === r.key && !q.gone)) return opens
    const i = records.length
    records[i] = {
      ...r,
      areasImage: r.thumb,
      signature: r.signature ?? r.print,
      group: 'imports',
    }
    document.body.style.setProperty('--preview-' + i, 'url("' + r.thumb + '")')
    document.body.style.setProperty('--places-' + i, 'url("' + r.thumb + '")')
    refresh()
    if (sheet.open && detail < 0) draw()
    return opens
  }
  // A map that left the account leaves the atlas. Its board, when it is on the table, stays until the page closes.
  function drop(r) {
    const i = records.findIndex((q) => q.key === r.key && !q.gone)
    if (i >= 0) records[i] = { ...records[i], gone: true }
    refresh()
  }
  // What an address asks for: the map of a link or of the library, or one's own shelf.
  function arrive(asked) {
    const map = asked.get('map')
    if (asked.get('atlas') === 'mine') own.started.then(() => show('mine'))
    if (!map) return
    return serial(async () => {
      if (/^m-[0-9a-f]{12}$/.test(map)) {
        await shared.load()
        const r = shared.find(map)
        if (!r) throw refused(404, { error: 'NOT_FOUND' })
        choose(await commit(await shared.file(r)), true)
      } else if (/^[\w-]{22}$/.test(map)) choose(await commit((await shared.linked(map)).file), true)
      else throw refused(404, { error: 'NOT_FOUND' })
    })
  }
  host().then((h) => h?.library.forEach(keep))
  return { show, select, browse, keep, arrive }
}
