# Agent Room Looks (example)

Two looks for Tilefold's **Agent Room**, where every AI agent in a window is a small figure at a desk: **Paper Office**, a warm office of wood and paper, and **Greenhouse**, a bright room of potting benches, ferns and lanterns. Each look has night and day colors, its own desk, chair, plant, lamp, sofa, table and counter, and figures that wear each agent's own colors. Paper Office is a format 2 look: its figures walk with their own steps, sit on its sofa in their own pose, and hold its own mug and snack. Zoomed out to the whole building, around a lobby, Paper Office also draws the lobby with its own counter, sofas and table, in warm paper colors.

This tile has no code. It is a `tile.json`, its strings in twelve languages, and the `room/` folder:

```
room/looks/paper.json        the Paper Office template
room/looks/greenhouse.json   the Greenhouse template
room/looks/paper-*.svg       its pieces
room/looks/greenhouse-*.svg  its pieces
room/looks/fig/*.svg         the figures, one per pose, shared by both looks
room/looks/fig/walk-*.svg    Paper Office's walking rig: body, head, back of the head, leg, arm
room/looks/fig/rest.svg      Paper Office's resting figure (its mug is a prop)
room/looks/fig/sofa.svg      Paper Office's figure on the sofa
room/looks/paper-mug.svg     Paper Office's mug and snack
room/looks/paper-snack.svg
```

## Try it

1. Copy this folder into your tiles folder (**Settings → Tiles → Open tiles folder**), then click **Reload tiles** and **Allow**. It asks for one low-risk permission, `room.template`.
2. Open the Agent Room: **Show or hide the Agent Room** in the command palette.
3. Pick **Paper Office** or **Greenhouse** under **Look** in the room's header.

Needs Tilefold 0.1.70 or later; the lobby in the whole building shows from Tilefold 0.1.71 (earlier versions skip it).

## Make your own

Start from these files and read [Agent Room looks](../../docs/room-looks.md). Check your look with `npx @tilefold/tile-tools validate` and see it with `npx @tilefold/tile-tools preview`.

Copyright (c) 2026 Tilefold. Released under the MIT License.
