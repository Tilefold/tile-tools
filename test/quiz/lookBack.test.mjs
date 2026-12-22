// @vitest-environment node
/**
 * Copyright (c) 2026 Tilefold
 * Author: Tilefold
 * Released under the MIT License.
 *
 * Quiz — looking back at answered questions
 *
 * The quiz keeps every pick, so an answered question can be shown again as
 * it was; looking back changes neither the answers nor the score, and never
 * reaches a question not answered yet. The tutor can be asked there, its
 * answers go to the question they were asked about even when the learner
 * has moved on, each quiz shows its own threads, and "Your questions"
 * during a quiz lists only questions already answered.
 */
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { keyAction } from "../../examples/quiz/page-src/keys.js";
import {
  forward,
  nextQuestion,
  pickChoice,
  previous,
  restoreQuiz,
  startQuiz,
  stateAt,
} from "../../examples/quiz/src/quiz.js";
import { material } from "../../examples/quiz/src/tutor.js";
import { startTile } from "../fake-host.mjs";

const DIR = fileURLToPath(new URL("../../examples/quiz/", import.meta.url));
const QS = [0, 1, 0].map((answer) => ({ text: "q", choices: ["x", "y"], answer, why: "w" }));

/** A three-question quiz with `picks` made, moving on after each. */
const taken = (picks) =>
  picks.reduce((s, p) => nextQuestion(pickChoice(s, QS, p).state), startQuiz(3));

describe("the state", () => {
  it("keeps every pick, and shows an earlier question as it was answered", () => {
    const s = taken([1, 1]);
    expect(s.picks).toEqual([1, 1, null]);
    expect(stateAt(s, 0)).toMatchObject({ index: 0, picked: 1, past: true });
    expect(stateAt(s, null)).toBe(s);
  });

  it("goes back to the first question and forward to the user's own place, never past it", () => {
    const s = taken([1, 1]);
    expect(previous(s, null)).toBe(1);
    expect(previous(s, 1)).toBe(0);
    expect(previous(s, 0)).toBe(0);
    expect(forward(s, 0)).toBe(1);
    expect(forward(s, 1)).toBeNull();
    expect(previous(startQuiz(3), null)).toBeNull();
    // From the score, the last question comes first.
    const done = taken([1, 1, 0]);
    expect(previous(done, null)).toBe(2);
    expect(forward(done, 2)).toBeNull();
  });

  it("reads older or damaged progress without earlier picks", () => {
    const old = { index: 2, picked: 0, score: 1, done: false, total: 3 };
    expect(restoreQuiz(old, 3).picks).toEqual([null, null, 0]);
    expect(restoreQuiz({ ...old, picks: ["x", 1, 9, 9] }, 3).picks).toEqual([null, 1, 0]);
  });
});

describe("the keys", () => {
  const back = { picked: 0, nav: { previous: "p", forward: "f", current: "c" } };
  it("step with the arrows, swapped right to left, and return with Enter", () => {
    expect(keyAction({ key: "ArrowLeft" }, back)).toEqual({ type: "previous" });
    expect(keyAction({ key: "ArrowRight" }, back)).toEqual({ type: "forward" });
    expect(keyAction({ key: "ArrowRight" }, back, true)).toEqual({ type: "previous" });
    expect(keyAction({ key: "Enter" }, back)).toEqual({ type: "current" });
    expect(keyAction({ key: "1" }, { ...back, picked: null, choices: ["a"] })).toBeNull();
    expect(keyAction({ key: "ArrowLeft" }, { nav: { previous: null } })).toBeNull();
  });
});

const say = (host, message) => host.emit("page.message", { message });
const view = (host) => host.page.posted.filter((m) => m.do === "show").at(-1)?.view;
const asks = (host) => (view(host).tutor?.thread ?? []).map((x) => x.ask);
const start = (opts = {}) => startTile(DIR, { page: "dock", ai: () => "an answer", ...opts });
async function take(host, id = "terminal") {
  await host.command("open");
  await say(host, { type: "hello", scheme: "light" });
  await say(host, { type: "open-quiz", id });
}
async function answer(host, choice = 0) {
  await say(host, { type: "pick", choice });
  await say(host, { type: "next" });
}

