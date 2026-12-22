// @vitest-environment node
/**
 * Copyright (c) 2026 Tilefold
 * Author: Tilefold
 * Released under the MIT License.
 *
 * Example tiles — tests
 *
 * Every tile in examples/ ships a main.js that is exactly a fresh build of
 * its sources and has the shape Tilefold expects; its tile.json is valid; it
 * uses only messages its English strings define (and defines none it
 * doesn't use); any permission it asks for carries a reason. Each one is
 * also run against a small fake `tf`: its settings and commands register up
 * front with ids, and its commands do what the example promises.
 *
 * Modified 2026-10-18 (screensaver themes): the screensaver-themes example.
 * Modified 2026-10-26 (Quiz example): the Quiz is listed; only folders
 *   with a tile.json count as examples.
 * Modified 2026-10-28 (Gomoku example): Gomoku is listed.
 * Modified 2026-10-28 (TileGo example): TileGo is listed.
 * Modified 2026-10-30 (Whiteboard example): Whiteboard is listed.
 * Modified 2026-11-06 (Promptsmith example): Promptsmith is listed.
 * Modified 2026-11-06 (Manager Board example): the Manager Board is listed.
 * Modified 2026-11-18 (rail icons): a tile.json may name an `icon`, which
 *   must be one of the TileIcon names in lib/tf.d.ts.
 * Modified 2026-12-17 (Agent Room looks): a tile with room looks and no
 *   code (no src/, no main.js) is checked as a look tile instead: its
 *   tile.json, its strings, and looks Tilefold reads with nothing left out;
 *   later the same day, each live look's script is a fresh build too.
 * Modified 2026-12-21 (Quiz tutor): a permission may have three parts
 *   (agent.ask.to).
 *
 * Last updated by: Tilefold
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { bundleTile } from "../lib/bundle.mjs";
import { bundlePage, PAGE_OUTPUT } from "../lib/page.mjs";
import {
  checkLooks,
  LIVE_LOOK_LIMITS,
  LIVE_LOOK_PERMISSION,
  liveLookEntries,
  PART_KEYS,
  POSE_KEYS,
  ROOM_TEMPLATE_PERMISSION,
} from "../lib/looks.mjs";
import { checkMain } from "../lib/rules.mjs";

const EXAMPLES = fileURLToPath(new URL("../examples/", import.meta.url));

/** The icon names a tile.json may use: the TileIcon union in lib/tf.d.ts. */
const TILE_ICONS = (() => {
  const types = readFileSync(fileURLToPath(new URL("../lib/tf.d.ts", import.meta.url)), "utf8");
  const union = /export type TileIcon =([^;]+);/.exec(types)?.[1] ?? "";
  return [...union.matchAll(/"([A-Za-z]+)"/g)].map((m) => m[1]);
})();
// An example is a folder with a tile.json; anything else (a folder left
// behind by another branch, say) isn't one.
const all = readdirSync(EXAMPLES, { withFileTypes: true })
  .filter((d) => d.isDirectory() && existsSync(join(EXAMPLES, d.name, "tile.json")))
  .map((d) => d.name)
  .sort();
// A look tile has no code at all: only tile.json, its strings and room/.
const isLookTile = (name) =>
  !existsSync(join(EXAMPLES, name, "src")) && !existsSync(join(EXAMPLES, name, "main.js"));
const folders = all.filter((name) => !isLookTile(name));
const lookTiles = all.filter(isLookTile);

/** The `key = text` lines of an FTL file, by key. */
function messages(folder) {
  const ftl = readFileSync(join(EXAMPLES, folder, "locales/en/tile.ftl"), "utf8");
  return new Map([...ftl.matchAll(/^([a-z][\w-]*) = (.*)$/gm)].map((m) => [m[1], m[2]]));
}

/**
 * A fake `tf` that records registrations, toasts and storage. `t` returns
 * the key with its arguments, so tests can see which message was used.
 */
function fakeTf(settings = {}) {
  const regs = [];
  const handlers = new Map();
  const toasts = [];
  const store = new Map();
  const tf = {
    setting: (key, def, description) => void regs.push({ kind: "setting", key, def, description }),
    command: (title, run, options = {}) => {
      regs.push({ kind: "command", title, id: options.id });
      handlers.set(`command:${options.id}`, run);
    },
    on: (event, run) => {
      regs.push({ kind: "hook", event });
      handlers.set(`event:${event}`, run);
    },
    t: (key, args) => (args ? `${key} ${JSON.stringify(args)}` : key),
    toast: async (text) => void toasts.push(text),
    settings: { get: (key) => settings[key] },
    store: {
      get: async (key) => store.get(key),
      set: async (key, value) => void store.set(key, value),
      delete: async (key) => void store.delete(key),
    },
  };
  return { tf, regs, handlers, toasts, store };
}

/** Loads an example's built main.js and runs its default export with `tf`. */
async function run(folder, tf) {
  const url = pathToFileURL(join(EXAMPLES, folder, "main.js")).href;
  const mod = await import(`${url}?t=${Date.now()}`);
  mod.default(tf);
}

