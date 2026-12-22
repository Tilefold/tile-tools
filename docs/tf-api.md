# The tf API

A tile is one function. Tilefold calls it once with `tf`, the tile's only way to reach the app:

```js
export default (tf) => {
  tf.setting("name", "", tf.t("setting-name"));
  tf.command(tf.t("cmd-hello"), () => tf.toast(tf.t("hello", { name: tf.settings.get("name") })), {
    id: "say-hello",
  });
};
```

Everything else a Web Worker normally has for leaving its sandbox is removed: `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `WebTransport`, `importScripts`, nested workers, `BroadcastChannel`, `indexedDB`, `caches` and `navigator.sendBeacon`. Timers, `Promise`, `Intl`, `TextEncoder`, `crypto.getRandomValues`, `atob` / `btoa` and the rest of the language are there.

For TypeScript, the types of everything below come with Tile Tools 0.2.0 and later: `import type { Tf } from "@tilefold/tile-tools/tf"`.

## How a tile runs

1. **The check (dry run).** When Tilefold loads a tile, it runs the function once in a dry run to learn what the tile adds. Handlers are never called, every `tf` call does nothing (and `tf.net.fetch` never settles), and the function must return within two seconds. Tilefold shows the user what the tile adds and asks for, and waits for them to allow it.
2. **The live run.** The tile's worker starts the first time it is needed: one of its commands runs, or an event it listens to happens. The function runs again, and must register **exactly the same things in the same order** as in the check. If it doesn't, the tile fails to start with "the tile registered different things than when it was checked".
3. **Handlers.** Tilefold calls your command and event handlers by id. Each one has a time budget: **half a second for an event, ten seconds for a command**. A handler that runs over its budget stops the tile's worker, because it may be stuck in a loop.
4. **Failures.** A tile that crashes three times within five minutes is turned off; the user turns it on again in Settings → Tiles. A listener that runs over its budget five times within ten minutes is skipped for the rest of the session.

So:

- **Register first.** Call `tf.command`, `tf.setting` and `tf.on` at the top of your function, before any `await`, and the same way every time. Don't register depending on settings, storage or the time of day.
- **Return quickly, work in the background.** A handler that starts something slow, such as a request, a question to Claude or an animation, should start it and return:

  ```js
  tf.command(tf.t("cmd-check"), () => {
    void check(); // check() is async and may take thirty seconds; the command returns at once
  }, { id: "check" });
  ```

- **Keep your own state in variables.** The worker keeps running between handler calls until Tilefold quits or the tile is turned off, so module-level variables and timers live on.
- **Use `tf.store` for what must survive a restart.**

## Registering

### tf.command(title, handler, options?)

Adds a command to the palette.

| Argument | |
|---|---|
| `title` | What the palette shows, at most 120 characters. Translate it with `tf.t`. Control and bidirectional characters are dropped and white space is folded to single spaces (Tilefold 0.1.30), so a title shows as plain text |
| `handler` | `(input) => unknown`, with ten seconds to finish. `input` is `null` when the user runs it |
| `options.id` | A short id, unique within the tile: a lowercase letter, then lowercase letters, digits or hyphens. Made from the title when left out, which breaks when the title is translated, so **always give one** |
| `options.key` | A default shortcut: one string for every platform, or `{ mac, other }` |
| `options.input` | What AI agents may pass the command, in up to 300 characters (`"{ title, column? }: the card to add"`). Line ends are kept; other control and bidirectional characters are dropped (Tilefold 0.1.30). Leave it out for a command that takes no data |

Shortcuts are modifiers (`Ctrl`, `Alt`, `Shift`, `Meta`) and one key, joined by `+`: `"Ctrl+Alt+N"`, `{ mac: "Alt+Meta+H", other: "Ctrl+Alt+H" }`. `Meta` is ⌘ on macOS. Keys are physical keys, so they work on any keyboard layout: `A`–`Z`, `0`–`9`, `F1`–`F12`, and names such as `ArrowUp`, `Enter`, `Tab`, `Comma`, `BracketLeft` and `Space`. Every shortcut needs `Ctrl`, `Alt` or `Meta` (or is a function key), so it can never swallow typing. Users can change the shortcut in Settings → Keyboard, where tile commands have their own group. Tiles never see key presses; a shortcut runs the command.

**Add your main command first.** The first command a tile adds is its main one, usually *Show or hide* or *Open*. The palette lists a tile's commands in the order it added them, and from Tilefold 0.1.30 its Index sort (by name) still puts the main command first among the tile's commands, so someone who types your tile's name finds it at once. Users can also pin any command to the top of the palette themselves.

#### Commands AI agents call with data

AI agents in the user's panes (Claude Code, Codex and others) can run a tile's commands through Tilefold's `tile_run` tool, after the user allows it once. A command with `options.input` also takes data from them, and what its handler returns goes back to the agent. So a tile can be a board, list or form that the user and an agent both work on:

```js
const cards = [];
tf.command(tf.t("cmd-add-card"), (card) => {
  if (!card || typeof card.title !== "string") throw new Error("give a card a title");
  cards.push({ title: card.title.slice(0, 200), column: card.column ?? "todo" });
  void tf.panel?.show({ title: "Board", rows: cards.map((c, i) => ({ id: String(i), label: c.title, detail: c.column })) });
  return { cards };
}, { id: "add-card", input: "{ title, column? }: the card to add" });
```

- Agents see each command's id, title and `input` text with `tile_list`, then call `tile_run` with `command` and `input`. Describe the input so an agent gets it right the first time.
- The handler gets the agent's input as its argument: any JSON value, at most 16 KB. Check it like any data from outside; the agent decides what it sends. A thrown error goes back to the agent as the reason.
- Return plain data: text, numbers, true/false, lists and objects (dates become text, functions are dropped), at most 64 KB as JSON. A command run from the palette gets `null` and its return value is ignored.
- A command without `options.input` never gets input: Tilefold refuses it before anything runs.
- Adding `options.input` to a command asks the user to approve the tile again, since agents can then send it data. Changing only the description doesn't.
- Needs Tilefold 0.1.14 or later; an older Tilefold ignores `input` and runs the command with `null`.

### tf.setting(key, default, description, options?)

Adds a setting under the tile's card in Settings → Tiles.

| Argument | |
|---|---|
| `key` | A letter, then letters, digits, `_`, `.` or `-`, at most 64 characters, unique within the tile |
| `default` | `true` / `false` gives a switch, a number gives a number box, text (at most 1,000 characters) gives a text box |
| `options.multiline` | `true` on a text setting without choices: a box of several lines in Settings, holding up to 8,000 characters (Tilefold 0.1.27) |
| `options.list` | A list of entries the user adds, edits and removes one at a time in Settings (Tilefold 0.1.27): `{ fields, max, title }`, where `fields` is 1 to 4 `{ key, label, multiline?, max? }` (`key` a lowercase letter, then letters or digits; `max` 1 to 4,000 characters, 200 when left out), `max` is the most entries (1 to 50, 20 when left out) and `title` the field each entry is shown by (the first when left out). The default is a list, usually `[]`, and the value a list of objects with exactly those fields as text. Older Tilefolds refuse a tile with an `options.list` setting, so register one only where `tf.settings.set` exists |
| `description` | The label, at most 200 characters. Translate it with `tf.t` |
| `options.choices` | A drop-down instead: 2 to 24 entries, each a string or `{ value, label }` (values at most 64 characters, labels at most 80). The default must be one of the values |

```js
tf.setting("corner", "bottom-right", tf.t("setting-corner"), {
  choices: [
    { value: "bottom-right", label: tf.t("corner-bottom-right") },
    { value: "bottom-left", label: tf.t("corner-bottom-left") },
  ],
});
```

### tf.settings.get(key)

The setting's current value, at once (not a promise): the user's value when it fits the setting's type, otherwise the default. When the user changes a setting, the tile gets `setting.changed` with `{ key }`.

### tf.settings.set(key, value)

Changes one of your tile's own settings, as the user could in Settings → Tiles (Tilefold 0.1.27): for something the user did on your page, such as adding an entry to a list setting. The value must fit the setting as registered (its type, its choices, its length), else it rejects with a `TypeError`; your tile then gets `setting.changed`, as for the user's change. At most 30 changes a minute (`RateLimitError`). Tilefold records that the tile changed the setting, never the value.

```js
tf.setting("cases", "", tf.t("setting-cases"), { multiline: true });
// Later, when the user saves a case on the tile's page:
await tf.settings.set("cases", `${tf.settings.get("cases")}\n\n${name}\n${rules}`.trim());
```

### tf.on(event, handler)

Listens to an event. `handler(payload)` has half a second to finish. A tile may register at most 50 commands, 50 settings and 50 listeners.

A listener that runs too long five times in ten minutes is skipped for the rest of the session, and a command has ten seconds. So when a handler starts something that waits for the user, such as `tf.fs.trash` (Tilefold asks first) or `tf.panel.edit`, start it without returning or awaiting it: `tf.on("panel.menu", (e) => void act(e))`.

| Event | When | Payload |
|---|---|---|
| `app.ready` | Tilefold has started and loaded its tiles; also after **Reload tiles** and after the user changes the language, when tiles are loaded again | `{}` |
| `window.focused` | Tilefold's window gains focus | `{}` |
| `window.blurred` | Tilefold's window loses focus | `{}` |
| `user.idle` | Once for every whole minute without keyboard or pointer input | `{ minutes }` |
| `user.active` | Input comes back after at least a minute idle | `{}` |
| `setting.changed` | The user changed one of this tile's settings | `{ key }` |
| `curtain.dismissed` | The user dismissed this tile's curtain | `{}` |
| `overlay.pointer` | The user clicked or dragged one of this tile's overlay items | `{ item, type, x, y }` |
| `overlay.layout` | The panes moved, opened, closed or changed focus | the layout |
| `overlay.hidden` | The user hid this tile's overlay | `{ by: "user" }` |
| `page.message` | The tile's page sent a message (`window.tilefold.post`) | `{ message }` |
| `page.closed` | The tile's page closed, whatever closed it | `{}` |
| `page.undocked` | The user moved the tile's page out of the dock beside the panes; show it again where it should go (Tilefold 0.1.20) | `{}` |
| `theme.changed` | Tilefold's theme changed: another theme, light or dark, or the system's appearance (Tilefold 0.1.20) | `{ mode, name, colors }` |
| `pane.cwd` | The focused pane's folder changed: another pane or tab, or a `cd` (needs `pane.cwd`; Tilefold 0.1.9) | `{ path }`, `null` when none is known |
| `pane.list` | A pane opened, closed, was renamed, moved folder or took focus (needs `pane.list`; Tilefold 0.1.11) | `{ panes }`: `[{ session, name, folder, focused }]` |
| `panel.click` | A row of the tile's docked panel was clicked (needs `window.panel`; Tilefold 0.1.9) | `{ row, action }`, action `activate`, `expand` or `collapse` |
| `panel.menu` | An item of a panel row's right-click menu was chosen (Tilefold 0.1.16) | `{ row, item }`, row `null` for the empty space |
| `panel.dblclick` | A panel row was double-clicked, after the two `panel.click` events its clicks send (Tilefold 0.1.16) | `{ row }` |
| `panel.closed` | The user closed the tile's panel, another tile's panel replaced it, or the user left the tab a `perTab` panel is open on | `{ by }`, `user`, `replaced` or `tab` |
| `panel.opened` | The user came back to a tab a `perTab` panel is open on (Tilefold 0.1.16) | `{ by }`, `tab` |
| `browser.navigated` | The tile's browser finished loading a page, or the page's title changed (needs `browser`; Tilefold 0.1.11) | `{ url, title }` |
| `browser.closed` | The user closed the tile's browser window | `{ url }` |
| `viewer.opened` | The document viewer showed a file inside one of the panes' folders: the user opened it, or an AI agent did to point at something (needs `fs.list`; Tilefold 0.1.26) | `{ path }` |
| `input.action` | The user clicked one of the tile's buttons in the agent input box (needs `input.actions`; Tilefold 0.1.27) | `{ action, request, text, language, spot }`; for a view button (Tilefold 0.1.29) `{ action, view: true, language, spot }` |
| `input.cancelled` | The user clicked × beside the tile's spinning button to stop waiting (needs `input.actions`; Tilefold 0.1.27) | `{ request }` |

Events carry only these facts. A tile never learns which key was pressed, where the pointer is outside its own items, or what a pane shows.

`tf.guard` and `tf.rewrite` (stopping or changing what happens) are planned and throw in this version.

## Strings: tf.t(key, args?)

Formats a message from the tile's `locales/<lang>/tile.ftl` in the user's language, falling back to English (`locales/en/tile.ftl`), and returns it at once. A missing key returns the key itself.

```ftl
# locales/en/tile.ftl
cmd-hello = Hello: Say hello
hello = Hello, { $name }!
unread = { $count ->
    [one] One unread message
   *[other] { $count } unread messages
}
```

```js
tf.t("hello", { name: "Ada" }); // "Hello, Ada!"
tf.t("unread", { count: 3 }); // "3 unread messages", numbers formatted for the user's language
```

Messages are [Fluent](https://projectfluent.org). Variables, plurals and other selectors, message references and terms work. Like Fluent, `tf.t` wraps each variable in invisible isolation marks (U+2068, U+2069) when it is mixed with text, so right-to-left and left-to-right text don't mix up. Compare translated strings in tests with a pattern, not an exact string. Tilefold's languages are `en`, `es`, `fr`, `de`, `pt-BR`, `it`, `ja`, `ko`, `zh-CN`, `ru`, `ar` (right to left) and `hi`.

## Talking to the user

### tf.toast(message)

Shows a short notice, at most 300 characters. A tile may show 5 notices in 10 seconds; more fail with `RateLimitError`.

### tf.log.info(text) · tf.log.warn(text) · tf.log.error(text)

Writes a line (at most 1,000 characters) to the tile's **Log** in Settings → Tiles. For you and for curious users; not shown otherwise.

### tf.audit(action, details?)

Adds a record to Tilefold's activity log, which users can read and export. `action` is one word of letters, digits and hyphens with no dots (`"status-changed"`). It is recorded as `tile.<tile id>.<action>`, with your tile id and version. `details` is plain JSON, at most 4 KB.

Record what the tile **did** (checked, sent, changed). Never record secrets, and think twice before recording what the user typed or what a service sent back: a count is usually enough.

## Storage: tf.store

The tile's own key-value storage, kept by Tilefold across restarts and separate from every other tile's.

| Call | Returns |
|---|---|
| `tf.store.get(key)` | The value, or `null` when there is none |
| `tf.store.set(key, value)` | `null`. The value must be plain JSON (objects, arrays, strings, finite numbers, booleans, `null`) |
| `tf.store.delete(key)` | `true` when there was a value |

Keys are 1 to 128 visible characters without spaces. Don't keep API keys or tokens here; declare them in `tile.json` and let Tilefold keep them in the keychain.

## The window

### tf.curtain.show(options?) · tf.curtain.hide()

Needs `window.curtain`. Covers Tilefold with a blurred curtain, for example when the user steps away.

| Option | |
|---|---|
| `message` | A short message on the curtain (at most 200 characters) |
| `plain` | `true` for the blur only, without a message |
| `dim` | How dark the tint is, 0 to 100 |
| `lock` | `true` (needs `window.lock` too) makes it a lock that only the user's unlock methods open: their passcode, Touch ID or Mac password, set in Settings → Screen lock |

`hide()` takes down only this tile's curtain, and never a lock: a lock opens only for the user. When the user dismisses the curtain, the tile gets `curtain.dismissed`. Turning the tile off takes its curtain down, but not its lock. Locking fails with `LockNotSetUpError` when the user hasn't set up an unlock method, and with `NotSupportedError` where Tilefold has no screen lock.

### tf.window.protect(on)

Needs `window.protect`. `true` leaves Tilefold's window out of screen sharing, recordings and screenshots; `false` undoes it, but only if this tile turned it on. Turning the tile off undoes it too.

## Pictures and sounds

`tf.overlay` draws pictures and animations above the panes (`window.overlay`), and `tf.sound.play` plays short sounds (`sound.play`). Both are in [Overlays and sounds](overlays-and-sounds.md).

## Asking the user's agent

`tf.agent.ask({ question, about })` needs `agent.ask` (Tilefold 0.1.23). It brings a question to the AI agent in the pane the user works in, such as one the user typed on the tile's page. Tilefold opens its ask card at the top of the window with the question and a line naming your tile and `about`, and the user presses Return to send it, edits it, or drops it. Your tile never types into a pane. It resolves `{ shown, why }`: `why` is `busy` while a card is already open, or `no-pane` when there's no pane to send to, so keep the question somewhere the agent can still find it, as the Whiteboard keeps it on its board.

With `agent.ask.to` too (rated high, Tilefold 0.1.72), `tf.agent.ask({ question, about, to })` names the agent instead: `to` is the name of the agent's pane, as `tf.pane.list` gives it (case and runs of spaces don't matter; at most 80 characters). Only agents in panes on this Mac are found, never a tile's helper, and only when exactly one agent has that name; the card then always says who it goes to, and the user still sends it or picks another. `why` is then `no-agent` (no agent has that name) or `ambiguous` (more than one does). Without `agent.ask.to`, passing `to` fails with `PermissionDeniedError`. Check `tf.agent.askTo` first: it is `true` where `to` is understood, and an older Tilefold ignores `to` and opens the card for the pane the user works in. To get an answer back, give the agent one of your tile's commands to run with a one-time id, as the Quiz's `tutor-answer` does, and accept only the id you're waiting for.

`tf.agent.helper({ agent, question, about })` needs `agent.helper` (Tilefold 0.1.27). It gives your tile an AI agent of its own, so the agent the user works with is never interrupted. The first time (or after the user closed it), Tilefold opens a tab in the background named after your tile and starts `agent` there (`claude`, `codex`, `gemini`, `cursor`, `agy` or `opencode`; let the user pick it in a setting), in a folder of your tile's own (`~/.tilefold/tile-helpers/<tile>`). Nothing is typed until the agent is past its first questions, such as whether to trust that folder: the user answers them in its tab, which comes to the front if they take a while. Then it types `question` to that agent, with a line naming your tile and `about`, without the ask card. It resolves `{ sent: true, opened, name }` or `{ sent: false, why, opened, name }`, where `name` is what the user renamed the agent's pane to (or `null` while it keeps your tile's name; call the agent by it in your UI), and `why` is `busy` (the agent works or waits on the user), `you-are-typing` (the user types in its tab) or `not-started` (the agent wasn't ready within two minutes, for example because it isn't installed or its first questions weren't answered). The first call can take a while, so start it without awaiting it in a listener. The agent there may run your tile's commands without asking, so give it one to hand its work back, as Promptsmith's Hand back command does.

`tf.agent.helperStatus({ agent })` and `tf.agent.helperStart({ agent, show, restart })` need `agent.helper` too (Tilefold 0.1.27). `helperStatus` resolves `{ state, name }`, with `state` `none` (your helper isn't running that agent), `stopped` (its tab is there but no agent runs in it, as after a reload; a start replaces the tab), `starting` (not past its first questions yet), `ready` or `busy`. `helperStart` starts your helper without typing anything, so it is ready before the first request: its tab opens in the background and comes forward only while the agent asks something. It resolves once the agent is ready or gave up, to `{ state, opened, name }` with `state` `ready`, `busy` or `not-started`. `show: true` brings the agent's tab to the front and leaves it there, for when the user wants to see it; `restart: true` closes your tile's own helper tabs first and starts a new one, for when the user says it's stuck. Starts count toward the six calls a minute. Promptsmith starts its polish agent when its card opens and offers **Show the polish agent** and **Restart the polish agent**.

By default your helper finishing a turn doesn't count as needing the user: your tile takes the answer, so it adds nothing to the Dock badge, the sidebar's needs-you count, the sound or the alerts. A helper that does longer work the user would want to go and look at can pass `notifyDone: true` to `tf.agent.helper` or `tf.agent.helperStart` (Tilefold 0.1.37), and its finished turns count like any agent's. Pass it on every call that should count: a call that leaves it out, or passes `false`, makes them quiet again. Your helper asking the user for input always counts, and the user's own notification settings still decide how they are told. Promptsmith leaves it out, since it reads the answer itself.

`tf.agent.define({ name, command, title, clear })` needs `agent.define` (Tilefold 0.1.27). It offers the user an AI coding agent Tilefold doesn't know, to add to **Settings → Agents → Your own agents**: a tile that knows how to start Kimi CLI or Grok Build, say. Tilefold asks the user first, in its own dialog showing your tile, `name` and the exact `command`; nothing is added unless they press **Add agent**. `command` is the program and its options, separated by spaces, with only letters, digits and `. _ , : = @ % + / ~ -` (characters a shell never treats as special), so a definition can never run a second command; anything else fails with `TypeError`. `title` (optional) is words the agent shows in its terminal title, for recognizing it; `clear` is what clears its context (`"/clear"`, the default, `"/new"`, or `""` for none). It resolves `{ added: true, id }`, or `{ added: false, why }` with `why` `declined`, `full` (the user has 20 agents of their own), `refused`, or `exists` (the same command is defined already, with its `id`). One question at a time (`BusyError`) and three a minute (`RateLimitError`). Once added, the agent can be your helper too: pass its `id` to `tf.agent.helper`.

## Buttons in the agent input box

`tf.input.action({ id, label })` needs `input.actions` (Tilefold 0.1.27). It adds a button to the box where the user writes to an AI agent. A click arrives as the `input.action` event with the box's text (secrets masked) and a one-time `request`; answer with `tf.input.replace(request, { text })`, which Tilefold shows highlighted with Undo and never sends, or `tf.input.release(request)`. With `view: true` (Tilefold 0.1.29) it is a view button: it only shows or hides the tile's own view, shows while the box is empty, stays clickable while the tile works, and its click carries no text and no request. See [Buttons in the agent input box](input-actions.md).
## Your agents' timeline

`tf.timeline` needs `agent.timeline` (Tilefold 0.1.27), which Tilefold marks as high risk because it shows what the user and their agents said in panes. It is read-only: what the user asked an agent and what it replied, messages between panes, the panes an agent asked to open and what the user answered, heartbeat nudges, heartbeats that ended and schedule runs. The Manager Board example draws it as a timeline and as lanes.

- `tf.timeline.events({ filter, before, limit })` resolves `{ events, next }`, newest first. Pass `next` as `before` for the older page; it is `null` at the start of history. `filter` is `{ kind: "all" }`, or `team`, `project` or `fold` with a `value` from `filters()`. Each event has `id`, `at`, `kind` (`turn`, `message`, `ask`, `nudge`, `heartbeat`, `run`), `pane`, `to`, `who` (`you`, `agent`, `tilefold`, `schedule`), a one-line `summary`, `more`, `status`, `project` and `detail`. A turn's `detail` has `cli`; since Tilefold 0.1.38 an agent's line read from Claude Code may also have `actions`, the tools it called after writing that line, each `{ tool, target }` (a command's first line, a file's path, a search's pattern, or `""` for other tools), cleaned and with secrets masked, at most 40.
- `tf.timeline.fullText(id)` resolves the whole text of an event whose `more` is true.
- `tf.timeline.filters()` resolves `{ managers, projects, folds }`, and `tf.timeline.now()` the agent panes open now, each with its `name`, `agent`, `state` (`ready`, `idle`, `busy`, `asking`) and `role`.
- `tf.timeline.export({ filter, format })` shows Tilefold's save dialog and writes Markdown or JSON with the full texts there. It resolves `{ saved, events, truncated }` (the file's name, never its folder) or `{ cancelled: true }`.

Summaries and texts arrive cleaned of control characters; still set them as text, never as HTML.

## The internet, keys and sign-ins

`tf.net.fetch(url, init?)` sends a request through Tilefold to a host the tile asked for with `net:<host>`. `tf.auth.has(name)` says whether the user has entered a key or signed in for a credential declared in `tile.json`. Both are in [Network, keys and sign-ins](network.md).

## A web page of its own

`tf.page.open(options?)`, `tf.page.close()` and `tf.page.post(message)` show the tile's own web page from its `page/` folder, in a window or hidden, and talk to it with messages (`page`, Tilefold 0.1.7); `tf.page.dock(spot)` moves a page docked in Tilefold's window (Tilefold 0.1.11), and `tf.page.open({ side: true })` docks it beside the panes (Tilefold 0.1.20). See [Tile pages](tile-pages.md).

## Tilefold's theme

`tf.theme()` resolves to how Tilefold is drawn: `{ mode, name, colors }`, with `mode` `"light"` or `"dark"`, the theme's `name`, and CSS `colors` by name (`pane` is a pane's background; the rest are `surface`, `surfaceRaised`, `surfaceHover`, `canvas`, `border`, `borderStrong`, `text`, `textSecondary`, `textMuted`, `accent`, `accentSoft`, `onAccent`, `success`, `error`, `warning`, `info`, `focusRing`). `theme.changed` carries the same when it changes. It needs no permission and is missing before Tilefold 0.1.20. A tile's page gets the same as CSS variables; see section 9 of [Tile pages](tile-pages.md).

## A docked panel

`tf.panel.show({ title, subtitle, rows })` docks a panel beside the panes that Tilefold draws from your rows, and `tf.panel.hide()` takes it away (`window.panel`, Tilefold 0.1.9). See [Panels](panels.md).

## A browser window

`tf.browser.open(url?)` opens a browser window that Tilefold draws, with its own bar (address, back, forward, reload, open in the default browser) above the page, and resolves to `{ url, title }`. Any `http` or `https` address opens, local ones such as `localhost:5173` included: a bare local host gets `http://`, any other name `https://`. Without an address the window opens empty, waiting for the user to type one. `tf.browser.open(url, { docked: true })` shows it beside the panes instead, on the right like a tile's panel, and `tf.browser.dock(true)` or `dock(false)` moves an open page between the two without reloading it; `open` and `info` say where it is (`docked`). `tf.browser.go(url)`, `back()`, `forward()`, `reload()` and `close()` steer it, and `tf.browser.info()` resolves to `{ url, title }`, or `null` while it is closed (`browser`, Tilefold 0.1.11). The tile never sees what the page shows, and the page can't reach Tilefold. `browser.navigated` tells you where it went. A refused address (`file:`, `javascript:`, a user name and password in it) rejects with `BrowserError`. The `web-view` example uses it to preview the app you're building.

