// Brisbane Trains. Call attachGoldCoast only on entering the region.
import * as THREE from 'three';
const pause=()=>new Promise(resolve=>setTimeout(resolve,0));
const inflate=bytes=>new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
const id=(u,v)=>u*256+v;
const filename=(u,v)=>Math.floor(u/6)+'_'+Math.floor(v/6)+'.gcb';
const descriptions=['Outbuildings','Commercial','Low-rise apartments','Contemporary homes','Gabled roofs','Tile roofs','Metal roofs','Distant roofs','Large buildings','Skyline','Detailed towers','Varsity Lakes • fitted roofs'];
const island=[[39550.37,38805.74],[38090.43,40734.4],[38046.68,40912.66],[38315.91,41188.56],[38252.85,40780.12],[38841.09,48224.37]];
const time=()=>performance.now();
export function toMap(lon,lat){return [(lon-153.027)*98782.386,-(lat+27.455)*110750]}
function loadGeometry(buffer,start,x,z,hAt,exclude,skip){
 const m=new Map();
 let p=start;
 function take(A,n){const v=new A(buffer,p,n);p+=(v.byteLength+3)&~3;return v}
 while(p<buffer.byteLength){
  const [k,n,ni,na]=take(Uint32Array,4);
  const a=take(Int16Array,3*n),normal=take(Int8Array,3*n),color=take(Uint8Array,3*n);
  const ind=take(Int16Array,ni),anchors=take(Int32Array,na*3);
  const uv=new Float32Array(3*n),ct=take(Uint32Array,1)[0],pairs=take(Uint32Array,ct*2);
  for(let i=0;i<ct;i++){
   const j=pairs[2*i]*3,t=pairs[2*i+1],x=t%4*512,y=t<96?Math.floor(t/4)*56:t<100?1344:1536+Math.floor((t-100)/4)*256,h=t<96?56:t<100?192:256;
   for(let f=0;f<4;f++){
    uv[j+3*f]=(x+(f<2?3:509))/2048;uv[j+3*f+1]=(y+(f===0||f===3?h-2:2))/2048;uv[j+3*f+2]=t+1;
   }
  }
  const pos=new Float32Array(3*n),index=n>65535?new Uint32Array(ni):new Uint16Array(ni);
  for(let j=0;j<3;j++){
   let v=0;for(let i=0;i<n;i++){v=(v+a[j*n+i])<<16>>16;pos[i*3+j]=v/32}
  }
  for(let t=0;t<ct;t++){
   const j=pairs[t*2]*3,k=pairs[t*2+1];
   if(k>=100&&k<106){
    const span=Math.hypot(pos[j]-pos[j+9],pos[j+2]-pos[j+11]);
    const r=(k%4*512+Math.max(1,Math.min(16,Math.round(span/1.73)))*32-2)/2048;
    uv[j+6]=r;uv[j+9]=r
   }
  }
  for(let j=0;j<na;j++){
   let u=x+anchors[3*j+1]/32,v=z+anchors[3*j+2]/32;
   let first=anchors[3*j],last=anchors[3*j+3]??n;
   if((exclude&&k===8&&island.some(q=>Math.abs(q[0]-u)+Math.abs(q[1]-v)<.1))||(skip&&skip(u,v))){pos.fill(0,first*3,last*3);continue}
   const elevation=hAt(u,v);
   if(elevation&&Number.isFinite(elevation))for(let i=first;i<last;i++)pos[3*i+1]+=elevation
  }
  for(let i=0,f=0;i<ni;i++){f+=ind[i];index[i]=f}
  const g=new THREE.BufferGeometry();
  g.setAttribute('gcInfo',new THREE.BufferAttribute(uv,3));g.setIndex(new THREE.BufferAttribute(index,1));g.setAttribute('position',new THREE.BufferAttribute(pos,3));
  g.setAttribute('normal',new THREE.BufferAttribute(normal,3,true));g.setAttribute('color',new THREE.BufferAttribute(color,3,true));
  if(k>=8)g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,210,0),935);
  m.set(k,g)
 }
 return m
}
function destroy(group){
 group.removeFromParent();group.traverse(a=>{if(a.isInstancedMesh)a.dispose();else if(a.geometry)a.geometry.dispose()});group.clear()
}
function freeze(o){o.updateMatrix();o.matrixAutoUpdate=false;return o}
export async function attachGoldCoast({scene,ground,hAt=ground?.hAt??(()=>0),base=new URL('./data/',import.meta.url),read,range=2800,excludeSouthStradbroke=false,skip=()=>false,v='',onChange=()=>{},onError=console.error,onStep=()=>{}}){
 const file=read|| (async p=>{const r=await fetch(new URL(p+v,base));if(!r.ok)throw Error('Gold Coast '+p+' HTTP '+r.status);return r.arrayBuffer()});
 const [records,models]=await Promise.all([file('index.bin'),file('forms.gcb').then(inflate)]);
 const map=new Map(),tall=[],raw=new Int32Array(records);
 for(let j=0;j<raw.length;j+=8){const a=raw.subarray(j,j+8);map.set(id(...a),a);if(a[4]>=90)tall.push(a)}
 const forms=loadGeometry(models,0,0,0,hAt,false);
 const root=freeze(new THREE.Group());root.name='Gold Coast buildings';scene.add(root);
 const bitmap=await createImageBitmap(new Blob([await file('facades.png')],{type:'image/png'}),{colorSpaceConversion:'none'});
 const atlas=new THREE.Texture(bitmap);atlas.flipY=false;atlas.colorSpace=THREE.SRGBColorSpace;atlas.needsUpdate=true;atlas.anisotropy=4;
 const lit={value:0},show={value:0},dusk={value:0};
 const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.66,metalness:.02,side:THREE.DoubleSide});
 material.name='Gold Coast facades';
 material.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{uNightGC:lit,uAdGC:show,gcAtlas:{value:atlas},uDuskGC:dusk});
  s.vertexShader='attribute vec3 gcInfo; varying vec3 gcPos,gcLocal,gcUV,gcTint; varying float gcSeed;\n'+s.vertexShader.replace('#include <color_vertex>',`
    #include <color_vertex>
    gcTint=color.rgb;
    vColor.rgb = pow(vColor.rgb,vec3(2.2));
    gcUV=gcInfo;
    gcPos=position;gcLocal=position;
    #ifdef USE_INSTANCING
      gcPos=(instanceMatrix*vec4(position,1.)).xyz;
      gcSeed=dot(instanceMatrix[3].xz,vec2(3.721,1.582));
    #else
      gcSeed=dot(modelMatrix[3].xz,vec2(.001,.002));
    #endif
  `);
  // window panes lie on the wall: pulled a little towards the eye, so that the two do not flicker through each other
  s.vertexShader=s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
    if(gcTint.r<.3&&gcTint.b>gcTint.r*1.25){float gd=length(mvPosition.xyz);vec4 gq=projectionMatrix*vec4(mvPosition.xyz*(1.-(.05+.0012*gd)/max(gd,1.)),1.);gl_Position.z=gq.z/gq.w*gl_Position.w;}`);
  s.fragmentShader=`uniform float uNightGC,uAdGC,uDuskGC;
  uniform sampler2D gcAtlas;varying vec3 gcPos,gcLocal,gcUV,gcTint;varying float gcSeed;
  float hashGC(vec2 p){
   vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
   p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);
  }
  vec3 lightGC(float t){
   if(t<.12)return vec3(1.,.295,.068);
   if(t<.36)return vec3(1.,.55,.18);
   if(t<.62)return vec3(1.,.77,.4);
   if(t<.76)return vec3(1.,.92,.77);
   if(t<.87)return vec3(.57,.82,1.);
   if(t<.935)return vec3(.20,.56,.95);
   if(t<.975)return vec3(.33,.87,.73);
   if(t<.99)return vec3(.92,.26,.43);
   return vec3(.42,.18,1.);
  }
  `+s.fragmentShader.replace('#include <emissivemap_fragment>',`
  #include <emissivemap_fragment>
  float kind=gcUV.z-1.;float night=uNightGC;
  float distGC=length(vViewPosition);
  vec3 wn=inverseTransformDirection(normal,viewMatrix);
  vec3 vr=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
  vec3 refl=reflect(-vr,wn);
  vec2 xy=vec2(dot(gcPos.xz,vec2(-wn.z,wn.x)),gcPos.y);
  float closeGC=1.-smoothstep(250.,1400.,distGC);
  bool jewel=abs(gcTint.r-.0902)<.001&&abs(gcTint.g-.157)<.003||abs(gcTint.r-.15686)<.001&&abs(gcTint.g-.2706)<.003||abs(gcTint.r-.1922)<.002&&abs(gcTint.g-.2902)<.002||abs(gcTint.r-.1098)<.002&&abs(gcTint.g-.149)<.002||abs(gcTint.r-.09)<.002&&abs(gcTint.g-.18)<.002||abs(gcTint.r-.145)<.002&&abs(gcTint.g-.278)<.002;
  bool glass=kind>=99.9&&kind<105.5;
  float h=hashGC(floor(gcPos.xz/31.));
  if(kind>-.1){
    vec2 uv=gcUV.xy;
    if(kind>95.5&&kind<99.5)uv.x+=.25*mod(uAdGC,2.)*(kind<96.5?3.:1.);
    vec3 px=texture2D(gcAtlas,uv).rgb;
    if(kind<95.5){
     diffuseColor.rgb=px*.53;
     totalEmissiveRadiance+=px*(.64+night*.98);
    }else if(kind<99.5){
     diffuseColor.rgb=px*.16;
     totalEmissiveRadiance+=px*(1.08+night*.66)*(.96+.04*sin(uv.y*5630.));
    }else if(kind>105.5){
     diffuseColor.rgb=px*vColor.rgb;
     totalEmissiveRadiance+=px*vec3(1.,.83,.63)*(.13+night*1.35)*vColor.rgb;
    }else{
     diffuseColor.rgb*=.24+px*.95;
    }
  }
  if(glass||jewel||abs(gcTint.r-.349)<.001&&abs(gcTint.g-.439)<.003){
    // Glass varies with the viewing angle, horizon and facade azimuth.
    float glint=pow(max(0.,dot(normalize(vec3(.81,.085,-.45)),refl)),82.);
    float sky=smoothstep(-.27,.52,refl.y);
    vec3 skyReflect=mix(vec3(.018,.031,.048),vec3(.26,.48,.62),sky);
    float f=pow(1.-abs(dot(wn,vr)),2.);
    vec2 cells=vec2(xy.x/2.68,xy.y/3.14);
    if(glass)cells=vec2((gcUV.x*4.)*16.,(gcUV.y*8.)*8.);
    vec2 tile=floor(cells);vec2 w=fract(cells);
    vec2 ra=tile+floor(gcPos.xz*.061)+floor(gcSeed)+vec2(7.,13.)*floor(gcPos.y/12.8);
    float seed=hashGC(ra+vec2(6.,17.));
    float gray=hashGC(ra+59.);
    float scale=hashGC(vec2(floor(ra.x/3.),ra.y));
    diffuseColor.rgb*=.74+.35*gray;
    diffuseColor.rgb*=.61+.39*smoothstep(.0,.31,w.y);
    diffuseColor.rgb+=skyReflect*(.05+.35*f);
    totalEmissiveRadiance+=mix(skyReflect,vec3(.95,.4,.21)*sky,uDuskGC)*(.02+.25*f+.09*gray)*(1.-night);
    totalEmissiveRadiance+=mix(vec3(.24,.29,.37),vec3(1.5,.36,.09),uDuskGC)*glint*(1.-night)*(.2+gray);
    if(night>.001){
      float occ=step((jewel?.70:.634)+.09*(h-.5),.70*seed+.3*scale);
      float dim=.053+.95*gray*gray;
      float aa=clamp(max(fwidth(cells.x),fwidth(cells.y)),.015,.48);
      float blinds=.49+.47*hashGC(ra+213.);
      vec2 aperture=smoothstep(vec2(.01,.045),vec2(.065,.135)+aa*.33,w)*(1.-smoothstep(vec2(.91,blinds),vec2(.99,blinds+.1),w));
      float frame=aperture.x*aperture.y*(.22+.78*smoothstep(.02,.067,abs(w.x-.53)))*(.42+.58*step(.124,w.y));
      vec3 room=lightGC(hashGC(ra+31.))*dim*occ;
      diffuseColor.rgb*=1.-.75*night;
      totalEmissiveRadiance+=night*room*(frame*1.19+.039);
      totalEmissiveRadiance+=night*vec3(.003,.004,.011)*sky;
      totalEmissiveRadiance+=vec3(.134,.057,.009)*night*(1.-smoothstep(3.,13.,gcPos.y))*(.36+.64*seed);
      if(abs(gcTint.r-.349)<.001)totalEmissiveRadiance+=night*lightGC(hashGC(floor(gcPos.xz/14.)))*(.05+.48*seed)*step(.32,scale);
    }
  }else if(kind<-.5){
   #ifdef USE_INSTANCING
    if(gcTint.b>gcTint.r*1.48&&gcTint.r>.21){
     float sw=hashGC(floor(gcLocal.xz*.6)+vec2(gcSeed,floor(gcLocal.y*.32)));
     float lit=step(.59,sw)*hashGC(vec2(gcSeed,9.1));
     totalEmissiveRadiance+=night*lightGC(hashGC(vec2(sw,gcSeed)))*lit*.74;
     diffuseColor.rgb*=.68+.44*sw;
    }
    if(abs(wn.y)>.6){
      float ridge=fract((gcLocal.x+gcLocal.z*.1)*4.);
      diffuseColor.rgb*=.92+.10*ridge*closeGC;
    }
    diffuseColor.rgb*=.63+.37*smoothstep(0.,1.5,gcLocal.y);
   #else
    if(distance(gcTint,vec3(66.,104.,124.)/255.)<.004||distance(gcTint,vec3(52.,85.,105.)/255.)<.004||distance(gcTint,vec3(91.,121.,135.)/255.)<.004){
     float unit=hashGC(floor(gcPos.xz/6.)+floor(gcPos.y*.32));totalEmissiveRadiance+=night*lightGC(hashGC(vec2(unit,3.7)))*smoothstep(.59,.75,unit)*.55;
    }
    bool seam=distance(gcTint,vec3(239.,179.,104.)/255.)<.004;
    bool violet=distance(gcTint,vec3(247.,100.,237.)/255.)<.004;
    bool red=distance(gcTint,vec3(255.,39.,53.)/255.)<.004;
    bool trim=distance(gcTint,vec3(255.,213.,137.)/255.)<.004||distance(gcTint,vec3(100.,196.,255.)/255.)<.004||distance(gcTint,vec3(179.,248.,190.)/255.)<.004||distance(gcTint,vec3(251.,153.,182.)/255.)<.004||distance(gcTint,vec3(153.,235.,255.)/255.)<.004||distance(gcTint,vec3(255.,202.,119.)/255.)<.004;
    if(seam||violet||red||trim)totalEmissiveRadiance+=night*diffuseColor.rgb*(violet||red?1.25:(seam?.72:1.32));
    if(abs(wn.y)<.18&&gcPos.y<15.)totalEmissiveRadiance+=lightGC(hashGC(floor(gcPos.xz*.04)))*night*(1.-smoothstep(0.,8.5,gcPos.y))*(.013+.27*pow(max(0.,cos(xy.x*1.05)),8.));
    diffuseColor.rgb*=.83+.17*smoothstep(1.,18.,gcPos.y);
    if(abs(wn.y)<.1&&gcPos.y<12.&&gcTint.r>.47){
     float led=step(.50,hashGC(floor(gcPos.xz/7.0)));
     totalEmissiveRadiance+=night*vec3(.018,.008,.005)*led;
    }
    if(gcPos.y>220.&&gcTint.r>.66)totalEmissiveRadiance+=vec3(.13,.22,.35)*night*smoothstep(221.,263.,gcPos.y);
   
   #endif
  }
  `);
 }

 const chunks=new Map(),loaded=new Map(),pending=new Set(),want=new Map(),queue=[];
 let closed=false,running=0,last=-1e5,shown=0;
 function put(group,m,k,x,z){
  m.name='Gold Coast · '+descriptions[k];m.position.set(x,0,z);freeze(m);m.userData.far=k===9?9200:k===10?3000:k===8?4100:k===7?4100:1700;
  m.userData.dull=k<9||k===11;m.receiveShadow=k!==7;m.castShadow=k===10||k===8;group.add(m)
 }
 function small(buffer,group,lod,x,z){
  const n=new Uint32Array(buffer,0,1)[0],v=new Int16Array(buffer,4,n*8);
  let at=0;
  while(at<n){
   const k=lod===3?v[8*at+6]%16:7;let end=at+1;
   while(end<n&&(k===7||v[8*end+6]%16===k))end++;
   const inst=new THREE.InstancedMesh(forms.get(k),material,end-at),a=inst.instanceMatrix.array;
   const tint=new THREE.Color();let j=0;const g3=forms.get(k);if(!g3.boundingBox)g3.computeBoundingBox();const bb=g3.boundingBox;
   for(let i=at;i<end;i++){
    const p=i*8;if((lod===3&&v[p+7]===75)||(excludeSouthStradbroke&&v[p+7]===63)||skip(x+v[p]/64,z+v[p+1]/64))continue;
    const u=v[p]/64,vz=v[p+1]/64,w=v[p+2]/1000,d=v[p+3]/1000,yaw=v[p+4]/10000,H=v[p+5]/1000;
    const c=Math.cos(yaw),s=Math.sin(yaw),h=hAt(x+u,z+vz);
    a[j]=w*c;a[j+2]=-w*s;a[j+5]=H;a[j+8]=d*s;a[j+10]=d*c;a[j+12]=u;a[j+13]=Number.isFinite(h)?h:0;a[j+14]=vz;a[j+15]=1;
    if(lod===3)(group.userData.homes||=[]).push(x+u,z+vz,c,s,bb.min.x*w,bb.max.x*w,bb.min.z*d,bb.max.z*d,a[j+13],bb.max.y*H);
    const shade=(v[p+6]>>4),tone=.78+.014*shade;tint.setRGB(tone+.018,tone,tone-.038+.016*(shade%5));
    inst.setColorAt(j/16,tint);j+=16
   }
   inst.count=j/16;inst.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,180,0),870);
   if(j)put(group,inst,k,x,z);else inst.dispose();at=end
  }
  return 4+16*n
 }
 async function build(a,lod){
  const [u,v,num,nt,,offset,len,fine]=a,key=id(u,v),x=800*u+400,z=800*v+400,path=filename(u,v);
  const valid=()=>!closed&&want.get(key)===lod;
  if(!chunks.has(path))chunks.set(path,file(path).catch(e=>{chunks.delete(path);throw e}));
  const [bytes]=await Promise.all([chunks.get(path),ground?.load(u,v)]);if(!valid())return;
  const [b,high]=await Promise.all([inflate(new Uint8Array(bytes,offset,len)),fine&&lod===3?inflate(new Uint8Array(bytes,offset+len,fine)):null]);
  if(!valid())return;
  const group=freeze(new THREE.Group());group.name='GC '+key;let done=false,t=time();
  try{
   const i=lod>0?small(b,group,lod,x,z):4+16*new Uint32Array(b,0,1)[0];
   for(const [k,g]of loadGeometry(b,i,x,z,hAt,excludeSouthStradbroke,skip)){
    if((k===8&&lod===0)||(k===9&&high)){g.dispose();continue}
    put(group,new THREE.Mesh(g,material),k,x,z)
   }
   onStep(time()-t);
   if(high){await pause();if(!valid())return;t=time();for(const [k,g]of loadGeometry(high,0,x,z,hAt,false,skip))put(group,new THREE.Mesh(g,material),k,x,z);onStep(time()-t)}
   const w=shown+60-time();shown=Math.max(time(),shown+60);if(w>0)await new Promise(r=>setTimeout(r,w)); // one square at a time
   if(!valid())return;
   const old=loaded.get(key);if(old)destroy(old.group);loaded.set(key,{lod,group});root.add(group);done=true;onChange()
  }finally{if(!done)destroy(group)}
 }
 function pump(){
  while(!closed&&running<3&&queue.length){
   const [a,lod]=queue.shift(),key=id(...a);
   if(pending.has(key)||loaded.get(key)?.lod===lod||want.get(key)!==lod)continue;
   running++;pending.add(key);
   build(a,lod).catch(e=>{if(!closed)onError(e)}).finally(()=>{
    pending.delete(key);running--;
    if(!closed&&want.has(key)&&want.get(key)!==lod)queue.push([a,want.get(key),0]);setTimeout(pump,0)
   })
  }
 }
 function update(x,y,z,force=false){
  const now=time();if(closed||(!force&&now-last<235))return;last=now;
  want.clear();queue.length=0;const files=new Set(),r=range+950;
  const eyeY=y-(hAt(x,z)||0);
  function ntDetail(a,h){return a[4]>48&&h<400}
  function ask(a,farOnly){
   const [u,v]=a,key=id(u,v);if(want.has(key))return;
   let d=Math.hypot(x-(u*800+400),z-(v*800+400)),old=loaded.get(key)?.lod;
   if(d>(farOnly?8000:range)+(old!==undefined?930:0))return;
   const lod=farOnly?0:d<(ntDetail(a,eyeY)?1470:980)+(old===3?110:0)&&eyeY<660?3:1;
   want.set(key,lod);files.add(filename(u,v));
   if(old!==lod)queue.push([a,lod,d])
  }
  for(let u=Math.floor((x-r)/800);u<=Math.floor((x+r)/800);u++)for(let v=Math.floor((z-r)/800);v<=Math.floor((z+r)/800);v++){
   const a=map.get(id(u,v));if(a)ask(a,false)
  }
  for(const a of tall)ask(a,true);ground?.retain(want);
  for(const [key,t]of loaded)if(!want.has(key)){destroy(t.group);loaded.delete(key)}
  for(const path of chunks.keys())if(!files.has(path))chunks.delete(path);
  queue.sort((a,b)=>a[2]-b[2]);pump();onStep(time()-now)
 }
 // is this spot inside a house? (the large buildings are looked at by src/solids.js)
 function wall(x,y,z){
  const L=loaded.get(id(Math.floor(x/800),Math.floor(z/800)))?.group.userData.homes;if(!L)return false;
  for(let i=0;i<L.length;i+=10){const dx=x-L[i],dz=z-L[i+1];if(dx>60||dx<-60||dz>60||dz<-60)continue;const c=L[i+2],s=L[i+3],a=dx*c-dz*s,b=dx*s+dz*c;if(a>L[i+4]&&a<L[i+5]&&b>L[i+6]&&b<L[i+7]&&y+1.7>L[i+8]&&y<L[i+8]+L[i+9]-.5)return true}
  return false
 }
 return {root,wall,update,night(value){lit.value=value},dusk(v){dusk.value=v},screen(v){show.value=Math.floor(v)%2},get busy(){return running+queue.length},get count(){return loaded.size},get regionFiles(){return chunks.size},async ready(){while(running||queue.length)await new Promise(r=>setTimeout(r,10))},dispose(){
  if(closed)return;closed=true;queue.length=0;want.clear();for(const t of loaded.values())destroy(t.group);
  chunks.clear();loaded.clear();ground?.dispose();forms.forEach(g=>g.dispose());forms.clear();material.dispose();atlas.dispose();bitmap.close();root.removeFromParent();map.clear();tall.length=0
 }}
}




