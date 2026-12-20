/**
 * Copyright (c) 2026 Tilefold
 * Author: Tilefold
 * Released under the MIT License.
 *
 * Tile Tools — Agent Room looks
 *
 * A tile can offer looks for Tilefold's Agent Room: pictures and colors in
 * its `room/` folder, declared in tile.json under
 * `contributes.roomTemplates`, with the `room.template` permission.
 * Tilefold reads them without running any of the tile's code, rebuilds
 * every picture from plain shapes and colors, and draws them itself.
 *
 * `checkLooks` tells a tile's author, before Tilefold does, what Tilefold
 * will accept: the tile.json entries, the files it will read from `room/`
 * (and the ones it won't), each template's fields, and, for each picture,
 * the elements, attributes and values Tilefold will leave out. The lists
 * here mirror Tilefold's loader; change both together.
 *
 * `previewLooks` writes a page that shows each look's pictures and colors.
 * The page holds no script, loads nothing from the network (its content
 * policy forbids it), shows every picture only as an image (where an SVG
 * can't run scripts or load anything), and escapes every text from the
 * tile, so previewing a look someone else made is safe.
 *
 * Every file is read from inside the tile's `room/` folder only: links are
 * never followed, names are plain, and sizes and counts are capped exactly
 * as Tilefold caps them.
 *
 * Modified 2026-12-20 (the whole building's lobby): the lobby's parts
 *   (reception, lobby-sofa, lobby-table) and the hub's color slots.
 * Last updated by: Tilefold
 *
 * @module @tilefold/tile-tools/looks
 */
