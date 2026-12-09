import * as T from './assets/three.module.mjs';
import {clone as cloneSkinned} from './assets/SkeletonUtils.mjs';
import {GLTFLoader} from './assets/GLTFLoader.mjs';
import {DT,levels,solids,player,ray,targetHit,mouseLook,attach,release,step,clamp} from './physics.mjs';

const $=id=>document.getElementById(id);
const asset=path=>window.LIFE_OR_DEATH_ASSETS?.[path]??'./assets/'+path;
const defaults={enemy:'robot',quality:2,scale:1,fps:60,fov:78,shadows:true,detail:true,textures:true,far:150,master:.65,music:.45,sfx:.8,ambient:.25,sensitivity:1,hud:'left'};
const defaultKeys={forward:'KeyW',back:'KeyS',left:'KeyA',right:'KeyD',run:'ShiftLeft',jump:'Space',slide:'ControlLeft',roll:'KeyQ',grapple:'KeyE',tool:'KeyF',swap:'KeyX',reload:'KeyR'};
const labels={forward:'前進',back:'後退',left:'左移',right:'右移',run:'奔跑',jump:'跳躍',slide:'滑鏟',roll:'翻滾',grapple:'勾爪',tool:'道具',swap:'切換道具',reload:'裝填'};
let saved={};
try{saved=JSON.parse(localStorage.getItem('life-or-death-v1'))||{};}catch{}
const cfg={...defaults,...saved.cfg}, keys={...defaultKeys,...saved.keys};
const enemyNames={robot:'機器人',zombie:'殭屍',bandit:'歹徒'};
if(!Object.hasOwn(enemyNames,cfg.enemy))cfg.enemy='robot';
const progress={xp:0,open:[0,2],best:{},daily:{},last:0,badges:[],...saved.progress};
function save(){try{localStorage.setItem('life-or-death-v1',JSON.stringify({cfg,keys,progress}));}catch{$('warning').textContent='瀏覽器限制了存檔空間，請檢查網站儲存設定。';}}
const fmt=t=>{const c=Math.floor(Math.max(t,0)*100);return [Math.floor(c/6000),Math.floor(c/100)%60,c%100].map(n=>String(n).padStart(2,'0')).join(':').replace(/:(\d\d)$/,'.$1');};
const keyName=code=>({Space:'SPACE',ControlLeft:'CTRL',ShiftLeft:'SHIFT',Escape:'ESC'}[code]||code.replace(/^(Key|Digit)/,''));
const today=new Date().toLocaleDateString('sv-SE');
const dailyStage=Number(today.replaceAll('-',''))%2;
const params=new URLSearchParams(location.search);
const queryLevel=params.has('level')?Number(params.get('level')):-1;
const initial=Number.isInteger(queryLevel)&&levels[queryLevel]&&progress.open.includes(queryLevel)?queryLevel:0;
let renderer;
try{renderer=new T.WebGLRenderer({canvas:$('view'),antialias:true,powerPreference:'default',preserveDrawingBuffer:false});}
catch{ $('warning').textContent='這個瀏覽器目前無法啟動 WebGL 2。請開啟硬體加速，或改用最新版的桌面 Chrome、Edge 或 Firefox。';document.querySelectorAll('nav button').forEach(b=>b.disabled=true);throw new Error('WebGL 2 unavailable');}
renderer.outputColorSpace=T.SRGBColorSpace;
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.31;
renderer.shadowMap.type=T.PCFSoftShadowMap;
const scene=new T.Scene();scene.background=new T.Color(0x849492);
scene.fog=new T.FogExp2(0x849492,.0105);
const cam=new T.PerspectiveCamera(cfg.fov,1,.045,cfg.far);cam.rotation.order='YXZ';scene.add(cam);
const rigScene=new T.Scene(),rigCam=new T.PerspectiveCamera(55,1,.025,15);rigScene.add(rigCam);
const sunDirection=new T.Vector3(.56,.47,-.68).normalize();
const skyDome=new T.Mesh(new T.SphereGeometry(1,24,16),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,
 uniforms:{sunDirection:{value:sunDirection},horizon:{value:new T.Color(0xaaa396)},zenith:{value:new T.Color(0x4b687b)}},
 vertexShader:'varying vec3 vDirection; void main(){vDirection=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
 fragmentShader:`
  varying vec3 vDirection;
  uniform vec3 sunDirection, horizon, zenith;
  void main(){
   vec3 d=normalize(vDirection);
   float up=pow(clamp(d.y,0.0,1.0),0.56);
   float facing=max(0.0,dot(d,sunDirection));
   vec3 light=vec3(1.0,0.57,0.26);
   vec3 color=mix(horizon,zenith,up);
   color+=light*(pow(facing,24.0)*0.42+pow(facing,160.0)*0.52);
   color+=light*smoothstep(.99925,.99975,facing)*3.0;
   gl_FragColor=vec4(color,1.0);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`
}));
skyDome.frustumCulled=false;skyDome.renderOrder=-100;scene.add(skyDome);
const sky=new T.HemisphereLight(0xc7def4,0x857268,1.88);scene.add(sky);
const sun=new T.DirectionalLight(0xffd6a0,3.4);sun.castShadow=true;
Object.assign(sun.shadow.camera,{left:-42,right:42,top:42,bottom:-42,near:2,far:150});
sun.shadow.mapSize.set(1024,1024);sun.shadow.bias=-.00022;sun.shadow.normalBias=.033;scene.add(sun,sun.target);
rigScene.add(new T.HemisphereLight(0xd8e9ff,0x9a8270,2.8));
const lamp=new T.DirectionalLight(0xffce95,2.55);lamp.position.set(3,4,-2);rigScene.add(lamp);
const rim=new T.DirectionalLight(0xa9c9e7,1.05);rim.position.set(-3,.75,-2);rigScene.add(rim);
const mat=(color,roughness=.72,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
const metal=mat(0x414c4e,.54,.57), gold=mat(0xc78d46,.48,.42), black=mat(0x1d2728), cloth=mat(0x475250), rubber=mat(0x343231,.92);
const concrete=mat(0xa2a095,.91), brick=mat(0x775e51,.86), cargo=mat(0x7c5941,.69,.25);
const glow=new T.MeshStandardMaterial({color:0xd2fcdf,emissive:0x72c582,emissiveIntensity:1.3});
const shared=new Set([metal,gold,black,cloth,rubber,concrete,brick,cargo,glow]);
const asphalt=mat(0xb4aaa0,.98);
const corrugated=mat(0xbfb8af,.79,.22);
shared.add(asphalt);shared.add(corrugated);
const textureLoader=new T.TextureLoader();
const surfaces=[
 {material:concrete,prefix:'concrete',maps:{}},
 {material:asphalt,prefix:'surfaces/asphalt',maps:{}},
 {material:brick,prefix:'surfaces/brick',maps:{}},
 {material:corrugated,prefix:'surfaces/metal',maps:{}}
];
const textureKinds={map:'color',normalMap:'normal',roughnessMap:'rough',aoMap:'ao'};
for(const surface of surfaces){
 for(const [type,name] of Object.entries(textureKinds)){
  if(type==='aoMap'&&surface.material!==concrete)continue;
  textureLoader.load(asset(surface.prefix+'-'+name+'.jpg'),texture=>{
   texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),4);
   if(type==='map')texture.colorSpace=T.SRGBColorSpace;
   surface.maps[type]=texture;applyTextures();
  },undefined,()=>console.warn('Texture failed:',surface.prefix,name));
 }
}
function applyTextures(){
 for(const {material,maps} of surfaces){
  for(const type of Object.keys(textureKinds))material[type]=cfg.textures?maps[type]||null:null;
  material.needsUpdate=true;
 }
}
const group=new T.Group(),decor=new T.Group();scene.add(group,decor);
const barrelSets=[];let barrel=null;
new GLTFLoader().load(asset('barrel/barrel_03_1k.gltf'),g=>{barrel=g.scene;barrel.traverse(o=>{if(o.isMesh){o.userData.shared=true;o.castShadow=true;o.receiveShadow=true;}});placeBarrels();},undefined,()=>{});
const mesh=(parent,geometry,material,x,y,z)=>{
 const m=new T.Mesh(geometry,material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
};
function box(parent,w,h,d,material,x,y,z,tile=0){
 const geo=new T.BoxGeometry(w,h,d);
 if(tile){const u=geo.attributes.uv;for(let i=0;i<u.count;i++){const face=Math.floor(i/4);u.setXY(i,u.getX(i)*(face<2?d:w)/tile,u.getY(i)*(face===2||face===3?d:h)/tile);}geo.setAttribute('uv1',u.clone());}
 return mesh(parent,geo,material,x,y,z);
}
const sphere=(parent,r,material,x,y,z)=>mesh(parent,new T.SphereGeometry(r,14,10),material,x,y,z);
const pipe=(parent,r1,r2,length,material,x,y,z,axis='y')=>{
 const m=mesh(parent,new T.CylinderGeometry(r1,r2,length,14),material,x,y,z);
 if(axis==='x')m.rotation.z=Math.PI/2;if(axis==='z')m.rotation.x=Math.PI/2;return m;
};
function clear(parent){for(const child of [...parent.children]){child.traverse(o=>{if(o.isMesh&&!o.userData.shared){o.geometry.dispose();if(!shared.has(o.material)){if(o.userData.ownsTexture)o.material.map?.dispose();o.material.dispose();}}});parent.remove(child);}}
function placeBarrels(){if(barrel)for(const [x,y,z] of barrelSets){const b=barrel.clone();b.position.set(x,y,z);decor.add(b);} }
const toolRig=new T.Group();rigScene.add(toolRig);
const kits=new Map(), modelSlots=[];
const artLoader=new GLTFLoader();
const industrialFiles=['abandoned-factory-building','industrial-metal-warehouse','40-foot-shipping-container','open-shipping-container','forklift','grain-silo','crawler-crane'];
function modelSlot(parent,name,center,dimensions,angle=0,placeholder=null){
 const slot={parent,name,center,dimensions,angle,placeholder,mesh:null};
 modelSlots.push(slot);putModel(slot);
}
function putModel(slot){
 const source=kits.get(slot.name);
 if(!source||slot.mesh)return;
 const outer=new T.Group(),orient=new T.Group(),model=cloneSkinned(source);
 orient.add(model);orient.rotation.y=slot.angle;outer.add(orient);
 const bounds=new T.Box3().setFromObject(orient),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
 if(!Math.min(size.x,size.y,size.z))return;
 const dims=slot.dimensions;
 if(dims.length===1)outer.scale.setScalar(dims[0]/Math.max(size.x,size.y,size.z));
 else outer.scale.set(dims[0]/size.x,dims[1]/size.y,dims[2]/size.z);
 outer.position.set(...slot.center).sub(center.multiply(outer.scale));
 outer.userData.featured=true;slot.parent.add(outer);slot.mesh=outer;
 if(slot.placeholder)slot.placeholder.visible=false;
}
const loadedModels=[];
function loadArt(name,url,receive){
 return artLoader.loadAsync(url).then(g=>{
  g.scene.traverse(o=>{
   if(!o.isMesh)return;
   o.userData.shared=true;o.castShadow=true;o.receiveShadow=true;
   if(o.material?.map)o.material.map.anisotropy=2;
  });
  loadedModels.push(name);document.body.dataset.models=loadedModels.join(',');
  if(receive)receive(g.scene,g.animations);else {kits.set(name,g.scene);modelSlots.filter(s=>s.name===name).forEach(putModel);}
 }).catch(error=>{
  console.warn('Model failed:',name,error);
  document.body.dataset.modelError=(document.body.dataset.modelError||'')+' '+name;
 });
}
const equipment=[new T.Group(),new T.Group()];toolRig.add(...equipment);
equipment.forEach(g=>g.position.set(.253,-.233,-.72));
let hands;
loadArt('arms',asset('arms.glb'),arms=>{
 const originalGun=arms.getObjectByName('Gun');
 if(originalGun)originalGun.visible=false;
 arms.scale.setScalar(.092);
 arms.position.set(.246,-.317,-.619);
 arms.rotation.y=-.067;
 const gloves=mat(0x242729,.97,.04);
 arms.traverse(o=>{
  if(o.isMesh){o.frustumCulled=false;if(o.name!=='Gun'&&o.material.name==='HandMaterial')o.material=gloves;}
 });
 hands=arms;toolRig.add(arms);
});
const rifleMaterial=mat(0xbfc3c5,.85,.55);
const rifleMaps={map:'Base_Color',normalMap:'Normal',roughnessMap:'Roughness',metalnessMap:'Metallic'};
for(const [prop,file] of Object.entries(rifleMaps))textureLoader.load(asset('m4/'+file+'.jpg'),tex=>{
 tex.flipY=false;
 if(prop==='map')tex.colorSpace=T.SRGBColorSpace;
 rifleMaterial[prop]=tex;rifleMaterial.needsUpdate=true;
});
for(const [i,name] of ['carbine','pulse'].entries()){
 loadArt(name,asset(name+'.glb'),source=>{
  if(i===0)source.traverse(o=>{if(o.isMesh)o.material=rifleMaterial;});
  else source.traverse(o=>{if(o.isMesh){o.frustumCulled=false;o.material=mat(0x383d41,.47,.32);}});
  kits.set(name,source);modelSlots.filter(s=>s.name===name).forEach(putModel);
 });
 modelSlot(equipment[i],name,i?[.032,.006,-.114]:[.022,.016,-.262],i?[.46]:[1.12]);
}
const enemyAssets=new Map();
for(const [kind,file] of Object.entries({robot:'patrol.gltf',zombie:'zombie.gltf',bandit:'bandit.gltf'})){
 loadArt(kind,asset(file),(model,clips)=>{
  enemyAssets.set(kind,{model,clips});
  if(cfg.enemy===kind)refreshEnemies();
 });
}
function clearEnemyAvatar(bot){
 if(!bot.avatar)return;
 bot.mixer?.stopAllAction();bot.mixer?.uncacheRoot(bot.avatar);
 bot.avatar.removeFromParent();bot.avatar=null;
 bot.ownedMaterials.forEach(m=>m.dispose());bot.ownedMaterials.clear();
 bot.mixer=null;bot.idle=null;bot.walk=null;
}
function decorateBot(bot){
 const chosen=enemyAssets.get(cfg.enemy);
 if(!chosen||bot.avatarKind===cfg.enemy)return;
 clearEnemyAvatar(bot);
 const avatar=cloneSkinned(chosen.model),bounds=new T.Box3().setFromObject(avatar);
 const size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
 if(!Number.isFinite(size.y)||size.y<=0)return;
 const scale=(cfg.enemy==='robot'?1.55:1.72)/size.y;
 avatar.scale.setScalar(scale);
 avatar.position.set(-center.x*scale,-1.08-bounds.min.y*scale,-center.z*scale);
 avatar.traverse(o=>{
  if(!o.isMesh)return;
  o.frustumCulled=false;
  if(cfg.enemy==='robot'){
   o.material=o.material.clone();o.material.color.setHex(index===3?0x7e7370:0x64717a);
   o.material.roughness=.70;bot.ownedMaterials.add(o.material);
  }
 });
 bot.avatar=avatar;bot.avatarKind=cfg.enemy;
 bot.placeholder.visible=false;bot.model.add(avatar);
 bot.mixer=new T.AnimationMixer(avatar);
 const idle=chosen.clips.find(clip=>clip.name==='Idle'),walk=chosen.clips.find(clip=>clip.name==='Walk');
 bot.idle=idle?bot.mixer.clipAction(idle).play():null;
 bot.walk=walk?bot.mixer.clipAction(walk).play():null;
}
function refreshEnemies(){
 bots.forEach(decorateBot);
 document.body.dataset.enemyModel=bots[0]?.avatarKind??'';
}
for(const name of industrialFiles)loadArt(name,asset('industrial/'+name+'.glb'));
const ropePositions=new Float32Array(6);
const ropeGeometry=new T.BufferGeometry();ropeGeometry.setAttribute('position',new T.BufferAttribute(ropePositions,3));
const ropeMesh=new T.Line(ropeGeometry,new T.LineBasicMaterial({color:0xffd9a0}));ropeMesh.frustumCulled=false;scene.add(ropeMesh);
const ghost=new T.Group();scene.add(ghost);
const ghostMat=new T.MeshBasicMaterial({color:0xb8f3e4,transparent:true,opacity:.34,wireframe:true});
mesh(ghost,new T.CapsuleGeometry(.32,.69,5,10),ghostMat,0,.70,0);sphere(ghost,.23,ghostMat,0,1.42,0);

let index=initial, level, world, bots=[], gate, s, checkpoint=0, health=100, tool=0, itemEnergy=100, boost=0, feedback=0, invuln=0;
let trigger=false,shotPending=false,fireCooldown=0,loadingAmmo=0,ammo=[24,12],eliminated=0,shotFlash=0;
const capacities=[24,12];
let keyboardView=false,ignoreMouseUntil=0;
let state='menu', active=false, elapsed=0, yaw=0,pitch=0,eye=1.49,runMode='',tutorialStep=0,noticeUntil=0,recording=[],nextSample=0;
let drops=0,noticeText='',acc=0,aim=null,shake=0,stepAt=0;
let gait=0,landDip=0,jumpPose=0,wallTuck=0;
const held=new Set(), tapped=new Set();
const climbBlend=()=>s?.mantle?Math.sin(Math.PI*clamp(s.mantle.t/.94,0,1)):0;
const viewPitch=()=>pitch+climbBlend()*.11-landDip*.30;
const direction=()=>{const angle=viewPitch();return new T.Vector3(-Math.sin(yaw)*Math.cos(angle),Math.sin(angle),-Math.cos(yaw)*Math.cos(angle));};
function factorySign(text,small,x,y,z){
 const c=document.createElement('canvas');c.width=768;c.height=180;
 const g=c.getContext('2d');
 g.fillStyle='#242b2b';g.fillRect(0,0,768,180);
 g.fillStyle='#ad8b56';g.fillRect(0,0,768,8);g.fillRect(0,172,768,8);
 g.fillStyle='#d8d4c6';g.font='bold 78px sans-serif';g.fillText(text,35,94);
 g.fillStyle='#b1aaa0';g.font='31px monospace';g.fillText(small,38,140);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
 const label=mesh(group,new T.PlaneGeometry(5.2,1.22),new T.MeshBasicMaterial({map:tex}),x,y,z);
 label.castShadow=false;label.userData.ownsTexture=true;
}
function decorateFoundry(){
 factorySign('鑄造主廠房','FOUNDRY • CASTING HALL',0,5.7,-15.759);
 box(group,20.8,.026,27.5,concrete,0,.003,-30,3);
 for(const side of [-1,1]){
  const x=side*10.67;
  for(const z of [-21.6,-28,-34.2,-40.4]){
   for(const y of [2.8,4.38,5.1])box(decor,.11,.075,3.8,metal,x,y,z);
   for(const dz of [-1.85,-.67,.65,1.85])box(decor,.11,2.38,.062,metal,x,3.93,z+dz);
   const fragments=[[0,0],[.79,.06],[.78,.89],[.51,.62],[.24,1.12],[0,.85]];
   const shape=new T.Shape(fragments.map(([a,b])=>new T.Vector2(a,b)));
   const glass=mesh(decor,new T.ShapeGeometry(shape),new T.MeshStandardMaterial({color:0x6a8182,roughness:.4,metalness:.25,transparent:true,opacity:.54,side:T.DoubleSide}),x,2.86,z-1.78);
   glass.rotation.y=Math.PI/2;glass.castShadow=false;
  }
  for(const z of [-19,-26,-33,-40]){
   box(decor,.18,.35,1.45,black,side*8.5,6.87,z);
   box(decor,.12,.034,1.3,glow,side*8.5,6.67,z);
  }
 }
 for(const z of [-17,-24,-31,-38,-43]){
  box(decor,20.4,.19,.23,metal,0,7.08,z);
  const ends=[[-4,6.25],[4,6.25]];
  for(const [x,y] of ends){
   const beam=box(decor,5.15,.13,.15,metal,x,y,z);beam.rotation.z=Math.sign(x)*.33;
  }
 }
 pipe(decor,.21,.21,23,metal,-8.9,5.6,-29,'z');
 pipe(decor,.15,.15,23,metal,8.9,5.9,-29,'z');
 for(const z of [-38.5,-36.5,-34.5,-32.5,-30.5,-28.5,-26.5]){
  box(decor,.065,.94,.08,metal,-5.55,3.52,z);
 }
 box(decor,.085,.08,14.3,gold,-5.55,3.99,-32.5);
 box(decor,.062,.065,14.3,metal,-5.55,3.58,-32.5);
 for(const z of [-36.8,-38.5]){
  pipe(decor,.45,.52,1.05,metal,6.8,2.62,z);
  pipe(decor,.21,.21,3.4,metal,7.6,2.34,z,'x');
 }
 const workLight=new T.PointLight(0xf7b573,32,13,2);workLight.position.set(6.8,4.2,-34);decor.add(workLight);
 const exitLight=new T.PointLight(0xc0ddf3,24,12,2);exitLight.position.set(-5,4.4,-21);decor.add(exitLight);
}
function frameWorld(i){
 index=i;level=levels[i];world=solids(level);for(const bot of bots)clearEnemyAvatar(bot);clear(group);clear(decor);bots=[];barrelSets.length=0;
 for(let n=modelSlots.length-1;n>=0;n--)if(modelSlots[n].parent===group||modelSlots[n].parent===decor)modelSlots.splice(n,1);
 for(const b of world){
  if(b.kind==='proxy')continue;
  const size=b.hi.map((h,a)=>h-b.lo[a]),p=b.lo.map((x,a)=>(x+b.hi[a])/2);
  const mainGround=level.openYard&&size[0]>60&&b.hi[1]===0;
  const material=mainGround?asphalt:{concrete,brick,metal:corrugated,cargo,factoryBrick:brick,roof:corrugated,catwalk:metal,pillar:metal}[b.kind];
  const tile=material===brick?4:material===corrugated?2:3;
  const shell=box(group,...size,material,...p,tile);
  if(b.kind==='cargo')modelSlot(group,'40-foot-shipping-container',p,size,size[2]>size[0]?Math.PI/2:0,shell);

 }
 level.spans.forEach(([x,z,w,d,y],i)=>{
  for(const side of [-1,1]){
   const px=x+side*(w/2+.17);
   pipe(decor,.095,.095,d*.97,metal,px,y-.37,z,'z');
   pipe(decor,.12,.12,d*.97,metal,px+side*.32,y-.72,z,'z');
   for(let dz=-d*.42;dz<=d*.43;dz+=2.6){
     pipe(decor,.135,.135,.16,gold,px,y-.37,z+dz,'z');
     box(decor,.22,.15,.24,black,px,y-.72,z+dz);
   }
   if(i%3===1){barrelSets.push([x+side*(w/2-.87),y,z+d*.29]);}
  }
  for(let dx=-w*.4;dx<w*.4;dx+=1.1)box(decor,.52,.013,.14,gold,x+dx,y+.008,z-d/2+.29);
 });
 placeBarrels();
 box(group,210,2,250,mat(0x555e5c),0,-18,-57);
 if(level.openYard)decorateFoundry();
 const skyline=index===1?[
  ['grain-silo',-21,3,-21,9,22,9],['grain-silo',23,5,-41,10,24,10],
  ['industrial-metal-warehouse',25,1,-72,20,12,27],['abandoned-factory-building',-29,5,-96,27,23,19],
  ['grain-silo',24,5,-106,12,30,12]
 ]:index===3?[
  ['abandoned-factory-building',-24,3,-19,21,18,17],['grain-silo',22,4,-36,9,21,9],
  ['industrial-metal-warehouse',24,5,-67,22,14,26],['crawler-crane',-24,5,-98,12,31,18]
 ]:[
  ['industrial-metal-warehouse',-21,2,-14,19,11,23],['abandoned-factory-building',24,5,-30,23,17,19],
  ['crawler-crane',-24,3,-50,13,27,19],['grain-silo',26,3,-71,10,22,10],
  ['industrial-metal-warehouse',-26,5,-100,25,16,27],['abandoned-factory-building',23,7,-116,24,26,21]
 ];
 for(const [name,x,y,z,w,h,d] of skyline){
  const backdropX=level.openYard?Math.sign(x)*(34+w/2):x;
  modelSlot(decor,name,[backdropX,y,z],[w,h,d],Math.abs(x)%2?0:Math.PI);
 }
 const startY=level.spans[0][4];
 modelSlot(decor,'forklift',[9.6,startY+1.1,5],[1.3,2.2,2.9],-.3);
 if(level.openYard){
  modelSlot(decor,'industrial-metal-warehouse',[-42,6,-4],[17,12,29]);
  modelSlot(decor,'abandoned-factory-building',[45,10,-49],[22,20,25]);
  modelSlot(decor,'grain-silo',[-38,8,-50],[7.5,19,7.5]);
  modelSlot(decor,'crawler-crane',[38,3,-60],[8,15,11],.4);
 }
 modelSlot(decor,'open-shipping-container',[-10.5,startY+1.25,-2],[2.7,2.5,5.6],0);
 const sideZ=index===2?-30:-49;
 modelSlot(decor,'crawler-crane',[level.openYard?-39:index===1?24:-20,-1,sideZ],[8,23,14],.4);
 const [gx,gy,gz]=level.goal;gate=new T.Group();group.add(gate);gate.position.set(gx,gy,gz);
 for(const side of [-1,1]){box(gate,.29,3.6,.43,metal,side*2,1.8,0);box(gate,.076,2.6,.024,glow,side*2,1.68,.23);}
 box(gate,4.3,.44,.45,gold,0,3.5,0);box(gate,2.5,.11,.014,glow,0,3.5,.24);
 if(index!==2){
  const spots=level.openYard?[
   [0,0,8,7,0],[13,-19,8,8,0],[0,-39,8,8,0],[28,-40,7,8,0],[-7.55,-35,2.4,8,3.06],[17,-34,7,8,5.2]
  ]:(index===1?[4,8]:[4,5,7]).map(n=>level.spans[n]);
  for(const [n,[x,z,w,d,y]] of spots.entries()){
   const model=new T.Group();group.add(model);
   const placeholder=new T.Group();model.add(placeholder);
   const rotor=new T.Group();placeholder.add(rotor);
   const core=sphere(placeholder,.41,metal,0,0,0);core.scale.set(1,.7,1.25);
   sphere(placeholder,.15,glow,0,.035,.36);
   for(const side of [-1,1]){box(placeholder,.76,.11,.12,black,side*.5,.05,0);const fan=mesh(placeholder,new T.TorusGeometry(.24,.049,8,16),gold,side*.84,.06,0);fan.rotation.x=Math.PI/2;pipe(placeholder,.10,.10,.11,metal,side*.84,.055,0);}
   box(rotor,1.85,.022,.12,black,0,.24,0);
   const bot={x,z,w,d,y,model,rotor,placeholder,phase:n*1.3,startPhase:n*1.3,freeze:0,hp:100,ownedMaterials:new Set()};model.position.set(x,y+1.08,z);bots.push(bot);
  }
 }
}
function resize(){
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.6)*cfg.scale);
 renderer.setSize(innerWidth,innerHeight,false);cam.aspect=rigCam.aspect=innerWidth/innerHeight;
 cam.fov=cfg.fov;cam.far=cfg.far;cam.updateProjectionMatrix();rigCam.updateProjectionMatrix();
}
function quality(){renderer.shadowMap.enabled=cfg.shadows;
 const shadowSize=cfg.quality>=3?2048:1024;
 if(sun.shadow.mapSize.x!==shadowSize){sun.shadow.map?.dispose();sun.shadow.map=null;sun.shadow.mapSize.set(shadowSize,shadowSize);}
 decor.visible=true;for(const item of decor.children){item.visible=cfg.detail||item.userData.featured===true;}applyTextures();$('meters').classList.toggle('right',cfg.hud==='right');resize();}
