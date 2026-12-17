import { PROMPTS, PROMPT_BY_ID } from './content.js';
import { findAnswer, pointsForTier, seededShuffle } from './core.js';

export const capacity = 8;
export const startLives = 2;
export const maxLives = 4;
const heartMeter = 200;
const minFuse = 10000;
const maxFuse = 30000;
const minPass = 8000;
export const diveRounds = 7;
const diveRoundMs = 25000;
const diveRevealMs = 12000;

export function makePlayer(name, token) {
  return {name, token, lives: startLives, meter: 0, score:0, answered:false, last:null};
}

export function newRoom(player, mode='puffer') {
  return {phase:'lobby', mode: mode==='dive' ? 'dive' : 'puffer', players:[player], active:0, deck:[], round:0, used:[], deadline:0, message:'Waiting for players.', promptId:undefined, prompts:[], results:[]};
}

/* Look prompts up through PROMPT_BY_ID first, falling back to PROMPTS so a swapped question bank still works. */
let fallbackIndex = new Map();
let fallbackSource = null;
function promptById(id) {
  if (!id) return null;
  const direct = PROMPT_BY_ID?.get?.(id);
  if (direct) return direct;
  if (fallbackSource !== PROMPTS) {
    fallbackSource = PROMPTS;
    fallbackIndex = new Map((Array.isArray(PROMPTS) ? PROMPTS : []).map(p => [p.id, p]));
  }
  return fallbackIndex.get(id) || null;
}

function deckPool() {
  const usable = (Array.isArray(PROMPTS) ? PROMPTS : []).filter(p => p && Array.isArray(p.answers) && p.answers.length >= 2);
  const broad = usable.filter(p => p.answers.length >= 24);
  return broad.length ? broad : usable;
}

/* Draw the next prompt, reshuffling a fresh deck when the current one runs out or holds stale ids. */
function drawPrompt(room, rng) {
  const pool = deckPool();
  if (!pool.length) throw Error('No questions are available right now. Try again later.');
  const live = new Set(pool.map(p => p.id));
  const seen = new Set(room.promptId ? [room.promptId] : []);
  room.deck = Array.isArray(room.deck) ? room.deck.filter(id => live.has(id)) : [];
  for (let guard = 0; guard < 400; guard++) {
    if (!room.deck.length) {
      const fresh = seededShuffle(pool, rng).map(p => p.id).filter(id => !seen.has(id));
      if (!fresh.length) {
        const only = pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length)) % pool.length];
        return only.id;
      }
      room.deck = fresh;
    }
    const id = room.deck.pop();
    if (id && live.has(id) && !seen.has(id)) return id;
  }
  const choices = pool.filter(p => !seen.has(p.id));
  const pick = choices.length ? choices : pool;
  return pick[Math.min(pick.length - 1, Math.floor(rng() * pick.length))].id;
}

function startRound(room, now, rng) {
  room.promptId = drawPrompt(room, rng);
  room.used = [];
  room.round = (room.round || 0) + 1;
  room.deadline = now + minFuse + Math.floor(rng() * (maxFuse - minFuse + 1));
}

/* Next player (after `from`, wrapping around) who still has at least one heart, or -1. */
function nextAlive(room, from) {
  const total = room.players.length;
  for (let step = 1; step <= total; step++) {
    const index = (from + step) % total;
    if (room.players[index].lives > 0) return index;
  }
  return -1;
}

function scoreAnswer(prompt, input){
  const found = findAnswer(prompt, String(input ?? ''));
  if (!found) return {answer:String(input??'').trim() || '—', tier:null, points:0, correct:false, name:''};
  return {answer:found.answer.name, tier:found.answer.tier, points:pointsForTier(found.answer.tier), correct:true, name:found.answer.name};
}

function ensureDivePrompts(room, rng){
  const pool = deckPool();
  if (!pool.length) throw Error('No questions are available right now. Try again later.');
  const picked = seededShuffle(pool, rng).slice(0, diveRounds);
  if (picked.length < diveRounds) throw Error('Not enough questions are available right now.');
  room.prompts = picked.map(p=>p.id);
  room.round = 0;
  room.results = [];
  room.used = [];
}

