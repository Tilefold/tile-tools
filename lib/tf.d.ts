/**
 * Copyright (c) 2026 Tilefold
 * Author: Tilefold
 * Released under the MIT License.
 *
 * The `tf` object a Tilefold tile receives, typed.
 *
 *   import type { Tf } from "@tilefold/tile-tools/tf";
 *   export default (tf: Tf) => { ... };
 *
 * Types only: nothing here runs, and the build strips it away. `net`,
 * `auth`, `ai`, `page`, `panel`, `pane`, `fs`, `viewer`, `browser` and `screensaver` are
 * optional because an older Tilefold doesn't have them; check before use.
 *
 * Modified 2026-10-17 (panel rows per tab): a panel row's `page`.
 * Modified 2026-10-18 (screensaver themes): `tf.screensaver` and its frame.
 *
 * Modified 2026-10-20 (agent input): a command's `input`, its handler's
 * argument and return value.
 *
 * Modified 2026-10-23 (changing files): `fs.create`, `mkdir`, `rename`,
 * `move` and `trash`, `viewer.open`'s `edit`, and their error names; panel
 * right-click menus, the `panel.menu` and `panel.dblclick` events and
 * `panel.edit`; panels per tab (`perTab`, the `panel.opened` event).
 * Modified 2026-10-26 (Tilefold 0.1.20): `tf.page.open({ side })`,
 *   `tf.theme()`, and the `page.undocked` and `theme.changed` events.
 * Modified 2026-10-30 (Tilefold 0.1.23): `tf.annotate` (marks on what a
 *   pane or the document viewer shows) and the `annotate.cleared` event.
 * Modified 2026-10-31 (Tilefold 0.1.23): `tf.agent.ask` (a question for the
 *   user's agent on Tilefold's ask card).
 *
 * Modified 2026-11-03 (Tilefold 0.1.25): `tf.fs.chooseFolder`, a panel
 *   row's `input` (a text or folder field Tilefold draws) and the
 *   `panel.input` event.
 * Modified 2026-11-05 (Tilefold 0.1.26): the `viewer.opened` event; the
 *   `panel.input` event name in the list of names.
 * Modified 2026-11-06 (Tilefold 0.1.27): `tf.input` (buttons in the agent
 *   input box), the `input.action` and `input.cancelled` events, the
 *   `stopped` answer, and a layout pane's `agentInput`; `tf.agent.helper`;
 *   `tf.page.open({ seeThrough })`.
 *
 * Modified 2026-11-06 (Tilefold 0.1.27): `tf.timeline`, the agents' timeline
 *   (agent.timeline).
 * Last updated by: Tilefold
 * Modified 2026-11-10 (Tilefold 0.1.29): view buttons, `tf.input.action`'s
 *   `view: true`, and their `input.action` event without text or request.
 * Modified 2026-11-14 (Tilefold 0.1.37): `notifyDone` on `tf.agent.helper`
 *   and `tf.agent.helperStart`.
 * Modified 2026-11-15 (Tilefold 0.1.36): a folded section heading stays with
 *   no rows under it.
 * Modified 2026-11-18 (Tilefold 0.1.42): a panel's header `actions` and the
 *   `panel.action` event; a tile's `icon` (TileIcon) for tile.json.
 * Modified 2026-12-21 (Tilefold 0.1.72): `to` on `tf.agent.ask` (needs
 *   agent.ask.to) and `tf.agent.askTo`.
 */

/** JSON data, as `tf.store` and `tf.audit` accept it. */
export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

/** A shortcut such as "Ctrl+Alt+N", the same everywhere or per platform. */
export type Shortcut = string | { mac?: string; other?: string };

/** Events a tile can listen to. */
export type TileEvent =
  | "app.ready"
  | "window.focused"
  | "window.blurred"
  | "user.idle"
  | "user.active"
  | "setting.changed"
  | "curtain.dismissed"
  | "overlay.pointer"
  | "overlay.layout"
  | "overlay.hidden"
  | "overlay.tab"
  | "annotate.cleared"
  | "page.closed"
  | "page.message"
  | "page.undocked"
  | "theme.changed"
  | "pane.cwd"
  | "pane.list"
  | "panel.click"
  | "panel.closed"
  | "panel.opened"
  | "panel.menu"
  | "panel.action"
  | "panel.dblclick"
  | "panel.input"
  | "viewer.opened"
  | "input.action"
  | "input.cancelled"
  | "browser.navigated"
  | "browser.closed";

/** How Tilefold is drawn (`tf.theme()`, "theme.changed"; Tilefold 0.1.20). */
export interface TileTheme {
  mode: "light" | "dark";
  /** The theme's name ("mosaic", "paper"…). */
  name: string;
  /**
   * CSS colors by name: pane (a pane's background), surface, surfaceRaised,
   * surfaceHover, canvas, border, borderStrong, text, textSecondary,
   * textMuted, accent, accentSoft, onAccent, success, error, warning, info,
   * focusRing. A page sees each as `--tf-<name>` (`--tf-text-muted`).
   */
  colors: Record<string, string>;
}

/** One of the user's panes, as tf.pane.list() and the "pane.list" event give it. */
export interface PaneInfo {
  /** The pane's session: what its programs see as TILEFOLD_SESSION_ID; null while no shell runs. */
  session: string | null;
  /** The name the user gave the pane, or null. */
  name: string | null;
  /** The folder the pane is in, or null when none is known. */
  folder: string | null;
  /** True for the focused pane. */
  focused: boolean;
}