addEventListener('resize',resize);
frameWorld(initial);refreshEnemies();quality();
const songs={menu:new Audio(asset('menu.mp3')),course:new Audio(asset('course.mp3'))};
for(const song of Object.values(songs)){song.loop=true;song.preload='none';}
let audio,fxBus,bedBus,currentSong;
function startAudio(){
 try{
  if(!audio){
   audio=new AudioContext();fxBus=audio.createGain();fxBus.connect(audio.destination);bedBus=audio.createGain();bedBus.connect(audio.destination);
   const buffer=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate),a=buffer.getChannelData(0);
   let last=0;for(let i=0;i<a.length;i++){last=(last+(Math.random()*2-1)*.014)*.98;a[i]=last;}
   const src=audio.createBufferSource();src.buffer=buffer;src.loop=true;src.connect(bedBus);src.start();
  }
  audio.resume().catch(()=>{});
 }catch{}
 volume();
}
function volume(){
 for(const song of Object.values(songs))song.volume=clamp(cfg.master*cfg.music,0,1);
 if(fxBus)fxBus.gain.value=cfg.master*cfg.sfx;
 if(bedBus)bedBus.gain.value=active?cfg.master*cfg.ambient*.32:0;
}
function music(name){
 if(currentSong===name&&!songs[name].paused)return;
 for(const [key,song] of Object.entries(songs))if(key!==name)song.pause();
 currentSong=name;songs[name].play().catch(()=>{});
}
function sound(type){
 if(!audio||audio.state!=='running')return;
 const tones={step:[100,50,.075,.07,'triangle'],jump:[150,290,.14,.09,'sine'],land:[140,52,.17,.14,'triangle'],slide:[165,63,.23,.10,'sawtooth'],
  attach:[740,240,.16,.12,'triangle'],release:[330,660,.14,.10,'triangle'],hit:[150,75,.19,.11,'square'],pulse:[370,980,.23,.09,'sine'],click:[440,520,.07,.05,'sine'],clear:[392,790,.35,.12,'triangle'],shot:[194,39,.15,.29,'sawtooth'],impact:[620,210,.085,.10,'triangle']};
 const [from,to,time,amp,wave]=tones[type],now=audio.currentTime,o=audio.createOscillator(),g=audio.createGain();
 o.type=wave;o.frequency.setValueAtTime(from,now);o.frequency.exponentialRampToValueAtTime(to,now+time);
 g.gain.setValueAtTime(amp,now);g.gain.exponentialRampToValueAtTime(.001,now+time);
 o.connect(g);g.connect(fxBus);o.start();o.stop(now+time+.02);
}
function say(msg,seconds=2.5){noticeText=msg;noticeUntil=elapsed+seconds;}
function reset(toStart=false){
 if(toStart){elapsed=0;checkpoint=0;recording=[];nextSample=0;drops=0;tutorialStep=0;eliminated=0;for(const b of bots){b.freeze=0;b.hp=100;b.phase=b.startPhase;b.model.visible=true;b.model.position.set(b.x,b.y+1.08,b.z);b.mixer?.setTime(0);}}
 const previousPoints=toStart?0:s?.points||0;
 s=player(level.spawns[checkpoint]);s.points=previousPoints;yaw=0;pitch=-.045;eye=1.48;
 gait=0;landDip=0;jumpPose=0;wallTuck=0;
 health=100;itemEnergy=100;boost=0;ammo=[...capacities];loadingAmmo=0;fireCooldown=0;trigger=false;shotPending=false;invuln=1.15;acc=0;stepAt=elapsed;held.clear();tapped.clear();
}
document.querySelector('nav').addEventListener('pointerdown',()=>{if(state==='menu'){startAudio();music('menu');}},{capture:true});
function show(title,build){
 $('panelTitle').textContent=title;$('panelBody').replaceChildren();build($('panelBody'));
 $('overlay').hidden=false;$('panelBody').querySelector('button,select,input,a')?.focus();
}
function button(parent,label,fn,primary=false,disabled=false){
 const b=document.createElement('button');b.textContent=label;b.disabled=disabled;if(primary)b.className='primary';
 b.onclick=()=>{startAudio();sound('click');fn();};parent.append(b);return b;
}
function line(parent,text,tag='p'){const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;}
function hide(){$('overlay').hidden=true;}
function finish(){ 
 const time=elapsed;const [a,b,c]=level.times;const rank=time<=a?'S':time<=b?'A':time<=c?'B':'C';
 const prev=progress.best[index];
 const pb=!prev||time<prev.time;
 if(pb)progress.best[index]={time,rank,ghost:recording};
 if(runMode==='daily'&&(!progress.daily[today]||progress.daily[today]>time))progress.daily[today]=time;
 if(index===0&&!progress.open.includes(1))progress.open.push(1);
 if(index===1&&!progress.open.includes(3))progress.open.push(3);
 progress.xp+=({S:160,A:115,B:85,C:60}[rank])+Math.min(130,Math.floor(s.points/10));
 if(!progress.badges.includes('首次通關'))progress.badges.push('首次通關');
 if(rank==='S'&&!progress.badges.includes('S 級競速'))progress.badges.push('S 級競速');
 if(drops===0&&!progress.badges.includes('零失誤'))progress.badges.push('零失誤');
 save();state='result';active=false;volume();sound('clear');document.exitPointerLock?.();
 show('通關 · '+rank,p=>{
  line(p,level.name+'　'+fmt(time)+(pb?'　個人新紀錄':''),'h3');
  line(p,'技巧 '+s.points+'　重生 '+drops+' 次　總經驗 '+progress.xp+' XP');
  button(p,'再跑一次',()=>begin(index,runMode),true);if(index===0||index===1)button(p,'下一關',()=>begin(index===0?1:3));
  button(p,'複製成績與關卡連結',async()=>{
   const url=new URL(location.protocol==='file:'?'https://darkgirl981020112-svg.github.io/life-or-death/':location.href);url.search='';url.searchParams.set('level',index);const out=level.name+' '+fmt(time)+' '+rank+'｜生死瞬間 '+url.href;
   try{await navigator.clipboard.writeText(out);line(p,'已複製成績。');}catch{line(p,out);}
  });button(p,'主選單',main);
 });
}
function begin(i,mode=''){
 frameWorld(i);refreshEnemies();quality();runMode=mode;reset(true);state='play';active=false;
 if(i!==2&&mode!=='online'){progress.last=i;save();}
 $('menu').hidden=true;$('hud').hidden=false;
 say(mode==='tutorial'?'用方向鍵位移動，找到第一塊平台。':level.sub,3.4);
 resume();
}
function locked(){
 active=true;ignoreMouseUntil=performance.now()+160;trigger=false;shotPending=false;hide();acc=0;held.clear();tapped.clear();volume();music('course');
}
function resume(){
 if(keyboardView){startAudio();locked();return;}
 startAudio();
 if(document.pointerLockElement===$('view')){locked();return;}
 if(!$('view').requestPointerLock){pause('此瀏覽器無法鎖定滑鼠。');return;}
 let wait;try{wait=$('view').requestPointerLock();}catch{pause('此預覽無法鎖定滑鼠。');return;}
 if(wait?.catch)wait.catch(()=>{if(state==='play'&&!active)pause('點選繼續遊戲以啟用滑鼠。');});
}
function main(){
 leaveRoom();runMode='';state='menu';active=false;keyboardView=false;document.exitPointerLock?.();hide();$('hud').hidden=true;$('menu').hidden=false;
 volume();music('menu');$('start').focus();
}
function pause(message){
 if(state!=='play')return;
 active=false;trigger=false;shotPending=false;held.clear();tapped.clear();volume();songs.course.pause();
 show('暫停',p=>{
  if(message)line(p,message);
  button(p,'繼續遊戲',resume,true);
  if(message)button(p,'使用方向鍵控制視角',()=>{keyboardView=true;resume();});
  if(runMode==='online'){line(p,'多人比賽在選單開啟時仍會繼續。');button(p,'設定',()=>settings(()=>pause()));button(p,'離開比賽',main);return;}
  button(p,'重置角色',()=>{drops++;reset();elapsed+=3;say('按檢查點重置 · +3 秒');resume();});
  button(p,'重新開始關卡',()=>{reset(true);say('重新開始');resume();});
  button(p,'設定',()=>settings(()=>pause()));
  button(p,'返回主選單',main);
 });
}
document.addEventListener('pointerlockchange',()=>{
 if(state!=='play')return;
 if(document.pointerLockElement===$('view'))locked();else pause();
});
document.addEventListener('pointerlockerror',()=>{if(state==='play'&&!active)pause('瀏覽器拒絕鎖定滑鼠。請點選繼續，或使用獨立分頁開啟遊戲。');});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&active){if(keyboardView)pause();else document.exitPointerLock?.();}});
document.addEventListener('mousemove',e=>{
 if(!active||keyboardView||document.pointerLockElement!==$('view')||performance.now()<ignoreMouseUntil)return;
 [yaw,pitch]=mouseLook(yaw,pitch,e.movementX,e.movementY,cfg.sensitivity);
});
$('view').addEventListener('mousedown',e=>{if(active&&e.button===0){trigger=true;shotPending=true;e.preventDefault();}});
addEventListener('mouseup',e=>{if(e.button===0)trigger=false;});
document.addEventListener('keydown',e=>{
 if(!active)return;
 if(keyboardView&&e.code==='Escape'){e.preventDefault();pause();return;}
 if(Object.values(keys).includes(e.code)||e.code.startsWith('Arrow'))e.preventDefault();
 if(!held.has(e.code))tapped.add(e.code);held.add(e.code);
});
document.addEventListener('keyup',e=>held.delete(e.code));
$('view').addEventListener('click',()=>{if(state==='play'&&!active)resume();});
const presets=[[.5,30,false,false,false,90],[.7,45,false,true,false,115],[.9,60,true,true,true,150],[1,60,true,true,true,185],[1.2,120,true,true,true,235]];
const roomModes={hunt:'合作狩獵 · 2 人','1v1':'1v1','2v2':'2v2','3v3':'3v3'};
let roomSession=null,roomView=null,roomPoll=null,netBusy=false,lobbyKey='',netSeq=-1,netShots=[],lastNet=0,netStarted=false;
const others=new Map();
const teamLabel=team=>team===0?'藍隊':'橘隊';
async function roomCall(action,body={}){
 const res=await fetch('/api/rooms/'+action,{method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({...roomSession,...body}),signal:AbortSignal.timeout(4200)});
 const data=await res.json().catch(()=>null);
 if(!res.ok||!data?.room)throw new Error(data?.error||'請用多人伺服器網址開啟遊戲');
 return data;
}
function textInput(parent,label,value,max){
 const wrap=document.createElement('label');wrap.textContent=label;
 const input=document.createElement('input');input.value=value;input.maxLength=max;wrap.append(input);parent.append(wrap);
 return input;
}
async function multiplayerMenu(){
 if(roomSession){drawLobby();return;}
 show('多人房間',p=>{
  if(location.protocol==='file:'){line(p,'多人模式請在房主啟動多人伺服器後，使用伺服器網址開啟遊戲。');button(p,'返回',hide);return;}
  const panel=document.createElement('div');panel.className='options';p.append(panel);
  const name=textInput(panel,'遊戲暱稱','',20),code=textInput(panel,'房號',params.get('room')||'',7);
  name.placeholder='玩家';code.placeholder='例如 AB123CD';
  const wrap=document.createElement('label');wrap.textContent='房間模式';
  const select=document.createElement('select');
  for(const [k,label] of Object.entries(roomModes)){const option=document.createElement('option');option.value=k;option.textContent=label;select.append(option);}
  wrap.append(select);panel.append(wrap);
  const status=line(p,'房主開房後，把房號交給同一伺服器的玩家。');status.setAttribute('role','status');
  const connect=async action=>{
   create.disabled=join.disabled=true;
   try{
    const result=await roomCall(action,{name:name.value,code:code.value,mode:select.value});
    roomSession={id:result.id,token:result.token,code:result.room.code};roomView=result.room;
    lastNet=performance.now();lobbyKey='';netStarted=false;drawLobby();
    roomPoll=setInterval(pollRoom,105);
   }catch(error){status.textContent=error.message;create.disabled=join.disabled=false;}
  };
  const create=button(p,'開房',()=>connect('create'),true),join=button(p,'加入房間',()=>connect('join'));
  button(p,'返回',hide);
 });
}
function drawLobby(){
 const room=roomView;
 show(roomModes[room.mode],p=>{
  line(p,'房號 '+room.code+'　'+room.players.length+' / '+room.capacity,'h3');
  for(const person of room.players)line(p,(room.mode==='hunt'?'獵手':teamLabel(person.team))+' · '+person.name+(person.id===room.host?' · 房主':'')+(person.id===roomSession.id?' · 你':''));
  const status=line(p,room.players.length===room.capacity?'人數已齊，可以開始比賽。':'等待玩家加入。');
  if(room.host===roomSession.id)button(p,'開始比賽',async()=>{
   try{acceptRoom((await roomCall('start')).room);}catch(error){status.textContent=error.message;}
  },true,room.players.length!==room.capacity);
  button(p,'複製加入連結',async()=>{
   const url=new URL(location.href);url.search='';url.searchParams.set('room',room.code);
   try{await navigator.clipboard.writeText(url.href);status.textContent='已複製加入連結。';}catch{status.textContent=url.href;}
  });
  button(p,'離開房間',main);
 });
}
function clearPeers(){
 for(const peer of others.values()){peer.mixer?.stopAllAction();peer.avatar.removeFromParent();peer.materials.forEach(m=>m.dispose());}
 others.clear();
}
function leaveRoom(){
 if(!roomSession)return;
 roomCall('leave').catch(()=>{});clearInterval(roomPoll);roomPoll=null;
 roomSession=null;roomView=null;netStarted=false;netShots=[];netSeq=-1;clearPeers();
}
function placeNetworkPlayer(me){
 s=player(me.p);s.p=[...me.p];yaw=me.yaw;pitch=-.045;health=me.hp;
 ammo=[...capacities];loadingAmmo=0;trigger=false;shotPending=false;netShots=[];netSeq=me.seq;
}
function syncPeers(dt){
 if(!roomView||runMode!=='online')return;
 const present=new Set();
 for(const p of roomView.players){
  if(p.id===roomSession.id)continue;
  present.add(p.id);
  let peer=others.get(p.id);
  if(!peer&&enemyAssets.has('bandit')){
   const {model,clips}=enemyAssets.get('bandit'),avatar=cloneSkinned(model);
   const bounds=new T.Box3().setFromObject(avatar),h=bounds.getSize(new T.Vector3()).y;
   avatar.scale.setScalar(1.73/Math.max(.01,h));avatar.position.set(...p.p);avatar.rotation.y=p.yaw+Math.PI;
   const materials=new Set();
   avatar.traverse(o=>{if(o.isMesh){o.frustumCulled=false;o.material=o.material.clone();o.material.color.multiply(new T.Color(p.team===0?0x87b9ff:0xff9b65));materials.add(o.material);}});
   scene.add(avatar);
   const mixer=new T.AnimationMixer(avatar),walk=clips.find(c=>c.name==='Walk'),idle=clips.find(c=>c.name==='Idle');
   peer={avatar,mixer,materials,walk:walk?mixer.clipAction(walk).play():null,idle:idle?mixer.clipAction(idle).play():null,seq:p.seq};
   others.set(p.id,peer);
  }
  if(!peer)continue;
  const dest=new T.Vector3(...p.p),moving=peer.avatar.position.distanceToSquared(dest)>.015;
  if(peer.seq!==p.seq){peer.avatar.position.copy(dest);peer.seq=p.seq;}else peer.avatar.position.lerp(dest,Math.min(1,dt*15));
  const turn=p.yaw+Math.PI-peer.avatar.rotation.y;
  peer.avatar.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt*16);
  peer.walk?.setEffectiveWeight(moving?1:0);peer.idle?.setEffectiveWeight(moving?0:1);peer.mixer.update(dt);
 }
 for(const [id,peer] of others)if(!present.has(id)){peer.mixer?.stopAllAction();peer.avatar.removeFromParent();peer.materials.forEach(m=>m.dispose());others.delete(id);}
}
function acceptRoom(next){
 if(!roomSession)return;
 if(netStarted&&next.phase==='lobby')return;
 roomView=next;lastNet=performance.now();
 if(next.phase==='lobby'){
  const key=JSON.stringify([next.host,next.players.map(p=>p.id)]);
  if(key!==lobbyKey){lobbyKey=key;drawLobby();}
  return;
 }
 const me=next.players.find(p=>p.id===roomSession.id);
 if(!me){main();return;}
 if(next.phase==='play'){
  if(!netStarted){
   netStarted=true;begin(0,'online');placeNetworkPlayer(me);
   if(next.mode!=='hunt')for(const b of bots){b.hp=0;b.model.visible=false;}
   if(!active)pause('多人比賽已開始。點擊繼續遊戲或使用方向鍵控制視角。');
  }
  if(netSeq!==me.seq){placeNetworkPlayer(me);say('已重生',1.15);}
  if(me.hp<health){shake=.25;sound('hit');}
  if(me.frags>(s.netFrags||0)){shotFlash=.23;s.points+=125;s.netFrags=me.frags;}
  health=me.hp;
  if(next.mode==='hunt')next.enemies.forEach((item,i)=>{
   const b=bots[i];if(!b)return;
   b.hp=item.hp;b.model.visible=!!item.hp;
   b.networkPosition=new T.Vector3(item.p[0],item.p[1]+1.08,item.p[2]);b.networkYaw=item.yaw;
   if(!b.networkReady){b.model.position.copy(b.networkPosition);b.networkReady=true;}
  });
 }else if(state!=='onlineResult'){
  active=false;state='onlineResult';document.exitPointerLock?.();volume();clearInterval(roomPoll);
  show(next.result||'比賽結束',p=>{
   line(p,next.mode==='hunt'?'合作狩獵 · 擊倒 '+next.score[0]+' / '+next.enemies.length:'藍隊 '+next.score[0]+' · '+next.score[1]+' 橘隊','h3');
   for(const person of next.players)line(p,person.name+' · 擊倒 '+person.frags);
   button(p,'返回主選單',main,true);
  });
 }
}
async function pollRoom(){
 if(!roomSession||netBusy)return;
 netBusy=true;const current=roomSession;
 try{
  const online=runMode==='online'&&netStarted&&state==='play';
  const body=online?{p:s.p,yaw,shots:netShots.splice(0,2),seq:netSeq}:{};
  const result=await roomCall(online?'move':'state',body);
  if(roomSession===current)acceptRoom(result.room);
 }catch{
  if(roomSession===current&&performance.now()-lastNet>9200){main();show('多人連線已中斷',p=>button(p,'返回',hide,true));}
 }finally{netBusy=false;}
}
$('multiplayer').onclick=multiplayerMenu;
function settings(back){
 show('設定',p=>{
  const options=document.createElement('div');options.className='options';p.append(options);
  const entry=label=>{const l=document.createElement('label');l.append(document.createTextNode(label));options.append(l);return l;};
  const select=(label,key,choices,onChange)=>{
   const input=document.createElement('select');
   for(const [value,title] of choices){const opt=document.createElement('option');opt.value=String(value);opt.textContent=title;input.append(opt);}
   input.value=String(cfg[key]);input.onchange=()=>{cfg[key]=typeof cfg[key]==='number'?Number(input.value):typeof cfg[key]==='boolean'?input.value==='true':input.value;onChange?.();quality();volume();save();};entry(label).append(input);
  };
  const slider=(label,key,min,max,stepSize)=>{
   const input=document.createElement('input');input.type='range';Object.assign(input,{min,max,step:stepSize,value:cfg[key]});const l=entry(label+' · '+cfg[key]);
   input.oninput=()=>{cfg[key]=Number(input.value);l.firstChild.textContent=label+' · '+cfg[key];quality();volume();save();};l.append(input);
  };
  select('敵人模型','enemy',Object.entries(enemyNames),refreshEnemies);
  select('畫質預設','quality',[[0,'極低'],[1,'低'],[2,'中'],[3,'高'],[4,'極高']],()=>{
   [cfg.scale,cfg.fps,cfg.shadows,cfg.detail,cfg.textures,cfg.far]=presets[cfg.quality];settings(back);
  });
  slider('渲染解析度比例','scale',.45,1.3,.05);
  select('FPS 上限','fps',[[30,'30'],[45,'45'],[60,'60'],[90,'90'],[120,'120'],[0,'無上限']]);
  const toggle=[[true,'開啟'],[false,'關閉']];
  select('即時陰影','shadows',toggle);select('場景裝飾','detail',toggle);select('高品質場景貼圖','textures',toggle);
  slider('視野距離','far',70,240,5);slider('視野 FOV','fov',55,108,1);slider('滑鼠靈敏度','sensitivity',.25,2.5,.05);
  slider('整體音量','master',0,1,.05);slider('背景音樂','music',0,1,.05);slider('遊戲音效','sfx',0,1,.05);slider('環境音','ambient',0,1,.05);
  select('能量與生命位置','hud',[['left','左下角'],['right','右下角']]);
  const binding=document.createElement('details');line(binding,'自訂按鍵','summary');p.append(binding);
  for(const [action,title] of Object.entries(labels)){
   const b=button(binding,title+' · '+keyName(keys[action]),()=>{
    b.textContent='按下新按鍵 · ESC 取消';
    const listen=e=>{e.preventDefault();if(e.code==='Escape'){b.textContent=title+' · '+keyName(keys[action]);return;}
     const collision=Object.keys(keys).find(k=>k!==action&&keys[k]===e.code);
     if(collision)keys[collision]=keys[action];keys[action]=e.code;save();settings(back);};
    addEventListener('keydown',listen,{once:true,capture:true});
   });
  }
  button(p,'切換全螢幕',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{line(p,'無法切換全螢幕。');}});
  button(p,'返回',back,true);
 });
}
$('start').onclick=()=>begin(initial);
$('continue').onclick=()=>begin(progress.last);
$('training').onclick=()=>begin(2);
$('tutorial').onclick=()=>begin(2,'tutorial');
$('stages').onclick=()=>{startAudio();music('menu');show('關卡選擇',p=>{
 levels.forEach((l,i)=>{const d=document.createElement('div');d.className='card';p.append(d);line(d,l.name,'h3');line(d,l.sub);
  button(d,progress.open.includes(i)?'進入關卡':i===1?'廢棄鑄造廠通關後開放':'冷卻塔天際線通關後開放',()=>begin(i),i===0,!progress.open.includes(i));});
 button(p,'每日挑戰 · '+levels[dailyStage].name,()=>begin(dailyStage,'daily'),true);
 button(p,'返回',hide);
});};
$('records').onclick=()=>show('本地排行榜',p=>{
 line(p,'紀錄與幽靈回放保存在目前的瀏覽器。');
 levels.forEach((l,i)=>line(p,l.name+'　'+(progress.best[i]?fmt(progress.best[i].time)+' · '+progress.best[i].rank:'尚無紀錄')));
 line(p,'今日最佳　'+(progress.daily[today]?fmt(progress.daily[today]):'尚無紀錄'));
 button(p,'每日挑戰',()=>begin(dailyStage,'daily'),true);button(p,'返回',hide);
});
$('settings').onclick=()=>settings(hide);
$('gear').onclick=()=>show('道具與成就',p=>{
 line(p,'M4A1 外觀與脈衝掃描器','h3');line(p,'按滑鼠左鍵攻擊巡檢機，R 裝填。方向鍵模式也可用 V 攻擊。');line(p,keyName(keys.grapple)+' 啟動勾爪。'+keyName(keys.tool)+' 可啟用干擾脈衝，讓附近的巡檢機暫停。');
 line(p,'推進電容 · '+(progress.xp>=90?'已解鎖':'90 XP 解鎖'),'h3');
 line(p,'按 '+keyName(keys.swap)+' 切換。使用推進電容可獲得短暫加速。');
 line(p,'經驗值 '+progress.xp+' XP');line(p,progress.badges.length?progress.badges.join('　·　'):'尚未解鎖成就');button(p,'返回',hide,true);
});
$('credits').onclick=()=>show('製作與授權',p=>{
 line(p,'《生死瞬間 LIFE OR DEATH》開發版 0.1');
 line(p,'工業場景模型來自 Mint。M4A1 外觀來自 nisu／3DModelsCC0，手槍來自 Flat Guns West，手部來自 Robin Lamb，巡檢機來自 Quaternius。');
 line(p,'音樂 Darkest Child 與 The Descent 由 Kevin MacLeod 創作，採 CC BY 4.0 授權。');
 const a=document.createElement('a');a.href=window.LIFE_OR_DEATH_LICENSE_URL??'./ASSETS.md';a.target='_blank';a.rel='noopener';a.textContent='完整素材與授權清單';p.append(a);
 button(p,'返回',hide,true);
});
function shoot(eyePoint){
 if(loadingAmmo>0||fireCooldown>0)return;
 if(ammo[tool]<=0){loadingAmmo=1.1;sound('click');return;}
 ammo[tool]--;fireCooldown=tool?.27:.114;feedback=.105;shotFlash=.12;
 sound('shot');shake=.031;
 if(runMode==='online'){if(netShots.length<4)netShots.push(direction().toArray());return;}
 const targets=bots.filter(b=>b.hp>0).map(b=>({bot:b,center:[b.model.position.x,b.y+.91,b.model.position.z],radius:.79}));
 const hit=targetHit(eyePoint,direction().toArray(),world,targets,64);
 if(!hit)return;
 const bot=hit.bot;
 bot.hp-=tool?59:37;bot.freeze=.23;sound('impact');shotFlash=.21;
 if(bot.hp<=0){
  bot.model.visible=false;eliminated++;s.points+=125;
  say(level.openYard&&eliminated===bots.length?'區域已清除 · 前往撤離點':'已擊倒敵人',1.8);
 }
}
function update(){
 elapsed+=DT;
 const press=id=>tapped.has(keys[id]), down=id=>held.has(keys[id]);
 if(keyboardView){
  yaw+=(Number(held.has('ArrowLeft'))-Number(held.has('ArrowRight')))*DT*1.8;
  pitch=clamp(pitch+(Number(held.has('ArrowUp'))-Number(held.has('ArrowDown')))*DT*1.55,-1.48,1.48);
 }
 const eyePoint=[s.p[0],s.p[1]+Math.min(eye,s.height===1?.88:1.49),s.p[2]];
 fireCooldown=Math.max(0,fireCooldown-DT);shotFlash=Math.max(0,shotFlash-DT);
 if(loadingAmmo>0){loadingAmmo-=DT;if(loadingAmmo<=0){ammo[tool]=capacities[tool];sound('click');}}
 if(!s.mantle&&(trigger||shotPending||tapped.has('KeyV')||(keyboardView&&held.has('KeyV'))))shoot(eyePoint);
 shotPending=false;
 if(press('reload')&&ammo[tool]<capacities[tool]&&loadingAmmo<=0){loadingAmmo=1.12;sound('click');}
 if(press('grapple')&&!s.mantle){
  const was=!!s.rope,hit=ray(eyePoint,direction().toArray(),world);
  if(attach(s,hit)){sound(was?'release':'attach');feedback=.2;if(runMode==='tutorial'&&tutorialStep>=1)tutorialStep=2;}
  else say(s.energy<15?'勾爪能量不足':'瞄準 46 公尺內的場景表面',1.05);
 }
 if(press('swap')&&progress.xp>=90){tool=1-tool;loadingAmmo=0;feedback=.25;sound('click');say(tool?'推進電容':'脈衝掃描器',1.2);}
 if(press('tool')&&itemEnergy>=40&&runMode!=='online'){
  itemEnergy-=40;feedback=.34;sound('pulse');
  if(tool){boost=.75;say('推進電容啟動',.8);}
  else {
   for(const b of bots)if(b.model.position.distanceTo(new T.Vector3(...s.p))<13)b.freeze=3.5;
   s.points+=20;say('干擾脈衝',.8);
  }
 }
 if(boost>0){const d=direction();s.v[0]+=d.x*DT*17;s.v[2]+=d.z*DT*17;boost-=DT;}
 feedback=Math.max(0,feedback-DT);invuln=Math.max(0,invuln-DT);itemEnergy=Math.min(100,itemEnergy+DT*11);
 const args={x:Number(down('right'))-Number(down('left')),z:Number(down('forward'))-Number(down('back')),yaw,run:down('run'),jump:press('jump'),slide:press('slide'),roll:press('roll')};
 const grounded=s.ground,slid=s.slide,attached=!!s.rope,wasClimbing=!!s.mantle;
 const fallingSpeed=s.v[1];
 step(s,args,world);
 if(s.mantle&&!wasClimbing){say('攀上牆緣',.67);sound('slide');}
 if(args.jump&&s.v[1]>5){jumpPose=.28;sound('jump');if(runMode==='tutorial')tutorialStep=Math.max(tutorialStep,1);}
 if(s.ground&&!grounded){sound('land');shake=.14;landDip=clamp(-fallingSpeed*.009,.035,.12);}
 if(s.slide>0&&slid<=0)sound('slide');
 if(attached&&!s.rope)sound('release');
 const speed=Math.hypot(s.v[0],s.v[2]);
 gait+=DT*speed*2.65;landDip*=Math.exp(-DT*11);jumpPose=Math.max(0,jumpPose-DT);
 if(s.ground&&speed>2.8&&elapsed>=stepAt){stepAt=elapsed+clamp(2.7/speed,.18,.4);sound('step');}
 if(runMode==='tutorial'&&tutorialStep===2&&s.rope&&args.x)tutorialStep=3;
 tapped.clear();
 if(runMode==='online'){if(s.p[1]<-13&&!s.resetRequested){s.resetRequested=true;roomCall('reset').then(r=>acceptRoom(r.room)).catch(()=>{s.resetRequested=false;});}return;}
 for(const b of bots){
  if(b.hp<=0)continue;
  b.freeze=Math.max(0,b.freeze-DT);
  if(!b.freeze)b.phase+=DT*(index===3?1.35:.89);
  const px=b.model.position.x,pz=b.model.position.z;
  let tx=b.x+Math.sin(b.phase)*Math.min(b.w*.24,3);
  let tz=b.z+Math.cos(b.phase*.66)*Math.min(b.d*.16,2.5);
  if(level.openYard&&b.y===0&&Math.abs(s.p[1]-b.y)<1.6&&Math.hypot(s.p[0]-px,s.p[2]-pz)<12){
   tx=clamp(s.p[0],b.x-7,b.x+7);tz=clamp(s.p[2],b.z-7,b.z+7);
  }
  const d=Math.hypot(tx-px,tz-pz),speed=b.freeze?0:Math.min(d,DT*2.7);
  const dx=d>.001?(tx-px)/d*speed:0,dz=d>.001?(tz-pz)/d*speed:0;
  const safe=(x,z)=>!world.some(v=>v.hi[1]>b.y+.17&&v.lo[1]<b.y+1.4&&x+.44>v.lo[0]&&x-.44<v.hi[0]&&z+.44>v.lo[2]&&z-.44<v.hi[2]);
  const x=safe(px+dx,pz)?px+dx:px,z=safe(x,pz+dz)?pz+dz:pz;
  b.model.position.set(x,b.y+1.08,z);
  if(d>.08&&!b.freeze)b.model.rotation.y=Math.atan2(tx-px,tz-pz);
  b.rotor.rotation.y+=DT*(b.freeze?1:26);
  if(!b.freeze&&b.mixer){
   const moving=Math.abs(x-px)+Math.abs(z-pz)>.0001;
   b.walk?.setEffectiveWeight(moving?1:0);b.idle?.setEffectiveWeight(moving?0:1);b.mixer.update(DT);
  }
  if(!b.freeze&&invuln===0&&Math.hypot(s.p[0]-x,s.p[1]-b.y,s.p[2]-z)<1.27){health-=28;invuln=1.1;shake=.35;sound('hit');say('被敵人擊中',.9);}
 }
 for(let j=checkpoint;j<level.zones.length;j++){
  const sp=level.spawns[j+1];
  if(s.ground&&Math.hypot(s.p[0]-sp[0],s.p[2]-sp[2])<5.5&&Math.abs(s.p[1]-sp[1])<.2){checkpoint=j+1;say('已抵達檢查點 '+checkpoint);}
 }
 if(s.p[1]<-13||health<=0){drops++;elapsed+=3;reset();say('已回到最近的檢查點 · +3 秒');}
 if(elapsed>=nextSample&&recording.length<3600){
  nextSample=elapsed+.1;recording.push([Math.round(elapsed*10),...s.p.map(x=>Math.round(x*20))]);
 }
 const [x,y,z]=level.goal;
 if(Math.abs(s.p[0]-x)<2.25&&Math.abs(s.p[1]-y)<2.5&&Math.abs(s.p[2]-z)<1.5){
  if(!level.openYard||eliminated===bots.length)finish();
  else say('撤離點封鎖 · 剩餘 '+(bots.length-eliminated)+' 名敵人',1);
 }
}
const mm=$('map').getContext('2d');
function map(){
 const sx=level.openYard?2.12:3.42,sz=level.openYard?1.56:1.04;
 const x=v=>79+v*sx,z=v=>(level.openYard?32:19)-v*sz;
 mm.clearRect(0,0,158,158);mm.fillStyle='#758081';
 for(const [i,[px,pz,w,d]] of level.spans.entries()){
  mm.fillStyle=level.openYard&&i===0?'#344243':'#758081';
  mm.fillRect(x(px-w/2),z(pz+d/2),w*sx,d*sz);
 }
 if(level.openYard){mm.fillStyle='#7f665c';for(const b of world)if(b.kind==='cargo')mm.fillRect(x(b.lo[0]),z(b.hi[2]),(b.hi[0]-b.lo[0])*sx,(b.hi[2]-b.lo[2])*sz);}
 mm.fillStyle=level.openYard&&eliminated<bots.length?'#e9b076':'#80e2a3';mm.fillRect(x(level.goal[0])-4,z(level.goal[2])-3,8,6);
 mm.fillStyle='#eca376';for(const b of bots){if(b.hp<=0)continue;mm.beginPath();mm.arc(x(b.model.position.x),z(b.model.position.z),2.6,0,Math.PI*2);mm.fill();}
 if(runMode==='online'&&roomView)for(const p of roomView.players){if(p.id===roomSession.id)continue;mm.fillStyle=p.team===0?'#85bfff':'#ffa878';mm.beginPath();mm.arc(x(p.p[0]),z(p.p[2]),3,0,Math.PI*2);mm.fill();}
 mm.save();mm.translate(x(s.p[0]),z(s.p[2]));mm.rotate(-yaw);mm.fillStyle='#fff5d7';
 mm.beginPath();mm.moveTo(0,6);mm.lineTo(-4,-3);mm.lineTo(4,-3);mm.closePath();mm.fill();mm.restore();
}
function renderPlayer(dt){
 if(runMode==='online'&&roomView){
  syncPeers(dt);
  for(const b of bots)if(b.hp>0&&b.networkPosition){
   const moving=b.model.position.distanceToSquared(b.networkPosition)>.01;
   b.model.position.lerp(b.networkPosition,Math.min(dt*14,1));b.model.rotation.y=b.networkYaw;
   b.walk?.setEffectiveWeight(moving?1:0);b.idle?.setEffectiveWeight(moving?0:1);b.mixer?.update(dt);
  }
 }
 const pace=Math.hypot(s.v[0],s.v[2]),crouched=s.height===1;
 const climbPose=climbBlend();
 const stride=s.ground&&!s.mantle?Math.min(pace/12,1):0;
 eye+=((crouched?.83:1.49)-eye)*Math.min(dt*12,1);
 if(crouched)eye=Math.min(eye,.88);
 shake=Math.max(0,shake-dt*2);
 const bob=Math.sin(gait*2)*stride*.035;
 cam.position.set(s.p[0],s.p[1]+eye+bob-landDip+shake*Math.sin(elapsed*45)*.13,s.p[2]);
 const rollPose=s.roll>0?Math.sin(s.roll/.64*Math.PI):0;
 cam.rotation.set(viewPitch(),yaw,rollPose*.25+Math.sin(gait)*stride*.011,'YXZ');
 cam.fov=cfg.fov+Math.min(11,pace*.33)+(s.rope?3:0);cam.updateProjectionMatrix();
 aim=ray(cam.position.toArray(),direction().toArray(),world);
 const front=ray(cam.position.toArray(),[-Math.sin(yaw),0,-Math.cos(yaw)],world,1.24);
 wallTuck+=((front?1-front.d/1.24:0)-wallTuck)*Math.min(1,dt*15);
 $('reticle').classList.toggle('hit',shotFlash>.14);
 $('reticle').classList.toggle('ready',!!aim&&aim.d>=1.5&&s.energy>=15);
 const tutorialHints=['WASD 移動 · SHIFT 奔跑 · SPACE 跳躍','再按一次跳躍可二段跳 · 瞄準表面按勾爪鍵','牽引期間按 A、D 微調 · 再按勾爪鍵解除','CTRL 滑鏟 · Q 翻滾 · 跳向矮牆上緣並往前攀上'];
 $('hint').textContent=runMode==='tutorial'?tutorialHints[tutorialStep]:s.rope?'牽引中 · '+keyName(keys.grapple)+' 解除':aim&&aim.d>=1.5?keyName(keys.grapple)+' · '+Math.round(aim.d)+' m':'';
 $('notice').textContent=elapsed<noticeUntil?noticeText:'';
 $('stageLabel').textContent=level.name+(runMode==='daily'?' · 每日挑戰':'');
 $('timer').textContent=fmt(elapsed);$('checkpoint').textContent=level.openYard?enemyNames[cfg.enemy]+' '+eliminated+' / '+bots.length:'檢查點 '+checkpoint+' / '+level.zones.length;
 if(runMode==='online'&&roomView){
  $('stageLabel').textContent=roomModes[roomView.mode]+' · '+level.name;
  $('timer').textContent=fmt(roomView.remaining);
  $('checkpoint').textContent=roomView.mode==='hunt'?'擊倒 '+roomView.score[0]+' / '+roomView.enemies.length:'藍隊 '+roomView.score[0]+' : '+roomView.score[1]+' 橘隊 · 你是'+teamLabel(roomView.players.find(p=>p.id===roomSession.id)?.team??0);
 }
 $('health').textContent='生命 '+health+' / 100';
 $('ammo').textContent=loadingAmmo>0?'裝填中…':('彈量 '+ammo[tool]+' / '+capacities[tool]);
 $('ammo').classList.toggle('low',ammo[tool]===0);
 $('energy').textContent='勾爪 '+Math.floor(s.energy)+'% · 道具 '+Math.floor(itemEnergy)+'%';
 $('motion').textContent=(pace*3.6).toFixed(0)+' km/h · 技巧 '+s.points+(s.combo>1?' ×'+s.combo:'');
 map();
 const reloadPose=loadingAmmo>0?Math.sin(loadingAmmo/1.12*Math.PI):0;
 const sprint=stride*Number(pace>9.4),airPose=clamp(s.v[1]*.008,-.1,.08);
 toolRig.position.set(Math.sin(gait)*stride*.035,bob*.85-feedback*.055-landDip*.55,feedback*.19);
 toolRig.rotation.z=-cam.rotation.z*.55+reloadPose*.17;
 equipment.forEach((item,i)=>{
  item.visible=tool===i;
  item.position.y=-.233-climbPose*.56-sprint*.055-wallTuck*.09;
  item.position.z=-.72+wallTuck*.26;
  item.rotation.x=-feedback*.55+reloadPose*.38+wallTuck*.42+climbPose*.68+airPose-jumpPose*.22;
  item.rotation.y=(s.rope?-.055:0)+Math.sin(gait)*stride*.021+wallTuck*.18;
 });
 if(hands){
  hands.position.x=.246-climbPose*.22;
  hands.position.y=(tool?-.29:-.317)+feedback*.013+climbPose*.29;
  hands.position.z=(tool?-.54:-.619)-climbPose*.18;
  hands.rotation.x=-feedback*.07-climbPose*.73+airPose;
  hands.rotation.z=-climbPose*.29;
 }
 const cable=s.rope?.hit||s.retract;
 ropeMesh.visible=!!cable;
 if(cable){
  cam.updateMatrixWorld();
  const start=cam.localToWorld(new T.Vector3(.27,-.23,-.84)),end=new T.Vector3(...cable.p);
  if(s.retract&&!s.rope)end.lerp(start,1-s.retract.time/.18);
  ropePositions.set([...start.toArray(),...end.toArray()]);ropeGeometry.attributes.position.needsUpdate=true;
 }
 const best=progress.best[index]?.ghost;
 ghost.visible=false;
 if(best?.length>1&&elapsed<=best.at(-1)[0]/10){
  let lo=0,hi=best.length-1;
  while(hi-lo>1){const mid=Math.floor((lo+hi)/2);if(best[mid][0]<=elapsed*10)lo=mid;else hi=mid;}
  const a=best[lo],b=best[hi],alpha=clamp((elapsed*10-a[0])/Math.max(1,b[0]-a[0]),0,1);
  ghost.position.set(...a.slice(1).map((v,i)=>(v+(b[i+1]-v)*alpha)/20));ghost.visible=ghost.position.distanceTo(cam.position)>2;
 }
}
let prevTime=performance.now();
function loop(now){
 requestAnimationFrame(loop);
 if(cfg.fps&&now-prevTime+1.5<1000/cfg.fps)return;
 const dt=clamp((now-prevTime)/1000,0,.12);prevTime=now;
 if(active){
  acc+=dt;while(acc>=DT&&active){update();acc-=DT;}
 }
 if(state==='menu'){
  cam.fov=cfg.fov;cam.updateProjectionMatrix();
  cam.position.set(12.3+Math.sin(now/5000)*2.2,7.4,13.3);
  cam.lookAt(-1,2.3,-39);
  ropeMesh.visible=false;ghost.visible=false;
 }else if(s)renderPlayer(dt);
 const focus=state==='menu'?-21:Math.round(cam.position.z/12)*12;
 sun.target.position.set(0,1,focus);
 sun.position.copy(sun.target.position).addScaledVector(sunDirection,76);
 skyDome.position.copy(cam.position);skyDome.scale.setScalar(cam.far*.87);
 renderer.autoClear=true;renderer.render(scene,cam);
 if(state!=='menu'){renderer.autoClear=false;renderer.clearDepth();renderer.render(rigScene,rigCam);}
}
requestAnimationFrame(loop);






