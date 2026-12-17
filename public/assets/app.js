/* Krillion — application shell, screens, and dive engine.
   All content is local; progress stays in this browser. */

import {
  BUDDIES,
  TIERS,
  TIER_ORDER,
  CATEGORY_BY_ID,
  RANKS,
  dateKey,
  addDaysToKey,
  diveNumber,
  formatDateKey,
  shortDateKey,
  pickDailyPrompts,
  pickPackPrompts,
  pickRandomPrompts,
  findAnswer,
  pointsForTier,
  depthForScore,
  zoneForDepth,
  rankForScore,
  totalScore,
  buildShareText,
} from "./core.js";
import {
  dailyPool, PARTY_POOL,
  PROMPTS,
  PACKS,
  PACK_BY_ID,
  contentIssues,
} from "./content.js";
import {setFor, saveCard} from "./journal.js";
import {collection} from "./collection.js";
import {PROMPT_BY_ID} from "./content.js";
import { OceanScene } from "./scene.js";
import { Sound } from "./sound.js";
import {
  loadState,
  saveState,
  resetAll,
  loadDraft,
  saveDraft,
  clearDraft,
  recordDaily,
  recordArchive,
  recordPack,
  recordParty,
  recordUnlimited,
  currentStreak,
  isStorageAvailable,
} from "./store.js";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

const el = {
  app: $("#app"),
  menu: $("#menu"),
  menuBtn: $("#menuBtn"),
  menuClose: $("#menuClose"),
  menuSettingsBtn: $("#menuSettingsBtn"),
  soundBtn: $("#soundBtn"),
  soundIcon: $("#soundIcon"),
  settingsBtn: $("#settingsBtn"),
  skinBtn: $("#skinBtn"),
  challengeBanner: $("#challengeBanner"),
  challengeText: $("#challengeText"),
  dailyCta: $("#dailyCta"),
  dailyCtaLabel: $("#dailyCtaLabel"),
  dailyNote: $("#dailyNote"),
  homeDiveNo: $("#homeDiveNo"),
  homeTierTable: $("#homeTierTable"),
  faqTierTable: $("#faqTierTable"),
  archiveList: $("#archiveList"),
  packGrid: $("#packGrid"),
  unlimitedBest: $("#unlimitedBest"),
  unlimitedBestCount: $("#unlimitedBestCount"),
  startUnlimited: $("#startUnlimited"),
  partyBest: $("#partyBest"),
  partyRuns: $("#partyRuns"),
  startParty: $("#startParty"),
  statGrid: $("#statGrid"),
  tierChart: $("#tierChart"),
  historyList: $("#historyList"),
  statsReset: $("#statsReset"),
  quitBtn: $("#quitBtn"),
  gameMode: $("#gameMode"),
  gameDiveNo: $("#gameDiveNo"),
  hudScore: $("#hudScore"),
  hudDepth: $("#hudDepth"),
  hudDistanceLabel: $("#hudDistanceLabel"),
  depthFill: $("#depthFill"),
  depthMarker: $("#depthMarker"),
  progressDots: $("#progressDots"),
  promptCategory: $("#promptCategory"),
  countdown: $("#countdown"),
  timer: $(".timer"),
  timerNum: $("#timerNum"),
  timerFill: $("#timerFill"),
  promptText: $("#promptText"),
  promptHint: $("#promptHint"),
  answerForm: $("#answerForm"),
  answerInput: $("#answerInput"),
  submitBtn: $("#submitBtn"),
  feedback: $("#feedback"),
  reveal: $("#reveal"),
  skipBtn: $("#skipBtn"),
  nextBtn: $("#nextBtn"),
  resultMode: $("#resultMode"),
  resultTitle: $("#resultTitle"),
  resultScore: $("#resultScore"),
  resultMax: $(".result-max"),
  resultDepth: $("#resultDepth"),
  resultZone: $("#resultZone"),
  resultBlurb: $("#resultBlurb"),
  resultBreakdown: $("#resultBreakdown"),
  resultChartStart: $("#resultChartStart"),
  resultChartEnd: $("#resultChartEnd"),
  catchHeading: $("#catchHeading"),
  bearingHeading: $("#bearingHeading"),
  shareBtn: $("#shareBtn"),
  challengeBtn: $("#challengeBtn"),
  resultNav: $("#resultNav"),
  settingsDialog: $("#settingsDialog"),
  settingsClose: $("#settingsClose"),
  soundToggle: $("#soundToggle"),
  motionToggle: $("#motionToggle"),
  lowPowerToggle: $("#lowPowerToggle"),
  colorblindToggle: $("#colorblindToggle"),
  correctionsToggle: $("#correctionsToggle"),
  clearRejectedToggle: $("#clearRejectedToggle"),
  shareLinkToggle: $("#shareLinkToggle"),
  skinPicker: $("#skinPicker"),
  resetBtn: $("#resetBtn"),
  confirmDialog: $("#confirmDialog"),
  confirmTitle: $("#confirmTitle"),
  confirmBody: $("#confirmBody"),
  confirmCancel: $("#confirmCancel"),
  confirmOk: $("#confirmOk"),
  toast: $("#toast"),
  completedDives: $("#completedDives"),
  buddyList: $("#buddyList"),
  buddyProgress: $("#buddyProgress"),
  unlimitedNumber: $("#unlimitedNumber"),
  openUnlimitedLog: $("#openUnlimitedLog"),
  unlimitedLogDialog: $("#unlimitedLogDialog"),
  unlimitedLogList: $("#unlimitedLogList"),
  unlimitedLogClose: $("#unlimitedLogClose"),
  unlimitedLogStart: $("#unlimitedLogStart"),
  partyRulesDialog: $("#partyRulesDialog"),
  partyRulesClose: $("#partyRulesClose"),
  partyRulesOk: $("#partyRulesOk"),
  partyHowBtn: $("#partyHowBtn"),
  buddyGrid: $("#buddyGrid"),
  partyName: $("#partyName"),
  promptCard: $("#promptCard"),
  waterZone: $("#waterZone"),
};

let state = loadState();
let pendingChallenge = null;
let lastResult = null;
let activeGame = false;
let session = null;
let toastTimer = 0;

const scene = el.app ? new OceanScene($("#scene")) : null;
const sound = new Sound(state.settings.sound);

const prefersReducedMotion = () =>
  Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) ||
  state.settings.reduceMotion || state.settings.lowPower;

const reduceMotion = () => prefersReducedMotion();

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString("en-US");
}

function formatDepthFromScore(score) {
  return `${formatNumber(depthForScore(score))}m`;
}

function distanceFor(score, mode = "daily", packId = null) {
  const amount = Number(score) || 0;
  if (mode !== "pack") return { label: "DEPTH", value: `${formatNumber(depthForScore(amount))}m` };
  if (packId === "movies") {
    return { label: "BLOCKS", value: (amount / 10).toLocaleString("en-US", { maximumFractionDigits: 1 }) };
  }
  const units = { sports: "YARDS", geography: "LEAGUES", lexicon: "WORDS" };
  return units[packId] ? { label: units[packId], value: formatNumber(amount) } : { label: "DEPTH", value: formatDepthFromScore(amount) };
}

function themedResultsLabels(packId) {
  const byPack = {
    movies: { chart: ["THE ROUTE · 0 BLOCKS", "70 BLOCKS"], catch: "THE FINAL CUT", bearing: "THE BILLING" },
    sports: { chart: ["THE DEPTH CHART · 0 YARDS", "700 YARDS"], catch: "THE BOX SCORE", bearing: "THE SCOUTING REPORT" },
    geography: { chart: ["THE CIRCUMNAVIGATION · 0 LEAGUES", "700 LEAGUES"], catch: "THE FIELD NOTES", bearing: "THE TRAVELER’S LOG" },
    lexicon: { chart: ["THE MANUSCRIPT · 0 WORDS", "700 WORDS"], catch: "THE GLOSSARY", bearing: "THE MARGINALIA" },
  };
  return byPack[packId] ?? { chart: ["DIVE LOG · SURFACE", "THE TRENCH · 7,000m"], catch: "THE CATCH", bearing: "THE BEARING" };
}

function padDiveNumber(value) {
  return String(value).padStart(3, "0");
}

function distanceText(score, mode, packId) {
  const {label, value} = distanceFor(score, mode, packId);
  return label === "DEPTH" ? value : `${value} ${label.toLowerCase()}`;
}

function categoryLabel(id) {
  return CATEGORY_BY_ID[id]?.label ?? "General";
}

function todayKey() {
  return dateKey();
}

function setSceneDepth(value) {
  scene?.setDepth(Math.max(0, Math.min(1, value)));
}

function toast(message, duration = 2600) {
  if (!el.toast) return;
  window.clearTimeout(toastTimer);
  el.toast.textContent = message;
  el.toast.classList.add("is-showing");
  toastTimer = window.setTimeout(() => {
    el.toast.classList.remove("is-showing");
  }, duration);
}

/* ------------------------------ settings ------------------------------ */

function updateSoundUI() {
  const enabled = state.settings.sound;
  if (el.soundIcon) el.soundIcon.setAttribute("href", enabled ? "#i-sound" : "#i-muted");
  if (el.soundBtn) {
    el.soundBtn.setAttribute("aria-pressed", String(!enabled));
    el.soundBtn.setAttribute("aria-label", enabled ? "Mute sound" : "Unmute sound");
    el.soundBtn.title = enabled ? "Mute sound" : "Unmute sound";
  }
  if (el.soundToggle) el.soundToggle.checked = enabled;
}

function applySettings() {
  const buddy = BUDDIES.find(item => item.name === state.settings.buddy && item.days <= state.stats.bestStreak) || BUDDIES[0];
  $("#buddyIcon").textContent = buddy.icon;
  el.skinBtn.setAttribute("aria-label", "Open dive buddy wardrobe. Equipped: " + buddy.name);
  $("#buddyOptions").replaceChildren(...BUDDIES.map(item => {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.buddy = item.name;
    button.disabled = state.stats.bestStreak < item.days;
    button.setAttribute("aria-pressed", String(item === buddy));
    button.textContent = item.icon + " " + item.name + (button.disabled ? " · " + item.days + "-day streak" : item === buddy ? " · equipped" : "");
    return button;
  }));
  sound.setEnabled(state.settings.sound);
  document.body.dataset.skin = state.settings.skin;
  document.body.classList.toggle("reduce-motion", state.settings.reduceMotion);
  document.body.classList.toggle("low-power", state.settings.lowPower);
  document.body.classList.toggle("colorblind", state.settings.colorblind);
  scene?.setReducedMotion(state.settings.reduceMotion || state.settings.lowPower);
  updateSoundUI();
  if (el.motionToggle) el.motionToggle.checked = Boolean(state.settings.reduceMotion);
  if (el.lowPowerToggle) el.lowPowerToggle.checked = Boolean(state.settings.lowPower);
  if (el.colorblindToggle) el.colorblindToggle.checked = Boolean(state.settings.colorblind);
  if (el.correctionsToggle) el.correctionsToggle.checked = Boolean(state.settings.answerCorrections);
  if (el.clearRejectedToggle) el.clearRejectedToggle.checked = Boolean(state.settings.clearRejected);
  if (el.shareLinkToggle) el.shareLinkToggle.checked = Boolean(state.settings.shareLink);

  $$(".skin", el.skinPicker).forEach((button) => {
    button.classList.toggle("is-active", button.dataset.skin === state.settings.skin);
  });
}

function setSound(enabled) {
  state.settings.sound = Boolean(enabled);
  saveState(state);
  applySettings();
  if (state.settings.sound) sound.click();
}

function openWardrobe() {
  openSettings();
  const picker = $("#buddyPicker");
  picker.open = true;
  picker.querySelector("summary").focus();
  picker.scrollIntoView({block: "nearest"});
}

$("#buddyOptions").addEventListener("click", event => {
  const button = event.target.closest("[data-buddy]");
  const buddy = BUDDIES.find(item => item.name === button?.dataset.buddy);
  if (!buddy || buddy.days > state.stats.bestStreak) return;
  state.settings.buddy = buddy.name;
  saveState(state);
  applySettings();
  $("#buddyOptions").querySelector('[aria-pressed="true"]').focus();
});

function openSettings() {
  if (!el.settingsDialog) return;
  el.soundToggle.checked = state.settings.sound;
  el.motionToggle.checked = state.settings.reduceMotion;
  el.lowPowerToggle.checked = Boolean(state.settings.lowPower);
  el.colorblindToggle.checked = Boolean(state.settings.colorblind);
  el.correctionsToggle.checked = Boolean(state.settings.answerCorrections);
  el.clearRejectedToggle.checked = Boolean(state.settings.clearRejected);
  el.shareLinkToggle.checked = Boolean(state.settings.shareLink);
  $("#buddyPicker").open = false;
  applySettings();
  if (activeGame && session && !session.locked) pauseTimer();
  if (!el.settingsDialog.open) el.settingsDialog.showModal();
  el.settingsDialog.dataset.resume = activeGame && session && !session.locked ? "1" : "";
}

