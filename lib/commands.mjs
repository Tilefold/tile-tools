/**
 * Copyright (c) 2026 Tilefold
 * Author: Tilefold
 * Released under the MIT License.
 *
 * Tile Tools — commands
 *
 * What `tilefold-tile` does for each command: build once, check that the
 * committed `main.js` matches its sources, watch and rebuild on every save,
 * or validate a hand-written `main.js`. Each step is reported through a
 * logger, one line per event, so the CLI, tests and editor tasks all see
 * the same trail. Every command returns an exit code instead of exiting.
 * A tile with `page-src/` also gets its page script, `page/main.js`, built,
 * checked and watched alongside `main.js` (see page.mjs).
 *
 * Modified 2026-12-17 (Agent Room looks): `validate` also checks the looks
 *   a tile offers the Agent Room, and a tile with looks and no code needs
 *   no main.js; `preview` writes a page that shows its looks safely. Later
 *   the same day (live looks): `build` also bundles each live look's
 *   script from `room-src/` (mirroring `room/`), and a tile with only live
 *   looks builds no main.js.
 * Modified 2026-12-24 (safety check): `isTile` is shared with check and install.
 *
 * Last updated by: Tilefold
 *
 * @module @tilefold/tile-tools/commands
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import * as esbuild from "esbuild";
import {
  ENTRY_CANDIDATES,
  OUTPUT,
  TileBuildError,
  bundleTile,
  displayPath,
  esbuildOptions,
  finishBundle,
  findEntry,
  formatMessages,
  leadingComment,
} from "./bundle.mjs";
import { PAGE_OUTPUT, bundlePage, findPageEntry, finishPage, pageEsbuildOptions } from "./page.mjs";
import { checkLooks, declaredLooks, liveLookEntries, previewLooks } from "./looks.mjs";
import { checkMain } from "./rules.mjs";

/**
 * Where a command reports. `info` for progress, `warn` for problems that
 * don't stop the command, `error` for ones that do.
 *
 * @typedef {{ info(line: string): void, warn(line: string): void, error(line: string): void }} Logger
 */

/** A logger writing to the terminal. */
export const consoleLogger = {
  info: (line) => console.log(line),
  warn: (line) => console.warn(`warning: ${line}`),
  error: (line) => console.error(`error: ${line}`),
};

/**
 * Size of a text as kilobytes with one decimal.
 *
 * @param {string} text
 * @returns {string}
 */
export function size(text) {
  return `${(Buffer.byteLength(text) / 1024).toFixed(1)} kB`;
}

/**
 * Stops with a non-zero code unless the folder holds a `tile.json`, so a
 * build in the wrong folder doesn't scatter a `main.js` somewhere.
 *
 * @param {string} folder
 * @param {Logger} log
 * @returns {boolean} Whether the folder is a tile.
 */
export function isTile(folder, log) {
  if (existsSync(join(folder, "tile.json"))) return true;
  log.error(`${folder} has no tile.json; run this in a tile folder or pass its path.`);
  return false;
}

/**
 * Reports a failure: a TileBuildError line by line, anything else whole.
 *
 * @param {unknown} e
 * @param {Logger} log
 */
function report(e, log) {
  if (e instanceof TileBuildError) for (const line of e.message.split("\n")) log.error(line);
  else log.error(String(e?.stack ?? e));
}

/**
 * `build` — bundles the tile and writes `main.js`. With `check`, writes
 * nothing and fails when `main.js` differs from a fresh build.
 *
 * @param {{ folder?: string, entry?: string, minify?: boolean, check?: boolean, log?: Logger }} options
 * @returns {Promise<number>} The exit code.
 */
