import assert from 'node:assert/strict';
import {test} from 'node:test';
import {DT,levels,solids,player,ray,targetHit,mouseLook,attach,release,step,R,H} from './physics.mjs';
const idle={x:0,z:0,yaw:0};
const ticks=(state,n,world,controls=idle)=>{for(let i=0;i<n;i++)step(state,controls,world);};
const floor={lo:[-30,-3,-35],hi:[30,0,30]};
test('每張地圖的出生點及檢查點有支撐',()=>{
 for(const level of levels)for(const spawn of level.spawns){
  const s=player(spawn);ticks(s,120,solids(level));
  assert.equal(s.ground,true,level.name+' '+spawn.join());
  assert.ok(Math.abs(s.p[1]-spawn[1])<.03);
 }
});
test('可做兩段跳，第三段跳不會重設垂直速度',()=>{
 const s=player([0,0,0]);ticks(s,24,[floor]);
 step(s,{...idle,jump:true},[floor]);assert.ok(s.v[1]>8);
 ticks(s,12,[floor]);step(s,{...idle,jump:true},[floor]);assert.ok(s.v[1]>7.8);
 ticks(s,12,[floor]);const earlier=s.v[1];step(s,{...idle,jump:true},[floor]);assert.ok(s.v[1]<earlier);
});
test('射線回傳最前方的表面與正確法線',()=>{
 const near={lo:[-1,0,-4.025],hi:[1,3,-4]},far={lo:[-3,0,-11],hi:[3,4,-10]};
 assert.deepEqual(ray([0,1.49,0],[0,0,-1],[far,near]),{p:[0,1.49,-4],n:[0,0,1],d:4});
 assert.equal(ray([0,1.49,0],[0,0,-1],[near],2),null);
 assert.deepEqual(ray([0,3,2],[0,-1,0],[floor]).n,[0,1,0]);
});
test('射線勾爪牽引、消耗能量、保留軌跡及解除慣性',()=>{
 const s=player([0,0,0]),wall={lo:[-4,0,-17],hi:[4,4,-16.9]};
 const world=[floor,wall],hit=ray([0,1.49,0],[0,0,-1],world);
 assert.equal(attach(s,hit),true);assert.equal(s.energy,85);assert.equal(s.p[2],0);
 ticks(s,30,world,{...idle,x:1});assert.ok(s.p[2]<-2);assert.ok(s.p[0]>.1);
 const velocity=[...s.v];release(s);assert.deepEqual(s.v,velocity);assert.ok(s.retract);
 ticks(s,25,world);assert.equal(s.retract,null);
});
test('高速牽引及高速移動均不穿過 2.5 公分薄牆',()=>{
 const wall={lo:[-6,0,-5.025],hi:[6,4,-5]},world=[floor,wall];
 const s=player([0,0,0]);s.v[2]=-120;
 ticks(s,70,world,{...idle,z:1,run:true});assert.ok(s.p[2]>=wall.hi[2]+R-1e-7);
 const g=player([0,0,0]);attach(g,ray([0,1.49,0],[0,0,-1],world));
 for(let i=0;i<180;i++){step(g,idle,world);assert.ok(g.p[2]>=wall.hi[2]+R-1e-8);}
});
test('滑鏟可穿越低頂，並在下方維持低姿勢',()=>{
 const s=player([0,0,2]),roof={lo:[-2,1.12,-3],hi:[2,1.62,-1]};
 const world=[floor,roof];ticks(s,20,world,{...idle,z:1,run:true});
 step(s,{...idle,z:1,run:true,slide:true},world);assert.ok(s.slide>0);
 let below=false;for(let i=0;i<90;i++){step(s,{...idle,z:1,run:true},world);if(s.p[2]<-1-R&&s.p[2]>-3+R){below=true;assert.ok(s.p[1]+s.height<=roof.lo[1]);}}
 assert.equal(below,true);assert.ok(s.p[2]<-3);
});
test('可從牽引接跳躍登上高平台，碰撞保持在表面外',()=>{
 const base={lo:[-12,-4,-5],hi:[12,0,12]},platform={lo:[-5,-4,-23],hi:[5,3,-11]};
 const w=[base,platform],s=player([0,0,1]);
 const hit=ray([0,1.49,1],[0,.117,-Math.sqrt(1-.117**2)],w);
 assert.ok(hit);attach(s,hit);
 for(let i=0;i<48&&s.p[2]>-9.8;i++)step(s,idle,w);
 release(s);step(s,{...idle,jump:true,z:1},w);
 ticks(s,28,w,{...idle,z:1,run:true});step(s,{...idle,jump:true,z:1},w);
 ticks(s,100,w,{...idle,z:1,run:true});
 assert.ok(s.p[2]<-12);assert.ok(s.p[1]>=3 || s.p[2]<-23);
});