function closeSettings() {
  if (el.settingsDialog?.open) el.settingsDialog.close();
}

el.settingsDialog?.addEventListener("close", () => {
  if (el.settingsDialog.dataset.resume === "1" && activeGame && session && !session.locked) {
    resumeTimer();
  }
  el.settingsDialog.dataset.resume = "";
});

el.settingsDialog?.addEventListener("click", (event) => {
  if (event.target === el.settingsDialog) closeSettings();
  if (event.target.closest('a[href^="#/"]')) closeSettings();
});

el.settingsClose?.addEventListener("click", closeSettings);
el.settingsBtn?.addEventListener("click", openSettings);
el.menuSettingsBtn?.addEventListener("click", () => {
  closeMenu();
  openSettings();
});

el.soundBtn?.addEventListener("click", () => setSound(!state.settings.sound));
el.soundToggle?.addEventListener("change", (event) => setSound(event.target.checked));
el.motionToggle?.addEventListener("change", (event) => {
  state.settings.reduceMotion = event.target.checked;
  saveState(state);
  applySettings();
});
for (const [control, setting] of [
  [el.lowPowerToggle, "lowPower"],
  [el.colorblindToggle, "colorblind"],
  [el.correctionsToggle, "answerCorrections"],
  [el.clearRejectedToggle, "clearRejected"],
  [el.shareLinkToggle, "shareLink"],
]) {
  control?.addEventListener("change", (event) => {
    state.settings[setting] = event.target.checked;
    saveState(state);
    applySettings();
  });
}
el.skinBtn?.addEventListener("click", openWardrobe);
el.skinPicker?.addEventListener("click", (event) => {
  const button = event.target.closest(".skin");
  if (!button) return;
  state.settings.skin = button.dataset.skin;
  saveState(state);
  applySettings();
  sound.click();
});

async function resetProgress() {
  const confirmed = await askConfirm({
    title: "ERASE EVERYTHING?",
    body: "Every dive, score, streak, and setting will be deleted from this browser. This cannot be undone.",
    okLabel: "ERASE IT ALL",
    cancelLabel: "KEEP MY DIVES",
  });
  if (!confirmed) return;
  if (activeGame) leaveGameSilently();
  state = resetAll();
  clearDraft();
  lastResult = null;
  try {
    window.sessionStorage.removeItem("krillion.lastResult");
  } catch (error) {
    /* ignore */
  }
  applySettings();
  closeSettings();
  renderHome();
  renderStats();
  renderModeStats();
  navigate("#/");
  toast("All progress erased. Clean water.");
}

el.resetBtn?.addEventListener("click", resetProgress);
el.statsReset?.addEventListener("click", resetProgress);

/* ------------------------------ menu ------------------------------ */

let menuReturnFocus = null;
let menuScrollLock = "";

function openMenu() {
  if (!el.menu) return;
  menuReturnFocus = document.activeElement;
  menuScrollLock = document.body.style.overflow;
  el.menu.hidden = false;
  document.body.style.overflow = "hidden";
  el.menuBtn?.setAttribute("aria-expanded", "true");
  el.menuClose?.focus();
}

function closeMenu() {
  if (!el.menu || el.menu.hidden) return;
  el.menu.hidden = true;
  document.body.style.overflow = menuScrollLock;
  el.menuBtn?.setAttribute("aria-expanded", "false");
  if (menuReturnFocus instanceof HTMLElement) menuReturnFocus.focus();
}

el.menuBtn?.addEventListener("click", openMenu);
el.menuClose?.addEventListener("click", closeMenu);
el.menu?.addEventListener("click", (event) => {
  if (event.target.closest("[data-close-menu]")) closeMenu();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && el.menu && !el.menu.hidden) {
    closeMenu();
  }
});

/* ------------------------------ confirm ------------------------------ */

let confirmResolve = null;

function settleConfirm(value) {
  if (!confirmResolve) return;
  const resolve = confirmResolve;
  confirmResolve = null;
  if (el.confirmDialog?.open) el.confirmDialog.close();
  resolve(value);
}

function askConfirm({ title, body, okLabel = "LEAVE", cancelLabel = "STAY DOWN" }) {
  if (!el.confirmDialog) return Promise.resolve(window.confirm(body));
  if (el.confirmDialog.open) settleConfirm(false);
  el.confirmTitle.textContent = title;
  el.confirmBody.textContent = body;
  el.confirmOk.textContent = okLabel;
  el.confirmCancel.textContent = cancelLabel;
  el.confirmDialog.showModal();
  el.confirmCancel.focus();
  return new Promise((resolve) => {
    confirmResolve = resolve;
  });
}

el.confirmOk?.addEventListener("click", () => settleConfirm(true));
el.confirmCancel?.addEventListener("click", () => settleConfirm(false));
el.confirmDialog?.addEventListener("cancel", (event) => {
  event.preventDefault();
  settleConfirm(false);
});
el.confirmDialog?.addEventListener("close", () => {
  if (confirmResolve) {
    const resolve = confirmResolve;
    confirmResolve = null;
    resolve(false);
  }
});
el.confirmDialog?.addEventListener("click", (event) => {
  if (event.target === el.confirmDialog) settleConfirm(false);
});

/* ------------------------------ sharing ------------------------------ */

async function copyText(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (error) {
    /* fall through */
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "-1000px";
    document.body.appendChild(area);
    area.select();
    const copied = document.execCommand("copy");
    area.remove();
    return copied;
  } catch (error) {
    return false;
  }
}

function modeLabelFor(result) {
  if (!result) return "THE DAILY DIVE";
  if (result.mode === "daily") return "THE DAILY DIVE";
  if (result.mode === "archive") return "THE ARCHIVE";
  if (result.mode === "pack") return `${(result.packName ?? "THEMED").toUpperCase()} PACK`;
  if (result.mode === "party") return "MULTIPLAYER PRACTICE";
  if (result.mode === "unlimited") return "ENDLESS DIVE";
  return "THE DAILY DIVE";
}

function siteUrl() {
  return `${window.location.origin}${window.location.pathname}`;
}

async function shareResult(result) {
  if (!result) return;
  const text = buildShareText({
    mode: result.mode,
    packId: result.packId,
    packName: result.packName,
    diveNo: result.key ? diveNumber(result.key) : null,
    score: result.score,
    results: result.results,
    url: state.settings.shareLink ? siteUrl() : "",
  });
  const copied = await copyText(text);
  if (copied && el.shareBtn) {
    const previous = el.shareBtn.innerHTML;
    el.shareBtn.textContent = "COPIED ✓";
    window.setTimeout(() => {
      if (el.shareBtn) el.shareBtn.innerHTML = previous;
    }, 2200);
  }
  toast(copied ? "Dive log copied. Paste it anywhere." : text, copied ? 2600 : 6000);
}

async function challengeResult(result) {
  if (!result) return;
  const link = `${siteUrl()}#/challenge?s=${Math.max(0, Math.round(result.score))}`;
  const text = `I scored ${result.score} points in ${modeLabelFor(result)}. Try the daily dive: ${link}`;
  const copied = await copyText(text);
  toast(copied ? "Challenge link copied. Send it to a rival." : text, copied ? 2800 : 6000);
}

/* ------------------------------ tier table ------------------------------ */

function renderTierTable(target) {
  if (!target) return;
  target.innerHTML = TIER_ORDER.map((key) => {
    const tier = TIERS[key];
    return `<div class="tier-cell"><span>${escapeHtml(tier.label)}</span><span>${tier.points} PTS</span></div>`;
  }).join("");
}

/* ------------------------------ home ------------------------------ */

$("#downloadCatch").onclick = () =>
  saveCard(lastResult, el.resultMode.textContent, el.resultTitle.textContent);

function unlimitedRunNumber() {
  return (state.unlimited?.runs ?? 0) + 1;
}

function updateUnlimitedNumber() {
  if (el.unlimitedNumber) el.unlimitedNumber.textContent = `ENDLESS DIVE #${unlimitedRunNumber()}`;
}

function renderChallengeBanner(record) {
  if (!el.challengeBanner) return;
  if (pendingChallenge !== null) {
    el.challengeBanner.hidden = false;
    const target = `${pendingChallenge} PTS · ${formatDepthFromScore(pendingChallenge)}`;
    if (record) {
      el.challengeText.textContent = `A friend reached ${target}. Today's dive is already logged at ${record.score} PTS (${formatDepthFromScore(record.score)}). ${record.score >= pendingChallenge ? "You beat it." : "There is always tomorrow."}`;
    } else {
      el.challengeText.textContent = `A friend reached ${target}. Today's daily dive is the rematch.`;
    }
  } else {
    el.challengeBanner.hidden = true;
  }
}

function renderHome() {
  const key = todayKey();
  const record = state.dailyHistory[key];
  const draft = loadDraft();
  const draftActive = !record && draft?.key === key && Array.isArray(draft.results) && draft.results.length > 0;

  if (el.homeDiveNo) el.homeDiveNo.textContent = `DIVE #${padDiveNumber(diveNumber(key))}`;
  if (el.dailyCtaLabel) {
    el.dailyCtaLabel.textContent = record
      ? "VIEW TODAY'S RESULT"
      : draftActive
        ? "CONTINUE THE DESCENT"
        : "BEGIN DESCENT";
  }
  if (el.dailyNote) {
    const score = record ? record.score : draftActive ? totalScore(draft.results) : 0;
    el.dailyNote.textContent = record
      ? `TODAY'S DIVE IS LOGGED · ${score} PTS · ${formatDepthFromScore(score)}`
      : draftActive
        ? `DIVE IN PROGRESS · ${score} PTS · THE CLOCK WAITS WHERE YOU LEFT IT`
        : "ONE DIVE PER DAY · NO SECOND CHANCES";
    el.dailyNote.classList.toggle("daily-note--done", Boolean(record));
  }
  if (el.dailyCta) el.dailyCta.classList.toggle("is-complete", Boolean(record));
  renderChallengeBanner(record);
  renderTierTable(el.homeTierTable);
  renderTierTable(el.faqTierTable);
  updateUnlimitedNumber();
  setSceneDepth(0);
}

el.dailyCta?.addEventListener("click", onDailyCta);

function onDailyCta() {
  const key = todayKey();
  const record = state.dailyHistory[key];
  if (record) {
    lastResult = {
      mode: "daily",
      key,
      score: record.score,
      results: record.results,
      maxScore: 700,
      depth: depthForScore(record.score),
      viewed: true,
    };
    navigate("#/results");
    return;
  }
  startDaily();
}

/* ------------------------------ archive ------------------------------ */

function renderArchive() {
  if (!el.archiveList) return;
  const key = todayKey();
  const rows = [];
  for (let offset = 1; offset <= 30; offset += 1) {
    const day = addDaysToKey(key, -offset);
    const record = state.archiveHistory[day];
    const score = record ? `${record.best}/700` : "UNPLAYED";
    rows.push(`
      <button class="log-row" type="button" data-archive="${day}" aria-label="Replay the dive from ${escapeHtml(formatDateKey(day))}">
        <span class="log-index">#${padDiveNumber(diveNumber(day))}</span>
        <span class="log-date">${escapeHtml(shortDateKey(day))}</span>
        <span class="log-score ${record ? "" : "is-unplayed"}">${score}</span>
        <span class="log-play">DIVE ⟲</span>
      </button>
    `);
  }
  el.archiveList.innerHTML = rows.join("");
  setSceneDepth(0.24);
}

el.archiveList?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-archive]");
  if (!button) return;
  startArchive(button.dataset.archive);
});

/* ------------------------------ packs ------------------------------ */

const PACK_UI = {
  lexicon: {
    tag: "FREE FOR NOW · BETA",
    sub: n => `${n} entries · 7 per dive · fill the notebook, word by word`,
    cta: "OPEN THE NOTEBOOK →",
  },
  movies: {
    tag: "NOW SHOWING",
    sub: n => `${n} pictures · 7 per dive · a night drive down the boulevard`,
    cta: "TAKE THE DRIVE →",
  },
  sports: {
    tag: "GAME ON",
    sub: n => `${n} games · 7 per dive · run the gauntlet, court to podium`,
    cta: "TAKE THE TUNNEL ↓",
  },
  geography: {
    tag: "PASSPORT READY",
    sub: n => `${n} expeditions · 7 per dive · around the world in seven answers`,
    cta: "SET OUT →",
  },
  music: {
    tag: "LOCAL EDITION",
    sub: n => `${n} tracks · 7 per dive · from the charts to the deep cuts`,
    cta: "DROP THE NEEDLE →",
  },
};

