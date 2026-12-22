/**
 * Copyright (c) 2026 Tilefold
 * Author: Tilefold
 * Released under the MIT License.
 *
 * Quiz — the tutor: asking, and showing the answer
 *
 * The learner types a question under the quiz question (on the card or the
 * docked page) and the tile asks:
 *
 * - `@name …` goes to the AI agent in the pane named `name`, on Tilefold's
 *   ask card (`tf.agent.ask` with `to`, permission `agent.ask.to`, Tilefold
 *   0.1.72): the card says who it goes to and the learner sends it with
 *   Return. Only where Tilefold says it can name agents (`tf.agent.askTo`);
 *   an older Tilefold would send it to the pane the learner works in.
 * - Otherwise, by the "Who answers" setting: Claude with the user's own
 *   Anthropic key (`tf.ai.ask`; Tilefold shows the question first), and
 *   without a key the tile's own tutor agent in a background tab
 *   (`tf.agent.helper`), which never interrupts the learner's agents; or
 *   always the tutor agent; or nobody (no Ask box).
 *
 * Claude's answer comes straight back. An agent hands its answer back with
 * the `tutor-answer` command and the one-time id it was given; only the
 * question still awaited takes it, within ten minutes, and moving to
 * another question drops it. While an agent's answer is awaited, agents
 * can't remove quizzes (`waiting`), so a tricked tutor can't empty the
 * list while the learner waits.
 *
 * Recorded in the tile's log: `tutor-asked` (who: claude, tutor or named,
 * and whether the learner had answered) and `tutor-answered` (who and the
 * answer's length), never the question or the answer.
 *
 * Modified 2026-12-21 (saved conversations): with "Keep your questions
 *   and answers" on (the default), every exchange is saved with its quiz
 *   question (threads.js, in the tile's store) and shows again under it;
 *   a follow-up carries the thread's last exchanges as context. Clear and
 *   Bring back per question; "Your questions" after a quiz reviews every
 *   thread, with Clear all and Bring back. Recorded: `tutor-cleared`,
 *   `tutor-restored` (scope and count) and `tutor-reviewed`, never text.
 * Modified 2026-12-21 (looking back): an answered question can be asked
 *   about again. An answer always goes to the question it was asked about:
 *   Claude's is kept there when the learner has moved on. Each quiz's
 *   threads are read before anything is added to them. During a quiz the
 *   review lists only questions already answered, without Clear all.
 */
import { isAnswered } from "./quiz.js";
import {
  addExchange,
  canRestore,
  clearThreads,
  context,
  readThreads,
  restoreThreads,
  threadOf,
  threadsKey,
  NO_THREADS,
} from "./threads.js";
import { reviewView, shownThread } from "./tutorReview.js";
import { savesThreads, tutorAgent, tutorMode } from "./tutorSettings.js";
import {
  TUTOR_LIMITS,
  TUTOR_WAIT_MS,
  agentQuestion,
  clean,
  newRequestId,
  readAt,
  readTutorAnswer,
  tutorMessage,
  tutorRules,
} from "./tutor.js";

/**
 * @param {any} tf
 * @param {{
 *   current: () => { quiz: any, state: any } | null,
 *   progress: () => import("./quiz.js").QuizState | null,
 *   render: () => Promise<void>,
 *   audit: (action: string, details: object) => void,
 *   now?: () => number,
 * }} o
 */
