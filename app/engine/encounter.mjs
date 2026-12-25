import { maps, validCell } from './atlas.mjs'
export const types = [
  ['Ash Warden', 18],
  ['Ice drake', 24],
  ['Dire wolf', 11],
  ['Veil spirit', 9],
  ['Bone king', 22],
  ['Goblin', 7],
  ['Treasure chest', 0],
  ['Bloodstone', 0],
  ['Bone pile', 0],
]
export const label = (o) => types[o.type][0] + (o.number > 1 ? ' ' + o.number : '')
export const monster = (o) => types[o.type][1] > 0
// Each board owns its pieces. New pieces start private. Public records omit
// health, notes, serials, selection, unrevealed pieces and roster ordering.
export function encounter() {
  const fresh = () => ({ pieces: [], counts: types.map(() => 0) })
  const boards = maps.map(fresh)
  let next = 1,
    removed = null
  const items = (m) => boards[m].pieces
  const at = (m, x, z, skip) => items(m).find((o) => o !== skip && o.x === x && o.z === z)
  function place(m, type, x, z, allow = () => true) {
    if (!types[type] || !validCell(m, x, z) || x % 1 !== 0.5 || Math.abs(z % 1) !== 0.5 || at(m, x, z) || !allow(x, z))
      return
    const o = {
      id: next++,
      type,
      number: ++boards[m].counts[type],
      x,
      z,
      hp: types[type][1],
      visible: false,
      opened: false,
    }
    items(m).push(o)
    return o
  }
  function remove(m, o) {
    const i = items(m).indexOf(o)
    if (i < 0) return
    removed = { m, o }
    items(m).splice(i, 1)
  }
  function undo(m, allow) {
    if (removed?.m !== m) return false
    const { o } = removed
    if (at(m, o.x, o.z) || !allow(o.x, o.z)) return false
    items(m).push(o)
    removed = null
    return true
  }
  function publicPieces(m, visible) {
    return items(m)
      .filter((o) => o.visible && visible(o))
      .map(({ type, x, z, opened }) => ({ type, x, z, opened }))
  }
  const warden = place(0, 0, 21.5, 11.5)
  return {
    addBoard: () => boards.push(fresh()),
    items,
    at,
    place,
    remove,
    undo,
    canUndo: (m) => removed?.m === m,
    publicPieces,
    warden,
  }
}
