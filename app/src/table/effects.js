// Each position still calls the corresponding renderer. Only table controls change.
import { t, fr } from '../french.js'
import { ranges } from '../../engine/casting.mjs'
const defaults = ['Flame', 'Arc', 'Ice', 'Stars'].map(t),
  original = [...ranges]
export const labels = defaults.slice()
export const safe = (s) =>
  s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
export function effectsPage() {
  return `<div class="fx-titles"><span>Animation label</span><span>Squares</span></div>
 ${labels
   .map(
     (v, i) => `<div class="fx-row"><i class="portrait" style="--n:${i}"></i>
 <input id="fx${i}" aria-label="${fr ? 'Nom de l’effet ' + defaults[i] : defaults[i] + ' label'}" maxlength="18" autocomplete="off" value="${safe(v)}"/>
 <input type="number" inputmode="numeric" min="1" max="16" aria-label="${fr ? 'Portée en cases de ' + defaults[i] : defaults[i] + ' reach in squares'}" id="reach${i}" value="${ranges[i]}" /></div>`,
   )
   .join('')}
 <div class="actions"><button class="outline" data-do="baseFX">Defaults</button><button class="send" data-do="saveFX">Save</button></div>`
}
export function setEffects(reset) {
  const row = defaults.map((name, i) => [
    reset ? name : document.getElementById('fx' + i).value.trim(),
    reset ? original[i] : Number(document.getElementById('reach' + i).value),
  ])
  if (row.some(([name, r]) => !name || name.length > 18 || !Number.isInteger(r) || r < 1 || r > 16)) return false
  row.forEach(([v, r], i) => {
    labels[i] = v
    ranges[i] = r
  })
  return true
}