/** A rectangle in the window's content area, in CSS pixels. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Where the panes are: rectangles only, never what they show. */
export interface OverlayLayout {
  content: { w: number; h: number };
  panes: Array<
    Rect & {
      id: string;
      focused: boolean;
      composer: Rect | null;
      /**
       * The row is the agent input box (Tilefold 0.1.27; told only to tiles
       * granted input.actions, so they can keep out of their own button's way).
       */
      agentInput?: true;
    }
  >;
}

/** What each event's handler receives. */
export interface TileEventPayloads {
  "app.ready": Record<string, never>;
  "window.focused": Record<string, never>;
  "window.blurred": Record<string, never>;
  "user.idle": { minutes: number };
  "user.active": Record<string, never>;
  "setting.changed": { key: string };
  "curtain.dismissed": Record<string, never>;
  "overlay.pointer": {
    item: string;
    type: "click" | "dblclick" | "dragstart" | "drag" | "drop";
    x: number;
    y: number;
  };
  "overlay.layout": OverlayLayout;
  /** `by: "tab"`: the tab a `perTab` scene was on closed, and the scene went with it. */
  "overlay.hidden": { by: "user" | "tab" };
  /** The user moved to (`shown: true`) or from the tab a `perTab` scene is on (Tilefold 0.1.27). */
  "overlay.tab": { shown: boolean };
  /** The user cleared every tile's marks (Clear annotations; Tilefold 0.1.23). */
  "annotate.cleared": { by: "user" };
  "page.closed": Record<string, never>;
  /** Plain JSON the tile's page sent with `window.tilefold.post`. */
  "page.message": { message: unknown };
  /** The user moved the page out of the dock beside the panes (Tilefold 0.1.20): show it again where it should go. */
  "page.undocked": Record<string, never>;
  /** Tilefold's theme changed: light or dark, another theme, or the system's appearance (Tilefold 0.1.20). */
  "theme.changed": TileTheme;
  /** The focused pane's folder changed (needs pane.cwd); null when none is known. */
  "pane.cwd": { path: string | null };
  /** A pane opened, closed, was renamed, moved folder or took focus (needs pane.list). */
  "pane.list": { panes: PaneInfo[] };
  /** A row of the tile's docked panel was clicked (needs window.panel). */
  "panel.click": { row: string; action: "activate" | "expand" | "collapse" };
  /** The tile's panel was closed by the user, left on another tab (perTab), or replaced: since Tilefold 0.1.21 several panels stay open, and a fourth one replaced the oldest; since Tilefold 0.1.38 only a ninth does. */
  "panel.closed": { by: "user" | "replaced" | "tab" };
  /** A `perTab` panel is open again: the user came back to a tab it is open on (Tilefold 0.1.16). */
  "panel.opened": { by: "tab" };
  /** A right-click menu's choice: the row (null for the empty space) and the item (Tilefold 0.1.16). */
  "panel.menu": { row: string | null; item: string };
  /** A button in the panel's header was clicked: its id (Tilefold 0.1.42). */
  "panel.action": { action: string };
  /** A row of the panel was double-clicked, after its two `panel.click` events (Tilefold 0.1.16). */
  "panel.dblclick": { row: string };
  /**
   * The user submitted a row's field (Tilefold 0.1.25): a text field's
   * `text`, or for a folder field the folder Tilefold gave the tile
   * (`path`, needs fs.choose) or why not (`error`: empty, relative,
   * missing, not-folder, in-git, too-broad, bad-chars, full, not-granted…;
   * Tilefold shows it under the field too). `via` says whether it was typed
   * or picked with Browse….
   */
  "panel.input":
    | { row: string; text: string }
    | { row: string; path: string; via: "typed" | "dialog" }
    | { row: string; error: string; via: "typed" | "dialog" };
  /**
   * The tile's browser finished loading a page, or its title changed (needs
   * browser). `page` names which of the tile's pages, for a named one.
   */
  "browser.navigated": { url: string; title: string; page?: string };
  /** The user closed one of the tile's browser pages (needs browser). */
  "browser.closed": { url: string; page?: string };
  /**
   * The document viewer showed a file inside one of the panes' folders,
   * whoever opened it: the user, a tile, or an AI agent pointing at code
   * (needs fs.list; Tilefold 0.1.26).
   */
  "viewer.opened": { path: string };
  /**
   * The user clicked one of the tile's buttons in the agent input box
   * (needs input.actions; Tilefold 0.1.27). `text` is what the box holds,
   * with secrets masked as "[redacted]"; `request` answers this click only
   * (`tf.input.replace` or `release`); `language` is the user's Tilefold
   * language; `spot` is where the box is, to open a card above it. The
   * pane and the agent are never named. Return at once and work after.
   * A view button's click (`view: true`, Tilefold 0.1.29) has no `text`
   * and no `request`: it only says which button and where the box is.
   */
  "input.action":
    | {
        action: string;
        request: string;
        text: string;
        language: string;
        spot: Rect | null;
        view?: undefined;
      }
    | { action: string; view: true; language: string; spot: Rect | null };
  /**
   * The user pressed × beside the tile's spinning button to stop waiting
   * for request `request` (needs input.actions; Tilefold 0.1.27). Close
   * what you opened for that click; `tf.input.replace` now answers
   * `stopped`.
   */
  "input.cancelled": { request: string };
}

/** An icon Tilefold draws in a panel row; `file` picks a file-type icon from the label. */
export type PanelIcon = "folder" | "file" | "link" | "loading" | "error" | "info" | "none";

