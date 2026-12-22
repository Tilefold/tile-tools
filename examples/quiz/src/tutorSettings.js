/**
 * Copyright (c) 2026 Tilefold
 * Author: Tilefold
 * Released under the MIT License.
 *
 * Quiz — the tutor's settings, read
 *
 * Who answers, which agent is the tutor, and whether conversations are
 * kept. A missing or unknown value reads as the default. Taken out of
 * tutorRun.js.
 */
import { TUTOR_AGENTS } from "./tutor.js";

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

/** Whether the tutor's questions and answers are kept ("on", the default) or not. */
export function savesThreads(settings) {
  try {
    return settings.get("tutorSave") !== "off";
  } catch {
    return true;
  }
}
