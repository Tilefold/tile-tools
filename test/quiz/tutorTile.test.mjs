// @vitest-environment node
/**
 * Copyright (c) 2026 Tilefold
 * Author: Tilefold
 * Released under the MIT License.
 *
 * Quiz — the tutor, in a fake Tilefold
 *
 * The built tile asked about a question from its page: Claude with the
 * user's key answers straight away (hints only before the learner
 * answers); without a key, or by the setting, the tile's own tutor agent
 * gets the question with a one-time id and hands the answer back with
 * `tutor-answer`; `@name` puts it on the ask card for that agent, only
 * where Tilefold can name agents. Answers for another id, a second time,
 * or after moving on are refused; quizzes can't be removed while an
 * agent's answer is awaited; "Nobody" hides the box. The log records who
 * was asked and lengths, never the question or the answer.
 */
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { startTile } from "../fake-host.mjs";

const DIR = fileURLToPath(new URL("../../examples/quiz/", import.meta.url));
const PANES = [
  { session: "s1", name: "api", folder: "/w/api", focused: true },
  { session: "s2", name: "Front End", folder: "/w/web", focused: false },
  { session: "s3", name: null, folder: "/w", focused: false },
];
const QUESTION = "Why is that one wrong?";
const ANSWER = "Think about which command lists past commits.";

const hosts = [];
const start = async (opts = {}) => {
  const host = await startTile(DIR, {
    page: "dock",
    folders: { cwd: "/w", roots: ["/w"], panes: PANES },
    ...opts,
  });
  hosts.push(host);
  return host;
};

afterEach(() => {
  for (const host of hosts.splice(0)) {
    const log = JSON.stringify(host.audits);
    // Nothing the learner asked or anyone answered is ever recorded.
    expect(log).not.toContain("wrong?");
    expect(log).not.toContain("past commits");
    for (const a of host.audits) expect(a.action).toMatch(/^[a-z][a-z0-9-]*$/);
  }
});

const say = (host, message) => host.emit("page.message", { message });
const lastView = (host) => host.page.posted.filter((m) => m.do === "show").at(-1)?.view;
const tutorView = (host) => lastView(host)?.tutor ?? null;
/** The newest answer under the question, and who gave it ("" when none). */
const answerOf = (host) => tutorView(host)?.thread.at(-1)?.answer ?? "";
const fromOf = (host) => tutorView(host)?.thread.at(-1)?.from ?? "";

/** Opens the card on the built-in quiz's first question. */
async function onQuestion(host) {
  await host.command("open");
  await say(host, { type: "hello", scheme: "light" });
  await say(host, { type: "open-quiz", id: "terminal" });
}

/** The id the tile gave an agent, read from what it typed or put on the card. */
const idIn = (text) => /"id": "([0-9a-f]{32})"/.exec(text)?.[1];

describe("the Ask box", () => {
  it("shows under a question, never on the list", async () => {
    const host = await start({ ai: () => ANSWER });
    await host.command("open");
    await say(host, { type: "hello", scheme: "light" });
    const list = host.page.posted.filter((m) => m.do === "show").at(-1).view;
    expect(list.screen).toBe("list");
    expect(list.tutor).toBeUndefined();
    await say(host, { type: "open-quiz", id: "terminal" });
    expect(tutorView(host)).toMatchObject({ status: "idle", send: "Ask" });
  });

  it("isn't there when the setting says nobody", async () => {
    const host = await start({ settings: { tutor: "off" }, ai: () => ANSWER });
    await onQuestion(host);
    expect(tutorView(host)).toBeNull();
  });
});

describe("Claude with the user's key", () => {
  it("answers straight away, with hints only before the learner answers", async () => {
    const host = await start({ ai: () => `  ${ANSWER}\u202e ` });
    await onQuestion(host);
    expect(tutorView(host).hint).toMatch(/Hints only/);
    await say(host, { type: "tutor-ask", text: QUESTION });
    const asked = host.questions.at(-1);
    expect(asked.system).toMatch(/NOT answered/);
    expect(asked.model).toBe("fast");
    // The right answer's explanation is not sent before the learner answers.
    expect(asked.messages[0].content).not.toContain("The right answer");
    expect(asked.messages[0].content).toContain(QUESTION);
    expect(tutorView(host).status).toBe("answered");
    expect(answerOf(host)).toBe(ANSWER);
    expect(fromOf(host)).toMatch(/Claude/);
    expect(host.audits.map((a) => a.action)).toEqual(
      expect.arrayContaining(["tutor-asked", "tutor-answered"]),
    );
  });

  it("explains everything once the learner has answered", async () => {
    const host = await start({ ai: () => ANSWER });
    await onQuestion(host);
    await say(host, { type: "pick", choice: 0 });
    await say(host, { type: "tutor-ask", text: QUESTION });
    const asked = host.questions.at(-1);
    expect(asked.system).toMatch(/already answered/);
    expect(asked.messages[0].content).toContain("The right answer");
    expect(tutorView(host).hint).toBe("");
  });

  it("says Not sent when the user chooses Don't send", async () => {
    const host = await start({
      ai: () => {
        throw Object.assign(new Error("no"), { name: "AiDeclinedError" });
      },
    });
    await onQuestion(host);
    await say(host, { type: "tutor-ask", text: QUESTION });
    expect(tutorView(host).note).toBe("Not sent.");
  });

  it("shows nothing of one question's thread under the next", async () => {
    const host = await start({ ai: () => ANSWER });
    await onQuestion(host);
    await say(host, { type: "tutor-ask", text: QUESTION });
    await say(host, { type: "pick", choice: 0 });
    await say(host, { type: "next" });
    expect(tutorView(host).thread).toEqual([]);
    expect(tutorView(host).asked).toBe("");
  });
});

