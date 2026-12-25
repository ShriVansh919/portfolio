# Portfolio

**Live: https://shrivansh.shrivansh.workers.dev**

My room, in the browser. Every project is something you can play with, and there is a plain resume page for people in a hurry.

```sh
npm install
npm run dev      # work on it
npm test         # content, city search, whiteboard, downloads, screen shapes, the model
npm run build    # writes dist/
npm run pdf      # prints the resume page to public/shri-vansh-resume.pdf (needs Chromium)
```

## Change something

- **Words, links, projects:** `src/content.ts`. A new project is one new entry in `projects`; it shows up under All work. To give it a spot in the room as well, add an `id` to `Place` and `tour`, a camera to `src/room/shots.ts` and its toy to `src/room/index.ts`.
- **Resume:** `src/resume.ts`, then `npm run pdf`. For a copy with a phone number that stays off the site: `RESUME_PHONE="+91 ..." npm run pdf`.
- **Secrets:** `src/secrets.ts`.
- **Room:** `model/`. Python scripts build it in Blender, bake five lights into three pictures, and write `public/room/`.

### Rebuild the room

Only needed after changing something in `model/`. It takes about 10 minutes on a GTX 1650.

```sh
python3 -m venv ~/.cache/portfolio-room-tools/blender
~/.cache/portfolio-room-tools/blender/bin/pip install bpy pillow numpy
cd model && py=~/.cache/portfolio-room-tools/blender/bin/python
$py prep.py && $py bake.py 3072 224 fill && $py bake.py 1536 320 sun lamp strings neon && $py export.py && $py snake.py
cd .. && node model/pack.mjs && npm run still
```

`npm run still` takes the picture that visitors see while the live room loads. Run it again after changing light, colours or the view, so the live room takes over without a jump.

### Put it online

```sh
npm run build && npx wrangler deploy
```

## How it works

Five lights are baked ahead of time (daylight, sun bounce, desk lamp, string lights, neon). The browser mixes them live, so the room can go from noon to midnight while the only light it works out itself is the sun. Files: `model/bake.py`, `src/room/surface.ts`, `src/room/mood.ts`.

It stays light because everything is drawn by a handful of small shaders of our own (`src/room/surface.ts`, `src/room/flat.ts`), the model has its own small format (`model/pack.mjs` writes it, `src/room/model.ts` reads it), and the build leaves out the shaders of three.js that nothing uses (`vite.config.ts`). On phones the drawn pictures (board, notebook, globe) are half size, which looks the same there (`paper` in `src/room/papers.ts`). To make another hour of the day look different, change `DAY` in `src/room/mood.ts`.

Without WebGL, or if the room cannot load, the same content shows as a plain page. Reduced motion is respected.