function packArt(id) {
  const R = (x, y, w, h, fill) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;
  let inner = "";
  if (id === "lexicon") {
    inner += R(0, 0, 216, 30, "#1a2457") + R(0, 30, 216, 10, "#151d49") + R(0, 40, 216, 28, "#131c46");
    inner += R(0, 68, 216, 16, "#6d4326") + R(0, 68, 216, 2, "#9a663a") + R(0, 76, 216, 1, "#4b2b18") + R(28, 70, 7, 1, "#4b2b18") + R(140, 74, 10, 1, "#4b2b18");
    for (let i = 0; i < 16; i += 1) inner += R((i * 53 + 11) % 210, (i * 17 + 3) % 26, 1, 1, i % 3 ? "#8fb4ff" : "#ffe58e");
    inner += R(62, 48, 44, 16, "#d9d3ad") + R(110, 48, 44, 16, "#d9d3ad");
    inner += R(60, 50, 48, 14, "#f7f2dc") + R(108, 50, 48, 14, "#f7f2dc");
    inner += R(66, 52, 40, 1, "#c9c2a0") + R(66, 55, 36, 1, "#c9c2a0") + R(66, 58, 39, 1, "#c9c2a0") + R(112, 52, 40, 1, "#c9c2a0") + R(112, 55, 36, 1, "#c9c2a0") + R(112, 58, 38, 1, "#c9c2a0");
    inner += R(107, 48, 2, 17, "#9a7a3f") + R(105, 64, 6, 3, "#492c5c") + R(107, 66, 2, 2, "#f0b93e");
    inner += R(108, 40, 2, 8, "#ffd05a") + R(110, 35, 2, 6, "#ffd05a") + R(112, 30, 2, 6, "#ffd05a") + R(114, 26, 2, 5, "#ffe58e") + R(112, 24, 2, 2, "#fff3bc") + R(107, 44, 2, 3, "#f0a93e");
    inner += R(166, 56, 14, 12, "#2a1c12") + R(168, 52, 10, 4, "#d9a441") + R(170, 49, 6, 3, "#f0c45a") + R(169, 58, 8, 6, "#5a3a23") + R(171, 59, 1, 4, "#8f6a48");
    inner += R(34, 52, 8, 16, "#f3e8c4") + R(36, 48, 4, 4, "#ffe58e") + R(37, 45, 2, 3, "#ffb347") + R(30, 66, 16, 3, "#8d5a2c");
    inner += R(0, 22, 216, 4, "#0d1436") + R(0, 40, 216, 1, "#2b3670");
    inner += R(12, 34, 10, 2, "#3a4a8f") + R(14, 30, 2, 10, "#3a4a8f") + R(10, 32, 4, 4, "#ff6b9e") + R(16, 32, 4, 4, "#63e8ff");
    inner += R(190, 34, 10, 2, "#3a4a8f") + R(194, 30, 2, 10, "#3a4a8f") + R(190, 33, 4, 4, "#ffd166");
  } else if (id === "movies") {
    [["#1b1240", 0, 18], ["#321a5a", 18, 14], ["#5a216f", 32, 12], ["#8f2f7b", 44, 10], ["#cf4a86", 54, 8], ["#ff8a6b", 62, 6]].forEach(([c, y, h]) => { inner += R(0, y, 216, h, c); });
    for (let i = 0; i < 22; i += 1) inner += R((i * 47 + 7) % 212, (i * 13 + 2) % 48, 1, 1, i % 3 ? "#ffe8f4" : "#9be8ff");
    inner += R(0, 64, 216, 6, "#1a0f33");
    for (let x = 0; x < 216; x += 4) { const h = Math.max(2, 6 + Math.round(6 * Math.sin(x * 0.05) + 4 * Math.sin(x * 0.11 + 1))); inner += R(x, 68 - h, 4, h, "#160c2c"); }
    inner += R(0, 68, 216, 16, "#0b0719");
    for (let j = 0; j < 46; j += 2) {
      const w = 2 + j * 0.28;
      inner += R(Math.round(12 + j * 0.45), 68 - Math.round(j * 0.95), Math.round(w), 2, "rgba(96,232,255,0.42)");
      inner += R(Math.round(204 - j * 0.45) - Math.round(w), 68 - Math.round(j * 0.95), Math.round(w), 2, "rgba(255,107,158,0.34)");
    }
    inner += R(70, 44, 76, 22, "#120a24") + R(72, 42, 72, 2, "#ffd166") + R(72, 66, 72, 2, "#ffd166");
    inner += R(68, 46, 2, 18, "#ffd166") + R(146, 46, 2, 18, "#ffd166");
    for (let i = 0; i < 9; i += 1) { inner += R(74 + i * 8, 40, 2, 2, i % 2 ? "#ff6b9e" : "#63e8ff"); inner += R(74 + i * 8, 67, 2, 2, i % 2 ? "#63e8ff" : "#ff6b9e"); }
    const glyphs = [
      [[0, 4], [1, 4], [2, 4], [0, 5], [0, 6], [0, 7], [1, 7], [2, 7]],
      [[1, 4], [1, 5], [1, 6], [1, 7]],
      [[0, 4], [1, 4], [2, 4], [2, 5], [1, 6], [0, 7], [1, 7], [2, 7]],
      [[0, 4], [1, 4], [2, 4], [0, 5], [2, 5], [0, 6], [2, 6], [0, 7], [1, 7], [2, 7]],
      [[0, 4], [2, 4], [0, 5], [1, 5], [2, 5], [0, 6], [1, 6], [2, 6], [0, 7], [2, 7]],
      [[1, 4], [0, 5], [2, 5], [1, 6], [0, 7], [2, 7]],
    ];
    glyphs.forEach((g, gi) => g.forEach(([gx, gy]) => { inner += R(82 + gi * 9 + gx * 2, 49 + gy * 2, 2, 2, "#ffe8a3"); }));
    for (let x = 106; x < 112; x += 2) inner += R(x, 75, 1, 1, "#ffd166");
  } else if (id === "sports") {
    [["#062b33", 0, 16], ["#0a3d42", 16, 16], ["#0d4c4c", 32, 12], ["#11605a", 44, 10]].forEach(([c, y, h]) => { inner += R(0, y, 216, h, c); });
    inner += R(0, 50, 216, 12, "#071f2a");
    for (let i = 0; i < 40; i += 1) inner += R(4 + i * 5, 52 + (i % 3) * 2, 3, 2, i % 4 === 0 ? "#2a6d76" : "#184451");
    inner += R(0, 62, 216, 22, "#0f7a5a") + R(0, 62, 216, 2, "#1aa377");
    for (let i = 0; i < 8; i += 1) inner += R(10 + i * 28, 64, 2, 20, "rgba(220,255,245,0.35)");
    inner += R(100, 68, 16, 10, "#f4fff9") + R(103, 71, 10, 4, "#7a4a22");
    [26, 190].forEach((x) => {
      inner += R(x, 26, 2, 32, "#0a1c28") + R(x - 8, 18, 18, 8, "#12303e");
      for (let i = 0; i < 3; i += 1) for (let j = 0; j < 2; j += 1) inner += R(x - 6 + i * 5, 20 + j * 3, 3, 2, "#fff6c4");
      for (let j = 0; j < 20; j += 1) inner += R(x - 10 + Math.round(j * 0.2), 28 + Math.round(j * 1.7), 20 - Math.round(j * 0.7), 1, "rgba(205,255,225,0.13)");
    });
    inner += R(78, 24, 60, 16, "#0a1c28") + R(80, 26, 56, 12, "#12394a") + R(86, 30, 10, 2, "#ffd166") + R(102, 29, 2, 4, "#ffd166") + R(108, 30, 10, 2, "#63e8ff") + R(124, 29, 2, 4, "#63e8ff") + R(84, 36, 48, 1, "#2f6f7d");
  } else if (id === "geography") {
    [["#081b3d", 0, 22], ["#0c2a55", 22, 22], ["#123c6e", 44, 20], ["#1a5388", 64, 20]].forEach(([c, y, h]) => { inner += R(0, y, 216, h, c); });
    for (let i = 0; i < 14; i += 1) inner += R((i * 59 + 5) % 212, (i * 19 + 3) % 30, 1, 1, i % 2 ? "#bfe8ff" : "#ffe58e");
    const cx = 78, cy = 42;
    for (let j = -28; j <= 28; j += 2) { const half = Math.round(Math.sqrt(Math.max(0, 29 * 29 - j * j))); inner += R(cx - half, cy + j, half * 2, 2, "#1f6fb0"); }
    const land = [[-18, -18, 14, 8], [-22, -10, 10, 10], [-10, -6, 8, 6], [-4, -20, 8, 6], [6, -14, 10, 8], [2, -2, 10, 8], [12, 4, 8, 10], [-12, 6, 8, 6], [-24, 2, 6, 6], [16, -22, 8, 4]];
    land.forEach(([dx, dy, w, h]) => { inner += R(cx + dx, cy + dy, w, h, "#4fbf7a"); inner += R(cx + dx, cy + dy, w, 2, "#8ee39f"); });
    inner += R(166, 18, 2, 48, "#ffd166") + R(143, 42, 48, 2, "#ffd166");
    for (let i = 0; i < 10; i += 1) { inner += R(166 - i, 42 - i, 2, 2, "#ff6b9e"); inner += R(166 + i, 42 + i, 2, 2, "#ff6b9e"); inner += R(166 - i, 42 + i, 2, 2, "#63e8ff"); inner += R(166 + i, 42 - i, 2, 2, "#63e8ff"); }
    inner += R(162, 34, 10, 10, "#fff3bc") + R(165, 37, 4, 4, "#ffd166");
    for (let i = 0; i < 12; i += 1) inner += R(104 + i * 4, 22 - Math.round(Math.sin(i * 0.45) * 6), 2, 2, "rgba(255,255,255,0.55)");
    inner += R(166, 12, 8, 2, "#ffffff") + R(170, 10, 2, 6, "#ffffff") + R(172, 9, 2, 2, "#ff6b9e");
  } else {
    [["#1a0f3a", 0, 22], ["#24124d", 22, 22], ["#311760", 44, 20], ["#1a0d36", 64, 20]].forEach(([c, y, h]) => { inner += R(0, y, 216, h, c); });
    for (let i = 0; i < 16; i += 1) inner += R((i * 61 + 9) % 212, (i * 23 + 4) % 40, 1, 1, i % 2 ? "#ff9bd2" : "#8be9ff");
    const heights = [12, 26, 18, 38, 30, 50, 22, 44, 34, 58, 26, 46, 20, 36, 16, 28, 12];
    heights.forEach((h, i) => {
      const x = 8 + i * 12;
      const col = ["#63e8ff", "#ff6b9e", "#ffd166", "#6ef0c8"][i % 4];
      inner += R(x, 74 - h, 8, h, col) + R(x, 74 - h, 8, 2, "#ffffff") + R(x, 74 - Math.round(h / 2), 8, 1, "rgba(8,10,28,0.35)");
    });
    [16, 14, 12].forEach((r, i) => {
      for (let j = -r; j <= r; j += 2) { const half = Math.round(Math.sqrt(Math.max(0, r * r - j * j))); inner += R(64 - half, 22 + j, half * 2, 2, i === 0 ? "#0a0716" : i === 1 ? "#221836" : "#3a2a55"); }
    });
    inner += R(59, 17, 10, 10, "#ff6b9e") + R(62, 20, 4, 4, "#ffe8f4");
    inner += R(130, 10, 2, 12, "#ffd166") + R(130, 10, 8, 2, "#ffd166") + R(126, 22, 8, 5, "#ffd166") + R(176, 30, 2, 10, "#63e8ff") + R(176, 30, 7, 2, "#63e8ff") + R(172, 40, 8, 4, "#63e8ff");
  }
  return `<svg class="pack-art-svg" viewBox="0 0 216 84" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges" aria-hidden="true" focusable="false">${inner}</svg>`;
}

function renderPacks() {
  if (!el.packGrid) return;
  el.packGrid.innerHTML = PACKS.map((pack) => {
    const ui = PACK_UI[pack.id] ?? { tag: "OPEN NOW", sub: n => `${n} prompts · 7 per dive`, cta: "DIVE →" };
    const count = PROMPTS.filter(prompt => prompt.category === pack.category).length;
    const record = state.packs[pack.id];
    const best = record?.runs ? `BEST RUN ${record.best}/700` : "NOT YET DIVED";
    const runs = record?.runs ? ` · ${record.runs} RUN${record.runs === 1 ? "" : "S"}` : "";
    return `
      <article class="pack-card pack-card--${pack.accent} pack-card--${pack.id}">
        <div class="pack-art">
          ${packArt(pack.id)}
          <span class="pack-badge ${pack.id === "lexicon" ? "pack-badge--wide" : ""}">${escapeHtml(ui.tag)}</span>
        </div>
        <div class="pack-body">
          <h3 class="pack-name">${escapeHtml(pack.name)}</h3>
          <p class="pack-sub">${escapeHtml(ui.sub(count))}</p>
          <div class="pack-foot">
            <span class="pack-best">${escapeHtml(best)}${runs}</span>
            <button class="pack-cta" type="button" data-pack="${pack.id}">${escapeHtml(ui.cta)}</button>
          </div>
        </div>
      </article>
    `;
  }).join("");
  setSceneDepth(0.18);
}

