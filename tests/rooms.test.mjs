import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import worker from '../server/worker.js';
import {capacity,newRoom,makePlayer,play,advance,publicRoom} from '../public/assets/party-rules.js';
import {PROMPTS,PROMPT_BY_ID} from '../public/assets/content.js';
function playing(){
  const r=newRoom(makePlayer('One','one'));r.players.push(makePlayer('Two','two'));
  play(r,'start','one','',1000,()=>0);return r;
}
test('shared fuse, canonical duplicate detection, turns and earned hearts',()=>{
  const r=playing(),p=PROMPT_BY_ID.get(r.promptId);
  const gem=p.answers.find(a=>a.tier==='one');
  assert.throws(()=>play(r,'answer','two',gem.name,2000));
  r.players[0].meter=100;
  play(r,'answer','one',gem.name,10000);
  assert.equal(r.players[0].lives,3);assert.equal(r.deadline,18000);
  assert.throws(()=>play(r,'answer','two',(gem.aliases||[])[0]||gem.name,11000),/already/);
  assert.equal(r.active,1);assert.equal(advance(r,18000,()=>0),true);
  assert.equal(r.players[1].lives,1);assert.equal(r.used.length,0);
  assert.equal(advance(r,90000,()=>0),true);assert.equal(r.phase,'finished');
  assert.equal(r.players.filter(p=>p.lives>0).length,1);
  assert.ok(!('deadline' in publicRoom(r)));assert.ok(!('token' in publicRoom(r).players[0]));
});
test('separate clients create, join, start, answer, reconnect and reject a stale turn',async()=>{
  const db=new DatabaseSync(':memory:');
  const env={ROOMS:{exec:sql=>db.exec(sql),prepare:sql=>({bind:(...args)=>({run:()=>({meta:db.prepare(sql).run(...args)}),first:()=>db.prepare(sql).get(...args)})})}};
  const post=async(path,body)=>(await worker.fetch(new Request('https://game.example/api/'+path,{method:'POST',headers:{Origin:'https://game.example','Content-Type':'application/json'},body:JSON.stringify(body)}),env)).json();
  const tokens=[crypto.randomUUID(),crypto.randomUUID()];
  const host=await post('create',{name:'One',token:tokens[0]});
  const action=(name,body)=>post(host.code+'/'+name,body);
  const joined=await action('join',{name:'Two',token:tokens[1]});
  assert.equal(joined.seat,1);assert.equal(joined.room.players.length,2);
  const start=await action('start',{token:tokens[0],version:joined.version});
  const p=JSON.parse(db.prepare('select state from rooms').get().state);
  const answer=PROMPT_BY_ID.get(p.promptId).answers[0].name;
  const submit={token:tokens[start.room.active],answer,version:start.version};
  const a=await action('answer',submit);assert.equal(a.room.used[0],answer);
  assert.ok((await action('answer',submit)).error);
  const other=await action('view',{token:tokens[1]});assert.deepEqual(other.room,a.room);
  assert.ok((await action('view',{token:crypto.randomUUID()})).error);
  db.close();
});

test('rematch after a finished match resets hearts, meters, deck and turn for the host only',()=>{
  const r=playing();
  r.players[0].meter=150;r.players[1].lives=0;r.players[1].meter=80;r.used=['Old answer'];
  r.phase='finished';r.deadline=0;
  assert.throws(()=>play(r,'start','two','',5000,()=>0),/host/i);
  play(r,'start','one','',5000,()=>0);
  assert.equal(r.phase,'playing');
  assert.match(r.message,/Rematch/);
  assert.deepEqual(r.players.map(p=>[p.lives,p.meter]),[[2,0],[2,0]]);
  assert.equal(r.round,1);assert.equal(r.used.length,0);assert.equal(r.deadline,15000);
  assert.ok(PROMPT_BY_ID.has(r.promptId));assert.equal(r.players[r.active].lives,2);
  assert.throws(()=>play(r,'answer','two',PROMPT_BY_ID.get(r.promptId).answers[0].name,6000),/Wait for your turn/);
  assert.throws(()=>play(r,'start','one','',6000,()=>0),/already running/i);
});