describe("on the card", () => {
  it("shows an answered question read-only, and returns to the user's own place", async () => {
    const host = await start();
    await take(host);
    expect(view(host).nav.previous).toBeNull();
    await answer(host, 1);
    await answer(host, 0);
    const saved = structuredClone(host.store.get("progress:terminal"));
    await say(host, { type: "previous" });
    await say(host, { type: "previous" });
    const v = view(host);
    expect(v.progress).toBe("Looking back · 1 of 6");
    expect(v).toMatchObject({ answered: true, picked: 1, next: null });
    expect(v.nav.previous).toBeNull();
    // Nothing done here changes the quiz.
    await say(host, { type: "pick", choice: 2 });
    await say(host, { type: "next" });
    expect(host.store.get("progress:terminal")).toEqual(saved);
    expect(view(host).progress).toBe("Looking back · 1 of 6");
    await say(host, { type: "forward" });
    expect(view(host).progress).toBe("Looking back · 2 of 6");
    await say(host, { type: "current" });
    expect(view(host).progress).toBe("Question 3 of 6");
    expect(host.audits).toContainEqual({
      action: "looked-back",
      details: { quiz: "terminal", question: 1 },
    });
  });

  it("marks only the right answer when the pick wasn't kept", async () => {
    const old = { index: 1, picked: null, score: 1, done: false, total: 6 };
    const host = await start({ store: { current: "terminal", "progress:terminal": old } });
    await take(host);
    await say(host, { type: "previous" });
    expect(view(host)).toMatchObject({ answered: true, picked: null, correct: null });
    expect(view(host).result).toMatch(/wasn't kept/);
    expect(
      view(host)
        .choices.map((c) => c.mark)
        .filter((m) => m !== "none"),
    ).toEqual(["right"]);
    // The tutor knows it was answered, and doesn't make up a pick.
    await say(host, { type: "tutor-ask", text: "why?" });
    expect(host.questions.at(-1).system).toMatch(/already answered/);
    expect(host.questions.at(-1).messages[0].content).not.toContain("The learner picked");
  });

  it("looks back from the score, and on the panel", async () => {
    const host = await start();
    await take(host);
    for (let i = 0; i < 6; i++) await answer(host);
    expect(view(host).done).toBe(true);
    await say(host, { type: "previous" });
    expect(view(host).progress).toBe("Looking back · 6 of 6");
    await say(host, { type: "forward" });
    expect(view(host).done).toBe(true);
  });
});

describe("the tutor's answers", () => {
  it("go to the question they were asked about when the learner moved on", async () => {
    let reply;
    const host = await start({ ai: () => new Promise((r) => (reply = r)) });
    await take(host);
    await say(host, { type: "pick", choice: 0 });
    const asking = say(host, { type: "tutor-ask", text: "about the first" });
    await expect.poll(() => reply).toBeTypeOf("function");
    await say(host, { type: "next" });
    reply("late answer");
    await asking;
    await expect.poll(() => host.store.get("threads:terminal")?.items.length).toBe(1);
    expect(asks(host)).toEqual([]);
    expect(host.store.get("threads:terminal").items[0].q).toBe(0);
    await say(host, { type: "previous" });
    expect(asks(host)).toEqual(["about the first"]);
  });

  it("never mix two quizzes, and never save over threads not read yet", async () => {
    const host = await start();
    const other = await host.command("add-quiz", {
      title: "Other",
      questions: [{ question: "1+1?", choices: ["1", "2"], answer: 1, why: "Sums." }],
    });
    const item = { q: 0, ask: "kept", answer: "a", who: "Claude", at: 1, after: false };
    host.store.set(`threads:${other.id}`, { v: 1, items: [item] });
    await take(host);
    await say(host, { type: "tutor-ask", text: "terminal one" });
    // Straight from one quiz to the other: its own thread shows at once.
    await say(host, { type: "open-quiz", id: other.id });
    expect(asks(host)).toEqual(["kept"]);
    await say(host, { type: "tutor-ask", text: "more" });
    expect(host.store.get(`threads:${other.id}`).items).toHaveLength(2);
    expect(host.store.get("threads:terminal").items).toHaveLength(1);
  });
});

describe("Your questions during a quiz", () => {
  it("lists only answered questions, and can't clear what it doesn't show", async () => {
    const items = [0, 3].map((q) => ({
      q,
      ask: `ask ${q}`,
      answer: "a",
      who: "Claude",
      at: 1,
      after: true,
    }));
    const host = await start({ store: { "threads:terminal": { v: 1, items } } });
    await take(host);
    expect(view(host).tutor.reviewLabel).toBe("");
    await answer(host);
    expect(view(host).tutor.reviewLabel).toBe("Your questions");
    await say(host, { type: "tutor-review" });
    expect(view(host).items.map((i) => i.exchanges[0].ask)).toEqual(["ask 0"]);
    expect(view(host).clearAll).toBe("");
    await say(host, { type: "tutor-clear-all" });
    expect(host.store.get("threads:terminal").items.some((x) => "removed" in x)).toBe(false);
    await say(host, { type: "tutor-review-close" });
    expect(view(host).progress).toBe("Question 2 of 6");
  });
});

describe("what the tutor is told", () => {
  it("leaves out a pick that isn't known", () => {
    const q = { title: "T", question: "Q", choices: ["a", "b"], answer: 1, why: "w" };
    const m = material({ ...q, picked: null, answered: true });
    expect(m).toContain("The right answer: B");
    expect(m).not.toContain("The learner picked");
  });
});
