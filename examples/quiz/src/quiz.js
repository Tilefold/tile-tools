/**
 * Copyright (c) 2026 Tilefold
 * Author: Tilefold
 * Released under the MIT License.
 *
 * Quiz — where the user is in the quiz
 *
 * The quiz's state, shared by both ways of showing it (the floating card
 * and the panel): which question is up, the choice picked for it (null
 * until one is), how many were right so far, and whether the quiz is over.
 * Every change returns a new state; a step that doesn't apply (picking
 * twice, moving on before picking) returns the state unchanged, so a
 * double click or a stale message from the page can't skip a question.
 *
 * The state is saved after each step, so closing the quiz, or restarting
 * Tilefold, resumes where the user left off. Pure: no Tilefold calls.
 *
 * Modified 2026-12-21 (looking back): the state keeps every pick
 *   (`picks`), and `previous`, `forward` and `stateAt` show an answered
 *   question again without changing the state. Progress saved before this
 *   has no earlier picks: those read as null, which means not known.
 */

/**
 * @typedef {{ index: number, picked: number | null, score: number, done: boolean, total: number, picks: Array<number | null>, past?: boolean }} QuizState
 */

/** A quiz of `total` questions, at the first one. */
export function startQuiz(total) {
  return { index: 0, picked: null, score: 0, done: false, total, picks: Array(total).fill(null) };
}

/** Whether a number is a whole number in [min, max]. */
const within = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;

/**
 * A saved state checked against a quiz of `total` questions, or a fresh
 * quiz when nothing usable was saved (nothing yet, a damaged value, or a
 * quiz whose length changed since).
 *
 * @param {unknown} value
 * @param {number} total
 * @returns {QuizState}
 */
export function restoreQuiz(value, total) {
  const s = /** @type {any} */ (value);
  const ok =
    s &&
    typeof s === "object" &&
    s.total === total &&
    within(s.index, 0, Math.max(0, total - 1)) &&
    within(s.score, 0, total) &&
    (s.picked === null || within(s.picked, 0, 63)) &&
    typeof s.done === "boolean";
  if (!ok) return startQuiz(total);
  const picks = Array.from({ length: total }, (_, i) => {
    if (i === s.index) return s.picked;
    const p = Array.isArray(s.picks) && i < s.index ? s.picks[i] : null;
    return within(p, 0, 63) ? p : null;
  });
  return { index: s.index, picked: s.picked, score: s.score, done: s.done, total, picks };
}

/**
 * Picks `choice` for the current question. Returns the new state and
 * whether the choice was right (`correct` is null when nothing changed).
 *
 * @param {QuizState} state
 * @param {readonly { choices: string[], answer: number }[]} questions
 * @param {number} choice
 * @returns {{ state: QuizState, correct: boolean | null }}
 */
export function pickChoice(state, questions, choice) {
  const q = questions[state.index];
  if (state.done || state.picked !== null || !q || !within(choice, 0, q.choices.length - 1)) {
    return { state, correct: null };
  }
  const correct = choice === q.answer;
  const picks = state.picks.map((p, i) => (i === state.index ? choice : p));
  const score = state.score + (correct ? 1 : 0);
  return { state: { ...state, picked: choice, score, picks }, correct };
}

/**
 * Moves on from an answered question: to the next one, or to the end of
 * the quiz after the last. Unchanged until the current one is answered.
 *
 * @param {QuizState} state
 * @returns {QuizState}
 */
export function nextQuestion(state) {
  if (state.done || state.picked === null) return state;
  if (state.index + 1 >= state.total) return { ...state, done: true };
  return { ...state, index: state.index + 1, picked: null };
}

/**
 * The question before the one shown, where `at` is the question looked
 * back at (null: the user's own place). Every question before the user's
 * place is answered; from the score, the last one comes first. Unchanged
 * at the first question.
 *
 * @param {QuizState} state
 * @param {number | null} at
 * @returns {number | null}
 */
export function previous(state, at) {
  const from = at ?? (state.done ? state.total : state.index);
  return from > 0 ? from - 1 : at;
}

/** The question after the one looked back at; null once that is the user's own place. */
export function forward(state, at) {
  if (at === null) return null;
  return at + 1 < (state.done ? state.total : state.index) ? at + 1 : null;
}

/** The state to show: the user's own, or question `at` as they answered it (`past`). */
export const stateAt = (state, at) =>
  at === null ? state : { ...state, index: at, picked: state.picks[at], done: false, past: true };

/** Whether the question shown has been answered (looked back at, its pick may not be known). */
export const isAnswered = (state) => state.picked !== null || state.past === true;

/** Whether question `i` has been answered in this attempt. */
export const answeredAt = (state, i) =>
  state.done || i < state.index || (i === state.index && state.picked !== null);
