import * as T from 'three';
export const project=(lon,lat)=>[(lon-153.027)*98782.386,-(lat+27.455)*110750];
const split=b=>{let p=0,parts=[];while(p<b.byteLength){const n=new DataView(b,p,4).getUint32(0,true);p+=4;parts.push(n?new Uint8Array(b,p,n):null);p+=n}return parts};
const unpack=b=>new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
function decode(b,full=false){
 const raw=full?b:b.buffer,offset=full?0:b.byteOffset,header=new DataView(raw,offset,8);
 const n=header.getUint32(0,true),k=header.getUint32(4,true);let p=offset+8;
 function take(A,n){const v=new A(raw,p,n);p+=v.byteLength;return v}
 const pos=new Float32Array(n*3);
 if(full)pos.set(take(Float32Array,n*3));else{
  const a=take(Int16Array,n*3);
  for(let j=0;j<3;j++){let v=0;for(let i=0;i<n;i++){v=(v+a[j*n+i])<<16>>16;pos[3*i+j]=v/32}}
 }
 const normal=take(Int8Array,3*n),color=take(Uint8Array,3*n);
 const uv=full?null:take(Uint16Array,2*n);
 let ids;
 if(full)ids=new Uint32Array(b.slice(p));else{
  const f=take(Int16Array,k);ids=n<65536?new Uint16Array(k):new Uint32Array(k);
  for(let i=0,j=0;i<k;i++)ids[i]=j+=f[i]
 }
 const g=new T.BufferGeometry();
 g.setIndex(new T.BufferAttribute(ids,1));
 g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(normal,3,true));
 g.setAttribute('color',new T.BufferAttribute(color,3,true));if(uv)g.setAttribute('uv',new T.BufferAttribute(uv,2,true));
 return g
}
const clock=()=>performance.now(),pause=()=>new Promise(r=>setTimeout(r,0));
function destroy(group){
 group.removeFromParent();group.traverse(o=>{if(o.isInstancedMesh)o.dispose();else o.geometry?.dispose()})
}
function fixed(m){m.updateMatrix();m.matrixAutoUpdate=false;return m}
const key=(u,v)=>u*256+v;
const file=(u,v)=>Math.floor(u/4)+'_'+Math.floor(v/4)+'.rg';
export async function attachRange({scene,base=new URL('./tiles/',import.meta.url),read,onChange=()=>{},onStep=()=>{},onError=console.error,layers={},hAt:hostHeight,range=3900,panorama=true}={}){
 const enabled=k=>layers[k]!==false;
 const get=read|| (async name=>{let r=await fetch(new URL(name,base));if(!r.ok)throw Error(name+' '+r.status);return r.arrayBuffer()});
 const [index,grove,specimens,far]=await Promise.all([get('index.bin'),get('grove.png'),enabled('trees')?get('trees.bin').then(unpack):null,enabled('ground')&&panorama?get('vista.bin').then(unpack):null]);
 const bitmap=await createImageBitmap(new Blob([grove],{type:'image/png'}),{colorSpaceConversion:'none'});
 const atlas=new T.Texture(bitmap);atlas.flipY=false;atlas.colorSpace=T.SRGBColorSpace;atlas.needsUpdate=true;atlas.anisotropy=1;
 const forms=specimens?split(specimens).map(b=>decode(b)):[];
 const root=fixed(new T.Group());root.name='D’Aguilar Range';scene.add(root);
 const sun={value:0},rain={value:0};
 function make(name,map=false){
  const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map:map?atlas:null,alphaTest:map?.37:0});
  m.name='Range '+name;m.customProgramCacheKey=()=>name;
  m.onBeforeCompile=s=>{
   Object.assign(s.uniforms,{moon:sun,rainMix:rain});
   s.vertexShader='varying vec3 vRidge;varying vec3 vDye;\n'+s.vertexShader.replace('#include <color_vertex>',`
     #include <color_vertex>
     vDye=color.rgb;
     vColor.rgb=pow(max(vColor.rgb,vec3(0.)),vec3(2.12));
     vec4 ridgeP=vec4(position,1.);
     #ifdef USE_INSTANCING
      ridgeP=instanceMatrix*ridgeP;
     #endif
     vRidge=(modelMatrix*ridgeP).xyz;
   `);
   s.fragmentShader=`varying vec3 vRidge;varying vec3 vDye;uniform float moon,rainMix;
   float rh(vec2 x){vec3 a=fract(vec3(x.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
   float rn(vec2 p){vec2 f=fract(p);p=floor(p);f=f*f*(3.-2.*f);return mix(mix(rh(p),rh(p+vec2(1,0)),f.x),mix(rh(p+vec2(0,1)),rh(p+1.),f.x),f.y);}
   `+s.fragmentShader.replace('#include <emissivemap_fragment>',`
    #include <emissivemap_fragment>
    vec2 p=vRidge.xz;
    ${name==='Ground'?`
    float n=rn(p*.145)+rn(p*.44)*.52+rn(p*.033)*.73;
    float t=smoothstep(.0,.072,vDye.g-vDye.r);
    diffuseColor.rgb*=(.69+n*.26)*(1.-rainMix*.16);
    diffuseColor.rgb*=1.+.28*t*(rn(p*.069)-.5);
    diffuseColor.rgb*=.76+.22*rn(p*2.7)+.18*rn(p*.63);
    `:name==='Water'?`
    float w=rn(p*vec2(.14,.85))*.4+rn(p*.036);
    diffuseColor.rgb= mix(vec3(.018,.095,.11),vec3(.1,.32,.35),w*.68);
    totalEmissiveRadiance+=vec3(.054,.095,.11)*(1.-moon)*w*.42;
    `:name==='Buildings'?`
    if(vDye.r>.99) totalEmissiveRadiance+=moon*diffuseColor.rgb*.39;
    if(vDye.b>vDye.r*1.32&&vDye.r>.18){
     float a=rh(floor(p*.34)+floor(vRidge.y*.28));totalEmissiveRadiance+=moon*step(.35,a)*mix(vec3(1.,.43,.12),vec3(1.,.81,.48),a)*.85;
    }
    `:name==='Woodland'?`
    if(vDye.r>vDye.g*1.034){
     float bark=rn(p*5.+vRidge.y*.32);
     diffuseColor.rgb*=.52+.55*bark;
    }
    totalEmissiveRadiance+=diffuseColor.rgb*(.032+.12*(1.-moon));
    `:`
    if(vDye.r<.48)diffuseColor.rgb*=.89+rn(p*2.3)*.2-rainMix*.23;
    `}
   `)
  };
  return m
 }
 const mats={ground:make('Ground'),water:make('Water'),roads:make('Roads'),buildings:make('Buildings',true),trees:make('Woodland',true)};
 function put(parent,m,kind,label,limit,casts=false){
  m.name='Range · '+label;m.userData.far=limit;m.userData.dull=kind!=='buildings';m.userData.layer=kind;m.receiveShadow=kind!=='trees';m.castShadow=casts;parent.add(fixed(m))
 }
 let backdrop;
 if(far){backdrop=new T.Mesh(decode(far,true),mats.ground);backdrop.position.y=-13;put(root,backdrop,'ground','Distant ridges',40000)}
 const cells=new Map(),loaded=new Map(),wanted=new Map(),chunks=new Map(),pending=new Set(),queue=[],ix=new Int32Array(index);
 for(let j=0;j<ix.length;j+=7){let a=ix.subarray(j,j+7);cells.set(key(a[0],a[1]),a)}
 let running=0,closed=false,last=-1e6,cx=0,cz=0,cy=0;
 function trees(group,b,x,z){
  const a=new Uint8Array(b),n=a.length/10,cls=new Uint8Array(n),count=[0,0,0,0,0,0,0],mats0=[];
  const q=(i,k)=>(a[k*n+i]|a[(k+1)*n+i]<<8)<<16>>16;
  for(let j=0;j<n;j++){
   let d=(cx-x-q(j,0)/32)**2+(cz-z-q(j,4)/32)**2+Math.max(0,cy-q(j,2)/32-22)**2,k=a[6*n+j];
   if((k===3&&d>165*165)||(k===4&&d>200*200)){cls[j]=7;continue}
   k=k===4?6:k===3?3:d<118*118?k:d<390*390?4:5;cls[j]=k;count[k]++
  }
  for(let k=0;k<7;k++)if(count[k]){
   const m=mats0[k]=new T.InstancedMesh(forms[k],mats.trees,count[k]);m.count=0;
   m.boundingSphere=new T.Sphere(new T.Vector3(0,350,0),735);
   put(group,m,'trees',['Gums','Rainforest','Hoop pines','Tree ferns','Mid canopy','Distant canopy','Verge plants'][k],[265,265,265,230,710,2700,285][k],k<3)
  }
  const C=new T.Color();
  for(let j=0;j<n;j++){
   const k=cls[j];if(k>6)continue;
   const m=mats0[k],M=m.instanceMatrix.array,i=m.count++,p=i*16,theta=a[8*n+j]*.02454,S=a[7*n+j]/128;
   const c=Math.cos(theta)*S,s=Math.sin(theta)*S,K=.79+a[9*n+j]*.00151;
   M[p]=c;M[p+2]=-s;M[p+5]=S*(.94+.13*(a[9*n+j]%23)/23);M[p+8]=s;M[p+10]=c;
   M[p+12]=q(j,0)/32;M[p+13]=q(j,2)/32;
   if(hostHeight&&!enabled('ground')){const y=hostHeight(x+M[p+12],z+q(j,4)/32);if(Number.isFinite(y))M[p+13]=y-.11}M[p+14]=q(j,4)/32;M[p+15]=1;
   const l=a[6*n+j];m.setColorAt(i,C.setRGB(K*(l===1?.82:1.05),K*(l===1?.94:.99),K*(l===0?.97:1.06)))
  }
 }
 function hAt(x,z){
  const u=Math.floor(x/800),v=Math.floor(z/800),a=loaded.get(key(u,v))?.height;if(!a)return NaN;
  const s=(x-u*800)*.1,t=(z-v*800)*.1,i=Math.min(79,Math.floor(s)),j=Math.min(79,Math.floor(t)),p=81*j+i,r=s-i,q=t-j;
  return ((a[p]*(1-r)+a[p+1]*r)*(1-q)+(a[p+81]*(1-r)+a[p+82]*r)*q)/32
 }
 async function build(a,lod){
  const [u,v,off,g,r,t,b]=a,id=key(u,v),x=u*800+400,z=v*800+400,name=file(u,v);
  const ok=()=>!closed&&wanted.get(id)===lod;
  if(!chunks.has(name))chunks.set(name,get(name).catch(e=>{chunks.delete(name);throw e}));
  const bytes=await chunks.get(name);if(!ok())return;
  const part=(o,n,use)=>n&&use?unpack(new Uint8Array(bytes,o,n)):null;
  const [G,R,H,B]=await Promise.all([part(off,g,true),part(off+g,r,lod>0&&enabled('roads')),part(off+g+r,t,lod>0&&enabled('buildings')),part(off+g+r+t,b,lod>0&&enabled('trees'))]);
  if(!ok())return;
  let start=clock(),done=false;const group=new T.Group();group.name='Range '+u+' / '+v;group.position.set(x,0,z);fixed(group);
  function add(bytes,k,s,f,cast=false){
   if(!bytes||!enabled(k))return;const geo=decode(bytes);
   if(hostHeight&&!enabled('ground')&&k!=='water'){
    const pos=geo.attributes.position.array;
    for(let i=0;i<pos.length;i+=3){const X=x+pos[i],Z=z+pos[i+2],h=hostHeight(X,Z),a=Math.min(80,Math.max(0,Math.round((X-x+400)*.1))),b=Math.min(80,Math.max(0,Math.round((Z-z+400)*.1)));if(Number.isFinite(h))pos[i+1]+=h-height[81*b+a]/32}
   }
   put(group,new T.Mesh(geo,mats[k]),k,s,f,cast)
  }
  const [ground,water,Y]=split(G),height=new Int16Array(Y.buffer,Y.byteOffset,Y.byteLength/2);for(let i=1;i<height.length;i++)height[i]+=height[i-1];
  try{
   add(ground,'ground','Mountain terrain',5700);add(water,'water','Reservoir and ponds',5200);
   if(R){onStep(clock()-start);await pause();if(!ok())return;start=clock();const [a,d]=split(R);add(a,'roads','Roads and tracks',3400);if(lod>1)add(d,'roads','Guardrails',1100)}
   onStep(clock()-start);
   if(H||B){await pause();if(!ok())return;start=clock()}
   if(H){const [a,...list]=split(H);add(a,'buildings','Village roofs',3800,true);
    if(lod>1)for(const d of list){onStep(clock()-start);await pause();if(!ok())return;start=clock();add(d,'buildings','Verandahs',1250)}
    if(B){onStep(clock()-start);await pause();if(!ok())return;start=clock()}
   }
   if(B)trees(group,B,x,z);
   if(H||B)onStep(clock()-start);
   if(!ok())return;
   const old=loaded.get(id);if(old)destroy(old.group);root.add(group);loaded.set(id,{lod,group,height});done=true;onChange()
  }finally{if(!done)destroy(group)}
 }
 function pump(){
  while(!closed&&running<3&&queue.length){
   const [a,lod]=queue.shift(),id=key(a[0],a[1]);
   if(pending.has(id)||loaded.get(id)?.lod===lod||wanted.get(id)!==lod)continue;
   pending.add(id);running++;let failed=false;
   build(a,lod).catch(e=>{failed=true;if(!closed)onError(e)}).finally(()=>{
    running--;pending.delete(id);
    if(!closed&&!failed&&wanted.has(id)&&loaded.get(id)?.lod!==wanted.get(id))queue.push([a,wanted.get(id),0]);
    setTimeout(pump,0)
   })
  }
 }
 function update(x,y,z,force=false){
  const now=clock();if(closed||!force&&now-last<255)return;last=now;cx=x;cy=y;cz=z;
  let files=new Set();wanted.clear();queue.length=0;
  const d0=range+1000;
  for(let u=Math.floor((x-d0)/800);u<=Math.floor((x+d0)/800);u++)for(let v=Math.floor((z-d0)/800);v<=Math.floor((z+d0)/800);v++){
   const id=key(u,v),a=cells.get(id);if(!a)continue;
   const d=Math.hypot(x-u*800-400,z-v*800-400),old=loaded.get(id);
   if(d>range+(old?960:0)||y>2450&&panorama)continue;
   const lod=d<1120&&y<1240?2+((Math.floor(x/112)+500)*512+Math.floor(z/112)+300)*16+Math.floor(y/105):d<2150&&y<1800?1:0;
   wanted.set(id,lod);files.add(file(u,v));if(old?.lod!==lod)queue.push([a,lod,d])
  }
  for(const [k,a]of loaded)if(!wanted.has(k)){destroy(a.group);loaded.delete(k)}
  for(const name of chunks.keys())if(!files.has(name))chunks.delete(name);
  queue.sort((a,b)=>a[2]-b[2]);pump();onStep(clock()-now)
 }
 return {root,update,hAt,weather(n=0,r=0){sun.value=n;rain.value=r;onChange()},get count(){return loaded.size},get busy(){return running+queue.length},get regions(){return chunks.size},async ready(){while(running||queue.length)await new Promise(r=>setTimeout(r,10))},dispose(){if(closed)return;closed=true;wanted.clear();queue.length=0;loaded.forEach(q=>destroy(q.group));loaded.clear();chunks.clear();cells.clear();forms.forEach(g=>g.dispose());Object.values(mats).forEach(m=>m.dispose());atlas.dispose();bitmap.close();backdrop?.geometry.dispose();root.removeFromParent()}}
}