function startDiveRound(room, now){
  room.phase = 'playing';
  room.promptId = room.prompts[room.round];
  room.used = [];
  room.deadline = now + diveRoundMs;
  room.message = `Round ${room.round + 1} of ${diveRounds}. Everyone answer!`;
  for(const p of room.players){ p.answered=false; p.last=null; }
}

function finalizeDiveRound(room, now){
  const prompt = promptById(room.promptId);
  const rows = room.players.map(p=>{
    const r = p.last || {answer:'—', tier:null, points:0, correct:false};
    if (r.correct) p.score = (p.score||0) + r.points;
    return {name:p.name, answer:r.answer, tier:r.tier, points:r.points};
  });
  room.results.push({promptId:room.promptId, prompt:prompt?.prompt||'', rows});
  room.phase = 'round';
  room.deadline = now + diveRevealMs;
  room.message = room.round >= diveRounds - 1 ? 'Final round complete.' : `Round ${room.round + 1} complete.`;
}

export function advance(room, now, rng = Math.random) {
  if (!room) return false;
  if (room.mode === 'dive') {
    let changed = false;
    if (room.phase === 'playing' && room.deadline > 0 && now >= room.deadline) {
      // timeout: auto-fill missing
      for(const p of room.players){ if(!p.answered){ p.last = {answer:'—', tier:null, points:0, correct:false}; p.answered=true; changed=true; } }
      if (room.players.every(p=>p.answered)) { finalizeDiveRound(room, now); changed=true; }
    }
    if (room.phase === 'round' && room.deadline > 0 && now >= room.deadline) {
      // auto advance after reveal
      if (room.round >= diveRounds - 1) {
        room.phase='finished'; room.deadline=0;
        const ranked=[...room.players].sort((a,b)=>(b.score||0)-(a.score||0));
        const winner=ranked[0];
        room.message = winner ? `${winner.name} wins with ${winner.score||0} pts!` : 'Match complete.';
        changed=true;
      } else {
        room.round += 1;
        startDiveRound(room, now);
        changed=true;
      }
    }
    return changed;
  }
  if (room.phase !== 'playing') return false;
  let changed = false;
  let guard = 0;
  while (room.phase === 'playing' && room.deadline > 0 && now >= room.deadline) {
    if (++guard > 10000) break;
    changed = true;
    const at = room.deadline;
    const player = room.players[room.active];
    if (!player) {
      room.phase = 'finished';
      room.deadline = 0;
      room.message = 'Match complete.';
      break;
    }
    player.lives = Math.max(0, player.lives - 1);
    room.message = player.name + (player.lives > 0 ? ' lost a heart.' : ' is out.');
    const alive = room.players.filter(p => p.lives > 0);
    if (alive.length <= 1) {
      const winner = alive[0] || null;
      room.phase = 'finished';
      room.active = winner ? room.players.indexOf(winner) : 0;
      room.message = winner ? winner.name + ' wins!' : 'Everyone is out.';
      room.deadline = 0;
      break;
    }
    const next = nextAlive(room, room.active);
    if (next < 0) {
      room.phase = 'finished';
      room.deadline = 0;
      room.message = 'Match complete.';
      break;
    }
    room.active = next;
    try {
      startRound(room, at, rng);
    } catch {
      room.phase = 'finished';
      room.deadline = 0;
      room.message = 'Match complete.';
      break;
    }
  }
  return changed;
}