test('advance resolves several elapsed deadlines and never leaves an eliminated player active',()=>{
  const r=newRoom(makePlayer('One','one'));
  r.players.push(makePlayer('Two','two'),makePlayer('Three','three'));
  play(r,'start','one','',1000,()=>0);
  assert.equal(r.active,0);assert.equal(r.deadline,11000);
  assert.equal(advance(r,30999,()=>0),true);
  assert.deepEqual(r.players.map(p=>p.lives),[1,1,2]);
  assert.equal(r.active,2);assert.equal(r.round,3);assert.equal(r.deadline,31000);
  assert.ok(r.players[r.active].lives>0);
  // A big jump resolves every remaining pop in order and finishes on the last diver with hearts.
  assert.equal(advance(r,1e9,()=>0),true);
  assert.equal(r.phase,'finished');assert.equal(r.deadline,0);
  assert.equal(r.active,2);assert.equal(r.players[r.active].lives,1);
  assert.deepEqual(r.players.map(p=>p.lives),[0,0,1]);
  assert.equal(r.message,'Three wins!');assert.equal(r.round,5);
  assert.equal(advance(r,2e9,()=>0),false);
  // A lone pop on a 2-player room hands the puffer to the surviving diver, never to the eliminated one.
  const duo=playing();
  advance(duo,duo.deadline,()=>0);
  assert.deepEqual(duo.players.map(p=>p.lives),[1,2]);assert.equal(duo.active,1);
});

test('deck reshuffles when exhausted or holding stale ids and never repeats the current prompt back to back',()=>{
  const r=playing();
  r.players.forEach(p=>{p.lives=5000});
  const first=r.promptId;
  r.deck=[];
  assert.equal(advance(r,r.deadline,()=>0.5),true);
  assert.ok(PROMPT_BY_ID.has(r.promptId));assert.notEqual(r.promptId,first);
  assert.ok(r.deck.length>0,'deck refilled');
  r.deck=['not-a-real-prompt'];
  const before=r.promptId;
  assert.equal(advance(r,r.deadline,()=>0.5),true);
  assert.ok(PROMPT_BY_ID.has(r.promptId));assert.notEqual(r.promptId,before);
  assert.ok(r.deck.every(id=>PROMPT_BY_ID.has(id)));
  const rounds=PROMPTS.length+12;
  for(let i=0;i<rounds;i++){
    const prev=r.promptId;
    assert.equal(advance(r,r.deadline,()=>0.25),true);
    assert.equal(r.phase,'playing');
    assert.ok(PROMPT_BY_ID.has(r.promptId));
    assert.notEqual(r.promptId,prev);
  }
});

test('answers ignore case and spacing, hearts stop at four, and a spent prompt rotates',()=>{
  const r=playing();
  const prompt=PROMPT_BY_ID.get(r.promptId);
  const gem=prompt.answers.find(a=>a.tier==='one');
  assert.throws(()=>play(r,'answer','two',gem.name,2000),/Wait for your turn/);
  assert.throws(()=>play(r,'answer','one','   ',2000),/does not fit/);
  r.players[0].meter=100;
  play(r,'answer','one','  '+gem.name.toUpperCase().replace(/ /g,'   ')+'  ',2000);
  assert.equal(r.used[0],gem.name);assert.equal(r.players[0].lives,3);assert.equal(r.players[0].meter,0);
  assert.match(r.message,/Extra heart!/);
  r.active=0;r.used=[];r.players[0].meter=150;
  play(r,'answer','one',gem.name,3000);
  assert.equal(r.players[0].lives,4);assert.equal(r.players[0].meter,50);
  r.active=0;r.used=[];r.players[0].meter=150;
  play(r,'answer','one',gem.name,4000);
  assert.equal(r.players[0].lives,4);assert.equal(r.players[0].meter,200);
  assert.doesNotMatch(r.message,/Extra heart/);
  // Using every accepted answer rotates the prompt and clears the used list.
  const s=playing();
  const q=PROMPT_BY_ID.get(s.promptId);
  let now=2000;
  for(const answer of q.answers){
    const token=s.players[s.active].token;
    play(s,'answer',token,' '+answer.name.toLowerCase()+' ',now++);
  }
  assert.notEqual(s.promptId,q.id);assert.equal(s.used.length,0);assert.equal(s.round,2);
  const hearts=s.players.reduce((sum,p)=>sum+p.lives,0);
  assert.ok(hearts>=4&&hearts<=8,'hearts stay between two and the four-heart cap per diver');
  assert.ok(s.players.every(p=>p.lives>=2&&p.lives<=4));
  assert.ok(PROMPT_BY_ID.has(s.promptId));
  const pub=publicRoom(s);
  assert.ok(!('deadline' in pub));assert.ok(pub.players.every(p=>!('token' in p)));
});