/** A theme colour a panel row may take. */
export type PanelTone = "accent" | "info" | "success" | "warning" | "error";
/** One line of a docked panel. */
export interface PanelRow {
  /** Unique in the panel, 1–1,024 characters; `panel.click` sends it back. */
  id: string;
  /** Shown as plain text, 1–256 characters. */
  label: string;
  /** Indent, from 0 (drawn at most 32 deep). */
  depth?: number;
  icon?: PanelIcon;
  /** The row opens and closes (a folder); `expanded` draws it open. */
  expandable?: boolean;
  expanded?: boolean;
  /** A quiet note, such as "Loading…". */
  muted?: boolean;
  /** A tooltip, at most 512 characters. */
  hint?: string;
  /**
   * Drawn as a section heading (Tilefold 0.1.11). A folded one (`expandable`,
   * not `expanded`) keeps its heading with no rows under it (Tilefold 0.1.36).
   */
  section?: boolean;
  /** A theme colour for the row's icon, label and badge (Tilefold 0.1.11). */
  tone?: PanelTone;
  /** A short pill after the label, at most 32 characters (Tilefold 0.1.11). */
  badge?: string;
  /** A short muted text at the row's end, such as "2m", at most 32 characters (Tilefold 0.1.11). */
  trail?: string;
  /** A pulsing dot: something is happening now (Tilefold 0.1.11). */
  pulse?: boolean;
  /**
   * The tile's browser page the row belongs to: a page name (as in
   * `tf.browser.page(name)`), or "" for the first page. Each tab's panel
   * then lists only the rows for the pages docked there (Tilefold 0.1.11).
   */
  page?: string; /** The menu (one of the panel's `menus`) a right-click on the row opens (Tilefold 0.1.16). */
  menu?: string;
  /**
   * Makes the row a field Tilefold draws (Tilefold 0.1.25; at most 4 per
   * panel): the label names it for screen readers, `placeholder` shows in
   * it (at most 120 characters). The tile gets only what the user submits
   * with Enter, as `panel.input`. A `"folder"` field (needs fs.choose) gives
   * the folder typed or pasted to the tile; `browse: true` adds Browse…
   * beside it for the folder dialog. Earlier Tilefolds draw a plain row.
   */
  input?: { kind: "text" | "folder"; placeholder?: string; browse?: boolean };
}

/** The page a tile's browser window shows. */
export interface BrowserPage {
  url: string;
  title: string;
  /** Beside the panes (true) or in a window of its own (Tilefold 0.1.11). */
  docked?: boolean;
  /** The page's name, for a named page (`tf.browser.page(name)`). */
  page?: string;
}

/** One browser page of a tile: the first (`tf.browser`) or a named one. */
export interface BrowserPageApi {
  /** `{ docked: true }` shows it beside the panes (Tilefold 0.1.11); left out, a window. */
  open(url?: string, options?: { docked?: boolean }): Promise<BrowserPage>;
  /** Moves an open page beside the panes (true) or into a window of its own. */
  dock(docked: boolean): Promise<null>;
  go(url: string): Promise<null>;
  back(): Promise<null>;
  forward(): Promise<null>;
  reload(): Promise<null>;
  close(): Promise<null>;
  /** What the page shows, or null when it is closed. */
  info(): Promise<BrowserPage | null>;
}

/** What `tf.panel.show` takes. */
export interface PanelContent {
  title: string;
  subtitle?: string;
  /** At most 5,000, the footer's included. */
  rows: PanelRow[];
  /**
   * Rows pinned to the bottom of the panel: they take the room they need,
   * up to half the panel, then scroll inside (Tilefold 0.1.11; older ones
   * ignore it). Ids are unique across `rows` and the footer.
   */
  footer?: { rows: PanelRow[] };
  /**
   * Right-click menus rows name with `menu` (Tilefold 0.1.16; older ones
   * ignore them): at most 8, each at most 12 lines. Tilefold draws them.
   */
  menus?: Record<string, PanelMenuEntry[]>;
  /** The menu for a right-click on the empty space under the rows. */
  menu?: string;
  /**
   * True: the panel belongs to the tabs the user opens it on, not every
   * tab (Tilefold 0.1.16; older ones ignore it). Leaving such a tab is
   * `panel.closed` with `by: "tab"`, coming back is `panel.opened`.
   */
  perTab?: boolean;
  /**
   * Up to 3 buttons in the panel's header, before Pin and × (Tilefold
   * 0.1.42; older ones ignore them): a click is `panel.action` with the id.
   * Keep each action reachable another way too (a command).
   */
  actions?: PanelAction[];
}

/** A button in a panel's header; Tilefold draws the icon named. */
export interface PanelAction {
  /** 1–64 letters, digits, ".", "_" or "-"; unique in the panel. */
  id: string;
  /** Shown on hover and read by screen readers; up to 60 characters. */
  label: string;
  icon: "refresh" | "add" | "search" | "settings" | "edit" | "open";
}

/**
 * An icon a tile may name for itself with `icon` in tile.json (Tilefold
 * 0.1.42), drawn on the panel rail. Tilefold 0.1.41 and older refuse a
 * tile.json with the field. The icons of Tilefold's own rail buttons and
 * lock screen (activity, layers, file, lock, shield) are not offered.
 */
export type TileIcon =
  | "bell"
  | "bookmark"
  | "branch"
  | "chip"
  | "command"
  | "crown"
  | "download"
  | "edit"
  | "eye"
  | "folder"
  | "folderOpen"
  | "gear"
  | "globe"
  | "grid"
  | "image"
  | "keyboard"
  | "languages"
  | "list"
  | "monitor"
  | "moon"
  | "palette"
  | "pie"
  | "play"
  | "search"
  | "sparkle"
  | "sun"
  | "terminal"
  | "type"
  | "users";

