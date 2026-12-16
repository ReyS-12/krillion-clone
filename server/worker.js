import {advance,capacity,makePlayer,newRoom,play,publicRoom} from '../public/assets/party-rules.js';

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ttl = 2 * 60 * 60 * 1000;
const json = (body,status=200) => Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
function packet(state, version, token) {
  return {room:publicRoom(state), version, seat:state.players.findIndex(p=>p.token===token)};
}
function checkedName(input) {
  const name = String(input || '').trim();
  if (!name || name.length > 20 || /[\u0000-\u001f]/.test(name)) throw Error('Choose a nickname of 1–20 characters.');
  return name;
}
export default {
  async fetch(request, env) {
    const {pathname,origin} = new URL(request.url);
    if (!pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    if (request.method !== 'POST' || request.headers.get('Origin') !== origin || !request.headers.get('content-type')?.includes('application/json')) return json({error:'Unsupported request.'},403);
    if (!env.ROOMS) return json({error:'Online rooms are unavailable. Same-device play is ready.'},503);
    try {
      const raw = await request.text();
      if (raw.length > 1024) return json({error:'Request too large.'},413);
      const input = JSON.parse(raw);
      const token = String(input.token || '');
      if (!/^[a-f0-9-]{36}$/i.test(token)) return json({error:'Invalid seat.'},400);
      const db = env.ROOMS;
      const now = Date.now();
      if (pathname === '/api/create') {
        const state = newRoom(makePlayer(checkedName(input.name),token));
        await db.exec('CREATE TABLE IF NOT EXISTS rooms (code TEXT PRIMARY KEY, version INTEGER NOT NULL, state TEXT NOT NULL, expires INTEGER NOT NULL)');
        await db.prepare('DELETE FROM rooms WHERE expires < ?').bind(now).run();
        for(let attempt=0;attempt<3;attempt++){
          const bytes=crypto.getRandomValues(new Uint8Array(6));
          const code=Array.from(bytes,n=>alphabet[n%alphabet.length]).join('');
          const r=await db.prepare('INSERT OR IGNORE INTO rooms VALUES (?,0,?,?)').bind(code,JSON.stringify(state),now+ttl).run();
          if(r.meta.changes) return json({code,...packet(state,0,token)});
        }
        return json({error:'Please try creating the room again.'},409);
      }
      const match = pathname.match(/^\/api\/([A-Z2-9]{6})\/(join|view|start|answer)$/);
      if (!match) return json({error:'Unknown room address.'},404);
      const [,code,action] = match;
      for(let attempt=0;attempt<4;attempt++){
        const row=await db.prepare('SELECT version,state FROM rooms WHERE code=? AND expires>?').bind(code,now).first();
        if(!row) return json({error:'Room expired or code not found.'},404);
        const state=JSON.parse(row.state);
        const seat=state.players.findIndex(p=>p.token===token);
        if(seat<0 && action!=='join')return json({error:'Join the room first.'},403);
        let changed=advance(state,now);
        let error='';
        try {
          if(action==='join' && seat<0){
            if(state.phase!=='lobby'||state.players.length>=capacity) throw Error('The room is full or already playing.');
            const name=checkedName(input.name);
            if(state.players.some(p=>p.name.toLowerCase()===name.toLowerCase()))throw Error('That nickname is taken.');
            state.players.push(makePlayer(name,token)); changed=true;
          } else if(action==='start'||action==='answer'){
            if(changed||input.version!==row.version) throw Error('The turn changed. Check the current player.');
            play(state,action,token,String(input.answer||'').slice(0,80),now); changed=true;
          }
        } catch(e){error=e.message}
        if(changed){
          const updated=await db.prepare('UPDATE rooms SET version=version+1,state=?,expires=? WHERE code=? AND version=?').bind(JSON.stringify(state),now+ttl,code,row.version).run();
          if(!updated.meta.changes)continue;
        }
        const result=packet(state,row.version+Number(changed),token);
        if(error)return json(seat<0?{error}:{error,...result},409);
        return json(result);
      }
      return json({error:'Room is busy. Please retry.'},409);
    }catch(e){
      if(e.message?.startsWith('Choose a nickname'))return json({error:e.message},400);
      return json({error:'Room connection failed. Try again.'},503);
    }
  }
};
