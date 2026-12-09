import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {setTimeout as wait} from 'node:timers/promises';
import {multiplayer} from './multiplayer.mjs';

test('合作清怪和 1v1／2v2／3v3 房間',async t=>{
 const server=http.createServer(multiplayer());
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>new Promise(resolve=>server.close(resolve)));
 const base='http://127.0.0.1:'+server.address().port+'/api/rooms/';
 const call=async (action,payload)=>{
  const response=await fetch(base+action,{method:'POST',body:JSON.stringify(payload)});
  return {status:response.status,...await response.json()};
 };
 const make=mode=>call('create',{mode,name:'房主'});
 const join=(p,n)=>call('join',{code:p.room.code,name:'玩家 '+n});
 const action=(a,p,body={})=>call(a,{id:p.id,token:p.token,code:p.room.code,...body});
 const shoot=async (p,dir,at)=>{
  let result;
  for(let k=0;k<3;k++){
   if(k)await wait(115);
   result=await action('move',p,{p:at,seq:0,shots:[dir],yaw:0});
  }
  return result;
 };
 const hunt=await make('hunt'), hunter=await join(hunt,2);
 assert.equal((await action('start',hunter)).status,403);
 const running=await action('start',hunt);
 assert.equal(running.room.enemies.length,6);
 assert.equal((await join(hunt,3)).status,409);
 const hpos=running.room.players[0].p, first=running.room.enemies[0].p;
 const direction=first.map((x,i)=>x-hpos[i]+(i===1?-.54:0));
 const norm=Math.hypot(...direction);
 assert.equal((await shoot(hunt,direction.map(v=>v/norm),hpos)).room.score[0],1);
 assert.equal((await action('state',hunter)).room.enemies[0].hp,0);
 const duel=await make('1v1');
 assert.equal((await action('start',duel)).status,409);
 const rival=await join(duel,2),started=await action('start',duel);
 let p=started.room.players[0].p;
 for(let i=0;i<13;i++){
  p=[p[0],p[1],p[2]-1.5];
  assert.deepEqual((await action('move',duel,{p,seq:0,shots:[],yaw:0})).room.players[0].p,p);
 }
 await wait(1520);
 assert.deepEqual((await shoot(duel,[0,0,-1],p)).room.score,[1,0]);
 assert.equal((await action('state',rival)).room.players[1].seq,1);
 for(const [mode,count] of [['2v2',4],['3v3',6]]){
  const lobby=await make(mode);
  for(let i=1;i<count;i++)assert.equal((await join(lobby,i)).status,200);
  assert.equal((await join(lobby,count)).status,409);
  const {room}=await action('start',lobby);
  assert.equal(room.players.filter(p=>p.team===0).length,count/2);
  assert.equal(room.players.filter(p=>p.team===1).length,count/2);
 }
});
