/**
 * Copyright (c) 2026 Tilefold
 * Author: Tilefold
 * Released under the MIT License.
 *
 * Quiz — taking a quiz, and looking back
 *
 * Holds the library's index, the quiz being taken, where the user is in
 * it, and the earlier question they look back at, if any. Each step saves
 * what changed and shows it (`render`). Looking back never changes the
 * quiz: while an earlier question shows, picks and Next are ignored, so an
 * old answer and the score stay as they were. Where the user looks isn't
 * kept: opening the quiz again shows the question they are on. Taken out
 * of run.js.
 *
 * Recorded: `answered`, `finished`, `restarted` and `looked-back` (which
 * quiz and question), never any text.
 */
import { BUILTIN_ID, visible, withBest, withBuiltin } from "./library.js";
import { forward, nextQuestion, pickChoice, previous, startQuiz, stateAt } from "./quiz.js";

/**
 * @param {{
 *   store: ReturnType<import("./store.js").createStore>,
 *   tutor: { reset: () => void, load: () => Promise<void> },
 *   render: () => Promise<void>,
 *   audit: (action: string, details: object) => void,
 * }} o
 */
export function createTaking({ store, tutor, render, audit }) {
  /** The library's index, the built-in quiz included. */
  let index = [];
  /** The quiz being taken and where the user is in it, or null on the list. */
  let quiz = null;
  let state = null;
  /** The earlier question looked back at, or null for the one the user is on. */
  let at = null;

  const loadIndex = async () => {
    index = withBuiltin(await store.index());
  };
  const saveIndex = async (next) => {
    index = next;
    await store.saveIndex(next);
  };

  /** Takes the quiz `id`, at its saved progress; the list when it's gone. */
  const select = async (id) => {
    const entry = visible(index).find((e) => e.id === id);
    const q = entry ? await store.quiz(id) : null;
    const saved = q ? await store.progress(id, q.questions.length) : null;
    tutor.reset();
    quiz = q;
    state = saved;
    at = null;
    await tutor.load();
    await store.saveCurrent(q ? id : null);
    return !!q;
  };

  /** Saves the quiz's new state and shows it. */
  const update = async (next) => {
    if (!quiz || next === state) return;
    if (next.index !== state?.index || next.done !== state?.done || at !== null) tutor.reset();
    state = next;
    at = null;
    await store.saveProgress(quiz.id, state);
    await render();
  };

  /** Shows question `to` again (null: the one the user is on). */
  const look = async (to) => {
    if (!quiz || to === at) return;
    tutor.reset();
    at = to;
    if (to !== null) audit("looked-back", { quiz: quiz.id, question: to + 1 });
    await render();
  };

  return {
    index: () => index,
    quiz: () => quiz,
    /** What shows: the user's own place, or the question looked back at. */
    shown: () => (quiz ? { quiz, state: stateAt(state, at) } : null),
    /** How far the user is, whatever question shows. */
    progress: () => state,
    loadIndex,
    saveIndex,
    select,

    /** Leaves the quiz for the list. */
    async leave() {
      await loadIndex();
      tutor.reset();
      quiz = null;
      state = null;
      at = null;
      await store.saveCurrent(null);
    },

    /** Starts the quiz over (the built-in one from the list); false without a quiz. */
    async restart() {
      if (!quiz) await select(BUILTIN_ID);
      if (!quiz) return false;
      await update(startQuiz(quiz.questions.length));
      audit("restarted", { quiz: quiz.id });
      return true;
    },

    /** The user picked choice `i` for the question they are on. */
    async pick(i) {
      if (!quiz || at !== null) return;
      const n = state.index + 1;
      const { state: next, correct } = pickChoice(state, quiz.questions, i);
      if (correct === null) return;
      await update(next);
      audit("answered", { quiz: quiz.id, question: n, correct });
    },

    /** The user moved on from an answered question. */
    async next() {
      if (!quiz || at !== null) return;
      const after = nextQuestion(state);
      // Nothing to do (not answered yet, or already over): nothing to record.
      if (after === state) return;
      if (after.done) await saveIndex(withBest(index, quiz.id, after.score));
      await update(after);
      if (after.done) audit("finished", { quiz: quiz.id, score: after.score, total: after.total });
    },

    /** Looks at the question before the one shown, the one after it, or stops looking back. */
    previous: () => look(quiz ? previous(state, at) : null),
    forward: () => look(quiz ? forward(state, at) : null),
    current: () => look(null),
  };
}
