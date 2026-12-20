/**
 * Copyright (c) 2026 Tilefold
 * Author: Tilefold
 * Released under the MIT License.
 *
 * Tile Tools — Agent Room looks, format 2
 *
 * Format 2 templates may give the figure a walking rig (`avatar.rig`), a
 * picture on the sofa (`avatar.poses.lounging`) and a mug and a snack
 * (`props`). Tilefold moves the rig's pieces itself; the tile gives only
 * pictures and numbers. These checks mirror Tilefold's: a rig missing its
 * body, head, leg or hip is left out whole, the arms need a shoulder,
 * points are two numbers within reach, `apart` is kept within twice the
 * leg picture's size (`armsApart` the arm's), rig and prop pictures are drawn
 * once for every walking figure so each is capped at RIG_ELEMENTS, and all
 * of a look's pictures together at LOOK_ELEMENTS.
 *
 * @module @tilefold/tile-tools/lookRig
 */

/** The figure's poses a format 2 look may draw. */
export const POSE_KEYS_2 = Object.freeze(["typing", "hand", "seated", "resting", "lounging"]);
/** The props a look may draw. */
export const PROP_KEYS = Object.freeze(["mug", "snack"]);
/** Most elements one rig or prop picture may hold. */
export const RIG_ELEMENTS = 1500;
/** Most elements all of a look's pictures may hold together. */
export const LOOK_ELEMENTS = 24_000;

const isObject = (v) => !!v && typeof v === "object" && !Array.isArray(v);

/**
 * Whether `raw` is a point of two finite numbers within ±`max`.
 * @param {unknown} raw
 * @param {number} max
 */
export function isPoint(raw, max) {
  return (
    Array.isArray(raw) &&
    raw.length === 2 &&
    raw.every((n) => typeof n === "number" && Number.isFinite(n) && Math.abs(n) <= max)
  );
}

/**
 * Checks `avatar.rig`. `picture(file, anchor, scale, name, cap)` checks one
 * picture and returns its scan (with `size`) when Tilefold will draw it, else null.
 * @param {unknown} raw
 * @param {{ anchor?: unknown, scale?: unknown }} avatar
 * @param {(file: unknown, anchor: unknown, scale: unknown, name: string, cap?: number) => { size: number } | null} picture
 * @param {string[]} notes
 */
export function checkRig(raw, avatar, picture, notes) {
  if (raw === undefined) return;
  if (!isObject(raw)) {
    notes.push("avatar.rig must be an object (left out)");
    return;
  }
  const piece = (key, name) =>
    raw[key] !== undefined && picture(raw[key], avatar.anchor, avatar.scale, name, RIG_ELEMENTS);
  const body = piece("body", "rig body");
  const head = piece("head", "rig head");
  const leg = piece("leg", "rig leg");
  const spread = (key, scan) => {
    const v = raw[key];
    if (scan && typeof v === "number" && Number.isFinite(v) && Math.abs(v) > 2 * scan.size)
      notes.push(`avatar.rig.${key} is kept within twice its picture's size (${2 * scan.size})`);
  };
  const hip = isPoint(raw.hip, 10_000);
  if (!hip) notes.push("avatar.rig.hip must be [x, y]");
  if (!body || !head || !leg || !hip) {
    notes.push("avatar.rig: left out; it needs a body, a head, a leg and the hip");
    return;
  }
  spread("apart", leg);
  piece("headBack", "rig head back");
  const arm = piece("arm", "rig arm");
  if (arm) spread("armsApart", arm);
  if (arm && !isPoint(raw.shoulder, 10_000))
    notes.push("avatar.rig.shoulder must be [x, y]; the arms are left out");
  for (const key of ["apart", "armsApart"]) {
    const v = raw[key];
    if (v !== undefined && (typeof v !== "number" || !Number.isFinite(v) || Math.abs(v) > 10_000))
      notes.push(`avatar.rig.${key} must be a number; 0 is used`);
  }
}

/**
 * Checks `props`.
 * @param {unknown} raw
 * @param {(file: unknown, anchor: unknown, scale: unknown, name: string, cap?: number) => { size: number } | null} picture
 * @param {string[]} notes
 * @param {(s: string, n: number) => string} cleanName
 */
export function checkProps(raw, picture, notes, cleanName) {
  if (raw === undefined) return;
  if (!isObject(raw)) {
    notes.push("props must be an object (left out)");
    return;
  }
  for (const [key, p] of Object.entries(raw)) {
    if (!PROP_KEYS.includes(key)) {
      notes.push(`props: "${cleanName(key, 24)}" is not a prop Tilefold draws`);
      continue;
    }
    if (!isObject(p)) {
      notes.push(`${key}: must be an object (left out)`);
      continue;
    }
    if (!picture(p.file, p.anchor, p.scale, `prop ${key}`, RIG_ELEMENTS)) continue;
    if (p.at !== undefined && !isPoint(p.at, 200))
      notes.push(`${key}: at must be [x, y] within 200 of the feet; Glass Studio's place is used`);
    if (p.sofaAt !== undefined && !isPoint(p.sofaAt, 200))
      notes.push(`${key}: sofaAt must be [x, y] within 200 of the feet; 21 below at is used`);
  }
}