el.packGrid?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-pack]");
  if (!button) return;
  startPack(button.dataset.pack);
});

/* ------------------------------ stats ------------------------------ */

function historyLabel(entry) {
  if (entry.mode === "daily") return `DAILY #${padDiveNumber(diveNumber(entry.key))}`;
  if (entry.mode === "archive") return `ARCHIVE · ${shortDateKey(entry.key)}`;
  if (entry.mode === "pack") return `${(PACK_BY_ID.get(entry.packId)?.name ?? entry.packId ?? "PACK").toUpperCase()} PACK`;
  if (entry.mode === "party") return "MULTIPLAYER PRACTICE";
  if (entry.mode === "unlimited") return "ENDLESS DIVE";
  return "DIVE";
}

function renderStats() {
  if (!el.statGrid) return;
  const streak = currentStreak(state, todayKey());
  const cards = [
    { value: streak, label: "CURRENT STREAK" },
    { value: state.stats.bestStreak, label: "BEST STREAK" },
    { value: state.stats.dailies, label: "DAILY DIVES" },
    { value: state.stats.bestDaily, label: "BEST DAILY SCORE" },
    { value: state.history.length, label: "ALL DIVES LOGGED" },
    { value: state.stats.totalPoints, label: "TOTAL POINTS" },
  ];
  el.statGrid.innerHTML = cards.map((card) => `
    <div class="stat-card">
      <span class="stat-value">${escapeHtml(card.value)}</span>
      <span class="stat-label">${escapeHtml(card.label)}</span>
    </div>
  `).join("");

  const rows = TIER_ORDER.map((key) => ({
    key,
    label: TIERS[key].label,
    count: state.stats.tierCounts[key] ?? 0,
  }));
  rows.push({ key: "miss", label: "Missed", count: state.stats.tierCounts.miss ?? 0 });
  const maxCount = Math.max(1, ...rows.map((row) => row.count));
  el.tierChart.innerHTML = rows.map((row) => `
    <div class="tier-chart-row">
      <span class="tier-chart-label">${escapeHtml(row.label).toUpperCase()}</span>
      <span class="tier-chart-track"><span class="tier-chart-bar tier-${row.key}" style="width:${(row.count / maxCount) * 100}%"></span></span>
      <span class="tier-chart-count">${row.count}</span>
    </div>
  `).join("");

  const recent = state.history.slice(0, 10);
  if (recent.length === 0) {
    el.historyList.innerHTML = `<p class="empty-note">No dives logged yet. The water is waiting.</p>`;
  } else {
    el.historyList.innerHTML = recent.map((entry) => {
      const at = entry.at ? shortDateKey(dateKey(new Date(entry.at))) : "—";
      const score = entry.mode === "unlimited"
        ? `${entry.score} PTS · ${entry.count ?? 0} Q`
        : `${entry.score}/${entry.maxScore ?? 700}`;
      return `
        <div class="log-row log-row--static">
          <span class="log-index">${escapeHtml(at)}</span>
          <span class="log-date">${escapeHtml(historyLabel(entry))}</span>
          <span class="log-score">${escapeHtml(score)}</span>
        </div>
      `;
    }).join("");
  }

  if (el.completedDives) {
    const days = Object.keys(state.dailyHistory).sort().reverse();
    el.completedDives.innerHTML = days.length
      ? days.map((day) => {
          const record = state.dailyHistory[day];
          const rank = rankForScore(record.score, 700);
          return `
            <button class="completed-row" type="button" data-completed="${day}" aria-label="Open the result of dive ${padDiveNumber(diveNumber(day))}">
              <span class="completed-index">#${padDiveNumber(diveNumber(day))}</span>
              <span class="completed-date">${escapeHtml(formatDateKey(day))}</span>
              <span class="completed-rank">${escapeHtml(rank.title)}</span>
              <span class="completed-score">${record.score}/700 · ${formatDepthFromScore(record.score)}</span>
            </button>`;
        }).join("")
      : `<p class="empty-note">No completed dives yet. Your first daily dive lands here.</p>`;
  }

  if (el.buddyList) {
    const best = state.stats.bestStreak;
    el.buddyList.innerHTML = BUDDIES.map((item) => {
      const earned = best >= item.days;
      const active = state.settings.buddy === item.name && earned;
      return `
        <div class="buddy-card ${earned ? "is-earned" : ""} ${active ? "is-active" : ""}">
          <span class="buddy-emoji" aria-hidden="true">${item.icon}</span>
          <b>${escapeHtml(item.name.toUpperCase())}</b>
          <small>${item.days === 0 ? "STARTER" : earned ? (active ? "EQUIPPED" : "UNLOCKED") : `${item.days}-DAY STREAK`}</small>
        </div>`;
    }).join("");
    if (el.buddyProgress) el.buddyProgress.textContent = `BEST STREAK ${best} DAY${best === 1 ? "" : "S"}`;
  }
  setSceneDepth(0.2);
}

el.completedDives?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-completed]");
  if (!button) return;
  const record = state.dailyHistory[button.dataset.completed];
  if (record) viewDailyRecord(button.dataset.completed, record);
});

/* ------------------------------ dive engine ------------------------------ */

function viewDailyRecord(key, record) {
  lastResult = {
    mode: "daily",
    key,
    score: record.score,
    results: record.results,
    maxScore: 700,
    depth: depthForScore(record.score),
    viewed: true,
  };
  navigate("#/results");
}

function runDescent(callback) {
  if (activeGame) leaveGameSilently();
  sound.descend();
  callback();
}

function startDaily(ordered) {
  const key = todayKey();
  const record = state.dailyHistory[key];
  if (record) {
    viewDailyRecord(key, record);
    return;
  }

  const draft = loadDraft();
  const prompts = ordered || setFor(key,draft);
  let results = [];
  let index = 0;
  let remainingMs = MODE_SECONDS.daily * 1000;

  if (draft && draft.key === key) {
    results = draft.results.filter((entry) =>
      prompts.some((prompt) => prompt.id === entry.promptId),
    );
    index = Math.min(results.length, prompts.length - 1);
    if (Number(draft.index) === results.length && results.length < prompts.length) {
      remainingMs = Math.max(0, Number(draft.remainingSec) || 0) * 1000;
    }
  }

  if (results.length >= prompts.length) {
    const closed = recordDaily(state, key, results);
    saveState(state);
    clearDraft();
    viewDailyRecord(key, closed);
    return;
  }

  runDescent(() => {
    beginGame({
      mode: "daily",
      key,
      label: "DAILY DIVE",
      prompts,
      results,
      index,
      seconds: MODE_SECONDS.daily,
      remainingMs,
    });
    if (draft && draft.key === key) toast("Dive resumed");
  });
}

const MODE_SECONDS = { daily: 25, archive: 25, pack: 25, party: 15, unlimited: 25 };

