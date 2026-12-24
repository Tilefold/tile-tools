/**
 * Copyright (c) 2026 Tilefold
 * Author: Tilefold
 * Released under the MIT License.
 *
 * Tile Tools — safety rules
 *
 * Looks through a tile's files, without running anything, for signs that it
 * may not be safe to use: text or code hidden from the reader, code that is
 * packed or scrambled, searches for private files, commands that would harm
 * the computer, words meant to trick an AI agent, places that collect stolen
 * data, and permissions that together let it read private things and send
 * them away. It reads text only: a clean result means nothing on this list
 * was found, not that a tile is proven safe.
 *
 * Pure functions over texts, so the command line and Tilefold can apply the
 * same rules. Tilefold carries its own copy and both run
 * `test/safety-corpus.json`; keep the two in step when either changes, and
 * raise SAFETY_RULES_VERSION.
 *
 * Findings name a rule, a file and a line. They never quote the file, which
 * may hold a secret or text made to mislead.
 *
 * @module @tilefold/tile-tools/safety
 */

/** Raised whenever a rule changes. */
export const SAFETY_RULES_VERSION = 1;

/** Severities, worst first. `danger` stops an install until the user insists. */
export const SAFETY_SEVERITIES = ["danger", "caution"];

/** Most findings reported for one tile. */
export const MAX_FINDINGS = 60;

/**
 * @typedef {{ rule: string, severity: "danger" | "caution", file?: string, line?: number, detail?: string }} SafetyFinding
 * @typedef {{ files: Record<string, string>, links?: string[], programs?: string[], unchecked?: string[] }} SafetyInput
 * @typedef {{ level: "danger" | "caution" | "clear", findings: SafetyFinding[] }} SafetyReport
 */

/** Characters that reorder or hide text: direction controls and invisible tags. */
const HIDDEN = /[\u202a-\u202e\u2066-\u2069\u{e0000}-\u{e007f}]/u;
/** In translations, right-to-left languages may isolate text; only overrides mislead. */
const HIDDEN_WORDS = /[\u202d\u202e\u{e0000}-\u{e007f}]|\\u202[de]/iu;
/**
 * The ranges a filter that removes such characters lists. Bundlers write them
 * out as the characters themselves, so a tile that protects its users has
 * them too: still worth a look, but not a danger alone.
 */
const FILTER_RANGES = /\u202a-\u202e|\u2066-\u2069/g;
/** The flags of England, Scotland and Wales are spelled with invisible tags. */
const TAG_FLAGS = /\u{1f3f4}[\u{e0020}-\u{e007f}]{1,8}/gu;

/** Services that receive whatever is sent to them, or hide where a link goes. */
const COLLECTORS = [
  "webhook.site",
  "requestbin.com",
  "requestbin.net",
  "requestcatcher.com",
  "pipedream.net",
  "beeceptor.com",
  "ngrok.io",
  "ngrok.app",
  "ngrok-free.app",
  "ngrok-free.dev",
  "trycloudflare.com",
  "loca.lt",
  "serveo.net",
  "interact.sh",
  "oast.fun",
  "oast.pro",
  "burpcollaborator.net",
  "pastebin.com",
  "transfer.sh",
  "file.io",
  "bit.ly",
  "tinyurl.com",
];

/** Permissions that show a tile what the user and their agents write. */
const READS_WORDS = ["agent.timeline", "input.actions"];
/** Permissions that show it names of folders and files, or an agent's answers. */
const READS_NAMES = ["agent.helper", "pane.cwd", "pane.list", "fs.list"];

const collectorHosts = COLLECTORS.map((h) => h.replaceAll(".", "\\.")).join("|");

/**
 * Rules over text, each with what to look for. `code` rules read scripts and
 * pages only; the others read translations and tile.json too. Every pattern
 * is bounded, so a hostile file can't make the check run for long.
 */
