import test from "node:test";
import assert from "node:assert/strict";
import {accessible} from "../public/assets/accessible.js";

import {
  PROMPTS,
  PROMPT_BY_ID,
  PACKS,
  PACK_BY_ID,
  promptsForPack,
  contentIssues,
} from "../public/assets/content.js";
import {
  CATEGORIES,
  CATEGORY_BY_ID,
  TIERS,
  TIER_ORDER,
  normalizeAnswer,
  findAnswer,
  pickDailyPrompts,
  addDaysToKey,
  totalScore,
  depthForScore,
} from "../public/assets/core.js";

const REQUIRED_TIERS = ["one", "deep", "rare", "school", "plankton"];
const CATEGORY_IDS = CATEGORIES.map((category) => category.id);

test("new runs exclude narrow research lists and include original accessible prompts",()=>{
  assert.ok(accessible.length >= 12);
  for(const p of accessible){
    assert.ok(PROMPTS.includes(p));
    assert.ok(p.answers.length>=24,p.id);
    assert.ok(p.answers.find(a=>a.tier==="one")?.note.length>15,p.id);
  }
  for(const p of PROMPTS){
    assert.doesNotMatch(p.prompt,/quarterfinalist|Census Bureau|a track on|at the \d{4} (Oscars|ceremony)/i);
  }
  // Saved historical rounds can still resolve their original prompt IDs.
  assert.ok(PROMPT_BY_ID.has("wc-1990"));
  assert.ok(!PROMPTS.some(p=>p.id==="wc-1990"));
});

test("content bank passes its own integrity checks", () => {
  assert.deepEqual(contentIssues(), []);
});

