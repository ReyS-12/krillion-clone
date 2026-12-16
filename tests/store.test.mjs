import test from "node:test";
import assert from "node:assert/strict";

import { defaultState, recordDaily } from "../public/assets/store.js";

test("settings defaults match the researched controls", () => {
  const state = defaultState();
  assert.equal(state.settings.lowPower, false);
  assert.equal(state.settings.colorblind, false);
  assert.equal(state.settings.answerCorrections, true);
  assert.equal(state.settings.clearRejected, false);
  assert.equal(state.settings.shareLink, false);
});

test("best streak remembers the longest completed daily run", () => {
  const state = defaultState();
  recordDaily(state, "2026-05-01", []);
  recordDaily(state, "2026-05-02", []);
  recordDaily(state, "2026-05-03", []);
  assert.equal(state.stats.bestStreak, 3);

  recordDaily(state, "2026-05-05", []);
  assert.equal(state.stats.streak, 1);
  assert.equal(state.stats.bestStreak, 3);
});

test("older histories unlock buddies and an unearned saved choice falls back", async () => {
  const {loadState} = await import("../public/assets/store.js");
  const history = Object.fromEntries([1,2,3,4,5].map(day => ["2026-09-0"+day, {results:[]}]));
  const raw = {settings:{buddy:"Schooler"},dailyHistory:history};
  const previous = globalThis.window;
  globalThis.window = {localStorage:{getItem:()=>JSON.stringify(raw)}};
  try {
    assert.equal(loadState().stats.bestStreak,5);
    assert.equal(loadState().settings.buddy,"Schooler");
    raw.settings.buddy="Leviathan";
    assert.equal(loadState().settings.buddy,"The Krill");
  } finally {
    if (previous) globalThis.window=previous;
    else delete globalThis.window;
  }
});
