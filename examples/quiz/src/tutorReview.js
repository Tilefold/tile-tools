/**
 * Copyright (c) 2026 Tilefold
 * Author: Tilefold
 * Released under the MIT License.
 *
 * Quiz — "Your questions": every saved tutor conversation of a quiz
 *
 * The review the card shows after a quiz: each question the learner asked
 * about (its number and text), with every exchange kept for it, and Clear
 * all / Bring back. Pure: no Tilefold calls.
 */
import { canRestore, threadOf } from "./threads.js";

/**
 * Exchanges as the card shows them: what was asked, who answered, the answer.
 *
 * @param {Array<{ ask: string, who: string, answer: string }>} thread
 * @param {(key: string, args?: object) => string} t
 */
export const shownThread = (thread, t) =>
  thread.map((x) => ({
    ask: x.ask,
    from: t("tutor-from", { who: x.who || t("tutor-tutor") }),
    answer: x.answer,
  }));

/**
 * The review screen's view of `quiz`'s threads in `record`.
 *
 * @param {any} quiz
 * @param {import("./threads.js").NO_THREADS} record
 * @param {(key: string, args?: object) => string} t
 */
export function reviewView(quiz, record, t) {
  const say = (text) => (quiz?.builtin ? t(text) : text);
  const items = [];
  (quiz?.questions ?? []).forEach((q, i) => {
    const thread = threadOf(record, i, true);
    if (!thread.length) return;
    items.push({
      question: t("tutor-review-question", { n: i + 1, question: say(q.text) }),
      exchanges: shownThread(thread, t),
    });
  });
  return {
    screen: "review",
    title: t("tutor-review-title", { quiz: say(quiz?.title ?? "") }),
    items,
    empty: items.length ? "" : t("tutor-review-empty"),
    back: t("tutor-review-back"),
    clearAll: items.length ? t("tutor-clear-all") : "",
    restoreAll: canRestore(record, null) ? t("tutor-restore-all") : "",
  };
}
