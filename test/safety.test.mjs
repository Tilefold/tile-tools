// @vitest-environment node
/**
 * Copyright (c) 2026 Tilefold
 * Author: Tilefold
 * Released under the MIT License.
 *
 * Tile Tools — safety check and install tests
 *
 * The shared corpus judged case by case; the examples free of danger; a
 * hostile file checked quickly; the folder reader (links, programs, caps);
 * and `install`: checked first, refused on danger, older copy kept.
 */
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { showHidden } from "../lib/bundle.mjs";
import { run } from "../lib/cli.mjs";
import {
  checkSafety,
  MAX_FINDINGS,
  SAFETY_RULES_VERSION,
  SAFETY_TEXT,
  safetyLine,
} from "../lib/safety.mjs";
import { checkTileFolder, readForSafety, SAFETY_LIMITS } from "../lib/safetyFiles.mjs";
import { removeTiles, tile } from "./tileFolder.mjs";

const corpus = JSON.parse(readFileSync(new URL("./safety-corpus.json", import.meta.url), "utf8"));
const EXAMPLES = fileURLToPath(new URL("../examples", import.meta.url));

const homes = [];
/** An empty tiles folder. */
function tilesDir() {
  const dir = mkdtempSync(join(tmpdir(), "tiles-dir-"));
  homes.push(dir);
  return dir;
}
afterEach(() => {
  removeTiles();
  while (homes.length) rmSync(homes.pop(), { recursive: true, force: true });
});

/** A logger that keeps every line, tagged with its level. */
function recorder() {
  const lines = [];
  const at = (level) => (l) => lines.push(`${level} ${l}`);
  return { lines, info: at("info"), warn: at("warn"), error: at("error") };
}

const brief = (f) => [f.severity, f.rule, f.file, f.line].filter((x) => x !== undefined).join(":");

/** Whether this system lets the test make a link (Windows may not). */
function link(target, path) {
  try {
    symlinkSync(target, path);
    return true;
  } catch {
    return false;
  }
}

describe("the safety rules", () => {
  it.each(corpus.cases)("$name", ({ expect: expected, name: _, ...input }) => {
    expect(checkSafety(input).findings.map(brief)).toEqual(expected);
  });

  it("match the corpus's version, and every rule has a text and a case", () => {
    expect(corpus.version).toBe(SAFETY_RULES_VERSION);
    const seen = new Set(corpus.cases.flatMap((c) => c.expect.map((e) => e.split(":")[1])));
    expect([...seen].sort()).toEqual(Object.keys(SAFETY_TEXT).sort());
  });

  it("spot an obfuscator's names", () => {
    const names = Array.from({ length: 25 }, (_, i) => `var _0x${(0x1000 + i).toString(16)};`);
    expect(checkSafety({ files: { "main.js": names.join("\n") } }).findings.map(brief)).toEqual([
      "danger:scrambled-code:main.js:1",
    ]);
  });

  it("never quote the file, and clean its name", () => {
    const secret = `sk-ant-${"a".repeat(30)}`;
    const { findings } = checkSafety({ files: { "page/\u202ea.js": `'${secret}'` } });
    expect(JSON.stringify(findings)).not.toContain("aaaa");
    expect(safetyLine(findings[0])).toMatch(/^page\/\ufffda\.js:1 seems to hold a key/);
  });

  it("cap the findings and finish quickly on hostile text", () => {
    const programs = Array.from({ length: 500 }, (_, i) => `${i}.exe`);
    expect(checkSafety({ files: {}, programs }).findings).toHaveLength(MAX_FINDINGS);
    const started = Date.now();
    for (const bit of ["curl ", "eval(", "https://a.", "\\x41", "base64 -d ", "a.", "\n"]) {
      checkSafety({ files: { "main.js": bit.repeat(Math.floor(1_000_000 / bit.length)) } });
    }
    expect(Date.now() - started).toBeLessThan(10_000);
  });

  it("find no danger in the examples", () => {
    for (const name of readdirSync(EXAMPLES)) {
      const root = join(EXAMPLES, name);
      if (!existsSync(join(root, "tile.json"))) continue;
      const bad = checkTileFolder(root).findings.filter((f) => f.severity === "danger");
      expect(bad, name).toEqual([]);
    }
  });

  it("builds write hidden characters as escapes", () => {
    expect(showHidden("/[\u202a-\u202e]/")).toBe("/[\\u202a-\\u202e]/");
  });
});