import { existsSync, lstatSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { checkProps, checkRig, LOOK_ELEMENTS, POSE_KEYS_2 } from "./lookRig.mjs";
import { checkMain } from "./rules.mjs";
import { join, sep } from "node:path";

/** The permission a tile needs to offer looks. */
export const ROOM_TEMPLATE_PERMISSION = "room.template";
/** The newest template format Tilefold reads. */
export const LOOK_FORMAT = 2;
/** The template formats Tilefold reads (2 adds the walking rig, props and the sofa pose). */
export const LOOK_FORMATS = Object.freeze([1, 2]);

/** What Tilefold reads from `room/`, and how much. */
export const LOOK_LIMITS = Object.freeze({
  templates: 16,
  files: 64,
  fileBytes: 256 * 1024,
  totalBytes: 4 * 1024 * 1024,
  /** Folders below `room/` that are read (room/a/b/file). */
  depth: 3,
  templateChars: 64 * 1024,
  svgElements: 5000,
  filterSteps: 8,
  uses: 64,
  nesting: 32,
});

/** The permission a tile needs to offer live looks (with nothing else but room.template). */
export const LIVE_LOOK_PERMISSION = "room.liveLook";
/** What Tilefold allows for live looks. */
export const LIVE_LOOK_LIMITS = Object.freeze({
  looks: 8,
  /** Largest live look script, in bytes. */
  codeBytes: 2 * 1024 * 1024,
  /** Most bytes of scripts read from room/ in all. */
  codeTotal: 4 * 1024 * 1024,
});
const LIVE_PATH =
  /^room\/(?:[A-Za-z0-9_-][A-Za-z0-9._-]{0,63}\/){0,2}[A-Za-z0-9_-][A-Za-z0-9._-]{0,63}\.js$/;

/** The pieces a look may draw. */
export const PART_KEYS = Object.freeze([
  "desk",
  "chair",
  "plant",
  "lamp",
  "sofa",
  "table",
  "counter",
  "reception",
  "lobby-sofa",
  "lobby-table",
]);
/** The figure's poses a look may draw. */
export const POSE_KEYS = Object.freeze(["typing", "hand", "seated", "resting"]);
/** The agent's own colors a figure may use (`slot:agent` and so on). */
export const AGENT_SLOTS = Object.freeze(["agent", "skin", "hair", "accent"]);
/** The room's color slots a palette may set and a picture may use. */
export const ROOM_SLOTS = Object.freeze([
  "floor-a",
  "floor-b",
  "wall",
  "wall-a",
  "wall-b",
  "cap",
  "base",
  "sky-a",
  "sky-b",
  "sky-c",
  "far",
  "near",
  "lit",
  "moon",
  "rug",
  "rug-in",
  "wood-t",
  "wood-l",
  "wood-r",
  "metal-t",
  "metal-l",
  "metal-r",
  "mon-t",
  "mon-l",
  "mon-r",
  "key-t",
  "chair",
  "chair-edge",
  "sofa-t",
  "sofa-l",
  "sofa-r",
  "cushion",
  "counter-t",
  "counter-l",
  "counter-r",
  "pot-l",
  "pot-r",
  "leaf",
  "leaf-2",
  "mug",
  "lamp",
  "display",
  "display-edge",
  "pants",
  "shoe",
  "eye",
  "mouth",
  "hub-sky",
  "hub-ink",
  "hub-plate",
  "hub-lobby",
  "hub-lobby-side",
  "hub-step",
  "hub-step-side",
  "hub-glass",
  "hub-rail",
]);
/** The SVG elements Tilefold keeps (as written in SVG). */
export const SVG_ELEMENTS = Object.freeze([
  "g",
  "path",
  "rect",
  "circle",
  "ellipse",
  "line",
  "polyline",
  "polygon",
  "defs",
  "linearGradient",
  "radialGradient",
  "stop",
  "clipPath",
  "mask",
  "use",
  "filter",
  "feGaussianBlur",
  "feOffset",
  "feFlood",
  "feComposite",
  "feMerge",
  "feMergeNode",
  "feColorMatrix",
]);
/** The SVG attributes Tilefold keeps (as written in SVG, lowercase). */
export const SVG_ATTRIBUTES = Object.freeze([
  "id",
  "d",
  "points",
  "x",
  "y",
  "x1",
  "y1",
  "x2",
  "y2",
  "cx",
  "cy",
  "r",
  "rx",
  "ry",
  "fx",
  "fy",
  "width",
  "height",
  "offset",
  "transform",
  "gradienttransform",
  "fill",
  "stroke",
  "stop-color",
  "flood-color",
  "opacity",
  "fill-opacity",
  "stroke-opacity",
  "stop-opacity",
  "flood-opacity",
  "stroke-width",
  "stroke-dasharray",
  "stroke-linecap",
  "stroke-linejoin",
  "fill-rule",
  "clip-rule",
  "clip-path",
  "mask",
  "filter",
  "href",
  "xlink:href",
  "gradientunits",
  "clippathunits",
  "maskunits",
  "maskcontentunits",
  "filterunits",
  "spreadmethod",
  "stddeviation",
  "dx",
  "dy",
  "in",
  "in2",
  "result",
  "operator",
  "k1",
  "k2",
  "k3",
  "k4",
  "type",
  "values",
]);

const ID_PART = /^[a-z][a-z0-9-]{0,63}$/;
const TEMPLATE_PATH =
  /^room\/(?:[A-Za-z0-9_-][A-Za-z0-9._-]{0,63}\/){0,2}[A-Za-z0-9_-][A-Za-z0-9._-]{0,63}\.json$/;
const SEGMENT = /^[A-Za-z0-9_-][A-Za-z0-9._-]{0,63}$/;
const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const SVG_HEX = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const RGB = /^rgba?\(\s*[\d.]+%?\s*,\s*[\d.]+%?\s*,\s*[\d.]+%?\s*(?:,\s*[\d.]+%?\s*)?\)$/i;
const URL_REF = /^url\(\s*#[A-Za-z][A-Za-z0-9_-]{0,63}\s*\)$/;
/** Hidden and control characters, never wanted in a name shown to people. */
// eslint-disable-next-line no-control-regex
const UNSAFE = /[\u0000-\u001f\u007f-\u009f\u061c\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g;

const ELEMENTS = new Set(SVG_ELEMENTS.map((e) => e.toLowerCase()));
const ATTRIBUTES = new Set(SVG_ATTRIBUTES);
const SLOTS = new Set([...AGENT_SLOTS, ...ROOM_SLOTS]);
const FILTER_STEPS = new Set(
  ["feGaussianBlur", "feOffset", "feFlood", "feComposite", "feMerge", "feColorMatrix"].map((e) =>
    e.toLowerCase(),
  ),
);
const PAINT = new Set(["fill", "stroke", "stop-color", "flood-color"]);
const REFS = new Set(["clip-path", "mask", "filter"]);

/** `text` cleaned for a message: hidden characters out, white space folded, cut to `max`. */
export function cleanName(text, max = 64) {
  return [...String(text).replace(UNSAFE, " ").replace(/\s+/g, " ").trim()].slice(0, max).join("");
}

const isObject = (v) => !!v && typeof v === "object" && !Array.isArray(v);

/**
 * The files Tilefold will read from `root/room/` (`room/…` → text), and
 * what it won't read and why. Links are never followed, hidden files and
 * plain-unsafe names are skipped, only `.json` and `.svg` count, and the
 * limits are Tilefold's.
 * @param {string} root The tile's folder.
 * @returns {{ files: Map<string, string>, refused: string[] }}
 */
export function readRoomFiles(root) {
  const files = new Map();
  const refused = [];
  const top = join(root, "room");
  let real;
  try {
    if (!lstatSync(top).isDirectory()) return { files, refused };
    real = realpathSync(root);
  } catch {
    return { files, refused };
  }
  let total = 0;
  let codeTotal = 0;
  const walk = (dir, prefix, depth) => {
    let names;
    try {
      names = readdirSync(dir).sort();
    } catch {
      return true;
    }
    for (const name of names) {
      if (!SEGMENT.test(name) || name.startsWith(".")) continue;
      const rel = prefix ? `${prefix}/${name}` : name;
      const path = join(dir, name);
      let st;
      try {
        st = lstatSync(path);
      } catch {
        continue;
      }
      if (st.isSymbolicLink()) {
        refused.push(`room/${rel} is a link; Tilefold won't follow it`);
        continue;
      }
      if (st.isDirectory()) {
        if (depth + 1 < LOOK_LIMITS.depth) {
          if (!walk(path, rel, depth + 1)) return false;
        } else refused.push(`room/${rel}/ is deeper than Tilefold reads`);
        continue;
      }
      const code = name.endsWith(".js");
      if (!st.isFile() || !(code || name.endsWith(".json") || name.endsWith(".svg"))) continue;
      if (files.size >= LOOK_LIMITS.files) {
        refused.push(`room/ has more than ${LOOK_LIMITS.files} files; the rest are not read`);
        return false;
      }
      const cap = code ? LIVE_LOOK_LIMITS.codeBytes : LOOK_LIMITS.fileBytes;
      if (st.size > cap) {
        refused.push(`room/${rel} is larger than ${cap} bytes`);
        continue;
      }
      // The file really is inside the tile's folder (no link on the way).
      let inside = false;
      try {
        inside = realpathSync(path).startsWith(real + sep);
      } catch {
        inside = false;
      }
      if (!inside) {
        refused.push(`room/${rel} is outside the tile's folder`);
        continue;
      }
      if (code) {
        codeTotal += st.size;
        if (codeTotal > LIVE_LOOK_LIMITS.codeTotal) {
          refused.push(
            `room/ holds more than ${LIVE_LOOK_LIMITS.codeTotal} bytes of scripts; the rest are not read`,
          );
          return false;
        }
        files.set(`room/${rel}`, readFileSync(path, "utf8"));
        continue;
      }
      total += st.size;
      if (total > LOOK_LIMITS.totalBytes) {
        refused.push(
          `room/ holds more than ${LOOK_LIMITS.totalBytes} bytes; the rest are not read`,
        );
        return false;
      }
      files.set(`room/${rel}`, readFileSync(path, "utf8"));
    }
    return true;
  };
  walk(top, "", 0);
  return { files, refused };
}

/**
 * The looks tile.json declares, checked as Tilefold checks them.
 * @param {unknown} manifest The parsed tile.json.
 * @returns {{ looks: { id: string, title: string, path: string }[], problems: string[] }}
 */
export function declaredLooks(manifest) {
  const problems = [];
  const looks = [];
  if (!isObject(manifest)) return { looks, problems: ["tile.json must be an object"] };
  const perms = Array.isArray(manifest.permissions) ? manifest.permissions : [];
  const asks = perms.some(
    (p) => p === ROOM_TEMPLATE_PERMISSION || (isObject(p) && ROOM_TEMPLATE_PERMISSION in p),
  );
  const c = manifest.contributes;
  if (c !== undefined) {
    if (!isObject(c)) problems.push("contributes must be an object");
    else {
      for (const k of Object.keys(c))
        if (k !== "roomTemplates" && k !== "roomLiveLooks")
          problems.push(`unknown contribution "${cleanName(k, 40)}"`);
      const list = c.roomTemplates;
      if (list !== undefined && !Array.isArray(list)) problems.push("roomTemplates must be a list");
      else if (Array.isArray(list)) {
        if (list.length > LOOK_LIMITS.templates)
          problems.push(`a tile may offer at most ${LOOK_LIMITS.templates} room looks`);
        for (const t of list.slice(0, LOOK_LIMITS.templates)) {
          if (!isObject(t)) {
            problems.push("each room look must be an object");
            continue;
          }
          if (typeof t.id !== "string" || !ID_PART.test(t.id)) {
            problems.push("a room look's id must be lowercase letters, digits or hyphens");
            continue;
          }
          if (looks.some((l) => l.id === t.id)) problems.push(`two room looks use the id ${t.id}`);
          const title = typeof t.title === "string" ? cleanName(t.title) : "";
          if (!title) problems.push(`room look "${t.id}" needs a title`);
          if (typeof t.path !== "string" || !TEMPLATE_PATH.test(t.path) || t.path.includes(".."))
            problems.push(`room look "${t.id}": its path must be a .json file inside room/`);
          else looks.push({ id: t.id, title, path: t.path });
        }
      }
    }
  }
  const declared = Array.isArray(c?.roomTemplates) && c.roomTemplates.length > 0;
  if (declared && !asks)
    problems.push(`room looks need the "${ROOM_TEMPLATE_PERMISSION}" permission`);
  if (asks && !declared)
    problems.push(`"${ROOM_TEMPLATE_PERMISSION}" needs at least one room look`);
  const live = declaredLiveLooks(manifest, looks, problems);
  return { looks, live, problems };
}

/**
 * The live looks tile.json declares, checked as Tilefold checks them; adds
 * what is wrong to `problems`.
 */
function declaredLiveLooks(manifest, looks, problems) {
  const live = [];
  const perms = Array.isArray(manifest.permissions) ? manifest.permissions : [];
  const names = perms.map((p) =>
    typeof p === "string" ? p : isObject(p) ? Object.keys(p)[0] : "",
  );
  const asks = names.includes(LIVE_LOOK_PERMISSION);
  const list = isObject(manifest.contributes) ? manifest.contributes.roomLiveLooks : undefined;
  if (list !== undefined && !Array.isArray(list)) problems.push("roomLiveLooks must be a list");
  else if (Array.isArray(list)) {
    if (list.length > LIVE_LOOK_LIMITS.looks)
      problems.push(`a tile may offer at most ${LIVE_LOOK_LIMITS.looks} live room looks`);
    for (const t of list.slice(0, LIVE_LOOK_LIMITS.looks)) {
      if (!isObject(t)) {
        problems.push("each live room look must be an object");
        continue;
      }
      if (typeof t.id !== "string" || !ID_PART.test(t.id)) {
        problems.push("a live room look's id must be lowercase letters, digits or hyphens");
        continue;
      }
      if (live.some((l) => l.id === t.id) || looks.some((l) => l.id === t.id))
        problems.push(`two room looks use the id ${t.id}`);
      const title = typeof t.title === "string" ? cleanName(t.title) : "";
      if (!title) problems.push(`live room look "${t.id}" needs a title`);
      let fallback = null;
      if (t.fallback !== undefined) {
        if (typeof t.fallback !== "string" || !looks.some((l) => l.id === t.fallback))
          problems.push(
            `live room look "${t.id}": its fallback must be one of the tile's roomTemplates`,
          );
        else fallback = t.fallback;
      }
      if (typeof t.main !== "string" || !LIVE_PATH.test(t.main) || t.main.includes(".."))
        problems.push(`live room look "${t.id}": its main must be a .js file inside room/`);
      else live.push({ id: t.id, title, main: t.main, fallback });
    }
  }
  const declared = Array.isArray(list) && list.length > 0;
  if (declared && !asks)
    problems.push(`live room looks need the "${LIVE_LOOK_PERMISSION}" permission`);
  if (asks && !declared)
    problems.push(`"${LIVE_LOOK_PERMISSION}" needs at least one live room look`);
  const auth = isObject(manifest.auth) && Object.keys(manifest.auth).length > 0;
  if (
    asks &&
    (auth || names.some((n) => n !== LIVE_LOOK_PERMISSION && n !== ROOM_TEMPLATE_PERMISSION))
  )
    problems.push(
      `a tile asking for "${LIVE_LOOK_PERMISSION}" may ask for no other permission but "${ROOM_TEMPLATE_PERMISSION}", and no key or sign-in`,
    );
  return live;
}

/**
 * Where each live look's source is: `room-src/` mirrors `room/`, so the
 * script `room/live/look.js` is built from `room-src/live/look.ts` (or
 * `.js`, `.mjs`). Looks without a source are left out (their script is
 * kept as it is).
 * @param {string} root The tile's folder.
 * @returns {{ main: string, entry: string }[]} `entry` relative to the tile's folder.
 */
export function liveLookEntries(root) {
  let manifest;
  try {
    manifest = JSON.parse(readFileSync(join(root, "tile.json"), "utf8"));
  } catch {
    return [];
  }
  const out = [];
  for (const l of declaredLooks(manifest).live) {
    const base = l.main.slice("room/".length, -".js".length);
    for (const ext of [".ts", ".js", ".mjs"]) {
      const entry = `room-src/${base}${ext}`;
      if (existsSync(join(root, entry))) {
        out.push({ main: l.main, entry });
        break;
      }
    }
  }
  return out;
}

/** A file a template names, relative to its folder, kept inside room/; or null. */
export function resolveLookFile(dir, name) {
  if (typeof name !== "string" || !name.endsWith(".svg") || name.length > 200) return null;
  const parts = [...dir.split("/"), ...name.split("/")];
  if (parts[0] !== "room" || parts.length > 5) return null;
  if (parts.slice(1).some((p) => !SEGMENT.test(p) || p === "." || p === "..")) return null;
  return parts.join("/");
}

/**
 * What Tilefold will do with one SVG file: whether it is refused outright
 * (`error`), and what it will leave out of it (`dropped`). A quick scan, not
 * Tilefold's own parser: Tilefold rebuilds the picture whatever this says.
 * @param {string} text
 * `elements` is about how many elements Tilefold keeps; `size` is the
 * larger side of its viewBox.
 * @returns {{ error: string | null, dropped: string[], elements: number, size: number }}
 */
export function scanSvg(text) {
  const dropped = new Set();
  if (typeof text !== "string") return { error: "not text", dropped: [], elements: 0 };
  if (text.length > LOOK_LIMITS.fileBytes)
    return { error: "larger than 256 KB", dropped: [], elements: 0 };
  if (/<!DOCTYPE|<!ENTITY/i.test(text))
    return { error: "has a doctype or entities", dropped: [], elements: 0 };
  const body = text.replace(/<!--[\s\S]*?-->/g, "").replace(/<\?[\s\S]*?\?>/g, "");
  const root = /<svg\b([^>]*)>/i.exec(body);
  if (!root) return { error: "not SVG", dropped: [], elements: 0 };
  const vb = /\bviewBox\s*=\s*["']([^"']*)["']/.exec(root[1]);
  const nums = vb
    ? vb[1]
        .trim()
        .split(/[\s,]+/)
        .map(Number)
    : [];
  if (nums.length !== 4 || nums.some((n) => !Number.isFinite(n)) || nums[2] <= 0 || nums[3] <= 0)
    return { error: "needs a viewBox", dropped: [], elements: 0 };
  let elements = 0;
  let steps = 0;
  let uses = 0;
  let depth = 0;
  for (const m of body.matchAll(/<(\/?)\s*([A-Za-z][\w:.-]*)([^>]*?)(\/?)>/g)) {
    const [, close, rawName, attrs, selfClose] = m;
    const name = rawName.toLowerCase();
    if (close) {
      depth = Math.max(0, depth - 1);
      continue;
    }
    if (name === "svg") {
      if (!selfClose) depth += 1;
      continue;
    }
    if (!selfClose) depth += 1;
    if (!ELEMENTS.has(name)) {
      dropped.add(`<${rawName}>`);
      continue;
    }
    if (depth > LOOK_LIMITS.nesting + 1) dropped.add("elements nested too deep");
    if (++elements > LOOK_LIMITS.svgElements) dropped.add("elements past the limit");
    if (FILTER_STEPS.has(name) && ++steps > LOOK_LIMITS.filterSteps)
      dropped.add("filter steps past the limit");
    if (name === "use" && ++uses > LOOK_LIMITS.uses) dropped.add("<use> past the limit");
    for (const a of attrs.matchAll(/([A-Za-z_:][\w:.-]*)\s*=\s*("([^"]*)"|'([^']*)')/g)) {
      const key = a[1].toLowerCase();
      const value = (a[3] ?? a[4] ?? "").trim();
      if (key === "xmlns" || key.startsWith("xmlns:")) continue;
      if (!ATTRIBUTES.has(key)) {
        dropped.add(key.startsWith("on") ? "event handlers" : `${key}=`);
        continue;
      }
      if (PAINT.has(key)) {
        const ok =
          ["none", "currentColor", "transparent"].includes(value) ||
          SVG_HEX.test(value) ||
          RGB.test(value) ||
          URL_REF.test(value) ||
          (value.startsWith("slot:") && SLOTS.has(value.slice(5)));
        if (!ok) dropped.add(`${key}="${cleanName(value, 24)}"`);
      } else if (REFS.has(key)) {
        if (value !== "none" && !URL_REF.test(value))
          dropped.add(`${key}="${cleanName(value, 24)}"`);
      } else if (key === "href" || key === "xlink:href") {
        if (!/^#[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(value)) dropped.add(`${key} to another file`);
      }
    }
  }
  return {
    error: null,
    dropped: [...dropped].sort(),
    elements: Math.min(elements, LOOK_LIMITS.svgElements),
    size: Math.max(nums[2], nums[3]),
  };
}

/**
 * One look's template checked, with its pictures scanned.
 * @param {{ id: string, title: string, path: string }} decl
 * @param {Map<string, string>} files The files read from room/.
 */
function checkTemplate(decl, files) {
  const problems = [];
  const notes = [];
  const pictures = [];
  const text = files.get(decl.path);
  if (typeof text !== "string") return { problems: [`${decl.path} is missing`], notes, pictures };
  if (text.length > LOOK_LIMITS.templateChars)
    return { problems: [`${decl.path} is too large`], notes, pictures };
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    return { problems: [`${decl.path} is not valid JSON`], notes, pictures };
  }
  if (!isObject(raw)) return { problems: [`${decl.path} must be an object`], notes, pictures };
  if (!LOOK_FORMATS.includes(raw.format))
    return {
      problems: [`${decl.path}: format must be ${LOOK_FORMATS.join(" or ")}`],
      notes,
      pictures,
    };
  const v2 = raw.format === 2;
  // Elements kept so far, across every picture of the look.
  let total = 0;
  const dir = decl.path.split("/").slice(0, -1).join("/");
  const palettes = { night: {}, day: {} };
  for (const time of ["night", "day"]) {
    const p = isObject(raw.palettes) ? raw.palettes[time] : undefined;
    if (p === undefined) continue;
    if (!isObject(p)) {
      notes.push(`palettes.${time} must be an object; Glass Studio's colors are used`);
      continue;
    }
    for (const [slot, color] of Object.entries(p)) {
      if (!ROOM_SLOTS.includes(slot))
        notes.push(`palettes.${time}: "${cleanName(slot, 24)}" is not a room color`);
      else if (typeof color !== "string" || !HEX.test(color))
        notes.push(`palettes.${time}.${slot}: colors are #rgb, #rrggbb or #rrggbbaa`);
      else palettes[time][slot] = color.toLowerCase();
    }
  }
  /** Checks one picture; its scan when Tilefold will draw it, else null. `cap`: most elements it may hold. */
  const picture = (file, anchor, scale, name, cap = Infinity) => {
    const where = resolveLookFile(dir, file);
    if (!where) {
      notes.push(`${name}: the file must be an .svg inside room/ (left out)`);
      return null;
    }
    const svg = files.get(where);
    if (typeof svg !== "string") {
      notes.push(`${name}: ${where} is missing or wasn't read (left out)`);
      return null;
    }
    const scan = scanSvg(svg);
    if (scan.error) {
      notes.push(`${where}: ${scan.error} (left out)`);
      return null;
    }
    if (scan.elements > cap) {
      notes.push(`${where}: more than ${cap} elements, drawn for every walking figure (left out)`);
      return null;
    }
    if (total + scan.elements > LOOK_ELEMENTS) {
      notes.push(
        `${where}: the look's pictures hold more than ${LOOK_ELEMENTS} elements (left out)`,
      );
      return null;
    }
    total += scan.elements;
    if (scan.dropped.length)
      notes.push(`${where}: Tilefold will leave out ${scan.dropped.join(", ")}`);
    const okAnchor =
      Array.isArray(anchor) &&
      anchor.length === 2 &&
      anchor.every((n) => typeof n === "number" && Number.isFinite(n) && Math.abs(n) <= 10_000);
    if (anchor !== undefined && !okAnchor)
      notes.push(`${name}: anchor must be [x, y]; [0, 0] is used`);
    if (scale !== undefined && (typeof scale !== "number" || scale < 0.1 || scale > 4))
      notes.push(`${name}: scale is kept between 0.1 and 4`);
    pictures.push({ name, file: where, svg });
    return scan;
  };
  if (raw.parts !== undefined && !isObject(raw.parts)) notes.push("parts must be an object");
  for (const [key, p] of Object.entries(isObject(raw.parts) ? raw.parts : {})) {
    if (!PART_KEYS.includes(key)) {
      notes.push(`parts: "${cleanName(key, 24)}" is not a piece Tilefold draws`);
      continue;
    }
    if (!isObject(p)) {
      notes.push(`${key}: must be an object (left out)`);
      continue;
    }
    picture(p.file, p.anchor, p.scale, key);
  }
  const avatar = isObject(raw.avatar) ? raw.avatar : {};
  for (const [pose, file] of Object.entries(isObject(avatar.poses) ? avatar.poses : {})) {
    if (!(v2 ? POSE_KEYS_2 : POSE_KEYS).includes(pose)) {
      notes.push(
        pose === "lounging"
          ? "avatar.poses.lounging needs format 2 (left out)"
          : `avatar.poses: "${cleanName(pose, 24)}" is not a pose`,
      );
      continue;
    }
    picture(file, avatar.anchor, avatar.scale, `pose ${pose}`);
  }
  if (v2) {
    checkRig(avatar.rig, avatar, picture, notes);
    checkProps(raw.props, picture, notes, cleanName);
  } else if (avatar.rig !== undefined || raw.props !== undefined) {
    notes.push("avatar.rig and props need format 2 (left out)");
  }
  return { problems, notes, pictures, palettes };
}

/**
 * Everything Tilefold will make of a tile's looks.
 * @param {string} root The tile's folder.
 * @returns {{ problems: string[], notes: string[], looks: { id: string, title: string, path: string, palettes: { night: Record<string,string>, day: Record<string,string> }, pictures: { name: string, file: string, svg: string }[] }[] }}
 *   `problems` keep the tile (or a look) from loading; `notes` are what
 *   Tilefold will leave out.
 */
export function checkLooks(root) {
  let manifest;
  try {
    manifest = JSON.parse(readFileSync(join(root, "tile.json"), "utf8"));
  } catch {
    return { problems: ["tile.json is missing or not valid JSON"], notes: [], looks: [], live: [] };
  }
  const declared = declaredLooks(manifest);
  const problems = [...declared.problems];
  if (declared.looks.length === 0 && declared.live.length === 0)
    return { problems, notes: [], looks: [], live: [] };
  const { files, refused } = readRoomFiles(root);
  const notes = [...refused];
  const looks = [];
  for (const d of declared.looks) {
    const t = checkTemplate(d, files);
    for (const p of t.problems) problems.push(`room look "${d.id}": ${p}`);
    for (const n of t.notes) notes.push(`room look "${d.id}": ${n}`);
    if (t.problems.length === 0) looks.push({ ...d, palettes: t.palettes, pictures: t.pictures });
  }
  // Live looks: each script must have the shape Tilefold runs (one file, one default export).
  const live = [];
  for (const l of declared.live) {
    const code = files.get(l.main);
    if (typeof code !== "string") {
      problems.push(`live room look "${l.id}": ${l.main} is missing or wasn't read`);
      continue;
    }
    const shape = checkMain(code).map((p) => p.replace(/main\.js/g, l.main));
    for (const p of shape) problems.push(`live room look "${l.id}": ${p}`);
    if (!shape.length) live.push({ ...l, bytes: Buffer.byteLength(code, "utf8") });
  }
  return { problems, notes, looks, live };
}

/** `text` safe inside HTML text and double-quoted attributes. */
export function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (c) =>
    c === "&" ? "&amp;" : c === "<" ? "&lt;" : c === ">" ? "&gt;" : c === '"' ? "&quot;" : "&#39;",
  );
}

/** Example colors for an agent's own slots in the preview. */
const PREVIEW_AGENT = { agent: "#8b6cff", skin: "#e8b996", hair: "#2b2233", accent: "#8b6cff" };

/**
 * A page that shows each look's colors and pictures, safe to open whoever
 * made the look: no script, nothing loaded from anywhere (its content
 * policy allows only images held in the page), pictures only as images,
 * and every text from the tile escaped. `slot:` colors are filled with the
 * look's night colors (or example colors for an agent's own).
 * @param {ReturnType<typeof checkLooks>} result
 * @param {string} tileName
 * @returns {string}
 */
export function previewLooks(result, tileName) {
  const swatches = (palette) =>
    Object.entries(palette)
      .filter(([slot, c]) => ROOM_SLOTS.includes(slot) && HEX.test(c))
      .map(
        ([slot, c]) => `<span class="sw"><i style="background:${c}"></i>${escapeHtml(slot)}</span>`,
      )
      .join("") || "<em>Glass Studio's colors</em>";
  const fill = (svg, palette) =>
    svg.replace(/slot:([a-z0-9-]+)/g, (all, slot) =>
      AGENT_SLOTS.includes(slot)
        ? PREVIEW_AGENT[slot]
        : HEX.test(palette[slot] ?? "")
          ? palette[slot]
          : "#888888",
    );
  const sections = result.looks
    .map((l) => {
      const pics = l.pictures
        .map((p) => {
          const data = Buffer.from(fill(p.svg, l.palettes.night), "utf8").toString("base64");
          return `<figure><img alt="" src="data:image/svg+xml;base64,${data}"><figcaption>${escapeHtml(p.name)}</figcaption></figure>`;
        })
        .join("");
      return `<section><h2>${escapeHtml(l.title)} <small>${escapeHtml(l.id)}</small></h2>
<p class="row"><b>Night</b> ${swatches(l.palettes.night)}</p>
<p class="row"><b>Day</b> ${swatches(l.palettes.day)}</p>
<div class="pics">${pics || "<em>No pictures: Glass Studio's are drawn.</em>"}</div></section>`;
    })
    .join("\n");
  const list = (title, items) =>
    items.length
      ? `<h3>${title}</h3><ul>${items.map((i) => `<li>${escapeHtml(i)}</li>`).join("")}</ul>`
      : "";
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer">
<title>${escapeHtml(tileName)}: room looks</title>
<style>
body{font:14px/1.5 system-ui,sans-serif;margin:24px;background:#14161f;color:#e8eaf2}
h1{font-size:20px}h2{font-size:16px}small{color:#8d93aa;font-weight:400}
section{border:1px solid #2c3245;border-radius:10px;padding:12px 16px;margin:16px 0}
.row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.sw{display:inline-flex;gap:4px;align-items:center;font-size:12px;color:#a3a9bc}
.sw i{width:14px;height:14px;border-radius:3px;border:1px solid #0006}
.pics{display:flex;flex-wrap:wrap;gap:12px}
figure{margin:0;background:#1d2133;border-radius:8px;padding:8px;text-align:center}
img{width:120px;height:120px;object-fit:contain}
figcaption{font-size:12px;color:#a3a9bc}
</style>
</head>
<body>
<h1>${escapeHtml(tileName)}: room looks</h1>
<p>What Tilefold will draw. Tilefold still rebuilds every picture itself.</p>
${list("Problems", result.problems)}
${list("Left out", result.notes)}
${sections || (result.live?.length ? "" : "<p>No looks to show.</p>")}
${(result.live ?? []).map((l) => `<section><h2>${escapeHtml(l.title)} <small>${escapeHtml(l.id)}, live</small></h2><p>Draws the room itself with its own animation, in Tilefold only.${l.fallback ? ` Falls back on <b>${escapeHtml(l.fallback)}</b>.` : ""}</p></section>`).join("\n")}
</body>
</html>
`;
}
