/* Krillion — pure game rules, scoring, dates, and answer matching.
   No DOM access here so every rule can be unit-tested with Node. */

export const SITE_EPOCH_UTC = Date.UTC(2026, 6, 16);
export const DAY_MS = 86400000;

export const TIERS = {
  one: {
    key: "one",
    label: "One in a Krillion",
    points: 100,
    flavor: "A once-in-a-krillion pull. Trench dweller.",
  },
  deep: {
    key: "deep",
    label: "Deep Cut",
    points: 85,
    flavor: "A seriously deep cut. Nice pull.",
  },
  rare: {
    key: "rare",
    label: "Rare",
    points: 60,
    flavor: "Genuinely uncommon. Nice pull.",
  },
  school: {
    key: "school",
    label: "Schooler",
    points: 30,
    flavor: "Solid — swims with the school.",
  },
  clever: {
    key: "clever",
    label: "Too Clever",
    points: 15,
    flavor: "A famously “obscure” pick. Everyone reaches for it.",
  },
  plankton: {
    key: "plankton",
    label: "Plankton",
    points: 10,
    flavor: "The answer everyone blurts out.",
  },
};

export const TIER_ORDER = ["plankton", "clever", "school", "rare", "deep", "one"];

export const CATEGORIES = [
  { id: "movies", label: "Movies", short: "MOV" },
  { id: "sports", label: "Sports", short: "SPT" },
  { id: "geography", label: "Geography", short: "GEO" },
  { id: "music", label: "Music", short: "MUS" },
  { id: "general", label: "Science & Nature", short: "SCI" },
  { id: "lexicon", label: "Words & Language", short: "LEX" },
];

export const CATEGORY_BY_ID = Object.fromEntries(
  CATEGORIES.map((category) => [category.id, category]),
);

export const MODES = {
  daily: { id: "daily", label: "Daily Dive", prompts: 7, seconds: 25, maxScore: 700 },
  archive: { id: "archive", label: "Archive Dive", prompts: 7, seconds: 25, maxScore: 700 },
  pack: { id: "pack", label: "Themed Pack", prompts: 7, seconds: 25, maxScore: 700 },
  party: { id: "party", label: "Multiplayer", prompts: 7, seconds: 15, maxScore: 700 },
  unlimited: { id: "unlimited", label: "Endless Dive", prompts: Infinity, seconds: 25, maxScore: Infinity },
};

export const RANKS = [
  {
    min: 450,
    id: "krillion",
    title: "ONE IN A KRILLION",
    range: "450+",
    blurb: "A trench-dwelling rarity. What a dive.",
  },
  {
    min: 351,
    id: "deepcut",
    title: "DEEP CUT",
    range: "351–449",
    blurb: "A seriously deep dive.",
  },
  {
    min: 251,
    id: "rare",
    title: "RARE",
    range: "251–350",
    blurb: "Below the thermocline. Nicely done.",
  },
  {
    min: 151,
    id: "schooler",
    title: "SCHOOLER",
    range: "151–250",
    blurb: "Swimming with the school.",
  },
  {
    min: 0,
    id: "plankton",
    title: "PLANKTON",
    range: "0–150",
    blurb: "Plenty of ocean left to explore.",
  },
];

export const DEPTH_ZONES = [
  { min: 6000, id: "hadal", label: "HADAL ZONE" },
  { min: 3000, id: "abyssal", label: "ABYSSAL ZONE" },
  { min: 1040, id: "midnight", label: "MIDNIGHT ZONE" },
  { min: 0, id: "surface", label: "" },
];

/* ------------------------------ dates ------------------------------ */

export function dateKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function isDateKey(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function keyToUTC(value) {
  const [year, month, day] = value.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

function keyFromUTC(ms) {
  const date = new Date(ms);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDaysToKey(key, days) {
  if (!isDateKey(key)) return key;
  return keyFromUTC(keyToUTC(key) + days * DAY_MS);
}

export function daysBetweenKeys(fromKey, toKey) {
  if (!isDateKey(fromKey) || !isDateKey(toKey)) return Infinity;
  return Math.round((keyToUTC(toKey) - keyToUTC(fromKey)) / DAY_MS);
}

export function diveNumber(key = dateKey()) {
  if (!isDateKey(key)) return 1;
  const days = Math.floor((keyToUTC(key) - SITE_EPOCH_UTC) / DAY_MS);
  return Math.max(1, days + 1);
}

export function dateFromKey(key) {
  if (!isDateKey(key)) return new Date();
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day, 12, 0, 0, 0);
}

export function formatDateKey(key) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(dateFromKey(key));
}

export function shortDateKey(key) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(dateFromKey(key));
}