export function createTutor(tf, o) {
  const now = o.now ?? Date.now;
  /** What the card shows: the question asked, who answers, and how it stands. */
  let status = "idle";
  let asked = "";
  let who = "";
  let answer = "";
  let note = "";
  /** The agent's answer awaited: its id and when it was asked; null when none. */
  let awaited = null;
  /** The panes' names, for `@` (empty without `pane.list`). */
  let names = [];
  /** The saved threads of `recordOf`'s quiz. */
  let record = NO_THREADS;
  let recordOf = null;
  /** Reading them, so nothing is added (and saved) before they are read. */
  let reading = Promise.resolve();
  /** Counts questions asked and moves, to tell an answer that comes after either. */
  let turn = 0;
  /** The last exchange, when threads aren't kept: `{ quiz, q, ask, who, answer, after }` or null. */
  let last = null;
  /** The review of every thread shows instead of the quiz. */
  let reviewing = false;

  const canHelper = () => typeof tf.agent?.helper === "function";
  const canName = () => tf.agent?.askTo === true && typeof tf.agent?.ask === "function";
  const canClaude = () => typeof tf.ai?.ask === "function";
  const on = () => tutorMode(tf.settings) !== "off" && (canClaude() || canHelper() || canName());

  /** Reads the panes' names again, where the tile may. */
  const loadNames = async () => {
    if (typeof tf.pane?.list !== "function") return;
    try {
      const panes = await tf.pane.list();
      names = [
        ...new Set(
          (panes || []).map((p) => p && p.name).filter((n) => typeof n === "string" && n.trim()),
        ),
      ]
        .map((n) => n.trim())
        .slice(0, 50);
    } catch {
      names = [];
    }
  };

  /** Shows `next` and draws it. */
  const set = async (next) => {
    ({ status = status, asked = asked, who = who, answer = answer, note = note } = next);
    await o.render();
  };

  /** Reads the current quiz's saved threads, once per quiz. */
  const loadRecord = () => {
    const id = o.current()?.quiz?.id ?? null;
    if (id === recordOf) return reading;
    recordOf = id;
    record = NO_THREADS;
    const read = async () => {
      if (!id || typeof tf.store?.get !== "function") return;
      try {
        const saved = readThreads(await tf.store.get(threadsKey(id)));
        if (recordOf === id) record = saved;
      } catch {
        // Not read: nothing may be saved over them, and the next use tries again.
        if (recordOf === id) recordOf = null;
      }
    };
    reading = read();
    return reading;
  };

  /** Saves the current quiz's threads; a failed save only costs this exchange. */
  const saveRecord = async () => {
    if (!recordOf || typeof tf.store?.set !== "function") return;
    try {
      await tf.store.set(threadsKey(recordOf), record);
    } catch {
      // Kept in memory for now; the next save tries again.
    }
  };

  /** The question in front of the learner: its index and whether they answered it. */
  const where = () => {
    const c = o.current();
    if (!c || !c.quiz || !c.state || c.state.done) return null;
    return { quiz: c.quiz.id, q: c.state.index, answered: isAnswered(c.state) };
  };

  /** The thread shown under the question in front of the learner. */
  const shown = () => {
    const w = where();
    if (!w) return [];
    if (savesThreads(tf.settings) && recordOf === w.quiz) {
      return threadOf(record, w.q, w.answered);
    }
    const here = last && last.quiz === w.quiz && last.q === w.q;
    return here && (w.answered || !last.after) ? [last] : [];
  };

  /** Keeps an answered exchange with the question it was asked about (`e.place`). */
  const keep = async (e) => {
    const { quiz, q } = e.place;
    const item = { ask: e.ask, who: e.who, answer: e.answer, at: now(), after: e.place.answered };
    if (savesThreads(tf.settings)) {
      await loadRecord();
      if (recordOf === quiz) {
        record = addExchange(record, q, item);
        await saveRecord();
      }
    }
    last = { quiz, q, ...item };
  };

  /** The review: every thread once the quiz is over, else those of answered questions. */
  const reviewed = () => {
    const c = o.current();
    const mine = c && recordOf === c.quiz.id ? record : NO_THREADS;
    return reviewView(c?.quiz, mine, tf.t, o.progress());
  };
  /** Clearing or bringing back a whole quiz waits until it is over: the review shows it all then. */
  const over = () => !!o.progress()?.done;

  /** What the learner sees about the question in front of them, for the quiz's own text. */
  const question = () => {
    const c = o.current();
    if (!c || !c.quiz || !c.state || c.state.done) return null;
    const q = c.quiz.questions[c.state.index];
    const say = (text) => (c.quiz.builtin ? tf.t(text) : text);
    return {
      title: say(c.quiz.title),
      question: say(q.text),
      choices: q.choices,
      picked: c.state.picked,
      answered: isAnswered(c.state),
      answer: q.answer,
      why: say(q.why),
    };
  };

  /** The learner's language, as its name, for whoever answers. */
  const language = () => tf.t("ai-language");

  /** Asks Claude; falls back to the tutor agent without a key. */
  const askClaude = async (q, ask) => {
    const place = where();
    const mine = turn;
    await set({ status: "asking", who: tf.t("tutor-claude"), answer: "", note: "" });
    try {
      const res = await tf.ai.ask({
        system: tutorRules(q.answered, language()),
        messages: [{ role: "user", content: tutorMessage(q, ask, context(shown())) }],
        maxTokens: 600,
        model: "fast",
      });
      const text = clean(String(res?.text ?? ""), TUTOR_LIMITS.answer);
      if (!text) throw new Error("no answer");
      o.audit("tutor-answered", { who: "claude", length: text.length });
      await keep({ ask, who: tf.t("tutor-claude"), answer: text, place });
      // Moved on meanwhile: kept with its question, and shown there.
      if (mine !== turn) return o.render();
      return set({ status: "answered", answer: text });
    } catch (err) {
      if (mine !== turn) return undefined;
      const name = err && err.name;
      if (name === "AiDeclinedError") return set({ status: "idle", note: tf.t("tutor-not-sent") });
      if ((name === "AiNotSetUpError" || name === "NotSupportedError") && canHelper()) {
        return askTutor(q, ask);
      }
      if (name === "AiNotSetUpError") return set({ status: "failed", note: tf.t("tutor-no-key") });
      return set({ status: "failed", note: tf.t("tutor-failed") });
    }
  };

  /** Asks the tile's own tutor agent; its answer comes back with `tutor-answer`. */
  const askTutor = async (q, ask) => {
    const id = newRequestId();
    awaited = { id, at: now(), ask, place: where() };
    const agent = tutorAgent(tf.settings);
    await set({ status: "waiting", who: tf.t("tutor-tutor"), answer: "", note: "" });
    try {
      const res = await tf.agent.helper({
        agent,
        question: agentQuestion(q, ask, { id, language: language(), earlier: context(shown()) }),
        about: tf.t("tutor-about"),
      });
      // Answered already, or the learner moved on: nothing to say about it.
      if (awaited?.id !== id) return undefined;
      if (res && res.sent) {
        if (typeof res.name === "string" && res.name.trim()) await set({ who: res.name.trim() });
        return undefined;
      }
      awaited = null;
      const why = res && res.why;
      const key =
        why === "busy"
          ? "tutor-helper-busy"
          : why === "you-are-typing"
            ? "tutor-helper-typing"
            : "tutor-helper-not-started";
      return set({ status: "failed", note: tf.t(key) });
    } catch (err) {
      if (awaited?.id !== id) return undefined;
      awaited = null;
      const key =
        err && err.name === "PermissionDeniedError" ? "tutor-not-allowed" : "tutor-failed";
      return set({ status: "failed", note: tf.t(key) });
    }
  };

  /** Asks the agent named `to`, on Tilefold's ask card. */
  const askNamed = async (q, ask, to) => {
    if (!canName()) return set({ status: "failed", who: to, note: tf.t("tutor-needs-update") });
    const id = newRequestId();
    awaited = { id, at: now(), ask, place: where() };
    try {
      const res = await tf.agent.ask({
        question: agentQuestion(q, ask, { id, language: language(), earlier: context(shown()) }),
        about: tf.t("tutor-about"),
        to,
      });
      if (awaited?.id !== id) return undefined;
      if (res && res.shown) {
        return set({ status: "card", who: to, answer: "", note: tf.t("tutor-card", { who: to }) });
      }
      awaited = null;
      const why = res && res.why;
      const key =
        why === "ambiguous" ? "tutor-ambiguous" : why === "busy" ? "tutor-busy" : "tutor-no-agent";
      return set({ status: "failed", who: to, note: tf.t(key, { name: to }) });
    } catch (err) {
      if (awaited?.id !== id) return undefined;
      awaited = null;
      const key =
        err && err.name === "PermissionDeniedError" ? "tutor-not-allowed" : "tutor-failed";
      return set({ status: "failed", who: to, note: tf.t(key) });
    }
  };

  /** The learner asked `text` about the question in front of them. */
  const ask = async (text) => {
    if (!on() || status === "asking") return;
    const q = question();
    if (!q) return;
    const mine = ++turn;
    await loadRecord();
    await loadNames();
    if (mine !== turn) return;
    const { to, ask: rest } = readAt(String(text ?? ""), names);
    if (!rest) return;
    awaited = null;
    asked = rest;
    o.audit("tutor-asked", {
      who: to ? "named" : tutorMode(tf.settings) === "auto" && canClaude() ? "claude" : "tutor",
      answered: q.answered,
    });
    if (to) return askNamed(q, rest, to);
    if (tutorMode(tf.settings) === "auto" && canClaude()) return askClaude(q, rest);
    if (canHelper()) return askTutor(q, rest);
    return set({ status: "failed", note: tf.t("tutor-no-key") });
  };

  return {
    /** What the card's view carries about the tutor, or null when there's no Ask box. */
    view() {
      if (!on()) return null;
      return {
        label: tf.t("tutor-label"),
        placeholder: tf.t(canName() ? "tutor-placeholder-named" : "tutor-placeholder"),
        send: tf.t("tutor-send"),
        hint: question()?.answered === false ? tf.t("tutor-hint-before") : "",
        names: canName() ? names : [],
        status,
        // The question on its way (the answered ones are in the thread).
        asked: status === "answered" ? "" : asked,
        thread: shownThread(shown(), tf.t),
        clear: shown().length > 0 ? tf.t("tutor-clear") : "",
        restore:
          savesThreads(tf.settings) && where() && canRestore(record, where().q)
            ? tf.t("tutor-restore")
            : "",
        reviewLabel:
          savesThreads(tf.settings) && reviewed().items.length ? tf.t("tutor-review") : "",
        note:
          status === "asking"
            ? tf.t("tutor-asking", { who })
            : status === "waiting"
              ? tf.t("tutor-waiting", { who })
              : note,
      };
    },

    /** A message from the page; true when it was the tutor's. */
    async hear(m) {
      if (m.type === "tutor-ask") {
        await ask(m.text);
        return true;
      }
      if (m.type === "tutor-names") {
        await loadNames();
        await o.render();
        return true;
      }
      if (m.type === "tutor-clear" || m.type === "tutor-clear-all") {
        await loadRecord();
        const all = m.type === "tutor-clear-all";
        const w = where();
        if (all ? !over() : !w) return true;
        const { record: next, cleared } = clearThreads(record, all ? null : w.q, now());
        if (cleared) {
          record = next;
          await saveRecord();
          o.audit("tutor-cleared", { scope: all ? "quiz" : "question", count: cleared });
        }
        last = null;
        await o.render();
        return true;
      }
      if (m.type === "tutor-restore" || m.type === "tutor-restore-all") {
        await loadRecord();
        const all = m.type === "tutor-restore-all";
        const w = where();
        if (all ? !over() : !w) return true;
        const { record: next, restored } = restoreThreads(record, all ? null : w.q);
        if (restored) {
          record = next;
          await saveRecord();
          o.audit("tutor-restored", { scope: all ? "quiz" : "question", count: restored });
        }
        await o.render();
        return true;
      }
      if (m.type === "tutor-review") {
        await loadRecord();
        const v = reviewed();
        reviewing = v.items.length > 0 || v.restoreAll !== "";
        if (reviewing) o.audit("tutor-reviewed", { questions: v.items.length });
        await o.render();
        return true;
      }
      if (m.type === "tutor-review-close") {
        reviewing = false;
        await o.render();
        return true;
      }
      return false;
    },

    /** True while the review of every thread shows instead of the quiz. */
    reviewing: () => reviewing && !!o.current()?.quiz,

    /** The review of the current quiz's threads (tutorReview.js). */
    reviewView: reviewed,

    /** Reads the current quiz's saved threads, before they are first shown. */
    load: loadRecord,

    /** An agent hands its answer back (`tutor-answer`). */
    async answer(input) {
      const { answer: text } = readTutorAnswer(input, awaited, now());
      const was = awaited;
      awaited = null;
      await keep({ ask: was.ask, who, answer: text, place: was.place });
      o.audit("tutor-answered", {
        who: status === "card" ? "named" : "tutor",
        length: text.length,
      });
      await set({ status: "answered", answer: text, note: "" });
      return { shown: true, note: "Shown to the learner under the question." };
    },

    /** Another question: what was asked and answered goes, and a late answer is refused. */
    reset() {
      turn++;
      awaited = null;
      status = "idle";
      asked = "";
      answer = "";
      note = "";
      reviewing = false;
    },

    /** True while an agent's answer is awaited. */
    waiting: () => awaited !== null && now() - awaited.at < TUTOR_WAIT_MS,

    /** Brings the tutor agent's tab to the front, starting it if needed. */
    async show() {
      if (typeof tf.agent?.helperStart !== "function") return;
      await tf.agent.helperStart({ agent: tutorAgent(tf.settings), show: true });
    },
  };
}
