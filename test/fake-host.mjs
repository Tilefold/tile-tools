/**
 * Copyright (c) 2026 Tilefold
 * Author: Tilefold
 * Released under the MIT License.
 *
 * Fake Tilefold host (tests only)
 *
 * Runs an example tile's built main.js against a fake `tf` that plays the
 * app's part closely enough for behaviour tests of overlay tiles: settings
 * fall back to their registered defaults and can be changed (firing
 * `setting.changed`), messages come from the tile's own locales/<lang>/
 * tile.ftl with `{ $var }` placeholders filled in, overlay updates merge
 * into the scene item by item (`overlayPerTab` is the last show's `perTab`), and notices, sounds, audit records, store
 * writes and logged errors are all recorded for assertions. Commands and events are
 * run by id and name, the way Tilefold invokes them.
 *
 * For tiles that use the network, credentials or AI: `net` answers
 * `tf.net.fetch` (every request is recorded with the credential it names;
 * a request naming a credential that is not in `credentials` fails with
 * `CredentialMissingError`, as in Tilefold); `credentials` lists the ones
 * the user has set up, for `tf.auth.has`; `ai` answers `tf.ai.ask` (every
 * question is recorded; without it, asking fails with `AiNotSetUpError`).
 *
 * For tiles that use folders: `folders: { cwd, roots, files, links, panes }`
 * adds `tf.pane`, `tf.fs` and `tf.viewer` with Tilefold's rules (only paths
 * inside a `roots` folder; `files` are absolute file paths and their
 * folders exist implicitly; `links` maps a link's path to its target,
 * listed as kind "link" and followed when listed or opened; opened files
 * are kept in `host.opened`;
 * `host.cwd` is the focused pane's folder; `panes`, when given, is what
 * `tf.pane.list()` answers (Tilefold 0.1.11: [{ session, name, folder,
 * focused }]), kept in `host.panes`). `page: true` adds `tf.page`
 * (opens, closes and posted messages are kept in `host.page`; `page:
 * "dock"` adds docking in the window, as Tilefold 0.1.11). `panel: true`
 * adds `tf.panel` (`host.panel.content` is what is docked, or null; rows
 * and the footer's rows are checked the way Tilefold 0.1.11 checks them:
 * unique ids, labels, depth, a known icon and tone, badge and trail
 * lengths). `browser: true` adds `tf.browser` (`host.browser` keeps
 * `open`, `docked`, the `url` shown, and every call in `calls`; `host.visit(url,
 * title)` plays a page load and fires `browser.navigated`, and
 * `host.closeBrowser()` plays the user closing it). `tf.browser.page(name)`
 * is another page of the tile (Tilefold 0.1.11), kept in
 * `host.browser.pages[name]` with the same fields; `host.visit(url, title,
 * name)` and `host.closeBrowser(name)` play its events, which carry
 * `page: name` (`browser: "one-page"` leaves `page()` out, as an earlier
 * Tilefold). An address with an unsafe scheme is refused with
 * `BrowserError`, as in Tilefold.
 *
 * `screensaver: true` adds `tf.screensaver` (Tilefold 0.1.12): themes are
 * kept in `host.themes` by id, and `host.drawTheme(id, { width, height,
 * frames, dt, colors })` plays a start's frames on a recording 2D context
 * and returns it (see fake-screensaver.mjs).
 *
 * Use with Vitest fake timers; `advance()` moves time on and drains the
 * promise jobs the tile's background handlers leave behind.
 *
 * Modified 2026-10-18 (screensaver themes): the `screensaver` option.
 * Modified 2026-11-03 (folder field): `folders.choose: true` adds
 *   `tf.fs.chooseFolder` (Tilefold 0.1.25), answering `host.chosen`.
 *
 * `host.command(id, input?)` runs a command the way Tilefold does: from the
 * palette with `null`, or as an AI agent would with `input`, which only a
 * command registered with `options.input` accepts; it resolves to what the
 * handler returned, as plain JSON (refused past 64 KB).
 *
 * Modified 2026-10-20 (agent input): commands' input and results.
 *
 * Modified 2026-10-23 (changing files): `folders.write` adds the file
 *   changes (fake-files.mjs); opens ready to edit are kept in
 *   `host.editing`; folders may be empty (`host.dirs`). Panels may have
 *   right-click menus (fake-panel-menus.mjs); `host.menu(row, item)` plays
 *   a choice and `host.doubleClick(row)` a double-click; `host.leaveTab()`
 *   and `host.backToTab()` play leaving and coming back to the tab a
 *   `perTab` panel is open on. `tf.panel.edit` waits in `host.panel.editing` until
 *   `host.typeName(text)` answers.
 * Modified 2026-10-26 (Tilefold 0.1.20): `page: "side"` also docks a page
 *   beside the panes (`host.page.side`; `host.undock()` plays the user
 *   undocking it), and `theme` adds `tf.theme()` (`host.theme`;
 *   `host.setTheme(theme)` plays a change, firing `theme.changed`).
 * Modified 2026-10-30 (Tilefold 0.1.23): `annotate` adds `tf.annotate`
 *   (fake-annotate.mjs): marks are kept in `host.marks`.
 *
 * Modified 2026-10-31 (plain JSON): `store.set` and `page.post` refuse what
 *   Tilefold refuses, so a value with an `undefined` field fails here first.
 * Modified 2026-10-31 (Tilefold 0.1.23): `agentAsk` adds `tf.agent.ask`;
 *   the questions are kept in `host.asks`, and it answers `{ shown: true }`
 *   or the object `agentAsk` gives (such as `{ shown: false, why: "busy" }`).
 * Modified 2026-11-06 (Tilefold 0.1.27): `input: true` (or `{ text,
 *   language }`) adds `tf.input` (fake-input.mjs): the agent input box's
 *   buttons, a click (`host.clickAction`) and the tile's replacement in
 *   `host.box`.
 * Modified 2026-11-08 (helper start): with `helper`, `tf.agent.helperStatus`
 *   and `helperStart` too (fake-helper.mjs), unless `helperControl: false`.
 * Modified 2026-11-08 (Tilefold 0.1.27): `define` adds `tf.agent.define`
 *   (`true`: added; or the answer to give, or a function of the offer,
 *   which may return a promise to hold the answer back);
 *   offers are kept in `host.defines`.
 * Modified 2026-11-06 (Tilefold 0.1.27): `helper: true` (or the answer to
 *   give) adds `tf.agent.helper` (fake-helper.mjs): requests to the tile's
 *   own helper agent are kept in `host.helperAsks`.
 * Modified 2026-11-07 (Tilefold 0.1.27): `page.open` checks `seeThrough`
 *   (a docked page only), as Tilefold does.
 * Modified 2026-11-07 (Tilefold 0.1.27): a docked page's spot is checked as
 *   Tilefold does: 120 to 2,000 px wide, 32 (`dockMinH`; 120 before 0.1.27)
 *   to 2,000 px tall.
 * Modified 2026-11-07 (Tilefold 0.1.27): `tf.settings.set` changes the
 *   tile's own setting, checked as Tilefold does (`multiline` text up to
 *   8,000 characters, a `list` by its fields), kept in `host.settingSets`.
 *
 * Modified 2026-11-06 (Tilefold 0.1.27): `timeline` adds `tf.timeline`
 *   (fake-timeline.mjs); calls are kept in `host.timeline.calls`.
 * Modified 2026-12-21 (Tilefold 0.1.72): `tf.agent.ask` takes `to` and
 *   says `askTo: true` (`agentAskTo: false` plays an older Tilefold), and
 *   `agentAsk` may be a function of the request.
 * Last updated by: Tilefold
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { addBrowser } from "./fake-browser.mjs";
import { addScreensaver } from "./fake-screensaver.mjs";
import { addAnnotate } from "./fake-annotate.mjs";
import { addHelper } from "./fake-helper.mjs";
import { addInput } from "./fake-input.mjs";
import { addTimeline } from "./fake-timeline.mjs";
import { addFileWrites } from "./fake-files.mjs";
import { checkPanelMenus, chooseFromMenu, doubleClick } from "./fake-panel-menus.mjs";
import { pathToFileURL } from "node:url";
import { vi } from "vitest";

/** A window with one focused pane whose Composer is at the bottom. */
export const ONE_PANE = {
  content: { w: 1200, h: 800 },
  panes: [
    {
      id: "p1",
      x: 0,
      y: 40,
      w: 1200,
      h: 730,
      focused: true,
      composer: { x: 0, y: 724, w: 1200, h: 46 },
    },
  ],
};