test('攻擊只命中牆前最近的巡檢機',()=>{
 const near={center:[0,1.5,-5],radius:.6},far={center:[0,1.5,-9],radius:.6};
 const wall={lo:[-2,0,-7.1],hi:[2,3,-7]};
 assert.equal(targetHit([0,1.5,0],[0,0,-1],[wall],[far,near],64),near);
 assert.equal(targetHit([0,1.5,0],[0,0,-1],[wall],[far],64),null);
 assert.equal(targetHit([0,1.5,0],[0,0,-1],[],[far,near],64),near);
});
test('開放貨場可沿左右側地面從出生點繞到撤離點',()=>{
 const level=levels[0],world=solids(level);
 for(const lane of [-31,31]){
  const s=player(level.spawns[0]);ticks(s,30,world);
  ticks(s,410,world,{...idle,x:Math.sign(lane),run:true});
  assert.ok(Math.abs(s.p[0])>=30);assert.equal(s.ground,true);
  ticks(s,700,world,{...idle,z:1,run:true});
  assert.ok(s.p[2]<-60);assert.equal(s.ground,true);
 }
});

test('滑鼠視角忽略非有限及異常位移並限制仰俯角',()=>{
 assert.deepEqual(mouseLook(.2,.3,2000,-8,1),[.2,.3]);
 assert.deepEqual(mouseLook(.2,.3,8,NaN,1),[.2,.3]);
 assert.equal(mouseLook(0,1,0,-400,2)[1],1.48);
 assert.ok(mouseLook(0,0,10,0,1)[0]<0);
});

test('貼住牆緣時沿牆上升再進台，不穿過台面',()=>{
 const wall={lo:[-2,-1,-6],hi:[2,1.92,-3]},w=[floor,wall],s=player([0,0,.6]);
 const input={...idle,z:1,run:true};
 ticks(s,27,w,input);
 step(s,{...input,jump:true},w);
 let latched=false;
 for(let i=0;i<122;i++){
  step(s,input,w);
  latched||=!!s.mantle;
  if(s.p[2]+R>wall.lo[2]&&s.p[2]-R<wall.hi[2])assert.ok(s.p[1]>=wall.hi[1]-1e-7);
  if(latched&&!s.mantle)break;
 }
 assert.equal(latched,true);
 assert.ok(s.p[1]>=wall.hi[1]);
 assert.ok(s.p[2]<wall.hi[2]-R);
});
test('有低頂阻擋時拒絕攀爬，仍卡在牆面外',()=>{
 const wall={lo:[-2,-1,-6],hi:[2,1.92,-3]},roof={lo:[-2,3.4,-6.2],hi:[2,3.6,-2.5]};
 const w=[floor,wall,roof],s=player([0,0,.6]),input={...idle,z:1,run:true};
 ticks(s,27,w,input);
 step(s,{...input,jump:true},w);
 for(let i=0;i<128;i++){
  step(s,input,w);
  assert.equal(s.mantle,null);
  assert.ok(s.p[2]>=wall.hi[2]+R-1e-7);
 }
});
test('掃掠碰撞取最近面，反轉障礙物順序仍穩定',()=>{
 const near={lo:[-4,0,-4.001],hi:[4,3,-4]},far={lo:[-4,0,-4.02],hi:[4,3,-4.019]};
 for(const obstacles of [[near,far],[far,near]]){
  const s=player([0,0,-3.45]);s.v[2]=-300;
  step(s,idle,[floor,...obstacles]);
  assert.ok(Math.abs(s.p[2]-(-4+R))<1e-6);
 }
});

test('廢棄鑄造廠可由正門穿過主廠房往後出口',()=>{
 const l=levels[0],w=solids(l),s=player(l.spawns[0]);
 ticks(s,560,w,{...idle,z:1,run:true});
 assert.ok(s.p[2]<-44);
 assert.ok(Math.abs(s.p[1])<.04);
 assert.equal(s.ground,true);
});
