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
- **`parts`**: pictures that stand in for Glass Studio's pieces: `desk`, `chair`, `plant`, `lamp`, `sofa`, `table`, `counter`, and for the whole building's lobby `reception`, `lobby-sofa` and `lobby-table`. A piece you leave out is Glass Studio's.
- **`avatar`**: one picture of a person for each pose: `typing` (working), `hand` (waiting for the user), `seated` (idle at the desk) and `resting` (in the lounge).
- **`anchor`** is the point in the picture, in its own `viewBox` units, that stands on the floor: a desk's and a chair's seat (where the person sits), the middle of the sofa, table and counter, a plant's pot, a lamp's base, a person's feet. **`scale`** is between 0.1 and 4 (1 when left out).
- Files are named relative to the template and stay inside `room/`.

Unknown fields are ignored, so a newer template still loads.

### Format 2: walking, the sofa and props

With `"format": 2` a template can also say how its figures walk, sit on the sofa and hold a mug and a snack. Without these, Tilefold walks your figures in their `resting` picture (sliding, without steps), sits them on the sofa in it too, and gives them Glass Studio's mug and snack.

```json
{
  "format": 2,
  "avatar": {
    "poses": { "typing": "fig/typing.svg", "resting": "fig/rest.svg", "lounging": "fig/sofa.svg" },
    "anchor": [26, 96],
    "rig": {
      "body": "fig/walk-body.svg",
      "head": "fig/walk-head.svg",
      "headBack": "fig/walk-back.svg",
      "leg": "fig/walk-leg.svg",
      "hip": [26, 56],
      "apart": 9,
      "arm": "fig/walk-arm.svg",
      "shoulder": [26, 44],
      "armsApart": 24
    }
  },
  "props": {
    "mug": { "file": "mug.svg", "anchor": [5.5, 8], "at": [12, -41] },
    "snack": { "file": "snack.svg", "anchor": [6, 6], "at": [-13, -34] }
  }
}
```

- **`avatar.poses.lounging`**: the figure sitting on the sofa, its legs over the edge. Its feet stand where the sofa seat's front is.
- **`avatar.rig`**: the pieces Tilefold walks your figure with. Draw them **in the same coordinates as your pose pictures** (same `viewBox`, same place), as layers of one drawing: they share the avatar's `anchor` and `scale`.
  - `body`: the figure without legs, arms or head. `head`: the head, facing the viewer. `headBack` (optional): the back of the head, shown while walking away.
  - `leg`: **one** leg, hanging straight down, centered under the middle of the hips. `hip` is the point where it joins the body; `apart` is how far apart the two hips are. Tilefold draws the leg twice, half `apart` to each side, and turns each copy around its hip with each step. `apart` is kept within twice the leg picture's size (`armsApart` within twice the arm's).
  - `arm` (optional): one arm, hanging straight down from `shoulder`, centered; `armsApart` is how far apart the shoulders are. Tilefold swings the two copies.
  - The body, arms and head bob a little with each step, and the whole figure is mirrored when walking left. A rig without its body, head, leg or `hip` is left out (the figure then walks in its `resting` picture).
- **`props`**: a `mug` and a `snack`, with their own `file`, `anchor` and `scale`. `at` is where the prop's anchor goes, in the room's figure units: the feet are at `0, 0` and a figure is about 90 tall, so `[12, -41]` is at the right hand of a standing figure. `sofaAt` is where it goes on the sofa (21 lower than `at` when left out). Tilefold shows the mug in the lounge, and moves it and the snack when an agent sips or snacks. Leave the mug out of your `resting` and `lounging` pictures when you give one here.
- Rig and prop pictures are drawn again for every figure walking at once, so each keeps at most **1,500 elements**, and all of a look's pictures together at most **24,000**.

The **Paper Office** look in `examples/room-looks` uses all of these; **Greenhouse** stays format 1.

Tilefold 0.1.69 and earlier read only format 1: they leave a format 2 look out of the list (your tile's **Log** says why) and still show the tile's other looks. Use format 2 only when you need its fields, and to reach people who haven't updated, ship a format 1 look in the same tile too, as `examples/room-looks` does.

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
| `hub-sky`, `hub-ink`, `hub-plate`, `hub-lobby`, `hub-lobby-side`, `hub-step`, `hub-step-side`, `hub-glass`, `hub-rail` | The whole building around a lobby: the sky, labels, the floors' plates, the lobby's floor and sides, stair treads and risers, the escalators' glass and handrails |

**The whole building.** Zoomed out to the whole building, around a lobby, your look draws each floor's furniture and figures and the lobby's `reception` desk, two `lobby-sofa`s, its `lobby-table` and its plants (your `plant`), and its palette colors the building through the `hub-` slots. Where the floors sit and the shapes of the plates, stairs and escalators are always Tilefold's. The building draws the same pictures many times (a desk and a chair per agent on every floor), so it counts their elements and stops drawing your look, floor by floor, past 60,000; those floors show Glass Studio's pieces in your colors. Small pictures keep your look on every floor. Tilefold 0.1.71 and later draw the lobby's parts; earlier versions skip them, so a look with them still loads there.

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
  room.onFrame(({ time, dt, scene, walkers }) => {}); // draw one frame
  room.onResize(({ width, height, scale, camera }) => {});
  room.onWalkers((walkers) => {}); // optional: follow walks (below)
  // room.project(x, y, height) → { x, y } canvas pixels, as Tilefold projects the room.
};
```

**What it is told.** `scene.agents` lists each agent by a **random id** (new every time the room opens), with its desk (`seat`), where it stands (`at`), its scale (`k`), pose (`typing`, `hand`, `seated`, `resting`), state (`working`, `waiting`, `done`, `idle`), its own `colors` (`agent`, `skin`, `hair`), and whether Highlight dims (`faded`) or lights (`lit`) it. `scene.spaces` are the glass spaces (`x`, `y`, `w`, `d`, `color`), and `scene.events` say when one agent talks to another (`{ type: "talk", from, to }`). Each agent also says whether it sits on the sofa (`sofa`, its pose then `resting`) and what it is doing in the lounge just now (`act`: `sip`, `snack`, `stretch`, or `null`). It is never told names, tabs, machines, models or what anyone said. `prefs` has `reduceMotion` and `theme` (`night` or `day`).

**Following walks.** Tilefold walks its agents: from their desk to the lounge, to the coffee counter, over to another agent to talk, in and out of the elevator. A live look that registers `room.onWalkers` (before it is ready) follows them: then, and only then, agents walk under your look, and before each frame you are told everyone on their way, by the same random ids: where they are now (`at`), which way they face on screen (`face`: 1 right, -1 left), whether they walk toward the back wall (`away`), how far through a step they are (`step`, 0 to 1), whether they stand still on the way (`standing`), whether they are leaving the floor into the elevator (`leaving`), and their scale (`k`). At most 64. Draw each listed agent there instead of at its `at` in the scene, which is where it is going. A look that doesn't register `onWalkers` shows everyone in place, as before.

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