/** The `key = text` messages of one locale of a tile. */
function messagesOf(dir, locale) {
  const ftl = readFileSync(join(dir, "locales", locale, "tile.ftl"), "utf8");
  return new Map([...ftl.matchAll(/^([a-z][\w-]*) = (.*)$/gm)].map((m) => [m[1], m[2]]));
}

/** Gives every start its own module instance. */
let starts = 0;

/** Lets pending promise jobs run, several rounds deep. */
export async function drain(rounds = 50) {
  for (let i = 0; i < rounds; i++) await Promise.resolve();
}

/**
 * Starts the built tile in `dir` and fires nothing yet.
 *
 * @param {string} dir  the example's folder
 * @param {{ locale?: string, settings?: Record<string, unknown>,
 *           store?: Record<string, unknown>, layout?: object,
 *           net?: (url: string, init: object) => any, credentials?: string[],
 *           ai?: (input: unknown) => string | Promise<string> }} [opts]
 */
/**
 * Whether `value` is plain JSON data, as Tilefold checks stored values and
 * page messages: null, finite numbers, strings, booleans, arrays and plain
 * objects of the same. Tilefold 0.1.22 and earlier refuse an object property
 * left `undefined` as well, so this does too: a tile that passes here works
 * on every Tilefold.
 */
