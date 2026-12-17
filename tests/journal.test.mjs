import test from "node:test";
import assert from "node:assert/strict";
import {collection} from "../public/assets/collection.js";
import {PROMPTS, CLASSIC_PROMPTS} from "../public/assets/pages-bank.js";
import {PROMPT_BY_ID} from "../public/assets/content.js";
import {findAnswer,pickDailyPrompts,addDaysToKey} from "../public/assets/core.js";
import {setFor,saveCard} from "../public/assets/journal.js";

test("all ten featured prompts have 50+ answers, five tiers, working aliases and a fact",()=>{
  assert.equal(collection.length,10);
  for(const p of collection){
    assert.match(p.prompt,/^(Name a |Something you )/);
    assert.ok(p.prompt.split(/\s+/).length<12);
    assert.ok(p.answers.length>=50);
    assert.deepEqual([...new Set(p.answers.map(a=>a.tier))],["plankton","school","rare","deep","one"]);
    assert.ok(p.answers.find(a=>a.tier==="one").note.length>15);
    for(const a of p.answers){
      for(const n of [a.name,...a.aliases])assert.equal(findAnswer(p,n.toLowerCase())?.answer,a,n);
    }
  }
  assert.equal(findAnswer(collection[8],"kite"),null);
});
test("Pages prompt ids, historical dates and in-progress drafts are preserved",()=>{
  for (const q of PROMPTS)assert.ok(PROMPT_BY_ID.has(q.id));
  for (const key of ["2026-12-09","2026-12-10","2026-12-15","2026-12-16"]){
    const live=pickDailyPrompts(key<="2026-12-09"?CLASSIC_PROMPTS:PROMPTS,key);
    assert.deepEqual(setFor(key,{key,results:[]}),live);
    if(key<"2026-12-16")assert.deepEqual(setFor(key),live);
  }
});
test("result card requests a portrait PNG with tier counts and no answer spoilers",()=>{
  const labels=[];
  const context={fillRect(){},drawImage(){},fillText(text){labels.push(text)}};
  const canvas={getContext:()=>context,toDataURL:()=>"data:image/png;base64,test"};
  let clicked=false;
  const link={click(){clicked=true},remove(){}};
  globalThis.document={createElement:tag=>tag==="canvas"?canvas:link,body:{append(){}},querySelector:()=>({dataset:{}})};
  globalThis.Image=class {set src(value){assert.equal(value,"/horizon.svg");this.onload()}};
  try{
    saveCard({score:200,key:"2026-12-16",results:[{answer:"Geoduck",tier:"one"},{answer:"Serpent",tier:"one"}]},"Dive 350","Schooler");
    assert.deepEqual([canvas.width,canvas.height],[1080,1350]);
    assert.ok(labels.includes("× 2")&&labels.includes("200 pts"));
    assert.ok(!labels.join(" ").match(/Geoduck|Serpent/));
    assert.equal(link.download,"Krillion-2026-12-16.png");
    assert.ok(clicked);
  }finally{
    delete globalThis.document;
    delete globalThis.Image;
  }
});
test("daily rotation is not pinned to featured prompts and selected order survives a reload",()=>{
  const key="2026-12-16";
  const first=setFor(key),second=setFor(addDaysToKey(key,1));
  assert.notDeepEqual(first,collection.slice(0,7));
  assert.notDeepEqual(first,second);
  const swapped=first.slice().reverse();
  assert.deepEqual(setFor(key,{key,order:swapped.map(q=>q.id)}),swapped);
  for(let i=0;i<365;i++){
    const day=setFor(addDaysToKey(key,i));
    assert.equal(new Set(day.map(q=>q.id)).size,7);
    assert.ok(day.every(p=>p.answers.length>=24));
  }
});
