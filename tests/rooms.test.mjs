import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import worker from '../server/worker.js';
import {newRoom,makePlayer,play,advance,publicRoom} from '../public/assets/party-rules.js';
import {PROMPT_BY_ID} from '../public/assets/content.js';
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