export function isPlainJson(value, depth = 0) {
  if (depth > 32) return false;
  if (value === null || typeof value === "string" || typeof value === "boolean") return true;
  if (typeof value === "number") return Number.isFinite(value);
  if (Array.isArray(value)) return value.every((v) => isPlainJson(v, depth + 1));
  if (typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype)
    return Object.values(value).every((v) => isPlainJson(v, depth + 1));
  return false;
}

export async function startTile(dir, opts = {}) {
  const messages = messagesOf(dir, opts.locale ?? "en");
  const handlers = new Map();
  const commands = new Map();
  const defaults = new Map();
  const values = new Map(Object.entries(opts.settings ?? {}));

  const host = {
    regs: [],
    audits: [],
    /** What the tile saved with tf.settings.set, in order. */
    settingSets: [],
    /** Notices shown with tf.toast, as text. */
    toasts: [],
    sounds: [],
    /** Requests made through tf.net.fetch: { url, init }. */
    requests: [],
    /** Questions asked through tf.ai.ask. */
    questions: [],
    /** Credentials the user has set up (names), for tf.auth.has. */
    credentials: new Set(opts.credentials ?? []),
    /** Warnings logged with tf.log.warn. */
    warnings: [],
    errors: [],
    store: new Map(Object.entries(opts.store ?? {})),
    /** The scene as Tilefold would draw it, or null when hidden. */
    overlay: null,
    overlayUpdates: 0,
    layout: opts.layout ?? ONE_PANE,
    /** The item with this id in the current scene. */
    item: (id) => host.overlay?.items.find((i) => i.id === id),
    async emit(event, payload = {}) {
      for (const run of handlers.get(event) ?? []) await run(payload);
      await drain();
    },
    /**
     * Runs command `id` as Tilefold does: from the palette with no input
     * (`null`), or as an AI agent would with `input`, which only a command
     * registered with `options.input` accepts. Resolves to what the handler
     * returned, as plain JSON data (undefined for none).
     */
    async command(id, input = null) {
      const run = commands.get(id);
      if (!run) throw new Error(`no command ${id}`);
      const reg = host.regs.find((r) => r.kind === "command" && r.id === id);
      if (input !== null && input !== undefined && !reg?.input) {
        throw new Error(`The command "${id}" takes no input.`);
      }
      const value = await run(input ?? null);
      await drain();
      if (value === undefined) return undefined;
      const json = JSON.stringify(value);
      if (json === undefined) return undefined;
      if (new TextEncoder().encode(json).length > 64 * 1024) {
        throw new Error(`The result of "${id}" is larger than the 64 KB an agent can get.`);
      }
      return JSON.parse(json);
    },
    /** Plays the user pressing Undock on a page docked beside the panes (Tilefold 0.1.20). */
    async undock() {
      if (!host.page?.side) throw new Error("the page is not docked beside the panes");
      host.page.side = false;
      host.page.open = false;
      await host.emit("page.undocked", {});
    },
    async setSetting(key, value) {
      values.set(key, value);
      await host.emit("setting.changed", { key });
    },
    async advance(ms) {
      await vi.advanceTimersByTimeAsync(ms);
      await drain();
    },
  };

  const t = (key, args = {}) => {
    const text = messages.get(key);
    if (text === undefined) throw new Error(`no message ${key}`);
    return text.replace(/\{ \$(\w+) \}/g, (_, name) => String(args[name] ?? ""));
  };

  const tf = {
    t,
    setting(key, def, description, options = {}) {
      defaults.set(key, def);
      host.regs.push({ kind: "setting", key, default: def, description, ...options });
    },
    command(title, run, options = {}) {
      host.regs.push({
        kind: "command",
        title,
        id: options.id,
        ...(typeof options.input === "string" ? { input: options.input } : {}),
      });
      commands.set(options.id, run);
    },
    on(event, run) {
      host.regs.push({ kind: "hook", event });
      handlers.set(event, [...(handlers.get(event) ?? []), run]);
    },
    settings: {
      get: (key) => (values.has(key) ? values.get(key) : defaults.get(key)),
      // Tilefold 0.1.27: the tile's own settings, checked as Tilefold does
      // (`settingsSet: false` plays an older Tilefold, without it).
      async set(key, value) {
        const def = defaults.get(key);
        const reg = host.regs.find((r) => r.kind === "setting" && r.key === key);
        const max = reg?.multiline ? 8000 : 1000;
        // A list setting: exactly its fields, as text within each one's length.
        const listFits = (list) =>
          Array.isArray(value) &&
          value.length <= (list.max ?? 20) &&
          value.every(
            (e) =>
              e &&
              typeof e === "object" &&
              Object.keys(e).every((k) => list.fields.some((f) => f.key === k)) &&
              list.fields.every(
                (f) =>
                  typeof (e[f.key] ?? "") === "string" && (e[f.key] ?? "").length <= (f.max ?? 200),
              ),
          );
        const fits =
          reg &&
          (reg.list
            ? listFits(reg.list)
            : typeof value === typeof def &&
              (typeof value !== "string" || value.length <= max) &&
              (!reg.choices || reg.choices.some((c) => (c?.value ?? c) === value)));
        if (!fits)
          throw named("TypeError", "not one of this tile's settings, or a value it can't take");
        values.set(key, value);
        host.settingSets.push({ key, value });
        await host.emit("setting.changed", { key });
        return null;
      },
    },
    store: {
      get: async (key) => (host.store.has(key) ? host.store.get(key) : null),
      set: async (key, value) => {
        if (!isPlainJson(value))
          throw Object.assign(new Error("stored values must be plain JSON data"), {
            name: "TypeError",
          });
        host.store.set(key, structuredClone(value));
      },
      delete: async (key) => host.store.delete(key),
    },
    audit: async (action, details) => void host.audits.push({ action, details }),
    log: {
      info: async () => {},
      warn: async (text) => void host.warnings.push(String(text)),
      error: async (text) => void host.errors.push(String(text)),
    },
    toast: async (text) => void host.toasts.push(String(text)),
    sound: {
      async play(clip) {
        if (!/^data:audio\/(wav|x-wav|mpeg|ogg|webm);base64,/.test(clip.src)) {
          throw new Error("not an audio data URL");
        }
        host.sounds.push(clip);
        return true;
      },
    },
    overlay: {
      async layout() {
        return structuredClone(host.layout);
      },
      async show(scene) {
        host.overlay = { items: (scene.items ?? []).map((i) => ({ bubble: null, ...i })) };
        // perTab as the tile last asked (undefined: left out, every tab).
        host.overlayPerTab = scene.perTab;
        return true;
      },
      async update(patch) {
        if (!host.overlay) throw new Error("show the overlay before updating it");
        for (const change of patch.items ?? []) {
          const current = host.item(change.id);
          if (current) Object.assign(current, change);
          else host.overlay.items.push({ bubble: null, ...change });
        }
        host.overlayUpdates += 1;
        return true;
      },
      async hide() {
        host.overlay = null;
        return null;
      },
    },
  };

  /** An error the tile sees with this `name`, as Tilefold's errors are. */
  const named = (name, message) => Object.assign(new Error(message), { name });

  if (opts.net) {
    tf.net = {
      async fetch(url, init = {}) {
        host.requests.push({ url, init: structuredClone(init) });
        if (init.auth !== undefined && !host.credentials.has(init.auth)) {
          throw named("CredentialMissingError", "the credential is not set up");
        }
        const r = await opts.net(url, init);
        const status = r?.status ?? 200;
        const body = r?.body ?? "";
        return {
          status,
          statusText: "",
          ok: status >= 200 && status < 300,
          url,
          headers: r?.headers ?? {},
          text: async () => body,
          json: async () => JSON.parse(body),
          bytes: async () => new TextEncoder().encode(body),
        };
      },
    };
  }
  tf.auth = { has: async (name) => host.credentials.has(name) };
  tf.ai = {
    async ask(input) {
      host.questions.push(structuredClone(input));
      if (!opts.ai) throw named("AiNotSetUpError", "AI is not set up");
      // An answer may be a promise, to stand for the user still looking at the dialog.
      const text = String(await opts.ai(input));
      return {
        text,
        model: "claude-opus-5-5",
        stopReason: "end_turn",
        usage: { inputTokens: 1, outputTokens: 1 },
      };
    },
  };

  if (opts.folders) addFolders(tf, host, opts.folders, named);
  if (opts.settingsSet === false) tf.settings = { get: tf.settings.get };
  if (opts.page) {
    addPage(tf, host, {
      dock: opts.page === "dock" || opts.page === "side",
      side: opts.page === "side",
      minH: opts.dockMinH ?? 32,
    });
  }
  if (opts.theme !== undefined) {
    host.theme = structuredClone(opts.theme);
    tf.theme = async () => structuredClone(host.theme);
    host.setTheme = async (theme) => {
      host.theme = structuredClone(theme);
      await host.emit("theme.changed", structuredClone(theme));
    };
  }
  if (opts.panel) addPanel(tf, host, named);
  if (opts.browser) addBrowser(tf, host, named, opts.browser === "one-page");
  if (opts.screensaver) addScreensaver(tf, host, named);
  if (opts.annotate) addAnnotate(tf, host, named, opts.annotate);
  if (opts.input) addInput(tf, host, named, opts.input === true ? {} : opts.input);
  if (opts.timeline) addTimeline(tf, host, named, opts.timeline);
  if (opts.agentAsk) {
    host.asks = [];
    tf.agent = {
      // Tilefold 0.1.72 takes `to`; `agentAskTo: false` plays an older one.
      ...(opts.agentAskTo === false ? {} : { askTo: true }),
      async ask(request) {
        if (!isPlainJson(request) || typeof request?.question !== "string")
          throw named("TypeError", "agent.ask takes { question, about?, to? }");
        if (request.to !== undefined && typeof request.to !== "string")
          throw named("TypeError", "to: the name of the agent's pane");
        host.asks.push(structuredClone(request));
        if (typeof opts.agentAsk === "function") return opts.agentAsk(request);
        return typeof opts.agentAsk === "object" ? { ...opts.agentAsk } : { shown: true };
      },
    };
  }

  if (opts.helper) addHelper(tf, host, named, opts.helper, opts.helperControl !== false);
  if (opts.define) {
    // tf.agent.define: each offer is kept; the answer is `define` (a function of the offer, or an object).
    host.defines = [];
    tf.agent = tf.agent ?? {};
    tf.agent.define = async (agent) => {
      if (
        !isPlainJson(agent) ||
        typeof agent?.name !== "string" ||
        typeof agent?.command !== "string"
      )
        throw named("TypeError", "define({ name, command, title?, clear? })");
      host.defines.push(structuredClone(agent));
      const a = await (typeof opts.define === "function" ? opts.define(agent) : opts.define);
      return a === true
        ? { added: true, id: agent.name.toLowerCase().replace(/\W+/g, "-") }
        : { ...a };
    };
  }

  const url = pathToFileURL(join(dir, "main.js")).href;
  starts += 1;
  const mod = await import(`${url}?start=${starts}`);
  mod.default(tf);
  await drain();
  return host;
}

