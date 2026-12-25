# The stack and the server

## The stack

| Part | Choice | Why |
|---|---|---|
| The page | plain JavaScript modules, Canvas and Three.js, built by esbuild | it runs everywhere and starts in seconds |
| The server | Node.js, one file, no dependency | the same language as the page, and nothing to maintain |
| Portraits | `server/ai.mjs`, in Node.js | a portrait needs a key and nothing else |
| The map pipeline | Blender and the Python inside it | Blender speaks Python, and a map needs a real computer with a graphics card |
| Storage | files in `data/`, the party in the browser | nothing to install, easy to copy |

## Stage 1, built: one computer

```
browser  →  server (127.0.0.1:4179)  →  OpenRouter or OpenAI   (portraits)
                 ↓           ↓                    ↑
           dist/, data/   Blender and its Python ─┘             (maps)
```

- The server answers this computer only. A request must name this address, come from this page and hold the app's header. Another site open in the same browser cannot spend the key.
- The key stays in `.env`, readable by this user only. The page receives one word: ready or not.
- Connect OpenRouter uses OAuth with PKCE. The code that comes back works once, within ten minutes, and only with a proof this server keeps in memory.
- One map and one portrait at a time. A map being made survives a reload of the page. It stops when the server stops, and `--resume` finishes it.
- The page is French unless the address has `?lang=en`. The server adds it for a browser set to another language than French.
- `PORT=4180 npm start` changes the address. A browser keeps one party for each address.

| Request | Answers |
|---|---|
| `GET /api/status` | what is ready, the prices, the saved portraits and maps |
| `POST /api/portraits` | starts a portrait from `{ "words": "…" }` |
| `POST /api/connect` | gives the OpenRouter address where the person signs in |
| `GET /connected` | receives the person back, and keeps the key |
| `POST /api/maps?title=…` | paints a map from the VTT file sent. With `stop=room` it waits as a 3D room, for an assistant that adds furniture |
| `GET /api/jobs/<id>` | the step, the share done, then the result |

## Stage 2, proposed: phones on the same Wi-Fi

The Mac or the PC stays the server. The game master shows a code, and a player opens the page on a phone.

- The server owns the state of the table: places, doors, fog, turns. The page sends a request and receives the result.
- Each phone receives only what its hero may see. Hidden pieces never leave the server.
- Links between devices use WebSocket. Joining takes a code for the evening, and a player's code never opens the game master's functions.
- The work: move the state out of `table.js` and `app/engine/` into a module that Node can run, then add the connection.

## Stage 3, in progress: online, with shared maps

- The same page, served online. The local app keeps working alone: a connection is optional, and only brings more maps.
- Online, a map is made on a machine of the site, from this same `pipeline/`. The number of maps for a person is limited there. At home there is no limit.
- A shared map needs its author's statement of rights, a licence and an approval. It passes the same checks as any imported file.
- The code of the site is not in this repository.
