/*
BRISBANE AIRPORT | THREE.JS FLEET
Claude, save this entire attachment as fleet.js. It is a self-contained ES module.
Integrate it with the existing Brisbane city model and renderer. Keep the train system
and existing camera controls intact. Use the exports directly. No URLs or loaders needed.

import { buildFor, pose } from './fleet.js';
const jet = buildFor('B738', {tail:0xb51529, accent:0xff5262, engine:0xffffff});
scene.add(jet);
jet.position.set(x, apronElevation, z);
jet.rotation.y = yawRadians;
pose(jet, {gear:1, flap:0, spoiler:0, spin:0, night:0});

IDs in order: B738 A320 A21N E190 DH8D A333 B789 A359 B77W A388.
Use buildFor(id, {body, belly, tail, engine, accent, lod}) with optional hex colours.
Each individual type also has a named export, e.g. B738.build({lod:1}).
Default lod 0. Switch to lod 1 at a small screen size, e.g. below 100 pixels length.
Cache prototypes by type, colour and LOD. Clone with clone(true) for repeated aircraft.
Both levels are 1 metre per unit, +Y up, nose +Z, port +X. Position at main gear
ground centre. Use getObjectByName('doorFrontLeft').getWorldPosition(target) for
jet bridges and userData.doorSill for local threshold height. Leave room for wing tips.
Use the common B738, E190, DH8D, A21N and A320 most often around domestic stands.
Mix widebodies at international stands. Reserve a large stand for the A388.
These are representative aircraft, not scheduled flights. Keep the liveries unbranded.
Call pose each frame for animated aircraft. gear 1 down / 0 up, flap and spoiler
0..1, rudder and elevator -1..1, spin absolute radians, night 0..1. Omitted settings
reset to parked. Use the same night value on shared clones. The supplied empty light
markers are in aircraft local space. No lights or external assets are created.
Browser canvas draws the paint atlas. Dimensions and mechanisms are visual approximations.
*/
import * as THREE from 'three';
// Dimensions in metres. Longitudinal stations are measured aft from the nose.
// Each file generated from this source keeps only its own type record.
const types={
// L, span, H, radius, vertical radius, centre height, main station, track/2, nose station
// wing: root LE, root chord, kink LE, kink chord, tip LE, tip chord, rise, wingtip
// engine: semi-track, lip station, axis height, radius, length; fin: root LE, root TE, tip LE, tip TE
// tail: span, root LE, chord, tip LE, chord, root height, rise; doors, preset 
B738:[[39.47,35.8,12.55,1.88,2,3.04,20.65,2.86,5.08],[12.1,7.7,15.95,4.6,21.85,1.18,1.65,'blend'],[4.83,11.65,1.62,1.07,4.3],[28.8,38.32,35.55,37.95],[14.35,31.7,4.65,36.18,1.4,4,1.05],[4.55,-16.84,-17.63,34.15],0],
A320:[[37.57,34.1,11.76,1.975,2.07,3.44,17.97,3.795,5.07],[10.65,7.6,14.32,4.5,19.25,1.5,1.6,'fence'],[5.75,10.75,1.86,1.19,4.15],[27.35,36.1,32.35,35.32],[12.45,29.47,4.54,33.55,1.36,4.3,.74],[5.02,-15.48,-16.34,31.64],2],
A21N:[[44.51,35.8,11.76,1.975,2.07,3.44,21.96,3.795,5.07],[14.64,7.6,18.31,4.5,23.24,1.5,1.6,'shark'],[5.75,14.15,1.87,1.31,4.62],[34.29,43.04,39.29,42.26],[12.45,36.41,4.54,40.49,1.36,4.3,.74],[5.02,-19.5,-20.42,28.76,38.6],1],
E190:[[36.24,28.72,10.57,1.505,1.675,2.96,17.86,2.97,4.04],[11.57,6.08,14.45,3.8,18.34,1.08,1.25,'cant'],[4.6,11.58,1.56,.94,3.78],[26.28,34.88,31.85,34.03],[12.08,28.23,4.27,32.17,1.3,3.8,.72],[4.21,-15.83,31.47],3],
DH8D:[[32.84,28.42,8.34,1.345,1.365,2.16,16.95,4.4,3.12],[12.45,3.73,12.74,2.98,13.53,1.32,.46,'none'],[4.4,10.1,3.09,.73,8.05],[23.32,31.7,28.16,30.48],[11.32,27.2,3.32,29.16,1.33,8.04,.11],[3.76,26.38],0],
A333:[[63.66,60.3,16.83,2.82,2.84,5.12,32.5,5.34,5.3],[19,13.86,26.18,7.7,38.25,1.99,3.55,'cant'],[10.5,19.36,2.69,1.84,6.87],[46.72,61.4,55.65,60.28],[19.4,50.55,7.38,57.05,2.3,6.28,1.14],[5.65,17.22,37.94,55.35],4],
B789:[[62.81,60.12,17.02,2.89,2.96,5.3,31.38,4.92,4.58],[18.22,14.56,25.85,7.17,41.22,.59,4.65,'rake'],[9.82,17.96,2.91,1.99,7.36],[46.88,61.94,56.78,60.52],[20.55,49.74,7.95,56.95,1.93,6.32,1.18],[5.94,16.94,37.08,54.46],5],
A359:[[66.8,64.75,17.05,2.98,3.04,5.37,33.54,5.3,5.04],[19.38,15.12,27.69,8.04,43.84,1.63,4.02,'curl'],[10.83,19.34,2.96,2.07,7.42],[49.49,65.16,59.66,63.78],[19.66,53.18,7.73,59.71,2.16,6.5,1.2],[6.43,18.27,39.78,58.33],3],
B77W:[[73.86,64.8,18.51,3.1,3.13,5.62,37.46,5.48,5.39],[22.12,16.09,30.29,8.6,46.9,.77,3.76,'rake'],[10.78,21.6,3.24,2.14,7.61],[54.5,72.38,65.08,70.42],[21.56,59.05,8.57,66.58,2.46,7,1.52],[6,17.24,29.94,46.69,65.71],4],
A388:[[72.73,79.75,24.09,3.57,4.2,6.13,35.4,6.23,5.31],[19.03,18.39,29.47,10.07,46.29,2.94,5.05,'fence'],[13.95,19.68,3.22,1.99,7.85],[51.38,71.44,63.41,69.36],[30.37,54.5,10.54,64.58,3.39,8.18,1.65],[6.55,17.92,31.08,46.62,59.6],1]
};
const colours=[
 [0xf9fbff,0xe1e6eb,0xbb132c,0xf7f8fb,0xff4752],
 [0xf9fbff,0xd7e1ec,0x123967,0x173860,0x22b8b5],
 [0xd8dfe5,0xa7b4bf,0xf05419,0xff6119,0xffb027],
 [0xf9fcff,0xd0dae3,0x00535b,0xe6f0f3,0x46cabc],
 [0xf0eef1,0xd6d6da,0x67143d,0xdadce2,0xc6955c],
 [0xf9fafc,0xe4eaf0,0x162337,0x202c40,0x7595b6]
];
const tau=Math.PI*2, {sin,cos,abs,sqrt,max,min}=Math;
const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]), mul=(a,k)=>a.map(v=>v*k),
mix=(a,b,k)=>a+(b-a)*k, lerp=(a,b,k)=>add(a,mul(sub(b,a),k)),
dot=(a,b)=>a.reduce((t,v,i)=>t+v*b[i],0),unit=a=>mul(a,1/(Math.hypot(...a)||1)),
cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u], X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
const white=0xffffff,steel=0xa9b5c1, dark=0x202831, tyre=0x22252a, silver=0xd6dde2, panel=0xbfc9d3;
function make(id,opt={}){
 const [[L,B,H,R,V,C,M,G,N],W,E,F,T,doors,preset]=types[id];
 const [body,belly,tail,engine,accent]=['body','belly','tail','engine','accent'].map((k,i)=>opt[k]??colours[preset][i]);
 const low=opt.lod===1,q=id==='DH8D',jumbo=id==='A388',wide=R>2.5,dream=id==='B789',bus=id==='A320'||id==='A21N',maxi=id==='B77W',classic=id==='B738',mask=id==='A359';
 const root=new THREE.Group(); root.name=id;root.userData={length:L,span:B,height:H,mainStation:M,lod:+low};
 // Positive local X is port when the pilot looks toward positive Z.
 const world=([x,y,s])=>[x,y,M-s],dir=([x,y,s])=>[x,y,-s];
 function part(name,p,axis,angle=0){
  const o=new THREE.Group();o.name=name;o.position.set(...world(p));o.userData={axis:unit(dir(axis)),travel:angle};root.add(o);return o;
 }
 function mark(name,p){const o=new THREE.Object3D();o.name=name;o.position.set(...world(p));root.add(o)}
 const cache=new Map(),buffers=new Map();
 function rgb(c){if(!cache.has(c))cache.set(c,new THREE.Color(c).toArray());return cache.get(c)}
 const css=c=>'#'+new THREE.Color(c).getHexString();
 const atlas=typeof document!=='undefined'?document.createElement('canvas'):typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(1024,512):null;
 const ctx=atlas?.getContext?.('2d');let tex=null;
 if(ctx){
  atlas.width=1024;atlas.height=512;
  const a=ctx;
  function rect(x,y,w,h,c){a.fillStyle=c;a.fillRect(x,y,w,h)}
  function path(points,c,width=0){
   a.beginPath();points.forEach(([x,y],i)=>i?a.lineTo(x,y):a.moveTo(x,y));
   if(width){a.strokeStyle=c;a.lineWidth=width;a.stroke()}else{a.fillStyle=c;a.fill()}
  }
  const seam='#29415b75',fine='#34445a38',glint='#ffffffad';
  rect(0,0,1024,512,'#fff');
  // Longitudinal paint strip shared by both sides.
  rect(0,0,1024,158,css(body));
  function sweep(x,c){a.beginPath();a.moveTo(0,119);a.bezierCurveTo(500,119,x-74,150,x,0);a.lineTo(1024,0);a.lineTo(1024,157);a.lineTo(0,157);a.fillStyle=c;a.fill()}
  sweep(834,css(accent));sweep(861,css(tail));
  a.beginPath();a.moveTo(0,102);a.bezierCurveTo(280,132,663,134,737,113);a.lineTo(654,158);a.lineTo(0,158);a.fillStyle=css(belly);a.fill();
  for(let i=0;i<L/1.4;i++)rect(i*1430/L,9,.65,138,'#1525370b');
  for(let i of [25,99,133])rect(0,i,1024,.65,'#1724330c');
  // Wing atlas, span left to right, leading edge at top.
  rect(4,166,508,244,'#e3e8ed');rect(4,166,508,8,'#afbcc8');rect(4,177,508,31,'#d8dfe5');
  rect(6,218,504,112,'#c6cfd7');rect(6,333,504,41,'#d6dce0');
  for(let y of [177,206,215,329,333,372,378,401]){rect(4,y,508,1.1,seam);rect(4,y+1,508,1,glint)}
  for(let x=16;x<512;x+=18){
   rect(x,218,.7,111,fine);rect(x,170,.9,36,seam);
   rect(x+5,316,5,4,'#8293a380');rect(x,333,1,78,seam)
  }
  for(let x=20;x<508;x+=54)path([[x,342],[x+3,346],[x+3,369],[x-3,369],[x-3,346],[x,342]],fine,1);
  // Cowling access panels, latch marks and warning bands.
  for(let x of [532,536,572,576,685,744,771]){rect(x,166,1.35,230,seam);rect(x+1.4,166,1,230,glint)}
  for(let y=174;y<396;y+=54){
   rect(528,y,251,1,fine);rect(580,y+3,7,2,seam);rect(673,y+3,7,2,seam);
   rect(598,y+32,10,2,'#d44837');rect(598,y+35,13,1,seam);
  }
  // Mip-safe white swatch. The cabin glass cutout and door decals share this atlas.
  a.clearRect(784,164,78,120);
  function rounded(x,y,w,h,r,c,b,t){a.beginPath();a.roundRect(x,y,w,h,r);a.fillStyle=c;a.fill();if(t){a.strokeStyle=b;a.lineWidth=t;a.stroke()}}
  rounded(791,172,64,102,dream?30:23,'#ffffff');
  rounded(796,177,54,92,dream?26:19,'#8ea7bc');
  rounded(799,180,48,86,dream?24:16,'#dde8f5');
  rect(867,165,106,238,css(body));rounded(874,172,92,222,17,css(body),'#52606f',3);
  rounded(878,176,84,214,13,'#ffffff08','#ffffffaa',2);
  rect(882,186,76,4,'#b63c31');rect(895,193,46,2,seam);
  rounded(911,216,18,29,8,'#243947',seam,3);rect(924,273,28,6,'#687986');
  rect(929,274,22,2,glint);path([[917,280],[923,269],[946,265]],'#bf3b28',2);
  for(let y of [221,287,345])rect(873,y,6,12,'#85919e');
  rect(884,379,71,4,seam);
  // Fin and neutral inspection panels.
  rect(0,420,508,92,css(tail));path([[0,465],[508,427],[508,433],[0,483]],css(accent));
  for(let y=432;y<512;y+=15)rect(0,y,508,.6,'#10192622');
  for(let x of [16,366,375,480])rect(x,420,1.2,92,'#0f202856');
  rect(535,419,234,90,css(belly));rounded(542,426,220,76,9,css(belly),seam,2);
  for(let x=565;x<765;x+=45)rect(x,429,17,3,seam);
  rect(646,481,17,9,seam);rect(648,482,13,3,glint);
  tex=new THREE.CanvasTexture(atlas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
 }
 const material=(name,roughness,metalness,map=null)=>new THREE.MeshStandardMaterial({name,roughness,metalness,map,vertexColors:true});
 const paint=material('paint',.36,.12,tex),metal=material('metal',.32,.64),glass=material('windows',.21,.18,tex),rubber=material('mechanical',.61,.16);
 glass.alphaTest=.49;glass.alphaToCoverage=true;
 const blank=[1000,480],solid=[blank,blank,blank,blank];
 function face(o,m,c,P,normal,U=solid,S=null){
  let by=buffers.get(o);if(!by)buffers.set(o,by=new Map());
  let b=by.get(m);if(!b)by.set(m,b={p:[],n:[],c:[],uv:[],i:[],v:new Map()});
  let n=unit(cross(sub(P[1],P[0]),sub(P[2],P[0]))),rev=dot(n,normal)>0;
  if(!rev)n=mul(n,-1);
  const idx=P.map((pt,i)=>{
   const norm=S?S[i]:n,uv=U[i],k=pt+'|'+norm+'|'+c+'|'+uv;
   let j=b.v.get(k);if(j!==undefined)return j;
   j=b.p.length/3;b.v.set(k,j);b.p.push(...sub(world(pt),o.position.toArray()));b.n.push(...dir(norm));b.c.push(...rgb(c));b.uv.push(uv[0]/1024,1-uv[1]/512);return j;
  });
  for(let i=1;i<idx.length-1;i++)b.i.push(idx[0],idx[rev?i+1:i],idx[rev?i:i+1]);
 }
 const quadUV=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
 // Closed, capped loft with hard edges. Each section has the same winding.
 function loft(o,m,col,rows,uvFn,colourFn){
  const mid=row=>mul(row.reduce(add),1/row.length),last=rows.length-1;
  rows.forEach((a,i)=>{
   const k=a.length,center=mid(a);
   if(!i||i===last)for(let j=1;j<k-1;j++)face(o,m,col,[a[0],a[j],a[j+1]],sub(center,mid(rows[i?i-1:1])));
   if(i===last)return;
   const b=rows[i+1],bmid=mid(b);
   for(let j=0;j<k;j++){
    let l=(j+1)%k,P=[a[j],a[l],b[l],b[j]];
    face(o,m,colourFn?colourFn(i,j):col,P,sub(mid(P),lerp(center,bmid,.5)),uvFn?.(i,j,l));
   }
  });
 }
 function rod(o,m,c,a,b,r,n=6,r2=r){
  const axis=unit(sub(b,a)),u=unit(cross(axis,abs(axis[0])>.8?Y:X)),v=cross(axis,u);
  const rows=[a,b].map((p,j)=>Array.from({length:n},(_,i)=>add(p,mul(add(mul(u,cos((i+.5)*tau/n)),mul(v,sin((i+.5)*tau/n))),j?r2:r))));
  loft(o,m,c,rows);
 }

 // Asymmetric nose loft. The crown rises through the windscreen while the chin
 // stays low. The aft rings move upward independently of their shrinking radius.
 const nose=q?1.95:classic?2.08:bus?1.81:jumbo?1.44:dream||mask?1.88:1.8;
 const nc=R*nose,wind=jumbo?-.21:q?-.07:0;
 const aft=L-(wide?R*3.75:R*4.25),end=L;
 let rings=[
  [0,.044,-.23+wind,.041],[.028,.238,-.232+wind,.182],[.095,.44,-.218+wind,.323],
  [.24,.65,-.206+wind,.469],[.397,.79,-.186+wind,.607],
  [.555,.89,-.119+wind*.79,.785],[.69,.955,-.026+wind*.37,.931],
  [.84,.988,-.006+wind*.09,.987],[1,1,0,1]
 ].map(([s,...p])=>[s*nc,...p]);
 rings.push([aft,1,0,1],...[ [.18,.978,.026,.966],[.4,.851,.106,.841],[.64,.592,.235,.586],[.82,.355,.319,.36],[.95,.165,.37,.164],[1,.081,.372,.082] ].map(([s,...p])=>[mix(aft,end,s),...p]));
 if(low)rings=[0,2,4,6,8,9,11,13,15].map(i=>rings[i]);
 const seg=low?8:jumbo?24:32;
 function point(r,t,k=1){return [sin(t)*R*r[1]*k,C+V*(r[2]+cos(t)*r[3]*k),r[0]]}
 function hull(s,t,lift=0){
  const i=max(1,rings.findIndex(r=>r[0]>=s)),a=rings[i-1],b=rings[i],step=tau/seg,u=Math.floor(t/step)*step;
  let sample=r=>lerp(point(r,u),point(r,u+step),(t-u)/step);
  return add(lerp(sample(a),sample(b),(s-a[0])/(b[0]-a[0])),[lift*sin(t),lift*cos(t),0])
 }
 function norm(i,t){
  const r=rings[i],a=rings[max(i-1,0)],b=rings[min(i+1,rings.length-1)];
  return unit(cross(sub(point(b,t),point(a,t)),[R*r[1]*cos(t),-V*r[3]*sin(t),0]));
 }
 const bodyUV=p=>[4+1016*p[2]/L,78-67*(p[1]-C)/V];
 for(let i=0;i<rings.length;i++){
  const a=rings[i],b=rings[i+1];
  for(let j=0;j<seg;j++){
   const t=tau*j/seg,v=tau*(j+1)/seg,p=point(a,t),r=point(a,v);
   if(!i||!b)face(root,paint,!i?body:dark,[[0,C+V*a[2],a[0]],p,r],!i?mul(Z,-1):Z);
   if(!b)continue;
   const P=[p,r,point(b,v),point(b,t)],S=[norm(i,t),norm(i,v),norm(i+1,v),norm(i+1,t)];
   face(root,paint,tex?white:(a[0]>L*.8?tail:p[1]<C-.5*V?belly:body),P,S[0],P.map(bodyUV),S);
  }
 }
 const windowY=jumbo?[-.45,2.05]:[q?.24:.35], rowDoors=jumbo?[doors,[12.3,33.67,54.88]]:[doors];
 const doorHeight=q?1.76:wide?2.02:1.87;
 const sill=C+windowY[0]-(q?1.02:1.19);
 mark('doorFrontLeft',[R,sill+doorHeight*.5,doors[0]]);
 root.userData.doorSill=sill;
 function decal(d,s,y,w,h,m,col,uv,offset,steps=1){
  for(let j=0;j<steps;j++){
   let fn=(x,k)=>{let st=s+x*w,r=rings.findIndex(a=>a[0]>=st),a=rings[r-1],b=rings[r],f=(st-a[0])/(b[0]-a[0]);
    let angle=Math.acos(max(-.999,min(.999,((y+h*(.5-k)-C)/V-mix(a[2],b[2],f))/mix(a[3],b[3],f))));
    return hull(st,d*angle,offset)};
   const A=j/steps,D=(j+1)/steps;
   face(root,m,col,[fn(-.5,A),fn(.5,A),fn(.5,D),fn(-.5,D)],mul(X,d),quadUV(uv[0],uv[1]+A*uv[3],uv[2],uv[3]/steps));
  }
 }
 for(const d of [-1,1]){
  // Tapered, framed three-pane flight deck glazing follows the nose on both sides.
  const panes=low?[[.012,1]]:dream?[[.017,.575],[.602,1]]:[[.014,.463],[.489,.754],[.782,1]];
  function cockpit(t,v){
   const front=(classic?.311:.298)+(jumbo?.154:.211)*v;
   const st=nc*(front+(.904+.025*v-front)*t*t);
   const high=hull(nc*front,0)[1], target=high+V*((v-.56)*.043-.026)*t;
   let a=0,b=1.84;
   for(let i=0;i<15;i++){let m=(a+b)/2;if(hull(st,m)[1]>target)a=m;else b=m}
   let p=hull(st,d*(a+b)*.5,R*(low?.046:.013));
   p[2]-=(low?.034:.009)*R*(1-t);
   return p;
  }
  if(mask&&!low){
   // Black surround beyond the glazing, following the A350 visor outline.
   for(let i=0;i<16;i++)for(let j=0;j<4;j++){
    function visor(k,l){
     const t=k/15,v=mix(-.21,.22+1,l/4);
     const p=cockpit(t,v);
     return [p[0]*.996,p[1]-.007,p[2]+.009];
    }
    face(root,paint,0x111720,[visor(i,j),visor(i+1,j),visor(i+1,j+1),visor(i,j+1)],[d*i/16,.45,i/16-1]);
   }
  }
  for(const [l,r] of panes){
   const count=low?4:Math.ceil((r-l)*11);
   for(let j=0;j<count;j++){
    const t=mix(l,r,j/count),u=mix(l,r,(j+1)/count);
    const steps=low?1:3;
    for(let k=0;k<steps;k++){
     let v=k/steps,w=(k+1)/steps;
     const P=[cockpit(t,v),cockpit(u,v),cockpit(u,w),cockpit(t,w)];
     face(root,metal,mask?0x304659:0x1b3245,P,[d*t,.44,t-1]);
    }
   }
  }
  windowY.forEach((offset,level)=>{
   const entries=rowDoors[level];
   if(!low)for(const station of entries){
    const small=station<0,s=abs(station),ht=small?1.06:doorHeight;
    decal(d,s,C+offset-(small?.1:q?.14:.2),small?.66:wide?1.08:.91,ht,paint,tex?white:body,[868,167,104,234],.024,8)
   }
   let start=entries[0]+.94,stop=entries[entries.length-1]-.76;
   let n=Math.floor((stop-start)/(dream?.94:q?.75:wide?.83:.78));
   if(low){
    const sections=jumbo?3:7;
    for(let j=0;j<sections;j++)decal(d,mix(start,stop,(j+.5)/sections),C+offset,(stop-start)/sections*.948,.158,glass,0x516477,[813,202,16,32],.055);
   }else{
    for(let i=0;i<=n;i++){
     const s=mix(start,stop,i/n);
     if(entries.some(v=>abs(abs(v)-s)<(v<0?.38:.79)))continue;
     decal(d,s,C+offset,dream?.355:q?.303:.318,dream?.52:q?.404:.446,glass,0x233749,[786,167,74,112],.015+.009*R);
    }
   }
  });
  if(!low&&d===-1&&!q)for(const station of [L*.246,L*.704]){
   decal(d,station,C-V*.52,wide?3.26:1.8,wide?1.53:.98,paint,tex?white:belly,[537,421,230,86],.03,8)
  }
 }
 // Main lifting surfaces. Each station is [semi-span, leading edge, chord, height, half thickness].
 const [le,ch,kink,kc,te,tc,rise,style]=W,half=B/2,wy=C+V*(q?.78:jumbo?-.61:-.49);
 const cut=style==='curl'?.92:style==='blend'||style==='shark'||style==='cant'?.954:style==='rake'?.81:1;
 const stations=[[0,le,ch,wy,ch*.069],[half*.394,kink,kc,wy+rise*.315,kc*.061],[half*cut,te,tc,wy+rise,tc*.052]];
 if(style==='rake'){
  const last=stations[2];
  last[1]-=wide?5.85:3;last[2]=3.55;last[3]-=dream?1.8:.83;last[4]=.17;
  stations.push([half*.922,te-2.97,2.27,wy+rise-(dream?.85:.42),.098],[half,te,tc,wy+rise,.038])
 }
 const interpolate=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
 function ws(f){
  let s=f*half,i=max(1,stations.findIndex(v=>v[0]>=s-.00001)),a=stations[i-1],b=stations[i];
  return interpolate(a,b,(s-a[0])/(b[0]-a[0]))
 }
 const profile=low?[[0,0],[.32,1],[1,0],[.32,-1]]:[[0,0],[.044,.576],[.19,.94],[.37,1],[.68,.622],[1,.054],[1,-.08],[.65,-.46],[.23,-.67],[.042,-.39]];
 function xyz(r,d,f,h){return [r[0]*d,r[3]+h*r[4],r[1]+r[2]*f]}
 function airfoil(o,d,rows,pr,col,texture=false){
  let uv=(i,j)=>[8+500*rows[i][0]/half,168+238*pr[j][0]];
  loft(o,paint,col,rows.map(r=>pr.map(([f,h])=>xyz(r,d,f,h))),texture?(i,j,l)=>[uv(i,j),uv(i,l),uv(i+1,l),uv(i+1,j)]:null);
 }
 const elev=part('elevator',[0,T[5],T[1]+.72*T[2]],X,-.35);
 for(let d of [1,-1]){
  const suffix=d>0?'L':'R',side=d>0?'Left':'Right';
  // Split the inboard trailing edge away from the wing box for the flaps.
  const f0=q?.117:.146,f1=q?.74:.706;
  const flapRows=[ws(f0),ws(.394),ws(f1)];
  const hinge=flapRows.map(r=>xyz(r,d,.695,0));
  // The centre hinge follows the same straight axis as the two ends.
  let ratio=(.394-f0)/(f1-f0);
  const midH=lerp(hinge[0],hinge[2],ratio);
  flapRows[1][1]=midH[2]-.695*kc;flapRows[1][3]=midH[1];
  const flap=part('flap'+suffix,hinge[0],mul(sub(hinge[2],hinge[0]),d),-.62);
  if(!low){
   airfoil(root,d,[stations[0],flapRows[0]],profile,white,true);
   airfoil(root,d,flapRows,[[0,0],[.044,.576],[.19,.94],[.37,1],[.68,.622],[.695,.582],[.695,-.415],[.65,-.46],[.23,-.67],[.042,-.39]],white,true);
   airfoil(root,d,[flapRows[2],...stations.slice(2)],profile,white,true)
  }else airfoil(root,d,stations,profile,0xdce1e6);
  const flapPr=low?[[.695,.58],[1,.05],[.695,-.41]]:[[.696,.58],[.91,.206],[1,.054],[1,-.08],[.696,-.41]];
  airfoil(flap,d,low?[flapRows[0],flapRows[2]]:flapRows,flapPr,low?panel:white,!low);
  const sr=[interpolate(flapRows[0],flapRows[1],.19),interpolate(flapRows[1],flapRows[2],.85)];
  const sp=sr.map(r=>xyz(r,d,.485,.92));
  const spoiler=part('spoiler'+suffix,sp[0],mul(sub(sp[1],sp[0]),d),.89);
  const pieces=low?1:5;
  for(let j=0;j<pieces;j++){
   const rr=[j+.01,j+.99].map(t=>interpolate(sr[0],sr[1],t/pieces));
   airfoil(spoiler,d,rr,[[.485,.927],[.679,.687],[.679,.57],[.485,.803]],j%2?0xc0cad3:0xcbd4dc)
  }
  let tip=stations.at(-1),pos=xyz(tip,d,.2,.1);
  if(['blend','shark','curl','cant'].includes(style)){
   let h=style==='curl'?2.75:style==='cant'?(wide?1.98:1.38):2.35;
   const rows=[tip,...(low?[]:[[mix(tip[0],half,.58),te+.16*tc,.85*tc,wy+rise+h*.15,.058]]),[half,te+tc*.91,tc*.32,wy+rise+h,.026]];
   airfoil(root,d,rows,[[0,0],[.26,1],[1,0],[.26,-1]],tail);
   pos=xyz(rows.at(-1),d,.2,0);
  }else if(style==='fence'){
   let h=jumbo?1.37:.75;
   loft(root,paint,tail,[-.044,0].map(t=>[[.01,0],[.57,1],[.86,1],[.89,-.71],[.66,-.71]].map(([s,y])=>[d*(half+t),tip[3]+y*h,te+tc*s])));
  }
  mark('nav'+side,pos);mark('strobe'+suffix,xyz(tip,d,.85,0));mark('landing'+suffix,xyz(ws(.139),d,0,0));
  const [span,s,c,t,h,y,r]=T;
  const tailRows=[[0,s,c,y,c*.045],[span/2,t,h,y+r,h*.049]];
  airfoil(root,d,tailRows,[[0,0],[.27,1],[.715,.49],[.715,-.36],[.27,-.65]],0xdce2e7);
  const halfElev=part('elevator'+suffix,xyz(tailRows[0],d,.72,0),mul(sub(xyz(tailRows[1],d,.72,0),xyz(tailRows[0],d,.72,0)),d),-.35);
  elev.add(halfElev);
  airfoil(halfElev,d,tailRows,[[.72,.46],[1,0],[.72,-.35]],0xc3cdd6);halfElev.position.set(0,0,0);
  if(!low){
   const light=xyz(ws(.139),d,0,0);
   rod(root,metal,0xe9f4ff,add(light,[-.145,0,.042]),add(light,[.145,0,.042]),wide?.113:.079,8);
   const lens=xyz(tip,d,.245,.03);
   rod(root,metal,d>0?0xc71427:0x007e65,add(lens,[-d*.067,0,-.08]),add(lens,[-d*.067,0,.165]),.065,6)
  }
  if(!low)for(const f of [.257,.47,.635]){
   const r=ws(f),a=xyz(r,d,.55,-.44),b=xyz(r,d,1.109,-.36);
   rod(root,paint,0xbac3ca,a,lerp(a,b,.73),r[4]*.37,6,r[4]*.53);
   rod(root,paint,0xbac3ca,lerp(a,b,.73),b,r[4]*.53,6,.036)
  }
 }
 // Fin and swept rudder.
 const base=C+V*.53;
 const fins=[[F[0],F[1],base,R*.164],[F[2],F[3],H,R*.041]];
 const fin=(v,f,x)=>[v[3]*x,v[2],mix(v[0],v[1],f)];
 const rudder=part('rudder',fin(fins[0],.72,0),sub(fin(fins[1],.72,0),fin(fins[0],.72,0)),.49);
 function vertical(o,pr){
  const uv=(i,j)=>[6+pr[j][0]*493,505-i*81];
  loft(o,paint,tail,fins.map(v=>pr.map(([f,x])=>fin(v,f,x))),(i,j,k)=>[uv(i,j),uv(i,k),uv(i+1,k),uv(i+1,j)],()=>tex?white:tail)
 }
 vertical(root,[[0,0],[.25,1],[.718,.51],[.718,-.51],[.25,-1]]);
 vertical(rudder,[[.72,.5],[1,0],[.72,-.5]]);
 mark('navTail',[0,C+.37*V,end]);mark('beaconTop',[0,C+V,L*.411]);mark('beaconBottom',[0,C-V*(q?1:1.076),L*.465]);


 // Revolved shells use axial/radial pairs. Negative axial steps form the intake.
 function lathe(o,p,profile,n,surface,flat=false,chev=false){
  function at(i,j){
   const [s,r]=profile[i],t=tau*j/n;
   const dy=flat?max(-.87*E[3],sin(t)*r):sin(t)*r;
   return add(p,[cos(t)*r,dy,s+(chev&&i===8&&j%2?.285:0)]);
  }
  for(let i=0;i<profile.length-1;i++){
   const [m,col,map]=surface(i),[s,r]=profile[i],[s2,r2]=profile[i+1];
   const u=t=>unit([cos(t)*(s2-s),sin(t)*(s2-s),r-r2]);
   for(let j=0;j<n;j++){
    let a=u(tau*j/n),b=u(tau*(j+1)/n);
    const uv=(k,f)=>[529+min(245,245*profile[k][0]/profile.at(-1)[0]),168+221*f/n];
    face(o,m,col,[at(i,j),at(i,j+1),at(i+1,j+1),at(i+1,j)],a,map?[uv(i,j),uv(i,j+1),uv(i+1,j+1),uv(i+1,j)]:solid,[a,b,b,a]);
   }
  }
  for(const i of [0,profile.length-1]){
   for(let j=1;j<n-1;j++)face(o,rubber,dark,[at(i,0),at(i,j),at(i,j+1)],i?Z:mul(Z,-1))
  }
 }
 function motors(d,outside){
  let [x,s,y,r,len]=E;if(outside){x=25.55;s=28.21;y=4.87}
  let suffix=(d>0?'L':'R')+(outside?'Outer':''),p=[x*d,y,s],z=mul(Z,-1);
  const hub=add(p,[0,0,q?0:len*.178]),fan=part((q?'prop':'fan')+suffix,hub,z);
  if(q){
   const prof=low?[[0,.51],[1,.75],[6,.66],[8,.18]]:[[0,.445],[.51,.669],[1.74,.773],[3.64,.788],[6.25,.684],[7.72,.396],[8.05,.138]];
   lathe(root,p,prof,low?6:18,i=>[paint,i>4?belly:engine,true]);
   if(!low){
    lathe(root,add(p,[0,-.53,.14]),[[0,.214],[.56,.337],[1.7,.27],[2.37,.05]],12,i=>[paint,engine]);
    lathe(root,add(p,[d*.6,-.22,2.24]),[[0,.21],[.92,.24],[1.28,.193]],10,i=>[metal,0x69767b]);
    lathe(fan,p,[[-.89,.045],[-.58,.288],[-.18,.376],[.11,.388]],16,i=>[metal,0x444d58])
   }
  }else{
   const n=low?6:jumbo?14:dream?26:24;
   const prof=(low?[[.21,.76],[0,.917],[.58,1],[1,.51]]:[
    [.22,.782],[.064,.813],[.009,.844],[0,.903],[.037,.971],[.162,1],[.52,.986],[.677,.938],[.744,.895],[.713,.76],[.62,.53],[.887,.491],[.947,.44],[.926,.279],[1,.128]
   ]).map(([f,h])=>[len*f,r*h]);
   lathe(root,p,prof,n,i=>low?[paint,i===0?dark:engine]:
    i===0?[rubber,0x3a444f]:i<=3?[metal,i===1?0x8896a5:0xe8eef2]:i<=7?[paint,engine,true]:i<10?[rubber,0x303843]:[metal,[0x787979,steel,0x515661,0x767370][i-10]],classic,dream);
   // Pylon shoulder meets the lower surface aft of the fan.
   let wing=ws(x/half),h=wing[3]+.09;
   let pyl=[[-.12,.64],[.12,.64]].map(([u,v])=>[
    [d*x+u*r,y+r*.78,s+len*.185],[d*x+u*r,h,wing[1]+wing[2]*.092],
    [d*x+u*r,h,wing[1]+wing[2]*.55],[d*x+u*r,y+r*.39,s+len*.865]
   ]);
   loft(root,paint,panel,pyl);
   if(!low){
    lathe(fan,hub,[[-.26*r,.038*r],[-.116*r,.158*r],[.04*r,.227*r]],jumbo?8:12,i=>[metal,i?0x53606c:0x94a1a8]);
   }
  }
  const blades=q?6:low?3:jumbo?12:18,rad=q?2.055:r*.785;
  for(let j=0;j<blades;j++){
   const t=j*tau/blades;
   const blade=(u,v,k)=>add(hub,mul([u*cos(t)-v*sin(t),u*sin(t)+v*cos(t),k],rad));
   if(low||!q){
    const w=q?.065:.104;
    let a=blade(.108,-w*.22,-.024),b=blade(1,-w*.3,.009),c=blade(.949,w*1.36,-.051),e=blade(.25,w*.38,-.052);
    if(low){
     const hubBack=blade(.36,.014,.075);
     for(const [k,l] of [[a,b],[b,c],[c,a]])face(fan,paint,q?tyre:0x636f77,[k,l,hubBack],sub(lerp(k,l,.5),mul(add(add(a,b),c),1/3)));
     face(fan,paint,q?tyre:0x636f77,[a,b,c],z);
    }else{
     let f=blade(.62,.048,.028);
     for(const [v,w1] of [[a,b],[b,c],[c,e],[e,a]])face(fan,metal,0x52606d,[v,w1,f],Z);
     face(fan,metal,0x647481,[a,b,c,e],z);
    }
   }else{
    const pr=[[.135,.041,0,.038],[.44,.079,.02,.027],[.72,.069,.057,.017],[.944,.044,.098,.012],[1,.03,.107,.009]];
    loft(fan,rubber,tyre,pr.map(([u,w,b,k])=>[blade(u,b-w,-k),blade(u,b+w,k),blade(u,b+w,k*2),blade(u,b-w,0)]),null,i=>i===3?0xf4f0de:tyre);
   }
  }
 }
 for(let d of [-1,1]){motors(d,false);if(jumbo)motors(d,true)}
 function wheel(o,x,s,r,w){
  const p=[x,r,s],n=low?6:jumbo?8:maxi?10:12;
  if(low){rod(o,paint,tyre,add(p,[-w/2,0,0]),add(p,[w/2,0,0]),r,n);return}
  const rim=jumbo?[[-.5,.83],[-.35,1],[.35,1],[.5,.83]]:[[-.5,.59],[-.49,.834],[-.315,1],[.315,1],[.49,.834],[.5,.59]];
  const at=(i,j)=>add(p,[rim[i][0]*w,cos(tau*j/n)*rim[i][1]*r,sin(tau*j/n)*rim[i][1]*r]);
  for(let i=0;i<rim.length-1;i++)for(let j=0;j<n;j++){
   let sn=(k,t)=>unit([(k/(rim.length-1)-.5)*2.2,cos(tau*t/n),sin(tau*t/n)]);
   const S=[sn(i,j),sn(i,j+1),sn(i+1,j+1),sn(i+1,j)];
   face(o,rubber,tyre,[at(i,j),at(i,j+1),at(i+1,j+1),at(i+1,j)],lerp(S[0],S[2],.5),solid,S)
  }
  for(let d of [-1,1]){
   const i=d<0?0:rim.length-1;
   for(let j=1;j<n-1;j++)face(o,rubber,tyre,[at(i,0),at(i,j),at(i,j+1)],mul(X,d));
   const a=add(p,[w*.48*d,0,0]),b=add(p,[w*.557*d,0,0]);
   rod(o,metal,0xc4cdd4,a,b,r*.53,jumbo?6:8,r*.426);
   if(!jumbo)rod(o,metal,0x677582,b,add(p,[w*.61*d,0,0]),r*.234,6,r*.19)
  }
 }
 function strut(d,inner=false){
  const front=!d,rr=front?(wide?.5:q?.25:.342):q?.414:wide?.662:.559;
  const h=front?C-V+.32:q?E[2]:inner?C-V+.34:wy+.12;
  const s=front?N:inner?M+2.35:jumbo?M-1.12:M,x=d*(inner?2.63:G);
  const name=front?'gearNose':'gear'+(d>0?'Left':'Right')+(inner?'Body':'');
  const p=[x,h,s],a=[x,rr,s],o=part(name,p,front||q||inner?X:[0,0,d],front?(q?1.53:-1.53):1.535);
  const width=front?rr*.71:rr*.77,wheels=front?1:inner||maxi?3:wide?2:1;
  rod(o,low?paint:metal,silver,a,p,rr*.218,low?4:8,rr*.272);
  if(low){
   wheel(o,x,s,rr,width*2.28);
   return
  }
  const sep=rr*2.32,diff=sep*(wheels-1)*.5;
  if(wheels>1)rod(o,metal,steel,[x,rr,s-diff],[x,rr,s+diff],rr*.26,6);
  for(let j=0;j<wheels;j++){
   const cz=s-diff+sep*j;
   for(let t of [-1,1])wheel(o,x+t*width*.604,cz,rr,width);
   rod(o,metal,steel,[x-width*.62,rr,cz],[x+width*.62,rr,cz],rr*.18,6)
  }
  const ang=front||q?[0,-.09,rr*1.54]:[-d*rr*1.88,-.06,rr*.66];
  rod(o,metal,steel,lerp(a,p,.29),add(p,ang),rr*.127,5);
  rod(o,metal,steel,lerp(a,p,.12),add(lerp(a,p,.33),[0,0,-rr*.43]),rr*.1,5);
  rod(o,metal,steel,lerp(a,p,.6),add(lerp(a,p,.33),[0,0,-rr*.43]),rr*.1,5);
  const off=front?width*1.22:rr*.39;
  const door=[0,.043].map(b=>[[.54,-.63],[.54,.58],[.99,.84],[.99,-.79]].map(([k,f])=>[x+(d||1)*(off+b),mix(rr,h,k),s+rr*f]));
  loft(o,metal,body,door);
 }
 strut(0);strut(1);strut(-1);if(jumbo){strut(1,true);strut(-1,true)}
 if(!low){
  // Belly fairing, dorsal aerials and the anti-collision beacon bases.
  const pods=[[.275,.19,.17],[.346,.86,.78],[.456,.947,1],[.54,.914,.91],[.644,.15,.17]];
  if(!q)loft(root,paint,belly,pods.map(([s,w,h])=>Array.from({length:12},(_,i)=>[R*w*cos(tau*i/12),C-V*.61+V*.466*h*sin(tau*i/12),L*s])));
  for(const v of [.22,.64,.715]){
   let s=v*L;
   loft(root,paint,body,[-.031,.031].map(x=>[[x,C+V-.061,s],[x,C+V+.299,s+.153],[x,C+V+.299,s+.261],[x,C+V-.061,s+.306]]))
  }
 }
 let count=0,calls=0;
 for(const [o,by] of buffers)for(const [m,b] of by){
  const g=new THREE.BufferGeometry();
  for(const [key,data,size] of [['position',b.p,3],['normal',b.n,3],['color',b.c,3],['uv',b.uv,2]])g.setAttribute(key,new THREE.Float32BufferAttribute(data,size));
  g.setIndex(b.i);g.computeBoundingSphere();
  const mesh=new THREE.Mesh(g,m);mesh.name=o.name+'_'+m.name;mesh.castShadow=mesh.receiveShadow=true;o.add(mesh);count+=b.i.length/3;calls++;
 }
 root.userData.triangles=count;root.userData.drawCalls=calls;
 return root;
}
export const ids=Object.keys(types);
export const body=id=>{const[L,span,H,R,V,C,main]=types[id][0];return{L,span,H,R,V,C,nose:main,jumbo:id==='A388'}};      // sizes for the flight deck
export const buildFor=(id,opt)=>make(id,opt);



// All angles are local to the aircraft. Pass absolute animation time, in seconds.
// Cache bindings independently of userData so a cloned aircraft is safe to drive.
const rigs = new WeakMap();
function bind(root) {
  const parts = [], glass = new Set();
  root.traverse(o => {
    if (o.material?.name === 'windows') glass.add(o.material);
    if (!o.userData.axis || o.name === 'elevator') return;
    const key = o.name.match(/^(fan|prop|gear|flap|spoiler|rudder|elevator)/)?.[0];
    if (key) parts.push({o, key, axis:new THREE.Vector3(...o.userData.axis), travel:o.userData.travel});
  });
  const rig = {parts, glass};
  rigs.set(root, rig);
  return rig;
}
export function pose(root, {gear=1, flap=0, spoiler=0, rudder=0, elevator=0, spin=0, night=0}={}) {
  const rig = rigs.get(root) || bind(root);
  const values={gear:1-gear, flap, spoiler, rudder, elevator};
  for (const {o,key,axis,travel} of rig.parts) {
    if (key==='gear') o.visible = gear > .015;
    const angle = key==='fan' || key==='prop' ? spin : travel*values[key];
    o.quaternion.setFromAxisAngle(axis,angle);
  }
  for (const material of rig.glass) {
    material.emissive.setHex(0xffce8e);
    material.emissiveIntensity = night*1.55;
  }
  return root;
}

// Use only when the final clone sharing these resources has been removed.
export function dispose(root) {
  const resources = new Set();
  root.traverse(o => {
    if(o.geometry) resources.add(o.geometry);
    if(o.material) resources.add(o.material);
    if(o.material?.map) resources.add(o.material.map);
  });
  for(const resource of resources) resource.dispose();
  rigs.delete(root);
}

export const B738 = { build: (options={}) => make('B738', options) };
export const A320 = { build: (options={}) => make('A320', options) };
export const A21N = { build: (options={}) => make('A21N', options) };
export const E190 = { build: (options={}) => make('E190', options) };
export const DH8D = { build: (options={}) => make('DH8D', options) };
export const A333 = { build: (options={}) => make('A333', options) };
export const B789 = { build: (options={}) => make('B789', options) };
export const A359 = { build: (options={}) => make('A359', options) };
export const B77W = { build: (options={}) => make('B77W', options) };
export const A388 = { build: (options={}) => make('A388', options) };