/** The parent folder of an absolute path ("/" stays "/"). */
const parentOf = (path) => {
  const cut = path.replace(/\/+$/, "").lastIndexOf("/");
  return cut <= 0 ? "/" : path.slice(0, cut);
};

/** `tf.pane`, `tf.fs` and `tf.viewer` over a list of files, with Tilefold's rules. */
function addFolders(
  tf,
  host,
  { cwd = null, roots = [], files = [], links = {}, panes, write = false, choose = false },
  named,
) {
  host.cwd = cwd;
  host.panes = panes ? structuredClone(panes) : null;
  host.roots = roots;
  // Copies, so a test that changes the files never changes the next test's.
  host.files = [...files];
  host.links = { ...links };
  host.opened = [];
  host.editing = [];
  host.dirs = [];
  /** A path with a link at its start followed, as Tilefold resolves it. */
  const resolve = (path) => {
    for (const [link, target] of Object.entries(host.links)) {
      if (path === link || path.startsWith(`${link}/`)) return target + path.slice(link.length);
    }
    return path;
  };
  const dirs = () => {
    const out = new Set();
    for (const f of [...host.files, ...host.dirs.map((d) => `${d}/.`)]) {
      for (let d = parentOf(f); ; d = parentOf(d)) {
        out.add(d);
        if (d === "/") break;
      }
    }
    return out;
  };
  const check = (raw) => {
    const path = resolve(raw);
    const inside = host.roots.some((r) => path === r || path.startsWith(`${r}/`));
    if (!inside) throw named("PathNotAllowedError", "not inside a pane's folder");
    if (!dirs().has(path) && !host.files.includes(path)) throw named("NotFoundError", "missing");
    return path;
  };
  tf.pane = { cwd: async () => host.cwd };
  // tf.pane.list() exists only where Tilefold has it (0.1.11), as a tile sees it.
  if (host.panes) tf.pane.list = async () => structuredClone(host.panes);
  tf.fs = {
    async list(raw) {
      const path = check(raw);
      if (!dirs().has(path)) throw named("NotADirectoryError", "not a folder");
      const names = new Map();
      for (const d of dirs()) if (d !== path && parentOf(d) === path) names.set(d, "dir");
      for (const f of host.files) if (parentOf(f) === path) names.set(f, "file");
      for (const l of Object.keys(host.links)) if (parentOf(l) === path) names.set(l, "link");
      const entries = [...names]
        .map(([p, kind]) => ({ name: p.slice(p.lastIndexOf("/") + 1), kind }))
        .sort((a, b) =>
          a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === "dir" ? -1 : 1,
        );
      return { path, entries, truncated: false };
    },
  };
  tf.viewer = {
    async open(raw, options) {
      const path = check(raw);
      if (!host.files.includes(path)) throw named("NotAFileError", "not a file");
      host.opened.push(path);
      if (options?.edit === true) host.editing.push(path);
      return null;
    },
  };
  if (write) addFileWrites(tf, host, { dirs, check, named, parentOf });
  // tf.fs.chooseFolder() exists only where Tilefold has it (0.1.25).
  if (choose) {
    host.chosen = { cancelled: true };
    tf.fs.chooseFolder = async () => structuredClone(host.chosen);
  }
}

