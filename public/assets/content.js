import {CLASSIC_PROMPTS as launch, EXPANSION as researchedPrompts, PROMPTS as deployed, PACK_BY_ID as livePacks} from "./pages-bank.js";
export const CLASSIC_PROMPTS = [...launch,
{
  "id": "lexicon-small",
  "category": "lexicon",
  "prompt": "Name a synonym for very small.",
  "hint": "From everyday words to the tiniest imaginable scale.",
  "answers": [
    {"name": "Tiny", "tier": "plankton"},
    {"name": "Little", "tier": "plankton"},
    {"name": "Petite", "tier": "clever"},
    {"name": "Compact", "tier": "school"},
    {"name": "Diminutive", "tier": "rare"},
    {"name": "Microscopic", "tier": "deep"},
    {"name": "Infinitesimal", "tier": "one"}
  ]
},
{
  "id": "lexicon-wander",
  "category": "lexicon",
  "prompt": "Name a verb meaning to wander without a fixed route.",
  "hint": "Think of a long, unplanned walk.",
  "answers": [
    {"name": "Wander", "tier": "plankton"},
    {"name": "Explore", "tier": "clever"},
    {"name": "Roam", "tier": "school"},
    {"name": "Stroll", "tier": "school"},
    {"name": "Meander", "tier": "rare"},
    {"name": "Perambulate", "tier": "deep"},
    {"name": "Peregrinate", "tier": "one"}
  ]
},
{
  "id": "lexicon-ology",
  "category": "lexicon",
  "prompt": "Name a field of study with a name that ends in -ology.",
  "hint": "There are familiar sciences and very specialized ones.",
  "answers": [
    {"name": "Biology", "tier": "plankton"},
    {"name": "Psychology", "tier": "clever"},
    {"name": "Geology", "tier": "school"},
    {"name": "Zoology", "tier": "school"},
    {"name": "Etymology", "tier": "rare"},
    {"name": "Myrmecology", "tier": "deep"},
    {"name": "Limnology", "tier": "one"}
  ]
},
{
  "id": "lexicon-silent-letter",
  "category": "lexicon",
  "prompt": "Name a word with a silent first consonant.",
  "hint": "The spelling keeps a sound the voice leaves out.",
  "answers": [
    {"name": "Knee", "tier": "plankton"},
    {"name": "Know", "tier": "plankton"},
    {"name": "Gnome", "tier": "clever"},
    {"name": "Write", "tier": "school"},
    {"name": "Psalm", "tier": "rare"},
    {"name": "Mnemonic", "tier": "deep"},
    {"name": "Ptarmigan", "tier": "one"}
  ]
},
{
  "id": "lexicon-angry",
  "category": "lexicon",
  "prompt": "Name a synonym for angry.",
  "hint": "From mildly annoyed to absolutely furious.",
  "answers": [
    {"name": "Mad", "tier": "plankton"},
    {"name": "Upset", "tier": "plankton"},
    {"name": "Cross", "tier": "clever"},
    {"name": "Irate", "tier": "school"},
    {"name": "Incensed", "tier": "rare"},
    {"name": "Apoplectic", "tier": "deep"},
    {"name": "Choleric", "tier": "one"}
  ]
},
{
  "id": "lexicon-vowels",
  "category": "lexicon",
  "prompt": "Name an English word that contains all five vowels.",
  "hint": "The vowels can appear in any order.",
  "answers": [
    {"name": "Sequoia", "tier": "plankton"},
    {"name": "Education", "tier": "clever"},
    {"name": "Equation", "tier": "school"},
    {"name": "Unquestionably", "tier": "school"},
    {"name": "Facetious", "tier": "rare"},
    {"name": "Abstemious", "tier": "deep"},
    {"name": "Eunoia", "tier": "one"}
  ]
},
{
  "id": "lexicon-happy",
  "category": "lexicon",
  "prompt": "Name a synonym for happy.",
  "hint": "There are plain, bright, and rather literary choices.",
  "answers": [
    {"name": "Glad", "tier": "plankton"},
    {"name": "Cheerful", "tier": "clever"},
    {"name": "Joyful", "tier": "school"},
    {"name": "Merry", "tier": "school"},
    {"name": "Elated", "tier": "rare"},
    {"name": "Jubilant", "tier": "deep"},
    {"name": "Ebullient", "tier": "one"}
  ]
}
];