/** One line of a panel menu: an item (id 1–32 lowercase letters, digits, dashes) or a line. */
export type PanelMenuEntry = { id: string; label: string; tone?: "error" } | { separator: true };

/** One name in a folder listing. */
export interface FolderEntry {
  name: string;
  /** A link may lead to a folder or a file; list or open it to find out. */
  kind: "dir" | "file" | "link" | "other";
}

/** One level of a folder, from `tf.fs.list`. */
export interface FolderListing {
  /** The folder with links resolved: build child paths from it. */
  path: string;
  /** Folders first, then by name; at most 2,000. */
  entries: FolderEntry[];
  /** True when the folder had more entries than were returned. */
  truncated: boolean;
}

/** One entry of a setting's drop-down. */
export type SettingChoice = string | { value: string; label?: string };

/** One picture in an overlay scene. */
export interface OverlayItem {
  id: string;
  /** A data:image/… URL (PNG, GIF, WebP, JPEG or SVG). */
  image: string;
  x?: number;
  y?: number;
  /** 1–256. */
  w?: number;
  h?: number;
  flip?: boolean;
  sheet?: { frames: number; fps: number } | null;
  anim?: "none" | "breathe" | "bob" | "bounce" | "shake" | "spin";
  /** Glide to a new position over this many ms (0–20,000). */
  moveMs?: number;
  bubble?: string | null;
  hit?: boolean;
  cursor?: "default" | "pointer" | "grab";
  label?: string | null;
  /** 0–1. */
  opacity?: number;
}

/** A change to a shown scene: items by id (only the fields given), ids to remove. */
export interface OverlayUpdate {
  items?: Array<Partial<OverlayItem> & { id: string }>;
  remove?: string[];
}

/**
 * Where a mark goes, named by what is there (Tilefold 0.1.23). On a
 * terminal pane's screen: `pane` is its session (TILEFOLD_SESSION_ID), the
 * name the user gave it, "focused", or its place in the active tab (1 =
 * first); then `text` on the screen (the bottom match, or `nth`: 1 = top,
 * -1 = bottom) or a `row` (1 = top) with `col`/`cols`. In the document
 * viewer: the absolute path of the file its current tab shows in the Raw
 * view, a `line`, and `text` on it or `col`/`cols`.
 */
export type AnnotationTarget =
  | { pane: string | number; text: string; nth?: number; row?: number }
  | { pane: string | number; row: number; col?: number; cols?: number }
  | { file: string; line: number; text?: string; col?: number; cols?: number };

/** One mark: a note needs `text`; an arrow may have `text` at its tail and a `from`. */
export interface AnnotationItem {
  kind: "highlight" | "box" | "underline" | "arrow" | "note";
  at: AnnotationTarget;
  /** 1–32 of a-z, 0-9 and -; drawing an id again replaces that mark. */
  id?: string;
  color?: "accent" | "red" | "orange" | "yellow" | "green" | "teal" | "blue" | "purple" | "gray";
  /** 1–300 characters. */
  text?: string;
  from?: AnnotationTarget;
}

/** Why a mark wasn't placed. */
export type AnnotationMiss = "no-pane" | "not-found" | "no-row" | "not-shown";

/** Options for `tf.net.fetch`. */
export interface NetFetchInit {
  method?: "GET" | "HEAD" | "POST" | "PUT" | "PATCH" | "DELETE";
  headers?: Record<string, string> | Array<[string, string]>;
  /** At most 1 MB. */
  body?: string | null;
  /** A credential declared under `auth` in tile.json; Tilefold adds it. */
  auth?: string;
}

/** The answer to `tf.net.fetch`. */
export interface NetResponse {
  readonly status: number;
  readonly statusText: string;
  /** True for 200–299. */
  readonly ok: boolean;
  /** The final address, after redirects. */
  readonly url: string;
  /** Lowercase names; repeated headers joined with ", ". */
  readonly headers: Readonly<Record<string, string>>;
  text(): Promise<string>;
  json(): Promise<any>;
  bytes(): Promise<Uint8Array>;
}

/** A message in a question to Claude. */
export interface AiMessage {
  role: "user" | "assistant";
  content: string;
}

/** A question to Claude: a prompt, or a conversation ending with the user. */
export type AiAsk =
  | string
  | {
      prompt?: string;
      system?: string;
      messages?: AiMessage[];
      /** 1–16,000; 4,096 when left out. */
      maxTokens?: number;
      model?: "default" | "fast";
    };

/** Claude's answer. */
export interface AiAnswer {
  text: string;
  model: string;
  stopReason: string;
  usage: { inputTokens: number; outputTokens: number };
}

/** The user's Tilefold theme colors, as CSS color strings. */
export interface ScreensaverColors {
  background: string;
  text: string;
  accent: string;
}

/** Which events `tf.timeline` gives: everything, a manager's team, a project or a fold. */
export type TimelineFilter =
  | { kind: "all" }
  | { kind: "team"; value: string }
  | { kind: "project"; value: string }
  | { kind: "fold"; value: string };

