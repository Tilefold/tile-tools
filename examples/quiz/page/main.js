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
// Built by @tilefold/tile-tools from page-src/main.js. Edit the sources, then rebuild.
(() => {
  // page-src/keys.js
  function keyAction(e, view2, rtl = false) {
    if (!e || e.ctrlKey || e.altKey || e.metaKey) return null;
    if (e.key === "Escape") return { type: "close" };
    if (!view2) return null;
    if (view2.screen === "list") {
      const n = /^[1-9]$/.test(String(e.key)) ? Number(e.key) - 1 : -1;
      const quiz = Array.isArray(view2.quizzes) ? view2.quizzes[n] : void 0;
      return quiz ? { type: "open-quiz", id: quiz.id } : null;
    }
    const nav = view2.nav || {};
    if (e.key === (rtl ? "ArrowRight" : "ArrowLeft"))
      return nav.previous ? { type: "previous" } : null;
    if (e.key === (rtl ? "ArrowLeft" : "ArrowRight")) return nav.forward ? { type: "forward" } : null;
    if (nav.current) return e.key === "Enter" ? { type: "current" } : null;
    if (view2.done) return e.key === "Enter" ? { type: "again" } : null;
    if (view2.picked !== null && view2.picked !== void 0) {
      return e.key === "Enter" ? { type: "next" } : null;
    }
    const count = Array.isArray(view2.choices) ? view2.choices.length : 0;
    const key = String(e.key);
    let choice = -1;
    if (/^[1-9]$/.test(key)) choice = Number(key) - 1;
    else if (/^[a-i]$/i.test(key)) choice = key.toUpperCase().charCodeAt(0) - 65;
    return choice >= 0 && choice < count ? { type: "pick", choice } : null;
  }

  // page-src/taps.js
  var DOUBLE_MS = 400;
  var DOUBLE_PX = 4;
  function createDoubleTaps() {
    let pressed = null;
    let last = null;
    const near = (a, b) => Math.abs(a.x - b.x) <= DOUBLE_PX && Math.abs(a.y - b.y) <= DOUBLE_PX;
    return {
      down(at) {
        pressed = { x: at.x, y: at.y };
      },
      up(at) {
        const from = pressed;
        pressed = null;
        if (!from || !near(from, at)) {
          last = null;
          return false;
        }
        const double = !!last && at.time - last.time <= DOUBLE_MS && near(last, at);
        last = double ? null : { x: at.x, y: at.y, time: at.time };
        return double;
      }
    };
  }

  // page-src/main.js
  var bridge = window.tilefold;
  var $ = (id) => document.getElementById(id);
  var darkScheme = window.matchMedia("(prefers-color-scheme: dark)");
  var view = null;
  var docked = false;
  var moveTo = null;
  var send = (message) => {
    if (bridge) bridge.post(message).catch(() => {
    });
  };
  var scheme = () => darkScheme.matches ? "dark" : "light";
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== void 0) node.textContent = text;
    return node;
  }
  function screen(name) {
    for (const id of ["list", "asking", "done", "reviewing"]) $(id).hidden = id !== name;
    $("back").hidden = name === "list";
    $("nav").hidden = true;
  }
  function drawNav(nav) {
    const rtl = document.documentElement.dir === "rtl";
    const [back, on] = rtl ? ["\u2192", "\u2190"] : ["\u2190", "\u2192"];
    link("previous", nav?.previous && `${back} ${nav.previous}`);
    link("forward", nav?.forward && `${nav.forward} ${on}`);
    link("current", nav?.current);
    $("nav").hidden = !nav || !(nav.previous || nav.forward || nav.current);
  }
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
      })
    );
    $("hint").textContent = v.hint;
  }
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
      })
    );
    $("answer").hidden = !v.answered;
    if (v.answered) {
      const kind = v.correct === null ? "" : v.correct ? " right" : " wrong";
      $("result").textContent = v.result;
      $("result").className = `result${kind}`;
      $("why").textContent = v.why;
      $("next").hidden = !v.next;
      $("next").textContent = v.next || "";
      const already = before && before.answered && before.progress === v.progress;
      if (v.next && !already) $("next").focus({ preventScroll: true });
    }
  }
  var names = [];
  var namesAsked = false;
  function suggestions() {
    const text = $("tutor-text").value;
    if (!text.startsWith("@")) return [];
    const typed = text.slice(1).toLowerCase();
    if (names.some((n) => typed.startsWith(`${n.toLowerCase()} `))) return [];
    return names.filter((n) => n.toLowerCase().startsWith(typed.trimStart())).slice(0, 8);
  }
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
      })
    );
  }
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
    $("tutor-asked").hidden = !t.asked;
    $("tutor-asked").textContent = t.asked || "";
    link("tutor-clear", t.clear);
    link("tutor-restore", t.restore);
    link("tutor-review", t.reviewLabel);
    drawNames();
  }
  function link(id, text) {
    $(id).hidden = !text;
    $(id).textContent = text || "";
  }
  function exchanges(list) {
    return (Array.isArray(list) ? list : []).map((x) => {
      const block = el("div", "tutor-exchange");
      block.append(
        el("p", "tutor-asked", x.ask),
        el("p", "tutor-from", x.from),
        el("p", "tutor-answer", x.answer)
      );
      for (const p of block.children) p.dir = p.className === "tutor-from" ? "" : "auto";
      return block;
    });
  }
  function drawReview(v) {
    screen("reviewing");
    $("progress").textContent = v.title;
    $("review-items").replaceChildren(
      ...(Array.isArray(v.items) ? v.items : []).map((item) => {
        const section = el("section", "review-item");
        section.append(el("h2", "review-question", item.question), ...exchanges(item.exchanges));
        return section;
      })
    );
    $("review-empty").textContent = v.empty || "";
    $("review-back").textContent = v.back;
    link("review-clear", v.clearAll);
    link("review-restore", v.restoreAll);
  }
  function askTutor() {
    const text = $("tutor-text").value.trim();
    if (!text || $("tutor-send").disabled) return;
    send({ type: "tutor-ask", text });
    $("tutor-text").value = "";
    drawNames();
  }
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
  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme === "dark" ? "dark" : "light";
    $("theme").textContent = theme === "dark" ? "\u2600" : "\u263E";
  }
  function label(id, text) {
    $(id).title = text || "";
    $(id).setAttribute("aria-label", text || "");
  }
  function follow(el2, type, [xName, yName], skip = () => false) {
    let from = null;
    let pending = null;
    let frame = 0;
    const report = (e, phase) => send({ type, phase, [xName]: e.screenX - from.x, [yName]: e.screenY - from.y });
    const end = (e) => {
      if (!from) return;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      report(e, "end");
      from = null;
      document.body.classList.remove("dragging");
    };
    el2.addEventListener("pointerdown", (e) => {
      if (!docked || e.button !== 0 || skip(e)) return;
      e.preventDefault();
      from = { x: e.screenX, y: e.screenY };
      el2.setPointerCapture(e.pointerId);
      document.body.classList.add("dragging");
      send({ type, phase: "start" });
    });
    el2.addEventListener("pointermove", (e) => {
      if (!from) return;
      pending = e;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (from && pending) report(pending, "move");
      });
    });
    el2.addEventListener("pointerup", end);
    el2.addEventListener("pointercancel", end);
  }
  function setup(m) {
    document.documentElement.lang = m.lang || "en";
    document.documentElement.dir = m.dir === "rtl" ? "rtl" : "ltr";
    const labels = m.labels || {};
    label("close", labels.close);
    label("back", labels.list);
    label("theme", labels.theme);
    label("resize", labels.resize);
    docked = m.docked === true;
    moveTo = m.place === "card" ? "side" : m.place === "side" ? "card" : null;
    $("place").hidden = moveTo === null;
    $("place").textContent = moveTo === "side" ? "\u21E5" : "\u21E4";
    label("place", moveTo === "side" ? labels.dock : labels.float);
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
  var taps = createDoubleTaps();
  var onBar = (e) => docked && e.button === 0 && !e.target.closest("button");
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
    if (e.target instanceof Element && e.target.closest("#tutor")) return;
    if (e.key === "Enter" && e.target instanceof Element && e.target.closest("button")) return;
    const action = keyAction(e, view, document.documentElement.dir === "rtl");
    if (!action) return;
    e.preventDefault();
    send(action);
  });
  send({ type: "hello", scheme: scheme() });
})();