export async function build({ folder = ".", entry, minify, check, log = consoleLogger } = {}) {
  const root = resolve(folder);
  if (!isTile(root, log)) return 1;
  const started = Date.now();
  try {
    const looks = liveLookEntries(root);
    // A tile with only live looks has no main.js to build.
    const hasMain = !!entry || ENTRY_CANDIDATES.some((c) => existsSync(join(root, c)));
    const outputs = [];
    if (hasMain || looks.length === 0) {
      outputs.push({ file: OUTPUT, ...(await bundleTile(root, { entry, minify })) });
    }
    const page = await bundlePage(root, { minify });
    if (page) outputs.push({ file: PAGE_OUTPUT, ...page });
    for (const l of looks) {
      outputs.push({ file: l.main, ...(await bundleTile(root, { entry: l.entry, minify })) });
    }
    for (const o of outputs) for (const w of o.warnings) log.warn(w);
    if (check) {
      let fresh = true;
      for (const o of outputs) {
        const out = join(root, o.file);
        const current = existsSync(out) ? readFileSync(out, "utf8") : null;
        if (current === o.code) {
          log.info(`${o.file} is up to date with ${o.entry}`);
        } else {
          log.error(`${o.file} is out of date with ${o.entry}; run \`tilefold-tile build\`.`);
          fresh = false;
        }
      }
      return fresh ? 0 : 1;
    }
    for (const o of outputs) {
      mkdirSync(dirname(join(root, o.file)), { recursive: true });
      writeFileSync(join(root, o.file), o.code);
    }
    const ms = Date.now() - started;
    for (const o of outputs)
      log.info(`built ${o.file} (${size(o.code)}) from ${o.entry} in ${ms} ms`);
    return 0;
  } catch (e) {
    report(e, log);
    return 1;
  }
}

/**
 * `build --watch` — builds, then rebuilds whenever a source file changes,
 * until `stop()` is called. A failed rebuild keeps the last good `main.js`.
 * In Tilefold, Settings → Tiles → Reload tiles picks up each new build.
 *
 * @param {{ folder?: string, entry?: string, minify?: boolean, log?: Logger }} options
 * @returns {Promise<{ code: number, stop: () => Promise<void> }>}
 */
export async function watch({ folder = ".", entry, minify, log = consoleLogger } = {}) {
  const root = resolve(folder);
  const none = { code: 1, stop: async () => {} };
  if (!isTile(root, log)) return none;
  let entryFile;
  try {
    entryFile = findEntry(root, entry);
  } catch (e) {
    report(e, log);
    return none;
  }
  const shown = displayPath(root, entryFile);
  const finisher = {
    name: "tilefold-finish",
    setup(b) {
      let started = 0;
      b.onStart(() => {
        started = Date.now();
      });
      b.onEnd((result) => {
        if (result.errors.length) {
          for (const line of formatMessages(result.errors)) log.error(line);
          return;
        }
        for (const line of formatMessages(result.warnings)) log.warn(line);
        try {
          const header = leadingComment(readFileSync(entryFile, "utf8"));
          const code = finishBundle(result.outputFiles[0].text, { header, entry: shown });
          writeFileSync(join(root, OUTPUT), code);
          log.info(`built ${OUTPUT} (${size(code)}) from ${shown} in ${Date.now() - started} ms`);
        } catch (e) {
          report(e, log);
        }
      });
    },
  };
  const ctx = await esbuild.context({
    ...esbuildOptions(root, entryFile, { minify }),
    plugins: [finisher],
  });
  await ctx.watch();
  log.info(`watching ${shown} and its imports; press Ctrl+C to stop`);
  const pageCtx = await watchPage(root, minify, log);
  return {
    code: 0,
    stop: async () => {
      await ctx.dispose();
      if (pageCtx) await pageCtx.dispose();
    },
  };
}

/**
 * Watches the tile's page script, when it has `page-src/`, rebuilding
 * `page/main.js` on every save (a failed rebuild keeps the last good one).
 *
 * @param {string} root The tile folder.
 * @param {boolean | undefined} minify
 * @param {Logger} log
 * @returns {Promise<import("esbuild").BuildContext | null>}
 */
