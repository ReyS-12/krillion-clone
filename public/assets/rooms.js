import {advance,capacity,makePlayer,newRoom,play,publicRoom} from './party-rules.js';
const $ = id=>document.getElementById(id);
const sessionKey='krillion.party-seat.v1';
let seatData,localRoom,room,version=-1,seat=-1,busy=false,polling=false,generation=0;
try {seatData=JSON.parse(sessionStorage.getItem(sessionKey))}catch{}
function save(data){
  seatData=data;
  try{if(data) sessionStorage.setItem(sessionKey,JSON.stringify(data));else sessionStorage.removeItem(sessionKey)}catch{}
}
function notice(message,tone=''){
  const el=$('notice'); if(!el) return;
  el.textContent=message;
  el.className='room-notice'+(tone?' is-'+tone:'');
}
function esc(s){return String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));}
function selectedMode(){
  const el = document.querySelector('input[name="roomMode"]:checked');
  return el?.value === 'dive' ? 'dive' : 'puffer';
}
function setBusy(on){
  busy=on;
  for(const el of [$('host'),$('local'),$('copy'),$('start'),$('nextRound'),$('exit'),$('join')?.querySelector('button'),$('guess')?.querySelector('button')]){
    if(el) el.disabled=on;
  }
  const panel=document.querySelector('.room-panel');
  if(panel){panel.classList.toggle('is-busy',on);panel.toggleAttribute('aria-busy',on)}
}
function render(){
  if(!room)return;
  $('setup').hidden=true;$('match').hidden=false;
  const mode = room.mode || 'puffer';
  $('roomLabel').textContent=(localRoom?'SAME DEVICE · ':'ROOM '+seatData.code+' · ')+(mode==='dive'?'DIVE TOGETHER':'PUFFER PARTY');
  $('copy').hidden=!!localRoom;
  const maxScore = Math.max(100, ...room.players.map(p=> (mode==='dive' ? (p.score||0) : ((p.meter||0) + ((p.lives||0)*120)))));
  $('seats').replaceChildren(...room.players.map((p,i)=>{
    const li=document.createElement('li');
    const playing=room.phase==='playing';
    const active = mode==='puffer' ? (playing&&i===room.active) : (playing && !p.answered);
    li.classList.toggle('active',active);
    const you = (!localRoom && i===seat) ? ' (you)' : '';
    const value = mode==='dive' ? (p.score||0) : ((p.meter||0) + ((p.lives||0)*120));
    const pct = Math.max(8, Math.round((value / maxScore) * 100));
    const meta = room.phase==='lobby' ? '' : (mode==='dive' ? `${p.score||0} pts${room.phase==='playing' ? (p.answered?' · locked':'') : ''}` : `${p.lives} ♥ · ${p.meter}/200`);
    li.className = 'mp-bar-player' + (active ? ' active is-current' : '') + ((!localRoom && i===seat) ? ' is-you' : '');
    li.style.setProperty('--pct', pct+'%');
    li.innerHTML = `<div class="mp-bar-top"><span class="mp-bar-name">${esc(p.name)}${you?'<small class="mp-you">(you)</small>':''}</span><span class="mp-bar-score">${esc(meta)}</span></div><div class="mp-bar-track"><span class="mp-bar-fill"></span></div>`;
    return li;
  }));
  $('event').textContent=room.message;
  if(mode==='dive'){
    const nextLocal = localRoom && room.phase==='playing' ? room.players.find(p=>!p.answered) : null;
    $('turn').textContent=room.phase==='lobby'
      ? (room.players.length<2 ? 'Waiting for another diver…' : 'Ready to start')
      : room.phase==='finished' ? 'Final results'
      : room.phase==='round' ? `Round ${Math.min((room.round||0)+1, room.totalRounds||7)} results`
      : (localRoom ? `Round ${(room.round||0)+1} of ${room.totalRounds||7} · ${nextLocal?.name || 'Diver'}'s answer` : `Round ${(room.round||0)+1} of ${room.totalRounds||7} · everyone answers`);
  } else {
    $('turn').textContent=room.phase==='lobby'
      ? (room.players.length<2 ? 'Waiting for another diver…' : 'Ready to start')
      : room.phase==='finished'
        ? 'Match complete'
        : room.players[room.active].name+' holds the puffer';
  }
  $('question').textContent=room.phase==='playing' ? room.prompt : (room.phase==='round' && room.results?.length ? (room.results[room.results.length-1]?.prompt || '') : '');
  $('used').textContent=(mode==='puffer' && room.phase==='playing'&&room.used.length)?'Already used: '+room.used.join(' · '):'';

  const mine = localRoom ? room.players[0] : room.players[seat];
  const canAnswerPuffer = mode!=='dive' && room.phase==='playing' && (localRoom || seat===room.active);
  const canAnswerDive = mode==='dive' && room.phase==='playing' && (localRoom ? room.players.some(p=>!p.answered) : (mine && !mine.answered));
  $('guess').hidden = !(canAnswerPuffer || canAnswerDive);
  if (mode==='dive' && room.phase==='playing' && mine?.answered && !localRoom) {
    $('guess').hidden = true;
  }
  const submitBtn = $('guess')?.querySelector('button[type="submit"],button');
  const response = $('response');
  if (submitBtn) submitBtn.textContent = mode==='dive' ? 'Lock answer' : 'Pass puffer';
  if (response) response.placeholder = mode==='dive' ? 'Type your answer for this round' : 'Type a fresh answer';
  const answerLabel = $('answerLabel') || $('guess')?.querySelector('label');
  if (answerLabel) answerLabel.textContent = mode==='dive' ? (localRoom ? `Answer for ${room.players.find(p=>!p.answered)?.name || 'diver'}` : 'Your answer') : 'Your answer';
  const nextBtn = $('nextRound');
  if(nextBtn){
    nextBtn.hidden = !(mode==='dive' && room.phase==='round' && (localRoom || seat===0));
    nextBtn.textContent = (room.round||0) >= ((room.totalRounds||7)-1) ? 'See final results' : 'Next round';
  }
  $('start').hidden=room.phase==='playing' || room.phase==='round' || (!localRoom&&seat!==0);
  $('start').disabled=room.players.length<2;
  $('start').textContent=room.phase==='finished'?'Play again':'Start match';
  $('exit').textContent=(room.phase==='playing'||room.phase==='round')?'Exit this screen':'Return to lobby';

  renderBoard();
}

