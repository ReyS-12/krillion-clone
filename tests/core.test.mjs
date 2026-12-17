import test from "node:test";
import assert from "node:assert/strict";

import {
  TIERS,
  TIER_ORDER,
  RANKS,
  DEPTH_ZONES,
  DAY_MS,
  dateKey,
  isDateKey,
  addDaysToKey,
  daysBetweenKeys,
  diveNumber,
  formatDateKey,
  shortDateKey,
  yesterdayKey,
  hashString,
  mulberry32,
  seededShuffle,
  pickDailyPrompts,
  pickPackPrompts,
  pickRandomPrompts,
  normalizeAnswer,
  levenshtein,
  findAnswer,
  pointsForTier,
  tierForPoints,
  depthForScore,
  zoneForDepth,
  rankForScore,
  totalScore,
  tierCounts,
  computeStreak,
  secondsLabel,
  shareBlock,
  buildShareText,
} from "../public/assets/core.js";

const samplePrompt = {
  id: "test-best-picture",
  category: "movies",
  prompt: "Name a Best Picture winner.",
  answers: [
    { name: "Titanic", tier: "plankton" },
    { name: "The Godfather", tier: "school", aliases: ["Godfather"] },
    { name: "Everything Everywhere All at Once", tier: "deep", aliases: ["EEAAO"] },
    { name: "CODA", tier: "one" },
  ],
};

const bank = Array.from({ length: 20 }, (_, index) => ({
  id: `prompt-${index}`,
  category: ["movies", "sports", "geography", "music", "general"][index % 5],
  prompt: `Prompt ${index}`,
  answers: [{ name: `Answer ${index}`, tier: TIER_ORDER[index % TIER_ORDER.length] }],
}));

test("date keys are local, stable, and validate", () => {
  assert.equal(dateKey(new Date("2026-01-05T23:59:00-05:00")), "2026-01-05");
  assert.equal(dateKey(new Date("2026-12-08T00:00:00-05:00")), "2026-12-08");
  assert.equal(isDateKey("2026-01-05"), true);
  assert.equal(isDateKey("2026-1-5"), false);
  assert.equal(isDateKey("not-a-date"), false);
  assert.equal(isDateKey(null), false);
});

test("day arithmetic crosses months and leap days", () => {
  assert.equal(addDaysToKey("2026-02-28", 1), "2026-03-01");
  assert.equal(addDaysToKey("2024-02-28", 1), "2024-02-29");
  assert.equal(addDaysToKey("2024-02-29", 1), "2024-03-01");
  assert.equal(addDaysToKey("2026-01-01", -1), "2025-12-31");
  assert.equal(daysBetweenKeys("2026-01-01", "2026-01-31"), 30);
  assert.equal(daysBetweenKeys("2026-01-31", "2026-01-01"), -30);
  assert.equal(daysBetweenKeys("nope", "2026-01-01"), Infinity);
  assert.equal(yesterdayKey("2026-03-01"), "2026-02-28");
});

test("dive numbers count from the site epoch", () => {
  assert.equal(diveNumber("2026-07-16"), 1);
  assert.equal(diveNumber("2026-12-16"), 154);
  assert.equal(diveNumber("2026-07-15"), 1);
  assert.equal(diveNumber("2026-12-08"), Math.floor((Date.UTC(2026, 11, 8) - Date.UTC(2026, 6, 16)) / DAY_MS) + 1);
  assert.equal(diveNumber("garbage"), 1);
});

test("human dates format without throwing", () => {
  assert.match(formatDateKey("2026-12-08"), /Dec 8, 2026/);
  assert.match(shortDateKey("2026-12-08"), /Dec 8/);
});

