import {collection} from "./collection.js";
import {PROMPT_BY_ID, dailyPool, pagesPool} from "./content.js";
import {TIERS, pickDailyPrompts, totalScore} from "./core.js";

const marks = {
 legs:"M6 13V5q0-2 2-2h8q2 0 2 2v8M9 6v4m3-4v4m3-4v4M5 13h14v3H5zM7 16l-1 5m11-5 1 5",
 shell:"M9 20 3 12C0 6 8 3 12 3s12 3 9 9l-6 8ZM12 4v15M6 6l5 13m7-13-5 13M3 10l6 8m12-8-6 8",
 plumage:"M3 19q6-4 7-11a5 5 0 0 1 10 1l3 2-4 1q-3 10-16 7ZM15 11q-5 7-10 7M16 7h.5M10 19l-2 3m6-4v3",
 helmet:"M3 14a9 9 0 1 1 18 0v2H3zM2 16h20v3H2zM9 11 8 4h8l-1 7M6 10l1 3m11-3-1 3",
 winds:"M9 18V6l11-3v13M9 10l11-3M9 18a3.5 2.6 0 1 1-7 0 3.5 2.6 0 1 1 7 0m11-2a3.5 2.6 0 1 1-7 0 3.5 2.6 0 1 1 7 0",
 ball:"M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 7l5 4-2 5H9l-2-5ZM12 7V3M7 11l-5-1m15 1 5-1M9 16l-3 4m9-4 3 4",
 globe:"M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M5 6q7 4 14 0M5 18q7-4 14 0M12 2q-10 10 0 20 10-10 0-20Z",
 tree:"M12 8C2 1-1 16 8 21q2 1 4 0 2 1 4 0C25 16 22 1 12 8Zm0 0L9 2m3 5q0-6 7-5-2 5-7 5Z",
 kn:"M3 4q5-1 9 2 4-3 9-2v15q-5-1-9 2-4-3-9-2ZM12 6v15M6 9l3 1m-3 3 3 1m6-4 3-1m-3 5 3-1",
 boats:"M3 15h18l-3 5H6ZM12 15V2L3 12h9m3-7 6 7h-6Z",
 movies:"M3 9h18v12H3ZM3 9l-1-4 18-3 1 4ZM7 4l3 3m3-4 3 3m-6 6 5 3-5 3Z",
 general:"M9 3h6m-5 0v6l-7 10q-1 2 2 2h14q3 0 2-2L14 9V3M7 14h10"
};
const aliases={geography:"globe",sports:"ball",music:"winds",lexicon:"kn","ends-a":"globe"};
export function icon(q){
 const k=q.id.replace("tide-","");
 const key=aliases[k]|| (Object.hasOwn(marks,k)?k:aliases[q.category]||q.category);
 return '<span class="stamp '+key+'"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+(marks[key]||marks.general)+'"/></svg></span>';
}
export function setFor(key,draft){
 if(draft?.key===key){
   const saved=draft.order?.map(id=>PROMPT_BY_ID.get(id));
   if(saved?.length===7 && saved.every(Boolean) && new Set(saved).size===7)return saved;
   if(!draft.order)return pickDailyPrompts(pagesPool(key),key);
 }
 if(key==="2026-12-16")return collection.slice(0,7);
 const set=pickDailyPrompts(dailyPool(key),key);
 if(key==="2026-12-17")return [...collection.slice(7),...pickDailyPrompts(dailyPool(key).filter(q=>!collection.includes(q)),key).slice(0,4)];
 return set;
}
export function saveCard(data,label,rank){
 const canvas=document.createElement("canvas");
 canvas.width=1080;canvas.height=1350;
 const c=canvas.getContext("2d");
 const ink="#112f45",sea="#156961";
 function write(value,x,y,size,font,color=ink,max=906){
   c.fillStyle=color;c.font=font.replace("@",size+"px");c.fillText(value,x,y,max);
 }
 const serif="bold @ Georgia,serif",sans="600 @ Arial,sans-serif";
 c.fillStyle="#f9f6ec";c.fillRect(0,0,1080,1350);
 write("Krillion",80,128,76,serif);
 write(label,83,200,28,sans,sea);
 write(data.score+" pts",75,370,144,serif);
 write(rank,82,443,40,sans,sea);
 const hero=new Image();
 hero.onload=()=>{
   c.drawImage(hero,0,480,1080,420);
   const colors={one:"#945512",deep:"#6e427e",rare:"#285994",school:"#196a5e",plankton:"#4f6171",clever:"#a45946"};
   const rows=["plankton","school","rare","deep","one"];
   if(data.results.some(r=>r.tier==="clever"))rows.splice(1,0,"clever");
   rows.forEach((k,i)=>{
     const y=946+i*57;
     write(TIERS[k].label,84,y,30,sans,colors[k]);
     write("× "+data.results.filter(r=>r.tier===k).length,880,y,30,sans);
   });
   const a=document.createElement("a");a.href=canvas.toDataURL();a.download="Krillion-"+(data.key||data.mode)+".png";
   document.body.append(a);a.click();a.remove();
 };
 hero.src=document.querySelector(".horizon").dataset.src||"/horizon.svg";
}