function renderBoard(){
  const board = $('roundBoard');
  if(!board) return;
  const mode = room?.mode || 'puffer';
  if(mode!=='dive' || !room || (room.phase!=='round' && room.phase!=='finished')){
    board.hidden=true; board.innerHTML=''; return;
  }
  const rowsSource = room.phase==='finished'
    ? [...room.players].sort((a,b)=>(b.score||0)-(a.score||0))
    : (room.results?.[room.results.length-1]?.rows || []);
  board.hidden=false;
  if(room.phase==='finished'){
    board.innerHTML = `<div class="mp-final-title">🏆 ${esc(rowsSource[0]?.name||'Winner')} wins</div>` +
      rowsSource.map((p,i)=>`<div class="mp-board-row"><span class="mp-board-name">${i===0?'👑 ':''}${esc(p.name)}</span><span class="mp-board-answer">${p.score||0} pts total</span><span class="mp-board-tier badge badge--${(p.score||0)>=250?'rare':(p.score||0)>=100?'school':'plankton'}">${p.score||0} pts</span></div>`).join('');
  } else {
    board.innerHTML = `<div class="mp-board-head"><span>Diver</span><span>Answer</span><span>Result</span></div>` +
      rowsSource.map(r=>`<div class="mp-board-row"><span class="mp-board-name">${esc(r.name)}</span><span class="mp-board-answer">${esc(r.answer||'—')}</span><span class="mp-board-tier badge badge--${esc(r.tier||'miss')}">${esc(r.tier ? (r.tier==='one'?'Deep cut':r.tier==='deep'?'Deep':r.tier==='rare'?'Rare':r.tier==='school'?'School':'Plankton') : 'No match')}<small>${r.points||0} pts</small></span></div>`).join('');
  }
}

