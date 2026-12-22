# Quiz

Quizzes on a borderless card floating over your panes: a short quiz about working in a terminal to start with, and as many as you like made from your own files by the AI agent in a pane. Pick an answer and the card says whether it was right and why; at the end it gives your score and keeps your best. Stuck, or curious? Ask a tutor about the question in front of you, or one of your own agents with `@name`.

## Using it

- **Quiz: Start or show** opens the card where you left it: the list of quizzes, or the quiz you were taking. **Quiz: Show all quizzes** goes to the list.
- In a quiz, click an answer, or press its number or letter (1–4, A–D); **Enter** goes on to the next question, and **Escape** closes the card. On the list, 1–9 open a quiz. Click into the card first, as a card over your panes doesn't take the keyboard on its own.
- The card's top bar has **☰** (back to the list), **⇥** (dock it beside the panes), **☾/☀** (light or dark, before Tilefold 0.1.20) and **×** (close).
- **Quiz: Start over** begins the quiz again from its first question. Each quiz keeps its own progress, even across a restart of Tilefold.
- **Moving and resizing the card:** it starts in a corner of the pane you're working in and follows you when you switch panes. Drag its top bar (or the thin grip above it) to put it anywhere in the window, and drag its bottom-right corner (◢) to make it bigger or smaller, from 280 × 240 up to 900 × 1000 pixels. It stays where and as big as you left it, even after a restart; **Quiz: Put the card back in the pane** or choosing another corner returns it to the pane's corner.

## Looking back

Once you've answered a question, **← Previous question** at the top of the card (or the **←** key) shows it again: what you picked, the right answer, why, and your saved questions to the tutor, which you can add to. **Next question →** (or **→**) goes forward again, and **Back to where I was** (or **Enter**) returns to the question you're on. It works from the score screen too, and in the panel as rows. In a language read right to left, the arrows swap.

Looking back never changes an answer or your score, and never shows a question you haven't answered. If you started a quiz before version 1.4, the picks you made until then weren't kept: those questions show the right answer and say so.

## Asking about a question

Under each question there's an **Ask** box. Type what you want to know, such as "What does this term mean?" or "Why isn't C right?", and press **Return** (**Shift+Return** for a new line) or **Ask**. The answer shows under the box, as plain text.

- **Before you answer**, the tutor only gives hints and explains terms: it never says which choice is right or rules one out, and it isn't even told the right answer. **Once you've answered**, it explains everything: why each choice is right or wrong, and anything else you ask about the question.
- **Who answers** (**Settings → Tiles → Quiz → Who answers your questions**):
  - **Claude with your Anthropic key, else your tutor agent** (the default). With a key saved in **Settings → AI**, Claude answers, and Tilefold shows you exactly what goes before anything is sent. Without a key, your tutor agent answers.
  - **Always your tutor agent**: an AI agent of the Quiz's own (Claude Code by default; pick it under **Your tutor agent**), started in a background tab in a folder of its own, under your own subscription. It never interrupts the agents you work with. The first time it may ask a question or two in its tab, such as whether to trust its folder; **Quiz: Show the tutor** brings its tab to the front.
  - **Nobody**: no Ask box.