afterEach(() => vi.useRealTimers());

describe.each(lookTiles)("look tile %s", (folder) => {
  const dir = join(EXAMPLES, folder);
  const manifest = JSON.parse(readFileSync(join(dir, "tile.json"), "utf8"));

  it("has a tile.json with looks, their permissions and reasons, and nothing else", () => {
    expect(manifest.id).toMatch(/^example\.[a-z][a-z0-9-]*$/);
    const keys = Object.keys(manifest).filter((k) => k !== "icon");
    expect(keys.sort()).toEqual([
      "contributes",
      "description",
      "id",
      "name",
      "permissions",
      "version",
    ]);
    if ("icon" in manifest) expect(TILE_ICONS).toContain(manifest.icon);
    for (const p of manifest.permissions) {
      const [[name, reason]] = Object.entries(p);
      expect([ROOM_TEMPLATE_PERMISSION, LIVE_LOOK_PERMISSION]).toContain(name);
      expect(reason.length).toBeGreaterThan(10);
    }
  });

  it("names itself and each look from its strings", () => {
    const defined = messages(folder);
    expect(defined.has("tile-name")).toBe(true);
    expect(defined.has("tile-description")).toBe(true);
    for (const look of [
      ...(manifest.contributes.roomTemplates ?? []),
      ...(manifest.contributes.roomLiveLooks ?? []),
    ]) {
      const key = /^%([a-z][\w-]*)%$/.exec(look.title)?.[1];
      expect(key && defined.has(key), look.title).toBe(true);
    }
  });

  it("offers looks Tilefold reads with nothing left out", () => {
    const result = checkLooks(dir);
    expect(result.problems).toEqual([]);
    expect(result.notes).toEqual([]);
    expect(result.looks.map((l) => l.id)).toEqual(
      (manifest.contributes.roomTemplates ?? []).map((t) => t.id),
    );
    expect(result.live.map((l) => l.id)).toEqual(
      (manifest.contributes.roomLiveLooks ?? []).map((t) => t.id),
    );
    for (const look of result.looks) {
      // Every floor piece and every pose (format 2 adds the sofa, the rig and the props), in both
      // night and day colors; the lobby's pieces are optional.
      const floorParts = PART_KEYS.filter((k) => !LOBBY_PARTS.includes(k));
      expect(look.pictures.length).toBeGreaterThanOrEqual(floorParts.length + POSE_KEYS.length);
      expect(Object.keys(look.palettes.night).length).toBeGreaterThan(5);
      expect(Object.keys(look.palettes.day).length).toBeGreaterThan(5);
    }
  });

  it("ships each live look's script as a fresh build of room-src/, within Tilefold's limit", async () => {
    const entries = liveLookEntries(dir);
    expect(entries.map((e) => e.main)).toEqual(
      (manifest.contributes.roomLiveLooks ?? []).map((l) => l.main),
    );
    for (const e of entries) {
      const { code, warnings } = await bundleTile(dir, { entry: e.entry });
      expect(warnings).toEqual([]);
      expect(readFileSync(join(dir, e.main), "utf8") === code, e.main).toBe(true);
      expect(Buffer.byteLength(code)).toBeLessThan(LIVE_LOOK_LIMITS.codeBytes);
    }
  });
});

/** The whole building's lobby pieces, which an example look may leave out. */
const LOBBY_PARTS = ["reception", "lobby-sofa", "lobby-table"];

