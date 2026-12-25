import { mineralDice } from './mineral.js'
import { localise, t, fr } from '../french.js'
import { ico } from '../icons.js'
// One tray per window. No roll is written to the board, a network or local storage.
const sides = [4, 6, 8, 10, 12, 20, 100]
function die(n) {
  const a = new Uint32Array(1),
    limit = 2 ** 32 - (2 ** 32 % n)
  do {
    crypto.getRandomValues(a)
  } while (a[0] >= limit)
  return 1 + (a[0] % n)
}
export function dice(doc) {
  const tray = doc.createElement('dialog')
  tray.id = 'diceTray'
  tray.setAttribute('aria-label', 'Dice tray')
  tray.style.setProperty('--painting', 'url(' + EXTRA.pages['dice-art'] + ')')
  doc.body.append(tray)
  tray.innerHTML = `<button class="dieSurface" data-cmd="toss" aria-label="Roll the dice"><span class="zodiac"></span><canvas></canvas><span class="dieCaption"></span></button><div class="rollPanel"><div class="diceBanner"><div><h2>Dice tray</h2></div><button data-cmd="exit" aria-label="Close dice tray">${ico('close')}</button></div>
 <div class="diceBody">
 <div class="diceKinds">${sides.map((n) => '<button data-die="' + n + '">d' + n + '</button>').join('')}</div>
 <div class="diceOptions">${['Dice', 'Modifier'].map((k, i) => '<div class="diceSetting"><label for="diceVal' + i + '">' + k + '</label><div><button aria-label="Decrease ' + k + '" data-delta="-1" data-slot="' + i + '">−</button><input type="number" step="1" id="diceVal' + i + '" inputmode="' + (i ? 'text' : 'numeric') + '" value="' + (i ? 0 : 1) + '"><button aria-label="Increase ' + k + '" data-delta="1" data-slot="' + i + '">+</button></div></div>').join('')}</div>
 <button class="rollNow" data-cmd="roll"></button><div class="rollResponse" aria-live="polite"></div>
 <div class="diceLast"><span>Recent rolls</span><button data-cmd="clear">Clear</button></div>
 <ol class="diceLog"></ol></div></div>`
  localise(tray)
  const one = (sel) => tray.querySelector(sel),
    fields = [one('#diceVal0'), one('#diceVal1')]
  const roll = one('.rollNow'),
    response = one('.rollResponse'),
    log = one('ol')
  const surface = one('.dieSurface'),
    caption = one('.dieCaption'),
    minerals = mineralDice(one('canvas'))
  let pick = 20
  function preview() {
    minerals.select(pick)
    const n = +fields[0].value || 1
    minerals.preview(n)
    const shown = pick === 100 ? 3 : 6
    caption.textContent =
      n > shown
        ? fr
          ? 'Aperçu des ' + shown + ' premiers dés'
          : 'First ' + shown + ' rolls shown'
        : pick === 100
          ? t('Tens and units')
          : ''
  }
  const bounds = [
    [1, 100],
    [-999, 999],
  ]
  fields.forEach((e, i) => {
    ;[e.min, e.max] = bounds[i]
  })
  const notation = () =>
    fields[0].valueAsNumber +
    'd' +
    pick +
    (+fields[1].value ? (+fields[1].value > 0 ? ' + ' : ' − ') + Math.abs(+fields[1].value) : '')
  function update() {
    for (const b of tray.querySelectorAll('[data-die]')) b.setAttribute('aria-pressed', String(+b.dataset.die === pick))
    roll.disabled = fields.some(
      (field, i) =>
        !Number.isInteger(field.valueAsNumber) ||
        field.valueAsNumber < bounds[i][0] ||
        field.valueAsNumber > bounds[i][1],
    )
    roll.textContent = roll.disabled ? t('1–100 dice · modifier ±999') : t('Roll') + ' ' + notation()
    surface.disabled = roll.disabled
  }
  function clear() {
    log.innerHTML = '<li></li>'.repeat(3)
    response.innerHTML = ''
    preview()
  }
  function launch() {
    if (roll.disabled) return
    const values = Array.from({ length: +fields[0].value }, () => die(pick))
    const total = values.reduce((sum, v) => sum + v, +fields[1].value)
    const label = notation()
    minerals.toss(values, () => {
      surface.dataset.first = minerals.face
    })
    surface.dataset.values = values.join(',')
    response.innerHTML =
      '<div><b>' +
      label +
      '</b><span>' +
      (+fields[0].value > 1 || +fields[1].value ? values.join('  ·  ') : '') +
      '</span></div><strong>' +
      total +
      '</strong>'
    const item = doc.createElement('li')
    item.innerHTML =
      '<span>' +
      label +
      '</span><span>' +
      (+fields[0].value > 1 || +fields[1].value ? values.join(' · ') : '') +
      '</span><b>' +
      total +
      '</b>'
    log.prepend(item)
    while (log.children.length > 3) log.lastChild.remove()
  }
  tray.oninput = () => {
    update()
    preview()
  }
  tray.onkeydown = (e) => {
    if (e.key === 'Enter' && fields.includes(e.target)) {
      e.preventDefault()
      launch()
    }
  }
  tray.onclick = (e) => {
    if (e.target === tray) {
      const r = tray.getBoundingClientRect()
      if (e.clientX < r.x || e.clientY < r.y || e.clientX > r.right || e.clientY > r.bottom) tray.close()
      return
    }
    const button = e.target.closest('button')
    if (!button) return
    const { cmd, delta, slot, die } = button.dataset
    if (cmd === 'exit') {
      tray.close()
      return
    }
    if (cmd === 'roll' || cmd === 'toss') launch()
    if (cmd === 'clear') clear()
    if (die) {
      pick = +die
      preview()
    }
    if (delta) {
      const [a, b] = bounds[slot],
        field = fields[slot]
      field.value = Math.max(a, Math.min(b, Math.round(+field.value) + Number(delta)))
      preview()
    }
    update()
  }
  clear()
  update()
  return () => {
    if (!tray.open) {
      tray.showModal()
      minerals.refresh()
    }
  }
}
