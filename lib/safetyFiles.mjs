/**
 * Copyright (c) 2026 Tilefold
 * Author: Tilefold
 * Released under the MIT License.
 *
 * Tile Tools — reading a tile for the safety check
 *
 * Collects what the safety rules look at from a tile's folder: the text of
 * every file Tilefold loads (`tile.json`, `main.js`, `locales/`, `room/` and
 * `page/`), and the links and programs anywhere in it. Links are never
 * followed, nothing is run, and sizes and counts are capped; whatever goes
 * over a cap is reported as not checked instead of being passed over.
 *
 * @module @tilefold/tile-tools/safetyFiles
 */
import { closeSync, lstatSync, openSync, readFileSync, readSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { checkSafety } from "./safety.mjs";

/** What is read at most. */
export const SAFETY_LIMITS = {
  /** Files and folders looked at in one tile. */
  entries: 5000,
  /** Folders inside folders. */
  depth: 12,
  /** Largest file read, in bytes. */
  fileBytes: 4 * 1024 * 1024,
  /** Most bytes read in all. */
  totalBytes: 16 * 1024 * 1024,
};

/** Files Tilefold loads from a tile, as text. */
const LOADED =
  /^(?:tile\.json|main\.js|locales\/[^/]+\/tile\.ftl|room\/.+\.(?:js|json|svg)|page\/.+\.(?:html?|m?js|css|json|txt|svg))$/i;
/** Loaded, but not text these rules can read. */
const OPAQUE = /^page\/.+\.wasm$/i;
/** Names of programs and installers, on any system. */
const PROGRAM =
  /\.(?:exe|dll|com|scr|bat|cmd|ps1|vbs|msi|dmg|pkg|app|command|dylib|so|jar|scpt|deb|rpm|appimage)$/i;
/** The first four bytes of macOS and Linux programs. */
const PROGRAM_BYTES = new Set([
  "7f454c46",
  "feedface",
  "feedfacf",
  "cefaedfe",
  "cffaedfe",
  "cafebabe",
]);

/** Whether a file starts like a program. */
function startsLikeProgram(file) {
  const head = Buffer.alloc(4);
  const fd = openSync(file, "r");
  try {
    return readSync(fd, head, 0, 4, 0) === 4 && PROGRAM_BYTES.has(head.toString("hex"));
  } finally {
    closeSync(fd);
  }
}

/**
 * Whether a tile's folder entry is left out: hidden names, which Tilefold
 * never loads, and installed packages, except in `page/`, which is served.
 *
 * @param {string} path From the tile's folder, with `/`.
 */
export function leftOut(path) {
  const parts = path.split("/");
  if (parts.some((p) => p.startsWith("."))) return true;
  return parts[0].toLowerCase() !== "page" && parts.includes("node_modules");
}

/**
 * Reads a tile's folder for `checkSafety`.
 *
 * @param {string} root The tile's folder.
 * @returns {Required<import("./safety.mjs").SafetyInput>}
 */
export function readForSafety(root) {
  /** @type {Required<import("./safety.mjs").SafetyInput>} */
  const out = { files: {}, links: [], programs: [], unchecked: [] };
  const utf8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  let seen = 0;
  let total = 0;
  const walk = (dir, depth) => {
    let names;
    try {
      names = readdirSync(join(root, dir)).sort();
    } catch {
      out.unchecked.push(dir || ".");
      return;
    }
    for (const name of names) {
      const path = dir ? `${dir}/${name}` : name;
      if (leftOut(path)) continue;
      seen += 1;
      if (seen > SAFETY_LIMITS.entries) {
        if (seen === SAFETY_LIMITS.entries + 1) out.unchecked.push(path);
        return;
      }
      const full = join(root, path);
      try {
        const stat = lstatSync(full);
        if (stat.isSymbolicLink()) {
          out.links.push(path);
          continue;
        }
        if (PROGRAM.test(name)) out.programs.push(path);
        if (stat.isDirectory()) {
          if (depth < SAFETY_LIMITS.depth) walk(path, depth + 1);
          else out.unchecked.push(path);
          continue;
        }
        if (!stat.isFile() || OPAQUE.test(path)) {
          out.unchecked.push(path);
          continue;
        }
        if (LOADED.test(path)) {
          total += stat.size;
          if (stat.size > SAFETY_LIMITS.fileBytes || total > SAFETY_LIMITS.totalBytes) {
            out.unchecked.push(path);
          } else {
            out.files[path] = utf8.decode(readFileSync(full));
          }
        } else if (!PROGRAM.test(name) && startsLikeProgram(full)) {
          out.programs.push(path);
        }
      } catch {
        out.unchecked.push(path);
      }
    }
  };
  walk("", 0);
  return out;
}

/**
 * Checks the tile in `root`.
 *
 * @param {string} root
 * @returns {import("./safety.mjs").SafetyReport}
 */
export function checkTileFolder(root) {
  return checkSafety(readForSafety(root));
}
