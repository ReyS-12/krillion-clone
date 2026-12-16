import {advance,capacity,makePlayer,newRoom,play,publicRoom} from './party-rules.js';
const $ = id=>document.getElementById(id);
const sessionKey='krillion.party-seat.v1';
let seatData,localRoom,room,version=-1,seat=-1,busy=false,polling=false,generation=0;
try {seatData=JSON.parse(sessionStorage.getItem(sessionKey))}catch{}
function save(data){
  seatData=data;
  try{if(data) sessionStorage.setItem(sessionKey,JSON.stringify(data));else sessionStorage.removeItem(sessionKey)}catch{}
}
function notice(message){$('notice').textContent=message}
function render(){
  if(!room)return;
  $('setup').hidden=true;$('match').hidden=false;
  $('roomLabel').textContent=localRoom?'SAME DEVICE':'ROOM '+seatData.code;
  $('copy').hidden=!!localRoom;
  $('seats').replaceChildren(...room.players.map((p,i)=>{
    const li=document.createElement('li');
    const playing=room.phase==='playing';
    li.classList.toggle('active',playing&&i===room.active);
    li.textContent=p.name+(i===seat&&!localRoom?' (you)':'')+(room.phase==='lobby'?'':(' · '+p.lives+' ♥ · '+p.meter+'/200'));
    return li;
  }));
  $('event').textContent=room.message;
  $('turn').textContent=room.phase==='lobby'?'Waiting for divers':room.phase==='finished'?'Match complete':room.players[room.active].name+' holds the puffer';
  $('question').textContent=room.phase==='playing'?room.prompt:'';
  $('used').textContent=room.phase==='playing'&&room.used.length?'Already used: '+room.used.join(' · '):'';
  $('guess').hidden=room.phase!=='playing'||(!localRoom&&seat!==room.active);
  $('start').hidden=room.phase==='playing'||(!localRoom&&seat!==0);
  $('start').disabled=room.players.length<2;
  $('start').textContent=room.phase==='finished'?'Play again':'Start match';
  $('exit').textContent=room.phase==='playing'?'Exit this screen':'Return to lobby';
}
async function call(path,body){
  const res=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
  const data=await res.json();
  return data;
}
function accept(data){if(data.room&&data.version>=version){if(data.version!==version || !room){room=data.room;version=data.version;seat=data.seat;render()}}}
function name(){const n=$('nickname').value.trim();if(!n)throw Error('Enter a nickname first.');return n}
async function run(task){
  if(busy)return;
  busy=true;notice('');
  try{await task()}catch(e){notice(e.message || 'Connection interrupted. Try again.')}finally{busy=false}
}
async function enter(create){
  const nick=name(), token=crypto.randomUUID(),code=$('code').value.trim().toUpperCase();
  if(!create&&!/^[A-Z2-9]{6}$/.test(code))throw Error('Enter the six-character room code.');
  const data=await call(create?'create':code+'/join',{name:nick,token});
  if(data.error)throw Error(data.error);
  save({code:data.code||code,token});version=-1;accept(data);
}
$('host').onclick=()=>run(()=>enter(true));
$('join').onsubmit=e=>{e.preventDefault();run(()=>enter(false))};
$('local').onclick=()=>run(()=>{
  const names=$('names').value.split(',').map(n=>n.trim()).filter(Boolean);
  if(names.length<2||names.length>capacity||names.some(n=>n.length>20)||new Set(names.map(n=>n.toLowerCase())).size!==names.length)throw Error('Use 2–8 different names, up to 20 characters each.');
  localRoom=newRoom(makePlayer(names[0],'0'));
  localRoom.players=names.map((n,i)=>makePlayer(n,String(i)));
  play(localRoom,'start','0','',Date.now());room=publicRoom(localRoom);render();
});
async function act(action){
  const answer=$('response').value.trim();
  if(localRoom){
    if(advance(localRoom,Date.now())){room=publicRoom(localRoom);render();throw Error('The puffer popped before that answer.')}
    const token=action==='start'?'0':String(localRoom.active);
    play(localRoom,action,token,answer,Date.now());room=publicRoom(localRoom);render();
  }else{
    const data=await call(seatData.code+'/'+action,{token:seatData.token,version,answer});
    accept(data);if(data.error)throw Error(data.error);
  }
  $('response').value='';
}
$('start').onclick=()=>run(()=>act('start'));
$('guess').onsubmit=e=>{e.preventDefault();run(()=>act('answer'))};
$('copy').onclick=()=>run(async()=>{
  const invite=new URL('/party.html',location.origin);invite.searchParams.set('room',seatData.code);
  try{await navigator.clipboard.writeText(invite.href);notice('Invite copied.')}catch{notice(invite.href)}
});
function reset(){
  generation++;save(null);localRoom=null;room=null;seat=-1;version=-1;
  $('setup').hidden=false;$('match').hidden=true;$('response').value='';notice('');
}
$('exit').onclick=()=>{if(room?.phase==='playing'&&!confirm('Exit this match? The other players can finish without you.'))return;reset()};
async function refresh(){
  if(document.hidden||polling||busy)return;
  if(localRoom){if(advance(localRoom,Date.now())){room=publicRoom(localRoom);$('response').value='';notice('');render()}return}
  if(!seatData)return;
  polling=true;const task=generation;
  try{
    const data=await call(seatData.code+'/view',{token:seatData.token});
    if(task!==generation)return;
    if(data.error){if(!data.room && /expired|Join the room/.test(data.error))reset();notice(data.error);return}
    accept(data);
    if($('notice').textContent==='Reconnecting…')notice('');
  }catch{if(task===generation)notice('Reconnecting…')}finally{polling=false}
}
const invited=new URLSearchParams(location.search).get('room')?.toUpperCase();
if(invited){$('code').value=invited;if(seatData&&seatData.code!==invited)reset()}
refresh();setInterval(refresh,1400);document.addEventListener('visibilitychange',refresh);