A tile can keep several pages open at once, for example one for each port of the app being built. `tf.browser` is the tile's first page, and `tf.browser.page(name)` is another page with the same methods, named with 1 to 32 lowercase letters, digits and dashes (`"3000"`, `"api"`; a bad name throws `TypeError`). Each page has its own bar, address and history; pages docked beside the same tab stack one above the other. `browser.navigated` and `browser.closed` for a named page carry `page: name`, and so do the results of its `open` and `info`. The pages share the tile's permission and its website data. AI agents in Tilefold see each page as `<tile id>:<name>` (the first page as the tile id), so the user can ask an agent to work with a given one.

```js
const app = tf.browser;                 // localhost:5173
const api = tf.browser.page("3000");    // localhost:3000
await app.open("localhost:5173", { docked: true });
await api.open("localhost:3000", { docked: true });
tf.on("browser.navigated", ({ url, page }) => tf.log(page ?? "main", url));
```

## A screensaver theme

`tf.screensaver.theme(id, name, draw)` adds a theme to Tilefold's screensaver, listed in Settings → Screensaver; `draw` gets a Canvas 2D context covering the window once per frame, with the time and the user's colors (`screensaver.theme`, which a tile may only ask for alone; Tilefold 0.1.12). See [Screensaver themes](screensaver-themes.md).