function startArchive(key) {
  if (typeof key !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return;
  const prompts = setFor(key);
  runDescent(() => {
    beginGame({
      mode: "archive",
      key,
      label: "ARCHIVE DIVE",
      prompts,
      results: [],
      index: 0,
      seconds: MODE_SECONDS.archive,
      remainingMs: MODE_SECONDS.archive * 1000,
    });
  });
}

function startPack(packId,ordered) {
  const pack = PACKS.find(p=>p.id===packId);
  if (!pack) return;
  const prompts = ordered || pack.prompts || pickPackPrompts(PROMPTS, pack.category ?? pack.id, Date.now());
  runDescent(() => {
    beginGame({
      mode: "pack",
      packId: pack.id,
      packName: pack.name,
      label: `${pack.name.toUpperCase()} PACK`,
      prompts,
      results: [],
      index: 0,
      seconds: MODE_SECONDS.pack,
      remainingMs: MODE_SECONDS.pack * 1000,
    });
  });
}

function startParty() {
  const prompts = pickRandomPrompts(PARTY_POOL, 7, Math.random);
  runDescent(() => {
    beginGame({
      mode: "party",
      label: "MULTIPLAYER PRACTICE",
      prompts,
      results: [],
      index: 0,
      seconds: MODE_SECONDS.party,
      remainingMs: MODE_SECONDS.party * 1000,
    });
  });
}

function startDiveTogether(namesArg) {
  const names = Array.isArray(namesArg) ? namesArg : [...document.querySelectorAll('#diveNames input')].map(i=>i.value.trim()).filter(Boolean);
  const note = document.getElementById('diveLobbyNote');
  if (names.length < 2){ if(note){note.textContent='Add at least 2 divers.'; note.classList.add('is-error');} return; }
  if (new Set(names.map(n=>n.toLowerCase())).size !== names.length){ if(note){note.textContent='Use a different name for each diver.'; note.classList.add('is-error');} return; }
  if(note){note.classList.remove('is-error'); note.textContent='Add 2–6 divers on this device.';}
  const prompts = pickRandomPrompts(PARTY_POOL, 7, Math.random);
  runDescent(() => {
    beginGame({
      mode: "diveparty",
      label: "DIVE TOGETHER",
      prompts,
      results: [],
      index: 0,
      seconds: 25,
      remainingMs: 25000,
      players: names.slice(0,6).map(name=>({name, score:0})),
      turn: 0,
      roundAnswers: [],
    });
  });
}

function startUnlimited() {
  const prompts = pickRandomPrompts(PROMPTS, PROMPTS.length, Math.random);
  runDescent(() => {
    beginGame({
      mode: "unlimited",
      label: "ENDLESS DIVE",
      prompts,
      results: [],
      index: 0,
      seconds: MODE_SECONDS.unlimited,
      remainingMs: MODE_SECONDS.unlimited * 1000,
    });
  });
}

function beginGame(config) {
  if (activeGame) leaveGameSilently();
  session = {
    ...config,
    results: config.results ?? [],
    index: config.index ?? 0,
    remainingMs: Math.max(0, config.remainingMs ?? config.seconds * 1000),
    deadline: 0,
    timerId: 0,
    running: false,
    locked: false,
    wrongAttempts: 0,
    promptStartedAt: 0,
    lastTickSecond: null,
    countdownId: 0,
    countdownRemaining: 3,
    pendingCorrection: null,
  };
  activeGame = true;

  el.gameMode.textContent = config.label;
  if (config.mode === "daily" || config.mode === "archive") {
    el.gameDiveNo.textContent = `#${padDiveNumber(diveNumber(config.key))}`;
  } else if (config.mode === "party") {
    el.gameDiveNo.textContent = "15s EACH";
  } else if (config.mode === "pack") {
    el.gameDiveNo.textContent = "7 PROMPTS";
  } else if (config.mode === "diveparty") {
    el.gameDiveNo.textContent = "ROUND 1/7";
  } else {
    el.gameDiveNo.textContent = "ENDLESS";
  }

  showView("game");
  if (window.location.hash !== "#/dive") window.location.hash = "#/dive";
  updateHud();
  renderPrompt();
  if (config.mode === "daily") persistDraft();
}

function persistDraft() {
  if (!session || session.mode !== "daily") return;
  const remaining = session.running
    ? Math.max(0, session.deadline - performance.now())
    : session.remainingMs;
  saveDraft({
    key: session.key,
    order:session.prompts.map(p=>p.id),
    index: session.index,
    results: session.results,
    remainingSec: Math.max(0, Math.ceil(remaining / 1000)),
    savedAt: Date.now(),
  });
}

function ensureUnlimitedPrompts() {
  if (!session || session.mode !== "unlimited") return;
  if(session.index >= session.prompts.length) {
    const deck=pickRandomPrompts(PROMPTS,PROMPTS.length);
    if(deck[0].id === session.prompts.at(-1).id) deck.push(deck.shift());
    session.prompts.push(...deck);
  }
}

function ladder(target, results, active) {
  target.innerHTML = TIER_ORDER.filter(k=>k!=="clever"||active==="clever"||results?.some(r=>r.tier==="clever")||(!results&&session?.prompts[session.index]?.answers.some(a=>a.tier==="clever"))).map(key => {
    const tier = TIERS[key];
    const count = results?.filter(r => r.tier === key).length;
    return `<div data-rarity="${key}" class="${active===key?"lit":""}"><b>${tier.label}</b><span>${results ? count + " × " + tier.points : tier.points + " pts"}</span></div>`;
  }).join("");
}

function renderPrompt() {
  if (!session) return;
  hideDiveSplash();
  ensureUnlimitedPrompts();

  if (session.index >= session.prompts.length) {
    finishGame();
    return;
  }

  const prompt = session.prompts[session.index];
  session.locked = false;
  session.wrongAttempts = 0;
  session.promptStartedAt = performance.now();

  el.promptCategory.textContent = `PROMPT ${session.index + 1} OF ${session.mode === "unlimited" ? "∞" : session.prompts.length}`;
  if (session.mode === "diveparty") {
    const p = session.players[session.turn];
    el.promptCategory.textContent = `ROUND ${session.index + 1} OF ${session.prompts.length} · ${p?.name?.toUpperCase() || "DIVER"}`;
  }
  if (el.gameDiveNo) el.gameDiveNo.textContent = session.mode === "diveparty" ? `ROUND ${session.index + 1}/${session.prompts.length}` : el.promptCategory.textContent;
  el.promptText.textContent = prompt.prompt;
  const card = $(".prompt-card");
  card.classList.remove("settled","is-sinking","is-descending");
  card.classList.remove("is-rising");
  void card.offsetWidth;
  card.classList.add("is-rising");
  ladder($("#diveTiers"));
  el.promptHint.hidden = true;
  el.promptHint.textContent = prompt.hint ?? "";

  el.feedback.textContent = "";
  el.feedback.className = "feedback";
  el.reveal.hidden = true;
  el.reveal.innerHTML = "";
  el.countdown.hidden = true;

  el.answerInput.value = "";
  el.answerInput.disabled = false;
  el.answerInput.classList.remove("is-wrong");
  el.submitBtn.disabled = false;
  el.submitBtn.hidden = false;
  el.skipBtn.hidden = false;
  el.nextBtn.hidden = true;

  el.timer?.classList.remove("is-urgent");
  el.timerFill.style.width = "100%";
  el.timerNum.textContent = String(session.seconds);

  renderProgressDots();
  updateHud();
  session.pendingCorrection = null;
  el.submitBtn.disabled = true;
  const fresh = session.remainingMs === session.seconds * 1000;
  session.countdownRemaining = fresh && session.mode !== "party" && !reduceMotion() ? 3 : 0;
  if(session.countdownRemaining) startPromptCountdown();
  else enableAnswer();
}

function enableAnswer() {
  if(!activeGame || !session || session.locked) return;
  clearInterval(session.countdownId);
  session.countdownId = 0;
  session.countdownRemaining = 0;
  el.countdown.hidden = true;
  $(".prompt-card").classList.remove("diving");
  el.answerInput.disabled = false;
  el.submitBtn.disabled = !el.answerInput.value.trim();
  el.skipBtn.hidden = false;
  startTimer();
  if (!session.locked && window.matchMedia?.("(pointer: fine)")?.matches) el.answerInput.focus({preventScroll:true});
}

function startPromptCountdown() {
  const run = session;
  if (!run || run.locked || !activeGame) return;
  clearInterval(run.countdownId);
  if(reduceMotion()) return enableAnswer();
  $(".prompt-card").classList.add("diving");
  el.countdown.hidden = false;
  el.skipBtn.hidden = true;
  el.answerInput.disabled = true;
  el.submitBtn.disabled = true;
  const deadline = performance.now() + run.countdownRemaining * 1000;
  const tick = () => {
    if (session !== run || run.locked) return clearInterval(run.countdownId);
    const left = Math.ceil((deadline - performance.now()) / 1000);
    if (left <= 0) return enableAnswer();
    run.countdownRemaining = left;
    const label = "descending · the clock starts in " + left;
    if (el.countdown.textContent !== label) el.countdown.textContent = label;
  };
  run.countdownId = window.setInterval(tick, 60);
  tick();
}
el.countdown.addEventListener("click", () => {
  if (!session?.countdownId) return;
  enableAnswer();
  el.answerInput.focus({preventScroll:true});
});
el.answerInput.addEventListener("input", () => {
  el.submitBtn.disabled = !el.answerInput.value.trim();
  if(!session || session.locked) return;
  session.pendingCorrection = null;
  el.feedback.textContent = "";
  el.answerInput.classList.remove("is-wrong");
});

function renderProgressDots() {
  if (!el.progressDots) return;
  if (session.mode === "unlimited") {
    el.progressDots.innerHTML = `<span class="progress-count">PROMPT ${String(session.index + 1).padStart(2, "0")} · ${totalScore(session.results)} PTS</span>`;
    return;
  }
  if (session.mode === "diveparty") {
    el.progressDots.innerHTML = session.prompts.map((prompt, index) => {
      let stateClass = "";
      if (index < session.index) stateClass = "is-school";
      else if (index === session.index) stateClass = "is-current";
      return `<span class="progress-dot ${stateClass}" aria-hidden="true"></span>`;
    }).join("");
    el.progressDots.setAttribute("aria-label", `Round ${session.index + 1} of ${session.prompts.length}`);
    return;
  }
  el.progressDots.innerHTML = session.prompts.map((prompt, index) => {
    const result = session.results[index];
    let stateClass = "";
    if (result) {
      stateClass = result.points > 0 && result.tier ? `is-${result.tier}` : "is-miss";
    } else if (index === session.results.length) {
      stateClass = "is-current";
    }
    return `<span class="progress-dot ${stateClass}" aria-hidden="true"></span>`;
  }).join("");
  el.progressDots.setAttribute("aria-label", `${session.results.length} of ${session.prompts.length} completed`);
}

let hudFrame = 0;
function updateHud(gain = 0) {
  cancelAnimationFrame(hudFrame);
  if (!session) return;
  const run = session;
  const score = sessionScore(run);
  const ratio = Math.min(1, score / 700);
  const distance = distanceFor(score, run.mode, run.packId);
  const show = (amount) => {
    el.hudScore.textContent = String(amount);
    el.hudDepth.textContent = distanceFor(amount, run.mode, run.packId).value;
    const zone = zoneForDepth(amount * 10).label;
    if (el.waterZone) el.waterZone.textContent = run.mode === "pack" ? "" : zone || "";
  };
  if (gain > 0 && !reduceMotion()) {
    const start = performance.now();
    const advance = (now) => {
      if (session !== run) return;
      const fraction = Math.min(1, Math.max(0, (now - start) / 950));
      show(score - Math.round(gain * (1 - fraction) ** 3));
      if (fraction < 1) hudFrame = requestAnimationFrame(advance);
    };
    hudFrame = requestAnimationFrame(advance);
  } else show(score);
  el.hudDistanceLabel.textContent = distance.label;
  const track = $(".dive-track");
  if (track) track.hidden = distance.label !== "DEPTH" || session.mode === "unlimited";
  if (el.depthFill) el.depthFill.style.height = `${ratio * 100}%`;
  if (el.depthMarker) el.depthMarker.style.top = `${ratio * 100}%`;
  setSceneDepth(0.06 + ratio * 0.84);
}

function updateTimerUI(seconds, remaining) {
  const safeSeconds = Math.max(0, Math.min(session.seconds, Math.ceil(seconds)));
  el.timerNum.textContent = String(safeSeconds);
  const width = Math.max(0, Math.min(100, (remaining / (session.seconds * 1000)) * 100));
  el.timerFill.style.width = `${width}%`;
  el.timer?.classList.toggle("is-urgent", safeSeconds <= 7);
  el.timer?.setAttribute("aria-label", `${safeSeconds} seconds remaining`);
}

function startTimer() {
  if (!session) return;
  window.clearInterval(session.timerId);
  session.running = true;
  session.deadline = performance.now() + session.remainingMs;
  session.lastTickSecond = Math.ceil(session.remainingMs / 1000);
  updateTimerUI(session.lastTickSecond, session.remainingMs);
  session.timerId = window.setInterval(tickTimer, 100);
  if (session.remainingMs <= 0) tickTimer();
}

function pauseTimer() {
  if (!session) return;
  if (session.countdownId) {
    window.clearInterval(session.countdownId);
    session.countdownId = 0;
  }
  if (!session.running) return;
  session.remainingMs = Math.max(0, session.deadline - performance.now());
  session.running = false;
  window.clearInterval(session.timerId);
  session.timerId = 0;
  if (session.mode === "daily") persistDraft();
}

function resumeTimer() {
  if (!session || session.locked || session.running || !activeGame) return;
  if (session.countdownRemaining > 0) startPromptCountdown();
  else startTimer();
}

function tickTimer() {
  if (!session || session.locked || !session.running) return;
  const remaining = Math.max(0, session.deadline - performance.now());
  session.remainingMs = remaining;
  const seconds = Math.ceil(remaining / 1000);

  updateTimerUI(seconds, remaining);

  if (seconds !== session.lastTickSecond) {
    session.lastTickSecond = seconds;
    if (seconds > 0 && seconds <= 5) sound.tick();
    if (session.mode === "daily") persistDraft();
    if (seconds === Math.floor(session.seconds / 2)) showHint();
  }

  if (remaining <= 0) {
    lockPrompt({ timedOut: true });
  }
}

function showHint() {
  if (!session || session.locked) return;
  const prompt = session.prompts[session.index];
  if (!prompt?.hint) return;
  el.promptHint.hidden = false;
  el.promptHint.textContent = prompt.hint;
}

function submitAnswer() {
  if (!session || session.locked || !session.running) return;
  if (performance.now() >= session.deadline) return tickTimer();
  const input = el.answerInput.value.trim();
  if (!input) {
    el.feedback.className = "feedback is-bad";
    el.feedback.textContent = "TYPE AN ANSWER FIRST. THE CLOCK IS RUNNING.";
    el.answerInput.focus();
    return;
  }
  const prompt = session.prompts[session.index];
  const found = findAnswer(prompt, input);

  if (!found) {
    session.pendingCorrection = null;
    session.wrongAttempts += 1;
    el.feedback.className = "feedback is-bad";
    el.feedback.textContent = `"${input}": no echo. try again`;
    el.answerInput.classList.remove("is-wrong");
    void el.answerInput.offsetWidth;
    el.answerInput.classList.add("is-wrong");
    if (state.settings.clearRejected) { el.answerInput.value = ""; el.submitBtn.disabled=true; }
    else el.answerInput.select();
    sound.reject();
    if (session.wrongAttempts >= 1) showHint();
    return;
  }

  if (found.fuzzy && state.settings.answerCorrections) {
    session.pendingCorrection = found.answer.name;
    el.answerInput.value = found.answer.name;
    el.answerInput.classList.remove("is-wrong");
    el.feedback.className = "feedback is-correction";
    el.feedback.textContent = `“${input}” → corrects to “${found.answer.name}” · dive again to confirm`;
    el.answerInput.focus();
    el.answerInput.select();
    return;
  }

  session.pendingCorrection = null;
  lockPrompt({
    correct: true,
    answer: found.answer.name,
    tier: found.answer.tier,
    note: found.answer.note ?? "",
    fuzzy: false,
  });
}


function sessionScore(s){
  if(!s) return 0;
  const base = totalScore(s.results||[]);
  if (s.mode === 'diveparty') return base + totalScore(s.roundAnswers||[]);
  return base;
}

function showDiveSplash({correct, points, tier, timedOut, gaveUp, score}){
  const splash = document.getElementById('diveSplash');
  if (!splash) return;
  const tierEl = document.getElementById('diveSplashTier');
  const pointsEl = document.getElementById('diveSplashPoints');
  const depthEl = document.getElementById('diveSplashDepth');
  const tierInfo = tier ? TIERS[tier] : null;
  if (tierEl) tierEl.textContent = correct ? (tierInfo?.label || 'Nice dive').toUpperCase() : (timedOut ? 'TIME UP' : 'NO DIVE');
  if (pointsEl) pointsEl.textContent = correct ? `+${points}` : '+0';
  if (depthEl) depthEl.textContent = `${formatNumber(depthForScore(score))}m deep`;
  splash.dataset.rarity = tier || 'miss';
  splash.hidden = false;
  splash.setAttribute('aria-hidden','false');
  splash.classList.remove('is-showing');
  void splash.offsetWidth;
  splash.classList.add('is-showing');
}
function hideDiveSplash(){
  const splash = document.getElementById('diveSplash');
  if (!splash) return;
  splash.classList.remove('is-showing');
  splash.hidden = true;
  splash.setAttribute('aria-hidden','true');
}

function animateDescent(points){
  const card = document.querySelector('.prompt-card');
  const shell = document.querySelector('.game-shell');
  if (card && !reduceMotion()) {
    card.classList.remove('is-rising','is-descending');
    void card.offsetWidth;
    card.classList.add('is-sinking');
    shell?.classList.add('is-descending');
    window.setTimeout(()=>{ shell?.classList.remove('is-descending'); }, 750);
  }
  if (!scene || reduceMotion()) return;
  const total = sessionScore(session);
  const from = depthForScore(Math.max(0, total - points)) / 7000;
  const to = depthForScore(total) / 7000;
  const start = performance.now();
  const duration = 700;
  const step = (now)=>{
    const t = Math.min(1, (now - start) / duration);
    const ease = 1 - Math.pow(1 - t, 3);
    scene.setDepth(from + (to - from) * ease);
    scene.draw();
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function lockPrompt({
  correct = false,
  answer = null,
  tier = null,
  note = "",
  fuzzy = false,
  timedOut = false,
  gaveUp = false,
} = {}) {
  if (!session || session.locked) return;
  pauseTimer();
  session.locked = true;

  const prompt = session.prompts[session.index];
  const points = correct ? pointsForTier(tier) : 0;
  const elapsed = Math.max(
    0,
    Math.min(session.seconds, Math.round(session.seconds - session.remainingMs / 1000)),
  );

  const result = {
    promptId: prompt.id,
    category: prompt.category,
    prompt: prompt.prompt,
    answer: correct ? answer : null,
    tier: correct ? tier : null,
    points,
    correct: Boolean(correct),
    timedOut: Boolean(timedOut),
    gaveUp: Boolean(gaveUp),
    elapsed,
  };

  if (session.mode === "diveparty") {
    session.roundAnswers = session.roundAnswers || [];
    session.roundAnswers.push({player: session.players[session.turn]?.name || "Diver", ...result});
    // don't push to results until round ends; but keep HUD moving via totals
  } else {
    session.results.push(result);
  }
  renderProgressDots();
  updateHud(points);
  if (session.mode === "daily") persistDraft();

  el.answerInput.disabled = true;
  el.submitBtn.disabled = true;
  el.submitBtn.hidden = true;
  el.skipBtn.hidden = true;
  el.nextBtn.hidden = false;

  let isLast = session.mode !== "unlimited" && session.results.length >= session.prompts.length;
  if (session.mode === "diveparty") {
    const morePlayers = (session.turn + 1) < (session.players?.length || 0);
    const lastRound = (session.index + 1) >= session.prompts.length;
    session._divepartyPhase = morePlayers ? "next-player" : (lastRound ? "final-intermission" : "intermission");
    el.nextBtn.textContent = morePlayers ? "NEXT DIVER ▶" : "SEE ROUND RESULTS ▼";
    isLast = false;
  } else {
    el.nextBtn.textContent = isLast ? "SEE THE CATCH ▼" : "DESCEND ▼";
  }

  el.reveal.hidden = false;
  $(".prompt-card").classList.add("settled");
  ladder($("#diveTiers"), null, tier);
  el.feedback.dataset.rarity = tier || "miss";
  const foam = $("#catchFoam");
  foam.replaceChildren();
  if (correct && !reduceMotion()) {
    for(let i=0; i<6+Math.ceil(points/10); i++) {
      const bead=document.createElement("i");
      bead.style.cssText = "--x:"+((i*37)%88+6)+"%;--lag:"+((i*79)%330)+"ms;--size:"+(4+i%5*2)+"px";
      foam.append(bead);
    }
  }
  showDiveSplash({correct, points, tier, timedOut, gaveUp, score: sessionScore(session)});
  animateDescent(points);

  if (correct) {
    const tierInfo = TIERS[tier];
    el.feedback.className = "feedback is-tier";
    el.feedback.innerHTML = `<span class="tier-name">${escapeHtml(tierInfo.label).toUpperCase()}</span>`;
    const gain = distanceText(points, session.mode, session.packId);
    el.reveal.innerHTML = `<b>“${escapeHtml(answer)}”</b><span class="reveal-score">+${points} pts · ${escapeHtml(gain)}</span><span class="reveal-blurb">${escapeHtml(note || tierInfo.flavor)}</span>${fuzzy ? `<span class="reveal-correction">Spelling accepted</span>` : ""}`;
    sound.accept(points);
  } else {
    el.feedback.className = "feedback is-bad";
    el.feedback.textContent = timedOut
      ? "NOTHING LANDED — +0 PTS · the clock beat you to it."
      : gaveUp
        ? "NOTHING LANDED — +0 PTS"
        : "NO POINTS THIS TIME.";
    const gain = distanceText(0, session.mode, session.packId);
    el.reveal.innerHTML = `<span class="reveal-label">${timedOut ? "NOTHING LANDED" : "NO ECHO"}</span><span class="reveal-score">+0 PTS · ${escapeHtml(gain)}</span>`;
    if (timedOut) sound.timeout();
    else sound.reject();
  }

  el.nextBtn.focus({ preventScroll: true });

  /* On short phones the reveal can push the next control below the fold.
     Nudge it into view without jumping the whole page. */
  const nextBox = el.nextBtn.getBoundingClientRect();
  if (nextBox.bottom > window.innerHeight - 8) {
    el.nextBtn.scrollIntoView({
      block: "nearest",
      behavior: reduceMotion() ? "auto" : "smooth",
    });
  }
}

function nextPrompt() {
  if (!session || !session.locked) return;
  if (session.mode === "diveparty") {
    if (session._divepartyPhase === "next-player") {
      session.turn += 1;
      session.remainingMs = session.seconds * 1000;
      session.countdownRemaining = 3;
      renderPrompt();
      return;
    }
    if (session._divepartyPhase === "intermission" || session._divepartyPhase === "final-intermission") {
      showDivepartyIntermission();
      return;
    }
    if (session._divepartyPhase === "after-intermission") {
      // commit round answers into results and move on
      session.results.push(...(session.roundAnswers||[]));
      session.roundAnswers = [];
      session.turn = 0;
      session.index += 1;
      if (session.index >= session.prompts.length) { finishDiveparty(); return; }
      session.remainingMs = session.seconds * 1000;
      session.countdownRemaining = 3;
      renderPrompt();
      return;
    }
  }
  if (session.mode !== "unlimited" && session.results.length >= session.prompts.length) {
    finishGame();
    return;
  }
  session.index = session.results.length;
  session.remainingMs = session.seconds * 1000;
  session.countdownRemaining = 3;
  renderPrompt();
  if (session.mode === "daily") persistDraft();
}

function showDivepartyIntermission(){
  if (!session || session.mode !== 'diveparty') return;
  hideDiveSplash();
  const round = session.roundAnswers || [];
  const prompt = session.prompts[session.index];
  const totalByPlayer = {};
  for (const p of (session.players||[])) totalByPlayer[p.name]=0;
  // include previous rounds
  for (const r of (session.results||[])) { if (r.player) totalByPlayer[r.player] = (totalByPlayer[r.player]||0) + (r.points||0); }
  for (const r of round) { totalByPlayer[r.player] = (totalByPlayer[r.player]||0) + (r.points||0); }

  el.reveal.hidden = false;
  el.feedback.className = 'feedback';
  el.feedback.textContent = 'ROUND RESULTS';
  const rows = round.map(r=>`<div class="mp-board-row"><span class="mp-board-name">${escapeHtml(r.player||'Diver')}</span><span class="mp-board-answer">${escapeHtml(r.answer||'—')}</span><span class="mp-board-tier badge badge--${escapeHtml(r.tier||'miss')}">${escapeHtml(r.tier ? (TIERS[r.tier]?.label||r.tier) : 'No match')}<small>${r.points||0} pts</small></span></div>`).join('');
  const totals = Object.entries(totalByPlayer).sort((a,b)=>b[1]-a[1]).map(([name,score])=>`<span class="mp-total-pill">${escapeHtml(name)} <b>${score}</b></span>`).join('');
  el.reveal.innerHTML = `<div class="mp-intermission"><p class="reveal-label">EVERYONE'S ANSWERS</p>${rows ? `<div class="mp-round-board"><div class="mp-board-head"><span>Diver</span><span>Answer</span><span>Result</span></div>${rows}</div>` : ''}<div class="mp-totals">${totals}</div></div>`;
  const lastRound = (session.index + 1) >= session.prompts.length;
  session._divepartyPhase = 'after-intermission';
  el.nextBtn.hidden = false;
  el.nextBtn.textContent = lastRound ? 'SEE FINAL RESULTS ▼' : 'NEXT PROMPT ▼';
  el.nextBtn.focus({preventScroll:true});
}

function finishDiveparty(){
  if (!session) return;
  window.clearInterval(session.timerId);
  window.clearInterval(session.countdownId);
  session.running = false;
  session.locked = true;
  hideDiveSplash();
  const totals = {};
  for (const p of (session.players||[])) totals[p.name]=0;
  for (const r of (session.results||[])) { if (r.player) totals[r.player] = (totals[r.player]||0) + (r.points||0); }
  const ranked = Object.entries(totals).sort((a,b)=>b[1]-a[1]);
  const winner = ranked[0];
  const names = (session.players||[]).map(p=>p.name);
  const score = winner ? winner[1] : 0;
  lastResult = { mode:'diveparty', score, winner: winner?.[0] || 'Nobody', ranked, names, at: new Date().toISOString() };
  activeGame = false;
  session = null;
  renderResults(lastResult);
  showView('results');
  if (window.location.hash !== '#/results') window.location.hash = '#/results';
}

function finishGame() {
  if (!session || !activeGame) return;
  if (session.mode === "unlimited" && session.results.length === 0) {
    leaveGameSilently();
    navigate("#/unlimited");
    return;
  }

  window.clearInterval(session.timerId);
  window.clearInterval(session.countdownId);
  session.running = false;
  session.locked = true;

  const mode = session.mode;
  const results = session.results.slice();
  const runScore = totalScore(results);
  let result = null;
  let recorded = null;

  if (mode === "daily") {
    recorded = recordDaily(state, session.key, results);
    clearDraft();
    result = {
      mode,
      key: session.key,
      score: recorded.score,
      results: recorded.results,
      maxScore: 700,
      diveNo: diveNumber(session.key),
      at: recorded.at,
    };
  } else if (mode === "archive") {
    recorded = recordArchive(state, session.key, results);
    result = {
      mode,
      key: session.key,
      score: runScore,
      results,
      maxScore: 700,
      diveNo: diveNumber(session.key),
      newBest: recorded.newBest,
      at: recorded.at,
    };
  } else if (mode === "pack") {
    recorded = recordPack(state, session.packId, results);
    result = {
      mode,
      packId: session.packId,
      packName: session.packName,
      score: runScore,
      results,
      maxScore: 700,
      newBest: recorded.newBest,
      at: recorded.at,
    };
  } else if (mode === "party") {
    recorded = recordParty(state, results);
    result = {
      mode,
      score: runScore,
      results,
      maxScore: 700,
      newBest: recorded.newBest,
      at: recorded.at,
    };
  } else {
    recorded = recordUnlimited(state, results);
    result = {
      mode,
      score: runScore,
      results,
      maxScore: null,
      count: results.length,
      newBest: recorded.newBest,
      at: recorded.at,
    };
  }

  saveState(state);
  sound.finish(runScore);

  lastResult = { ...result, depth: depthForScore(result.score) };
  try {
    window.sessionStorage.setItem("krillion.lastResult", JSON.stringify(lastResult));
  } catch (error) {
    /* session storage is optional */
  }

  activeGame = false;
  session = null;
  renderHome();
  renderStats();
  navigate("#/results");
}

function leaveGameSilently() {
  if (session) {
    pauseTimer();
    if (session.mode === "daily") persistDraft();
    window.clearInterval(session.timerId);
  }
  activeGame = false;
  session = null;
}

async function quitGame() {
  if (!session) return;

  if (session.mode === "unlimited") {
    finishGame();
    return;
  }

  const confirmed = await askConfirm({
    title: session.mode === "daily" ? "LEAVE THE DIVE?" : "ABANDON THIS RUN?",
    body: session.mode === "daily"
      ? "Today's progress is saved. You can continue from the home screen, but the clock will be waiting where you left it."
      : "This run will be lost. Practice dives only keep the scores you finish.",
    okLabel: session.mode === "daily" ? "RETURN TO SURFACE" : "ABANDON RUN",
    cancelLabel: "KEEP DIVING",
  });
  if (!confirmed) return;

  const mode = session.mode;
  leaveGameSilently();
  if (mode === "daily") {
    renderHome();
    navigate("#/");
  } else if (mode === "archive") {
    navigate("#/archive");
  } else if (mode === "pack") {
    navigate("#/packs");
  } else if (mode === "party") {
    navigate("#/party");
  } else {
    navigate("#/");
  }
}

el.quitBtn?.addEventListener("click", quitGame);
el.skipBtn?.addEventListener("click", () => lockPrompt({ gaveUp: true }));
el.nextBtn?.addEventListener("click", nextPrompt);
el.answerForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  submitAnswer();
});

/* ------------------------------ results ------------------------------ */

function resultModeLabel(result) {
  if (result.mode === "daily") {
    return `DIVE #${padDiveNumber(result.diveNo ?? diveNumber(result.key))} COMPLETE`;
  }
  if (result.mode === "archive") {
    return `ARCHIVE DIVE #${padDiveNumber(diveNumber(result.key))} · ${formatDateKey(result.key).toUpperCase()}`;
  }
  if (result.mode === "pack") return `${(result.packName ?? "THEMED").toUpperCase()} PACK`;
  if (result.mode === "party") return "MULTIPLAYER PRACTICE";
  if (result.mode === "unlimited") return "ENDLESS DIVE";
  return "THE DAILY DIVE";
}

function resultRank(result) {
  if (result.mode === "unlimited") {
    const maximum = Math.max(1, result.results.length * 100);
    return rankForScore(result.score, maximum);
  }
  return rankForScore(result.score, result.maxScore ?? 700);
}

function badgeFor(result) {
  if (result.points > 0 && result.tier) {
    const tier = TIERS[result.tier];
    return {
      className: `badge--${result.tier}`,
      label: tier.label.toUpperCase(),
      points: `+${result.points}`,
    };
  }
  return { className: "badge--miss", label: "MISSED", points: "0" };
}

let nextDiveTimer;
function showNextDive(data) {
  clearInterval(nextDiveTimer);
  const clock = $("#nextDiveClock");
  clock.hidden = data.mode !== "daily";
  if (clock.hidden) return;
  const nextDay = addDaysToKey(data.key, 1);
  const utcMidnight = Date.parse(nextDay + "T00:00:00Z");
  const early = utcMidnight + 4 * 3600000;
  const opens = dateKey(new Date(early)) === nextDay ? early : early + 3600000;
  function update() {
    const seconds = Math.max(0, Math.ceil((opens - Date.now()) / 1000));
    if (!seconds) {
      clock.innerHTML = '<a class="text-link" href="#/">Today’s dive is ready →</a>';
      clearInterval(nextDiveTimer);
      return;
    }
    const parts = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
    clock.textContent = "Next daily dive in " + parts.map(n => String(n).padStart(2, "0")).join(":");
  }
  nextDiveTimer = setInterval(update, 1000);
  update();
}

function renderResults(result) {
  const data = result ?? lastResult;
  if (!data) {
    navigate("#/");
    return;
  }
  lastResult = data;
  showView("results");
  showNextDive(data);

  if (data.mode === 'diveparty') {
    const ranked = data.ranked || [];
    const score = data.score || 0;
    el.resultMode.textContent = 'DIVE TOGETHER';
    el.resultTitle.textContent = `${data.winner || 'Nobody'} wins`;
    el.resultScore.textContent = String(score);
    el.resultMax.textContent = 'PTS';
    el.resultDepth.textContent = 'Deepest total wins';
    el.resultZone.textContent = '';
    el.resultDate.textContent = 'Same 7 prompts · everyone answered';
    el.resultLine.textContent = `${ranked.length} divers played this round.`;
    if (el.resultTiers) el.resultTiers.innerHTML = '';
    const log = $("#roundProfile"); if (log) log.replaceChildren();
    el.resultBreakdown.innerHTML = ranked.map(([name,pts],i)=>`<details class="result-row"><summary><span class="result-row-left">${i===0?'👑 ':''}${escapeHtml(name)}</span><span class="result-row-right">${pts} pts</span></summary><p class="result-row-detail">${i===0?'Winner':'Diver'} · ${pts} points total</p></details>`).join('');
    if (el.resultBlurb) el.resultBlurb.innerHTML = `<p class="compare-label">FINAL SCORES</p><div class="mp-final-board">${ranked.map(([name,pts],i)=>`<div class="mp-board-row"><span class="mp-board-name">${i===0?'👑 ':''}${escapeHtml(name)}</span><span class="mp-board-answer">${pts} pts</span><span class="mp-board-tier badge badge--${pts>=250?'rare':pts>=100?'school':'plankton'}">${i===0?'WINNER':'DIVER'}</span></div>`).join('')}</div>`;
    el.copyBtn.textContent = "COPY SCORE";
    el.copyBtn.disabled = false;
    el.shareBtn.disabled = false;
    el.copyBtn.onclick = async () => { try { await navigator.clipboard.writeText(`Krillion Dive Together: ${data.winner} won with ${score} pts`); el.copyBtn.textContent='COPIED'; } catch { el.copyBtn.textContent='COPY FAILED'; } };
    el.shareBtn.onclick = async () => { const text=`Krillion Dive Together: ${data.winner} won with ${score} pts`; if (navigator.share) { try { await navigator.share({text}); } catch {} } else { try { await navigator.clipboard.writeText(text); el.copyBtn.textContent='COPIED'; } catch {} } };
    // make primary CTA restart dive together
    if (el.resultPrimary) { el.resultPrimary.textContent = 'PLAY AGAIN'; el.resultPrimary.onclick = (e)=>{ e.preventDefault(); startDiveTogether(data.names||[]); }; el.resultPrimary.setAttribute('href','#/party'); }
    if (el.resultSecondary) { el.resultSecondary.textContent = 'BACK TO MULTIPLAYER'; el.resultSecondary.setAttribute('href','#/party'); el.resultSecondary.onclick = null; }
    document.title = 'Dive Together — Krillion';
    return;
  }

  if (el.resultPrimary) el.resultPrimary.onclick = null;
  if (el.resultSecondary) el.resultSecondary.onclick = null;
  const rank = resultRank(data);
  const depth = depthForScore(data.score);
  const zone = zoneForDepth(depth);

  ladder($("#resultTiers"), data.results);
  const log = $("#roundProfile");
  log.replaceChildren(...data.results.map((entry,i)=>{
    const col=document.createElement("button");
    col.type="button";
    col.dataset.rarity=entry.tier || "miss";
    col.style.setProperty("--drop",entry.points+"%");
    col.style.setProperty("--delay",Math.min(i,10)*65+"ms");
    col.setAttribute("aria-label","Round "+(i+1)+", "+entry.points+" points. Open details");
    col.innerHTML='<span>'+(i+1)+'</span><i><b>'+Number(entry.points)+'</b></i>';
    col.onclick=()=>{
      const row=el.resultBreakdown.children[i];
      row.open=true;
      row.querySelector("summary").focus({preventScroll:true});
      row.scrollIntoView({block:"center",behavior:reduceMotion()?"auto":"smooth"});
    };
    return col;
  }));
  el.resultMode.textContent = resultModeLabel(data);
  el.resultTitle.textContent = rank.title;
  el.resultScore.textContent = String(data.score);
  el.resultMax.textContent = data.mode === "unlimited"
    ? ` · ${data.results.length} PROMPT${data.results.length === 1 ? "" : "S"}`
    : `/${data.maxScore ?? 700}`;
  const labels = themedResultsLabels(data.mode === "pack" ? data.packId : null);
  const maximum = data.mode === "unlimited" ? Math.max(100, data.results.length * 100) : data.maxScore || 700;
  el.resultDepth.textContent = distanceText(data.score, data.mode, data.packId);
  el.resultZone.hidden = data.mode === "pack" || !zone.label;
  $(".result-depth .dot-sep").hidden = el.resultZone.hidden;
  el.resultChartStart.textContent = labels.chart[0];
  el.resultChartEnd.textContent = data.mode === "unlimited" ? formatDepthFromScore(maximum) : labels.chart[1];
  $(".result-chart").setAttribute("aria-label", "Result chart: " + el.resultDepth.textContent);
  el.catchHeading.textContent = labels.catch;
  el.bearingHeading.textContent = labels.bearing;
  el.resultZone.textContent = zone.label;
  el.resultBlurb.textContent = data.newBest
    ? `NEW PERSONAL BEST. ${rank.blurb}`
    : data.viewed
      ? `This dive is already in the log. ${rank.blurb}`
      : rank.blurb;

  const chartFill = $("#resultChartFill");
  const chartMarker = $("#resultChartMarker");
  const chartRatio = Math.min(1, Math.max(0, data.score / maximum));
  if (chartFill) chartFill.style.width = `${chartRatio * 100}%`;
  if (chartMarker) chartMarker.style.left = `${chartRatio * 100}%`;
  const bearing = $("#resultBearing");
  if (bearing) bearing.innerHTML = RANKS.slice().reverse().map((item) =>
    `<div class="bearing-row"><b>${escapeHtml(item.range)}</b><span>${escapeHtml(item.title)}</span></div>`
  ).join("");

  el.resultBreakdown.innerHTML = data.results.map((entry, index) => {
    const badge = badgeFor(entry);
    let answerLine = `<span class="missed">Missed</span>`;
    if (entry.answer) answerLine = escapeHtml(entry.answer);
    else if (entry.timedOut) answerLine = `<span class="missed">Timed out</span>`;
    else if (entry.gaveUp) answerLine = `<span class="missed">Passed</span>`;
    return `
      <details class="result-row">
        <summary class="result-summary">
          <span class="result-index">${String(index + 1)}</span>
          <span class="result-prompt"><b>${escapeHtml(entry.prompt)}</b><span>${answerLine}</span></span>
          <span class="badge ${badge.className}">${escapeHtml(badge.label)}<small>${badge.points} PTS</small></span>
        </summary>
        <div class="result-catch-answer">${entry.points} points · ${escapeHtml(distanceText(entry.points,data.mode,data.packId))} · ${Number(entry.elapsed)||0}s</div>
      </details>
    `;
  }).join("");

  const navParts = [];
  if (data.mode === "daily") {
    navParts.push(`<a href="#/archive">THE ARCHIVE</a>`);
    navParts.push(`<a href="#/stats">MY KRILLION</a>`);
    navParts.push(`<a href="#/">BACK TO THE SURFACE</a>`);
  } else if (data.mode === "archive") {
    navParts.push(`<button type="button" data-replay-archive="${escapeHtml(data.key)}">REPLAY THIS DIVE</button>`);
    navParts.push(`<a href="#/archive">ALL ARCHIVE DIVES</a>`);
    navParts.push(`<a href="#/">HOME</a>`);
  } else if (data.mode === "pack") {
    navParts.push(`<button type="button" data-replay-pack="${escapeHtml(data.packId)}">PLAY THIS PACK AGAIN</button>`);
    navParts.push(`<a href="#/packs">ALL PACKS</a>`);
    navParts.push(`<a href="#/">HOME</a>`);
  } else if (data.mode === "party") {
    navParts.push(`<button type="button" data-replay-party>NEW MATCH</button>`);
    navParts.push(`<a href="#/party">MULTIPLAYER</a>`);
    navParts.push(`<a href="#/">HOME</a>`);
  } else {
    navParts.push(`<button type="button" data-replay-unlimited>DIVE AGAIN</button>`);
    navParts.push(`<a href="#/unlimited">ENDLESS LOBBY</a>`);
    navParts.push(`<a href="#/">HOME</a>`);
  }
  el.resultNav.innerHTML = navParts.join("");

  const ratio = data.mode === "unlimited"
    ? Math.min(1, data.score / Math.max(1, data.results.length * 100))
    : Math.min(1, data.score / (data.maxScore || 700));
  setSceneDepth(0.12 + ratio * 0.86);

  document.title = `${data.score} PTS · ${rank.title} — Krillion`;
}

el.resultNav?.addEventListener("click", (event) => {
  const archive = event.target.closest("[data-replay-archive]");
  if (archive) {
    startArchive(archive.dataset.replayArchive);
    return;
  }
  const pack = event.target.closest("[data-replay-pack]");
  if (pack) {
    startPack(pack.dataset.replayPack);
    return;
  }
  if (event.target.closest("[data-replay-party]")) {
    startParty();
    return;
  }
  if (event.target.closest("[data-replay-unlimited]")) {
    startUnlimited();
  }
});

el.shareBtn?.addEventListener("click", () => shareResult(lastResult));
el.challengeBtn?.addEventListener("click", () => challengeResult(lastResult));

/* ------------------------------ modes stats ------------------------------ */

function renderUnlimitedLog() {
  if (!el.unlimitedLogList) return;
  const runs = state.history.filter((entry) => entry.mode === "unlimited").slice(0, 12);
  el.unlimitedLogList.innerHTML = runs.length
    ? runs.map((entry) => {
        const at = entry.at ? shortDateKey(dateKey(new Date(entry.at))) : "—";
        return `
          <div class="log-row log-row--static">
            <span class="log-index">${escapeHtml(at)}</span>
            <span class="log-date">${escapeHtml(String(entry.count ?? 0))} PROMPT${entry.count === 1 ? "" : "S"}</span>
            <span class="log-score">${escapeHtml(entry.score)} PTS</span>
          </div>`;
      }).join("")
    : `<p class="empty-note">No endless dives logged yet. The water keeps going.</p>`;
}

function renderModeStats() {
  if (el.unlimitedBest) {
    el.unlimitedBest.textContent = state.unlimited.runs
      ? `${state.unlimited.best} PTS`
      : "—";
  }
  if (el.unlimitedBestCount) {
    el.unlimitedBestCount.textContent = state.unlimited.bestCount
      ? `${state.unlimited.bestCount} PROMPTS`
      : "—";
  }
  if (el.partyBest) {
    el.partyBest.textContent = state.party.runs ? `${state.party.best}/700` : "—";
  }
  if (el.partyRuns) el.partyRuns.textContent = String(state.party.runs);
  updateUnlimitedNumber();
}

el.openUnlimitedLog?.addEventListener("click", () => {
  renderUnlimitedLog();
  if (el.unlimitedLogDialog && !el.unlimitedLogDialog.open) el.unlimitedLogDialog.showModal();
});
el.unlimitedLogClose?.addEventListener("click", () => el.unlimitedLogDialog?.close());
el.unlimitedLogStart?.addEventListener("click", () => {
  el.unlimitedLogDialog?.close();
  startUnlimited();
});
el.unlimitedLogDialog?.addEventListener("click", (event) => {
  if (event.target === el.unlimitedLogDialog) el.unlimitedLogDialog.close();
});

el.startUnlimited?.addEventListener("click", startUnlimited);
el.startParty?.addEventListener("click", startParty);

/* ------------------------------ routing ------------------------------ */

function showView(name) {
  if (name !== "party") closeMatch();
  if (name !== "results") clearInterval(nextDiveTimer);
  $$(".view").forEach((view) => {
    view.hidden = view.dataset.view !== name;
  });
  document.body.dataset.view = name;
  scene?.setReducedMotion(reduceMotion() || !["home", "unlimited", "game", "results", "party"].includes(name));
  scene?.draw();
  window.scrollTo(0, 0);
}

function navigate(hash) {
  const target = hash.startsWith("#") ? hash : `#${hash}`;
  if (window.location.hash === target) {
    route();
    return;
  }
  window.location.hash = target;
}

function parseRoute() {
  const raw = window.location.hash.replace(/^#/, "") || "/";
  const [rawPath, rawQuery] = raw.split("?");
  let path = rawPath || "/";
  if (!path.startsWith("/")) path = `/${path}`;
  path = path.replace(/\/+$/, "") || "/";
  return { path, params: new URLSearchParams(rawQuery ?? "") };
}

function goHome() {
  renderHome();
  renderStats();
  showView("home");
  document.title = "Krillion · the daily dive";
}

function storedLastResult() {
  if (lastResult) return lastResult;
  try {
    const raw = window.sessionStorage.getItem("krillion.lastResult");
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.results) && Number.isFinite(parsed.score)) {
      lastResult = parsed;
      return parsed;
    }
  } catch (error) {
    /* ignore */
  }
  return null;
}

