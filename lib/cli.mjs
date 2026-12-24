/**
 * Copyright (c) 2026 Tilefold
 * Author: Tilefold
 * Released under the MIT License.
 *
 * Tile Tools — command line
 *
 * Reads the `tilefold-tile` arguments, prints help and the version, and
 * hands off to the commands. Kept apart from the executable so tests can run
 * the whole CLI in-process.
 *
 * Modified 2026-12-17 (Agent Room looks): the `preview` command and --out.
 * Modified 2026-12-24 (safety check): the `check` and `install` commands.
 *
 * Last updated by: Tilefold
 *
 * @module @tilefold/tile-tools/cli
 */
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { build, consoleLogger, preview, validate, watch } from "./commands.mjs";
import { check, install } from "./install.mjs";

/** The help text `tilefold-tile help` prints. */
export const HELP = `tilefold-tile — build Tilefold tiles

Usage:
  tilefold-tile build [folder] [--entry <file>] [--minify] [--watch] [--check]
  tilefold-tile validate [folder]
  tilefold-tile preview [folder] [--out <file.html>]
  tilefold-tile check [folder] [--strict] [--json]
  tilefold-tile install [folder] [--to <folder>] [--accept-risks]
  tilefold-tile help | --help
  tilefold-tile --version

Commands:
  build      Bundle the tile's sources into the main.js Tilefold loads.
             The entry is the first of src/main.ts, src/main.js, src/index.ts,
             src/index.js (or --entry). Imports of your own files and of npm
             packages are bundled in.
  validate   Check an existing main.js against Tilefold's rules, and the
             Agent Room looks the tile offers: what Tilefold will read,
             accept and leave out. A tile with looks needs no main.js.
  preview    Write a page that shows the tile's room looks and colors
             (room-preview.html in the tile folder, or --out). It holds
             no script and loads nothing, so it is safe for looks by others.
  check      Look for safety problems, without running the tile: hidden or
             scrambled code, private files, harmful commands, words meant
             to trick an agent, risky permissions. It fails on a dangerous
             finding. It can't prove that a tile is safe.
  install    Check the tile first, then copy it into Tilefold's tiles
             folder. A tile with a dangerous finding is not installed. An
             older copy is kept in a hidden folder. Tilefold checks it again
             and asks you before it runs.

Options:
  --entry <file>  Entry file, relative to the tile folder.
  --minify        Smaller output. Readable output is easier for people
                  reviewing a tile, so it is the default.
  --watch         Rebuild on every save until Ctrl+C. Then use Reload tiles
                  in Tilefold (Settings → Tiles) to load the new build.
  --check         Write nothing; fail if main.js is not a fresh build of its
                  sources. Use it in CI.
  --out <file>    Where preview writes its page.
  --strict        check fails on cautions too. Use it in CI.
  --json          check prints one JSON report.
  --to <folder>   Another tiles folder for install.
  --accept-risks  Install even though the check found something dangerous.

The folder defaults to the current one and must contain tile.json.`;

/**
 * The package version, read from its own package.json.
 *
 * @returns {string}
 */
export function version() {
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  return pkg.version;
}

/**
 * Runs the CLI with the given arguments.
 *
 * @param {string[]} argv The arguments after the program name.
 * @param {{ log?: import("./commands.mjs").Logger, onWatch?: (stop: () => Promise<void>) => void }} [io]
 *   Where to report, and who receives the stop function of a watch (the
 *   executable wires it to Ctrl+C).
 * @returns {Promise<number>} The exit code; a running watch returns 0 at once.
 */
export async function run(argv, { log = consoleLogger, onWatch } = {}) {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        entry: { type: "string" },
        out: { type: "string" },
        minify: { type: "boolean" },
        watch: { type: "boolean" },
        check: { type: "boolean" },
        strict: { type: "boolean" },
        json: { type: "boolean" },
        to: { type: "string" },
        "accept-risks": { type: "boolean" },
        help: { type: "boolean", short: "h" },
        version: { type: "boolean", short: "v" },
      },
    });
  } catch (e) {
    log.error(e.message);
    return 2;
  }
  const { values, positionals } = parsed;
  const [command, folder, ...extra] = positionals;
  if (values.version) {
    log.info(version());
    return 0;
  }
  if (values.help || !command || command === "help") {
    log.info(HELP);
    return command && command !== "help" ? 2 : 0;
  }
  if (extra.length) {
    log.error(`unexpected argument: ${extra[0]}`);
    return 2;
  }
  if (command === "validate") return validate({ folder, log });
  if (command === "preview") return preview({ folder, out: values.out, log });
  if (command === "check") {
    return check({ folder, strict: values.strict, json: values.json, log });
  }
  if (command === "install") {
    return install({ folder, to: values.to, acceptRisks: values["accept-risks"], log });
  }
  if (command !== "build") {
    log.error(`unknown command: ${command} (try \`tilefold-tile help\`)`);
    return 2;
  }
  if (values.watch && values.check) {
    log.error("--watch and --check can't be used together");
    return 2;
  }
  const options = { folder, entry: values.entry, minify: values.minify, log };
  if (!values.watch) return build({ ...options, check: values.check });
  const started = await watch(options);
  if (started.code === 0) onWatch?.(started.stop);
  return started.code;
}
