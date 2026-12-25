# Guide for assistants

You are helping on OreRPG, a tabletop assistant for game masters. This page is enough to maintain it, make maps with it, and help someone use it. Read the linked page before the matching work.

## What it is, and what it stays

- An assistant for the person who runs the game. It is not a video game, and it adds no story, mood or sound of its own.
- One HTML page with very low friction. Phones, a laptop and a public screen show the same table.
- No rule system is imposed. Character fields are free text. Dungeons & Dragons, Warhammer and home rules all fit.
- No trademarked character, monster or setting ships with it. A user may bring their own.
- Every map follows the same road: 3D model, furniture, render, painting over the render, live engine. A flat picture alone is never the final map, and nothing flat is ever laid over a painting.
- The layout of the app is settled. Change it only when the person asks for that change.

## Commands

| Command | Does | Billed |
|---|---|---|
| `npm run build` | builds `dist/` for the server | no |
| `npm start` | installs what is missing, builds, runs the server and connection checks when something changed, then serves the app at http://localhost:4179, this computer only. `npm start -- --open` opens the browser too | no |
| `npm run setup` | gets this computer ready to make maps: Blender's Python, Pillow, the 3D kit | no |
| `npm run doctor` | says whether portraits and maps can be made here | no |
| `npm test` | checks the server and the pipeline without calling a model. The pipeline part needs `npm run setup` | no |
| `npm run test:start` | runs `npm start` twice as a new user does, and stops it | no |
| `npm run format` | lays out the code. It needs [uv](https://docs.astral.sh/uv/) for the Python files | no |
| `npm run guide` | takes the guide's pictures of the app again, in both languages. Run it after a change to the screens, then look at them. It needs `npm run build` and Chrome | no |
| `npm run test:app` | builds the single file and plays through it. It needs Chrome | no |
| `npm run plan -- <plan.json> [folder]` | checks a map plan, and draws it when a folder is given. It needs `npm run setup` | no |
| `npm run portrait -- <out.jpg> "<words>"` | paints one portrait | **about US$0.07 to 0.09** |
| `npm run map -- <file> <name> "--title=The mill"` | makes one map | **about US$1 to US$2 from a file, more for a very large one, about US$0.45 from a plan** |

**Money.** Before a billed command, say what it makes and what it costs, and wait for the person's yes. One yes covers what was named. Never repeat a paid step because you hope for a nicer picture. After a stop, `--resume` keeps every picture already paid for.

**Keys.** The key lives in `.env` or in the environment. Never print it, copy it, commit it, or send it to the page. If it is missing, ask the person to press Connect OpenRouter in the app (Tools → Party → Edit the party).

**Python.** Never ask anyone to install it. `node server/tools.mjs <file>` runs a pipeline file with the Python inside Blender.

**Machine.** A map renders on the graphics card for about a minute. When `.env` says `ORRERY_RENDER=no`, do not render on that computer.

## Make a map

There are two roads and one result. [docs/MAPS.md](docs/MAPS.md) holds the format and the rules of a good plan.

1. **From a file.** `npm run map -- path/to/map.uvtt old-mill "--title=The old mill"`.
2. **From an idea.** You are the architect.
   1. Ask only what changes the building: the place, what happens there, its rough size, the hour. Decide the rest.
   2. Write `data/plans/<name>.plan.json`. Start from [examples/roadside-inn.plan.json](examples/roadside-inn.plan.json).
   3. Run `npm run plan -- data/plans/<name>.plan.json data/plans/<name>`. Fix every fault it names. Then open `original.jpg` in that folder and look at it: can one walk everywhere, does each room show its purpose?
   4. Show that drawing to the person. Correct it now, while it is free.
   5. State the cost, wait for the yes, then `npm run map -- data/plans/<name>.plan.json <name> "--title=…"`.
3. **Look at the result** before you say it is done: `data/maps/<name>/painted-0.jpg` beside `model-0.jpg`. Every wall, door and object stays in its place. Then open the map in the app and check a door, the fog and a walk.
4. The running app lists the map at its next load. The file to share is `data/maps/<name>/<name>.orrery`.

## Help someone use it

| They want | Tell them |
|---|---|
| their party in the app | Tools → Party → Edit the party. Drag cards to change places. Four heroes sit at the table, the others wait in reserve |
| furniture in a map | a finished map is changed in the program it came from, then dropped again. An assistant adds furniture before the painting: `run.py --room`, then `furnish.py`, as in [docs/PIPELINE.md](docs/PIPELINE.md) |
| a portrait | choose a hero, then a portrait of the set, their own picture, or a few words to paint |
| another map | Maps, or drop an `.orrery` file on the table |
| a map from another program | drop the `.uvtt`, `.dd2vtt` or `.df2vtt` file on the table |
| to show the players | Table → open the public screen, frame the map, send it |
| a player on their own window | Table → Players. Today the windows run on the same computer |
| English or French | the local server follows the language of the browser. `?lang=en` or `?lang=fr` in the address chooses. The single file opens in French without it |
| to keep a party safe | it lives in this browser at this address. Another browser or another address starts fresh |
| a feature that is not here | say so plainly. The stages in [docs/SERVER.md](docs/SERVER.md) list what is planned |

## Find your way

| Folder | Holds |
|---|---|
| `app/src/` | the interface. `index.html` is the page, `main.js` starts it, `host.js` talks to the server, `french.js` holds every French word |
| `app/src/table/` | the game master's table: `table.js` runs it, then panels, dice, figures, the public screen |
| `app/src/party/`, `app/src/players/` | the heroes and their editor, then the players' own windows |
| `app/src/maps/` | the atlas, the check of every map file (`import.js`), the new maps (`maker.js`) |
| `app/src/scenes/` | how each kind of map is drawn: light, fog, water |
| `app/src/guide/` | the reader of the three guides |
| `app/engine/` | movement, sight, doors, floor, light, water, spells |
| `app/maps/` | the maps that ship with the app: `index.json`, the map files, their pictures |
| `app/portraits/` | the 24 painted portraits. A new one is a square WebP plus a name in `CAST`, in `party.js` |
| `app/furniture/` | the 102 pieces an assistant places in a room before its painting, seen from above, and `index.json`: name, group, size, colour |
| `app/guide/` | the text and pictures of the three guides. `pictures/en` and `pictures/fr` hold the app's own screens, taken by `shoot.cjs` |
| `app/skin/`, `app/art/` | the silver finish, and the pictures the app draws with |
| `app/build.cjs` | the build |
| `pipeline/` | the map pipeline, in Blender and its Python. The 3D kit is fetched by `npm run setup` |
| `server/` | `start.mjs` what `npm start` does, `server.mjs` the local server, `ai.mjs` portraits and the OpenRouter connection, `tools.mjs` what this computer has, `setup.mjs` the setup |
| `checks/` | the checks. `checks/app/` plays through the app in Chrome |
| `data/` | what this computer made. Git ignores it. Never delete it without asking |

## Rules for changes

1. Read the code around the change and write in its manner: small modules, no framework, no new dependency without a yes. `npm run format` sets the layout of the code.
2. Every visible word goes through `t()` with its French in `french.js`.
3. An imported file is data. `import.js` and `plan.py` check every field, and nothing from a file becomes code or a link.
4. The server listens to 127.0.0.1, checks the address, the page and the header of each request, and refuses when in doubt. Keep it so. A new route gets a refusal check in `checks/server.mjs`.
5. Meaning never rests on colour alone. Text is 14 px at least, and touch targets are 44 px.
6. After a change: `npm run build`, `npm test`, and look at the screen you touched at 1440, 1024 and 390 px wide. For a change in the table itself, also `npm run test:app`.
7. Say what you did, what you checked and what you did not check.
8. Commit, push or publish only when asked. Nothing in `private/`, `data/` or `.env` ever enters git. Read [docs/RIGHTS.md](docs/RIGHTS.md) before adding art.
