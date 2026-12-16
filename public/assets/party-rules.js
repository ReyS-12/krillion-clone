import { PROMPTS } from './content.js';
import { findAnswer, pointsForTier, seededShuffle } from './core.js';

const byId = new Map(PROMPTS.map(p => [p.id, p]));
export const capacity = 8;
export function makePlayer(name, token) {
  return {name, token, lives: 2, meter: 0};
}

export function newRoom(player) {
  return {phase:'lobby', players:[player], active:0, deck:[], round:0, used:[], deadline:0, message:'Waiting for players.'};
}

function startRound(room, now, rng) {
  if (!room.deck.length) room.deck = seededShuffle(PROMPTS.filter(q=>q.answers.length >= 24), rng).map(p => p.id);
  room.promptId = room.deck.pop();
  room.used = [];
  room.round++;
  room.deadline = now + 10000 + Math.floor(rng() * 20001);
}

function pass(room) {
  do { room.active = (room.active + 1) % room.players.length; }
  while (!room.players[room.active].lives);
}

export function advance(room, now, rng = Math.random) {
  let changed = false;
  while (room.phase === 'playing' && now >= room.deadline) {
    changed = true;
    const at = room.deadline;
    const player = room.players[room.active];
    player.lives--;
    room.message = player.name + (player.lives ? ' lost a heart.' : ' is out.');
    const alive = room.players.filter(p => p.lives);
    if (alive.length === 1) {
      room.phase = 'finished';
      room.message = alive[0].name + ' wins!';
      room.deadline = 0;
    } else {
      pass(room);
      startRound(room, at, rng);
    }
  }
  return changed;
}

export function play(room, action, token, input, now, rng = Math.random) {
  const seat = room.players.findIndex(p => p.token === token);
  if (seat < 0) throw Error('Join this room first.');
  if (action === 'start') {
    if (seat !== 0 || room.phase === 'playing' || room.players.length < 2) throw Error('The host can start once two players have joined.');
    room.phase = 'playing';
    room.active = Math.floor(rng() * room.players.length);
    for (const p of room.players) { p.lives = 2; p.meter = 0; }
    room.round = 0;
    room.deck = [];
    room.message = 'The fuse is lit!';
    startRound(room, now, rng);
    return;
  }
  if (action !== 'answer' || room.phase !== 'playing' || seat !== room.active) throw Error('Wait for your turn.');
  const prompt = byId.get(room.promptId);
  const found = findAnswer(prompt, input);
  if (!found) throw Error('That answer does not fit the question. Try again.');
  const {name,tier} = found.answer;
  if (room.used.includes(name)) throw Error('That answer has already been used.');
  room.used.push(name);
  const player = room.players[seat];
  const points = pointsForTier(tier);
  player.meter += points;
  room.message = player.name + ' passed with ' + name + ' (+' + points + ').';
  if (player.meter >= 200) {
    player.meter -= 200;
    player.lives++;
    room.message += ' Extra heart!';
  }
  pass(room);
  if (room.used.length === prompt.answers.length) startRound(room, now, rng);
  else room.deadline = Math.max(room.deadline, now + 8000);
}

export function publicRoom(room) {
  return {
    phase:room.phase, active:room.active, round:room.round, message:room.message,
    players:room.players.map(({name,lives,meter})=>({name,lives,meter})),
    prompt:byId.get(room.promptId)?.prompt || '', used:room.used
  };
}