export function play(room, action, token, input, now, rng = Math.random) {
  const seat = room.players.findIndex(p => p.token === token);
  if (seat < 0) throw Error('Join this room first.');
  if (action === 'start') {
    if (seat !== 0) throw Error('Only the host can start the match.');
    if (room.phase === 'playing') throw Error('The match is already running.');
    if (room.players.length < 2) throw Error('The host can start once two players have joined.');
    if (!deckPool().length) throw Error('No questions are available right now. Try again later.');
    const rematch = room.phase === 'finished';
    for (const p of room.players) { p.lives = startLives; p.meter = 0; p.score = 0; p.answered = false; p.last = null; }
    room.used = [];
    room.deck = [];
    room.promptId = undefined;
    room.results = [];
    room.prompts = [];
    room.round = 0;
    if (room.mode === 'dive') {
      ensureDivePrompts(room, rng);
      room.message = rematch ? 'Rematch! Same prompts, same clock.' : 'Same prompts. Same clock. Dive deep.';
      startDiveRound(room, now);
      return;
    }
    const active = Math.min(room.players.length - 1, Math.max(0, Math.floor(rng() * room.players.length)));
    room.phase = 'playing';
    room.active = active;
    room.message = rematch ? 'Rematch! The fuse is lit.' : 'The fuse is lit!';
    startRound(room, now, rng);
    return;
  }
  if (action === 'next') {
    if (room.mode !== 'dive') throw Error('Unknown action.');
    if (seat !== 0) throw Error('Only the host can continue.');
    if (room.phase !== 'round') throw Error('Not ready to continue yet.');
    if (room.round >= diveRounds - 1) {
      room.phase='finished'; room.deadline=0;
      const ranked=[...room.players].sort((a,b)=>(b.score||0)-(a.score||0));
      const winner=ranked[0];
      room.message = winner ? `${winner.name} wins with ${winner.score||0} pts!` : 'Match complete.';
      return;
    }
    room.round += 1;
    startDiveRound(room, now);
    return;
  }
  if (action !== 'answer') throw Error('Unknown action.');
  if (room.mode === 'dive') {
    if (room.phase !== 'playing') throw Error(room.phase === 'finished' ? 'This match is over. Start a rematch to play again.' : 'Answers are closed for this round.');
    const player = room.players[seat];
    if (player.answered) throw Error('You already answered this round.');
    const prompt = promptById(room.promptId);
    if (!prompt) throw Error('That question is no longer available. Try again.');
    const text = String(input ?? '').trim();
    if (!text) throw Error('Type an answer first.');
    const res = scoreAnswer(prompt, text);
    player.last = res;
    player.answered = true;
    room.message = `${player.name} locked in.`;
    if (room.players.every(p=>p.answered)) finalizeDiveRound(room, now);
    return;
  }
  if (room.phase !== 'playing') throw Error(room.phase === 'finished' ? 'This match is over. Start a rematch to play again.' : 'The match has not started yet.');
  if (seat !== room.active) throw Error('Wait for your turn.');
  const prompt = promptById(room.promptId);
  if (!prompt) throw Error('That question is no longer available. Try again.');
  const found = findAnswer(prompt, String(input ?? ''));
  if (!found) throw Error('That answer does not fit the question. Try again.');
  const {name, tier} = found.answer;
  if (room.used.includes(name)) throw Error('That answer has already been used.');
  const next = nextAlive(room, seat);

  room.used.push(name);
  const player = room.players[seat];
  const points = pointsForTier(tier);
  player.meter += points;
  let bonus = false;
  if (player.meter >= heartMeter && player.lives < maxLives) {
    player.meter -= heartMeter;
    player.lives += 1;
    bonus = true;
  }
  if (player.lives >= maxLives && player.meter > heartMeter) player.meter = heartMeter;
  room.message = player.name + ' passed with ' + name + ' (+' + points + ').' + (bonus ? ' Extra heart!' : '');
  if (next >= 0) room.active = next;
  if (room.used.length >= prompt.answers.length) startRound(room, now, rng);
  else room.deadline = Math.max(room.deadline || 0, now + minPass);
}

export function publicRoom(room) {
  const prompt = promptById(room.promptId);
  const base = {
    mode: room.mode || 'puffer',
    phase:room.phase, active:room.active, round:room.round, message:room.message,
    players:room.players.map(({name,lives,meter,score,answered,last})=>({
      name,lives,meter,score:score||0,answered:!!answered,
      last: room.mode==='dive' && (room.phase==='round' || room.phase==='finished') && last ? {answer:last.answer,tier:last.tier,points:last.points} : null
    })),
    prompt:prompt?.prompt || '', used:room.used.slice(),
  };
  if (room.mode === 'dive') {
    base.totalRounds = diveRounds;
    base.results = (room.results||[]).map(r=>({prompt:r.prompt, rows:r.rows.map(x=>({name:x.name,answer:x.answer,tier:x.tier,points:x.points}))}));
    base.canNext = room.phase === 'round';
  }
  return base;
}