/**
 * `tf.page`, recording what the tile does with its page. With `dock`
 * (Tilefold 0.1.11) a page can be docked in the window: `host.page.dock`
 * is its spot (null for a window of its own), and `dock()` moves it.
 */
function addPage(tf, host, { dock = false, side = false, minH = 32 } = {}) {
  /** Refuses a spot this Tilefold wouldn't dock at. */
  const checkSpot = (spot) => {
    if (!spot) return;
    if (spot.w < 120 || spot.w > 2000 || spot.h < minH || spot.h > 2000)
      throw new TypeError(`a docked page is 120 to 2000 pixels wide and ${minH} to 2000 tall`);
  };
  host.page = {
    open: false,
    opens: [],
    closes: 0,
    posted: [],
    dock: null,
    docks: [],
    side: false,
  };
  tf.page = {
    async open(options = {}) {
      // See-through (Tilefold 0.1.27): only a page docked at a spot.
      if (options.seeThrough !== undefined && typeof options.seeThrough !== "boolean")
        throw new TypeError("seeThrough must be true or false");
      if (options.seeThrough === true && !options.dock)
        throw new TypeError("only a docked page (dock) can be see-through");
      if (dock) checkSpot(options.dock);
      // Beside the panes (Tilefold 0.1.20), as Tilefold checks it.
      if (side && options.side === true) {
        if (options.dock)
          throw Object.assign(new TypeError("give a spot (dock) or side, not both"));
        if (options.origin === "https") {
          throw Object.assign(
            new Error("a page with a web address can't dock beside the panes yet"),
            {
              name: "PageError",
            },
          );
        }
        host.page.side = true;
        host.page.dock = null;
      } else if (side && host.page.side) {
        // Moving out of the dock: to its spot, or a window of its own.
        host.page.side = false;
        host.page.dock = options.dock ? { ...options.dock } : null;
      } else if (!host.page.open) {
        host.page.dock = dock && options.dock ? { ...options.dock } : null;
      }
      host.page.open = true;
      host.page.opens.push(options);
      return null;
    },
    async close() {
      host.page.open = false;
      host.page.dock = null;
      host.page.side = false;
      host.page.closes += 1;
      return null;
    },
    async post(message) {
      if (!host.page.open)
        throw Object.assign(new Error("the page is not open"), { name: "PageError" });
      if (!isPlainJson(message))
        throw Object.assign(new Error("a page message must be plain JSON"), {
          name: "TypeError",
        });
      host.page.posted.push(structuredClone(message));
      return null;
    },
  };
  if (dock) {
    tf.page.dock = async (spot) => {
      if (!host.page.dock) {
        throw Object.assign(new Error("the page is not docked"), { name: "PageError" });
      }
      checkSpot(spot);
      host.page.dock = { ...spot };
      host.page.docks.push({ ...spot });
      return null;
    };
  }
}