export function yesterdayKey(key = dateKey()) {
  return addDaysToKey(key, -1);
}

/* ---------------------------- randomness ---------------------------- */

export function hashString(value) {
  let hash = 2166136261;
  const text = String(value);
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function mulberry32(seed) {
  let state = seed >>> 0;
  return function random() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededShuffle(items, rngOrSeed) {
  const random = typeof rngOrSeed === "function" ? rngOrSeed : mulberry32(rngOrSeed >>> 0);
  const copy = items.slice();
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap], copy[index]];
  }
  return copy;
}

function drawOne(pool, rng) {
  if (pool.length === 0) return null;
  return pool[Math.floor(rng() * pool.length)];
}

export function pickDailyPrompts(bank, key = dateKey()) {
  if (!Array.isArray(bank) || bank.length === 0) return [];
  const rng = mulberry32(hashString(`krillion:daily:${key}`));
  const categories = [...new Set(bank.map((prompt) => prompt.category))];
  const categoryOrder = seededShuffle(categories, rng);
  const picked = [];

  for (const category of categoryOrder) {
    if (picked.length >= 7) break;
    const pool = bank.filter(
      (prompt) => prompt.category === category && !picked.includes(prompt),
    );
    const prompt = drawOne(pool, rng);
    if (prompt) picked.push(prompt);
  }

  if (picked.length < 7) {
    const rest = seededShuffle(
      bank.filter((prompt) => !picked.includes(prompt)),
      rng,
    );
    for (const prompt of rest) {
      if (picked.length >= 7) break;
      picked.push(prompt);
    }
  }

  return picked.slice(0, 7);
}

export function pickPackPrompts(bank, categoryId, seed = Date.now()) {
  const pool = bank.filter((prompt) => prompt.category === categoryId);
  const rng = mulberry32(hashString(`krillion:pack:${categoryId}:${seed}`));
  return seededShuffle(pool, rng).slice(0, 7);
}

export function pickRandomPrompts(bank, count, rng = Math.random) {
  return seededShuffle(bank, rng).slice(0, Math.max(0, count));
}

/* --------------------------- answer matching --------------------------- */

