import {advance,capacity,makePlayer,newRoom,play,publicRoom} from '../public/assets/party-rules.js';

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ttl = 2 * 60 * 60 * 1000;
const maxBody = 1024;
const schema = 'CREATE TABLE IF NOT EXISTS rooms (code TEXT PRIMARY KEY, version INTEGER NOT NULL, state TEXT NOT NULL, expires INTEGER NOT NULL)';
const json = (body,status=200) => Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const fail = (message, status = 409) => { const error = new Error(message); error.status = status; return error; };
function packet(state, version, token) {
  return {room:publicRoom(state), version, seat:state.players.findIndex(p=>p.token===token)};
}
function checkedName(input, status = 400) {
  const name = String(input ?? '').trim().replace(/\s+/g,' ');
  if (!name || name.length > 20 || /[\u0000-\u001f\u007f]/.test(name)) throw fail('Choose a nickname of 1–20 characters.', status);
  return name;
}
function isJson(request) {
  const type = request.headers.get('content-type') || '';
  return /^application\/json(?:\s*;|$)/i.test(type.trim());
}
export default {
  async fetch(request, env) {
    const {pathname,origin} = new URL(request.url);
    if (!pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    if (request.method !== 'POST' || request.headers.get('origin') !== origin || !isJson(request)) return json({error:'Unsupported request.'},403);
    if (!env.ROOMS) return json({error:'Online rooms are unavailable. Same-device play is ready.'},503);
    try {
      const raw = await request.text();
      if (new TextEncoder().encode(raw).length > maxBody) return json({error:'Request too large.'},413);
      let input;
      try { input = JSON.parse(raw); } catch { return json({error:'Invalid request.'},400); }
      if (!input || typeof input !== 'object' || Array.isArray(input)) return json({error:'Invalid request.'},400);
      const token = typeof input.token === 'string' ? input.token : '';
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token)) return json({error:'Invalid seat.'},400);
      const db = env.ROOMS;
      const now = Date.now();
      await db.exec(schema);
      if (pathname === '/api/create') {
        const mode = input.mode === 'dive' ? 'dive' : 'puffer';
        const state = newRoom(makePlayer(checkedName(input.name, 400),token), mode);
        await db.prepare('DELETE FROM rooms WHERE expires < ?').bind(now).run();
        for(let attempt=0;attempt<5;attempt++){
          const bytes=crypto.getRandomValues(new Uint8Array(6));
          const code=Array.from(bytes,n=>alphabet[n%alphabet.length]).join('');
          const r=await db.prepare('INSERT OR IGNORE INTO rooms VALUES (?,0,?,?)').bind(code,JSON.stringify(state),now+ttl).run();
          if(r.meta?.changes) return json({code,...packet(state,0,token)});
        }
        return json({error:'Please try creating the room again.'},409);
      }
      const match = pathname.match(/^\/api\/([A-Z2-9]{6})\/(join|view|start|answer|next|leave)$/);
      if (!match) return json({error:'Unknown room address.'},404);
      const [,code,action] = match;
      for(let attempt=0;attempt<5;attempt++){
        const row=await db.prepare('SELECT version,state FROM rooms WHERE code=? AND expires>?').bind(code,now).first();
        if(!row) return json({error:'Room expired or code not found.'},404);
        let state;
        try { state=JSON.parse(row.state); } catch { state=null; }
        if(!state || !Array.isArray(state.players)) return json({error:'Room expired or code not found.'},404);
        const seat=state.players.findIndex(p=>p.token===token);
        if(seat<0 && action!=='join') return json({error:'Join the room first.'},403);
        let changed=advance(state,now);
        let error='';
        let status=409;
        let removed=false;
        try {
          if(action==='join' && seat<0){
            if((state.phase!=='lobby' && state.phase!=='finished') || state.players.length>=capacity) throw fail('The room is full or already playing.',409);
            const name=checkedName(input.name,400);
            if(state.players.some(p=>p.name.toLowerCase()===name.toLowerCase())) throw fail('That nickname is taken.',409);
            state.players.push(makePlayer(name,token));
            changed=true;
          } else if(action==='start'||action==='answer'||action==='next'){
            const versionMismatch = input.version !== row.version;
            if (action==='answer' && state.mode==='dive' && state.phase==='playing' && versionMismatch && !changed) {
              // Allow concurrent dive answers: another player's answer may have bumped version.
              // play() will validate this player hasn't answered yet and round is still active.
            } else if(changed||versionMismatch) {
              throw fail(action==='start'?'The room changed. Check the latest state and try starting again.': action==='next' ? 'The round changed. Refresh and try again.' : (state.mode==='dive' ? 'The room changed. Refresh and try again.' : 'The turn changed. Check the current player.'),409);
            }
            play(state,action,token,typeof input.answer==='string'?input.answer.slice(0,80):'',now);
            changed=true;
          } else if(action==='leave'){
            if(state.phase==='playing' || state.phase==='round') throw fail('The match is still running. Finish it or exit this screen first.',409);
            state.players.splice(seat,1);
            changed=true;
            removed=true;
          }
        } catch(e){
          error=e?.message||'Action failed.';
          status=Number.isInteger(e?.status)?e.status:409;
        }
        if(removed && state.players.length===0){
          const gone=await db.prepare('DELETE FROM rooms WHERE code=? AND version=?').bind(code,row.version).run();
          if(!gone.meta?.changes)continue;
          return json({left:true,code});
        }
        let version=row.version;
        if(changed){
          const updated=await db.prepare('UPDATE rooms SET version=version+1,state=?,expires=? WHERE code=? AND version=?').bind(JSON.stringify(state),now+ttl,code,row.version).run();
          if(!updated.meta?.changes)continue;
          version=row.version+1;
        }
        if(error){
          if(seat<0) return json({error},status);
          return json({error,...packet(state,version,token)},status);
        }
        if(removed) return json({left:true,code,version,...packet(state,version,token)});
        return json(packet(state,version,token));
      }
      return json({error:'Room is busy. Please retry.'},409);
    }catch(e){
      if(e?.message?.startsWith('Choose a nickname')) return json({error:e.message},400);
      return json({error:'Room connection failed. Try again.'},503);
    }
  }
};
