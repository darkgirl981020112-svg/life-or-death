import { randomBytes } from 'node:crypto';
import { levels, solids, targetHit, ray, clamp } from './physics.mjs';

const modes={hunt:{players:2,seconds:480},'1v1':{players:2,seconds:180,target:7},'2v2':{players:4,seconds:240,target:12},'3v3':{players:6,seconds:300,target:18}};
const world=solids(levels[0]);
const nests=[[0,0,0],[-13,0,-18],[0,0,-38],[27,0,-40],[-7.55,3.06,-35],[17,5.2,-34]];
const spawn=(mode,team,slot)=>{
 const offset=(Math.floor(slot/2)-(modes[mode].players/2-1)/2)*2.2;
 return mode==='hunt'?[(slot-.5)*2,.01,11]:[offset,.01,team===0?12:-61];
};
const code=()=>randomBytes(4).toString('hex').slice(0,7).toUpperCase();
const secret=()=>randomBytes(24).toString('base64url');
const cleanName=name=>String(name??'').trim().slice(0,20)||'玩家';
const finiteVector=x=>Array.isArray(x)&&x.length===3&&x.every(Number.isFinite);
const json=(res,status,data)=>res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}).end(JSON.stringify(data));
const fail=(status,message)=>Object.assign(new Error(message),{status});

async function requestBody(req){
 let length=0;const parts=[];
 for await(const chunk of req){
  length+=chunk.length;
  if(length>8192)throw fail(413,'資料過大');
  parts.push(chunk);
 }
 try{return JSON.parse(Buffer.concat(parts).toString())??{};}catch{throw fail(400,'無法讀取房間資料');}
}