describe("examples", () => {
  it("are there", () => {
    expect(lookTiles).toEqual(["room-3d", "room-looks"]);
    expect(folders).toEqual([
      "agent-pack",
      "break-timer",
      "brickfold",
      "folder-tree",
      "girder-jump",
      "github-inbox",
      "gomoku",
      "hello",
      "manager-board",
      "orbit-guard",
      "pipeline-board",
      "prompt-polish",
      "quiz",
      "screensaver-themes",
      "service-status",
      "shell-tips",
      "tilefall",
      "tilefold-pet",
      "tilego",
      "tuneboard",
      "watchpane",
      "weather-card",
      "web-view",
      "whiteboard",
      "with-npm-package",
    ]);
  });

  describe.each(folders)("%s", (folder) => {
    const dir = join(EXAMPLES, folder);

    it("ships main.js as a fresh build of its sources", async () => {
      const { code, warnings } = await bundleTile(dir);
      expect(warnings).toEqual([]);
      expect(readFileSync(join(dir, "main.js"), "utf8") === code).toBe(true);
      expect(checkMain(code)).toEqual([]);
    });

    it("ships page/main.js as a fresh build of page-src/, when it has one", async () => {
      const page = await bundlePage(dir);
      if (!page) return;
      expect(page.warnings).toEqual([]);
      expect(readFileSync(join(dir, PAGE_OUTPUT), "utf8") === page.code).toBe(true);
    });

    it("has a valid tile.json named from its strings", () => {
      const manifest = JSON.parse(readFileSync(join(dir, "tile.json"), "utf8"));
      expect(manifest.id).toMatch(/^example\.[a-z][a-z0-9-]*$/);
      expect(manifest.version).toMatch(/^\d+\.\d+\.\d+$/);
      const optional = ["permissions", "auth", "icon"];
      const keys = Object.keys(manifest).filter((k) => !optional.includes(k));
      expect(keys.sort()).toEqual(["description", "id", "name", "version"]);
      // An icon, when named, is one Tilefold draws for tiles.
      if ("icon" in manifest) expect(TILE_ICONS).toContain(manifest.icon);
      // Permissions, when asked for, each come with the reason shown to the user:
      // window/sound/ai ones (agent.ask.to has three parts), `page`, `browser`, or
      // `net:` / `script:` with a public host.
      for (const p of manifest.permissions ?? []) {
        const [[name, reason]] = Object.entries(p);
        expect(name).toMatch(
          /^(?:[a-z]+\.[a-z]+(?:\.[a-z]+)?|page|browser|(?:net|script):(?:\*\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+)$/,
        );
        expect(reason.length).toBeGreaterThan(10);
      }
      // Credentials, when declared, go only to hosts the tile asks for, and never carry a secret.
      for (const [name, entry] of Object.entries(manifest.auth ?? {})) {
        expect(name).toMatch(/^[a-z][a-z0-9-]{0,31}$/);
        expect(entry).not.toHaveProperty("clientSecret");
        // A credential given to the page needs the page permission.
        if (entry.page) expect((manifest.permissions ?? []).some((p) => "page" in p)).toBe(true);
        for (const host of entry.hosts) {
          expect(
            (manifest.permissions ?? []).some((p) => `net:${host}` in p),
            host,
          ).toBe(true);
        }
      }
      expect(messages(folder).has("tile-name")).toBe(true);
      expect(messages(folder).has("tile-description")).toBe(true);
    });

    it("uses exactly the messages it defines", () => {
      const code = readFileSync(join(dir, "main.js"), "utf8");
      const used = new Set([...code.matchAll(/"([a-z]+(?:-[a-z]+)+)"/g)].map((m) => m[1]));
      const defined = messages(folder);
      for (const key of defined.keys()) {
        if (key === "tile-name" || key === "tile-description") continue;
        expect(used.has(key), `${key} is never used`).toBe(true);
      }
      const { tf, regs } = fakeTf();
      return run(folder, tf).then(() => {
        for (const r of regs) {
          if (r.kind === "setting") expect(defined.has(r.description), r.description).toBe(true);
          if (r.kind === "command") expect(defined.has(r.title), r.title).toBe(true);
        }
      });
    });

    it("registers its settings and commands up front, every command with an id", async () => {
      const { tf, regs } = fakeTf();
      await run(folder, tf);
      expect(regs.length).toBeGreaterThan(0);
      for (const r of regs.filter((x) => x.kind === "command")) {
        expect(r.id, r.title).toMatch(/^[a-z][a-z0-9-]*$/);
      }
    });
  });

  it("hello greets by name, or as 'there' without one", async () => {
    const named = fakeTf({ name: "  Ada " });
    await run("hello", named.tf);
    await named.handlers.get("command:say-hello")();
    expect(named.toasts[0]).toMatch(/^greeting-(morning|afternoon|evening) \{"name":"Ada"\}$/);
    const anonymous = fakeTf();
    await run("hello", anonymous.tf);
    await anonymous.handlers.get("command:say-hello")();
    expect(anonymous.toasts[0]).toMatch(/\{"name":"greeting-anonymous"\}$/);
  });

  it("break-timer rings after the set minutes, can be stopped, and resumes after a restart", async () => {
    vi.useFakeTimers();
    const first = fakeTf({ minutes: 2 });
    await run("break-timer", first.tf);
    await first.handlers.get("command:start")();
    expect(first.toasts).toEqual(['toast-started {"minutes":2}']);
    expect(first.store.get("ringsAt")).toBe(Date.now() + 120_000);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(first.toasts.at(-1)).toBe("toast-break");
    expect(first.store.has("ringsAt")).toBe(false);

    await first.handlers.get("command:start")();
    await first.handlers.get("command:stop")();
    await vi.advanceTimersByTimeAsync(120_000);
    expect(first.toasts.at(-1)).toBe("toast-stopped");

    // A reminder left running is picked up when Tilefold starts again.
    const restarted = fakeTf({ minutes: 2 });
    restarted.store.set("ringsAt", Date.now() + 30_000);
    await run("break-timer", restarted.tf);
    await restarted.handlers.get("event:app.ready")();
    await vi.advanceTimersByTimeAsync(30_000);
    expect(restarted.toasts).toEqual(["toast-break"]);
  });

  it("with-npm-package makes IDs of the set length with the bundled nanoid", async () => {
    const { tf, handlers, toasts } = fakeTf({ length: 8 });
    await run("with-npm-package", tf);
    await handlers.get("command:new-id")();
    await handlers.get("command:new-id")();
    const ids = toasts.map((t) => JSON.parse(t.replace(/^toast-id /, "")).id);
    expect(ids[0]).toMatch(/^[A-Za-z0-9_-]{8}$/);
    expect(ids[1]).not.toBe(ids[0]);
  });
});