/** One event on the agents' timeline. */
export interface TimelineEvent {
  /** `<kind>:<row>`. */
  id: string;
  /** ISO time, UTC. */
  at: string;
  kind: "turn" | "message" | "ask" | "nudge" | "heartbeat" | "run";
  /** The pane it happened in (`tilefold:<session>`), or `schedule:<id>`. */
  pane: string;
  /** The pane it went to (a message), if any. */
  to: string | null;
  who: "you" | "agent" | "tilefold" | "schedule";
  /** At most 280 characters, on one line, cleaned. */
  summary: string;
  /** True when `fullText(id)` has more than the summary. */
  more: boolean;
  status: string | null;
  project: string;
  /**
   * Kind-specific: a request's `tool`, a message's `kind`, a run's `name`… A
   * turn has `cli` (`claude`, `codex`), and since Tilefold 0.1.38 an agent's
   * line read from Claude Code may have `actions`: what the agent did after
   * writing it, each `{ tool, target }` (a command's first line, a file's
   * path, a search's pattern; "" for other tools), cleaned and with secrets
   * masked, at most 40.
   */
  detail: Record<string, unknown>;
}

/** An agent pane open now, from `tf.timeline.now()`. */
export interface TimelinePane {
  pane: string;
  /** What the user calls it ("2 · api"), or "". */
  name: string;
  agent: string;
  state: "ready" | "idle" | "busy" | "asking";
  /** manager, side, opened or "". */
  role: string;
  project: string;
  stateAt: string;
}

/** What a screensaver theme's `draw` receives, once per frame. */
export interface ScreensaverFrame {
  /** A Canvas 2D context covering the window, scaled so sizes are in CSS pixels. */
  ctx: OffscreenCanvasRenderingContext2D;
  /** The window's size in CSS pixels. */
  width: number;
  height: number;
  /** Milliseconds since this start of the theme. */
  time: number;
  /** Milliseconds since the last frame (0 on the first). */
  dt: number;
  /** The frame's number in this start, from 0. */
  frame: number;
  colors: ScreensaverColors;
}

/** Error names a `tf` call can fail with (`err.name`). */
export type TileErrorName =
  | "PermissionDeniedError"
  | "RateLimitError"
  | "RangeError"
  | "TypeError"
  | "NotSupportedError"
  | "LockNotSetUpError"
  | "NetworkPolicyError"
  | "CredentialMissingError"
  | "CredentialStoreError"
  | "TimeoutError"
  | "TooLargeError"
  | "NetworkError"
  | "AiNotSetUpError"
  | "AiDeclinedError"
  | "BudgetExceededError"
  | "RefusedError"
  | "PathNotAllowedError"
  | "BrowserError"
  | "NotFoundError"
  | "NotADirectoryError"
  | "NotAFileError"
  | "UnreadableError"
  | "AlreadyExistsError"
  | "InvalidNameError"
  | "ProtectedPathError";