function harness(){
  const db=new DatabaseSync(':memory:');
  const env={ROOMS:{exec:sql=>db.exec(sql),prepare:sql=>({bind:(...args)=>({run:()=>({meta:db.prepare(sql).run(...args)}),first:()=>db.prepare(sql).get(...args)})})}};
  const raw=(path,{body,method='POST',origin='https://game.example',contentType='application/json'}={})=>{
    const headers={};
    if(origin!==null)headers.Origin=origin;
    if(contentType!==null)headers['Content-Type']=contentType;
    return worker.fetch(new Request('https://game.example/api/'+path,{method,headers,body:method==='GET'||method==='HEAD'?undefined:(typeof body==='string'?body:JSON.stringify(body))}),env);
  };
  const post=async(path,body)=>{const res=await raw(path,{body});return {status:res.status,data:await res.json()}};
  return {db,env,raw,post};
}

test('worker rejects unknown rooms, bad methods, origins, content types, bodies and seats',async()=>{
  const {db,raw,post}=harness();
  const token=crypto.randomUUID();
  const missing=await post('ZZZZZZ/view',{token});
  assert.equal(missing.status,404);assert.match(missing.data.error,/not found|expired/i);
  const joinMissing=await post('ZZZZZZ/join',{name:'One',token});
  assert.equal(joinMissing.status,404);
  assert.equal((await raw('create',{method:'GET'})).status,403);
  assert.equal((await raw('create',{body:{name:'One',token},origin:'https://evil.example'})).status,403);
  assert.equal((await raw('create',{body:{name:'One',token},origin:null})).status,403);
  assert.equal((await raw('create',{body:{name:'One',token},contentType:'text/plain'})).status,403);
  assert.equal((await raw('create',{body:{name:'One',token},contentType:null})).status,403);
  assert.equal((await raw('create',{body:'{not json'})).status,400);
  assert.equal((await raw('create',{body:{name:'One',token:'nope'}})).status,400);
  assert.equal((await raw('create',{body:{name:'   ',token}})).status,400);
  assert.equal((await raw('create',{body:{name:'x'.repeat(21),token}})).status,400);
  const big=await post('create',{name:'One',token,pad:'x'.repeat(1100)});
  assert.equal(big.status,413);
  // Case-insensitive content type with charset is accepted.
  const ok=await raw('create',{body:{name:'One',token},contentType:'Application/JSON; charset=utf-8'});
  assert.equal(ok.status,200);
  assert.ok((await ok.json()).code);
  assert.equal((await post('ab12/view',{token})).status,404);
  db.close();
});

test('worker enforces capacity, phases and nicknames, and reports honest status codes',async()=>{
  const {db,post}=harness();
  const tokens=Array.from({length:capacity+1},()=>crypto.randomUUID());
  const host=(await post('create',{name:'Diver 1',token:tokens[0]})).data;
  const action=(name,body,code=host.code)=>post(code+'/'+name,body);
  const dup=await action('join',{name:' diver  1 ',token:tokens[8]});
  assert.equal(dup.status,409);assert.match(dup.data.error,/taken/i);
  for(let i=1;i<capacity;i++){
    const joined=await action('join',{name:'Diver '+(i+1),token:tokens[i]});
    assert.equal(joined.data.seat,i);assert.equal(joined.data.room.players.length,i+1);
  }
  const full=await action('join',{name:'Too Many',token:tokens[capacity]});
  assert.equal(full.status,409);assert.match(full.data.error,/full|playing/i);
  assert.equal(full.data.room,undefined,"a rejected join must not expose a private room");
  // Idempotent rejoin returns the same seat.
  const again=await action('join',{name:'Diver 2',token:tokens[1]});
  assert.equal(again.data.seat,1);
  // A non-host cannot start; a valid host start begins play and closes joins.
  assert.equal((await action('start',{token:tokens[1],version:again.data.version})).status,409);
  const started=await action('start',{token:tokens[0],version:again.data.version});
  assert.equal(started.data.room.phase,'playing');assert.equal(started.data.seat,0);
  const late=await action('join',{name:'Late',token:crypto.randomUUID()});
  assert.equal(late.status,409);assert.match(late.data.error,/full|already playing/i);
  assert.equal((await action('leave',{token:tokens[1]})).status,409);
  // No token or deadline ever leaks through the API.
  assert.ok(!('deadline' in started.data.room));assert.ok(started.data.room.players.every(p=>!('token' in p)));
  db.close();
});

