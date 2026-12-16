/* Krillion — local persistence.
   The whole game lives in one localStorage record plus a small draft
   record for an in-progress daily dive. */

import {
  BUDDIES,
  daysBetweenKeys,
  TIER_ORDER,
  totalScore,
  computeStreak,
} from "./core.js";

export const STORAGE_KEY = "krillion.state.v1";
export const DRAFT_KEY = "krillion.draft.v1";
export const STATE_VERSION = 1;
export const HISTORY_LIMIT = 60;

let fallbackState = null;
let storageAvailable = true;

function baseTierCounts() {
  const counts = Object.fromEntries(TIER_ORDER.map((key) => [key, 0]));
  counts.miss = 0;
  return counts;
}

export function defaultState() {
  return {
    version: STATE_VERSION,
    createdAt: Date.now(),
    settings: {
      sound: true,
      reduceMotion: false,
      lowPower: false,
      colorblind: false,
      answerCorrections: true,
      clearRejected: false,
      shareLink: false,
      skin: "coral",
      buddy: "The Krill",
    },
    stats: {
      streak: 0,
      bestStreak: 0,
      lastDailyKey: null,
      dailies: 0,
      practice: 0,
      totalPoints: 0,
      bestDaily: 0,
      tierCounts: baseTierCounts(),
    },
    dailyHistory: {},
    archiveHistory: {},
    packs: {},
    unlimited: { best: 0, bestCount: 0, runs: 0 },
    party: { best: 0, runs: 0 },
    history: [],
  };
}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function mergeState(raw) {
  const base = defaultState();
  if (!isObject(raw)) return base;

  if (isObject(raw.settings)) {
    if (typeof raw.settings.sound === "boolean") base.settings.sound = raw.settings.sound;
    if (typeof raw.settings.reduceMotion === "boolean") base.settings.reduceMotion = raw.settings.reduceMotion;
    for (const key of ["lowPower", "colorblind", "answerCorrections", "clearRejected", "shareLink"]) {
      if (typeof raw.settings[key] === "boolean") base.settings[key] = raw.settings[key];
    }
    if (["coral", "mint", "gold"].includes(raw.settings.skin)) base.settings.skin = raw.settings.skin;
  }

  if (isObject(raw.stats)) {
    const numeric = ["streak", "bestStreak", "dailies", "practice", "totalPoints", "bestDaily"];
    for (const key of numeric) {
      if (Number.isFinite(raw.stats[key])) base.stats[key] = Math.max(0, raw.stats[key]);
    }
    if (typeof raw.stats.lastDailyKey === "string") base.stats.lastDailyKey = raw.stats.lastDailyKey;
    base.stats.tierCounts = baseTierCounts();
    if (isObject(raw.stats.tierCounts)) {
      for (const key of Object.keys(base.stats.tierCounts)) {
        if (Number.isFinite(raw.stats.tierCounts[key])) {
          base.stats.tierCounts[key] = Math.max(0, Math.round(raw.stats.tierCounts[key]));
        }
      }
    }
  }

  if (isObject(raw.dailyHistory)) {
    for (const [key, record] of Object.entries(raw.dailyHistory)) {
      if (!isObject(record) || !Array.isArray(record.results)) continue;
      base.dailyHistory[key] = {
        score: Number.isFinite(record.score) ? record.score : totalScore(record.results),
        results: record.results,
        ...(Number.isFinite(record.at) ? { at: record.at } : {}),
      };
    }
  }

  if (isObject(raw.archiveHistory)) {
    for (const [key, record] of Object.entries(raw.archiveHistory)) {
      if (!isObject(record) || !Array.isArray(record.results)) continue;
      base.archiveHistory[key] = {
        best: Number.isFinite(record.best) ? record.best : totalScore(record.results),
        results: record.results,
        ...(Number.isFinite(record.at) ? { at: record.at } : {}),
      };
    }
  }

  if (isObject(raw.packs)) {
    for (const [id, record] of Object.entries(raw.packs)) {
      if (!isObject(record)) continue;
      base.packs[id] = {
        best: Number.isFinite(record.best) ? Math.max(0, record.best) : 0,
        runs: Number.isFinite(record.runs) ? Math.max(0, Math.round(record.runs)) : 0,
      };
    }
  }

  if (isObject(raw.unlimited)) {
    base.unlimited = {
      best: Number.isFinite(raw.unlimited.best) ? Math.max(0, raw.unlimited.best) : 0,
      bestCount: Number.isFinite(raw.unlimited.bestCount) ? Math.max(0, Math.round(raw.unlimited.bestCount)) : 0,
      runs: Number.isFinite(raw.unlimited.runs) ? Math.max(0, Math.round(raw.unlimited.runs)) : 0,
    };
  }

  if (isObject(raw.party)) {
    base.party = {
      best: Number.isFinite(raw.party.best) ? Math.max(0, raw.party.best) : 0,
      runs: Number.isFinite(raw.party.runs) ? Math.max(0, Math.round(raw.party.runs)) : 0,
    };
  }

  if (Array.isArray(raw.history)) {
    base.history = raw.history
      .filter((entry) => isObject(entry) && Number.isFinite(entry.score))
      .slice(0, HISTORY_LIMIT);
  }

  const dates = Object.keys(base.dailyHistory).sort();
  let run = 0, previous = null;
  for (const day of dates) {
    run = previous && daysBetweenKeys(previous, day) === 1 ? run + 1 : 1;
    base.stats.bestStreak = Math.max(base.stats.bestStreak, run);
    previous = day;
  }
  base.stats.bestStreak = Math.max(base.stats.bestStreak, base.stats.streak);
  const savedBuddy = BUDDIES.find(item => item.name === raw.settings?.buddy);
  if (savedBuddy && savedBuddy.days <= base.stats.bestStreak) base.settings.buddy = savedBuddy.name;
  return base;
}