test("prompt count, ids, and text are unique", () => {
  assert.equal(PROMPTS.length, 300);
  const ids = PROMPTS.map((prompt) => prompt.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(PROMPT_BY_ID.size >= PROMPTS.length, "legacy IDs remain available to saved runs");

  const promptTexts = PROMPTS.map((prompt) => normalizeAnswer(prompt.prompt));
  assert.equal(new Set(promptTexts).size, promptTexts.length);
});

test("every prompt is well formed", () => {
  for (const prompt of PROMPTS) {
    assert.equal(typeof prompt.id, "string");
    assert.ok(prompt.id.length > 3, `bad id ${prompt.id}`);
    assert.ok(CATEGORY_IDS.includes(prompt.category), `${prompt.id} has unknown category`);
    assert.equal(typeof prompt.prompt, "string");
    assert.ok(prompt.prompt.length > 10, `${prompt.id} prompt too short`);
    assert.match(prompt.prompt, /[.?]$/, `${prompt.id} prompt lacks final punctuation`);
    assert.equal(typeof prompt.hint, "string");
    assert.ok(prompt.hint.length > 5, `${prompt.id} hint too short`);
    assert.ok(Array.isArray(prompt.answers));
    assert.ok(prompt.answers.length >= 7, `${prompt.id} has only ${prompt.answers.length} answers`);
  }
});

test("every answer has a valid tier, name, aliases, and note shape", () => {
  for (const prompt of PROMPTS) {
    for (const answer of prompt.answers) {
      assert.equal(typeof answer.name, "string");
      assert.equal(answer.name, answer.name.trim(), `${prompt.id} has padded answer name`);
      assert.ok(answer.name.length > 0);
      assert.ok(TIER_ORDER.includes(answer.tier), `${prompt.id}/${answer.name} has bad tier`);
      if (answer.aliases !== undefined) {
        assert.ok(Array.isArray(answer.aliases));
        for (const alias of answer.aliases) {
          assert.equal(typeof alias, "string");
          assert.equal(alias, alias.trim());
          assert.ok(alias.length > 0);
        }
      }
      if (answer.note !== undefined) {
        assert.equal(typeof answer.note, "string");
        assert.ok(answer.note.length > 0);
      }
    }
  }
});

test("every prompt can score any rarity from one in a krillion down to plankton", () => {
  for (const prompt of PROMPTS) {
    for (const tier of REQUIRED_TIERS) {
      const hasTier = prompt.answers.some((answer) => answer.tier === tier);
      assert.ok(hasTier, `${prompt.id} has no ${tier} answer`);
    }
  }
  assert.ok(
    PROMPTS.some((prompt) => prompt.answers.some((answer) => answer.tier === "clever")),
    "the clever tier is never used",
  );
});

test("names and aliases do not collide inside a prompt", () => {
  for (const prompt of PROMPTS) {
    const owners = new Map();
    prompt.answers.forEach((answer, answerIndex) => {
      const names = [answer.name, ...(answer.aliases ?? [])];
      for (const name of names) {
        const normalized = normalizeAnswer(name);
        assert.ok(normalized.length > 0, `${prompt.id} has a name that normalizes to nothing`);
        const owner = owners.get(normalized);
        assert.ok(
          owner === undefined || owner === answerIndex,
          `${prompt.id} aliases two answers to "${name}"`,
        );
        owners.set(normalized, answerIndex);
      }
    });
  }
});

test("aliases resolve to their own answer", () => {
  for (const prompt of PROMPTS) {
    for (const answer of prompt.answers) {
      for (const alias of answer.aliases ?? []) {
        const found = findAnswer(prompt, alias);
        assert.ok(found, `${prompt.id} cannot find alias "${alias}"`);
        assert.equal(found.answer.name, answer.name, `${prompt.id} alias "${alias}" maps wrong`);
      }
    }
  }
});

test("category counts match the pack lineup", () => {
  const counts = {};
  for (const prompt of PROMPTS) counts[prompt.category] = (counts[prompt.category] ?? 0) + 1;
  assert.deepEqual(counts, {
    movies: 46,
    sports: 48,
    geography: 55,
    music: 41,
    general: 68,
    lexicon: 42,
  });
  assert.equal(Object.values(counts).reduce((sum, count) => sum + count, 0), PROMPTS.length);
});

test("packs are unique, valid, and have enough prompts", () => {
  assert.equal(PACKS.length, 5);
  const ids = PACKS.map((pack) => pack.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(PACK_BY_ID.size, PACKS.length);

  for (const pack of PACKS) {
    assert.ok(CATEGORY_IDS.includes(pack.category), `${pack.id} has unknown category`);
    assert.equal(pack.id, pack.category);
    assert.ok(["coral", "mint", "gold", "violet"].includes(pack.accent));
    assert.equal(typeof pack.name, "string");
    assert.equal(typeof pack.kicker, "string");
    assert.equal(typeof pack.blurb, "string");
    assert.ok(pack.blurb.length > 30);

    const pool = promptsForPack(pack.id);
    assert.ok(pool.length >= 7, `${pack.id} has only ${pool.length} prompts`);
    assert.ok(pool.every((prompt) => prompt.category === pack.category));
  }
  assert.ok(PACKS.some((pack) => pack.id === "lexicon"));
  assert.ok(PACKS.some((pack) => pack.id === "music"), "restore the live music pack");
});

test("a year of daily dives is playable and can always reach 700", () => {
  for (let index = 0; index < 365; index += 1) {
    const key = addDaysToKey("2026-01-01", index);
    const picks = pickDailyPrompts(PROMPTS, key);
    assert.equal(picks.length, 7, `${key} returns ${picks.length} prompts`);
    assert.equal(new Set(picks.map((prompt) => prompt.id)).size, 7, `${key} repeats a prompt`);
    assert.ok(
      new Set(picks.map((prompt) => prompt.category)).size >= 4,
      `${key} is not category-balanced`,
    );

    const results = picks.map((prompt) => {
      const one = prompt.answers.find((answer) => answer.tier === "one");
      assert.ok(one, `${prompt.id} has no one-tier answer`);
      const found = findAnswer(prompt, one.name);
      assert.ok(found, `${prompt.id} cannot match its own answer`);
      return { points: TIERS[found.answer.tier].points };
    });

    assert.equal(totalScore(results), 700, `${key} cannot reach a perfect score`);
    assert.equal(depthForScore(totalScore(results)), 7000);
  }
});

test("every category can fill a seven-prompt pack run", () => {
  for (const category of CATEGORY_IDS) {
    const pool = promptsForPack(category);
    assert.ok(pool.length >= 7, `${category} pack pool is short`);
  }
  assert.equal(promptsForPack("not-a-pack").length, 0);
});

test("category metadata is complete", () => {
  assert.equal(CATEGORY_BY_ID.movies.label, "Movies");
  assert.equal(CATEGORY_BY_ID.sports.short, "SPT");
  for (const category of CATEGORIES) {
    assert.ok(category.label);
    assert.ok(category.short);
    assert.equal(CATEGORY_BY_ID[category.id], category);
  }
});

test("expanded questions carry sources and canonical spellings round-trip", () => {
  for (const p of PROMPTS.slice(64)) {
    if (p.origin !== "original") assert.equal(new URL(p.source).protocol, "https:");
    for (const a of p.answers) assert.equal(findAnswer(p,a.name)?.answer,a);
  }
});
