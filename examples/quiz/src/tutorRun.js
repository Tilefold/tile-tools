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
 */
import {
  TUTOR_AGENTS,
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

/** Who answers without `@`: "auto" (Claude, else the tutor agent), "agent", or "off". */
export const TUTOR_MODES = ["auto", "agent", "off"];

/** The setting's value, checked: the mode, or "auto". */
export function tutorMode(settings) {
  try {
    const v = settings.get("tutor");
    return TUTOR_MODES.includes(v) ? v : "auto";
  } catch {
    return "auto";
  }
}

/** The tutor agent the user picked, or Claude Code. */
export function tutorAgent(settings) {
  try {
    const v = settings.get("tutorAgent");
    return TUTOR_AGENTS.includes(v) ? v : "claude";
  } catch {
    return "claude";
  }
}

/**
 * @param {any} tf
 * @param {{
 *   current: () => { quiz: any, state: any } | null,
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
      answer: q.answer,
      why: say(q.why),
    };
  };

  /** The learner's language, as its name, for whoever answers. */
  const language = () => tf.t("ai-language");

  /** Asks Claude; falls back to the tutor agent without a key. */
  const askClaude = async (q, ask) => {
    await set({ status: "asking", who: tf.t("tutor-claude"), answer: "", note: "" });
    try {
      const res = await tf.ai.ask({
        system: tutorRules(q.picked !== null, language()),
        messages: [{ role: "user", content: tutorMessage(q, ask) }],
        maxTokens: 600,
        model: "fast",
      });
      const text = clean(String(res?.text ?? ""), TUTOR_LIMITS.answer);
      if (!text) return set({ status: "failed", note: tf.t("tutor-failed") });
      o.audit("tutor-answered", { who: "claude", length: text.length });
      return set({ status: "answered", answer: text });
    } catch (err) {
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
    awaited = { id, at: now() };
    const agent = tutorAgent(tf.settings);
    await set({ status: "waiting", who: tf.t("tutor-tutor"), answer: "", note: "" });
    try {
      const res = await tf.agent.helper({
        agent,
        question: agentQuestion(q, ask, { id, language: language() }),
        about: tf.t("tutor-about"),
      });
      if (res && res.sent) {
        if (typeof res.name === "string" && res.name.trim()) await set({ who: res.name.trim() });
        return;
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
    awaited = { id, at: now() };
    try {
      const res = await tf.agent.ask({
        question: agentQuestion(q, ask, { id, language: language() }),
        about: tf.t("tutor-about"),
        to,
      });
      if (res && res.shown) {
        return set({ status: "card", who: to, answer: "", note: tf.t("tutor-card", { who: to }) });
      }
      awaited = null;
      const why = res && res.why;
      const key =
        why === "ambiguous" ? "tutor-ambiguous" : why === "busy" ? "tutor-busy" : "tutor-no-agent";
      return set({ status: "failed", who: to, note: tf.t(key, { name: to }) });
    } catch (err) {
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
    await loadNames();
    const { to, ask: rest } = readAt(String(text ?? ""), names);
    if (!rest) return;
    awaited = null;
    asked = rest;
    o.audit("tutor-asked", {
      who: to ? "named" : tutorMode(tf.settings) === "auto" && canClaude() ? "claude" : "tutor",
      answered: q.picked !== null,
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
        hint: question()?.picked === null ? tf.t("tutor-hint-before") : "",
        names: canName() ? names : [],
        status,
        asked,
        from: status === "answered" ? tf.t("tutor-from", { who }) : "",
        answer: status === "answered" ? answer : "",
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
      return false;
    },

    /** An agent hands its answer back (`tutor-answer`). */
    async answer(input) {
      const { answer: text } = readTutorAnswer(input, awaited, now());
      awaited = null;
      o.audit("tutor-answered", {
        who: status === "card" ? "named" : "tutor",
        length: text.length,
      });
      await set({ status: "answered", answer: text, note: "" });
      return { shown: true, note: "Shown to the learner under the question." };
    },

    /** Another question: what was asked and answered goes, and a late answer is refused. */
    reset() {
      awaited = null;
      status = "idle";
      asked = "";
      answer = "";
      note = "";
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
