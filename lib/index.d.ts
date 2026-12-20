/**
 * Copyright (c) 2026 Tilefold
 * Author: Tilefold
 * Released under the MIT License.
 *
 * Tile Tools — type declarations
 *
 * Types for the functions behind the `tilefold-tile` command, for build
 * scripts written in TypeScript.
 *
 * Modified 2026-12-17 (Agent Room looks): types for the look checks and the preview.
 * Modified 2026-12-20 (the whole building's lobby): the lobby's parts.
 *
 * Last updated by: Tilefold
 *
 * @module @tilefold/tile-tools
 */

/** Where a command reports, one line per event. */
export interface Logger {
  info(line: string): void;
  warn(line: string): void;
  error(line: string): void;
}

/** A build problem worth showing the author as-is. */
export declare class TileBuildError extends Error {
  constructor(message: string);
}

/** Entry files looked for, in order, when none is named. */
export declare const ENTRY_CANDIDATES: readonly string[];

/** Largest `main.js` Tilefold accepts, in characters. */
export declare const MAX_CODE_CHARS: number;

/** Problems with a finished `main.js`; empty when Tilefold will accept its shape. */
export declare function checkMain(code: string): string[];

/** The absolute path of a tile's entry file. Throws TileBuildError when there is none. */
export declare function findEntry(folder: string, entry?: string): string;

/** Finishes esbuild's ESM output as a Tilefold `main.js`. Throws TileBuildError. */
export declare function finishBundle(raw: string, info: { header?: string; entry: string }): string;

/** Bundles a tile folder in memory. Rejects with TileBuildError on any build problem. */
export declare function bundleTile(
  folder: string,
  options?: { entry?: string; minify?: boolean },
): Promise<{ code: string; entry: string; warnings: string[] }>;

/** Page entry files looked for, in order (`page-src/main.ts`, `page-src/main.js`). */
export declare const PAGE_ENTRY_CANDIDATES: readonly string[];

/** The page script a build writes: `page/main.js`. */
export declare const PAGE_OUTPUT: string;

/** The absolute path of the tile's page entry, or null when it has no `page-src/`. */
export declare function findPageEntry(folder: string): string | null;

/**
 * Bundles the tile's page script (`page-src/` into one `page/main.js`) in
 * memory; null when the tile has no `page-src/`. Rejects with TileBuildError.
 */
export declare function bundlePage(
  folder: string,
  options?: { minify?: boolean },
): Promise<{ code: string; entry: string; warnings: string[] } | null>;

/**
 * `build`: writes `main.js`, and `page/main.js` for a tile with `page-src/`
 * (or, with `check`, compares both). Resolves to an exit code.
 */
export declare function build(options?: {
  folder?: string;
  entry?: string;
  minify?: boolean;
  check?: boolean;
  log?: Logger;
}): Promise<number>;

/** `build --watch`: rebuilds on every save until `stop()`. */
export declare function watch(options?: {
  folder?: string;
  entry?: string;
  minify?: boolean;
  log?: Logger;
}): Promise<{ code: number; stop: () => Promise<void> }>;

/**
 * `validate`: checks an existing `main.js`, and the Agent Room looks a tile
 * offers (a tile with looks and no code needs no `main.js`). Returns an exit code.
 */
export declare function validate(options?: { folder?: string; log?: Logger }): number;

/** Where `preview` writes when no `out` is given, in the tile's folder. */
export declare const PREVIEW_OUTPUT: string;

/** `preview`: writes a page showing the tile's room looks (never inside room/). Returns an exit code. */
export declare function preview(options?: { folder?: string; out?: string; log?: Logger }): number;

/** The permission a tile needs to offer Agent Room looks. */
export declare const ROOM_TEMPLATE_PERMISSION: "room.template";
/** The template format Tilefold reads. */
export declare const LOOK_FORMAT: 1;
/** What Tilefold reads from a tile's `room/` folder, and how much. */
export declare const LOOK_LIMITS: Readonly<{
  templates: number;
  files: number;
  fileBytes: number;
  totalBytes: number;
  depth: number;
  templateChars: number;
  svgElements: number;
  filterSteps: number;
  uses: number;
  nesting: number;
}>;
/** The pieces a look may draw. */
export declare const PART_KEYS: readonly [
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
];
/** The figure's poses a look may draw. */
export declare const POSE_KEYS: readonly ["typing", "hand", "seated", "resting"];
/** An agent's own colors a figure may use as `slot:<name>`. */
export declare const AGENT_SLOTS: readonly string[];
/** The room's color slots a palette may set and a picture may use as `slot:<name>`. */
export declare const ROOM_SLOTS: readonly string[];
/** The SVG elements Tilefold keeps in a look's pictures. */
export declare const SVG_ELEMENTS: readonly string[];
/** The SVG attributes Tilefold keeps (lowercase). */
export declare const SVG_ATTRIBUTES: readonly string[];

/** A look a tile declares in tile.json. */
export interface DeclaredLook {
  id: string;
  title: string;
  path: string;
}

/** A look as Tilefold will read it. */
export interface CheckedLook extends DeclaredLook {
  palettes: { night: Record<string, string>; day: Record<string, string> };
  pictures: { name: string; file: string; svg: string }[];
}

/** Everything Tilefold will make of a tile's looks. */
export interface LooksResult {
  /** What keeps the tile, or a look, from loading. */
  problems: string[];
  /** What Tilefold will leave out. */
  notes: string[];
  looks: CheckedLook[];
}

/** The looks tile.json declares, checked as Tilefold checks them. */
export declare function declaredLooks(manifest: unknown): {
  looks: DeclaredLook[];
  problems: string[];
};
/** The files Tilefold will read from `room/` (never through a link), and what it won't. */
export declare function readRoomFiles(root: string): {
  files: Map<string, string>;
  refused: string[];
};
/** A file a template names, kept inside `room/`, or null. */
export declare function resolveLookFile(dir: string, name: unknown): string | null;
/** Whether Tilefold refuses an SVG outright, and what it will leave out of it. */
export declare function scanSvg(text: string): { error: string | null; dropped: string[] };
/** Everything Tilefold will make of the looks of the tile in `root`. */
export declare function checkLooks(root: string): LooksResult;
/** A preview page that runs nothing and loads nothing. */
export declare function previewLooks(result: LooksResult, tileName: string): string;

/** Runs the CLI with the arguments after the program name. Resolves to an exit code. */
export declare function run(
  argv: string[],
  io?: { log?: Logger; onWatch?: (stop: () => Promise<void>) => void },
): Promise<number>;