function dailyResultForToday() {
  const key = todayKey();
  const record = state.dailyHistory[key];
  if (!record) return null;
  return {
    mode: "daily",
    key,
    score: record.score,
    results: record.results,
    maxScore: 700,
    diveNo: diveNumber(key),
    depth: depthForScore(record.score),
    viewed: true,
  };
}

function consumeChallenge(params) {
  const score = Number.parseInt(params.get("s") ?? "", 10);
  if (Number.isFinite(score) && score >= 0 && score <= 99999) {
    pendingChallenge = score;
  }
  try {
    window.history.replaceState(null, "", "#/");
  } catch (error) {
    window.location.hash = "#/";
  }
  goHome();
}

function route() {
  const { path, params } = parseRoute();

  if (activeGame && path !== "/dive") {
    leaveGameSilently();
  }

  if (path === "/challenge") {
    consumeChallenge(params);
    return;
  }

  if (path === "/dive") {
    if (activeGame && session) {
      showView("game");
      return;
    }
    const draft = loadDraft();
    const key = todayKey();
    if (draft && draft.key === key && !state.dailyHistory[key]) {
      startDaily();
      return;
    }
    toast("That dive has already surfaced. Begin a new one from the home screen.");
    navigate("#/");
    return;
  }

  if (path === "/results") {
    const result = storedLastResult() ?? dailyResultForToday();
    if (result) {
      renderResults(result);
    } else {
      navigate("#/");
    }
    return;
  }

  if (path === "/archive") {
    renderArchive();
    showView("archive");
    setSceneDepth(0.24);
    document.title = "Archive — Krillion";
    return;
  }

  if (path === "/packs") {
    renderPacks();
    showView("packs");
    setSceneDepth(0.18);
    document.title = "Themed Packs — Krillion";
    return;
  }

  if (path === "/unlimited") {
    renderModeStats();
    showView("unlimited");
    setSceneDepth(0);
    document.title = "The Endless Dive — Krillion";
    return;
  }

  if (path === "/party") {
    renderModeStats();
    renderPartyBuddies();
    showView("party");
    setSceneDepth(0.3);
    document.title = "Multiplayer — Krillion";
    return;
  }

  if (path === "/stats" || path === "/account") {
    renderStats();
    showView("stats");
    setSceneDepth(0.2);
    document.title = "My Krillion — Krillion";
    return;
  }

  if (path === "/friends") {
    showView("friends");
    setSceneDepth(0.2);
    document.title = "Friends — Krillion";
    return;
  }

  if (path === "/faq") {
    showView("faq");
    setSceneDepth(0.22);
    document.title = "Rules & FAQ — Krillion";
    return;
  }

  if (path === "/privacy") {
    showView("privacy");
    setSceneDepth(0.22);
    document.title = "Privacy — Krillion";
    return;
  }

  if (path === "/") {
    goHome();
    return;
  }

  showView("notfound");
  setSceneDepth(0.3);
  document.title = "Lost at Sea — Krillion";
}

