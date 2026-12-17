# Agent Room looks

Tilefold's **Agent Room** shows every AI agent in a window as a small figure in an isometric office: a floor for each tab, a desk for each agent, speech bubbles and a lounge. Tilefold draws it in its own look, **Glass Studio**. A tile can offer more looks, and the user picks one with **Look** in the room's header.

A look is **only pictures and colors**. No code of your tile runs for the room, your tile never learns which agents the user has, and it can't put text or buttons in the room: Tilefold still places every agent and draws every name, bubble, state badge and button itself, on top of your pictures.

The **Room Looks** example (`examples/room-looks`) offers two: a paper office and a greenhouse. It has no code at all.

## 1. Declare your looks

```json
{
  "id": "you.room-looks",
  "version": "1.0.0",
  "name": "%tile-name%",
  "permissions": [{ "room.template": "to offer a paper office look for the Agent Room" }],
  "contributes": {
    "roomTemplates": [
      { "id": "paper", "title": "%look-paper%", "path": "room/looks/paper.json" }
    ]
  }
}
```

- `room.template` is a **low-risk** permission. A tile with looks must ask for it, and a tile that asks for it must offer at least one look.
- Each look has an `id` (lowercase letters, digits and hyphens), a `title` (or a `%key%` into your strings, so it is translated), and the `path` of its template: a `.json` file inside `room/`, at most two folders below it.
- A tile may offer up to 16 looks. It may do other things too, with code and other permissions; the looks themselves never involve its code.

## 2. Write the template

```json
{
  "format": 1,
  "palettes": {
    "night": { "floor-a": "#2b2633", "rug": "#3a3046", "wood-t": "#c9a27a" },
    "day": { "floor-a": "#f6efe2", "rug": "#eccfb0", "wood-t": "#e2c398" }
  },
  "parts": {
    "desk": { "file": "paper-desk.svg", "anchor": [52.6, 69], "scale": 1 },
    "plant": { "file": "paper-plant.svg", "anchor": [23, 62] }
  },
  "avatar": {
    "poses": { "typing": "fig/typing.svg", "hand": "fig/hand.svg", "seated": "fig/seated.svg", "resting": "fig/resting.svg" },
    "anchor": [26, 96]
  }
}
```

- **`palettes`**: the room's colors at night (dark theme) and by day (light theme), by **color slot**. Colors are `#rgb`, `#rrggbb` or `#rrggbbaa`. A slot you leave out keeps Glass Studio's color. The slots are listed below.
- **`parts`**: pictures that stand in for Glass Studio's pieces: `desk`, `chair`, `plant`, `lamp`, `sofa`, `table`, `counter`. A piece you leave out is Glass Studio's.
- **`avatar`**: one picture of a person for each pose: `typing` (working), `hand` (waiting for the user), `seated` (idle at the desk) and `resting` (in the lounge).
- **`anchor`** is the point in the picture, in its own `viewBox` units, that stands on the floor: a desk's and a chair's seat (where the person sits), the middle of the sofa, table and counter, a plant's pot, a lamp's base, a person's feet. **`scale`** is between 0.1 and 4 (1 when left out).
- Files are named relative to the template and stay inside `room/`.

Unknown fields are ignored, so a newer template still loads.

## 3. Draw the pictures

Each picture is an SVG file with a `viewBox`. Tilefold reads it **without trusting it**: it parses the file and rebuilds it from a fixed list of what it allows, leaving everything else out.

**Kept:** `g`, `path`, `rect`, `circle`, `ellipse`, `line`, `polyline`, `polygon`, `defs`, `linearGradient`, `radialGradient`, `stop`, `clipPath`, `mask`, `use`, `filter` and the filter steps `feGaussianBlur`, `feOffset`, `feFlood`, `feComposite`, `feMerge`, `feMergeNode`, `feColorMatrix`; their shape, position, transform, fill, stroke, opacity and gradient attributes; `id`, and references to ids in the same file (`url(#id)`, `href="#id"`).

**Left out:** scripts, `foreignObject`, images, text, animation, links, styles and classes, event handlers, references to other files, and data URLs. A file with a doctype or entities, without a `viewBox`, or larger than 256 KB is not drawn at all. Each picture keeps at most 5,000 elements, 8 filter steps and 64 `use` elements.

**Colors from the room.** Write a color as `slot:<name>` and it follows the look's palette, or the agent's own colors:

| Slots | What they are |
|---|---|
| `agent`, `skin`, `hair`, `accent` | The agent's own colors (each agent keeps its own in every look): its shirt, skin and hair. Use them on people and on what marks a desk as theirs |
| `floor-a`, `floor-b`, `wall`, `wall-a`, `wall-b`, `cap`, `base`, `rug`, `rug-in` | Floor, walls and rug |
| `sky-a`, `sky-b`, `sky-c`, `far`, `near`, `lit`, `moon` | The view through the window |
| `wood-t`, `wood-l`, `wood-r`, `metal-t`, `metal-l`, `metal-r` | Wood and metal, top, left and right faces |
| `mon-t`, `mon-l`, `mon-r`, `key-t`, `chair`, `chair-edge` | Monitors, keyboards and chairs |
| `sofa-t`, `sofa-l`, `sofa-r`, `cushion`, `counter-t`, `counter-l`, `counter-r` | Lounge furniture |
| `pot-l`, `pot-r`, `leaf`, `leaf-2`, `mug`, `lamp` | Plants, mugs and the lamp's light |
| `display`, `display-edge`, `pants`, `shoe`, `eye`, `mouth` | The wall screen's frame, and people |