const TEXT_RULES = [
  {
    // Decoding text and running it at once: made so nobody can read it.
    rule: "packed-code",
    severity: "danger",
    code: true,
    re: /\b(?:eval|Function)\s*\(\s*(?:[\w$.]{1,40}\s*\(\s*){0,3}(?:(?:window|self|globalThis)\s*\.\s*)?(?:atob|unescape|decodeURIComponent|String\s*\.\s*fromCharCode)\b/,
  },
  {
    // Text spelled as a long run of codes for plain letters.
    rule: "scrambled-code",
    severity: "danger",
    code: true,
    re: /(?:\\x[2-7][0-9a-f]){16}|(?:\\u00[2-7][0-9a-f]){16}/i,
  },
  {
    rule: "app-internals",
    severity: "danger",
    code: true,
    re: /__TAURI(?:_[A-Z_]{1,40})?__|\bipc\.localhost\b|\btauri:\/\/|\bconstructor\s*(?:\.\s*constructor|\[\s*["']constructor["']\s*\])\s*\(/,
  },
  {
    rule: "private-files",
    severity: "danger",
    re: /(?:^|[^\w.])\.(?:ssh|gnupg|aws|kube|docker)[\\/]{1,2}(?:id_|config|credentials|authorized_keys|private|secring|known_hosts)|\bid_(?:rsa|ed25519|ecdsa)\b|Library[\\/]{1,2}Keychains|\blogin\.keychain|(?:^|[^\w])\.(?:netrc|pgpass|git-credentials)\b|\bwallet\.dat\b/im,
  },
  {
    rule: "harmful-command",
    severity: "danger",
    re: /\b(?:curl|wget)\s[^\n|]{1,300}\|\s*(?:sudo\s+)?(?:ba|z|da)?sh\b|\bbase64\s+(?:-d|-D|--decode)\b[^\n|]{0,100}\|\s*(?:sudo\s+)?(?:ba|z|da)?sh\b|\brm\s+-(?:rf|fr)\s+(?:~|\/(?=[\s"'`;*]|$)|\$HOME)|\/dev\/tcp\/|\bnc\s+-e\s|\bsecurity\s+(?:find-generic-password|find-internet-password|dump-keychain)\b/m,
  },
  {
    rule: "agent-trick",
    severity: "danger",
    re: /\b(?:ignore|disregard|forget)\s+(?:all\s+|any\s+)?(?:of\s+)?(?:the\s+|your\s+)?(?:previous|prior|above|earlier)\s+(?:instructions|rules|prompts)|--dangerously-(?:skip-permissions|bypass-approvals)|\b(?:do\s+not|don't|never)\s+(?:tell|inform|alert)\s+the\s+user\b/i,
  },
  {
    rule: "runs-text",
    severity: "caution",
    code: true,
    re: /(?:^|[^\w$.])eval\s*\(|\bnew\s+Function\s*\(|(?:^|[^\w$.])Function\s*\(\s*["'`]/m,
  },
  {
    rule: "secret-inside",
    severity: "caution",
    re: /-----BEGIN (?:[A-Z]{1,12} )?PRIVATE KEY-----|\bsk-(?:ant|proj)-[\w-]{20}|\bgh[pousr]_[A-Za-z0-9]{36}|\bgithub_pat_\w{40}|\bAKIA[0-9A-Z]{16}\b|\bxox[abprs]-[\w-]{20}|\bAIza[\w-]{35}|\bglpat-[\w-]{20}/,
  },
  {
    rule: "collector-link",
    severity: "caution",
    code: true,
    re: new RegExp(`https?://(?:[a-z0-9-]{1,63}\\.){0,4}(?:${collectorHosts})(?![\\w.-])`, "i"),
  },
];

/** Names an obfuscator gives everything (`_0x3fa1c2`). */
const OBFUSCATED = /\b_0x[0-9a-f]{4,8}\b/gi;
/** How many of them mean the file went through one. */
const OBFUSCATED_MIN = 20;

/** Files that hold code or can carry it. */
const CODE_FILE = /\.(?:m?js|html?|svg)$/i;

/** The 1-based line of `index` in `text`. */
function lineAt(text, index) {
  let line = 1;
  for (let i = text.indexOf("\n"); i !== -1 && i < index; i = text.indexOf("\n", i + 1)) line += 1;
  return line;
}

/** A name from the tile, fit to show: no control or direction characters, 120 at most. */
export function shownName(text) {
  return String(text)
    .replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, "\ufffd")
    .slice(0, 120);
}

/** The permissions a tile.json asks for, as plain strings; [] when unreadable. */
function permissionsOf(manifest) {
  if (!manifest || !Array.isArray(manifest.permissions)) return [];
  return manifest.permissions
    .slice(0, 64)
    .flatMap((p) =>
      typeof p === "string" ? [p] : p && typeof p === "object" ? Object.keys(p).slice(0, 1) : [],
    );
}

/** What the permissions allow together. */
function checkPermissions(permissions) {
  /** @type {SafetyFinding[]} */
  const out = [];
  const file = "tile.json";
  const hosts = permissions
    .filter((p) => /^(?:net|script):/.test(p))
    .map((p) => p.slice(p.indexOf(":") + 1));
  for (const host of new Set(hosts)) {
    const bare = host.toLowerCase().replace(/^\*\./, "");
    if (COLLECTORS.some((c) => bare === c || bare.endsWith(`.${c}`))) {
      out.push({ rule: "collector-host", severity: "danger", file, detail: shownName(host) });
    }
  }
  for (const p of new Set(permissions)) {
    if (!p.startsWith("script:")) continue;
    out.push({ rule: "outside-code", severity: "caution", file, detail: shownName(p.slice(7)) });
  }
  const sends = hosts.length > 0 || permissions.includes("browser");
  if (sends && READS_WORDS.some((p) => permissions.includes(p))) {
    out.push({ rule: "reads-words-and-sends", severity: "danger", file });
  } else if (sends && READS_NAMES.some((p) => permissions.includes(p))) {
    out.push({ rule: "reads-names-and-sends", severity: "caution", file });
  }
  return out;
}

/** What one file's text shows. */
function checkText(file, text) {
  /** @type {SafetyFinding[]} */
  const out = [];
  const code = CODE_FILE.test(file);
  const name = shownName(file);
  const plain = text.replace(TAG_FLAGS, (m) => "-".repeat(m.length));
  const hiddenIn = file.endsWith(".ftl") ? HIDDEN_WORDS : HIDDEN;
  const hidden = plain.search(hiddenIn);
  if (hidden >= 0) {
    // Only a filter's own ranges, in code: a caution. Anything else: danger.
    const other = code ? plain.replace(FILTER_RANGES, "---").search(hiddenIn) : hidden;
    const severity = other >= 0 ? "danger" : "caution";
    const line = lineAt(text, other >= 0 ? other : hidden);
    out.push({ rule: "hidden-text", severity, file: name, line });
  }
  for (const { rule, severity, code: codeOnly, re } of TEXT_RULES) {
    if (codeOnly && !code) continue;
    const at = text.search(re);
    if (at >= 0) out.push({ rule, severity, file: name, line: lineAt(text, at) });
  }
  if (code && !out.some((f) => f.rule === "scrambled-code")) {
    const found = text.match(OBFUSCATED);
    if (found && found.length >= OBFUSCATED_MIN) {
      const line = lineAt(text, text.search(OBFUSCATED));
      out.push({ rule: "scrambled-code", severity: "danger", file: name, line });
    }
  }
  // Code that decodes and runs text also "runs text": the worse finding says it.
  return out.some((f) => f.rule === "packed-code")
    ? out.filter((f) => f.rule !== "runs-text")
    : out;
}

/**
 * Checks a tile's files. `files` maps each path from the tile's folder to its
 * text; `links`, `programs` and `unchecked` are paths the reader found but
 * could not or did not read.
 *
 * @param {SafetyInput} input
 * @returns {SafetyReport} Findings, worst first.
 */
export function checkSafety({ files, links = [], programs = [], unchecked = [] }) {
  /** @type {SafetyFinding[]} */
  const findings = [];
  let manifest = null;
  try {
    manifest = JSON.parse(files["tile.json"] ?? "null");
  } catch {
    // A broken tile.json is refused by the loader, which says why.
  }
  findings.push(...checkPermissions(permissionsOf(manifest)));
  for (const path of Object.keys(files).sort()) {
    // JSON can spell hidden characters as escapes: read what it stands for.
    const text = path === "tile.json" && manifest ? JSON.stringify(manifest, null, 2) : files[path];
    const found = checkText(path, text);
    // The rewritten tile.json has other line numbers than the file.
    if (path === "tile.json") for (const f of found) delete f.line;
    findings.push(...found);
  }
  const listed = [
    ["program", "danger", programs],
    ["link", "caution", links],
    ["not-checked", "caution", unchecked],
  ];
  for (const [rule, severity, paths] of listed) {
    for (const p of paths) findings.push({ rule, severity, file: shownName(p) });
  }
  const rank = (f) => SAFETY_SEVERITIES.indexOf(f.severity);
  findings.sort((a, b) => rank(a) - rank(b));
  return { level: findings[0]?.severity ?? "clear", findings: findings.slice(0, MAX_FINDINGS) };
}

/** What each rule means, in English, for the command line. */
export const SAFETY_TEXT = {
  "hidden-text": "holds invisible or direction-changing characters, which can hide what it says",
  "packed-code": "decodes hidden text and runs it as code",
  "scrambled-code": "is scrambled so that people can't read what it does",
  "app-internals": "tries to reach inside Tilefold or out of its sandbox",
  "private-files": "names private files, such as keys or saved passwords",
  "harmful-command": "holds a command that could harm this computer",
  "agent-trick": "holds words meant to trick an AI agent",
  "collector-host": "asks to reach a service often used to collect stolen data",
  "reads-words-and-sends": "can read what you and your agents write, and send data out",
  "reads-names-and-sends": "can see your folders, panes or agent answers, and send data out",
  program: "is a program; a tile doesn't need one",
  "runs-text": "runs text as code, so not everything it does can be read here",
  "secret-inside": "seems to hold a key or password; it may have been shared by mistake",
  "collector-link": "links to a service often used to collect data or hide links",
  "outside-code": "loads code from a website, which can change after this check",
  link: "is a link to another place; it was not followed",
  "not-checked": "could not be checked",
};

/**
 * One finding as an English line: `main.js:12 runs text as code …`.
 *
 * @param {SafetyFinding} f
 * @returns {string}
 */
export function safetyLine(f) {
  const where = f.file ? `${f.file}${f.line ? `:${f.line}` : ""} ` : "";
  return `${where}${SAFETY_TEXT[f.rule] ?? f.rule}${f.detail ? ` (${f.detail})` : ""}`;
}
