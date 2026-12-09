export const DT=1/120, R=.34, H=1.68;
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export const levels=[
 {name:'廢棄鑄造廠',sub:'穿過停擺的主廠房或繞行外圍，擊倒六名敵人並撤離',goal:[0,0,-62],times:[40,70,105],
 spawns:[[0,.02,11],[20,.02,-28]],zones:[-28],openYard:true,spans:[
 [0,-25,67,85,0],[-18,-7,13,16,3.4],[16,-8,13,17,3.9],
 [-17,-35,14,19,6.0],[17,-34,10,14,5.2],[5.8,-25,4.8,6,2.7],
 [-12,-53,12,11,4.8],[20,-49,11,13,2.6]]},
 {name:'冷卻塔天際線', sub:'穿越交錯塔樓，從高處找下一段落腳點',goal:[0,12,-116],times:[28,43,65],spawns:[[0,.02,5],[5,6,-44],[-6,9,-84]],zones:[-42,-82],spans:[
 [0,-2,22,17,0],[-9,-20,9,15,3],[9,-19,9,14,2],[0,-32,7,8,4.5],[5,-46,19,15,6],[-12,-45,8,25,7.2],[13,-63,9,14,8],[-11,-65,9,14,9],[-6,-85,20,14,9],[10,-91,9,18,10.2],[0,-103,8,8,11],[0,-118,22,13,12]]},
 {name:'自由訓練場',sub:'練習二段跳、滑鏟與瞄準表面勾取',goal:[0,3,-49],times:[16,23,35],spawns:[[0,.02,5]],zones:[],spans:[[0,-4,28,24,0],[0,-28,13,15,1.5],[-11,-25,8,14,4],[11,-32,8,17,5],[0,-49,23,13,3]]},
 {name:'維修禁區',sub:'低天花板、側向捷徑與移動巡檢機',goal:[0,8,-107],times:[27,39,57],spawns:[[0,.02,5],[0,4,-50],[0,6,-82]],zones:[-48,-80],spans:[
 [0,-3,22,18,0],[-9,-22,9,14,2],[9,-22,9,14,4],[0,-33,8,10,3],[0,-52,25,14,4],[-10,-66,8,16,6],[10,-67,9,15,7],[0,-84,21,15,6],[0,-105,23,17,8]]}
];
export function solids(level){
 const result=[];
 const add=(x,y,z,w,h,d,kind)=>result.push({lo:[x-w/2,y-h/2,z-d/2],hi:[x+w/2,y+h/2,z+d/2],kind});
 level.spans.forEach(([x,z,w,d,top],i)=>{
   add(x,top-4,z,w,8,d,'concrete');
   if(level.openYard&&i===0)return;
   add(x-w/2+.24,top+1.3,z-.8,.48,2.6,d*.64,'brick');
   add(x+w/2-.24,top+2.1,z-d*.21,.48,4.2,d*.34,'metal');
   if(i%3===1) add(x+w*.31,top+1.05,z+d*.05,2.12,2.1,5.1,'cargo');
 });
 if(level.openYard){
  for(const [x,z,rotation] of [[-8,-15,0],[22,-20,1],[-24,-20,1],[8,-45,0],[-24,-50,0],[12,-54,1],[25,1,0],[-12,-56,1]]){
   add(x,1.23,z,rotation?2.52:6.1,2.46,rotation?6.1:2.52,'cargo');
  }
  add(-14,1.23,-24,6.1,2.46,2.52,'cargo');
  add(-14,3.69,-24,6.1,2.46,2.52,'cargo');
  add(8,1.23,-3,2.52,2.46,6.1,'cargo');
  for(const front of [-16,-44]){
   for(const side of [-1,1])add(side*7.15,3.7,front,7.1,7.4,.45,'factoryBrick');
   add(0,5.95,front,7.25,2.9,.45,'factoryBrick');
  }
  for(const side of [-1,1]){
   const x=side*10.7;
   for(const [z,d] of [[-18.5,5],[-29,6],[-41,6]])add(x,1.35,z,.46,2.7,d,'factoryBrick');
   add(x,6.25,-30,.46,2.35,28,'factoryBrick');
   for(const z of [-16.3,-23,-30,-37,-43.7])add(x,3.7,z,.53,7.4,.57,'pillar');
   add(side*6.55,7.43,-30,8.5,.34,28,'roof');
  }
  add(0,7.43,-20,4.65,.34,8,'roof');
  add(0,7.43,-39.8,4.65,.34,8.4,'roof');
  add(-7.55,2.9,-32,4.2,.32,15.5,'catwalk');
  add(-7.4,2.7,-22.8,3.9,.38,3.0,'catwalk');
  for(const [x,y,z,w] of [[-6.9,.55,-18.8,2.0],[-7.05,1.51,-20.3,2.1]])add(x,y,z,w,.38+(y===.55?.6:1.5),1.65,'catwalk');
  add(6.8,1.04,-37.8,3.1,2.08,4.1,'pillar');
  add(-33.4,1.6,-25,.4,3.2,85,'brick');
  add(33.4,1.6,-25,.4,3.2,85,'brick');
  add(0,1.6,17.2,67,3.2,.5,'metal');
  add(0,1.6,-67.3,67,3.2,.45,'metal');
 }
 if(level===levels[2])add(0,.96,-4,4,1.92,2.6,'concrete');
 if(level===levels[1])add(-3,5.25,-37,2.4,2.1,5.25,'cargo');
 if(level===levels[3])add(0,5.25,-53,12,.6,5,'metal');
 const [,,,,base]=level.spans[0];
 add(9.6,base+.79,5,1.64,1.58,2.72,'proxy');
 add(-11.78,base+1.23,-2,.14,2.46,5.6,'proxy');
 add(-9.22,base+1.23,-2,.14,2.46,5.6,'proxy');
 add(-10.5,base+2.43,-2,2.7,.14,5.6,'proxy');
 add(-10.5,base+1.23,-4.74,2.7,2.46,.12,'proxy');
 return result;
}
export function player(spawn){return {p:[spawn[0],spawn[1]+.006,spawn[2]],v:[0,0,0],ground:false,mantle:null,jumps:0,slide:0,roll:0,rope:null,retract:null,energy:100,combo:0,points:0};}
function overlap(p,b,h){return p[0]+R>b.lo[0]&&p[0]-R<b.hi[0]&&p[1]+h>b.lo[1]&&p[1]<b.hi[1]&&p[2]+R>b.lo[2]&&p[2]-R<b.hi[2];}
export function ray(origin,direction,world,max=46){
 let best=null, closest=max;
 for(const b of world){
  let enter=0,exit=closest,axis=-1,sign=0;
  for(let i=0;i<3;i++){
   const d=direction[i];
   if(Math.abs(d)<1e-9){if(origin[i]<b.lo[i]||origin[i]>b.hi[i]){exit=-1;break;}continue;}
   const a=(b.lo[i]-origin[i])/d,c=(b.hi[i]-origin[i])/d;
   if(Math.min(a,c)>enter){enter=Math.min(a,c);axis=i;sign=d>0?-1:1;}
   exit=Math.min(exit,Math.max(a,c));
  }
  if(axis>=0&&enter<=exit&&enter<closest){closest=enter;const n=[0,0,0];n[axis]=sign;best={p:origin.map((x,i)=>x+direction[i]*enter),n,d:enter};}
 }
 return best;
}
export function release(s){if(s.rope){s.retract={p:s.rope.hit.p,time:.18};s.rope=null;}}
export function attach(s,hit){
 if(s.rope){release(s);return true;}
 if(!hit||hit.d<1.5||s.energy<15)return false;
 s.energy-=15;s.combo++;s.points+=80*s.combo;
 const target=hit.p.map((x,i)=>x+hit.n[i]*.95);
 target[1]-=hit.n[1]===1?.78:1;
 s.rope={target,hit,life:1.65};s.retract=null;
 return true;
}
const offsets=[R,0,R];
function sweepAxis(p,axis,delta,height,world){
 const sign=Math.sign(delta),lower=offsets,upper=[R,height,R];
 let end=p[axis]+delta,hit=null;
 for(const b of world){
  let cross=true;
  for(let i=0;i<3;i++)if(i!==axis&&(p[i]+upper[i]<=b.lo[i]+1e-8||p[i]-lower[i]>=b.hi[i]-1e-8)){cross=false;break;}
  if(!cross)continue;
  const limit=sign>0?b.lo[axis]-upper[axis]:b.hi[axis]+lower[axis];
  if(sign>0?limit>=p[axis]-1e-7&&limit<end:limit<=p[axis]+1e-7&&limit>end){end=limit;hit=b;}
 }
 p[axis]=end;return hit;
}
function ledge(s,world,wall,axis,sign){
 const top=wall.hi[1],rise=top-s.p[1],side=axis===0?2:0;
 if(wall.kind==='proxy'||rise<.05||rise>1.13||s.v[1]<-7||wall.hi[side]-wall.lo[side]<R*2+.08)return false;
 if(wall.hi[axis]-wall.lo[axis]<R*2+.08)return false;
 if(s.p[side]<wall.lo[side]+R*.55||s.p[side]>wall.hi[side]-R*.55)return false;
 const lift=[...s.p];lift[1]=top+.026;
 const end=[...lift];end[axis]=sign>0?wall.lo[axis]+R+.07:wall.hi[axis]-R-.07;
 const check=[...s.p];
 if(sweepAxis(check,1,lift[1]-check[1],H,world))return false;
 if(sweepAxis(check,axis,end[axis]-check[axis],H,world))return false;
 if(world.some(b=>overlap(end,b,H)))return false;
 s.mantle={from:[...s.p],lift,end,axis,sign,t:0,duration:.42};
 s.v=[0,0,0];s.slide=0;s.roll=0;s.height=H;s.points+=65;release(s);
 return true;
}
function climb(s,world){
 const m=s.mantle;
 m.t=Math.min(1,m.t+DT/m.duration);
 const smooth=x=>x*x*(3-2*x);
 const y=m.from[1]+(m.lift[1]-m.from[1])*smooth(clamp(m.t/.55,0,1));
 const pos=m.from[m.axis]+(m.end[m.axis]-m.from[m.axis])*smooth(clamp((m.t-.55)/.45,0,1));
 const blocked=sweepAxis(s.p,1,y-s.p[1],H,world)||sweepAxis(s.p,m.axis,pos-s.p[m.axis],H,world);
 if(blocked||m.t===1){
  s.mantle=null;
  if(!blocked){s.v[m.axis]=m.sign*3.8;s.jumps=0;}
 }
 return s;
}
export function step(s,k,world){
 const wasGround=s.ground;
 if(s.mantle)return climb(s,world);
 s.energy=Math.min(100,s.energy+DT*(s.rope?2:18));
 if(s.retract){s.retract.time-=DT;if(s.retract.time<=0)s.retract=null;}
 if(k.slide&&wasGround&&Math.hypot(s.v[0],s.v[2])>4&&s.slide<=0){s.slide=.64;s.points+=40;}
 if(k.roll&&!wasGround)s.roll=.64;
 if(k.roll&&wasGround&&s.slide<=0){s.roll=.44;s.slide=.44;s.points+=25;}
 if(k.jump&&(wasGround||s.jumps<2)){
   
   s.jumps++;s.v[1]=s.jumps===1?8.7:8.2;s.ground=false;s.slide=0;if(s.jumps===2){s.combo++;s.points+=50;}
 }
 s.slide=Math.max(0,s.slide-DT);s.roll=Math.max(0,s.roll-DT);
 const cos=Math.cos(k.yaw),sin=Math.sin(k.yaw);
 const vx=k.x*cos-k.z*sin,vz=-k.x*sin-k.z*cos;
 const len=Math.max(1,Math.hypot(vx,vz));const speed=k.run?13:8.5;
 if(s.rope){
   const r=s.rope,t=r.target.map((x,i)=>x-s.p[i]),dist=Math.hypot(...t);r.life-=DT;
   if(dist<1||r.life<=0)release(s);
   else {
     const pull=clamp(dist*5,12,32);
     s.v[0]+=(t[0]/dist*pull+k.x*cos*5-s.v[0])*DT*10;
     s.v[1]+=(t[1]/dist*pull-s.v[1])*DT*10;
     s.v[2]+=(t[2]/dist*pull-k.x*sin*5-s.v[2])*DT*10;
   }
 }
 if(!s.rope){
   const weight=DT*(s.slide>0?1.45:wasGround?8:1.35);
   s.v[0]+=(vx/len*speed-s.v[0])*weight;s.v[2]+=(vz/len*speed-s.v[2])*weight;
   s.v[1]=Math.max(-35,s.v[1]-DT*23);
 }
 let height=s.slide>0?1:H;
 if(height===H&&world.some(b=>overlap(s.p,b,H))){height=1;s.slide=DT;}
 s.height=height;s.ground=false;
 const pieces=Math.max(1,Math.ceil(Math.hypot(...s.v)*DT/.095));
 for(let j=0;j<pieces;j++)for(const axis of [1,0,2]){
   const delta=s.v[axis]*DT/pieces;
   if(!delta)continue;
   const hit=sweepAxis(s.p,axis,delta,height,world);
   if(!hit)continue;
   s.v[axis]=0;
   if(axis===1&&delta<0){s.ground=true;s.jumps=0;}
   if(axis!==1&&!s.ground&&height===H){
    const wishes=(axis===0?vx:vz)*Math.sign(delta)>.1;
    if((wishes||s.rope)&&ledge(s,world,hit,axis,Math.sign(delta)))return s;
   }
 }
 if(s.ground&&!wasGround){if(s.roll>0)s.points+=100;else s.combo=0;}
 return s;
}

export function targetHit(origin,dir,world,targets,max){
 let limit=ray(origin,dir,world,max)?.d??max, selected=null;
 for(const target of targets){
  const [x,y,z]=target.center.map((v,i)=>v-origin[i]);
  const along=x*dir[0]+y*dir[1]+z*dir[2];
  const gap=x*x+y*y+z*z-along*along;
  const radius=target.radius**2;
  if(along<=0||gap>radius)continue;
  const hit=Math.max(0,along-Math.sqrt(radius-gap));
  if(hit<limit){selected=target;limit=hit;}
 }
 return selected;
}

export function mouseLook(yaw,pitch,x,y,sensitivity){
 if(!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x)>450||Math.abs(y)>450)return [yaw,pitch];
 return [(yaw-x*.00215*sensitivity)%(Math.PI*2),clamp(pitch-y*.00215*sensitivity,-1.48,1.48)];
}