test('worker returns the latest room on stale versions, allows rematch and lobby leave, and blocks leave mid-match',async()=>{
  const {db,post}=harness();
  const tokens=Array.from({length:4},()=>crypto.randomUUID());
  const host=(await post('create',{name:'Host',token:tokens[0]})).data;
  const action=(name,body)=>post(host.code+'/'+name,body);
  const joined=await action('join',{name:'Guest',token:tokens[1]});
  const other=await action('join',{name:'Third',token:tokens[2]});
  const start=await action('start',{token:tokens[0],version:other.data.version});
  const state=JSON.parse(db.prepare('select state from rooms').get().state);
  const answers=PROMPT_BY_ID.get(state.promptId).answers;
  const activeToken=tokens[start.data.room.active];
  const first=await action('answer',{token:activeToken,answer:answers[0].name,version:start.data.version});
  assert.equal(first.data.room.used[0],answers[0].name);
  // Stale version from the same (now waiting) player is rejected with the newest room attached.
  const stale=await action('answer',{token:activeToken,answer:answers[1].name,version:start.data.version});
  assert.equal(stale.status,409);assert.ok(stale.data.error);
  assert.deepEqual(stale.data.room,first.data.room);assert.equal(stale.data.version,first.data.version);
  // Let every deadline elapse so the match finishes, then the host starts a rematch.
  db.prepare('update rooms set expires=?').run(Date.now()+7200000);
  const live=JSON.parse(db.prepare('select state from rooms').get().state);
  live.phase='finished';live.deadline=0;live.players[1].lives=0;live.players[2].lives=0;live.active=0;live.players[0].meter=120;
  db.prepare('update rooms set state=?,version=version+1 where code=?').run(JSON.stringify(live),host.code);
  const latest=await action('view',{token:tokens[2]});
  assert.equal(latest.data.room.phase,'finished');
  const rematch=await action('start',{token:tokens[0],version:latest.data.version});
  assert.equal(rematch.data.room.phase,'playing');
  assert.deepEqual(rematch.data.room.players.map(p=>p.lives),[2,2,2]);
  assert.deepEqual(rematch.data.room.players.map(p=>p.meter),[0,0,0]);
  // Leave is refused mid-match; after finishing, the host leaves and the next diver becomes host (seat 0).
  assert.equal((await action('leave',{token:tokens[0]})).status,409);
  db.prepare('update rooms set state=? where code=?').run(JSON.stringify({...live,phase:'finished',deadline:0}),host.code);
  const left=await action('leave',{token:tokens[0]});
  assert.equal(left.data.left,true);assert.equal(left.data.room.players.length,2);
  assert.deepEqual(left.data.room.players.map(p=>p.name),['Guest','Third']);
  assert.equal(left.data.seat,-1);
  // The remaining players can now start; the old host token is no longer a member.
  assert.equal((await action('start',{token:tokens[0],version:left.data.version})).status,403);
  const restarted=await action('start',{token:tokens[1],version:left.data.version});
  assert.equal(restarted.data.room.phase,'playing');assert.equal(restarted.data.seat,0);
  // When the last member leaves a non-playing room the row is deleted.
  db.prepare('update rooms set state=? where code=?').run(JSON.stringify({...live,phase:'finished',deadline:0,players:live.players.slice(1)}),host.code);
  const second=await action('leave',{token:tokens[1]});
  assert.equal(second.data.left,true);assert.equal(second.data.room.players.length,1);
  const last=await action('leave',{token:tokens[2]});
  assert.equal(last.data.left,true);
  assert.equal((await action('view',{token:tokens[2]})).status,404);
  db.close();
});