async function call(path,body){
  let res;
  try{
    res=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
  }catch{
    throw Error('Cannot reach the room server. Check your connection or use Play on one device.');
  }
  const contentType=res.headers.get('content-type')||'';
  if(!contentType.includes('application/json')){
    throw Error('Online rooms are unavailable on this server. Use Play on one device below.');
  }
  const data=await res.json();
  return data;
}
function accept(data){
  if(data.room&&data.version>=version){
    if(data.version!==version || !room){room=data.room;version=data.version;seat=data.seat;render()}
  }
}
function name(){
  const n=$('nickname').value.trim();
  $('nickname').value=n;
  if(!n)throw Error('Enter a nickname first.');
  return n;
}
function readCode(){
  const code=$('code').value.replace(/[^A-Za-z0-9]/g,'').toUpperCase().slice(0,6);
  $('code').value=code;
  return code;
}
async function run(task){
  if(busy)return;
  setBusy(true);notice('');
  try{await task()}
  catch(e){
    const msg=e?.message || 'Connection interrupted. Try again.';
    const warn=/popped before that answer|Reconnecting/i.test(msg);
    notice(msg, warn ? 'warn' : 'error');
  }
  finally{setBusy(false); if(room) render()}
}
async function enter(create){
  const nick=name(), token=crypto.randomUUID(), code=readCode();
  if(!create&&!/^[A-Z2-9]{6}$/.test(code))throw Error('Enter the six-character room code.');
  const body={name:nick,token};
  if(create) body.mode = selectedMode();
  const data=await call(create?'create':code+'/join',body);
  if(data.error)throw Error(data.error);
  save({code:data.code||code,token});version=-1;accept(data);
  notice(create ? `Room ready. Share the room code with your crew. (${body.mode==='dive'?'Dive Together':'Puffer Party'})` : 'Joined the room.', 'ok');
}
$('host').onclick=()=>run(()=>enter(true));
$('join').onsubmit=e=>{e.preventDefault();run(()=>enter(false))};
$('local').onclick=()=>run(()=>{
  const names=$('names').value.split(',').map(n=>n.trim()).filter(Boolean);
  const mode = selectedMode();
  if(mode==='dive'){
    // local dive together on room page falls back to main app mode; keep simple local puffer fallback
    if(names.length<2||names.length>8||names.some(n=>n.length>20)||new Set(names.map(n=>n.toLowerCase())).size!==names.length)throw Error('Use 2–8 different names, up to 20 characters each.');
    localRoom=newRoom(makePlayer(names[0],'0'), 'dive');
    localRoom.players=names.map((n,i)=>makePlayer(n,String(i)));
    play(localRoom,'start','0','',Date.now());room=publicRoom(localRoom);render();
    notice('Dive Together started. Pass the device for each answer.', 'ok');
    return;
  }
  if(names.length<2||names.length>capacity||names.some(n=>n.length>20)||new Set(names.map(n=>n.toLowerCase())).size!==names.length)throw Error('Use 2–8 different names, up to 20 characters each.');
  localRoom=newRoom(makePlayer(names[0],'0'),'puffer');
  localRoom.players=names.map((n,i)=>makePlayer(n,String(i)));
  play(localRoom,'start','0','',Date.now());room=publicRoom(localRoom);render();
  notice('Pass-and-play started. Hand the device to the active player.', 'ok');
});
async function act(action){
  const answer=$('response').value.trim();
  if(action==='answer' && !answer) throw Error('Type an answer first.');
  if(localRoom){
    if((localRoom.mode||'puffer')==='puffer' && advance(localRoom,Date.now())){room=publicRoom(localRoom);render();throw Error('The puffer popped before that answer.')}
    if((localRoom.mode||'puffer')==='dive') {
      if (advance(localRoom,Date.now())) { room=publicRoom(localRoom); render(); }
      if (action==='answer' && localRoom.phase!=='playing') { room=publicRoom(localRoom); render(); throw Error('That round already closed.'); }
    }
    if(action==='answer' && localRoom.mode==='dive'){
      // in local dive, submit for next unanswered player
      const next = localRoom.players.find(p=>!p.answered);
      if(!next) { room=publicRoom(localRoom); render(); throw Error('Everyone already answered this round.'); }
      play(localRoom,'answer',next.token,answer,Date.now());
      room=publicRoom(localRoom);render();
      $('response').value=''; return;
    }
    const token=action==='start'||action==='next'?'0':(localRoom.mode==='dive' ? '0' : String(localRoom.active));
    play(localRoom,action,token,answer,Date.now());room=publicRoom(localRoom);render();
  }else{
    const data=await call(seatData.code+'/'+action,{token:seatData.token,version,answer});
    accept(data);if(data.error)throw Error(data.error);
  }
  $('response').value='';
}
$('start').onclick=()=>run(()=>act('start'));
const nextRound = $('nextRound'); if(nextRound) nextRound.onclick=()=>run(()=>act('next'));
$('guess').onsubmit=e=>{e.preventDefault();run(()=>act('answer'))};
$('copy').onclick=()=>run(async()=>{
  const invite=new URL('/party.html',location.origin);invite.searchParams.set('room',seatData.code);
  try{await navigator.clipboard.writeText(invite.href);notice('Invite copied.', 'ok')}
  catch{notice(invite.href, 'warn')}
});
function reset(){
  generation++;save(null);localRoom=null;room=null;seat=-1;version=-1;
  $('setup').hidden=false;$('match').hidden=true;$('response').value='';notice('');
  const board=$('roundBoard'); if(board){board.hidden=true;board.innerHTML='';}
}
$('exit').onclick=()=>run(async()=>{
  if((room?.phase==='playing'||room?.phase==='round')&&!confirm('Exit this match? The other players can finish without you.'))return;
  if(!localRoom&&seatData&&room?.phase!=='playing'&&room?.phase!=='round'){
    const data=await call(seatData.code+'/leave',{token:seatData.token});
    if(data.error)throw Error(data.error);
  }
  reset();
});
async function refresh(){
  if(document.hidden||polling||busy)return;
  if(localRoom){
    if((localRoom.mode||'puffer')==='puffer'){ if(advance(localRoom,Date.now())){room=publicRoom(localRoom);$('response').value='';notice('');render()} }
    else { if(advance(localRoom,Date.now())){room=publicRoom(localRoom);$('response').value='';notice('');render()} }
    return;
  }
  if(!seatData)return;
  polling=true;const task=generation;
  try{
    const data=await call(seatData.code+'/view',{token:seatData.token});
    if(task!==generation)return;
    if(data.error){
      if(!data.room){reset();notice(data.error,'error');return}
      notice(data.error,'error');return;
    }
    accept(data);
    if($('notice').textContent==='Reconnecting…')notice('');
  }catch{if(task===generation)notice('Reconnecting…','warn')}
  finally{polling=false}
}
$('code').addEventListener('input',e=>{
  const pos=e.target.selectionStart;
  e.target.value=e.target.value.toUpperCase().replace(/[^A-Z2-9]/g,'').slice(0,6);
  try{e.target.setSelectionRange(pos,pos)}catch{}
});
const invited=new URLSearchParams(location.search).get('room')?.toUpperCase().replace(/[^A-Z2-9]/g,'').slice(0,6);
if(invited){$('code').value=invited;if(seatData&&seatData.code!==invited)reset()}
refresh();setInterval(refresh,1400);document.addEventListener('visibilitychange',refresh);
