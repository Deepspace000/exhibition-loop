import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
export const anchor=Object.freeze({latitude:-27.37,longitude:153.18});
export const PERIOD=119;
export function localPoint(lat,lon,height=0){
 return new T.Vector3((lon-anchor.longitude)*98945,height,(anchor.latitude-lat)*110805);
}
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=(t,a,b)=>{const x=clamp((t-a)/(b-a));return x*x*(3-2*x)};
const lerp=(a,b,t)=>a+(b-a)*t;
const deck=1.46,H=2.89,yard=2*2.905;
function transfer(t,z,s){
 const bottom=s.shipLevel,sea=s.shipZ;
 const x=61*ease(t,28,36),sz=lerp(sea,16,ease(t,9,16));
 const sy=lerp(bottom,37,ease(t,3,9))+(deck-37)*ease(t,16,24);
 const gz=lerp(16,z,ease(t,43,50)),gy=lerp(deck,13,ease(t,39,43))+(yard-13)*ease(t,50,54);
 return {
  ship:[0,sy+H+6*(1-ease(t,0,3))+13*ease(t,24,28),sz],
  truck:[x,0,16],
  bay:[61,gy+H+10*(1-ease(t,36,39))+6*ease(t,54,58),gz],
  box:t<=24?[0,sy,sz]:t<=39?[x,deck,16]:[61,gy,gz],
  stage:t<3?'Locking at ship':t<9?'Hoisting from ship':t<16?'Crossing quay':t<24?'Lowering onto chassis':t<28?'Releasing chassis':t<36?'Hauling inland':t<39?'Yard pickup':t<43?'Yard hoist':t<50?'Crossing stacks':'Lowering to stack'
 };
}
export function cycle(seconds,s) {
 const absolute=Math.max(0,seconds)+s.phase*PERIOD,n=Math.floor(absolute/PERIOD),t=absolute%PERIOD;
 const reverse=t>59.5,swap=n%2===1;
 const inbound=swap?57:48,outbound=swap?48:57;
 const r=transfer(reverse?PERIOD-t:t,reverse?outbound:inbound,s);
 if(t>58&&t<61)r.bay[2]=lerp(inbound,outbound,ease(t,58,61));
 const a=reverse?[61,yard,inbound]:r.box;
 const b=reverse?r.box:[61,yard,outbound];
 r.containers=swap?[b,a]:[a,b];r.elapsed=t;r.unloaded=n+(t>=54?1:0);r.loaded=n+(t>=116?1:0);
 if(t>=54&&t<=65)r.stage='Exchanging stacks';
 else if(reverse)r.stage=t<69?'Lifting export':t<76?'Crossing yard':t<80?'Loading chassis':t<83?'Releasing cargo':t<91?'Hauling to quay':t<95?'Locking at quay':t<103?'Quayside lift':t<110?'Crossing ship':t<116?'Lowering into bay':'Releasing aboard';
 return r;
}
function group(parent,name,pos,yaw=0){
 const g=new T.Group();g.name=name;g.position.fromArray(pos);g.rotation.y=yaw;parent.add(g);return g;
}
function box(g,w,h,d,color,x,y,z){
 const o=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color,roughness:.71}));
 o.position.set(x,y,z);g.add(o);return o;
}
function hoist(g,copy,x,railY,quay){
 const head=copy(g,'spreader'),trolley=quay?copy(g,'trolley'):box(g,10.7,1.04,4.6,0xf1b743,x,railY,0);
 const ropes=new T.InstancedMesh(new T.BoxGeometry(.091,1,.091),new T.MeshStandardMaterial({color:0x242f35}),8);
 ropes.frustumCulled=false;g.add(ropes);
 const dummy=new T.Object3D();
 return ([cx,y,z])=>{
  head.position.set(x,y,z);trolley.position.set(x,railY,z);
  for(let k=0;k<8;k++){
   const xx=k%4, dx=xx<2?-1:1, dz=k>=4?1:-1;
   dummy.position.set(x+dx*(4.5+.33*(xx%2)),(y+railY)/2,z+dz*.92);
   dummy.scale.y=railY-y;dummy.updateMatrix();ropes.setMatrixAt(k,dummy.matrix);
  }
  ropes.instanceMatrix.needsUpdate=true;
 };
}
function station(parent,s,k,copy){
 const g=group(parent,'Crane '+s.terminal,s.origin,s.yaw);
 const ship=hoist(g,copy,0,48.24,true),bay=hoist(g,copy,61,19.7,false);
 const tractor=copy(g,'tractor'),cargo=[copy(g,'liftBox'+[4,8,1][k]),copy(g,'liftBox'+[5,6,9][k])];
 return t=>{
  const state=cycle(t,s);ship(state.ship);bay(state.bay);tractor.position.fromArray(state.truck);
  for(let i=0;i<2;i++)cargo[i].position.fromArray(state.containers[i]);
  return state;
 };
}
function freight(root,copy,pts){
 const g=group(root,'BMT freight consist',[0,0,0]);
 const line=new T.CurvePath();
 for(let j=1;j<pts.length;j++)line.add(new T.LineCurve3(new T.Vector3(...pts[j-1]),new T.Vector3(...pts[j])));
 const len=line.getLength(),cars=[];
 for(let i=0;i<16;i++){
  const o=group(g,'Rail '+i,[0,0,0]);const loco=i===0||i===15;
  const m=copy(o,loco?'locomotive':'flatcar');if(i===15)m.rotation.y=Math.PI;
  if(!loco)copy(o,'liftBox'+[6,4,1,9,5,8][i%6]).position.set(1.32,1.45,0);
  cars.push(o)
 }
 const d=new T.Vector3();
 return t=>{
  const front=312+(len-333)*(.5-.5*Math.cos((t+116)*Math.PI/245));
  cars.forEach((o,i)=>{
   const a=line.getPoint((front-i*19.96-7.34)/len),b=line.getPoint((front-i*19.96+7.34)/len);
   o.position.lerpVectors(a,b,.5);d.subVectors(b,a);o.rotation.y=-Math.atan2(d.z,d.x)
  });
  return cars[7].position;
 };
}
function bulk(parent,def){
 const g=group(parent,'Bulk transfer '+def.id,def.position,def.yaw-Math.PI/2);
 const color=def.kind==='coal'?0x3e3934:0xe3ae50;
 const parts=new T.InstancedMesh(new T.BoxGeometry(.29,.29,.29),new T.MeshStandardMaterial({color}),102);parts.frustumCulled=false;g.add(parts);
 const o=new T.Object3D(),loads=[];
 for(const s of [-1,1]){
  const pile=new T.Mesh(new T.ConeGeometry(1,1,20),parts.material);
  pile.position.set(s*26,10.85,0);g.add(pile);loads.push(pile);
 }
 return t=>{
  const fill=clamp(t/155);parts.visible=t<155;
  for(let i=0;i<102;i++){
   const h=(t*.81+i*.61803)%1;
   o.position.set((i%2?26:-26)+(def.kind==='coal'?3.42:-2.31)+.54*Math.sin(51*i),15.1-h*h*4.15,.61*Math.cos(13*i));
   o.updateMatrix();parts.setMatrixAt(i,o.matrix)
  }
  parts.instanceMatrix.needsUpdate=true;
  loads.forEach(m=>{m.scale.set(2.1+8*fill,1.16+2.31*fill,1.93+7*fill);m.position.y=10.77+m.scale.y*.5});
 }
}
function rollOff(parent,def,copy){
 const g=group(parent,'Vehicle discharge',def.position,def.yaw-Math.PI/2);
 const cars=Array.from({length:8},(_,i)=>copy(g,'auto'+[0,2,3][i%3]));
 return t=>cars.forEach((o,i)=>{
  const a=t-i*4.8; o.visible=a>=0;
  const u=clamp(a/8),v=clamp((a-8)/13),dx=-12*u+(-28+i*3.15)*v;
  o.position.set(-69+dx,5.23-1.4*u,16.5+24.8*u+37*v);
  o.rotation.y=lerp(-.452,Math.atan2(-28+i*3.15,37),ease(a,7.4,8.75))*(1-ease(a,18,21));
  o.rotation.x=.054*(1-ease(a,7.6,8.4));
 });
}
// Ribbing is drawn in the shader so a yard of containers needs only twelve triangles per box.
export function corrugate(scene) {
 const cache=new Map();
 scene.traverse(o=>{
  if(!o.isMesh||!/^box\d+$/.test(o.name))return;
  if(!cache.has(o.material)){
   const mat=o.material.clone();
   mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 boxPoint; varying vec3 boxNormal;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nboxPoint=position;boxNormal=normal;');
    shader.fragmentShader='varying vec3 boxPoint; varying vec3 boxNormal;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
     vec3 p=boxPoint;
     float side=abs(boxNormal.z),end=abs(boxNormal.x);
     float ribX=mix(p.x,p.z,end);
     float atten=1.-smoothstep(.045,.35,fwidth(ribX));
     float rib=sin(ribX*22.);
     diffuseColor.rgb*=.94+(.09-.13*side)*rib*atten;
     if(abs(boxNormal.y)<.5){
      if(p.y<.105||p.y>2.76||abs(p.x)>5.96&&side>.5) diffuseColor.rgb*=.63;
      if(end>.5&&abs(abs(p.z)-.82)<.053)diffuseColor.rgb=vec3(.42);
      if(side>.5&&p.x>3.7&&p.x<5.52&&p.y>1.92&&p.y<2.29)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.81,.79,.69),.76);
      if(side>.5&&p.x< -5.08&&p.x> -5.61&&p.y>.28&&p.y<.74)diffuseColor.rgb=vec3(.88,.51,.037);
      diffuseColor.rgb*=.73+.27*smoothstep(0.,1.37,p.y);
     }`);
   };
   mat.customProgramCacheKey=()=> 'fisherman-ribs-v1';cache.set(o.material,mat)
  }
  o.material=cache.get(o.material);
 });
}
export async function loadPort({base=new URL('./',import.meta.url),city=false,animate=true,traffic=true,train=true,shadows=false,ribs=true,position=new T.Vector3(),yaw=0,loader=new GLTFLoader(),readGLB,operations}={}){
 const get=readGLB||(async f=>(await loader.loadAsync(new URL(f,base).href)).scene);
 const data=operations||await (await fetch(new URL('operations.json',base))).json();
 const [island,kit,...ships]=await Promise.all([get(city?'models/island-city.glb':'models/island.glb'),get('models/equipment.glb'),...data.ships.map(d=>get(d.file))]);
 const root=new T.Group();root.name='Fisherman Islands';root.position.copy(position);root.rotation.y=yaw;
 root.add(island);
 const templates={};kit.traverse(m=>{if(m.isMesh)templates[m.name]=m});
 const copy=(parent,key)=>{const m=templates[key].clone();parent.add(m);return m};
 const ops=group(root,'Freight operations',[0,0,0]),extra=[],vessels={};
 ships.forEach((m,i)=>{
  const d=data.ships[i];m.name=d.id;m.position.fromArray(d.position);m.rotation.y=d.yaw;root.add(m);vessels[d.id]=m;
  if(['coal','grain'].includes(d.kind))extra.push(bulk(ops,d));
  if(d.kind==='auto')extra.push(rollOff(ops,d,copy));
 });
 const lifts=data.stations.map((s,k)=>station(ops,s,k,copy));
 if(traffic)extra.push(shuttles(ops,copy,data.stations[0]));
 const rail=train?freight(ops,copy,data.freightTrain):null;
 if(ribs){corrugate(root);surfaces(island)}
 root.traverse(m=>{if(m.isMesh){m.castShadow=shadows&&!['island','quays','railNetwork'].includes(m.name);m.receiveShadow=shadows}});
 let clock=0;
 const port={root,island,vessels,operations:data,paused:!animate,speed:1,states:[],trainPosition:null,
  get time(){return clock},
  seek(t){clock=Math.max(0,t);port.states=lifts.map(fn=>fn(clock));for(const fn of extra)fn(clock);if(rail)port.trainPosition=rail(clock);return port.states},
  update(deltaSeconds){if(!port.paused)port.seek(clock+deltaSeconds*port.speed)},
  dispose(){root.removeFromParent();const gg=new Set(),mm=new Set();for(const r of [root,kit])r.traverse(o=>{if(!o.isMesh)return;gg.add(o.geometry);mm.add(o.material);if(o.isInstancedMesh)o.dispose()});gg.forEach(g=>g.dispose());mm.forEach(m=>m.dispose())}
 };
 port.seek(0);return port
}

function surfaces(island){
 const ground=new Map();
 island.traverse(m=>{
  if(!m.isMesh||!['island','quays','warehouses','bulkTerminals'].includes(m.name))return;
  if(!ground.has(m.material)){
   const material=m.material.clone();
   material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 pLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npLocal=position;');
    shader.fragmentShader=`varying vec3 pLocal;
    float cell(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
    float variation(vec2 p){vec2 t=floor(p);vec2 f=fract(p);f=f*f*(3.-2.*f);
     return mix(mix(cell(t),cell(t+vec2(1,0)),f.x),mix(cell(t+vec2(0,1)),cell(t+1.),f.x),f.y);}
    `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
     vec2 ground=mat2(.5276,.8495,-.8495,.5276)*(pLocal.xz-vec2(-1201.,682.));
     vec2 tile=ground/vec2(8.5,5.8); vec2 edge=abs(fract(tile+.5)-.5);
     float grit=.82+.16*variation(ground*.042)+.083*variation(ground*.73)+.052*cell(floor(ground*6.));
     diffuseColor.rgb*=grit;
     if(pLocal.y>3.54&&pLocal.y<3.85&&ground.x<2560.&&ground.y<430.){
      float joint=1.-smoothstep(.003,.023,min(edge.x,edge.y));
      diffuseColor.rgb*=.635+.14*cell(floor(tile))+.099*variation(ground*.098)-.2*joint*(1.-smoothstep(.04,.31,fwidth(tile.x)));
     }
    `);
   };
   material.customProgramCacheKey=()=> 'fisherman-concrete-v1';
   ground.set(m.material,material)
  }
  m.material=ground.get(m.material);
 });
}

function shuttles(parent,copy,s){
 const root=group(parent,'Apron traffic',s.origin,s.yaw);
 const R=6.5,run=2300,corner=R*Math.PI,total=(run+corner)*2;
 const fleet=Array.from({length:10},(_,i)=>{
  const g=group(root,'Shuttle '+(i+1),[0,0,0]);
  copy(g,'tractor');
  if(i%3!==1)copy(g,'liftBox'+[4,8,1,5,6,9][i%6]).position.y=deck;
  return g;
 });
 return t=>fleet.forEach((g,i)=>{
  const d=(t*5.7+total*(i+.18)/fleet.length)%total;
  const back=d>run+corner,q=back?d-run-corner:d;
  const a=clamp((q-run)/corner)*Math.PI;
  const h=Math.min(q,run)+R*Math.sin(a);
  g.position.set((back?2390-h:90+h)-s.s,-.12,74.5+(back?1:-1)*R*Math.cos(a));
  g.rotation.y=-(back?Math.PI:0)-a;
 });
}