export function normalizeAnswer(value) {
  return String(value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/#/g, " sharp ")
    .replace(/\+/g, " plus ")
    .replace(/['\u2019\u2018`]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ")
    .replace(/^(the|a|an)\b\s*/, "")
    .trim();
}

export function levenshtein(left, right) {
  if (left === right) return 0;
  if (!left.length) return right.length;
  if (!right.length) return left.length;
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let row = 1; row <= left.length; row += 1) {
    const current = [row];
    for (let column = 1; column <= right.length; column += 1) {
      const cost = left[row - 1] === right[column - 1] ? 0 : 1;
      current[column] = Math.min(
        current[column - 1] + 1,
        previous[column] + 1,
        previous[column - 1] + cost,
      );
    }
    previous = current;
  }
  return previous[right.length];
}

const lookupCache = new Map();

function lookupEntries(prompt) {
  if (lookupCache.has(prompt.id)) return lookupCache.get(prompt.id);
  const entries = [];
  for (const answer of prompt.answers ?? []) {
    const names = [answer.name, ...(answer.aliases ?? [])];
    for (const name of names) {
      const normalized = normalizeAnswer(name);
      if (normalized) {
        entries.push({ normalized, compact: normalized.replace(/\s+/g, ""), answer });
      }
    }
  }
  lookupCache.set(prompt.id, entries);
  return entries;
}

function fuzzyLimit(length) {
  if (length <= 3) return 0;
  if (length <= 6) return 1;
  if (length <= 12) return 2;
  return 3;
}

export function findAnswer(prompt, input) {
  const normalized = normalizeAnswer(input);
  if (!normalized || (prompt.id === "tide-kn" && !normalized.startsWith("kn"))) return null;
  const entries = lookupEntries(prompt);

  const exact = entries.find((entry) => entry.normalized === normalized);
  if (exact) return { answer: exact.answer, fuzzy: false };

  const compact = normalized.replace(/\s+/g, "");
  if (compact.length >= 2) {
    const compactMatch = entries.find((entry) => entry.compact === compact);
    if (compactMatch) return { answer: compactMatch.answer, fuzzy: false };
  }

  if (normalized.length < 4) return null;
  let best = null;
  for (const entry of entries) {
    if (entry.normalized[0] !== normalized[0]) continue;
    if (Math.abs(entry.normalized.length - normalized.length) > 3) continue;
    const distance = levenshtein(normalized, entry.normalized);
    if (distance > fuzzyLimit(entry.normalized.length)) continue;
    if (!best || distance < best.distance) best = { answer: entry.answer, distance };
  }
  if (best && best.distance > 0) return { answer: best.answer, fuzzy: true };
  return null;
}

export function pointsForTier(tierKey) {
  return TIERS[tierKey]?.points ?? 0;
}

export function tierForPoints(points) {
  return TIER_ORDER.find((key) => TIERS[key].points === points) ?? null;
}

/* ----------------------------- scoring ----------------------------- */

export function depthForScore(score) {
  return Math.max(0, Number(score) || 0) * 10;
}

export function zoneForDepth(depth) {
  return DEPTH_ZONES.find((zone) => depth >= zone.min) ?? DEPTH_ZONES[DEPTH_ZONES.length - 1];
}

export function rankForScore(score, maxScore = 700) {
  const scaledScore = maxScore > 0 ? Math.max(0, Number(score) || 0) * 700 / maxScore : 0;
  return RANKS.find((rank) => scaledScore >= rank.min) ?? RANKS[RANKS.length - 1];
}

export function totalScore(results) {
  return results.reduce((sum, result) => sum + (Number(result.points) || 0), 0);
}

export function tierCounts(results) {
  const counts = Object.fromEntries(TIER_ORDER.map((key) => [key, 0]));
  for (const result of results) {
    if (result.tier && counts[result.tier] !== undefined) counts[result.tier] += 1;
  }
  return counts;
}

export function computeStreak(previousStreak, lastKey, key) {
  const previous = Math.max(0, Number(previousStreak) || 0);
  if (!lastKey) return 1;
  const gap = daysBetweenKeys(lastKey, key);
  if (gap === 0) return Math.max(1, previous);
  if (gap === 1) return previous + 1;
  return 1;
}

export function shuffleWithSeed(items, seed) {
  return seededShuffle(items, mulberry32(hashString(seed)));
}

export function secondsLabel(seconds) {
  return `${seconds}s`;
}

/* ------------------------------ sharing ------------------------------ */

export function shareBlock(points) {
  if (points >= 85) return "\u{1F7E6}";
  if (points >= 30) return "\u{1F7E9}";
  if (points > 0) return "\u{1F7E8}";
  return "\u2B1B";
}

export const BUDDIES = [
  { name: "The Krill", days: 0, icon: "🦐" },
  { name: "Schooler", days: 5, icon: "🐟" },
  { name: "Rare Squid", days: 14, icon: "🦑" },
  { name: "Deep Cut Angler", days: 30, icon: "🐡" },
  { name: "Evil Krill", days: 45, icon: "😈" },
  { name: "Hackmanite", days: 60, icon: "💎" },
  { name: "Fossil Krill", days: 75, icon: "🐚" },
  { name: "Mantis Shrimp", days: 100, icon: "🦞" },
  { name: "Leviathan", days: 150, icon: "🐋" },
];

export function buildShareText({mode = "daily", packId, packName, diveNo, score = 0, results = [], url = ""}) {
  const badges = {movies: "🎬", sports: "🏆", geography: "🌍", lexicon: "📖", music: "🎵"};
  const number = diveNo == null ? "" : ` #${diveNo}`;
  const titles = {
    daily: `Krillion${number} 🦐`,
    archive: `Krillion${number} 🦐 ⟲`,
    pack: `Krillion · ${packName || "Themed Pack"} ${badges[packId] || "🦐"}`,
    unlimited: "Krillion · Endless Dive ∞",
    party: "Krillion · Multiplayer Practice 🐡",
  };
  const lines = [titles[mode] || titles.daily, String(score), "", results.map(r => shareBlock(r.points)).join("")];
  if (url) lines.push(url);
  return lines.join("\n");
}
