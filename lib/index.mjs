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
 * Modified 2026-12-21 (types that match): the live looks' permission and limits.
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
  LOOK_FORMATS,
  LOOK_LIMITS,
  LIVE_LOOK_LIMITS,
  LIVE_LOOK_PERMISSION,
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
export { LOOK_ELEMENTS, POSE_KEYS_2, PROP_KEYS, RIG_ELEMENTS } from "./lookRig.mjs";
export { bundlePage, findPageEntry, PAGE_ENTRY_CANDIDATES, PAGE_OUTPUT } from "./page.mjs";
export { checkMain, MAX_CODE_CHARS } from "./rules.mjs";
export {
  checkSafety,
  SAFETY_RULES_VERSION,
  SAFETY_SEVERITIES,
  SAFETY_TEXT,
  safetyLine,
} from "./safety.mjs";
export { checkTileFolder, readForSafety, SAFETY_LIMITS } from "./safetyFiles.mjs";
export { check, install, tilesFolder } from "./install.mjs";
export { run } from "./cli.mjs";