export function loadState() {
  if (!storageAvailable) return fallbackState ?? (fallbackState = defaultState());
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      fallbackState = defaultState();
      return fallbackState;
    }
    const parsed = JSON.parse(raw);
    fallbackState = mergeState(parsed);
    return fallbackState;
  } catch (error) {
    storageAvailable = false;
    fallbackState = fallbackState ?? defaultState();
    return fallbackState;
  }
}

export function saveState(state) {
  fallbackState = state;
  if (!storageAvailable) return false;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (error) {
    storageAvailable = false;
    return false;
  }
}

export function resetAll() {
  fallbackState = defaultState();
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(DRAFT_KEY);
  } catch (error) {
    storageAvailable = false;
  }
  return fallbackState;
}

export function isStorageAvailable() {
  return storageAvailable;
}

/* ------------------------------- draft ------------------------------- */

export function loadDraft() {
  if (!storageAvailable) return null;
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return null;
    if (typeof parsed.key !== "string" || !Array.isArray(parsed.results)) return null;
    if (!Number.isFinite(parsed.index)) parsed.index = parsed.results.length;
    if (!Number.isFinite(parsed.remainingSec)) parsed.remainingSec = 25;
    return parsed;
  } catch (error) {
    return null;
  }
}

export function saveDraft(draft) {
  if (!storageAvailable) return false;
  try {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    return true;
  } catch (error) {
    storageAvailable = false;
    return false;
  }
}

export function clearDraft() {
  try {
    window.localStorage.removeItem(DRAFT_KEY);
  } catch (error) {
    storageAvailable = false;
  }
}

/* ----------------------------- recording ----------------------------- */

function addTierCounts(state, results) {
  for (const result of results) {
    const key = result.points > 0 && result.tier ? result.tier : "miss";
    if (state.stats.tierCounts[key] === undefined) state.stats.tierCounts[key] = 0;
    state.stats.tierCounts[key] += 1;
  }
}