/** Icons Tilefold draws in panel rows. */
const PANEL_ICONS = ["folder", "file", "link", "loading", "error", "info", "none"];
/** Theme tones a panel row may take (Tilefold 0.1.11). */
const PANEL_TONES = ["accent", "info", "success", "warning", "error"];

/** Whether `v` is left out or a string of 1..max characters. */
const optionalText = (v, max) =>
  v === undefined ||
  v === null ||
  (typeof v === "string" && v.trim().length > 0 && v.length <= max);
/** Whether `v` is left out or true/false. */
const optionalFlag = (v) => v === undefined || typeof v === "boolean";

/** Whether one panel row is as Tilefold accepts it (ids checked by the caller). */
const panelRowOk = (r) =>
  typeof r?.id === "string" &&
  r.id.length > 0 &&
  r.id.length <= 1024 &&
  typeof r.label === "string" &&
  r.label.length > 0 &&
  r.label.length <= 256 &&
  (r.depth === undefined || (Number.isInteger(r.depth) && r.depth >= 0)) &&
  (r.icon === undefined || PANEL_ICONS.includes(r.icon)) &&
  ["expandable", "expanded", "muted", "section", "pulse"].every((f) => optionalFlag(r[f])) &&
  (r.tone === undefined || r.tone === null || PANEL_TONES.includes(r.tone)) &&
  optionalText(r.hint, 512) &&
  optionalText(r.badge, 32) &&
  optionalText(r.trail, 32);