/* ------------------------------ navigation guards ------------------------------ */

document.addEventListener("click", async (event) => {
  const link = event.target.closest('a[href^="#/"]');
  if (!link) return;

  if (!activeGame) {
    if (el.menu && !el.menu.hidden) closeMenu();
    return;
  }

  const target = link.getAttribute("href");
  if (!target || target === "#/dive") return;

  event.preventDefault();
  if (el.menu && !el.menu.hidden) closeMenu();

  const isDaily = session?.mode === "daily";
  const confirmed = await askConfirm({
    title: isDaily ? "LEAVE THE DIVE?" : "ABANDON THIS RUN?",
    body: isDaily
      ? "Today's progress is saved. You can continue from the home screen, but the clock will be waiting where you left it."
      : "This run will be lost. Practice dives only keep the scores you finish.",
    okLabel: isDaily ? "RETURN TO SURFACE" : "ABANDON RUN",
    cancelLabel: "KEEP DIVING",
  });
  if (!confirmed) return;

  leaveGameSilently();
  window.location.hash = target.slice(1);
});

/* ------------------------------ keyboard & lifecycle ------------------------------ */

document.addEventListener("keydown", (event) => {
  if (event.key !== "Enter" || !activeGame || !session || !session.locked) return;
  const target = event.target;
  if (target instanceof Element && target.closest("button, a, input, textarea, select, dialog")) return;
  event.preventDefault();
  nextPrompt();
});

