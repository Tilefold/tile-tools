// @vitest-environment node
/**
 * Copyright (c) 2026 Tilefold
 * Author: Tilefold
 * Released under the MIT License.
 *
 * Quiz — saved tutor conversations, in a fake Tilefold
 *
 * Each exchange is saved with its quiz question in the tile's own store
 * and shows again under it, also after Tilefold restarts; a follow-up
 * sends the thread's earlier exchanges along; on a retake, what was asked
 * after answering stays hidden until the learner answers again; Clear and
 * Bring back work per question, and after a quiz "Your questions" reviews
 * every thread with Clear all and Bring back; with saving off nothing is
 * stored. The log keeps counts only, never the text.
 */
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { startTile } from "../fake-host.mjs";

const DIR = fileURLToPath(new URL("../../examples/quiz/", import.meta.url));
const KEY = "threads:terminal";

const hosts = [];
const start = async (opts = {}) => {
  let n = 0;
  const host = await startTile(DIR, {
    page: "dock",
    ai: (input) => `answer ${++n}: ${input.messages[0].content.length > 0 ? "ok" : ""}`,
    ...opts,
  });
  hosts.push(host);
  return host;
};

afterEach(() => {
  for (const host of hosts.splice(0)) {
    const log = JSON.stringify(host.audits);
    expect(log).not.toContain("secret-question");
    expect(log).not.toContain("answer 1");
  }
});

const say = (host, message) => host.emit("page.message", { message });
const lastView = (host) => host.page.posted.filter((m) => m.do === "show").at(-1)?.view;
const thread = (host) => lastView(host)?.tutor?.thread ?? [];
/** Lets the tile finish work it started in the background. */
const settle = () => new Promise((r) => setTimeout(r, 0));

async function onQuestion(host) {
  await host.command("open");
  await say(host, { type: "hello", scheme: "light" });
  await say(host, { type: "open-quiz", id: "terminal" });
  await settle();
}

/** Answers every question of the built-in quiz with the first choice, to its end. */
async function finish(host) {
  for (let i = 0; i < 20 && !lastView(host).done; i++) {
    await say(host, { type: "pick", choice: 0 });
    await say(host, { type: "next" });
  }
}

describe("saving", () => {
  it("keeps each exchange with its question, also after a restart", async () => {
    const host = await start();
    await onQuestion(host);
    await say(host, { type: "tutor-ask", text: "secret-question one" });
    expect(thread(host).map((x) => x.ask)).toEqual(["secret-question one"]);
    expect(host.store.get(KEY).items).toHaveLength(1);
    // Tilefold restarts: the same store, a new tile.
    const again = await start({ store: Object.fromEntries(host.store) });
    await onQuestion(again);
    expect(thread(again).map((x) => x.answer)).toEqual(["answer 1: ok"]);
  });

  it("sends the thread's earlier exchanges with a follow-up", async () => {
    const host = await start();
    await onQuestion(host);
    await say(host, { type: "tutor-ask", text: "secret-question one" });
    await say(host, { type: "tutor-ask", text: "and B?" });
    const sent = host.questions.at(-1).messages[0].content;
    expect(sent).toContain("Earlier in this conversation:");
    expect(sent).toContain("Learner asked: secret-question one");
    // Inside the markers, as material.
    expect(sent.indexOf("Earlier in this conversation")).toBeLessThan(sent.indexOf("QUIZ>>>"));
    expect(thread(host)).toHaveLength(2);
  });

  it("stores nothing with saving off, and keeps only the last answer on screen", async () => {
    const host = await start({ settings: { tutorSave: "off" } });
    await onQuestion(host);
    await say(host, { type: "tutor-ask", text: "secret-question one" });
    await say(host, { type: "tutor-ask", text: "secret-question two" });
    expect(host.store.has(KEY)).toBe(false);
    expect(thread(host).map((x) => x.ask)).toEqual(["secret-question two"]);
  });
});

describe("a retake", () => {
  it("hides what was asked after answering until the learner answers again", async () => {
    const host = await start();
    await onQuestion(host);
    await say(host, { type: "tutor-ask", text: "before answering" });
    await say(host, { type: "pick", choice: 0 });
    await say(host, { type: "tutor-ask", text: "after answering" });
    expect(thread(host)).toHaveLength(2);
    await say(host, { type: "again" });
    await settle();
    expect(thread(host).map((x) => x.ask)).toEqual(["before answering"]);
    // Not sent along either.
    await say(host, { type: "tutor-ask", text: "hint please" });
    expect(host.questions.at(-1).messages[0].content).not.toContain("after answering");
    await say(host, { type: "pick", choice: 1 });
    expect(thread(host).map((x) => x.ask)).toEqual([
      "before answering",
      "after answering",
      "hint please",
    ]);
  });
});

describe("Clear and Bring back", () => {
  it("clear a question's thread and bring it back, recording counts only", async () => {
    const host = await start();
    await onQuestion(host);
    await say(host, { type: "tutor-ask", text: "secret-question one" });
    expect(lastView(host).tutor.clear).toBe("Clear");
    await say(host, { type: "tutor-clear" });
    expect(thread(host)).toEqual([]);
    expect(lastView(host).tutor.restore).toBe("Bring back");
    // Only marked removed in the store.
    expect(host.store.get(KEY).items[0].removed).toBeTypeOf("number");
    await say(host, { type: "tutor-restore" });
    expect(thread(host)).toHaveLength(1);
    expect(
      host.audits.filter((a) => a.action.startsWith("tutor-c") || a.action.startsWith("tutor-r")),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          action: "tutor-cleared",
          details: { scope: "question", count: 1 },
        }),
        expect.objectContaining({
          action: "tutor-restored",
          details: { scope: "question", count: 1 },
        }),
      ]),
    );
  });
});

describe("Your questions", () => {
  it("reviews every thread after a quiz, with Clear all and Bring back", async () => {
    const host = await start();
    await onQuestion(host);
    await say(host, { type: "tutor-ask", text: "secret-question one" });
    await say(host, { type: "pick", choice: 0 });
    await say(host, { type: "next" });
    await say(host, { type: "tutor-ask", text: "second question" });
    await finish(host);
    expect(lastView(host).review).toBe("Your questions");
    await say(host, { type: "tutor-review" });
    let v = lastView(host);
    expect(v.screen).toBe("review");
    expect(v.items).toHaveLength(2);
    expect(v.items[0].question).toMatch(/^Question \u2068?1\u2069?: /);
    expect(v.items[0].exchanges[0].ask).toBe("secret-question one");
    await say(host, { type: "tutor-clear-all" });
    v = lastView(host);
    expect(v.items).toEqual([]);
    expect(v.empty).toMatch(/No questions saved/);
    expect(v.restoreAll).toBe("Bring back");
    await say(host, { type: "tutor-restore-all" });
    expect(lastView(host).items).toHaveLength(2);
    await say(host, { type: "tutor-review-close" });
    expect(lastView(host).done).toBe(true);
    expect(host.audits.map((a) => a.action)).toContain("tutor-reviewed");
  });

  it("isn't offered with nothing saved, and leaves with the list", async () => {
    const host = await start();
    await onQuestion(host);
    await finish(host);
    expect(lastView(host).review).toBeNull();
    await say(host, { type: "tutor-review" });
    expect(lastView(host).screen).toBe("quiz");
  });
});