describe("reading a tile's folder", () => {
  it("reads what Tilefold loads and lists programs and links", () => {
    const root = tile({
      "main.js": "1",
      "page/lib/a.js": "2",
      "page/x.wasm": "3",
      "locales/en/tile.ftl": "a = 1",
      "src/main.js": "not loaded",
      ".git/hook.exe": "hidden",
      "node_modules/a/b.exe": "left out",
      "page/node_modules/a.js": "served",
      "tool.command": "x",
    });
    writeFileSync(join(root, "helper"), Buffer.from("cffaedfe00", "hex"));
    writeFileSync(join(root, "page/bad.js"), Buffer.from([0xff, 0xfe, 0x41]));
    const linked = link(tmpdir(), join(root, "room"));
    const read = readForSafety(root);
    expect(Object.keys(read.files).sort()).toEqual([
      "locales/en/tile.ftl",
      "main.js",
      "page/lib/a.js",
      "page/node_modules/a.js",
      "tile.json",
    ]);
    expect(read.programs).toEqual(["helper", "tool.command"]);
    expect(read.unchecked).toEqual(["page/bad.js", "page/x.wasm"]);
    expect(read.links).toEqual(linked ? ["room"] : []);
  });

  it("reports a file over the cap instead of passing it over", () => {
    const root = tile({ "page/big.js": "x".repeat(SAFETY_LIMITS.fileBytes + 1) });
    expect(readForSafety(root).unchecked).toEqual(["page/big.js"]);
  });
});

const GOOD = {
  "tile.json": '{ "id": "test.tile", "version": "1.0.0" }',
  "main.js": "export default (tf) => {};\n",
};
const BAD = { ...GOOD, "main.js": "export default (tf) => eval(atob('YQ=='));\n" };

describe("check", () => {
  it("passes a clean tile, fails a dangerous one, and prints JSON", async () => {
    const log = recorder();
    expect(await run(["check", tile(GOOD)], { log })).toBe(0);
    expect(log.lines[0]).toMatch(/^info safety check: nothing suspicious/);
    const json = recorder();
    expect(await run(["check", tile(BAD), "--json"], { log: json })).toBe(1);
    expect(JSON.parse(json.lines[0].slice(5)).level).toBe("danger");
  });

  it("--strict fails on a caution", async () => {
    const root = tile({ ...GOOD, "main.js": "export default () => new Function(x);" });
    expect(await run(["check", root], { log: recorder() })).toBe(0);
    expect(await run(["check", root, "--strict"], { log: recorder() })).toBe(1);
  });
});

describe("install", () => {
  it("checks, then copies the tile, without hidden files", async () => {
    const to = tilesDir();
    const root = tile({ ...GOOD, ".env": "SECRET=1", "node_modules/a.js": "" });
    expect(await run(["install", root, "--to", to], { log: recorder() })).toBe(0);
    expect(readdirSync(to)).toEqual(["test.tile"]);
    expect(readdirSync(join(to, "test.tile")).sort()).toEqual(["main.js", "tile.json"]);
  });

  it("refuses a dangerous tile unless the user insists", async () => {
    const to = tilesDir();
    const log = recorder();
    const root = tile(BAD);
    expect(await run(["install", root, "--to", to], { log })).toBe(1);
    expect(log.lines.join("\n")).toMatch(/main\.js:1 decodes hidden text[^]*--accept-risks/);
    expect(readdirSync(to)).toEqual([]);
    expect(await run(["install", root, "--to", to, "--accept-risks"], { log })).toBe(0);
    expect(existsSync(join(to, "test.tile/main.js"))).toBe(true);
  });

  it("replaces the same tile under its folder's name and keeps the older copy", async () => {
    const to = tilesDir();
    mkdirSync(join(to, "mine"));
    writeFileSync(join(to, "mine/tile.json"), '{ "id": "test.tile", "version": "0.1.0" }');
    expect(await run(["install", tile(GOOD), "--to", to], { log: recorder() })).toBe(0);
    const names = readdirSync(to).sort();
    expect(names).toEqual([expect.stringMatching(/^\.replaced-mine-\d+$/), "mine"]);
    expect(readFileSync(join(to, names[0], "tile.json"), "utf8")).toContain("0.1.0");
    expect(readFileSync(join(to, "mine/tile.json"), "utf8")).toContain("1.0.0");
  });

  it("never overwrites another tile or a folder outside", async () => {
    const to = tilesDir();
    mkdirSync(join(to, "test.tile"));
    writeFileSync(join(to, "test.tile/tile.json"), '{ "id": "other.tile" }');
    expect(await run(["install", tile(GOOD), "--to", to], { log: recorder() })).toBe(1);
    for (const id of ["../up.x", "tilefold.x", "nope", "A.b"]) {
      const root = tile({ ...GOOD, "tile.json": JSON.stringify({ id }) });
      expect(await run(["install", root, "--to", to], { log: recorder() }), id).toBe(1);
    }
    expect(readdirSync(to)).toEqual(["test.tile"]);
    expect(await run(["install", join(to, "test.tile"), "--to", to], { log: recorder() })).toBe(1);
  });

  it("leaves links out and refuses a main.js Tilefold would refuse", async () => {
    const to = tilesDir();
    const root = tile(GOOD);
    const linked = link(tmpdir(), join(root, "page"));
    const log = recorder();
    expect(await run(["install", root, "--to", to], { log })).toBe(0);
    expect(existsSync(join(to, "test.tile/page"))).toBe(false);
    if (linked) expect(log.lines.join("\n")).toContain("warn page is a link");
    const broken = tile({ "tile.json": '{ "id": "test.broken" }', "main.js": "let a;" });
    expect(await run(["install", broken, "--to", to], { log: recorder() })).toBe(1);
    expect(readdirSync(to)).toEqual(["test.tile"]);
  });
});