import {broad} from "./broad.js";
import {collection} from "./collection.js";
import {accessible} from "./accessible.js";
import {QUESTIONS_C} from "./questions-c.js";
import {QUESTIONS_D} from "./questions-d.js";
const originals = [...CLASSIC_PROMPTS, ...researchedPrompts];
const expanded = new Map(broad.map(q => [q.id,q]));
const previous = [...originals.map(q=>expanded.get(q.id) || q), ...broad.filter(q=>!originals.some(o=>o.id===q.id))];
// Keep old IDs resolvable for saved runs, but stop serving year/album-specific
// research lists in new runs. Broad replacement entries take precedence.
const legacyPrompts = [...previous, ...collection];
const excluded = new Set(["music-taylor-album", "open-14", "open-15", "open-23", "open-29", "open-38", "open-39", "open-44", "movies-acting-all", "movies-picture-all"]);
const activeIds = new Set([...CLASSIC_PROMPTS, ...broad, ...collection].map(q=>q.id));
export const PROMPTS = [...legacyPrompts.filter(q=>activeIds.has(q.id) && !excluded.has(q.id)), ...accessible, ...QUESTIONS_C, ...QUESTIONS_D];
export const PARTY_POOL = PROMPTS.filter(q=>q.answers.length>=24 && !["movies-acting-all","movies-picture-all","music-beatles","movies-best-picture"].includes(q.id));
export function pagesPool(key) {
  return key <= "2026-12-09" ? launch : deployed;
}
export function dailyPool(key) {
  if (key < "2026-12-16") return pagesPool(key);
  return PROMPTS.filter(q=>q.answers.length>=24);
}
export const PROMPT_BY_ID = new Map([...legacyPrompts, ...PROMPTS].map((prompt) => [prompt.id, prompt]));

export const PACKS = [
  livePacks.get("music"),
  {
    id: "lexicon",
    category: "lexicon",
    name: "Words & Language (English)",
    kicker: "THE LEXICON",
    blurb: "Seven chapters of synonyms, spelling, and curious words in this original local pack.",
    accent: "violet",
  },
  {
    id: "movies",
    category: "movies",
    name: "At the Movies",
    kicker: "REELS & RARITIES",
    blurb: "Winners, capes, sharks, and one-word classics. Seven prompts from the dark of the theater.",
    accent: "coral",
  },
  {
    id: "sports",
    category: "sports",
    name: "Sports",
    kicker: "DEEP BENCH",
    blurb: "Champions, positions, host cities, and the names on the back of the jersey.",
    accent: "mint",
  },
  {
    id: "geography",
    category: "geography",
    promptCount: 13,
    name: "Geography",
    kicker: "EDGES OF THE MAP",
    blurb: "Borders, capitals, coasts, and the islands you had to look up twice.",
    accent: "gold",
  },
];

export const PACK_BY_ID = new Map(PACKS.map((pack) => [pack.id, pack]));

export function promptsForPack(packId) {
  return PROMPTS.filter((prompt) => prompt.category === packId);
}

/* Basic integrity checks used by the test suite. */
export function contentIssues() {
  const issues = [];
  const ids = new Set();
  for (const prompt of PROMPTS) {
    if (ids.has(prompt.id)) issues.push(`duplicate prompt id: ${prompt.id}`);
    ids.add(prompt.id);
    if (!prompt.answers || prompt.answers.length < 4) {
      issues.push(`prompt ${prompt.id} has fewer than four answers`);
    }
    const seen = new Set();
    for (const answer of prompt.answers ?? []) {
      const key = answer.name.toLowerCase();
      if (seen.has(key)) issues.push(`prompt ${prompt.id} repeats answer: ${answer.name}`);
      seen.add(key);
      if (!["one", "deep", "rare", "school", "clever", "plankton"].includes(answer.tier)) {
        issues.push(`prompt ${prompt.id} has bad tier on ${answer.name}`);
      }
    }
  }
  for (const pack of PACKS) {
    const pool = promptsForPack(pack.category);
    if (pool.length < 7) issues.push(`pack ${pack.id} has only ${pool.length} prompts`);
  }
  return issues;
}
