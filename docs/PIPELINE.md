# The map pipeline

`pipeline/run.py` runs every step. Each step is a file that also runs alone. The times are those of a 16 by 11 map on an Apple laptop, 264 seconds in all.

| Step | File | Who works | Seconds |
|---|---|---|---|
| 1. Read the walls and doors from the file, then the rooms and objects from the picture | `understand.py` | code, then the text model | 35 |
| 2. Look closer at each room and correct the places | `locate.py` | the text model, then code | 9 |
| 3. Build the 3D model from the plan | `build.py`, `kit/` | Blender | 3 |
| 4. Render the view from above, and the same leaning 15 degrees | `shot.py` | Blender | 49 |
| 5. Measure height, light, glow and water at every point | `facts.py` | Blender | 5 |
| 6. Write the art direction of each room | `direct.py` | the text model | 12, during steps 2 to 4 |
| 7. Paint over both renders | `paint.py` | the image model | 161 |
| 8. Put back in place what the painter moved by a part of a square | `straighten.py` | code | 60 |
| 9. Prepare walls, doors, fog and the squares one can stand on | `pack.py` | code | 3 |
| 10. Write the `.orrery` file | `orrery.py` | code | 1 |

A plan written by hand starts at step 3.

## Models and keys

One key covers everything: OpenAI or OpenRouter. When both are there, OpenAI is used. `pipeline/ai.py` calls the models for maps, and `server/ai.mjs` for portraits.

| Work | Default model | Setting |
|---|---|---|
| reading, closer look, art direction | `gpt-6-astra` | `ORRERY_TEXT_MODEL` |
| paintings and portraits | `gpt-image-2.6-sunburst` | `ORRERY_IMAGE_MODEL` |

`OPENAI_BASE_URL` can point to another service that speaks the same API. A Cloudflare AI Gateway is tested. OpenRouter is tested too, with a real portrait and a real map.

The dollars in a report are those OpenRouter returns. With an OpenAI key they are computed from the tokens and the prices written in `ai.py`. The provider's bill is the truth.

## The kit

The kit weighs about 840 MB, so it is one file attached to a release and not part of the repository. `npm run setup` fetches it and checks its hash against `pipeline/kit.json`. After a change to the kit, `npm run kit` packs it again and writes the new hash.

`kit/pieces/` holds the stone and wooden pieces, `kit/stone/` the surfaces, `kit/outdoor.py` trees, roofs and water, `kit/forge.py` the materials. `build.py` turns each `kind` of a plan into pieces of this kit. `kit/pieces.json` gives a sculpted piece the words that call it in a label, its height and its light. To add a piece: save it alone in `kit/pieces/`, front to the south and origin at the centre of its base, then add its line there. To add a kind: write its shape in `build.py`, add its word to `KIND` in `understand.py`, and to the list in [MAPS.md](MAPS.md).

**Furniture comes before the painting.** `--room` stops the pipeline once the room stands in 3D, with a second picture of it empty. This is the road of an assistant that adds furniture. A map file dropped in the app is painted to the end, as its author drew it. The app has no furniture editor. The assistant writes the list of pieces, `furnish.py` puts it in `plan.json`, then `--resume` builds, renders and paints. Furnishing a finished map makes a new map, and the earlier painting guides the stones and the light of the new one.

`app/furniture/` shows each piece from above and `index.json` lists them. To add one: write its line there (its width in squares, its group), then run `cutout.py` and `cutsheet.py`.

`reference/` shows the painter the manner of the finished maps and of the portraits.

## What it does not do

- It makes one level. Stairs are objects.
- It makes whole squares only, with no hexagons.
- Doors open and windows let light in. Traps, levers and secret doors are not read.
- Two Blenders at once can crash, so views render one after the other, and the server takes one map at a time.
