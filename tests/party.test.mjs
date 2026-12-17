import test from "node:test";
import assert from "node:assert/strict";
import {PARTY_POOL,dailyPool,PROMPT_BY_ID} from "../public/assets/content.js";
import {findAnswer,pickDailyPrompts} from "../public/assets/core.js";
import {passTime,nextPlayer} from "../public/assets/party.js";
test("turns skip eliminated players and handle a sole survivor",()=>{
  assert.equal(nextPlayer([{life:0},{life:2},{life:0}],1),1);
  assert.equal(nextPlayer([{life:2},{life:0},{life:1}],0),2);
  assert.equal(nextPlayer([{life:0},{life:0}],0),-1);
});
test("the fuse is inherited with eight seconds guaranteed",()=>{
  assert.equal(passTime(30000,1000),30000);
  assert.equal(passTime(30000,29999),37999);
});
test("shared broad pool supports several rotations and alternate names",()=>{
  assert.ok(PARTY_POOL.length>=25);
  assert.ok(PARTY_POOL.every(p=>p.answers.length>=24));
  assert.equal(findAnswer(PROMPT_BY_ID.get("general-element"),"Og").answer.name,"Oganesson");
  assert.equal(PROMPT_BY_ID.get("general-us-president").answers.length,45);
  assert.equal(findAnswer(PROMPT_BY_ID.get("open-3"),"Jags").answer.name,"Jacksonville Jaguars");
});
test("post-release dailies include broad topics and seven unique prompts",()=>{
  for(let d=16;d<=31;d++){
    const key="2026-12-"+d;
    const p=pickDailyPrompts(dailyPool(key),key);
    assert.equal(new Set(p.map(q=>q.id)).size,7);
    assert.equal(new Set(p.map(q=>q.category)).size,6);
    assert.ok(p.some(q=>q.answers.length>=20));
  }
});
