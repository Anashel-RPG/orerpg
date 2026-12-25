# Making a map

## From a file

Universal VTT files (`.uvtt`, `.dd2vtt`, `.df2vtt`) hold a picture, the walls and the doors. Dungeondraft, Dungeon Alchemist and others export them.

- The map is 8 by 8 to 64 by 54 whole squares, at most three times longer than wide, with its walls. The painting has one size for the whole map, so a map larger than about 30 by 20 has less detail in each square. The largest one made so far is 24 by 16. A house of 16 by 11 took 264 seconds and US$0.65. A dungeon of 24 by 16, with 7 rooms and 61 objects, took 309 seconds and US$0.91. Both were read by an earlier model. With today’s model the same work costs about US$1 and US$1.40. Larger maps are not measured yet. The sample inn, made from a plan, took 205 seconds and US$0.39, because no picture had to be read.
- 70 to 140 pixels a square is the right export.
- Walls and doors come from the file and are exact. The objects are read from the picture by a model, so check them.

## From an idea: the plan

A plan is one JSON file. One unit is one square, 5 feet or 1.5 metres. `x` runs to the east, `y` to the south, and 0, 0 is the north-west corner.

| Field | Content |
|---|---|
| `w`, `d` | size of the map in squares |
| `place` | one sentence: what this place is |
| `stone` | one sentence: its walls and floor |
| `ground` | outside the walls: rock, grass, earth, sand, snow, paving, water. `rock` means underground |
| `wall` | stone, timber or plaster |
| `floor` | flagstone, planks or earth |
| `hour` | underground, day, dusk or night |
| `walls` | lists of points `[x, y]`. Each list is one unbroken wall |
| `doors` | pairs of points, one for each opening |
| `openings` | one word for each door, in the same order: door, window or arch |
| `rooms` | `name`, `purpose`, `x0`, `y0`, `x1`, `y1` |
| `objects` | `kind`, `label`, `x`, `y` (the centre), `w` (west to east), `d` (north to south), `faces`, `colour`, `turn`, `on_top` |

`kind` is one of: bed, table, stool, bench, chest, barrel, crate, sacks, shelf, rug, pool, well, statue, altar, stairs, torch, brazier, candles, column, rubble, plant, tree, chair, hearth, campfire, tent, woodpile, pot, lantern, other.

`faces` is where the front looks: north, south, east, west or none. For a bed it is the foot, for a shelf the room, for stairs the side one goes down to.

### Named pieces

The kit holds a sculpted piece for each of these words. Write the word in `label`, with `kind` set to `other` or to the closest kind, and the piece stands in the box you gave.

| Where | Words for `label` |
|---|---|
| At table | round table, banquet, kitchen table, card, war table, desk, alchem, bar |
| Along a wall | wardrobe, potion, wine rack, kegs, weapon, shield, meat, mirror, organ, harp, suit of armor |
| Fire | oven, spit, cook fire, forge, candelabra |
| Food and stores | cauldron, jar, vegetable, fish, backpack |
| Seats and beds | throne, pew, bedroll, bearskin |
| Treasure | iron chest, teeth, strongbox, gold, crown, gems, egg |
| Magic | summoning, portal, crystal ball, telescope, spellbook, crystal, globe |
| Dungeon | cage, stocks, chains, spike, lever, pressure plate, grate, portcullis, trapdoor, spiral |
| Temple and crypt | altar, sarcophagus, coffin, font, lectern, gravestone, gargoyle, winged |
| Road and village | wagon, cart, sign, stall, trough, hay, beehive, scarecrow, gallows, fountain, boat |
| Wild | oak, fallen log, boulder, mushroom, stump, bramble, skeleton, web, stalagmite |

A plain bed, table, chair, stool, bench, shelf, chest, hearth, campfire, tent, well, sacks, woodpile, lantern, pot, plant, barrel or crate needs no word: its `kind` is enough. A bed 1.3 squares wide or more becomes a great bed. All the words, with the height of each piece, are in [pieces.json](../pipeline/kit/pieces.json).

### A plan that works

- **A wall stops at a door and starts again after it.** The two ends of the door touch the two walls. A gap leaks light and fog.
- **Leave room to walk.** A passage is one square at least. Nothing stands within half a square of a door.
- **Real sizes.** A table is 1 to 2.6 squares long, a chair 0.45, a bed 0.8 by 1.6, a barrel 0.8, a hearth 1.5 to 2.
- **Small things live in `on_top`.** Mugs on a table are words there. They are not objects.
- **Each room shows its purpose** with three to seven objects. Big furniture stands against the walls.
- **Light comes from things:** hearth, torch, brazier, candles, campfire, lantern. Give each closed room one.
- **Outside counts.** Leave two or three squares around a building, with a tree, a well or a woodpile.

`npm run plan -- <plan.json> <folder>` names each fault in plain words and draws the flat map.

## What comes out

`data/maps/<name>/` holds the plan, the 3D scene (`map.blend`), both renders, both paintings, `report.json` with the seconds and the dollars, and `<name>.orrery`, the file for the app.

## When it stops

The last line says at which step. `error.txt` in the folder has the full message. Fix the cause and run the same command with `--resume`. Finished steps are skipped, and no paid picture is painted twice.
To change one thing after the fact, edit `plan.json` in the folder, delete the files of the steps to redo, and use `--resume`.