function pushHistory(state, entry) {
  state.history.unshift(entry);
  if (state.history.length > HISTORY_LIMIT) state.history.length = HISTORY_LIMIT;
}

export function recordDaily(state, key, results, at = Date.now()) {
  const existing = state.dailyHistory[key];
  if (existing) return existing;

  const score = totalScore(results);
  const record = { score, results, at };
  state.dailyHistory[key] = record;

  state.stats.streak = computeStreak(state.stats.streak, state.stats.lastDailyKey, key);
  state.stats.bestStreak = Math.max(state.stats.bestStreak, state.stats.streak);
  state.stats.lastDailyKey = key;
  state.stats.dailies += 1;
  state.stats.totalPoints += score;
  state.stats.bestDaily = Math.max(state.stats.bestDaily, score);
  addTierCounts(state, results);

  pushHistory(state, {
    mode: "daily",
    key,
    score,
    maxScore: 700,
    at,
  });

  return record;
}

export function recordArchive(state, key, results, at = Date.now()) {
  const score = totalScore(results);
  const previous = state.archiveHistory[key];
  const best = Math.max(score, previous?.best ?? 0);
  const record = score >= (previous?.best ?? 0)
    ? { best: score, results, at }
    : { ...previous, best: previous?.best ?? score, at: previous?.at ?? at };

  state.archiveHistory[key] = record;
  state.stats.practice += 1;
  state.stats.totalPoints += score;
  addTierCounts(state, results);

  pushHistory(state, {
    mode: "archive",
    key,
    score,
    maxScore: 700,
    at,
  });

  return { ...record, runScore: score, newBest: score > (previous?.best ?? 0) };
}

export function recordPack(state, packId, results, at = Date.now()) {
  const score = totalScore(results);
  const previous = state.packs[packId] ?? { best: 0, runs: 0 };
  const record = {
    best: Math.max(previous.best, score),
    runs: previous.runs + 1,
  };
  state.packs[packId] = record;

  state.stats.practice += 1;
  state.stats.totalPoints += score;
  addTierCounts(state, results);

  pushHistory(state, {
    mode: "pack",
    packId,
    label: packId,
    score,
    maxScore: 700,
    at,
  });

  return { ...record, runScore: score, newBest: score > previous.best };
}

export function recordParty(state, results, at = Date.now()) {
  const score = totalScore(results);
  const previous = state.party;
  state.party = {
    best: Math.max(previous.best, score),
    runs: previous.runs + 1,
  };

  state.stats.practice += 1;
  state.stats.totalPoints += score;
  addTierCounts(state, results);

  pushHistory(state, {
    mode: "party",
    score,
    maxScore: 700,
    at,
  });

  return { ...state.party, runScore: score, newBest: score > previous.best };
}

export function recordUnlimited(state, results, at = Date.now()) {
  const score = totalScore(results);
  const previous = state.unlimited;
  const isBest = score > previous.best;
  state.unlimited = {
    best: Math.max(previous.best, score),
    bestCount: score > previous.best ? results.length : previous.bestCount,
    runs: previous.runs + 1,
  };

  state.stats.practice += 1;
  state.stats.totalPoints += score;
  addTierCounts(state, results);

  pushHistory(state, {
    mode: "unlimited",
    score,
    maxScore: null,
    count: results.length,
    at,
  });

  return { ...state.unlimited, runScore: score, newBest: isBest };
}

/* ----------------------------- selectors ----------------------------- */

export function currentStreak(state, todayKey) {
  const last = state.stats.lastDailyKey;
  if (!last) return 0;
  if (last === todayKey) return state.stats.streak;
  const [year, month, day] = todayKey.split("-").map(Number);
  const [lastYear, lastMonth, lastDay] = last.split("-").map(Number);
  const todayUtc = Date.UTC(year, month - 1, day);
  const lastUtc = Date.UTC(lastYear, lastMonth - 1, lastDay);
  return Math.round((todayUtc - lastUtc) / 86400000) === 1 ? state.stats.streak : 0;
}