async function watchPage(root, minify, log) {
  const entryFile = findPageEntry(root);
  if (!entryFile) return null;
  const shown = displayPath(root, entryFile);
  const finisher = {
    name: "tilefold-finish-page",
    setup(b) {
      let started = 0;
      b.onStart(() => {
        started = Date.now();
      });
      b.onEnd((result) => {
        if (result.errors.length) {
          for (const line of formatMessages(result.errors)) log.error(line);
          return;
        }
        for (const line of formatMessages(result.warnings)) log.warn(line);
        const header = leadingComment(readFileSync(entryFile, "utf8"));
        const code = finishPage(result.outputFiles[0].text, { header, entry: shown });
        mkdirSync(dirname(join(root, PAGE_OUTPUT)), { recursive: true });
        writeFileSync(join(root, PAGE_OUTPUT), code);
        log.info(
          `built ${PAGE_OUTPUT} (${size(code)}) from ${shown} in ${Date.now() - started} ms`,
        );
      });
    },
  };
  const ctx = await esbuild.context({
    ...pageEsbuildOptions(root, entryFile, { minify }),
    plugins: [finisher],
  });
  await ctx.watch();
  log.info(`watching ${shown} and its imports; press Ctrl+C to stop`);
  return ctx;
}

/**
 * `validate` — checks an existing `main.js` (hand-written or built) against
 * Tilefold's rules without building anything.
 *
 * @param {{ folder?: string, log?: Logger }} options
 * @returns {number} The exit code.
 */
export function validate({ folder = ".", log = consoleLogger } = {}) {
  const root = resolve(folder);
  if (!isTile(root, log)) return 1;
  const offersLooks = readsLooks(root);
  const out = join(root, OUTPUT);
  let failed = false;
  if (existsSync(out)) {
    const problems = checkMain(readFileSync(out, "utf8"));
    for (const p of problems) log.error(p);
    if (!problems.length) log.info(`${OUTPUT} has the shape Tilefold expects`);
    failed = problems.length > 0;
  } else if (!offersLooks) {
    log.error(`${OUTPUT} is missing; Tilefold loads the tile's code only from ${OUTPUT}.`);
    return 1;
  }
  if (offersLooks) {
    const looks = checkLooks(root);
    for (const p of looks.problems) log.error(p);
    for (const n of looks.notes) log.warn(n);
    if (!looks.problems.length)
      log.info(
        `${looks.looks.length} room look(s) and ${looks.live.length} live room look(s) Tilefold can draw`,
      );
    failed ||= looks.problems.length > 0;
  }
  return failed ? 1 : 0;
}

/** Whether the tile in `root` declares room looks or asks to (so they are checked). */
function readsLooks(root) {
  try {
    const manifest = JSON.parse(readFileSync(join(root, "tile.json"), "utf8"));
    const d = declaredLooks(manifest);
    return d.looks.length > 0 || d.live.length > 0 || d.problems.length > 0;
  } catch {
    return false;
  }
}

/** Where `preview` writes when no --out is given, in the tile's folder. */
export const PREVIEW_OUTPUT = "room-preview.html";

/**
 * Writes a page that shows the tile's room looks (see previewLooks): safe
 * to open whoever made them. It is never written inside room/, where
 * Tilefold reads looks.
 *
 * @param {{ folder?: string, out?: string, log?: Logger }} [options]
 * @returns {number} The exit code.
 */
export function preview({ folder = ".", out, log = consoleLogger } = {}) {
  const root = resolve(folder);
  if (!isTile(root, log)) return 1;
  const result = checkLooks(root);
  if (!result.looks.length && !result.live.length) {
    for (const p of result.problems) log.error(p);
    log.error("this tile offers no room look Tilefold can draw");
    return 1;
  }
  const target = resolve(out ?? join(root, PREVIEW_OUTPUT));
  const room = join(root, "room");
  // Folders differ only by case on macOS and Windows: compare as they do.
  const same = (x) => (process.platform === "linux" ? x : x.toLowerCase());
  if (
    !target.toLowerCase().endsWith(".html") ||
    same(target) === same(room) ||
    same(target).startsWith(same(room + sep))
  ) {
    log.error("the preview must be an .html file outside room/");
    return 1;
  }
  let name = "Tile";
  try {
    const m = JSON.parse(readFileSync(join(root, "tile.json"), "utf8"));
    if (typeof m.id === "string") name = m.id;
  } catch {
    // isTile found tile.json; a broken one is reported by checkLooks.
  }
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, previewLooks(result, name));
  for (const n of result.notes) log.warn(n);
  log.info(`wrote ${target}`);
  return 0;
}
