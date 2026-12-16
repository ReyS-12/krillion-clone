import {findAnswer, TIERS, pickRandomPrompts} from "./core.js";
import {PARTY_POOL} from "./content.js";

export function passTime(deadline,now){return Math.max(deadline,now+8000)}
export function mountParty({sound,escapeHtml}){
  const $=id=>document.getElementById(id);
  let crew,turn,deck,question,used,deadline,timer,live=false;
  function size(n){
    $("pickSize").innerHTML=[2,3,4,5,6].map(i=>`<button type="button" data-n="${i}" aria-pressed="${i===n}">${i===2?"1v1":i}</button>`).join("");
    while($("names").children.length>n)$("names").lastChild.remove();
    while($("names").children.length<n){
      const field=document.createElement("input");
      field.placeholder="Diver "+($("names").children.length+1);
      field.setAttribute("aria-label",field.placeholder);
      field.maxLength=14;
      $("names").append(field);
    }
  }
  size(2);
  $("pickSize").onclick=e=>{if(e.target.dataset.n)size(Number(e.target.dataset.n))};
  function close(){
    clearInterval(timer);live=false;
    $("match").hidden=true;$("lobby").hidden=false;
  }
  function next(){
    do{turn=(turn+1)%crew.length}while(!crew[turn].life);
  }
  function draw(){
    $("crew").innerHTML=crew.map((p,i)=>`<div class="${turn===i?"holding":""}">${escapeHtml(p.name)}<br><span>${"♥".repeat(p.life)||"OUT"}</span> · ${p.score}</div>`).join("");
    $("holder").textContent=crew[turn].name+"’s turn";
    $("used").textContent=used.size?"Taken · "+[...used].reverse().join(", "):"No repeats · The fuse is hidden";
    $("guess").value="";
    if(live)$("guess").focus({preventScroll:true});
  }
  function pop(){
    if(!live)return;
    clearInterval(timer);live=false;sound.timeout();
    const p=crew[turn];p.life--;
    $("alert").textContent="Pop! "+p.name+(p.life?" lost a heart.":" is out.");
    $("pass").hidden=true;$("deal").hidden=false;
    next();draw();
    const win=crew.filter(p=>p.life).length===1;
    $("holder").textContent=win?crew[turn].name+" wins!":"Next up · "+crew[turn].name;
    $("deal").textContent=win?"REMATCH":"NEXT ROUND";
    $("deal").onclick=win?start:deal;
    $("deal").focus({preventScroll:true});
  }
  function deal(){
    if(!deck.length)deck=pickRandomPrompts(PARTY_POOL,PARTY_POOL.length);
    question=deck.pop();used=new Set();live=true;
    $("pass").hidden=false;$("deal").hidden=true;
    $("alert").textContent="";$("task").textContent=question.prompt;
    deadline=Date.now()+10000+Math.random()*20000;
    timer=setInterval(()=>{if(Date.now()>=deadline)pop()},100);
    draw();
  }
  function start(){
    crew=[...$("names").children].map(i=>({name:i.value.trim()||i.placeholder,life:3,score:0}));
    turn=0;deck=[];$("lobby").hidden=true;$("match").hidden=false;deal();
  }
  $("pass").onsubmit=e=>{
    e.preventDefault();
    if(!live)return;
    if(Date.now()>=deadline)return pop();
    const a=findAnswer(question,$("guess").value)?.answer;
    if(!a||used.has(a.name)){
      $("alert").textContent=a?"Already taken. Try again!":"Try another answer!";
      sound.reject();$("guess").select();return;
    }
    const p=crew[turn],tier=TIERS[a.tier];
    used.add(a.name);
    p.score+=tier.points;
    const extra=p.score%200<tier.points && p.life<4;
    if(extra)p.life++;
    $("alert").textContent=a.name+" · "+tier.label+" +"+tier.points+(extra?" · +1 ♥":"");
    sound.accept(tier.points);
    next();
    if(used.size===question.answers.length){
      clearInterval(timer);deal();$("alert").textContent="All answers found! Fresh puffer.";return;
    }
    deadline=passTime(deadline,Date.now());draw();
  };
  $("beginMatch").onclick=start;
  $("leaveMatch").onclick=close;
  return close;
}
