// Offline atlas. Trusted destinations come from the checked-in index. A dropped
// file can never supply a link, a CSS selector, executable code or a frame URL.
import { ico } from '../icons.js'
import { maps } from '../../engine/atlas.mjs'
import { fr } from '../french.js'
import { packageFiles, unpack } from './import.js'
import { host, piece } from '../host.js'
const tr = (a, b) => (fr ? a : b)
export const records = EXTRA.gallery.map((r) => (fr ? r : { ...r, ...r.en }))
export const indexOfMap = (m) => records.findIndex((r) => r.main === m || r.signature === maps[m]?.signature)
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
        label +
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
    active = 0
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
  function select(i) {
    const r = pool[i]
    if (!r) return
    return serial(async () => {
      let m = getBoard(r)
      if (m < 0) {
        const text = r.url
          ? await fetch(r.url).then((q) => {
              if (!q.ok) throw Error('Could not load this map')
              return q.text()
            })
          : await piece('pack-' + r.key, 'text')
        m = await commit(new File([text], r.key + '.orrery'))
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
              valid.add(await commit(entry))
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
  function card(r, i) {
    const live = active === getBoard(r)
    return `<article class="atlasCard${live ? ' current' : ''}">
   <button data-act="open" data-i="${i}" class="vista" aria-label="${tr('Ouvrir', 'Open')} · ${r.title}" aria-current="${live}">
    <img draggable="false" src="${r.thumb}" alt="">
    ${live ? '<small>' + tr('Sur ma table', 'On my table') + '</small>' : ''}
    <span class="legend"><strong>${r.title}</strong></span>${arrow}
   </button>
   <button data-act="details" class="plateInfo" data-i="${i}" aria-label="${r.title} · ${tr('Détails et modèle', 'Details & template')}" title="${tr('Détails et modèle', 'Details & template')}"><span>i</span></button></article>`
  }
  function draw() {
    detail = -1
    sheet.innerHTML = `<div class="atlasIndex">
   <header><div class="atlasIdentity">${logo}<div><h1 id="catalog-title">${tr('Atlas des cartes', 'Map atlas')}</h1></div></div>
   <button class="addPack" data-act="import">${ico('plus')} ${tr('Importer', 'Import')}</button>${close}</header>
   <div class="atlasScroll"><div class="atlasGrid">${pool.map(card).join('')}</div></div>
   <div class="atlasHint"><span class="readingHint" role="status"></span></div>
  </div>`
  }
  function show() {
    active = current()
    pool = [...records, ...userBoards()]
    draw()
    if (!sheet.open) sheet.showModal()
    sheet.querySelector('.atlasScroll').tabIndex = 0
    const scroll = sheet.querySelector('.atlasScroll')
    scroll.focus({ preventScroll: true })
    scroll.scrollTop = pos
  }
  function details(i) {
    const r = pool[i]
    if (!r) return
    pos = sheet.querySelector('.atlasScroll')?.scrollTop || 0
    detail = i
    sheet.innerHTML = `<div class="atlasIndex">
    <header><button data-act="back" class="goBack">${ico('back')} ${tr('Atlas', 'Atlas')}</button>${close}</header>
    <div class="atlasScroll"><div class="atlasDetail">
    <figure><img src="${r.thumb}" alt=""></figure>
    <section><h1 id="catalog-title">${r.title}</h1><p>${r.summary || tr('Cette carte est disponible dans cette séance.', 'Available for this session.')}</p>
    <button data-act="open" data-i="${i}" class="openBoard">${ico('map')} ${tr('Ouvrir sur ma table', 'Open on my table')}</button></section></div></div></div>`
    sheet.querySelector('.goBack').focus()
  }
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
    if (act === 'import') browse()
    if (act === 'open') {
      pos = sheet.querySelector('.atlasScroll')?.scrollTop ?? pos
      select(+i)
    }
    if (act === 'details') details(+i)
  }
  // Maps made on this computer join the atlas. Their pictures load when one opens them.
  function keep(r) {
    const open = () => select(records.findIndex((q) => q.key === r.key))
    if (records.some((q) => q.key === r.key)) return open
    const i = records.length
    records[i] = {
      ...r,
      areasImage: r.thumb,
      group: 'imports',
      by: tr('Importation', 'Imported'),
    }
    document.body.style.setProperty('--preview-' + i, 'url("' + r.thumb + '")')
    document.body.style.setProperty('--places-' + i, 'url("' + r.thumb + '")')
    pool = [...records, ...userBoards()]
    refresh()
    if (sheet.open && detail < 0) draw()
    return open
  }
  host().then((h) => h?.library.forEach(keep))
  return { show, select, browse, keep }
}
