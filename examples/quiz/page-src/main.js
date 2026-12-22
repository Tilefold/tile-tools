/**
 * Copyright (c) 2026 Tilefold
 * Author: Tilefold
 * Released under the MIT License.
 *
 * Quiz page
 *
 * The borderless card's content. It draws the view the tile sends: the
 * list of quizzes, or a question with its choices marked, whether the
 * answer was right and why, the next step, or the score at the end. It
 * tells the tile what the user clicked or pressed, and whether the system
 * is light or dark. On a docked card it also follows drags of its own top
 * bar (to move the card) and of its bottom-right corner (to resize it),
 * and reports how far the pointer went since the press: a docked page
 * keeps the pointer, so only the page can see those drags. The distance is
 * measured on the screen, which doesn't move when the card does. Its place
 * button docks the card beside the panes, or floats the docked page again;
 * a double-click on the floating card's top bar docks it too.
 * Where Tilefold gives its theme (0.1.20), the page is drawn in it: the
 * stylesheet reads Tilefold's colors (`--tf-pane`…) first. It keeps no quiz of its own: the tile decides
 * everything, so the card and the panel always agree. All text arrives
 * from the tile in the user's language.
 *
 * Under a question, the tutor's Ask box (when the tile sends one): the
 * learner types a question and presses Return (Shift+Return for a new
 * line) or Ask; typing `@` offers the agents' names, as the tile sent
 * them. Keys typed there are the box's, never the quiz's (1–4, A–D); Esc
 * there leaves the box. The answer shows as plain text.
 *
 * Built into page/main.js with `npx @tilefold/tile-tools build`.
 *
 * Modified 2026-12-21 (tutor): the Ask box, its @name suggestions and the
 *   answer (`tutor-ask`, `tutor-names`). Later the same day: the saved
 *   thread with Clear / Bring back, and "Your questions" after a quiz.
 * Modified 2026-12-21 (looking back): the ways to an earlier question and
 *   back (`previous`, `forward`, `current`); "Your questions" during a
 *   quiz; Next takes the focus only when a question was just answered, so
 *   typing in the Ask box is never interrupted.
 */
import { keyAction } from "./keys.js";
import { createDoubleTaps } from "./taps.js";

const bridge = window.tilefold;
const $ = (id) => document.getElementById(id);
const darkScheme = window.matchMedia("(prefers-color-scheme: dark)");
/** The view last drawn, for the keys. */
let view = null;
/** Whether the card is docked (it moves and resizes from here). */
let docked = false;
/** Where the place button moves the quiz: "side" (from the card) or "card" (from the dock). */
let moveTo = null;

/** Sends a message to the tile; a refused one (the tile is off) is dropped. */
const send = (message) => {
  if (bridge) bridge.post(message).catch(() => {});
};

/** The system's light or dark, as the page sees it. */
const scheme = () => (darkScheme.matches ? "dark" : "light");

/** A new element with a class and text. */
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** Shows one of the card's screens: "list", "asking" or "done". */
function screen(name) {
  for (const id of ["list", "asking", "done", "reviewing"]) $(id).hidden = id !== name;
  $("back").hidden = name === "list";
  $("nav").hidden = true;
}

/** Shows the ways to an earlier question and back that apply, with arrows the way the page reads. */
function drawNav(nav) {
  const rtl = document.documentElement.dir === "rtl";
  const [back, on] = rtl ? ["→", "←"] : ["←", "→"];
  link("previous", nav?.previous && `${back} ${nav.previous}`);
  link("forward", nav?.forward && `${nav.forward} ${on}`);
  link("current", nav?.current);
  $("nav").hidden = !nav || !(nav.previous || nav.forward || nav.current);
}

/** Draws the list of quizzes. */
function drawList(v) {
  screen("list");
  $("progress").textContent = v.title;
  $("quizzes").replaceChildren(
    ...v.quizzes.map((q) => {
      const button = el("button", "quiz");
      button.type = "button";
      button.append(el("span", "quiz-title", q.title), el("span", "quiz-detail", q.detail));
      button.addEventListener("click", () => send({ type: "open-quiz", id: q.id }));
      return button;
    }),
  );
  $("hint").textContent = v.hint;
}

/** Draws a question: its choices as buttons, marked once one is picked. `before` was the view shown. */
function drawQuestion(v, before) {
  screen("asking");
  drawNav(v.nav);
  $("progress").textContent = v.progress;
  $("question").textContent = v.question;
  $("choices").replaceChildren(
    ...v.choices.map((c, i) => {
      const button = el("button", `choice mark-${c.mark}`);
      button.type = "button";
      button.disabled = v.answered;
      button.append(el("span", "letter", c.letter), el("span", "text", c.text));
      button.addEventListener("click", () => send({ type: "pick", choice: i }));
      return button;
    }),
  );
  $("answer").hidden = !v.answered;
  if (v.answered) {
    const kind = v.correct === null ? "" : v.correct ? " right" : " wrong";
    $("result").textContent = v.result;
    $("result").className = `result${kind}`;
    $("why").textContent = v.why;
    $("next").hidden = !v.next;
    $("next").textContent = v.next || "";
    // Only when it was just answered: a redraw never takes the focus from the Ask box.
    const already = before && before.answered && before.progress === v.progress;
    if (v.next && !already) $("next").focus({ preventScroll: true });
  }
}

