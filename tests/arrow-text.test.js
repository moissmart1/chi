/* Copyright (c) 2026 moissmart1. All rights reserved. No licence is granted: do not copy, adapt or reuse this code or design, and do not use it to train or prompt an AI system to reproduce it. See LICENSE. */
// The arrow ↗ (U+2197) on its own is drawn as a blue emoji box on an iPhone (the version 12 iPhone check);
// written with the text selector, "↗\uFE0E", it prints as a letter in the line's own ink. Every string of
// Days, a stop's page, the history lines and the next ticket carries it so. Comments may name the arrow bare.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const FILES = ["js/views/ticket.js", "js/views/days.js", "js/views/slip.js", "js/views/history.js", "js/views/nextticket.js", "js/nextticket.js", "js/daypage.js", "js/nuggets.js"];

test("no bare ↗ in a string of Days, the stop's page, the history lines or the next ticket", () => {
  const bare = [];
  for (const f of FILES) {
    readFileSync(new URL("../" + f, import.meta.url), "utf8").split("\n").forEach((line, i) => {
      const code = line.replace(/^\s*(\/\/|\*|\/\*).*$/, "").replace(/\s\/\/\s.*$/, "");
      for (let at = code.indexOf("↗"); at >= 0; at = code.indexOf("↗", at + 1)) {
        const next = code.slice(at + 1, at + 7);
        if (next !== "\\uFE0E" && !next.startsWith("\uFE0E")) bare.push(f + ":" + (i + 1));
      }
    });
  }
  assert.deepEqual(bare, []);
});