/**
 * `tf.panel`, keeping the docked content and checking rows as Tilefold
 * 0.1.11 does: ids unique across the rows and the footer, at most 5,000
 * rows in all.
 */
function addPanel(tf, host, named) {
  host.panel = { content: null, shows: 0 };
  host.menu = (row, item) => chooseFromMenu(host, row, item);
  host.doubleClick = (row) => doubleClick(host, row);
  // A perTab panel (Tilefold 0.1.16) stays docked on its tab while the user is away.
  host.leaveTab = () => host.emit("panel.closed", { by: "tab" });
  host.backToTab = () => host.emit("panel.opened", { by: "tab" });
  // tf.panel.edit (Tilefold 0.1.16): the edit waits in host.panel.editing
  // until host.typeName(text) answers it (null: the user cancelled).
  host.panel.editing = null;
  host.typeName = async (text) => {
    const ed = host.panel.editing;
    host.panel.editing = null;
    ed?.resolve(text);
    // Let the tile's follow-up (a rename, a redraw) run; no timers, so fake ones work too.
    for (let i = 0; i < 20; i++) await Promise.resolve();
  };
  tf.panel = {
    async show(content) {
      const ids = new Set();
      if (typeof content?.title !== "string" || !content.title.trim()) {
        throw named("TypeError", "title");
      }
      const footer = content.footer?.rows ?? [];
      const lists = [
        ["rows", content.rows ?? []],
        ["footer.rows", footer],
      ];
      if (content.rows.length + footer.length > 5000) throw named("TypeError", "at most 5000 rows");
      for (const [where, list] of lists) {
        for (const [i, r] of list.entries()) {
          if (!panelRowOk(r) || ids.has(r.id)) throw named("TypeError", `${where}[${i}]`);
          ids.add(r.id);
        }
      }
      checkPanelMenus(content, named);
      host.panel.content = structuredClone(content);
      host.panel.shows += 1;
      return true;
    },
    async hide() {
      host.panel.content = null;
      return null;
    },
    edit(row, options = {}) {
      const rows = [
        ...(host.panel.content?.rows ?? []),
        ...(host.panel.content?.footer?.rows ?? []),
      ];
      if (!rows.some((r) => r.id === row)) return Promise.reject(named("NotFoundError", "row"));
      host.panel.editing?.resolve(null);
      return new Promise((resolve) => {
        host.panel.editing = { row, options: { ...options }, resolve };
      });
    },
  };
}