The room is drawn in a 2:1 isometric projection: a floor point (x, y) at height z is at `((x − y) × 32, (x + y) × 16 − z)` on screen. Pieces drawn with the same projection line up with the floor grid; the example's pictures were made that way.

## Live looks: animation and 3D

A look can also **move**. A live look is a script that draws the whole room on a canvas, with its own animation, or in 3D with Three.js. The **Studio 3D** example (`examples/room-3d`) is one.

```json
"permissions": [
  { "room.liveLook": "to draw the Agent Room in 3D" },
  { "room.template": "to offer a still look, drawn when the 3D one can't be" }
],
"contributes": {
  "roomTemplates": [{ "id": "still", "title": "Studio (still)", "path": "room/still/paper.json" }],
  "roomLiveLooks": [
    { "id": "studio-3d", "title": "Studio 3D", "main": "room/live/studio-3d.js", "fallback": "still" }
  ]
}
```

- `room.liveLook` is rated **some risk**: your code runs. So a tile that asks for it may ask for **nothing else** but `room.template`, and declare no keys or sign-ins (`auth`). Tilefold refuses to load one that does.
- `main` is the script, a `.js` file inside `room/` (at most 2 MiB; 4 MiB of scripts in all). `fallback` names one of your still looks, drawn when the live one can't be.

**Where it runs.** Tilefold runs the script in a worker of its own, after taking away every way out: no network, no loading other scripts, no other workers, no storage. No `tf` either. The script gets a `room`:

```js
export default (room) => {
  room.onStart(({ canvas, width, height, scale, camera, prefs, scene }) => {
    // canvas: an OffscreenCanvas; draw with "2d" or WebGL.
  });
  room.onScene((scene) => {}); // the room changed
  room.onFrame(({ time, dt, scene }) => {}); // draw one frame
  room.onResize(({ width, height, scale, camera }) => {});
  // room.project(x, y, height) → { x, y } canvas pixels, as Tilefold projects the room.
};
```

**What it is told.** `scene.agents` lists each agent by a **random id** (new every time the room opens), with its desk (`seat`), where it stands (`at`), its scale (`k`), pose (`typing`, `hand`, `seated`, `resting`), state (`working`, `waiting`, `done`, `idle`), its own `colors` (`agent`, `skin`, `hair`), and whether Highlight dims (`faded`) or lights (`lit`) it. `scene.spaces` are the glass spaces (`x`, `y`, `w`, `d`, `color`), and `scene.events` say when one agent talks to another (`{ type: "talk", from, to }`). It is never told names, tabs, machines, models or what anyone said. `prefs` has `reduceMotion` and `theme` (`night` or `day`).

**Line up with Tilefold.** Tilefold draws every name, bubble, badge and button over your canvas, where its own projection puts each agent. Draw with `room.project`, or, in 3D, use the room's projection as your camera: the example builds Three.js's projection matrix from `camera` so its figures stand exactly under Tilefold's names.

**Rules Tilefold keeps.** It asks for one frame at a time, at most 60 a second (30 when the room is narrow), and none while the window is hidden. It stops your look, and draws your still look instead, when it isn't ready within 3 seconds, leaves a frame undrawn for 2 seconds (6 for the first, while a 3D look compiles its shaders), sends more than 400 messages a second, throws, or loses its drawing context twice; the reason goes to your tile's **Log**. It never starts it when the user's system asks for less motion.

**Build it.** Write the script in `room-src/`, mirroring `room/` (`room-src/live/studio-3d.js` → `room/live/studio-3d.js`), and `npx @tilefold/tile-tools build` bundles it with the npm packages it imports, such as `three`. A tile with only looks needs no `src/` and no `main.js`.

## 4. Check and preview

```sh
npx @tilefold/tile-tools validate examples/room-looks
npx @tilefold/tile-tools preview examples/room-looks
```

`validate` reads your looks the way Tilefold will: the `tile.json` entries, the files it reads from `room/` (only `.json` and `.svg`, never through a link, at most three folders deep, 64 files of up to 256 KB, 4 MB in all), each template's fields, and what it will leave out of each picture. A tile with looks and no code needs no `main.js`.

`preview` writes `room-preview.html` in the tile's folder (or `--out <file>`): each look's colors and pictures, with `slot:` colors filled in. The page holds no script, loads nothing (its content policy forbids it) and shows each picture only as an image, so it is safe to open for looks someone else made.

Then copy the folder into your tiles folder (**Settings → Tiles → Open tiles folder**), click **Reload tiles** and **Allow**, open the Agent Room (**Show or hide the Agent Room** in the command palette) and pick your look under **Look**. What Tilefold left out is listed in your tile's **Log** under **Settings → Tiles**.

Copyright (c) 2026 Tilefold. Released under the MIT License.
