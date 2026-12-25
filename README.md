# OreRPG

A tabletop assistant for game masters. It shows living maps with fog of war, light, doors and moving pieces. You have a private view, your players have their own windows, and a public screen shows only what the party sees. No rule system is imposed.

![The game master's table, with a dungeon, its fog and the party](docs/pictures/table.webp)

## Start

You need [Node.js](https://nodejs.org) 22 or later. The download is about 175 MB, because six painted maps come with it.

```bash
git clone --depth 1 https://github.com/Anashel-RPG/orerpg.git && cd orerpg && npm start
```

This one line downloads the app, installs what it needs, builds it, checks that it works and starts it. If Windows PowerShell refuses `&&`, write `;` in its place.

Open http://localhost:4179. To play again another day, `npm start` in the `orerpg` folder is enough. After a `git pull`, it installs, builds and checks again by itself.

The app speaks English and French, and follows the language of your browser. Add `?lang=en` or `?lang=fr` to choose.

On a Mac or a Windows PC, `Start OreRPG.command` or `Start OreRPG.bat` does the same with a double click and opens your browser, once Node.js is installed. After a ZIP download, macOS may ask you to allow it in System Settings → Privacy & Security.

That is enough to play. It needs no account and no key, and nothing leaves your computer.

## Your first session

1. **Maps** opens the atlas. Choose one of the six maps.
2. **Tools → Party → Edit the party** changes the heroes. 24 portraits come with the app, and you can use your own pictures.
3. Drag a hero to move. A click on a door opens it, and the fog lifts where the party can see.
4. **Table** opens the public screen for a second display. Frame the map, then send it.

The book in the app explains the rest, for the game master, the players and the map makers.

![The same dungeon on the public screen: only what the party sees](docs/pictures/public.webp)

## Portraits and maps made on demand

These two features use artificial intelligence and are optional. You pay the provider directly.

| Feature | Needs | Cost and time |
|---|---|---|
| A hero's portrait from a few words | an OpenRouter or OpenAI account | about US$0.07 to 0.09, 50 seconds |
| A living map from a Universal VTT file | the same, plus Blender 5 | about US$1 for a small house, US$1.40 for a dungeon of 8 rooms, an estimated US$2.20 for 20 rooms, 4 to 6 minutes on an Apple laptop |

**Connect an account.** In the app: Tools → Party → Edit the party → Connect OpenRouter. You sign in at OpenRouter, choose a spending limit there, and come back. The key is written in the `.env` file of this folder. It never reaches the page, and git ignores the file. You can also write a key there yourself: copy `.env.example` to `.env`. To disconnect, erase the line, then delete the key at OpenRouter.

**For maps**, install [Blender 5](https://www.blender.org/download/), then:

```bash
npm run setup
```

It finds Blender, adds one small picture library inside this folder, and fetches the 3D kit (about 840 MB) once. You do not install Python: Blender brings its own. `npm run doctor` says at any time what is ready and what is missing.

Then, in the app:

- **Portrait:** Tools → Party → Edit the party, choose a hero, describe the portrait, Paint it.
- **Map:** drop a `.uvtt`, `.dd2vtt` or `.df2vtt` file on the table. The app shows the price and waits for your yes. You keep playing while the map is made. It joins the atlas and stays there.

## One file for a table without a server

`npm run file` writes `dist-file/OreRPG.html`. It opens with a double click and works offline, in French. Add `?lang=en` at the end of its address for English. It has every feature except the two above.

## What it does today

- The app, the public screen and the players' windows run on one computer. Phones on the same Wi-Fi are the next stage, described in [docs/SERVER.md](docs/SERVER.md).
- It is played and tested in Chrome on a Mac. The build and the server are checked on Mac, Windows and Linux at each change.

## Read next

| Page | For |
|---|---|
| [AGENTS.md](AGENTS.md) | An assistant (Claude, Codex) that maintains the project, makes maps or helps a game master |
| [docs/MAPS.md](docs/MAPS.md) | Making a map from a file or from an idea |
| [docs/PIPELINE.md](docs/PIPELINE.md) | What each step of the map pipeline does |
| [docs/SERVER.md](docs/SERVER.md) | The stack, the local server, then phones and hosting |
| [docs/RIGHTS.md](docs/RIGHTS.md) | Who owns what, and under which terms |

## Licence

The code is under the [MIT licence](LICENSE). The art is under [CC BY 4.0](LICENSE-ART): use it, change it, sell what you make with it, and credit “OreRPG by Anashel”.
