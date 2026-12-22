// @vitest-environment node
/**
 * Copyright (c) 2026 Tilefold
 * Author: Tilefold
 * Released under the MIT License.
 *
 * Quiz — saved tutor conversations, checked
 *
 * Exchanges are kept per question, within limits (the oldest going first,
 * removed ones before kept ones); clearing only marks them removed and
 * Bring back undoes the last clearing; exchanges from after answering stay
 * hidden until the learner answers again; a damaged record reads as empty;
 * and a follow-up's context is the last few exchanges, cut short.
 */
import { describe, expect, it } from "vitest";
import {
  NO_THREADS,
  THREAD_LIMITS,
  addExchange,
  canRestore,
  clearThreads,
  context,
  countOf,
  readThreads,
  restoreThreads,
  threadOf,
  threadsKey,
} from "../../examples/quiz/src/threads.js";

const ex = (n, after = false) => ({ ask: `q${n}`, answer: `a${n}`, who: "Claude", at: n, after });

/** A record with exchanges `ns` on question `q`. */
const withMany = (q, ns, record = NO_THREADS) =>
  ns.reduce((r, n) => addExchange(r, q, ex(n)), record);

describe("adding exchanges", () => {
  it("keeps each with its question, oldest first", () => {
    const r = addExchange(addExchange(NO_THREADS, 0, ex(1)), 2, ex(2));
    expect(threadOf(r, 0).map((x) => x.ask)).toEqual(["q1"]);
    expect(threadOf(r, 2).map((x) => x.answer)).toEqual(["a2"]);
    expect(countOf(r)).toEqual({ exchanges: 2, questions: 2 });
  });

  it("keeps a question's thread within its limit, dropping the oldest", () => {
    const r = withMany(
      0,
      Array.from({ length: THREAD_LIMITS.question + 3 }, (_, i) => i),
    );
    const thread = threadOf(r, 0);
    expect(thread).toHaveLength(THREAD_LIMITS.question);
    expect(thread[0].ask).toBe("q3");
  });

  it("drops removed exchanges before kept ones when over the limit", () => {
    let r = withMany(0, [1, 2]);
    r = clearThreads(r, 0, 99).record;
    r = withMany(
      0,
      Array.from({ length: THREAD_LIMITS.question }, (_, i) => 10 + i),
      r,
    );
    // The two removed went first; all the kept ones stay.
    expect(threadOf(r, 0)).toHaveLength(THREAD_LIMITS.question);
    expect(canRestore(r, 0)).toBe(false);
  });

  it("keeps a quiz within its limit", () => {
    let r = NO_THREADS;
    for (let q = 0; q < 30; q++) r = withMany(q, [1, 2, 3, 4, 5, 6, 7, 8], r);
    expect(r.items).toHaveLength(THREAD_LIMITS.quiz);
  });

  it("ignores an exchange without a question or an answer", () => {
    expect(addExchange(NO_THREADS, 0, { ask: "", answer: "x" })).toBe(NO_THREADS);
    expect(addExchange(NO_THREADS, -1, ex(1))).toBe(NO_THREADS);
  });
});

describe("clearing and bringing back", () => {
  it("only marks a thread removed, and brings it back", () => {
    const r = withMany(0, [1, 2], withMany(1, [3]));
    const { record: cleared, cleared: n } = clearThreads(r, 0, 50);
    expect(n).toBe(2);
    expect(threadOf(cleared, 0)).toEqual([]);
    expect(threadOf(cleared, 1)).toHaveLength(1);
    // Still there, marked.
    expect(cleared.items).toHaveLength(3);
    const { record: back, restored } = restoreThreads(cleared, 0);
    expect(restored).toBe(2);
    expect(threadOf(back, 0).map((x) => x.ask)).toEqual(["q1", "q2"]);
  });

  it("clears a whole quiz, and Bring back undoes the last clearing first", () => {
    let r = withMany(0, [1], withMany(1, [2]));
    r = clearThreads(r, 1, 10).record;
    r = clearThreads(r, null, 20).record;
    expect(countOf(r).exchanges).toBe(0);
    r = restoreThreads(r, null).record;
    // The clearing at 20 came back (question 0); the one at 10 is still removed.
    expect(threadOf(r, 0)).toHaveLength(1);
    expect(threadOf(r, 1)).toHaveLength(0);
    r = restoreThreads(r, null).record;
    expect(threadOf(r, 1)).toHaveLength(1);
    expect(restoreThreads(r, null).restored).toBe(0);
  });

  it("does nothing when there is nothing to clear", () => {
    expect(clearThreads(NO_THREADS, 0, 1)).toEqual({ record: NO_THREADS, cleared: 0 });
  });
});

describe("a retake", () => {
  it("hides what was asked after answering until the learner answers again", () => {
    const r = addExchange(addExchange(NO_THREADS, 0, ex(1, false)), 0, ex(2, true));
    expect(threadOf(r, 0, false).map((x) => x.ask)).toEqual(["q1"]);
    expect(threadOf(r, 0, true).map((x) => x.ask)).toEqual(["q1", "q2"]);
  });
});

describe("reading a record back", () => {
  it("reads damaged data as empty, and cleans what it keeps", () => {
    expect(readThreads(null)).toBe(NO_THREADS);
    expect(readThreads({ items: "x" })).toBe(NO_THREADS);
    const r = readThreads({
      items: [
        { q: 0, ask: "ok\u202e?", answer: "fine", who: "api", at: 1 },
        { q: "1", ask: "bad", answer: "x" },
        { q: 2, ask: "", answer: "x" },
        "junk",
      ],
    });
    expect(r.items).toEqual([
      { q: 0, ask: "ok?", answer: "fine", who: "api", at: 1, after: false },
    ]);
  });

  it("names the store key after the quiz", () => {
    expect(threadsKey("git-basics-abc")).toBe("threads:git-basics-abc");
  });
});

describe("context for a follow-up", () => {
  it("is the last few exchanges, with long answers cut short", () => {
    const thread = Array.from({ length: 10 }, (_, i) => ({
      ask: `q${i}`,
      answer: "x".repeat(2000),
    }));
    const c = context(thread);
    expect(c).toHaveLength(THREAD_LIMITS.context);
    expect(c[0].ask).toBe("q4");
    expect(c[0].answer.length).toBeLessThanOrEqual(800);
  });
});