document.addEventListener("visibilitychange", () => {
  if (!activeGame || !session) return;
  if (document.hidden) {
    if (!session.locked) pauseTimer();
  } else if (!session.locked && !el.settingsDialog?.open) {
    resumeTimer();
  }
});

window.addEventListener("pagehide", () => {
  if (!activeGame || !session) return;
  pauseTimer();
  if (session.mode === "daily") persistDraft();
});

window.addEventListener("blur", () => {
  if (!activeGame || !session || session.locked) return;
  /* Keep the clock running when the window merely loses focus.
     Only a hidden tab or an open dialog pauses the dive. */
});

/* ------------------------------ party lobby chrome ------------------------------ */

const PARTY_BUDDY_LABELS = {
  "The Krill": "KRILL",
  "Schooler": "SCHOOLER",
  "Rare Squid": "SQUID",
  "Deep Cut Angler": "ANGLER",
  "Evil Krill": "EVIL",
  "Hackmanite": "HACKMANITE",
  "Fossil Krill": "FOSSIL",
  "Mantis Shrimp": "MANTIS",
  "Leviathan": "LEVIATHAN",
};
let partyBuddy = BUDDIES[0].name;

function renderPartyBuddies() {
  if (!el.buddyGrid) return;
  el.buddyGrid.innerHTML = BUDDIES.map((item) => `
    <button class="buddy-pick" type="button" data-party-buddy="${escapeHtml(item.name)}" aria-pressed="${item.name === partyBuddy}">
      <span class="buddy-pick-icon" aria-hidden="true">${item.icon}</span>
      <b>${escapeHtml(PARTY_BUDDY_LABELS[item.name] ?? item.name.toUpperCase())}</b>
      <small>${item.days === 0 ? "" : `${item.days}-day`}</small>
    </button>`).join("");
}

el.buddyGrid?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-party-buddy]");
  if (!button) return;
  partyBuddy = button.dataset.partyBuddy;
  renderPartyBuddies();
  sound.click();
});

el.partyName?.addEventListener("input", () => {
  const names = $("#names");
  if (names?.children?.[0]) names.children[0].value = el.partyName.value;
});

const openPartyRules = () => {
  if (el.partyRulesDialog && !el.partyRulesDialog.open) el.partyRulesDialog.showModal();
};
const closePartyRules = () => {
  if (el.partyRulesDialog?.open) el.partyRulesDialog.close();
};
el.partyHowBtn?.addEventListener("click", openPartyRules);
el.partyRulesClose?.addEventListener("click", closePartyRules);
el.partyRulesOk?.addEventListener("click", closePartyRules);
el.partyRulesDialog?.addEventListener("click", (event) => {
  if (event.target === el.partyRulesDialog) closePartyRules();
});

import {mountParty} from "./party.js";

if (location.protocol === "file:") $("#roomsLink").href = "https://krillionme.pages.dev/party.html";
const closeMatch = mountParty({sound, escapeHtml});
const closeGroupDive = () => {};
(function initDiveTogetherLobby(){
  const modePuffer = document.getElementById('modePufferBtn');
  const modeDive = document.getElementById('modeDiveBtn');
  const pufferHero = document.getElementById('pufferHero');
  const lobby = document.getElementById('lobby');
  const match = document.getElementById('match');
  const diveLobby = document.getElementById('diveLobby');
  const diveMatch = document.getElementById('diveMatch');
  const namesWrap = document.getElementById('diveNames');
  const right = document.querySelector('.party-right');
  if (modeDive && diveLobby) {
    if (namesWrap && !namesWrap.children.length) {
      for (let i=0;i<6;i++){ const inp=document.createElement('input'); inp.className='answer-input'; inp.placeholder='Diver '+(i+1); inp.maxLength=20; inp.style.minHeight='44px'; namesWrap.appendChild(inp); }
    }
    function setMode(mode){
      modePuffer?.classList.toggle('is-active', mode==='puffer');
      modeDive?.classList.toggle('is-active', mode==='dive');
      if (mode !== 'puffer') { try { closeMatch(); } catch {} }
      if (pufferHero) pufferHero.hidden = mode !== 'puffer';
      if (lobby) lobby.hidden = mode !== 'puffer';
      if (match) match.hidden = true;
      if (right) right.hidden = mode !== 'puffer';
      if (diveLobby) diveLobby.hidden = mode !== 'dive';
      if (diveMatch) diveMatch.hidden = true;
      if (mode==='puffer'){ if(lobby) lobby.hidden=false; if(match) match.hidden=true; }
    }
    modePuffer?.addEventListener('click', ()=>setMode('puffer'));
    modeDive?.addEventListener('click', ()=>setMode('dive'));
    document.getElementById('beginDiveTogether')?.addEventListener('click', ()=>startDiveTogether());
    setMode('puffer');
  }
})();
/* ------------------------------ boot ------------------------------ */

applySettings();
renderHome();
renderModeStats();
renderStats();

if (!isStorageAvailable()) {
  toast("Progress cannot be saved in this browser mode. The dive still works.", 5000);
}

if (contentIssues().length > 0) {
  console.warn("Krillion content issues:", contentIssues());
}

if (pendingChallenge === null) {
  const routeParams = parseRoute();
  if (routeParams.path === "/challenge") {
    consumeChallenge(routeParams.params);
  }
}

window.addEventListener("hashchange", route);
route();

/* Keep the daily CTA honest if the page is left open across midnight. */
window.setInterval(() => {
  if (!activeGame && document.body.dataset.view === "home") {
    renderHome();
  }
}, 60000);
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("/sw.js").catch(()=>{});
