/**
 * Copyright (c) 2026 Tilefold
 * Author: Tilefold
 * Released under the MIT License.
 *
 * Quiz page — keys
 *
 * What a key press on the card does, so the quiz works without the mouse:
 * on the list of quizzes, 1–9 open that quiz; in a quiz, 1–9 or A–I pick
 * that choice while the question is open, Enter goes on once it's answered
 * (or starts over at the end); ← looks back at the question before, → goes
 * forward again and Enter returns to the user's own place (the arrows
 * swap in a right-to-left language); Escape closes the card.
 * Keys typed with Ctrl, Alt or ⌘ are left alone. Pure: no page calls.
 *
 * Modified 2026-12-21 (looking back): the arrows, and Enter while looking back.
 */

/**
 * The message a key sends to the tile, or null for none.
 *
 * @param {{ key: string, ctrlKey?: boolean, altKey?: boolean, metaKey?: boolean }} e
 * @param {any} view the view last drawn, or null before the first
 * @param {boolean} [rtl] the page reads right to left
 * @returns {{ type: string, choice?: number } | null}
 */
export function keyAction(e, view, rtl = false) {
  if (!e || e.ctrlKey || e.altKey || e.metaKey) return null;
  if (e.key === "Escape") return { type: "close" };
  if (!view) return null;
  if (view.screen === "list") {
    const n = /^[1-9]$/.test(String(e.key)) ? Number(e.key) - 1 : -1;
    const quiz = Array.isArray(view.quizzes) ? view.quizzes[n] : undefined;
    return quiz ? { type: "open-quiz", id: quiz.id } : null;
  }
  const nav = view.nav || {};
  if (e.key === (rtl ? "ArrowRight" : "ArrowLeft"))
    return nav.previous ? { type: "previous" } : null;
  if (e.key === (rtl ? "ArrowLeft" : "ArrowRight")) return nav.forward ? { type: "forward" } : null;
  if (nav.current) return e.key === "Enter" ? { type: "current" } : null;
  if (view.done) return e.key === "Enter" ? { type: "again" } : null;
  if (view.picked !== null && view.picked !== undefined) {
    return e.key === "Enter" ? { type: "next" } : null;
  }
  const count = Array.isArray(view.choices) ? view.choices.length : 0;
  const key = String(e.key);
  let choice = -1;
  if (/^[1-9]$/.test(key)) choice = Number(key) - 1;
  else if (/^[a-i]$/i.test(key)) choice = key.toUpperCase().charCodeAt(0) - 65;
  return choice >= 0 && choice < count ? { type: "pick", choice } : null;
}