/** The agents' names the tile sent, for `@`. */
let names = [];
/** Whether the names were asked for again since this question showed. */
let namesAsked = false;

/** The names matching what follows `@` in the box, when it starts with one. */
function suggestions() {
  const text = $("tutor-text").value;
  if (!text.startsWith("@")) return [];
  const typed = text.slice(1).toLowerCase();
  if (names.some((n) => typed.startsWith(`${n.toLowerCase()} `))) return [];
  return names.filter((n) => n.toLowerCase().startsWith(typed.trimStart())).slice(0, 8);
}

/** Shows the names to pick from, as buttons that put `@name ` in the box. */
function drawNames() {
  const list = suggestions();
  $("tutor-names").hidden = list.length === 0;
  $("tutor-names").replaceChildren(
    ...list.map((n) => {
      const button = el("button", "", `@${n}`);
      button.type = "button";
      button.setAttribute("role", "option");
      button.addEventListener("click", () => {
        $("tutor-text").value = `@${n} `;
        $("tutor-text").focus();
        drawNames();
      });
      return button;
    }),
  );
}

/** Draws the tutor under a question, or hides it. */
function drawTutor(t) {
  $("tutor").hidden = !t;
  if (!t) return;
  $("tutor-label").textContent = t.label;
  $("tutor-text").placeholder = t.placeholder;
  $("tutor-send").textContent = t.send;
  $("tutor-send").disabled = t.status === "asking";
  $("tutor-hint").textContent = t.hint || "";
  $("tutor-note").textContent = t.note || "";
  names = Array.isArray(t.names) ? t.names.filter((n) => typeof n === "string") : [];
  $("tutor-thread").replaceChildren(...exchanges(t.thread));
  // The question on its way, until its answer joins the thread.
  $("tutor-asked").hidden = !t.asked;
  $("tutor-asked").textContent = t.asked || "";
  link("tutor-clear", t.clear);
  link("tutor-restore", t.restore);
  link("tutor-review", t.reviewLabel);
  drawNames();
}

/** A button shown with `text`, hidden without. */
function link(id, text) {
  $(id).hidden = !text;
  $(id).textContent = text || "";
}

/** Exchanges as blocks: what was asked, who answered, and the answer, all as text. */
function exchanges(list) {
  return (Array.isArray(list) ? list : []).map((x) => {
    const block = el("div", "tutor-exchange");
    block.append(
      el("p", "tutor-asked", x.ask),
      el("p", "tutor-from", x.from),
      el("p", "tutor-answer", x.answer),
    );
    for (const p of block.children) p.dir = p.className === "tutor-from" ? "" : "auto";
    return block;
  });
}

/** Draws "Your questions": every question asked about, with its exchanges. */
function drawReview(v) {
  screen("reviewing");
  $("progress").textContent = v.title;
  $("review-items").replaceChildren(
    ...(Array.isArray(v.items) ? v.items : []).map((item) => {
      const section = el("section", "review-item");
      section.append(el("h2", "review-question", item.question), ...exchanges(item.exchanges));
      return section;
    }),
  );
  $("review-empty").textContent = v.empty || "";
  $("review-back").textContent = v.back;
  link("review-clear", v.clearAll);
  link("review-restore", v.restoreAll);
}

/** Sends what is in the box to the tutor, and empties it. */
function askTutor() {
  const text = $("tutor-text").value.trim();
  if (!text || $("tutor-send").disabled) return;
  send({ type: "tutor-ask", text });
  $("tutor-text").value = "";
  drawNames();
}

/** Draws the view the tile sent. */
function draw(v) {
  const before = view && view.screen === "quiz" && !view.done ? view : null;
  if (v.progress !== before?.progress) namesAsked = false;
  view = v;
  if (v.screen === "list") return drawList(v);
  if (v.screen === "review") return drawReview(v);
  if (v.done) {
    screen("done");
    $("progress").textContent = v.title;
    $("score").textContent = v.score;
    $("again").textContent = v.again;
    link("review", v.review);
    drawNav(v.nav);
    return;
  }
  drawQuestion(v, before);
  drawTutor(v.tutor || null);
}

/** Draws the card light or dark. */
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme === "dark" ? "dark" : "light";
  $("theme").textContent = theme === "dark" ? "☀" : "☾";
}

/** Labels a header button for screen readers and as its tooltip. */
function label(id, text) {
  $(id).title = text || "";
  $(id).setAttribute("aria-label", text || "");
}

/**
 * Follows drags that start on `el` and reports them to the tile as
 * `{ type, phase, <x>, <y> }`: `start`, then `move` at most once a frame,
 * then `end`, with how far the pointer went since the press. `skip` leaves
 * presses on some parts alone (the bar's buttons).
 */
