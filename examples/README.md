# Example tiles

Tiles to try and to start from, from a few lines to complete tiles with their own tests. Each folder has its sources in `src/`, its strings in `locales/` and a built `main.js`, so you can try one without building it: copy the folder into your tiles folder (**Settings → Tiles → Open tiles folder**), then click **Reload tiles** and **Allow**.

To build one yourself:

```sh
cd examples/hello
npx @tilefold/tile-tools build
```

## The examples

| Example | What it is | Needs Tilefold |
|---|---|---|
| `agent-pack` | Adds any AI coding agent to your own agents, typed in its panel or picked from ready-made ones (Grok Build, Kimi CLI, Mistral Vibe…), each confirmed first | 0.1.27 |
| `hello` | The smallest useful tile: a setting, a command and translated messages | any |
| `break-timer` | A break reminder written in TypeScript that survives a restart | any |
| `with-npm-package` | A tile that bundles an npm package | any |
| `tilefold-pet` | A pet that roams over your panes, naps when you step away and loves a pat: Tessa the tile creature, Coco the poodle, Biscuit the terrier, Pebble the penguin, Volta the spark fox or Rumble the T. rex | 0.1.4 |
| `tilefall` | A falling-blocks game | 0.1.4 |
| `orbit-guard`, `brickfold`, `girder-jump` | Arcade games: a shooter, a brick breaker and a platformer | 0.1.4 |
| `service-status` | A service's status, from a public web page | 0.1.6 |
| `github-inbox` | Your GitHub notifications, with an API key | 0.1.6 |
| `shell-tips` | Shell tips written by Claude | 0.1.6 |
| `weather-card` | Today's weather on a card, with an optional summary by Claude | 0.1.6 |
| `pipeline-board` | Your CI pipelines on a card, with a sign-in | 0.1.6 |
| `tuneboard` | A music player card with a sign-in and a page of its own | 0.1.7 |
| `watchpane` | A YouTube player over your panes, with a control dock under it that you can drag anywhere and a list of videos beside it (in a small window of its own before Tilefold 0.1.11) | 0.1.10 |
| `folder-tree` | The folder you're working in, as a tree docked beside your panes, with what your coding agents are reading and changing in it and the recent files pinned at the bottom; also in a window of its own. Agents report through hooks in `hooks/`. Adds, renames, moves and trashes files, and opens new ones ready to edit. Keeps a list of pinned folders to switch between while you work elsewhere, and pins any folder you type or pick. Shows you the file open in Tilefold's document viewer, whoever opened it ([README](folder-tree/README.md)) | 0.1.9 (activity colours and pinned Recent: 0.1.11; changing files: 0.1.16; Add a folder: 0.1.25; the viewer's file: 0.1.26) |
| `gomoku` | Five in a row against another developer, on a board docked beside your panes: start a game and send its code, the other player joins with it in their Tilefold, and each move reaches the other board as it's played. Or play an AI agent in one of your panes, which reads the board and plays through the tile's commands. Its page keeps a WebSocket open to a room relay that could carry any game or a chat ([README](gomoku/README.md)) | 0.1.7 (docked beside the panes: 0.1.20) |
| `tilego` | The game of Go (9 × 9, 13 × 13 or 19 × 19) against another developer through the same room relay, or against an AI agent in one of your panes that reads the board, plays its stones and passes, and marks the dead stones through the tile's commands. Captures, ko, passing, marking dead stones together and area scoring with komi ([README](tilego/README.md)) | 0.1.7 (docked beside the panes: 0.1.20) |
| `quiz` | Quizzes on a borderless card floating over your panes (drag it by its top bar, resize it by its corner), docked beside them (Tilefold 0.1.20), or in a panel beside them, in your theme's colors: a terminal quiz to start, and quizzes the AI agent in a pane makes from your own files; each keeps its progress and best score; ask a tutor about a question (hints only until you answer), or one of your agents with `@name`, with every question and answer kept per question; look back at the questions you've answered ([README](quiz/README.md)) | 0.1.11 (agents' quizzes 0.1.14, docked and theme colors 0.1.20, the tutor agent 0.1.27, `@name` 0.1.72; a window of its own from 0.1.7, the panel from 0.1.9) |
| `whiteboard` | A board docked beside your panes where the AI agent in a pane explains by drawing: it shows the code or text, then draws over it a step at a time, with arrows, highlights, notes, diagrams and 3D models. The 3D models float in windows you move, resize, fold away and make see-through, and you can draw on them. Point at something and ask, and your question goes to the agent; the agent can also point at things in your own panes ([README](whiteboard/README.md)) | 0.1.14 (docked beside the panes: 0.1.20; asking from the board and pointing in your panes: 0.1.23) |
| `manager-board` | What you, your manager agents and the agents they start said and did, on a board docked beside your panes: what waits on you, what each agent pane is doing now, and every prompt, reply, message, request, heartbeat and schedule run, as a timeline by hour or as lanes across time. Narrow it to a manager's team, a project or a fold, read long texts in full and export it as Markdown or JSON ([README](manager-board/README.md)) | 0.1.27 |
| `prompt-polish` | Corrects the prompts you write to AI agents in the language you choose, with Claude and your own Anthropic key or, with no key, by a polish agent of its own in a tab Tilefold opens for it: every fix shown in place with its reason, your own words kept wherever you click, and the result sent from Tilefold's ask card, or put back in Tilefold's own input box by its ✦ Polish button there, highlighted with Undo. Each pane has its own prompt. A small Polish pill by the pane's input opens it when you want it; it can also stay open over the pane or sit beside the panes; code, paths and links are never changed ([README](prompt-polish/README.md)) | 0.1.23 (over the pane: 0.1.11; beside the panes: 0.1.20; the input box's button and the polish agent: 0.1.27) |
| `screensaver-themes` | Two themes for Tilefold's screensaver: falling green code (Matrix) and a starfield, in a color and at a speed you choose. Pick one in **Settings → Screensaver → Theme** | 0.1.12 |
| `room-3d` | A live, 3D look for Tilefold's Agent Room drawn with Three.js in Tilefold's walled-off worker: lit desks, glass rooms and figures that type, wave and rest, lined up exactly under Tilefold's names; with a still look for when 3D can't run ([README](room-3d/README.md)) | 0.1.70 |
| `room-looks` | Two looks for Tilefold's Agent Room, a paper office and a greenhouse, as pictures and colors only: no code at all. Pick one with **Look** in the room's header ([README](room-looks/README.md)) | 0.1.70 |
| `web-view` | The web app you're building, in a browser beside your panes: one page per address (say one per localhost port, or a range such as 3000-3010), which your AI agents can open, read and test, and where you can point at an element for them ([README](web-view/README.md)) | 0.1.11 |

Each tile's commands are in the command palette under its name, and its settings in **Settings → Tiles**.

**Tiles that use an account** (an API key or a sign-in) show what to do on their card in Settings → Tiles, under **Keys**. Those that need more than that have a README in their folder.

## Making one your own

Copy an example's folder, give the tile your own `id` in `tile.json` (`you.my-tile`), change what you like and build it. The guides in [docs](../docs) explain every part of a tile.

Copyright (c) 2026 Tilefold
Released under the MIT License.
Last updated: 2026-11-06 by Tilefold
