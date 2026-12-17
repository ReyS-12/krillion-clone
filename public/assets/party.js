import {findAnswer, TIERS, pickRandomPrompts} from "./core.js";
import {PARTY_POOL} from "./content.js";

export function passTime(deadline,now){return Math.max(deadline,now+8000)}
export function nextPlayer(crew,turn){
  for(let step=1;step<=crew.length;step++){
    const i=(turn+step)%crew.length;
    if(crew[i].life>0)return i;
  }
  return -1;
}
export function mountParty({sound,escapeHtml}){
  const $=id=>document.getElementById(id);
  let crew=[],turn=0,deck=[],question=null,used=new Set(),deadline=0,timer=0,live=false;
  const match=$("match"), lobby=$("lobby"), alertEl=$("alert"), passEl=$("pass");
  const guessEl=$("guess"), dealEl=$("deal"), holderEl=$("holder"), taskEl=$("task");
  const crewEl=$("crew"), usedEl=$("used"), sizeNote=$("sizeNote"), namesEl=$("names"), pickSize=$("pickSize");

  function setAlert(msg,tone=""){
    alertEl.textContent=msg||"";
    alertEl.className="feedback"+(tone?" "+tone:"");
    alertEl.classList.toggle("has-text",!!msg);
  }
  function setMatchState(state){
    match.classList.toggle("is-live",state==="live");
    match.classList.toggle("is-winner",state==="winner");
    match.classList.toggle("is-between",state==="between");
  }
  function setLive(on){
    live=!!on;
    guessEl.disabled=!live;
    const submit=passEl.querySelector('button[type="submit"]');
    if(submit)submit.disabled=!live;
    passEl.classList.toggle("is-disabled",!live);
  }
  function clearTimer(){ if(timer){clearInterval(timer);timer=0;} }

  function size(n){
    if(sizeNote){sizeNote.textContent=n===2?"2 players · 1v1 on one device":n+" players · one device";sizeNote.classList.remove("is-error");}
    pickSize.innerHTML=[2,3,4,5,6].map(i=>`<button type="button" data-n="${i}" aria-pressed="${i===n}" aria-label="${i} players">${i===2?"1v1":i}</button>`).join("");
    while(namesEl.children.length>n)namesEl.lastChild.remove();
    while(namesEl.children.length<n){
      const field=document.createElement("input");
      field.placeholder="Diver "+(namesEl.children.length+1);
      field.setAttribute("aria-label",field.placeholder);
      field.maxLength=14;
      field.autocomplete="off";
      field.spellcheck=false;
      namesEl.append(field);
    }
  }
  size(2);
  pickSize.onclick=e=>{
    const btn=e.target.closest("[data-n]");
    if(btn)size(Number(btn.dataset.n));
  };

  function close(){
    clearTimer();setLive(false);
    deck=[];question=null;used=new Set();crew=[];turn=0;deadline=0;
    dealEl.onclick=null;
    dealEl.textContent="NEXT ROUND";
    passEl.hidden=false;
    passEl.classList.remove("is-disabled");
    dealEl.hidden=false;
    guessEl.value="";
    guessEl.disabled=false;
    const submit=passEl.querySelector('button[type="submit"]'); if(submit) submit.disabled=false;
    setAlert("");
    holderEl.textContent="";
    taskEl.textContent="";
    crewEl.innerHTML="";
    usedEl.textContent="";
    match.hidden=true;lobby.hidden=false;
    match.classList.remove("is-finished");
    setMatchState("");
    if(sizeNote)sizeNote.classList.remove("is-error");
  }

  function next(){
    turn=nextPlayer(crew,turn);
  }

  function draw(){
    const maxScore = Math.max(100, ...crew.map(p=>p.score||0));
    crewEl.innerHTML=crew.map((p,i)=>{
      const out=p.life<=0;
      const current=turn===i && !out;
      const holding=current && live;
      const hearts=p.life>0?"♥".repeat(p.life):"OUT";
      const pct = Math.max(6, Math.round(((p.score||0)/maxScore)*100));
      return `<div class="party-player mp-bar-player${current?" is-current":""}${holding?" holding":""}${out?" is-out":""}" aria-current="${current?"true":"false"}" style="--pct:${pct}%">
        <div class="party-player-top">
          <span class="party-player-name mp-bar-name">${escapeHtml(p.name)}</span>
          <span class="mp-bar-score">${p.score} pts</span>
        </div>
        <div class="mp-bar-track"><span class="mp-bar-fill"></span></div>
        <div class="party-player-meta">
          <span class="party-player-hearts" aria-label="${p.life} heart${p.life===1?"":"s"} left">${hearts}</span>
          ${holding?'<span class="party-player-turn">YOUR TURN</span>':""}
        </div>
      </div>`;
    }).join("");
    const current=crew[turn];
    holderEl.textContent=current ? current.name+"’s turn" : "";
    usedEl.textContent=used.size?"Taken · "+[...used].reverse().join(", "):"No repeats · The fuse is hidden";
    guessEl.value="";
    if(live)guessEl.focus({preventScroll:true});
  }

  function showWinner(winner){
    clearTimer();setLive(false);
    setMatchState("winner");
    match.classList.add("is-finished");
    passEl.hidden=true;
    dealEl.hidden=false;
    dealEl.textContent="REMATCH";
    dealEl.onclick=start;
    holderEl.textContent=winner?winner.name+" wins!":"Game over";
    taskEl.textContent=winner?winner.name+" is the last diver floating.":"No divers left.";
    usedEl.textContent=used.size?"Taken · "+[...used].reverse().join(", "):"";
    dealEl.focus({preventScroll:true});
  }

  function pop(){
    if(!live)return;
    clearTimer();setLive(false);
    sound.timeout();
    const p=crew[turn];
    if(!p)return;
    p.life--;
    setAlert("Pop! "+p.name+(p.life?" lost a heart.":" is out."),"is-bad is-pop");
    passEl.hidden=true;dealEl.hidden=false;
    setMatchState("between");
    next();
    draw();
    const alive=crew.filter(pl=>pl.life>0);
    if(alive.length<=1){
      const winner=alive[0]||null;
      if(winner){
        const wi=crew.indexOf(winner);
        if(wi>=0) turn=wi;
      }
      draw();
      showWinner(winner);
      return;
    }
    holderEl.textContent="Next up · "+crew[turn].name;
    dealEl.textContent="NEXT ROUND";
    dealEl.onclick=deal;
    dealEl.focus({preventScroll:true});
  }

  function deal(){
    clearTimer();
    if(!deck.length)deck=pickRandomPrompts(PARTY_POOL.filter(p=>p!==question),PARTY_POOL.length);
    if(!deck.length){
      setAlert("No questions available.","is-bad");
      setLive(false);
      passEl.hidden=true;dealEl.hidden=false;
      dealEl.textContent="BACK TO LOBBY";
      dealEl.onclick=close;
      setMatchState("between");
      return;
    }
    question=deck.pop();used=new Set();
    setLive(true);
    setMatchState("live");
    passEl.hidden=false;dealEl.hidden=true;
    dealEl.onclick=null;
    setAlert("");
    taskEl.textContent=question.prompt;
    deadline=Date.now()+10000+Math.random()*20000;
    timer=setInterval(()=>{if(live && Date.now()>=deadline)pop()},100);
    draw();
  }

  function start(){
    clearTimer();
    const names=[...namesEl.children].map(i=>{
      const value=i.value.trim();
      return {name:value||i.placeholder, life:3, score:0};
    });
    const seen=new Map();
    let dupIndex=-1;
    for(let i=0;i<names.length;i++){
      const key=names[i].name.toLowerCase();
      if(seen.has(key)){dupIndex=i;break;}
      seen.set(key,i);
    }
    if(dupIndex!==-1){
      if(sizeNote){sizeNote.textContent="Use a different name for each player.";sizeNote.classList.add("is-error");}
      const dupField=namesEl.children[dupIndex];
      if(dupField){dupField.focus({preventScroll:true}); if(dupField.select) dupField.select();}
      return;
    }
    if(sizeNote)sizeNote.classList.remove("is-error");
    crew=names;
    turn=0;deck=[];question=null;used=new Set();deadline=0;
    match.classList.remove("is-finished");
    setAlert("");
    lobby.hidden=true;match.hidden=false;
    setMatchState("live");
    deal();
  }

  passEl.onsubmit=e=>{
    e.preventDefault();
    if(!live)return;
    if(Date.now()>=deadline)return pop();
    const raw=guessEl.value;
    if(!raw.trim()){ setAlert("Type an answer first.","is-bad"); guessEl.focus({preventScroll:true}); return; }
    const a=findAnswer(question,raw)?.answer;
    if(!a||used.has(a.name)){
      setAlert(a?"Already taken. Try another.":"Not on the board. Try another.","is-bad");
      sound.reject();
      guessEl.select();
      return;
    }
    const p=crew[turn],tier=TIERS[a.tier];
    used.add(a.name);
    p.score+=tier.points;
    const extra=p.score%200<tier.points && p.life<4;
    if(extra)p.life++;
    setAlert(a.name+" · "+tier.label+" +"+tier.points+(extra?" · +1 ♥":""),"is-good");
    sound.accept(tier.points);
    next();
    if(used.size===question.answers.length){
      clearTimer();
      deal();
      setAlert("All answers found! Fresh puffer.","is-good");
      return;
    }
    deadline=passTime(deadline,Date.now());
    draw();
  };

  $("beginMatch").onclick=start;
  $("leaveMatch").onclick=close;
  return close;
}