describe("the tile's own tutor agent", () => {
  it("is asked without a key, and its answer comes back with tutor-answer", async () => {
    const host = await start({ helper: true });
    await onQuestion(host);
    await say(host, { type: "tutor-ask", text: QUESTION });
    const sent = host.helperAsks.at(-1);
    expect(sent.agent).toBe("claude");
    expect(sent.question).toContain("<<<QUIZ");
    expect(sent.question).toContain(QUESTION);
    expect(tutorView(host).status).toBe("waiting");
    const id = idIn(sent.question);
    expect(id).toBeDefined();
    const res = await host.command("tutor-answer", { id, answer: ANSWER });
    expect(res).toMatchObject({ shown: true });
    expect(answerOf(host)).toBe(ANSWER);
    // The id works once.
    await expect(host.command("tutor-answer", { id, answer: "again" })).rejects.toThrow(
      /No question/,
    );
    expect(answerOf(host)).toBe(ANSWER);
  });

  it("is always asked with the setting, even with a key", async () => {
    const host = await start({
      helper: true,
      ai: () => ANSWER,
      settings: { tutor: "agent", tutorAgent: "codex" },
    });
    await onQuestion(host);
    await say(host, { type: "tutor-ask", text: QUESTION });
    expect(host.questions).toHaveLength(0);
    expect(host.helperAsks.at(-1).agent).toBe("codex");
  });

  it("refuses a made-up id, and an answer after moving on", async () => {
    const host = await start({ helper: true });
    await onQuestion(host);
    await say(host, { type: "tutor-ask", text: QUESTION });
    const id = idIn(host.helperAsks.at(-1).question);
    await expect(
      host.command("tutor-answer", { id: "0".repeat(32), answer: "fake" }),
    ).rejects.toThrow(/No question/);
    await say(host, { type: "pick", choice: 1 });
    await say(host, { type: "next" });
    await expect(host.command("tutor-answer", { id, answer: "late" })).rejects.toThrow(
      /No question/,
    );
    expect(answerOf(host)).toBe("");
  });

  it("keeps quizzes from being removed while its answer is awaited", async () => {
    const host = await start({ helper: true });
    const added = await host.command("add-quiz", {
      title: "Extra",
      questions: [{ question: "1+1?", choices: ["1", "2"], answer: 1, why: "Sums." }],
    });
    await onQuestion(host);
    await say(host, { type: "tutor-ask", text: QUESTION });
    await expect(host.command("remove-quiz", { id: added.id })).rejects.toThrow(/waiting/);
    const id = idIn(host.helperAsks.at(-1).question);
    await host.command("tutor-answer", { id, answer: ANSWER });
    await expect(host.command("remove-quiz", { id: added.id })).resolves.toMatchObject({
      removed: added.id,
    });
  });

  it("says why when the tutor is busy", async () => {
    const host = await start({ helper: { sent: false, why: "busy", opened: false, name: null } });
    await onQuestion(host);
    await say(host, { type: "tutor-ask", text: QUESTION });
    expect(tutorView(host).note).toMatch(/busy/);
  });
});

describe("an agent named with @", () => {
  it("goes on the ask card for that agent, and its answer comes back", async () => {
    const host = await start({ agentAsk: true, ai: () => ANSWER });
    await onQuestion(host);
    // Typing @ asks for the names, which the view then offers.
    await say(host, { type: "tutor-names" });
    expect(tutorView(host).names).toEqual(["api", "Front End"]);
    await say(host, { type: "tutor-ask", text: `@front end ${QUESTION}` });
    // Not Claude: the named agent.
    expect(host.questions).toHaveLength(0);
    const card = host.asks.at(-1);
    expect(card.to).toBe("Front End");
    expect(card.question).toContain("<<<QUIZ");
    expect(tutorView(host).status).toBe("card");
    expect(tutorView(host).note).toMatch(/press Return there/);
    await host.command("tutor-answer", { id: idIn(card.question), answer: ANSWER });
    expect(answerOf(host)).toBe(ANSWER);
    expect(fromOf(host)).toMatch(/Front End/);
  });

  it("is never sent on a Tilefold that can't name agents", async () => {
    const host = await start({ agentAsk: true, agentAskTo: false });
    await onQuestion(host);
    await say(host, { type: "tutor-ask", text: `@api ${QUESTION}` });
    expect(host.asks).toHaveLength(0);
    expect(tutorView(host).note).toMatch(/0\.1\.72/);
    expect(tutorView(host).names).toEqual([]);
  });

  it("says when no agent, or more than one, has that name", async () => {
    const host = await start({
      agentAsk: (r) => ({ shown: false, why: r.to === "twin" ? "ambiguous" : "no-agent" }),
    });
    await onQuestion(host);
    await say(host, { type: "tutor-ask", text: `@nobody ${QUESTION}` });
    expect(tutorView(host).note).toMatch(/No agent here is named/);
    await say(host, { type: "tutor-ask", text: `@twin ${QUESTION}` });
    expect(tutorView(host).note).toMatch(/More than one agent/);
    // No answer is awaited after a card that didn't show.
    await expect(
      host.command("tutor-answer", { id: idIn(host.asks.at(-1).question), answer: "x" }),
    ).rejects.toThrow(/No question/);
  });
});
