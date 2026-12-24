/**
 * Copyright (c) 2026 Tilefold
 * Author: Tilefold
 * Released under the MIT License.
 *
 * Tile Tools — check and install
 *
 * `check` looks through a tile for safety problems and says what it found.
 * `install` copies a tile into Tilefold's tiles folder, but checks it first:
 * the tile is copied to a hidden folder, that copy is checked, and only that
 * same copy moves into place, so what was checked is what gets installed. A
 * tile with a dangerous finding is not installed unless the user insists.
 * An older copy of the tile is set aside in a hidden folder, never deleted.
 * Tilefold checks the tile again and asks the user before it runs.
 *
 * @module @tilefold/tile-tools/install
 */
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
} from "node:fs";
import { homedir } from "node:os";
import { basename, join, relative, resolve, sep } from "node:path";
import { consoleLogger, isTile, validate } from "./commands.mjs";
import { safetyLine } from "./safety.mjs";
import { checkTileFolder, leftOut } from "./safetyFiles.mjs";

/** A tile id: `publisher.name`, as Tilefold requires. */
const TILE_ID = /^[a-z][a-z0-9-]{0,63}\.[a-z][a-z0-9-]{0,63}$/;

/** Where Tilefold keeps the user's tiles. */
export function tilesFolder() {
  return join(homedir(), ".tilefold", "tiles");
}

/** The id in a folder's tile.json, or null. */
function idOf(folder) {
  try {
    const { id } = JSON.parse(readFileSync(join(folder, "tile.json"), "utf8"));
    return typeof id === "string" ? id : null;
  } catch {
    return null;
  }
}

/**
 * Says what the check found, one line per finding.
 *
 * @param {import("./safety.mjs").SafetyReport} report
 * @param {import("./commands.mjs").Logger} log
 */
function tell(report, log) {
  for (const f of report.findings) {
    if (f.severity === "danger") log.error(safetyLine(f));
    else log.warn(safetyLine(f));
  }
  if (report.level === "clear") {
    log.info("safety check: nothing suspicious found (this can't prove a tile is safe)");
  }
}

/**
 * `check` — looks for safety problems without running or changing anything.
 *
 * @param {{ folder?: string, strict?: boolean, json?: boolean, log?: import("./commands.mjs").Logger }} [options]
 *   `strict`: cautions fail too. `json`: one JSON report instead of lines.
 * @returns {number} The exit code: 1 when something dangerous was found.
 */
export function check({ folder = ".", strict, json, log = consoleLogger } = {}) {
  const root = resolve(folder);
  if (!isTile(root, log)) return 1;
  const report = checkTileFolder(root);
  if (json) log.info(JSON.stringify(report, null, 2));
  else tell(report, log);
  return report.level === "danger" || (strict && report.level === "caution") ? 1 : 0;
}

/** The folder in `tiles` holding tile `id`, or null. */
function installedAs(tiles, id) {
  const names = readdirSync(tiles).filter((n) => !n.startsWith("."));
  return names.find((n) => idOf(join(tiles, n)) === id) ?? null;
}

/**
 * `install` — checks a tile, then puts it in the tiles folder.
 *
 * @param {{ folder?: string, to?: string, acceptRisks?: boolean, log?: import("./commands.mjs").Logger, now?: () => number }} [options]
 *   `to`: another tiles folder. `acceptRisks`: install despite danger.
 * @returns {number} The exit code.
 */
export function install({
  folder = ".",
  to,
  acceptRisks,
  log = consoleLogger,
  now = Date.now,
} = {}) {
  const root = resolve(folder);
  if (!isTile(root, log)) return 1;
  const tiles = resolve(to ?? tilesFolder());
  let staging = null;
  try {
    const from = realpathSync(root);
    mkdirSync(tiles, { recursive: true });
    const target = realpathSync(tiles);
    if ((from + sep).startsWith(target + sep)) {
      log.error("this tile is already in the tiles folder; click Reload tiles in Tilefold.");
      return 1;
    }
    if ((target + sep).startsWith(from + sep)) {
      log.error("the tiles folder is inside this tile; choose another with --to.");
      return 1;
    }
    staging = mkdtempSync(join(target, ".installing-"));
    const copy = join(staging, "tile");
    /** Paths in the copy that are links: checked and reported, never installed. */
    const links = [];
    cpSync(from, copy, {
      recursive: true,
      verbatimSymlinks: true,
      filter: (source) => {
        const path = relative(from, source).split(sep).join("/");
        if (path && leftOut(path)) return false;
        if (path && lstatSync(source).isSymbolicLink()) links.push(path);
        return true;
      },
    });
    // From here on only the copy counts: a change to the source can't slip in.
    const id = idOf(copy);
    if (!id || !TILE_ID.test(id) || id.startsWith("tilefold.")) {
      log.error("tile.json needs an id like publisher.name (lowercase; not tilefold.…).");
      return 1;
    }
    const report = checkTileFolder(copy);
    tell(report, log);
    if (report.level === "danger" && !acceptRisks) {
      log.error(`${id} was not installed. If you trust it anyway, add --accept-risks.`);
      return 1;
    }
    for (const l of links) rmSync(join(copy, l), { force: true });
    if (!existsSync(join(copy, "tile.json")) || validate({ folder: copy, log }) !== 0) {
      log.error(`${id} was not installed.`);
      return 1;
    }
    const name = installedAs(target, id) ?? id;
    const place = join(target, name);
    const old = lstatSync(place, { throwIfNoEntry: false });
    if (old?.isSymbolicLink()) {
      log.error(`${name} in the tiles folder is a link; remove the link first.`);
      return 1;
    }
    if (old && idOf(place) !== id) {
      log.error(`the tiles folder already has another ${name}; move it away first.`);
      return 1;
    }
    let kept = null;
    if (old) {
      kept = join(target, `.replaced-${basename(name)}-${now()}`);
      renameSync(place, kept);
    }
    try {
      renameSync(copy, place);
    } catch (e) {
      if (kept) renameSync(kept, place);
      throw e;
    }
    if (kept) log.info(`kept the older copy in ${kept}`);
    log.info(`installed ${id} in ${place}`);
    log.info("In Tilefold: Settings → Tiles → Reload tiles, then review and allow it.");
    return 0;
  } catch (e) {
    log.error(`could not install: ${e?.message ?? e}`);
    return 1;
  } finally {
    if (staging) rmSync(staging, { recursive: true, force: true });
  }
}
