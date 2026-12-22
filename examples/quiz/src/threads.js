/**
 * Copyright (c) 2026 Tilefold
 * Author: Tilefold
 * Released under the MIT License.
 *
 * Quiz — the saved tutor conversations
 *
 * Every question the learner asks the tutor and every answer, kept with
 * the quiz question it belongs to: one thread per question, one record
 * per quiz in the tile's own store (`threads:<quiz id>`). Pure: the caller
 * reads and writes the record.
 *
 * - An exchange is `{ q, ask, answer, who, at, after }`: the question's
 *   index, what was asked, the answer, who answered (a name as shown),
 *   when, and whether the learner had answered the question by then.
 * - Exchanges from after answering may give the answer away, so on a
 *   retake, until the learner answers again, a thread shows (and sends)
 *   only those from before (`threadOf` with `answered` false).
 * - Clearing only marks exchanges removed (`removed: <time>`); they can be
 *   brought back, the last clearing first. Nothing is erased by the user.
 * - To keep the record small, a thread keeps at most THREAD_LIMITS.question
 *   exchanges and a quiz THREAD_LIMITS.quiz: past that the oldest goes,
 *   removed ones before kept ones.
 * - Every read is checked: a damaged record reads as empty, and each text
 *   is cleaned and cut to its limit again.
 * - For a follow-up, the thread's last few exchanges go along as context
 *   (`context`), cut short, so a question like "what about B?" makes sense.
 */
import { TUTOR_LIMITS, clean } from "./tutor.js";

/** The store key of a quiz's threads. */
export const threadsKey = (quizId) => `threads:${quizId}`;

/** How many exchanges are kept. */
export const THREAD_LIMITS = Object.freeze({ question: 20, quiz: 200, context: 6 });

/** How long a past answer may be when it goes along as context. */
const CONTEXT_ANSWER = 800;

/** An empty record. */
export const NO_THREADS = Object.freeze({ v: 1, items: Object.freeze([]) });

/** One exchange read back, checked; null when it doesn't hold. */
function readItem(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const q = Number.isInteger(raw.q) && raw.q >= 0 && raw.q < 1000 ? raw.q : null;
  const ask = clean(raw.ask, TUTOR_LIMITS.ask);
  const answer = clean(raw.answer, TUTOR_LIMITS.answer);
  if (q === null || !ask || !answer) return null;
  const at = Number.isFinite(raw.at) ? raw.at : 0;
  const item = {
    q,
    ask,
    answer,
    who: clean(raw.who, TUTOR_LIMITS.name),
    at,
    after: raw.after === true,
  };
  if (Number.isFinite(raw.removed)) item.removed = raw.removed;
  return item;
}

/** A quiz's record read back from the store, checked. */
export function readThreads(raw) {
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.items)) return NO_THREADS;
  const items = raw.items.map(readItem).filter(Boolean).slice(-THREAD_LIMITS.quiz);
  return { v: 1, items };
}

/** Drops the oldest exchanges past `max` among those `pick` selects, removed ones first. */
function trim(items, pick, max) {
  const chosen = items.filter(pick);
  let over = chosen.length - max;
  if (over <= 0) return items;
  const gone = new Set();
  for (const pass of [(x) => x.removed !== undefined, () => true]) {
    for (const x of chosen) {
      if (over <= 0) break;
      if (!gone.has(x) && pass(x)) {
        gone.add(x);
        over--;
      }
    }
  }
  return items.filter((x) => !gone.has(x));
}

/** The record with an exchange added to question `q`, within the limits. */
export function addExchange(record, q, e) {
  const item = readItem({ q, ...e });
  if (!item) return record;
  let items = [...record.items, item];
  items = trim(items, (x) => x.q === q, THREAD_LIMITS.question);
  items = trim(items, () => true, THREAD_LIMITS.quiz);
  return { v: 1, items };
}

/**
 * Question `q`'s thread, oldest first, without removed exchanges; until
 * the learner has `answered` it in this attempt, without those asked after
 * answering, which may give the answer away.
 */
export const threadOf = (record, q, answered = true) =>
  record.items.filter((x) => x.q === q && x.removed === undefined && (answered || !x.after));

/** How many exchanges a quiz keeps, and how many questions have a thread. */
export function countOf(record) {
  const kept = record.items.filter((x) => x.removed === undefined);
  return { exchanges: kept.length, questions: new Set(kept.map((x) => x.q)).size };
}

/** The record with question `q`'s thread (or every thread, `q` null) marked removed at `now`. */
export function clearThreads(record, q, now) {
  let n = 0;
  const items = record.items.map((x) => {
    if (x.removed !== undefined || (q !== null && x.q !== q)) return x;
    n++;
    return { ...x, removed: now };
  });
  return { record: n ? { v: 1, items } : record, cleared: n };
}

/**
 * The record with the last clearing undone, for question `q` (or the
 * whole quiz, `q` null): the exchanges removed at the latest time come
 * back.
 */
export function restoreThreads(record, q) {
  const inScope = (x) => x.removed !== undefined && (q === null || x.q === q);
  const last = Math.max(-Infinity, ...record.items.filter(inScope).map((x) => x.removed));
  if (!Number.isFinite(last)) return { record, restored: 0 };
  let n = 0;
  const items = record.items.map((x) => {
    if (!inScope(x) || x.removed !== last) return x;
    n++;
    const { removed: _, ...kept } = x;
    return kept;
  });
  return { record: { v: 1, items }, restored: n };
}

/** True when question `q` (or the quiz, `q` null) has a clearing that can be undone. */
export const canRestore = (record, q) =>
  record.items.some((x) => x.removed !== undefined && (q === null || x.q === q));

/** The last few exchanges of a thread, cut short, to go along with a follow-up. */
export const context = (thread) =>
  thread.slice(-THREAD_LIMITS.context).map((x) => ({
    ask: x.ask,
    answer: clean(x.answer, CONTEXT_ANSWER),
  }));