test("hash and seeded RNG are deterministic", () => {
  assert.equal(hashString("krillion"), hashString("krillion"));
  assert.notEqual(hashString("krillion"), hashString("krillion2"));
  const a = mulberry32(42);
  const b = mulberry32(42);
  for (let index = 0; index < 10; index += 1) assert.equal(a(), b());
  const shuffled = seededShuffle([1, 2, 3, 4, 5, 6], 99);
  assert.deepEqual([...shuffled].sort(), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(seededShuffle([1, 2, 3], 7), seededShuffle([1, 2, 3], 7));
});

test("daily selection is deterministic, unique, and category-balanced", () => {
  const first = pickDailyPrompts(bank, "2026-04-09");
  const second = pickDailyPrompts(bank, "2026-04-09");
  assert.equal(first.length, 7);
  assert.deepEqual(first.map((prompt) => prompt.id), second.map((prompt) => prompt.id));
  assert.equal(new Set(first.map((prompt) => prompt.id)).size, 7);
  assert.ok(new Set(first.map((prompt) => prompt.category)).size >= 4);

  const other = pickDailyPrompts(bank, "2026-04-10");
  assert.notDeepEqual(first.map((prompt) => prompt.id), other.map((prompt) => prompt.id));
});

test("daily selection handles small banks and empty banks", () => {
  assert.deepEqual(pickDailyPrompts([], "2026-01-01"), []);
  assert.equal(pickDailyPrompts(bank.slice(0, 3), "2026-01-01").length, 3);
  assert.equal(pickDailyPrompts(bank.slice(0, 1), "2026-01-01").length, 1);
});

test("pack and random selection respect category and count", () => {
  const movies = pickPackPrompts(bank, "movies", 1234);
  assert.equal(movies.length, 4);
  assert.ok(movies.every((prompt) => prompt.category === "movies"));
  assert.deepEqual(
    movies.map((prompt) => prompt.id),
    pickPackPrompts(bank, "movies", 1234).map((prompt) => prompt.id),
  );

  const random = pickRandomPrompts(bank, 6, mulberry32(5));
  assert.equal(random.length, 6);
  assert.equal(new Set(random.map((prompt) => prompt.id)).size, 6);
  assert.equal(pickRandomPrompts(bank, 999).length, 20);
  assert.equal(pickRandomPrompts(bank, -4).length, 0);
});

test("answer normalization is forgiving but not sloppy", () => {
  assert.equal(normalizeAnswer("  The   Beatles! "), "beatles");
  assert.equal(normalizeAnswer("AC/DC"), "ac dc");
  assert.equal(normalizeAnswer("Beyoncé"), "beyonce");
  assert.equal(normalizeAnswer("Simon & Garfunkel"), "simon and garfunkel");
  assert.equal(normalizeAnswer("O'Reilly"), "oreilly");
  assert.equal(normalizeAnswer("The"), "");
  assert.equal(normalizeAnswer("C++"), "c plus plus");
  assert.equal(normalizeAnswer("C#"), "c sharp");
  assert.equal(normalizeAnswer(null), "");
  assert.equal(levenshtein("kitten", "sitting"), 3);
  assert.equal(levenshtein("same", "same"), 0);
  assert.equal(levenshtein("", "abc"), 3);
});

test("answer matching accepts exact names, articles, aliases, and typos", () => {
  assert.equal(findAnswer(samplePrompt, "titanic")?.answer.tier, "plankton");
  assert.equal(findAnswer(samplePrompt, "  TITANIC!! ")?.answer.name, "Titanic");
  assert.equal(findAnswer(samplePrompt, "godfather")?.answer.name, "The Godfather");
  assert.equal(findAnswer(samplePrompt, "E.E.A.A.O.")?.answer.name, "Everything Everywhere All at Once");
  assert.equal(findAnswer(samplePrompt, "titanik")?.fuzzy, true);
  assert.equal(findAnswer(samplePrompt, "titanik")?.answer.name, "Titanic");
  assert.equal(findAnswer(samplePrompt, "Avatar"), null);
  assert.equal(findAnswer(samplePrompt, ""), null);
  assert.equal(findAnswer(samplePrompt, "a"), null);
});

test("tiers map to points in both directions", () => {
  assert.deepEqual(Object.fromEntries(TIER_ORDER.map((key) => [key, TIERS[key].points])), {
    one: 100,
    deep: 85,
    rare: 60,
    school: 30,
    clever: 15,
    plankton: 10,
  });
  for (const key of TIER_ORDER) {
    assert.equal(tierForPoints(pointsForTier(key)), key);
  }
  assert.equal(pointsForTier("missing"), 0);
  assert.equal(tierForPoints(999), null);
});

test("depth and zones line up with the ten-metre rule", () => {
  assert.equal(depthForScore(0), 0);
  assert.equal(depthForScore(700), 7000);
  assert.equal(depthForScore(-10), 0);
  assert.equal(depthForScore("45"), 450);
  assert.equal(zoneForDepth(0).id, "surface");
  assert.equal(zoneForDepth(1039).id, "surface");
  assert.equal(zoneForDepth(1040).id, "midnight");
  assert.equal(zoneForDepth(2999).id, "midnight");
  assert.equal(zoneForDepth(3000).id, "abyssal");
  assert.equal(zoneForDepth(5999).id, "abyssal");
  assert.equal(zoneForDepth(6000).id, "hadal");
  assert.equal(zoneForDepth(7000).id, "hadal");
  assert.equal(zoneForDepth(99999).id, "hadal");
  assert.equal(DEPTH_ZONES.length, 4);
});

test("ranks cover the whole score range", () => {
  assert.equal(rankForScore(0).id, "plankton");
  assert.equal(rankForScore(150).id, "plankton");
  assert.equal(rankForScore(151).id, "schooler");
  assert.equal(rankForScore(250).id, "schooler");
  assert.equal(rankForScore(251).id, "rare");
  assert.equal(rankForScore(350).id, "rare");
  assert.equal(rankForScore(351).id, "deepcut");
  assert.equal(rankForScore(449).id, "deepcut");
  assert.equal(rankForScore(450).id, "krillion");
  assert.equal(rankForScore(700).id, "krillion");
  assert.equal(rankForScore(700).title, "ONE IN A KRILLION");
  assert.equal(rankForScore(450).range, "450+");
  assert.equal(rankForScore(225, 350).id, "krillion");
  assert.equal(RANKS[RANKS.length - 1].min, 0);
});

test("totals and tier counts ignore junk", () => {
  const results = [
    { points: 100, tier: "one" },
    { points: 10, tier: "plankton" },
    { points: 0, tier: null },
    { points: 30, tier: "school" },
  ];
  assert.equal(totalScore(results), 140);
  assert.equal(totalScore([]), 0);
  const counts = tierCounts(results);
  assert.equal(counts.one, 1);
  assert.equal(counts.school, 1);
  assert.equal(counts.clever, 0);
  assert.equal(Object.keys(counts).length, TIER_ORDER.length);
});

test("streaks survive repeats, extend by a day, and reset after gaps", () => {
  assert.equal(computeStreak(0, null, "2026-05-01"), 1);
  assert.equal(computeStreak(4, "2026-05-01", "2026-05-01"), 4);
  assert.equal(computeStreak(4, "2026-05-01", "2026-05-02"), 5);
  assert.equal(computeStreak(4, "2026-05-01", "2026-05-03"), 1);
  assert.equal(computeStreak(0, "2026-05-01", "2026-05-02"), 1);
  assert.equal(computeStreak(-5, null, "2026-05-01"), 1);
});

test("share blocks map scores to spoiler-free squares", () => {
  assert.equal(shareBlock(100), "\u{1F7E6}");
  assert.equal(shareBlock(85), "\u{1F7E6}");
  assert.equal(shareBlock(84), "\u{1F7E9}");
  assert.equal(shareBlock(30), "\u{1F7E9}");
  assert.equal(shareBlock(29), "\u{1F7E8}");
  assert.equal(shareBlock(1), "\u{1F7E8}");
  assert.equal(shareBlock(0), "\u2B1B");
});

test("shares use a mode header, score, blank line and spoiler-free grid", () => {
  const run = {diveNo: 12, score: 110, results: [{points:100, answer:"Hidden"}, {points:10}]};
  assert.equal(buildShareText(run), "Krillion #12 🦐\n110\n\n🟦🟨");
  assert.equal(buildShareText({...run,mode:"archive",url:"https://example.org/"}), "Krillion #12 🦐 ⟲\n110\n\n🟦🟨\nhttps://example.org/");
  for (const [packId, badge] of Object.entries({movies:"🎬",sports:"🏆",geography:"🌍",lexicon:"📖"})) {
    assert.ok(buildShareText({...run,mode:"pack",packId,packName:"Test"}).startsWith("Krillion · Test " + badge));
  }
  assert.match(buildShareText({...run,mode:"party"}), /Multiplayer Practice/);
  assert.match(buildShareText({...run,mode:"unlimited"}), /Endless Dive/);
});

test("seconds label stays simple", () => {
  assert.equal(secondsLabel(25), "25s");
  assert.equal(secondsLabel(15), "15s");
});
