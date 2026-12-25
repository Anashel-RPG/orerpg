import sections from '../../guide/sections.json'
import gm from '../../guide/chapters.json'
import player from '../../guide/player.json'
import creator from '../../guide/creator.json'
import { ico } from '../icons.js'
const library = [
  { fr: 'Guide du maître de jeu', en: 'Game Master’s Guide', chapters: gm },
  { fr: 'Livre du joueur', en: 'Player Book', chapters: player },
  { fr: 'Livre du créateur', en: 'Creator Book', chapters: creator },
]
export function guide(root, seat = false) {
  let volume = seat ? 1 : 0,
    chapters = library[volume].chapters
  const pages = [0, 0, 0]
  let index = 0,
    lang = new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'fr',
    large = false
  function draw() {
    const {
        picture,
        [lang]: [title, lead, ...parts],
      } = chapters[index],
      fr = lang === 'fr'
    const bookTitle = library[volume][lang],
      example = chapters[index].example
    const control = seat
      ? '<span>OreRPG</span>'
      : '<select id="volume" aria-label="' +
        (fr ? 'Choisir un livre' : 'Choose a book') +
        '">' +
        library
          .map((v, i) => '<option value="' + i + '" ' + (i === volume ? 'selected' : '') + '>' + v[lang] + '</option>')
          .join('') +
        '</select>'
    const { appendix, second, section, layout } = chapters[index],
      pins = chapters[index].pins[lang] || []
    const label = appendix ? (fr ? 'Annexe ' : 'Appendix ') + appendix : sections[volume][lang][section]
    root.dataset.layout = layout
    root.classList.toggle('annotated', !!pins.length)
    root.style.setProperty('--vellum', 'url(' + EXTRA.paper + ')')
    root.style.setProperty('--painting', 'url(' + EXTRA.pages[['zenith', 'lantern', 'maker'][volume]] + ')')
    root.dataset.volume = String(volume)
    const margins = ['gm', 'player', 'creator']
    root.style.setProperty('--margin', 'url(' + EXTRA.pages[margins[volume] + '-pencil'] + ')')
    const plate = (pic, markers, alt) =>
      '<button class="plate" data-page="enlarge" aria-expanded="false" aria-label="' +
      (fr ? 'Agrandir la vue' : 'Enlarge view') +
      '"><span class="exhibit"><img alt="' +
      alt +
      '" src="' +
      (EXTRA.pages[pic] || EXTRA.pages[lang + '/' + pic]) +
      '">' +
      markers.map(([x, y], i) => '<i style="left:' + x + '%;top:' + y + '%">' + (i + 1) + '</i>').join('') +
      '</span></button>'
    const image =
      plate(picture, pins, title) +
      (second
        ? plate(
            second,
            [],
            layout === 'duo' ? (fr ? 'Fenêtre du joueur' : 'Player window') : fr ? 'Contrechamp' : 'Reverse view',
          )
        : '')
    const heading =
      '<div class="folioHeading"><small>' +
      label +
      ' · ' +
      (index + 3) +
      ' / ' +
      (chapters.length + 2) +
      '</small><h2>' +
      title +
      '</h2><em>' +
      lead +
      '</em></div>'
    root.lang = lang
    root.classList.toggle('large', large)
    root.innerHTML = `<div class="reading"><div class="bookbar">${control}
   <button data-page="language">${fr ? 'EN' : 'FR'}</button>
   <button data-page="font" aria-pressed="${large}" aria-label="${fr ? 'Grossir le texte' : 'Large text'}">Aa</button>
   <button data-page="exit" aria-label="${fr ? 'Fermer' : 'Close'}">${ico('close')}</button></div>
   <nav>${chapters.map((ch, i) => (chapters[i - 1]?.section !== ch.section ? '<strong class="division">' + sections[volume][lang][ch.section] + '</strong>' : '') + '<button class="' + (ch.appendix ? 'annex' : '') + '" data-page="' + i + '" aria-pressed="' + (index === i) + '"><i>' + String(i + 3).padStart(2, '0') + '</i>' + ch[lang][0] + '</button>').join('')}</nav>
   <article tabindex="0"><div class="leaf">${heading}<div class="exhibits">${image}</div>
   ${[0, 2, 4].map((i) => '<section class="step"><b>' + (i / 2 + 1) + '</b><h3>' + parts[i] + '</h3> <p>' + parts[i + 1] + '</p></section>').join('')}
   ${example ? '<aside class="recipe"><div class="recipe-title"><strong>' + example[lang] + '</strong><button data-page="copy">' + (fr ? 'Copier' : 'Copy') + '</button></div><div class="sample"></div></aside>' : ''}
   ${volume === 2 && (index < 3 || index === chapters.length - 1) ? '<p><a href="https://github.com/Anashel-RPG/orerpg" target="_blank" rel="noopener">' + (fr ? 'Obtenir le dossier d’OreRPG' : 'Get the OreRPG folder') + '</a></p>' : ''}
   </div></article>
   <footer><button data-page="prev" ${index === 0 ? 'disabled' : ''}>${ico('back')} ${fr ? 'Précédent' : 'Previous'}</button>
   <button data-page="next">${index === chapters.length - 1 ? (fr ? 'Terminer' : 'Finish') : fr ? 'Suivant' : 'Next'} ${ico('next')}</button></footer></div>`
    if (example) {
      const sample = root.querySelector('.sample')
      const command = typeof example.text === 'string'
      sample.classList.toggle('terminal', command)
      sample.textContent = command ? example.text : example.text[lang]
    }
    root.querySelector('nav [aria-pressed=true]').scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
  function choose(i) {
    if (seat || !library[i]) return
    pages[volume] = index
    volume = i
    index = pages[i]
    chapters = library[i].chapters
  }
  root.addEventListener('cancel', (e) => {
    const plate = root.querySelector('button.plate.big')
    if (plate) {
      e.preventDefault()
      plate.click()
    }
  })
  root.addEventListener('change', (e) => {
    if (e.target.id === 'volume') {
      choose(Number(e.target.value))
      draw()
    }
  })
  root.addEventListener('click', (e) => {
    if (e.target === root) {
      root.close()
      return
    }
    const n = e.target.closest('[data-page]')?.dataset.page
    if (n == null) return
    if (n === 'enlarge') {
      const el = e.target.closest('button.plate')
      const big = el.classList.toggle('big')
      el.setAttribute('aria-expanded', big)
      el.setAttribute(
        'aria-label',
        big ? (lang === 'fr' ? 'Réduire' : 'Reduce') : lang === 'fr' ? 'Agrandir la vue' : 'Enlarge view',
      )
      if (big)
        el.querySelector('.exhibit').style.setProperty(
          '--ratio',
          el.querySelector('img').naturalWidth / el.querySelector('img').naturalHeight || 1.4,
        )
      return
    }
    if (n === 'copy') {
      const sample = root.querySelector('.sample')
      const range = root.ownerDocument.createRange(),
        selection = root.ownerDocument.getSelection()
      range.selectNodeContents(sample)
      selection.removeAllRanges()
      selection.addRange(range)
      const button = root.querySelector('[data-page=copy]')
      button.textContent = lang === 'fr' ? 'Texte sélectionné' : 'Text selected'
      navigator.clipboard
        ?.writeText(sample.textContent)
        .then(() => {
          button.textContent = lang === 'fr' ? 'Copié' : 'Copied'
        })
        .catch(() => {})
      return
    }
    if (n === 'exit' || (n === 'next' && index === chapters.length - 1)) {
      root.close()
      return
    }
    if (n === 'language') lang = lang === 'fr' ? 'en' : 'fr'
    else if (n === 'font') large = !large
    else index = n === 'next' ? index + 1 : n === 'prev' ? Math.max(0, index - 1) : Number(n)
    draw()
  })
  return {
    open(i) {
      if (i !== undefined) choose(i)
      root.showModal()
      draw()
      root.querySelector('[data-page=exit]').focus()
    },
  }
}
