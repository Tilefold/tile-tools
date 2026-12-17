/**
 * Copyright (c) 2026 Tilefold
 * Author: Tilefold
 * Released under the MIT License.
 *
 * Tile Tools — package entry point
 *
 * The functions behind the `tilefold-tile` command, for build scripts that
 * would rather call them than spawn the CLI.
 *
 * Modified 2026-12-17 (Agent Room looks): the look checks and the preview.
 *
 * Last updated by: Tilefold
 *
 * @module @tilefold/tile-tools
 */
export {
  bundleTile,
  findEntry,
  finishBundle,
  TileBuildError,
  ENTRY_CANDIDATES,
} from "./bundle.mjs";
export { build, preview, PREVIEW_OUTPUT, validate, watch } from "./commands.mjs";
export {
  AGENT_SLOTS,
  checkLooks,
  declaredLooks,
  LOOK_FORMAT,
  LOOK_LIMITS,
  PART_KEYS,
  POSE_KEYS,
  previewLooks,
  readRoomFiles,
  resolveLookFile,
  ROOM_SLOTS,
  ROOM_TEMPLATE_PERMISSION,
  scanSvg,
  SVG_ATTRIBUTES,
  SVG_ELEMENTS,
} from "./looks.mjs";
export { bundlePage, findPageEntry, PAGE_ENTRY_CANDIDATES, PAGE_OUTPUT } from "./page.mjs";
export { checkMain, MAX_CODE_CHARS } from "./rules.mjs";
export { run } from "./cli.mjs";