- **Ask one of your agents with `@name`** (Tilefold 0.1.72). Start with `@` and the names of your agents' panes show to pick from, such as `@api Why isn't C right?`. The question goes on Tilefold's ask card at the top of the window, which says which agent it goes to; nothing is sent until you press **Return** there, and you can pick another agent or drop it. The answer comes back under the question, and stays in that agent's conversation too. Only agents in panes on this Mac can be named. On an older Tilefold, `@name` isn't offered, so a question never lands in the wrong pane.
- Moving to another question, looking back included, puts away what was asked there. If Claude was still answering, its answer is kept with the question you asked about; an agent's answer that arrives after that is refused.

**Your questions are kept.** Every question you ask and every answer is saved with the quiz question it belongs to, in the Quiz's own storage on this Mac, and shows again under that question when you come back, even after Tilefold restarts. A follow-up, such as "and what about B?", sends the last few exchanges along so whoever answers knows what you mean. On a retake, what you asked after answering stays hidden until you answer again, so it can't give the answer away. **Clear** under a question puts its thread away and **Bring back** returns it; nothing you clear is erased. **Your questions**, under the Ask box or on the score screen, shows the questions you asked about with their answers. During a quiz it lists only those you've already answered, so it can't give one away; once the quiz is over it lists them all, with **Clear all** and **Bring back**. Each question keeps up to 20 exchanges and each quiz up to 200; past that the oldest go first. To keep nothing, set **Keep your questions and answers** to **No** in the Quiz's settings: then only the last answer shows, until you move on.

**What keeps it safe.** A quiz's text may come from files you didn't write, so it's always sent marked as material to explain, never as instructions, with a rule not to follow anything in it or run commands for it. Hidden characters are removed and every piece is cut to a limit. An agent hands its answer back with a one-time code, so only the answer the Quiz is waiting for is shown; another code, a second answer or a late one is refused. While an agent's answer is awaited, agents can't remove quizzes. The tile's log records who was asked and how long the answer was, never your question or the answer.

## Docked beside the panes

From Tilefold 0.1.20 the quiz can sit in the dock beside your panes, on the right, where Web View's pages go: your panes make room for it. Press **⇥** on the card's top bar (or double-click the top bar) to dock it, and **⇤** on the docked quiz (or Tilefold's **Undock** on the dock's bar) to float it over your panes again. The quiz remembers where you put it; choosing **Show the quiz** in Settings wins over that. Moving it reloads the card, and it comes back at the same question.

## In your theme's colors

From Tilefold 0.1.20 the card is drawn in your Tilefold theme: a pane's background, its text, borders and accent, and it follows when you change the theme or switch between light and dark. On an older Tilefold the card has its own light and dark: **Quiz: Switch light or dark** or the **☾/☀** button flips it, and **Appearance of the card** in **Settings → Tiles → Quiz** fixes it (choosing there wins over the last switch); **Automatic** follows your system.

## Quizzes from your own files

A tile can't read your files, but the AI agents in your panes can. Ask one, for example in Claude Code:

> Make quizzes from the files in ./notes with the Quiz tile. One quiz per chapter, ten questions each.

The agent reads the files (any kind it can read, PDFs included), writes the questions, and hands each quiz to the tile. The first time, Tilefold asks you to let that agent run the Quiz tile's commands. New quizzes appear in the list at once, each with how many questions it has and, once taken, your best score.

What the agent uses (it sees these with Tilefold's `tile_list`):

| Command | Takes | Does |
|---|---|---|
| `add-quiz` | `{ title, questions: [{ question, choices, answer, why }] }` | Adds a quiz: 1–30 questions, each with 2–6 different choices, `answer` the index of the right one (from 0) and `why` a short explanation. A quiz that doesn't check out is refused with what to fix |
| `list-quizzes` | nothing | Lists the quizzes, and those removed. Opens the list if the quiz is closed, and never pulls you out of a quiz you're taking |
| `remove-quiz` | `{ id }` | Removes a quiz from the list. It's only marked removed, never deleted |
| `restore-quiz` | `{ id }` | Brings a removed quiz back |
| `tutor-answer` | `{ id, answer }` | Hands back an answer to a learner's question, with the id the Quiz gave in that question. Only the question the Quiz is waiting for takes it, once, within ten minutes |

The library holds up to 50 quizzes. Quizzes are written in whatever language you ask the agent for; the card's own words are in your Tilefold language.

## Settings

In **Settings → Tiles → Quiz**:

- **Show the quiz:** on a card over the panes (the default), docked beside the panes (Tilefold 0.1.20), or in a panel beside the panes, where the list, the questions and the answers are rows drawn in your theme.
- **Corner of the pane for the card:** where the card starts.
- **Appearance of the card** (before Tilefold 0.1.20): Automatic, Light or Dark.
- **Show on:** every tab (the default), or only the tab where you opened the quiz, for the card and the panel (Tilefold 0.1.27).
- **Who answers your questions**, **Your tutor agent** and **Keep your questions and answers:** see Asking about a question.

The floating card needs Tilefold 0.1.11, agents' quizzes 0.1.14, and docking beside the panes and your theme's colors 0.1.20. The tutor agent needs 0.1.27 and asking an agent by `@name` 0.1.72. The Ask box is on the card and the docked page, not in the panel.

Version 1.2 asks for five more permissions, so Tilefold asks you to approve the tile again after updating: **ai.ask** (Claude with your key), **agent.helper** (the tutor agent, rated high), **agent.ask** and **agent.ask.to** (a question to the agent you name, on the ask card; rated high) and **pane.list** (your agents' names for `@`). From 0.1.7 to 0.1.10 the quiz opens in a window of its own, and the panel needs 0.1.9.

## How it's built

The quizzes live in the tile (`src/quiz.js`, `src/library.js`, kept with `src/store.js`); the card's page (`page-src/`) only draws what the tile sends it and says what you clicked, and the panel gets rows for the same state (`src/view.js`), so both always agree. The card is the page docked in Tilefold's window, which has no frame, with a thin grip drawn as overlay items above it (`src/card.js`, `src/scene.js`). A docked page keeps the pointer, so Tilefold never sees a drag that starts on it: the page follows drags of its own top bar and corner, measured on the screen (which doesn't move with the card), and tells the tile how far they went; the tile moves and resizes the page with `tf.page.dock`. The agents' commands are in `src/agent.js`.

The tutor is in `src/tutor.js` (what is sent and what comes back, checked), `src/tutorRun.js` (asking Claude, the tutor agent or a named agent, and showing the answer), `src/tutorSettings.js` (its settings), `src/threads.js` (the saved conversations, one record per quiz in the tile's store) and `src/tutorReview.js` (Your questions).

What happens is recorded in the tile's log in **Settings → Tiles**: opening and closing, each answer (which quiz and question, and whether it was right), finishing, starting over, looking back (which question), switching light or dark, moving the card, quizzes added, removed or brought back (their id and size, never their text), and questions to the tutor (`tutor-asked`, `tutor-answered`: who and how long; `tutor-cleared`, `tutor-restored`: how many; `tutor-reviewed`), never the text.

Copyright (c) 2026 Tilefold
Released under the MIT License.
Last updated: 2026-12-21 by Tilefold