/** The object a tile's default export receives. */
export interface Tf {
  /**
   * Adds a palette command; the handler has 10 seconds. Always give an `id`.
   * With `input` (what it takes, up to 300 characters), AI agents may run it
   * with data: the handler gets it (`null` from the palette), and what it
   * returns, as plain JSON of at most 64 KB, goes back to the agent.
   */
  command(
    title: string,
    handler: (input: unknown) => unknown,
    options?: { id?: string; key?: Shortcut; input?: string },
  ): void;
  /** Adds a setting: a switch, number box, text box or (with choices) a drop-down. */
  setting(
    key: string,
    defaultValue: boolean | number | string,
    description: string,
    options?: { choices?: SettingChoice[] },
  ): void;
  /** Listens to an event; the handler has half a second. */
  on<E extends TileEvent>(event: E, handler: (payload: TileEventPayloads[E]) => unknown): void;
  /** Not available yet: throws. */
  guard(...args: unknown[]): never;
  /** Not available yet: throws. */
  rewrite(...args: unknown[]): never;
  /** A message from locales/<lang>/tile.ftl in the user's language; the key when missing. */
  t(key: string, args?: Record<string, string | number>): string;
  /** A notice of at most 300 characters; 5 per 10 seconds. */
  toast(message: string): Promise<null>;
  /** A record in the activity log, as tile.<id>.<action>. */
  audit(action: string, details?: Json): Promise<null>;
  /** Lines in the tile's Log in Settings → Tiles. */
  readonly log: {
    info(text: string): Promise<null>;
    warn(text: string): Promise<null>;
    error(text: string): Promise<null>;
  };
  /** The tile's own storage, kept across restarts. */
  readonly store: {
    get(key: string): Promise<Json>;
    set(key: string, value: Json): Promise<null>;
    delete(key: string): Promise<boolean>;
  };
  /** Current setting values, at once. */
  readonly settings: { get(key: string): boolean | number | string | undefined };
  /** Needs window.curtain (and window.lock for `lock`). */
  readonly curtain: {
    show(options?: {
      message?: string;
      plain?: boolean;
      dim?: number;
      lock?: boolean;
    }): Promise<null>;
    hide(): Promise<null>;
  };
  /** Needs window.protect. */
  readonly window: { protect(on: boolean): Promise<null> };
  /** Needs window.overlay. `show` and `update` resolve false while the user hides overlays. */
  readonly overlay: {
    /**
     * `perTab: true` (Tilefold 0.1.27): the scene stays on the tab in front
     * when first shown (and a page docked at a spot with it); `false` gives
     * it every tab. Older Tilefolds show it on every tab.
     */
    show(scene: { items: OverlayItem[]; perTab?: boolean }): Promise<boolean>;
    update(changes: OverlayUpdate): Promise<boolean>;
    hide(): Promise<null>;
    layout(): Promise<OverlayLayout>;
  };
  /**
   * Needs window.annotate (Tilefold 0.1.23; missing before). Marks things on
   * screen by what they are; the tile learns only whether each was placed.
   * At most 20 marks at once and 4 draws a second (120 a minute).
   */
  readonly annotate?: {
    draw(
      items: AnnotationItem[],
      options?: { clear?: boolean },
    ): Promise<{
      items: Array<{ id: string; placed: boolean; why?: AnnotationMiss }>;
      /** False while the user hides overlays: the marks are kept, not drawn. */
      shown: boolean;
    }>;
    clear(ids?: string[]): Promise<{ cleared: number }>;
    list(): Promise<{
      items: Array<{ id: string; kind: AnnotationItem["kind"]; placed: boolean }>;
    }>;
  };
  /**
   * Needs agent.ask (Tilefold 0.1.23; missing before). Opens Tilefold's ask
   * card with `question` for the AI agent in the pane the user works in, and
   * a line naming the tile and `about`. The user sends it (or not); the tile
   * never learns what they did. `why`: a card is already open (`busy`), or
   * there is no pane to send to (`no-pane`). Six asks a minute; `question`
   * 1–4,000 characters, `about` 600 on one line.
   *
   * With agent.ask.to too (Tilefold 0.1.72), `to` names the agent instead:
   * the name of its pane, as `tf.pane.list` gives it (case and runs of
   * spaces ignored, at most 80 characters). Only agents in panes on this
   * Mac are found, never a tile's helper, and only when exactly one has
   * that name; the card then says who it goes to, and the user still sends
   * it. `why` is then `no-agent` (no agent has that name) or `ambiguous`
   * (more than one does). Without agent.ask.to, `to` fails with
   * PermissionDeniedError. Check `askTo` first: an older Tilefold ignores
   * `to` and opens the card for the pane the user works in.
   */
  readonly agent?: {
    /** True where `ask` takes `to` (Tilefold 0.1.72; missing before). */
    readonly askTo?: boolean;
    ask(request: { question: string; about?: string; to?: string }): Promise<{
      shown: boolean;
      why?: "busy" | "no-pane" | "no-agent" | "ambiguous";
    }>;
    /**
     * Needs agent.helper (Tilefold 0.1.27; missing before). Types `question`
     * to the tile's own helper agent, with a line naming the tile: the
     * first time (or after the user closed it), Tilefold opens a tab in
     * the background named after the tile and starts `agent` there, in a
     * folder of the tile's own; no ask card. Nothing is typed until the
     * agent is past its first questions (such as trusting the folder),
     * which the user answers in its tab. `opened`: this call opened the tab
     * (it can take a while: don't await it in a listener). `why`: the agent
     * works or waits on the user (`busy`), the user types in its tab
     * (`you-are-typing`), it wasn't ready within two minutes
     * (`not-started`). Six a minute. The agent may
     * run this tile's commands without asking, to hand its work back.
     */
    helper?(request: {
      /** A built-in agent, or the id of one of the user's own agents (Tilefold 0.1.27). */
      agent: "claude" | "codex" | "gemini" | "cursor" | "agy" | "opencode" | (string & {});
      question: string;
      about?: string;
      /**
       * Tilefold 0.1.37: true makes the helper's finished turns count as
       * needing the user, like any agent's (Dock badge, needs-you count,
       * sound, alerts). Left out or false: they don't (the tile takes the
       * answer). Say it on every call that should count. Its asking for
       * input always counts. Anything but true or false is a TypeError.
       */
      notifyDone?: boolean;
    }): Promise<
      | { sent: true; opened: boolean }
      | { sent: false; why: "busy" | "you-are-typing" | "not-started"; opened: boolean }
    >;
    /**
     * Needs agent.helper (Tilefold 0.1.27; missing before). How the tile's
     * helper running `agent` is: `none` (not running), `stopped` (its tab is
     * there but no agent runs in it; a start replaces it), `starting` (not yet
     * past its first questions), `ready`, or `busy` (it works or waits on
     * the user); `name` as for `helper`.
     */
    helperStatus?(request: {
      agent: "claude" | "codex" | "gemini" | "cursor" | "agy" | "opencode" | (string & {});
    }): Promise<{
      state: "none" | "stopped" | "starting" | "ready" | "busy";
      name: string | null;
    }>;
    /**
     * Needs agent.helper (Tilefold 0.1.27; missing before). Starts the
     * tile's helper running `agent` without typing anything, and resolves
     * once it is ready or gave up (`not-started`, after two minutes): its tab
     * opens in the background when it isn't running, and comes forward only
     * while the agent asks something. `show: true` brings its tab to the
     * front and leaves it there; `restart: true` closes the tile's own
     * helper tabs first. Use them when the user asks. Counts toward the six
     * calls a minute (`RateLimitError`).
     */
    helperStart?(request: {
      agent: "claude" | "codex" | "gemini" | "cursor" | "agy" | "opencode" | (string & {});
      show?: boolean;
      restart?: boolean;
      /**
       * Tilefold 0.1.37: true makes the helper's finished turns count as
       * needing the user, like any agent's (Dock badge, needs-you count,
       * sound, alerts). Left out or false: they don't (the tile takes the
       * answer). Say it on every call that should count. Its asking for
       * input always counts. Anything but true or false is a TypeError.
       */
      notifyDone?: boolean;
    }): Promise<{
      state: "ready" | "busy" | "not-started";
      opened: boolean;
      name: string | null;
    }>;
    /**
     * Needs agent.define (Tilefold 0.1.27; missing before). Offers the user
     * an AI coding agent to add to their own agents: Tilefold asks them
     * first, showing your tile, the name and the exact command. `command`
     * is the program and its options, separated by spaces, using only
     * letters, digits and `. _ , : = @ % + / ~ -` (a shell never treats
     * them as special); anything else fails with TypeError. `clear` is the
     * command that clears its context ("/clear" by default, "/new", or ""
     * for none). One question at a time (BusyError), three a minute.
     * `exists`: the same command is defined already (its `id`); `full`:
     * the user has 20 agents of their own; `refused`: the settings didn't
     * keep it.
     */
    define?(agent: {
      name: string;
      command: string;
      title?: string;
      clear?: "/clear" | "/new" | "";
    }): Promise<
      | { added: true; id: string }
      | { added: false; why: "declined" | "full" | "refused" }
      | { added: false; why: "exists"; id: string }
    >;
  };
  /**
   * Needs input.actions (Tilefold 0.1.27; missing before). Buttons in the
   * box where the user writes to an AI agent; Tilefold draws them with the
   * tile's name. A click arrives as the `input.action` event.
   */
  readonly input?: {
    /**
     * Adds a button, registered up front like a command: `id` 1–32
     * lowercase letters, digits and dashes; `label` 1–24 characters on one
     * line. At most 2 per tile. A tile adding one without asking for
     * input.actions in tile.json doesn't load. `view: true` (Tilefold
     * 0.1.29) makes it a view button, which shows or hides the tile's own
     * card or panel for the pane: it never reads the box, shows while the
     * box is empty, and stays clickable while the tile works on a click
     * (spinning meanwhile). An older Tilefold treats it as an ordinary
     * button: release its request at once.
     */
    action(options: { id: string; label: string; view?: boolean }): void;
    /**
     * Puts `text` in the box in place of what was clicked: once per
     * request, within 10 minutes, at most four times the clicked text
     * plus 3,000 characters (8,000 at most). Tilefold highlights the changes, offers Undo and never
     * sends it; masks kept in place get the user's own words back. `why`:
     * the user edited the box since (`changed`), too late (`expired`), the
     * box went (`gone`), the user stopped waiting (`stopped`). Another
     * request, or text too long, throws a TypeError. With `send: true`
     * (only when the user pressed the tile's Send; Tilefold 0.1.27),
     * Tilefold also sends it from the box, as Enter would.
     */
    replace(
      request: string,
      proposal: { text: string; send?: boolean },
    ): Promise<{ done: true } | { done: false; why: "changed" | "expired" | "gone" | "stopped" }>;
    /** Ends a request without a change (the user kept their own words). */
    release(request: string): Promise<null>;
  };
  /**
   * Needs agent.timeline (Tilefold 0.1.27; missing before), marked high risk:
   * it shows what the user and their agents said in panes. Read-only.
   * `events` gives a page, newest first, and `next`, the cursor of the older
   * page (null at the start of history). `fullText` gives the whole text of
   * an event whose `more` is true (turns and messages). `export` shows
   * Tilefold's save dialog; the tile learns the file's name, never its
   * folder. 60 reads and 3 exports a minute; `limit` 1–200.
   */
  readonly timeline?: {
    events(request?: {
      filter?: TimelineFilter;
      before?: string | null;
      limit?: number;
    }): Promise<{ events: TimelineEvent[]; next: string | null }>;
    fullText(id: string): Promise<string>;
    filters(): Promise<{
      managers: Array<{ pane: string; name: string; project: string }>;
      projects: string[];
      folds: Array<{ id: string; name: string }>;
    }>;
    now(): Promise<TimelinePane[]>;
    export(request?: {
      filter?: TimelineFilter;
      format?: "markdown" | "json";
    }): Promise<{ saved: string; events: number; truncated: boolean } | { cancelled: true }>;
  };
  /** Needs sound.play. Resolves whether the sound will be heard. */
  readonly sound: {
    play(clip: string | { src: string; volume?: number }): Promise<boolean>;
  };
  /** Needs net:<host>. Missing on a Tilefold without tile networking. */
  readonly net?: { fetch(url: string, init?: NetFetchInit): Promise<NetResponse> };
  /** Whether the user set up a credential declared under `auth`. Never the secret. */
  readonly auth?: { has(name: string): Promise<boolean> };
  /** Needs ai.ask. Each question is shown to the user first. */
  readonly ai?: { ask(question: AiAsk): Promise<AiAnswer> };
  /**
   * How Tilefold is drawn now: light or dark, the theme's name, and its
   * colors (`pane` is a pane's background), or null before it is known.
   * "theme.changed" tells when it changes. Needs no permission; missing
   * before Tilefold 0.1.20. A tile's page gets the same as CSS variables
   * (`--tf-pane`, `--tf-text`…) and `window.tilefold.theme`.
   */
  readonly theme?: () => Promise<TileTheme | null>;
  /**
   * Needs page. The tile's own web page (its page/ folder) in a window of
   * its own, or hidden ({ visible: false }) for one that only plays sound;
   * with `keepRunning: true` closing its window only hides it, and an open
   * that leaves `keepRunning` out keeps the current choice. `origin: "https"`
   * (Tilefold 0.1.9, macOS) gives the page a web address of its own, which
   * some embedded players (YouTube's) require; the page is then one
   * self-contained document. `dock` (Tilefold 0.1.11) shows the page
   * docked in Tilefold's window at that spot (content CSS pixels, 120 to
   * 2,000 a side) instead of in a window of its own; `dock()` moves it
   * there, and is missing before 0.1.11. `side: true` (Tilefold 0.1.20)
   * docks the page beside the panes, where they make room, among the pages
   * of Tilefold's browser; opened without it, a page there moves back out
   * (to `dock` or a window). Moving a page between the two loads it again,
   * and "page.undocked" says the user moved it out. `post` sends plain JSON
   * to the open page. Missing on a Tilefold without tile pages.
   */
  readonly page?: {
    open(options?: {
      visible?: boolean;
      keepRunning?: boolean;
      origin?: "https";
      dock?: Rect;
      side?: boolean;
      /**
       * With `side` (Tilefold 0.1.27): `true` brings the page to the tab in
       * front, `false` puts it on every tab. Left out: it lands on the tab
       * in front.
       */
      perTab?: boolean;
      /** A docked page's window is transparent (Tilefold 0.1.27; needs `dock`). */
      seeThrough?: boolean;
    }): Promise<null>;
    dock?(spot: Rect): Promise<null>;
    close(): Promise<null>;
    post(message: unknown): Promise<null>;
  };
  /**
   * Needs browser. A browser Tilefold draws, beside the panes or in a
   * window of its own, with its own bar
   * (address, back, forward, reload, open in the default browser) above the
   * page. Any http or https address opens, local ones (`localhost:5173`)
   * included; a bare local host gets http://, others https://. The tile can
   * steer the window but never see the page; "browser.navigated" says where
   * it went. `open` without an address shows it empty, waiting for one. A
   * refused address rejects with a BrowserError. Missing before Tilefold
   * 0.1.11.
   *
   * `tf.browser` is the tile's first page; `page(name)` is another, so a
   * tile can keep several open at once (say one per port of the app it
   * previews). Names are 1 to 32 lowercase letters, digits and dashes
   * ("3000", "api"); a bad one throws a TypeError.
   */
  readonly browser?: BrowserPageApi & {
    /** The tile's page called `name`, with the same methods. */
    page(name: string): BrowserPageApi;
  };
  /**
   * Needs window.panel. A panel docked beside the panes, drawn by Tilefold
   * from your rows; each `show` replaces it. Missing before Tilefold 0.1.9.
   */
  readonly panel?: {
    show(content: PanelContent): Promise<boolean>;
    hide(): Promise<null>;
    /**
     * Turns a row's label into a text field in place (Tilefold 0.1.16;
     * missing before): resolves to the text typed (Enter), or null when the
     * user cancels (Escape, clicking away) or the row goes away. `selectTo`
     * is where the first selection ends (the name without its extension).
     */
    edit?(row: string, options?: { value?: string; selectTo?: number }): Promise<string | null>;
  };
  /**
   * Needs pane.cwd. The folder the focused pane is in, or null; the
   * "pane.cwd" event says when it changes. Missing before Tilefold 0.1.9.
   */
  readonly pane?: {
    cwd(): Promise<string | null>;
    /**
     * Needs pane.list. Every pane in every tab, in layout order. Missing
     * before Tilefold 0.1.11.
     */
    list?(): Promise<PaneInfo[]>;
  };
  /**
   * Needs fs.list. One level of a folder inside a folder one of the user's
   * panes is in, or one the user gave the tile (Tilefold 0.1.25): names and
   * kinds only, never file contents. Missing before Tilefold 0.1.9.
   */
  readonly fs?: {
    list(path: string): Promise<FolderListing>;
    /**
     * Needs fs.write. Changes inside a pane's folder, each resolving to
     * the entry's new path: an empty file, a folder, a new name in the same
     * folder, a move to another folder (optionally renamed). Never over
     * another entry, never inside `.git`, never a pane's own folder. The
     * tile never reads or writes what is in a file. Missing before
     * Tilefold 0.1.16.
     */
    create?(dir: string, name: string): Promise<string>;
    mkdir?(dir: string, name: string): Promise<string>;
    rename?(path: string, name: string): Promise<string>;
    move?(path: string, toDir: string, name?: string): Promise<string>;
    /**
     * Needs fs.write. Moves an entry to the Trash after Tilefold asks the
     * user: true when it went, false when they said no. Missing before
     * Tilefold 0.1.16.
     */
    trash?(path: string): Promise<boolean>;
    /**
     * Needs fs.choose. Tilefold shows its folder dialog (with `title`, at
     * most 80 characters); the folder the user picks is given to the tile,
     * which then reaches it like a pane's folder with its other
     * permissions. Resolves to `{ path }`, `{ cancelled: true }` or
     * `{ error }`. At most 6 asks a minute. Missing before Tilefold 0.1.25.
     */
    chooseFolder?(options?: {
      title?: string;
    }): Promise<{ path: string } | { cancelled: true } | { error: string }>;
  };
  /**
   * Needs viewer.open. Shows a file from inside a pane's folder in
   * Tilefold's document viewer; `{ edit: true }` (Tilefold 0.1.16) opens it
   * ready to edit. Missing before Tilefold 0.1.9.
   */
  readonly viewer?: { open(path: string, options?: { edit?: boolean }): Promise<null> };
  /**
   * Needs screensaver.theme, and a tile asking for it may ask for nothing
   * else. Adds a theme to Tilefold's screensaver, listed in Settings →
   * Screensaver; `draw` is called once per frame (at most 30 a second,
   * only while the window can be seen) and gets no input and nothing from
   * the screen. Ids are lowercase letters, digits and dashes; at most 12
   * themes per tile. A `draw` that throws, or takes two seconds, ends the
   * theme and Tilefold shows its own. Missing before Tilefold 0.1.12.
   */
  readonly screensaver?: {
    theme(id: string, name: string, draw: (frame: ScreensaverFrame) => void): void;
  };
}

/**
 * What Tilefold gives a tile's page as `window.tilefold` (in the page, not
 * in the tile). `token` returns a key or sign-in declared with
 * `"page": true` in tile.json.
 */
export interface TilePageBridge {
  post(message: unknown): Promise<void>;
  onMessage(listener: (message: unknown) => void): () => void;
  token(name: string): Promise<string>;
}