export function multiplayer(){
 const rooms=new Map();
 function addPlayer(room,name,now){
  const slot=Array.from({length:modes[room.mode].players},(_,i)=>i).find(i=>!room.players.some(p=>p.slot===i));
  if(slot===undefined)throw fail(409,'房間已滿');
  const id=randomBytes(6).toString('hex');
  const team=room.mode==='hunt'?0:slot%2;
  const p={id,token:secret(),name:cleanName(name),team,slot,last:now,p:spawn(room.mode,team,slot),yaw:team===1?Math.PI:0,hp:100,frags:0,seq:0,fireAt:0,protectedUntil:0,pAt:now};
  room.players.push(p);return p;
 }
 function defeated(room,p,killer,now){
  p.hp=100;p.seq++;p.p=spawn(room.mode,p.team,p.slot);p.pAt=now;p.protectedUntil=now+1700;
  if(killer){killer.frags++;room.score[killer.team]++;if(room.score[killer.team]>=modes[room.mode].target)end(room,killer.team===0?'藍隊獲勝':'橘隊獲勝');}
 }
 function end(room,result){room.phase='result';room.result=result;}
 function view(room,now){
  return {code:room.code,host:room.host,mode:room.mode,capacity:modes[room.mode].players,phase:room.phase,
   remaining:Math.max(0,Math.ceil((room.endAt-now)/1000)),score:room.score,result:room.result,
   players:room.players.map(({id,name,team,slot,p,yaw,hp,frags,seq})=>({id,name,team,slot,p,yaw,hp,frags,seq})),
   enemies:room.enemies?.map(({p,hp,yaw})=>({p,hp,yaw}))??[]};
 }
 function tick(room,now){
  room.players=room.players.filter(p=>now-p.last<(room.phase==='play'?25000:45000));
  if(room.players.length&&!room.players.some(p=>p.id===room.host))room.host=room.players[0].id;
  if(room.phase!=='play')return;
  if(room.players.length<2){end(room,'玩家已離線');return;}
  if(now>=room.endAt){
   if(room.mode==='hunt')end(room,'狩獵時間結束');
   else end(room,room.score[0]===room.score[1]?'平手':room.score[0]>room.score[1]?'藍隊獲勝':'橘隊獲勝');
   return;
  }
  const dt=clamp((now-room.ticked)/1000,0,.15);room.ticked=now;
  if(room.mode!=='hunt')return;
  for(const b of room.enemies){
   if(!b.hp)continue;
   const distance=p=>Math.hypot(p.p[0]-b.p[0],p.p[2]-b.p[2]);
   const near=room.players.filter(p=>Math.abs(p.p[1]-b.p[1])<1.15).sort((a,c)=>distance(a)-distance(c))[0];
   const chasing=near&&distance(near)<11&&distance({p:b.home})<6;
   b.phase+=dt;
   const goal=chasing?near.p:[b.home[0]+Math.sin(b.phase)*b.radius,b.home[1],b.home[2]+Math.cos(b.phase*.8)*b.radius];
   const dx=goal[0]-b.p[0],dz=goal[2]-b.p[2],dist=Math.hypot(dx,dz);
   if(dist>.03){
    b.yaw=Math.atan2(dx,dz);
    const f=Math.min(1,dt*2.75/dist),nx=b.p[0]+dx*f,nz=b.p[2]+dz*f;
    const safe=(x,z)=>!world.some(v=>v.hi[1]>b.p[1]+.12&&v.lo[1]<b.p[1]+1.38&&x+.4>v.lo[0]&&x-.4<v.hi[0]&&z+.4>v.lo[2]&&z-.4<v.hi[2]);
    if(safe(nx,b.p[2]))b.p[0]=nx;
    if(safe(b.p[0],nz))b.p[2]=nz;
   }
   if(near&&distance(near)<1.21&&now>=near.protectedUntil&&now>=b.attackAt){
    b.attackAt=now+1050;near.hp=Math.max(0,near.hp-26);
    if(!near.hp)defeated(room,near,null,now);
   }
  }
 }
 function action(room,player,a,body,now){
  if(a==='leave'){room.players=room.players.filter(p=>p!==player);return;}
  if(a==='start'){
   if(player.id!==room.host)throw fail(403,'只有房主可以開始');
   if(room.phase!=='lobby')throw fail(409,'比賽已經開始');
   if(room.players.length!==modes[room.mode].players)throw fail(409,'這個模式需要滿員');
   room.phase='play';room.endAt=now+modes[room.mode].seconds*1000;room.ticked=now;
   for(const p of room.players){p.protectedUntil=now+1450;p.pAt=now;}
   if(room.mode==='hunt')room.enemies=nests.map((home,i)=>({home,p:[...home],hp:100,radius:i===4?.8:i===5?2:2.25,phase:i*.7,attackAt:0,yaw:0}));
   return;
  }
  if(a==='state')return;
  if(room.phase!=='play')return;
  if(a==='reset'){defeated(room,player,null,now);return;}
  if(a!=='move')throw fail(404,'房間操作不存在');
  if(body.seq!==player.seq)return;
  if(finiteVector(body.p)){
   const next=body.p;
   const dt=clamp((now-player.pAt)/1000,.02,.75);
   const delta=next.map((v,i)=>v-player.p[i]),len=Math.hypot(...delta);
   const bodyRay=len>1e-4?ray([player.p[0],player.p[1]+.78,player.p[2]],delta.map(v=>v/len),world,len):null;
   if(Math.abs(next[0])<39&&next[1]>-14&&next[1]<24&&next[2]>-73&&next[2]<23&&len<=42*dt+1.55&&!bodyRay){player.p=next;player.pAt=now;}
  }
  if(Number.isFinite(body.yaw))player.yaw=body.yaw%(Math.PI*2);
  if(!Array.isArray(body.shots)||now<player.fireAt)return;
  const valid=body.shots.slice(0,2).filter(finiteVector);
  if(!valid.length)return;
  player.fireAt=now+95;
  const targets=room.mode==='hunt'?room.enemies.filter(e=>e.hp>0):room.players.filter(p=>p.team!==player.team&&now>=p.protectedUntil);
  for(const dir of valid){
   const len=Math.hypot(...dir);
   if(len<.98||len>1.02)continue;
   const target=targetHit([player.p[0],player.p[1]+1.49,player.p[2]],dir.map(x=>x/len),world,targets.filter(e=>e.hp>0).map(e=>({e,center:[e.p[0],e.p[1]+.95,e.p[2]],radius:.71})),66)?.e;
   if(!target)continue;
   target.hp=Math.max(0,target.hp-36);
   if(!target.hp){
    if(room.mode==='hunt'){
     player.frags++;room.score[0]++;
     if(room.score[0]===room.enemies.length)end(room,'合作狩獵成功');
    }else defeated(room,target,player,now);
   }
  }
 }
 return async function roomsApi(req,res){
  const url=new URL(req.url,'http://local');
  if(!url.pathname.startsWith('/api/rooms'))return false;
  try{
   if(req.method==='GET'&&url.pathname==='/api/rooms'){json(res,200,{modes});return true;}
   if(req.method!=='POST')throw fail(405,'請從遊戲大廳操作');
   const a=url.pathname.split('/')[3],body=await requestBody(req),now=Date.now();
   for(const [key,r] of rooms){tick(r,now);if(!r.players.length||now-r.touched>720000)rooms.delete(key);}
   if(a==='create'){
    if(!Object.hasOwn(modes,body.mode))throw fail(400,'無效的遊戲模式');
    if(rooms.size>=40)throw fail(503,'房間服務已滿');
    let key=code();while(rooms.has(key))key=code();
    const r={code:key,mode:body.mode,phase:'lobby',players:[],score:[0,0],endAt:0,touched:now};
    const p=addPlayer(r,body.name,now);r.host=p.id;rooms.set(key,r);
    json(res,200,{id:p.id,token:p.token,room:view(r,now)});return true;
   }
   const r=rooms.get(String(body.code??'').trim().toUpperCase());
   if(!r)throw fail(404,'找不到這個房間');
   if(a==='join'){
    if(r.phase!=='lobby')throw fail(409,'房間已開賽');
    const p=addPlayer(r,body.name,now);r.touched=now;
    json(res,200,{id:p.id,token:p.token,room:view(r,now)});return true;
   }
   const p=r.players.find(p=>p.token===body.token&&p.id===body.id);
   if(!p)throw fail(403,'房間連線已失效');
   p.last=now;r.touched=now;action(r,p,a,body,now);
   json(res,200,{room:view(r,now)});
  }catch(error){json(res,error.status??500,{error:error.status?error.message:'房間服務暫時無法回應'});}
  return true;
 };
}