function follow(el, type, [xName, yName], skip = () => false) {
  let from = null;
  let pending = null;
  let frame = 0;
  const report = (e, phase) =>
    send({ type, phase, [xName]: e.screenX - from.x, [yName]: e.screenY - from.y });
  const end = (e) => {
    if (!from) return;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    report(e, "end");
    from = null;
    document.body.classList.remove("dragging");
  };
  el.addEventListener("pointerdown", (e) => {
    if (!docked || e.button !== 0 || skip(e)) return;
    e.preventDefault();
    from = { x: e.screenX, y: e.screenY };
    el.setPointerCapture(e.pointerId);
    document.body.classList.add("dragging");
    send({ type, phase: "start" });
  });
  el.addEventListener("pointermove", (e) => {
    if (!from) return;
    pending = e;
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (from && pending) report(pending, "move");
    });
  });
  el.addEventListener("pointerup", end);
  el.addEventListener("pointercancel", end);
}

/** Takes the page's language, labels and appearance. */
function setup(m) {
  document.documentElement.lang = m.lang || "en";
  document.documentElement.dir = m.dir === "rtl" ? "rtl" : "ltr";
  const labels = m.labels || {};
  label("close", labels.close);
  label("back", labels.list);
  label("theme", labels.theme);
  label("resize", labels.resize);
  docked = m.docked === true;
  // The place button: dock the card beside the panes, or float the docked page.
  moveTo = m.place === "card" ? "side" : m.place === "side" ? "card" : null;
  $("place").hidden = moveTo === null;
  $("place").textContent = moveTo === "side" ? "⇥" : "⇤";
  label("place", moveTo === "side" ? labels.dock : labels.float);
  // Tilefold's theme draws the page: its own light and dark switch steps aside.
  $("theme").hidden = m.themed === true;
  document.body.toggleAttribute("data-docked", docked);
  applyTheme(m.theme);
}

if (bridge) {
  bridge.onMessage((m) => {
    if (!m || typeof m !== "object") return;
    if (m.do === "setup") setup(m);
    if (m.do === "theme") applyTheme(m.theme);
    if (m.do === "show" && m.view) draw(m.view);
  });
}

$("next").addEventListener("click", () => send({ type: "next" }));
$("again").addEventListener("click", () => send({ type: "again" }));
$("back").addEventListener("click", () => send({ type: "list" }));
$("theme").addEventListener("click", () => send({ type: "theme" }));
$("place").addEventListener("click", () => moveTo && send({ type: "place", to: moveTo }));
$("close").addEventListener("click", () => send({ type: "close" }));
follow(document.querySelector("header"), "move", ["dx", "dy"], (e) => !!e.target.closest("button"));
// A double-click on the floating card's top bar (not on its buttons) docks
// the quiz beside the panes, as the place button does.
const taps = createDoubleTaps();
const onBar = (e) => docked && e.button === 0 && !e.target.closest("button");
document.querySelector("header").addEventListener("pointerdown", (e) => {
  if (onBar(e)) taps.down({ x: e.screenX, y: e.screenY });
});
document.querySelector("header").addEventListener("pointerup", (e) => {
  if (!onBar(e)) return;
  const double = taps.up({ x: e.screenX, y: e.screenY, time: e.timeStamp });
  if (double && moveTo === "side") send({ type: "place", to: "side" });
});
follow($("resize"), "resize", ["dw", "dh"]);
darkScheme.addEventListener("change", () => send({ type: "scheme", scheme: scheme() }));
for (const id of ["previous", "forward", "current"]) {
  $(id).addEventListener("click", () => send({ type: id }));
}
$("tutor-review").addEventListener("click", () => send({ type: "tutor-review" }));
$("tutor-clear").addEventListener("click", () => send({ type: "tutor-clear" }));
$("tutor-restore").addEventListener("click", () => send({ type: "tutor-restore" }));
$("review").addEventListener("click", () => send({ type: "tutor-review" }));
$("review-back").addEventListener("click", () => send({ type: "tutor-review-close" }));
$("review-clear").addEventListener("click", () => send({ type: "tutor-clear-all" }));
$("review-restore").addEventListener("click", () => send({ type: "tutor-restore-all" }));
$("tutor").addEventListener("submit", (e) => {
  e.preventDefault();
  askTutor();
});
$("tutor-text").addEventListener("input", () => {
  // The first @ asks the tile for the agents' names as they are now.
  if (!namesAsked && $("tutor-text").value.startsWith("@")) {
    namesAsked = true;
    send({ type: "tutor-names" });
  }
  drawNames();
});
$("tutor-text").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    askTutor();
  } else if (e.key === "Escape") {
    e.preventDefault();
    $("tutor-text").blur();
  }
});
document.addEventListener("keydown", (e) => {
  // Keys typed in the Ask box are the box's, never the quiz's.
  if (e.target instanceof Element && e.target.closest("#tutor")) return;
  // Enter on a button presses that button.
  if (e.key === "Enter" && e.target instanceof Element && e.target.closest("button")) return;
  const action = keyAction(e, view, document.documentElement.dir === "rtl");
  if (!action) return;
  e.preventDefault();
  send(action);
});

send({ type: "hello", scheme: scheme() });
