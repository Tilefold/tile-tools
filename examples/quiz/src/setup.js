/**
 * Copyright (c) 2026 Tilefold
 * Author: Tilefold
 * Released under the MIT License.
 *
 * Quiz — what the page gets when it says hello
 *
 * The `setup` message: the page's language and direction, light or dark,
 * whether Tilefold's theme draws it, whether it moves and resizes itself
 * (only on the floating card), which way its place button moves it, and
 * its buttons' labels, all in the user's language. Taken out of run.js.
 */

/**
 * @param {any} tf
 * @param {{ theme: string, themed: boolean, where: string | null, canSide: boolean }} o
 */
export function setupMessage(tf, o) {
  return {
    do: "setup",
    lang: tf.t("page-lang"),
    dir: tf.t("page-dir"),
    theme: o.theme,
    // Tilefold's theme draws the page: its own light and dark step aside.
    themed: o.themed,
    // Only the floating card moves and resizes from the page.
    docked: o.where === "card",
    // Which way it can move: to the dock from the card, back from the dock.
    place: o.where === "card" && o.canSide ? "card" : o.where === "side" ? "side" : null,
    labels: {
      close: tf.t("page-close"),
      list: tf.t("list-back"),
      theme: tf.t("page-theme"),
      resize: tf.t("page-resize"),
      dock: tf.t("page-dock"),
      float: tf.t("page-float"),
    },
  };
}
