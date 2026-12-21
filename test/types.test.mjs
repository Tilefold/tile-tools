// @vitest-environment node
/**
 * Copyright (c) 2026 Tilefold
 * Author: Tilefold
 * Released under the MIT License.
 *
 * Tile Tools — type declarations match the package
 *
 * Every name the package exports is declared in lib/index.d.ts, and the
 * constants declared with a literal type (formats, keys, permissions) hold
 * that same value at run time, so TypeScript build scripts see what the
 * package really gives them.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import * as tools from "../lib/index.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const dts = readFileSync(join(ROOT, "lib/index.d.ts"), "utf8");

/** The names lib/index.d.ts declares as exported values or classes. */
const declared = new Set(
  [...dts.matchAll(/^export declare (?:const|function|class) ([A-Za-z0-9_]+)/gmu)].map((m) => m[1]),
);

describe("lib/index.d.ts", () => {
  it("declares every name the package exports", () => {
    const missing = Object.keys(tools).filter((name) => !declared.has(name));
    expect(missing).toEqual([]);
  });

  it("declares nothing the package doesn't export", () => {
    const extra = [...declared].filter((name) => !(name in tools));
    expect(extra).toEqual([]);
  });

  it("gives literal constants their values at run time", () => {
    for (const m of dts.matchAll(/^export declare const ([A-Za-z0-9_]+): (\d+|"[^"]*");/gmu)) {
      expect(tools[m[1]], m[1]).toBe(JSON.parse(m[2]));
    }
    for (const m of dts.matchAll(
      /^export declare const ([A-Za-z0-9_]+): readonly \[([^\]]*)\];/gmu,
    )) {
      const items = JSON.parse(`[${m[2].replace(/,\s*$/u, "")}]`);
      expect([...tools[m[1]]], m[1]).toEqual(items);
    }
  });
});
