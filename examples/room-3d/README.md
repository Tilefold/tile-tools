# Studio 3D (example)

A **live look** for Tilefold's **Agent Room**, drawn in 3D with Three.js: a lit floor and walls, a glass box for each space, a desk with a screen that glows while its agent works, and the agents as small figures in their own colors that type, raise a hand, rest and sway. When one agent talks to another, a light flies between them. It follows walks: when Tilefold walks an agent somewhere (to the lounge, the coffee counter, or over to talk), its figure walks there too, bobbing with each step.

It also offers **Studio (still)**, a still look Tilefold draws when the 3D one can't run: when the system asks for less motion, or when the look is stopped for being too slow or failing.

```
room-src/live/studio-3d.js   the look's source (imports three)
room/live/studio-3d.js       its build, what Tilefold runs
room/still/                  the still look: template, pieces and figures
```

## How it stays safe

The script runs in a worker of its own that has no network, can't load other scripts and gets no `tf`. It is told only where each agent stands, its pose, state and colors, under random ids that change every time the room opens; never a name or anything an agent said. The tile asks for `room.liveLook` and `room.template` and nothing else. Tilefold draws every name, bubble, badge and button over it.

## Lining up with Tilefold

Tilefold places names and bubbles with its own isometric projection. `roomCamera` writes that same projection as Three.js's projection matrix, so each figure stands exactly under its name, whatever the room's size.

## Try it

1. Copy this folder into your tiles folder (**Settings → Tiles → Open tiles folder**), then **Reload tiles** and **Allow**.
2. Open the Agent Room (**Show or hide the Agent Room** in the command palette) and pick **Studio 3D** under **Look**.

Needs Tilefold 0.1.70 or later, and a Mac whose graphics support WebGL in a worker.

## Change it

Edit `room-src/live/studio-3d.js`, then `npx @tilefold/tile-tools build` and **Reload tiles**. See [Agent Room looks](../../docs/room-looks.md).

Copyright (c) 2026 Tilefold. Released under the MIT License.
