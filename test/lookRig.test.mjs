// @vitest-environment node
/**
 * Copyright (c) 2026 Tilefold
 * Author: Tilefold
 * Released under the MIT License.
 *
 * Agent Room looks, format 2 — tests
 *
 * Format 2 adds the walking rig, the sofa pose and props. A full rig is
 * accepted; one missing its body, head, leg or hip is left out whole; arms
 * need a shoulder; points are checked; rig and prop pictures are capped
 * per picture and all of a look's pictures together; format 1 leaves the
 * new fields out; the Paper Office example uses all of it.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { isPoint, LOOK_ELEMENTS, RIG_ELEMENTS } from "../lib/lookRig.mjs";
import { checkLooks, LOOK_FORMATS, ROOM_TEMPLATE_PERMISSION, scanSvg } from "../lib/looks.mjs";

const SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="slot:agent"/></svg>';
/** An SVG with `n` rectangles. */
const many = (n) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">${"<rect width='1' height='1'/>".repeat(n)}</svg>`;

let dirs = [];
afterEach(() => {
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
  dirs = [];
});

const PICS = Object.fromEntries(
  ["body", "head", "back", "leg", "arm", "sofa", "mug", "snack"].map((n) => [
    `room/p/${n}.svg`,
    SVG,
  ]),
);
const RIG = {
  body: "body.svg",
  head: "head.svg",
  headBack: "back.svg",
  leg: "leg.svg",
  hip: [5, 6],
  apart: 4,
  arm: "arm.svg",
  shoulder: [5, 3],
  armsApart: 8,
};

/** Checks a tile offering one look with `template` and `files`. */
function check(template, files = {}) {
  const root = mkdtempSync(join(tmpdir(), "tf-rig-"));
  dirs.push(root);
  writeFileSync(
    join(root, "tile.json"),
    JSON.stringify({
      id: "dave.looks",
      version: "1.0.0",
      permissions: [{ [ROOM_TEMPLATE_PERMISSION]: "to offer a look" }],
      contributes: { roomTemplates: [{ id: "p", title: "P", path: "room/p/t.json" }] },
    }),
  );
  const all = { ...PICS, ...files, "room/p/t.json": JSON.stringify(template) };
  for (const [path, text] of Object.entries(all)) {
    mkdirSync(join(root, path, ".."), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return checkLooks(root);
}

describe("format 2 looks", () => {
  it("reads both formats", () => {
    expect(LOOK_FORMATS).toEqual([1, 2]);
  });

  it("accepts a full rig, the sofa pose and props with nothing left out", () => {
    const r = check({
      format: 2,
      avatar: { poses: { lounging: "sofa.svg" }, rig: RIG },
      props: {
        mug: { file: "mug.svg", at: [12, -41], sofaAt: [12, -20] },
        snack: { file: "snack.svg" },
      },
    });
    expect(r.problems).toEqual([]);
    expect(r.notes).toEqual([]);
    expect(r.looks[0].pictures.map((p) => p.name)).toEqual([
      "pose lounging",
      "rig body",
      "rig head",
      "rig leg",
      "rig head back",
      "rig arm",
      "prop mug",
      "prop snack",
    ]);
  });

  it("says a rig without its body, head, leg or hip is left out", () => {
    for (const key of ["body", "head", "leg", "hip"]) {
      const rig = { ...RIG };
      delete rig[key];
      expect(check({ format: 2, avatar: { rig } }).notes.join("\n")).toMatch(
        /avatar\.rig: left out/,
      );
    }
  });

  it("says arms need a shoulder, and numbers must be numbers", () => {
    const notes = check({
      format: 2,
      avatar: { rig: { ...RIG, shoulder: "x", apart: "wide" } },
      props: { mug: { file: "mug.svg", at: [900, 0], sofaAt: "low" }, cake: {} },
    }).notes.join("\n");
    expect(notes).toMatch(/shoulder must be \[x, y\]/);
    expect(notes).toMatch(/apart must be a number/);
    expect(notes).toMatch(/mug: at must be/);
    expect(notes).toMatch(/mug: sofaAt must be/);
    expect(notes).toMatch(/"cake" is not a prop/);
  });

  it("says legs and arms set too far apart are kept within twice their picture", () => {
    const notes = check({
      format: 2,
      avatar: { rig: { ...RIG, apart: 900, armsApart: -900 } },
    }).notes.join("\n");
    expect(notes).toMatch(/rig\.apart is kept within twice its picture's size \(20\)/);
    expect(notes).toMatch(/rig\.armsApart is kept within/);
  });

  it("caps rig and prop pictures, and the whole look", () => {
    const big = many(RIG_ELEMENTS + 1);
    const notes = check(
      { format: 2, avatar: { rig: RIG }, props: { mug: { file: "mug.svg" } } },
      { "room/p/body.svg": big, "room/p/mug.svg": big },
    ).notes.join("\n");
    expect(notes).toMatch(new RegExp(`body\\.svg: more than ${RIG_ELEMENTS} elements`));
    expect(notes).toMatch(new RegExp(`mug\\.svg: more than ${RIG_ELEMENTS} elements`));

    const parts = {};
    const files = {};
    for (const key of ["desk", "chair", "plant", "lamp", "sofa", "table", "counter"]) {
      parts[key] = { file: `${key}.svg` };
      files[`room/p/${key}.svg`] = many(4900);
    }
    expect(check({ format: 2, parts }, files).notes.join("\n")).toMatch(
      new RegExp(`more than ${LOOK_ELEMENTS} elements`),
    );
  });

  it("leaves the new fields out of a format 1 look, and says so", () => {
    const notes = check({
      format: 1,
      avatar: { poses: { lounging: "sofa.svg" }, rig: RIG },
      props: { mug: { file: "mug.svg" } },
    }).notes.join("\n");
    expect(notes).toMatch(/lounging needs format 2/);
    expect(notes).toMatch(/rig and props need format 2/);
  });

  it("counts a picture's elements", () => {
    expect(scanSvg(many(3)).elements).toBe(3);
    expect(scanSvg("nope").elements).toBe(0);
  });

  it("checks points", () => {
    expect(isPoint([1, 2], 10)).toBe(true);
    expect(isPoint([1, 20], 10)).toBe(false);
    expect(isPoint([1, Number.NaN], 10)).toBe(false);
    expect(isPoint("1,2", 10)).toBe(false);
  });
});

describe("the Paper Office example", () => {
  it("is format 2: it walks its own figure, sits on its sofa and holds its own mug", () => {
    const r = checkLooks(join(import.meta.dirname, "..", "examples", "room-looks"));
    expect(r.problems).toEqual([]);
    expect(r.notes).toEqual([]);
    const names = r.looks.find((l) => l.id === "paper").pictures.map((p) => p.name);
    for (const n of ["pose lounging", "rig body", "rig leg", "rig arm", "prop mug", "prop snack"])
      expect(names).toContain(n);
  });
});
