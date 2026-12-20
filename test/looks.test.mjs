// @vitest-environment node
/**
 * Copyright (c) 2026 Tilefold
 * Author: Tilefold
 * Released under the MIT License.
 *
 * Agent Room looks — tests
 *
 * The tile.json rules (looks and their permission, each needing the
 * other; ids, titles, paths inside room/; the limit); what is read from
 * room/ (JSON and SVG only, never through a link, never outside the tile,
 * capped in size, count and depth); templates (format, palettes, pieces,
 * poses, files inside room/); what Tilefold will leave out of a picture;
 * the validate and preview commands; and a preview page that runs nothing,
 * loads nothing and shows the tile's text only escaped. Live looks: their
 * permission held with nothing else but room.template, scripts inside
 * room/ with their own size limit, the script's shape, fallbacks, and
 * `build` bundling them from room-src/ with no main.js needed.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { run } from "../lib/cli.mjs";
import {
  checkLooks,
  cleanName,
  declaredLooks,
  escapeHtml,
  LIVE_LOOK_LIMITS,
  LIVE_LOOK_PERMISSION,
  LOOK_LIMITS,
  previewLooks,
  readRoomFiles,
  resolveLookFile,
  ROOM_TEMPLATE_PERMISSION,
  scanSvg,
} from "../lib/looks.mjs";

const SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="slot:wood-t"/></svg>';
const PERM = [{ [ROOM_TEMPLATE_PERMISSION]: "to offer a look for the Agent Room" }];

let dirs = [];
afterEach(() => {
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
  dirs = [];
});

/** A tile folder with `files` (path → text) and a tile.json offering one look. */
function tile(files = {}, manifest = null) {
  const root = mkdtempSync(join(tmpdir(), "tf-looks-"));
  dirs.push(root);
  const m = manifest ?? {
    id: "dave.looks",
    version: "1.0.0",
    permissions: PERM,
    contributes: {
      roomTemplates: [{ id: "paper", title: "Paper", path: "room/paper/template.json" }],
    },
  };
  writeFileSync(join(root, "tile.json"), JSON.stringify(m));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(join(root, path, ".."), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

const template = (t) => ({ "room/paper/template.json": JSON.stringify({ format: 1, ...t }) });

/** A logger that keeps its lines. */
function logger() {
  const lines = { info: [], warn: [], error: [] };
  return {
    lines,
    log: {
      info: (l) => lines.info.push(l),
      warn: (l) => lines.warn.push(l),
      error: (l) => lines.error.push(l),
    },
  };
}

describe("looks in tile.json", () => {
  const m = (extra) => ({ id: "dave.looks", version: "1.0.0", ...extra });

  it("reads looks with their permission", () => {
    const d = declaredLooks(
      m({
        permissions: PERM,
        contributes: { roomTemplates: [{ id: "a", title: "A", path: "room/a.json" }] },
      }),
    );
    expect(d).toEqual({
      looks: [{ id: "a", title: "A", path: "room/a.json" }],
      live: [],
      problems: [],
    });
  });

  it("needs the permission for looks, and a look for the permission", () => {
    expect(
      declaredLooks(
        m({ contributes: { roomTemplates: [{ id: "a", title: "A", path: "room/a.json" }] } }),
      ).problems,
    ).toEqual(['room looks need the "room.template" permission']);
    expect(declaredLooks(m({ permissions: [ROOM_TEMPLATE_PERMISSION] })).problems).toEqual([
      '"room.template" needs at least one room look',
    ]);
  });

  it.each([
    ["a path outside room/", { id: "a", title: "A", path: "tile.json" }],
    ["a path going up", { id: "a", title: "A", path: "room/../tile.json" }],
    ["a path to code", { id: "a", title: "A", path: "room/a.js" }],
    ["an absolute path", { id: "a", title: "A", path: "/etc/a.json" }],
    ["a bad id", { id: "A!", title: "A", path: "room/a.json" }],
    ["no title", { id: "a", title: " ", path: "room/a.json" }],
  ])("refuses a look with %s", (_why, look) => {
    expect(
      declaredLooks(m({ permissions: PERM, contributes: { roomTemplates: [look] } })).problems
        .length,
    ).toBeGreaterThan(0);
  });

  it("refuses unknown contributions and too many looks", () => {
    expect(declaredLooks(m({ contributes: { commands: [] } })).problems).toContain(
      'unknown contribution "commands"',
    );
    const many = Array.from({ length: LOOK_LIMITS.templates + 1 }, (_, i) => ({
      id: `l${i}`,
      title: "L",
      path: `room/l${i}.json`,
    }));
    expect(
      declaredLooks(m({ permissions: PERM, contributes: { roomTemplates: many } })).problems,
    ).toContain("a tile may offer at most 16 room looks");
  });

  it("cleans names shown in messages", () => {
    expect(cleanName("a\u202Eb\u0000c\n d")).toBe("a b c d");
  });
});

describe("reading room/", () => {
  it("reads JSON and SVG only, plain names only, three folders deep", () => {
    const root = tile({
      "room/a.json": "{}",
      "room/b.svg": SVG,
      "room/c.js": "export default () => {};",
      "room/d.sh": "rm -rf /",
      "room/.hidden.svg": SVG,
      "room/x/y/z.svg": SVG,
      "room/x/y/z/deep.svg": SVG,
    });
    writeFileSync(join(root, "room", "bad name.svg"), SVG);
    const { files, refused } = readRoomFiles(root);
    expect([...files.keys()]).toEqual(["room/a.json", "room/b.svg", "room/c.js", "room/x/y/z.svg"]);
    expect(refused.join("\n")).toMatch(/deeper than Tilefold reads/);
  });

  it("never follows a link, to a file or to a folder", () => {
    const outside = mkdtempSync(join(tmpdir(), "tf-secret-"));
    dirs.push(outside);
    writeFileSync(join(outside, "key.json"), '{"secret":1}');
    const root = tile({ "room/ok.svg": SVG });
    symlinkSync(join(outside, "key.json"), join(root, "room", "key.json"));
    symlinkSync(outside, join(root, "room", "linked"));
    const { files, refused } = readRoomFiles(root);
    expect([...files.keys()]).toEqual(["room/ok.svg"]);
    expect(refused.filter((r) => r.includes("is a link"))).toHaveLength(2);
    expect(JSON.stringify([...files.values()])).not.toContain("secret");
  });

  it("refuses big files and stops at the file limit", () => {
    const files = { "room/huge.svg": "x".repeat(LOOK_LIMITS.fileBytes + 1) };
    for (let i = 0; i < LOOK_LIMITS.files + 3; i++)
      files[`room/p${String(i).padStart(3, "0")}.svg`] = SVG;
    const read = readRoomFiles(tile(files));
    expect(read.files.size).toBe(LOOK_LIMITS.files);
    expect(read.files.has("room/huge.svg")).toBe(false);
    expect(read.refused.join("\n")).toMatch(/huge\.svg is larger/);
    expect(read.refused.join("\n")).toMatch(/more than 64 files/);
  });

  it("is nothing without room/", () => {
    expect(readRoomFiles(tile()).files.size).toBe(0);
  });
});

describe("files a template names", () => {
  it("stay inside room/ and are SVG", () => {
    expect(resolveLookFile("room/paper", "desk.svg")).toBe("room/paper/desk.svg");
    expect(resolveLookFile("room/paper", "../../tile.json")).toBeNull();
    expect(resolveLookFile("room/paper", "../x/desk.svg")).toBeNull();
    expect(resolveLookFile("room/paper", "desk.js")).toBeNull();
    expect(resolveLookFile("room/paper", 7)).toBeNull();
  });
});

describe("what Tilefold leaves out of a picture", () => {
  it("keeps plain shapes and colors", () => {
    expect(scanSvg(SVG)).toEqual({ error: null, dropped: [], elements: 1, size: 10 });
  });

  it("lists scripts, text, links, handlers, styles and foreign colors", () => {
    const { error, dropped } = scanSvg(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><script>alert(1)</script><text>Allow</text><foreignObject/><image href="https://x"/><rect onclick="x()" style="fill:red" class="c" fill="url(https://evil/#a)"/><use href="other.svg#x"/><rect fill="slot:evil"/></svg>',
    );
    expect(error).toBeNull();
    expect(dropped).toEqual(
      expect.arrayContaining([
        "<script>",
        "<text>",
        "<foreignObject>",
        "<image>",
        "event handlers",
        "style=",
        "class=",
        'fill="url(https://evil/#a)"',
        "href to another file",
        'fill="slot:evil"',
      ]),
    );
  });

  it.each([
    ["a doctype", '<!DOCTYPE svg><svg viewBox="0 0 1 1"/>'],
    ["entities", '<!DOCTYPE s [<!ENTITY a "b">]><svg viewBox="0 0 1 1">&a;</svg>'],
    ["no view box", "<svg><rect/></svg>"],
    ["no SVG", "<html/>"],
    ["too much", `<svg viewBox="0 0 1 1">${" ".repeat(LOOK_LIMITS.fileBytes)}</svg>`],
  ])("refuses a picture with %s", (_why, text) => {
    expect(scanSvg(text).error).not.toBeNull();
  });

  it("says when there are more elements than Tilefold keeps", () => {
    const many = `<svg viewBox="0 0 1 1">${"<rect/>".repeat(LOOK_LIMITS.svgElements + 1)}</svg>`;
    expect(scanSvg(many).dropped).toContain("elements past the limit");
  });
});

describe("checking a tile's looks", () => {
  it("reads palettes, pieces and poses, and notes what will be left out", () => {
    const root = tile({
      ...template({
        palettes: { night: { rug: "#123456", wall: "red", evil: "#000" }, day: { rug: "#abc" } },
        parts: {
          desk: { file: "desk.svg", anchor: [1, 2] },
          rocket: { file: "desk.svg" },
          chair: { file: "../x.svg" },
        },
        avatar: { poses: { typing: "fig.svg", dancing: "fig.svg" }, anchor: "x" },
      }),
      "room/paper/desk.svg": SVG,
      "room/paper/fig.svg": SVG.replace("<rect", "<script>1</script><rect"),
    });
    const r = checkLooks(root);
    expect(r.problems).toEqual([]);
    expect(r.looks).toHaveLength(1);
    expect(r.looks[0].palettes).toEqual({ night: { rug: "#123456" }, day: { rug: "#abc" } });
    expect(r.looks[0].pictures.map((p) => p.name)).toEqual(["desk", "pose typing"]);
    const notes = r.notes.join("\n");
    expect(notes).toMatch(/palettes\.night\.wall: colors are/);
    expect(notes).toMatch(/"evil" is not a room color/);
    expect(notes).toMatch(/"rocket" is not a piece/);
    expect(notes).toMatch(/chair: the file must be an \.svg inside room\//);
    expect(notes).toMatch(/"dancing" is not a pose/);
    expect(notes).toMatch(/anchor must be \[x, y\]/);
    expect(notes).toMatch(/fig\.svg: Tilefold will leave out <script>/);
  });

  it("reads the whole building's lobby parts and hub colors, still checking them", () => {
    const root = tile({
      ...template({
        palettes: { night: { "hub-sky": "#112233", "hub-rail": "url(x)", "hub-evil": "#000" } },
        parts: {
          reception: { file: "desk.svg", anchor: [5, 9], scale: 1.3 },
          "lobby-sofa": { file: "desk.svg" },
          "lobby-table": { file: "../../x.svg" },
          "lobby-fountain": { file: "desk.svg" },
        },
      }),
      "room/paper/desk.svg": SVG.replace('fill="slot:wood-t"', 'fill="slot:hub-lobby"'),
    });
    const r = checkLooks(root);
    expect(r.problems).toEqual([]);
    expect(r.looks[0].palettes.night).toEqual({ "hub-sky": "#112233" });
    expect(r.looks[0].pictures.map((p) => p.name)).toEqual(["reception", "lobby-sofa"]);
    const notes = r.notes.join("\n");
    expect(notes).toMatch(/palettes\.night\.hub-rail: colors are/);
    expect(notes).toMatch(/"hub-evil" is not a room color/);
    expect(notes).toMatch(/lobby-table: the file must be an \.svg inside room\//);
    expect(notes).toMatch(/"lobby-fountain" is not a piece/);
    expect(notes).not.toMatch(/slot:hub-lobby/);
  });

  it("reports a template that can't be read", () => {
    expect(checkLooks(tile({ "room/paper/template.json": "nope" })).problems.join()).toMatch(
      /not valid JSON/,
    );
    expect(checkLooks(tile(template({ format: 3 }))).problems.join()).toMatch(
      /format must be 1 or 2/,
    );
    expect(checkLooks(tile()).problems.join()).toMatch(/is missing/);
  });
});

describe("the preview page", () => {
  const evil = '<img src=x onerror="alert(1)"><script>alert(2)</script>';

  it("runs nothing, loads nothing, and shows the tile's text escaped", () => {
    const root = tile(
      {
        ...template({
          parts: { desk: { file: "desk.svg" } },
          palettes: { night: { rug: "#123456" } },
        }),
        "room/paper/desk.svg": SVG.replace(
          "<rect",
          '<script>alert(3)</script><rect onload="alert(4)"',
        ),
      },
      {
        id: "dave.looks",
        version: "1.0.0",
        permissions: PERM,
        contributes: {
          roomTemplates: [{ id: "paper", title: evil, path: "room/paper/template.json" }],
        },
      },
    );
    const html = previewLooks(checkLooks(root), evil);
    expect(html).toContain("Content-Security-Policy");
    expect(html).toContain("default-src 'none'; img-src data:");
    expect(html).not.toMatch(/<script/i);
    // Handlers only ever appear escaped, as text.
    expect(html).not.toMatch(/on(?:error|load)="/i);
    expect(html).not.toContain("<img src=x");
    expect(html).toContain(escapeHtml(cleanName(evil)));
    // Pictures go in only as images, never as markup in the page.
    expect(html).toMatch(/<img alt="" src="data:image\/svg\+xml;base64,/);
    expect(html).not.toContain("<svg");
    expect(html).not.toMatch(/https?:/);
  });

  it("is written by `preview`, never inside room/", async () => {
    const root = tile({
      ...template({ parts: { desk: { file: "desk.svg" } } }),
      "room/paper/desk.svg": SVG,
    });
    const { log, lines } = logger();
    expect(await run(["preview", root], { log })).toBe(0);
    expect(readFileSync(join(root, "room-preview.html"), "utf8")).toContain("room looks");
    expect(lines.info.join()).toMatch(/wrote/);
    expect(await run(["preview", root, "--out", join(root, "room", "p.html")], { log })).toBe(1);
    expect(await run(["preview", root, "--out", join(root, "ROOM", "p.html")], { log })).toBe(
      process.platform === "linux" ? 0 : 1,
    );
    expect(await run(["preview", root, "--out", join(root, "p.js")], { log })).toBe(1);
  });

  it("fails for a tile with no looks", async () => {
    const { log, lines } = logger();
    expect(await run(["preview", tile({}, { id: "dave.x", version: "1.0.0" })], { log })).toBe(1);
    expect(lines.error.join()).toMatch(/no room look/);
  });
});

describe("validate", () => {
  it("passes a look tile with no main.js, and lists what will be left out", async () => {
    const root = tile({
      ...template({ parts: { desk: { file: "desk.svg" } } }),
      "room/paper/desk.svg": SVG.replace("<rect", "<text>x</text><rect"),
    });
    const { log, lines } = logger();
    expect(await run(["validate", root], { log })).toBe(0);
    expect(lines.info.join()).toMatch(/1 room look/);
    expect(lines.warn.join()).toMatch(/<text>/);
  });

  it("fails a tile whose looks are wrong, and a tile with neither code nor looks", async () => {
    const { log, lines } = logger();
    expect(await run(["validate", tile()], { log })).toBe(1);
    expect(lines.error.join()).toMatch(/is missing/);
    expect(await run(["validate", tile({}, { id: "dave.x", version: "1.0.0" })], { log })).toBe(1);
    expect(lines.error.join()).toMatch(/main\.js is missing/);
  });
});

describe("live looks", () => {
  const liveManifest = (
    extra = {},
    permissions = [{ [LIVE_LOOK_PERMISSION]: "to draw the room live" }],
  ) => ({
    id: "dave.live",
    version: "1.0.0",
    permissions,
    contributes: {
      roomLiveLooks: [{ id: "live", title: "Live", main: "room/live/look.js", ...extra }],
    },
  });

  it("are read with their permission, which may hold nothing else but room.template", () => {
    expect(declaredLooks(liveManifest()).problems).toEqual([]);
    expect(declaredLooks(liveManifest({}, [])).problems.join()).toMatch(/need the "room.liveLook"/);
    expect(
      declaredLooks(liveManifest({}, [LIVE_LOOK_PERMISSION, "pane.list"])).problems.join(),
    ).toMatch(/may ask for no other permission/);
    expect(
      declaredLooks({ ...liveManifest(), auth: { key: { hosts: ["a.example"] } } }).problems.join(),
    ).toMatch(/no key or sign-in/);
  });

  it.each([
    ["a script outside room/", { main: "main.js" }],
    ["a script going up", { main: "room/../main.js" }],
    ["not a script", { main: "room/look.svg" }],
    ["a fallback the tile doesn't have", { fallback: "nope" }],
  ])("refuses a live look with %s", (_why, extra) => {
    expect(declaredLooks(liveManifest(extra)).problems.length).toBeGreaterThan(0);
  });

  it("checks the script's shape, and reads scripts up to their own limit", () => {
    const good = tile({ "room/live/look.js": "export default (room) => {};" }, liveManifest());
    expect(checkLooks(good).problems).toEqual([]);
    expect(checkLooks(good).live.map((l) => l.id)).toEqual(["live"]);
    const bad = tile(
      { "room/live/look.js": 'import * as T from "three";\nexport default () => {};' },
      liveManifest(),
    );
    expect(checkLooks(bad).problems.join()).toMatch(/room\/live\/look\.js still has an `import`/);
    const big = tile(
      {
        "room/live/look.js": `export default () => {};//${"x".repeat(LIVE_LOOK_LIMITS.codeBytes)}`,
      },
      liveManifest(),
    );
    expect(readRoomFiles(big).refused.join()).toMatch(/look\.js is larger/);
    // A script may be larger than a picture may be.
    const roomy = tile(
      {
        "room/live/look.js": `export default () => {};//${"x".repeat(LOOK_LIMITS.fileBytes + 10)}`,
      },
      liveManifest(),
    );
    expect(checkLooks(roomy).problems).toEqual([]);
  });

  it("are built from room-src/ into room/, with no main.js for a tile without code", async () => {
    const root = tile(
      {
        "room-src/live/look.js": 'import { x } from "./part.js";\nexport default () => x;',
        "room-src/live/part.js": "export const x = 1;",
      },
      liveManifest(),
    );
    const { log, lines } = logger();
    expect(await run(["build", root], { log })).toBe(0);
    expect(readFileSync(join(root, "room/live/look.js"), "utf8")).toMatch(
      /export default|as default/,
    );
    expect(lines.info.join()).toMatch(/built room\/live\/look\.js/);
    expect(await run(["build", root, "--check"], { log })).toBe(0);
    expect(await run(["validate", root], { log })).toBe(0);
    expect(lines.info.join()).toMatch(/1 live room look/);
  });
});
