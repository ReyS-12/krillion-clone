import {findAnswer, pointsForTier, TIERS, pickRandomPrompts} from './core.js';
import {PARTY_POOL, PROMPTS} from './content.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const pool = () => (PARTY_POOL && PARTY_POOL.length ? PARTY_POOL : PROMPTS).filter(p => p && p.answers?.length);

export function mountGroupDive(){
  const modePuffer = $('modePufferBtn');
  const modeDive = $('modeDiveBtn');
  const pufferHero = $('pufferHero');
  const partyGrid = document.querySelector('.party-grid');
  const lobby = $('lobby');
  const match = $('match');
  const diveLobby = $('diveLobby');
  const diveMatch = $('diveMatch');
  if (!modeDive || !diveLobby || !diveMatch) return () => {};

  let mode = 'puffer';
  let state = null;

  function setMode(next){
    mode = next;
    modePuffer?.classList.toggle('is-active', mode==='puffer');
    modeDive?.classList.toggle('is-active', mode==='dive');
    if (pufferHero) pufferHero.hidden = mode !== 'puffer';
    if (lobby) lobby.hidden = mode !== 'puffer' || (match && !match.hidden);
    if (match && mode !== 'puffer') { /* leave as-is; party.js controls */ }
    const right = document.querySelector('.party-right');
    if (right) right.hidden = mode !== 'puffer';
    // hide puffer lobby/match container when in dive mode
    const pufferLobby = document.getElementById('lobby');
    const pufferMatch = document.getElementById('match');
    if (mode === 'dive') {
      if (pufferLobby) pufferLobby.dataset.mpHidden = pufferLobby.hidden ? '1':'0';
      if (pufferMatch) pufferMatch.dataset.mpHidden = pufferMatch.hidden ? '1':'0';
      if (pufferLobby) pufferLobby.hidden = true;
      if (pufferMatch) pufferMatch.hidden = true;
    } else {
      if (pufferLobby) pufferLobby.hidden = pufferLobby.dataset.mpHidden === '1';
      if (pufferMatch) pufferMatch.hidden = pufferMatch.dataset.mpHidden === '1';
      if (pufferLobby) delete pufferLobby.dataset.mpHidden;
      if (pufferMatch) delete pufferMatch.dataset.mpHidden;
      // default state
      if (pufferMatch && !pufferMatch.classList.contains('is-live') && !pufferMatch.classList.contains('is-winner') && !pufferMatch.classList.contains('is-between')) {
        // restore default visibility if never started
        if (!pufferMatch.dataset.wasOpen) { pufferMatch.hidden = true; pufferLobby.hidden = false; }
      }
    }
    diveLobby.hidden = mode !== 'dive' || !!state;
    diveMatch.hidden = mode !== 'dive' || !state;
  }

  modePuffer?.addEventListener('click', ()=>{ closeDive(); setMode('puffer'); });
  modeDive?.addEventListener('click', ()=>{ closeDive(); setMode('dive'); });

  // names
  const namesWrap = $('diveNames');
  function buildNames(){
    if (!namesWrap) return;
    namesWrap.innerHTML = '';
    for (let i=0;i<4;i++){
      const inp=document.createElement('input');
      inp.className='answer-input';
      inp.placeholder=`Diver ${i+1}`;
      inp.maxLength=20;
      inp.style.minHeight='44px';
      namesWrap.appendChild(inp);
    }
  }
  buildNames();

  function getNames(){
    const vals=[...namesWrap.querySelectorAll('input')].map(i=>i.value.trim()).filter(Boolean);
    return vals;
  }

  function closeDive(){
    state=null;
    if (diveMatch) diveMatch.hidden=true;
    if (diveLobby) diveLobby.hidden = mode !== 'dive';
    const note=$('diveLobbyNote'); if(note) note.textContent='Add 2–6 divers on this device.';
  }

  function renderCrew(){
    const el = $('diveCrew');
    if (!el || !state) return;
    const totals = state.players.map(p=>({name:p.name, total:p.rounds.reduce((s,r)=>s+r.points,0)}));
    const max = Math.max(100, ...totals.map(p=>p.total));
    el.innerHTML = totals.map(p=>{
      const pct = Math.max(6, Math.round((p.total / max) * 100));
      return `<div class="mp-bar-player" style="--pct:${pct}%"><span class="mp-bar-name">${esc(p.name)}</span><span class="mp-bar-fill"></span><span class="mp-bar-score">${p.total}</span></div>`;
    }).join('');
  }

  function renderRound(){
    if(!state) return;
    $('diveRoundLabel').textContent = `ROUND ${state.round+1} OF 7`;
    const q = state.prompts[state.round];
    $('diveTask').textContent = q.prompt;
    const player = state.players[state.turn];
    $('diveHolder').textContent = `${player.name}'s turn`;
    $('diveGuess').value='';
    $('diveGuess').disabled=false;
    $('divePass').querySelector('button').disabled=false;
    $('diveAlert').textContent='';
    $('diveAlert').className='feedback';
    $('diveRoundBoard').hidden=true;
    $('diveRoundBoard').innerHTML='';
    $('diveFinalBoard').hidden=true;
    $('diveNext').hidden=true;
    $('divePass').hidden=false;
    renderCrew();
    $('diveGuess').focus?.();
  }

  function showRoundBoard(){
    const q = state.prompts[state.round];
    const rows = state.players.map(p=>{
      const r = p.rounds[state.round];
      const t = r.tier ? TIERS[r.tier] : null;
      return `<div class="mp-board-row">
        <span class="mp-board-name">${esc(p.name)}</span>
        <span class="mp-board-answer">${esc(r.answer || '—')}</span>
        <span class="mp-board-tier badge badge--${esc(r.tier||'miss')}">${esc(t ? t.label : 'No match')}<small>${r.points||0} pts</small></span>
      </div>`;
    }).join('');
    $('diveRoundBoard').hidden=false;
    $('diveRoundBoard').innerHTML = `<div class="mp-board-head"><span>Diver</span><span>Answer</span><span>Result</span></div>${rows}`;
    $('divePass').hidden=true;
    const last = state.round >= 6;
    $('diveNext').hidden=false;
    $('diveNext').textContent = last ? 'SEE FINAL RESULTS' : 'NEXT ROUND';
    $('diveHolder').textContent = last ? 'Round 7 complete.' : `Round ${state.round+1} complete.`;
  }

  function showFinal(){
    const ranked=[...state.players].map(p=>({...p,total:p.rounds.reduce((s,r)=>s+r.points,0)})).sort((a,b)=>b.total-a.total);
    const winner=ranked[0];
    $('diveFinalBoard').hidden=false;
    $('diveFinalBoard').innerHTML = `<div class="mp-final-title">🏆 ${esc(winner.name)} wins with ${winner.total} pts</div>` +
      ranked.map((p,i)=>`<div class="mp-board-row"><span class="mp-board-name">${i===0?'👑 ':''}${esc(p.name)}</span><span class="mp-board-answer">${p.rounds.filter(r=>r.points>0).length}/7 scored</span><span class="mp-board-tier badge badge--${p.total>=250?'rare':p.total>=100?'school':'plankton'}">${p.total} pts</span></div>`).join('');
    $('diveNext').hidden=false;
    $('diveNext').textContent='PLAY AGAIN';
    $('divePass').hidden=true;
    $('diveRoundLabel').textContent='FINAL RESULTS';
    $('diveHolder').textContent='Deepest diver wins.';
    $('diveTask').textContent='Same 7 prompts. Best total score takes it.';
    renderCrew();
  }

  $('beginDiveTogether')?.addEventListener('click', ()=>{
    const names=getNames();
    const note=$('diveLobbyNote');
    if (names.length < 2){ if(note){note.textContent='Add at least 2 divers.'; note.classList.add('is-error');} return; }
    if (new Set(names.map(n=>n.toLowerCase())).size !== names.length){ if(note){note.textContent='Use a different name for each diver.'; note.classList.add('is-error');} return; }
    if(note){note.classList.remove('is-error'); note.textContent='Add 2–6 divers on this device.';}
    const prompts = pickRandomPrompts(pool(), 7, Math.random);
    if (prompts.length < 7){ if(note){note.textContent='Not enough prompts available right now.'; note.classList.add('is-error');} return; }
    state = { prompts, round:0, turn:0, players:names.slice(0,6).map(name=>({name, rounds:[]})) };
    diveLobby.hidden=true; diveMatch.hidden=false;
    renderRound();
  });

  $('divePass')?.addEventListener('submit', (e)=>{
    e.preventDefault();
    if(!state) return;
    const input = $('diveGuess').value.trim();
    if(!input){ $('diveAlert').className='feedback is-bad'; $('diveAlert').textContent='Type an answer first.'; return; }
    const q = state.prompts[state.round];
    const found = findAnswer(q, input);
    const points = found ? pointsForTier(found.answer.tier) : 0;
    state.players[state.turn].rounds[state.round] = {
      answer: found ? found.answer.name : input,
      tier: found ? found.answer.tier : null,
      points,
      correct: !!found,
    };
    state.turn += 1;
    if (state.turn >= state.players.length){
      state.turn = 0;
      showRoundBoard();
    } else {
      renderRound();
    }
  });

  $('diveNext')?.addEventListener('click', ()=>{
    if(!state) return;
    if ($('diveNext').textContent === 'PLAY AGAIN'){ closeDive(); setMode('dive'); return; }
    if ($('diveNext').textContent === 'SEE FINAL RESULTS'){ showFinal(); return; }
    state.round += 1;
    state.turn = 0;
    renderRound();
  });

  $('leaveDiveTogether')?.addEventListener('click', ()=>{ closeDive(); setMode('dive'); });

  // hide dive panels by default
  diveLobby.hidden = true; diveMatch.hidden = true;
  return closeDive;
}
