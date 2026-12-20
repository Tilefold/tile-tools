// @vitest-environment node
/**
 * Copyright (c) 2026 Tilefold
 * Author: Tilefold
 * Released under the MIT License.
 *
 * Example translations — tests
 *
 * The network, key, AI and arcade examples ship in all twelve of Tilefold's
 * languages. Each translation has exactly the English message keys, keeps
 * every message's `{ $variables }`, uses only simple `key = text` lines,
 * and keeps the names that must not be translated (GitHub, Claude,
 * Tilefold, the host names the tile reaches, and the `tf.` calls).
 *
 * Modified 2026-10-18 (screensaver themes): the screensaver-themes example.
 * Modified 2026-10-26 (Quiz example): the Quiz ships all twelve languages.
 * Modified 2026-10-28 (Gomoku example): Gomoku ships all twelve languages.
 * Modified 2026-10-28 (TileGo example): TileGo ships all twelve languages, its
 *   name never translated.
 * Modified 2026-10-30 (Whiteboard example): Whiteboard ships all twelve
 *   languages, its name never translated.
 * Modified 2026-11-06 (Promptsmith example): Promptsmith ships all twelve
 *   languages, its name never translated.
 * Modified 2026-11-06 (Manager Board example): the Manager Board ships all
 *   twelve languages.
 * Modified 2026-12-17 (Agent Room looks): room-looks and room-3d are checked too.
 *
 * Last updated by: Tilefold
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** Tilefold's languages. */
const LOCALES = ["ar", "de", "en", "es", "fr", "hi", "it", "ja", "ko", "pt-BR", "ru", "zh-CN"];

/** The examples checked here. */
const EXAMPLES = [
  "brickfold",
  "whiteboard",
  "folder-tree",
  "girder-jump",
  "github-inbox",
  "gomoku",
  "manager-board",
  "orbit-guard",
  "pipeline-board",
  "prompt-polish",
  "quiz",
  "room-3d",
  "room-looks",
  "screensaver-themes",
  "service-status",
  "shell-tips",
  "tilego",
  "watchpane",
  "weather-card",
];

/** Words that stay as they are in every language, when the English message has them. */
const KEPT = [
  "GitHub",
  "Claude",
  "Tilefold",
  "Anthropic",
  "www.githubstatus.com",
  "api.github.com",
  "tf.net.fetch",
  "tf.ai.ask",
  "Open-Meteo",
  "GitLab",
  "Orbit Guard",
  "Brickfold",
  "Girder Jump",
  "YouTube",
  "Watchpane",
  "Folder Tree",
  "TileGo",
  "Whiteboard",
  "Promptsmith",
];

/** The messages of one locale, checking every line on the way. */
function messages(example, locale) {
  const source = readFileSync(
    new URL(`../examples/${example}/locales/${locale}/tile.ftl`, import.meta.url),
    "utf8",
  );
  const result = new Map();
  for (const line of source.split(/\r?\n/)) {
    if (!line.trim() || line.startsWith("#")) continue;
    const match = /^([a-z][a-z0-9-]*) = (\S.*)$/.exec(line);
    expect(match, `${example}/${locale}: unexpected line ${line}`).not.toBeNull();
    const [, key, value] = match;
    expect(result.has(key), `${example}/${locale}: duplicate key ${key}`).toBe(false);
    result.set(key, value);
  }
  return result;
}

/** The `{ $variables }` of a message, sorted. */
const variables = (message) =>
  [...message.matchAll(/\{\s*\$([a-z][a-z0-9-]*)\s*\}/g)].map((m) => m[1]).sort();

describe.each(EXAMPLES)("%s", (example) => {
  const english = messages(example, "en");

  describe.each(LOCALES.filter((l) => l !== "en"))("%s", (locale) => {
    const translated = messages(example, locale);

    it("has exactly the English message keys", () => {
      expect([...translated.keys()].sort()).toEqual([...english.keys()].sort());
    });

    it("keeps each message's variables and the names that are never translated", () => {
      for (const [key, value] of english) {
        const other = translated.get(key);
        expect(variables(other), `${locale}: ${key}`).toEqual(variables(value));
        for (const word of KEPT) {
          if (value.includes(word)) expect(other, `${locale}: ${key}`).toContain(word);
        }
      }
    });
  });
});