## Your folders

`tf.pane.cwd()` gives the folder the focused pane is in (`pane.cwd`), `tf.pane.list()` every pane with its name, folder and session (`pane.list`, Tilefold 0.1.11), `tf.fs.list(path)` lists the names in a folder (`fs.list`), and `tf.viewer.open(path)` shows a file in the document viewer (`viewer.open`), only inside folders the user's panes are in (Tilefold 0.1.9). With `fs.write` (Tilefold 0.1.16), `tf.fs.create`, `mkdir`, `rename`, `move` and `trash` change files there, and `tf.viewer.open(path, { edit: true })` opens one ready to edit. With `fs.choose` (Tilefold 0.1.25), `tf.fs.chooseFolder({ title })` asks the user for a folder (or a panel row's `input: { kind: "folder" }` does, with `panel.input`), which the tile then reaches like a pane's folder. See [Folders](folders.md).

## Asking Claude

`tf.ai.ask(prompt | { system, messages, maxTokens, model })` asks Claude with the user's own Anthropic key, after showing the user the question. See [Asking Claude](ai.md).

## Errors

Every `tf` call that fails rejects (or throws) an `Error` whose **`name`** says why. Check the name, never the message: messages may change and may be translated.

```js
try {
  await tf.curtain.show({ lock: true });
} catch (err) {
  if (err.name === "LockNotSetUpError") await tf.toast(tf.t("set-up-lock"));
  else throw err;
}
```

A call the user hasn't allowed fails with `PermissionDeniedError`, which is also recorded in the activity log. [Limits and errors](limits-and-errors.md) lists every name.

## Checking for features

A tile may run on an older Tilefold. `tf.net`, `tf.auth` and `tf.ai` are missing on a Tilefold without tile networking and AI, `tf.page` before Tilefold 0.1.7, `tf.browser` before Tilefold 0.1.11, `tf.screensaver` before Tilefold 0.1.12, `tf.theme` before Tilefold 0.1.20, and `tf.timeline` before Tilefold 0.1.27, so check before using them and tell the user to update:

```js
if (!tf.net) return tf.toast(tf.t("update-tilefold"));
```

Copyright (c) 2026 Tilefold. Released under the MIT License.
