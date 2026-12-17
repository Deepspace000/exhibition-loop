// RiverBends scenery for Brisbane Trains. Import only inside the region trigger.
import * as T from 'three';
import rows from './tiles.js';
const floor=Math.floor, key=(x,z)=>x+'_'+z;
const kindNames=['','district background','gardens and streets','city architecture','railings and trim','lit panes','distant buildings'];
const libNames=['gum','bloodwood','coastal fan','mangrove west','mangrove creek','verandah','beach cabin','weatherboard','coastal cottage','garden','basalt','outcrop','house distant A','house distant B','stone','woodland','courtyard','timber fins','riverside','penthouse','villa','Toorak','Eldernell','Bulimba House','tin roof','terrace roof','gable','balcony','pavilion','louvre terrace','gable villa','curved bay'];
export const toMap=(lon,lat)=>[(lon-153.027)*98782.386,-(lat+27.455)*110750];
const padded=n=>(n+3)&~3;
const sphere=(x,z,r)=>new T.Sphere(new T.Vector3(x,85,z),r);
function parse(b,start=0,end=b.byteLength){
 let ptr=start;
 function read(A,n){const a=new A(b,ptr,n);ptr+=padded(a.byteLength);return a}
 const list=[];
 while(ptr<end){
  const [id,n,count]=read(Uint32Array,3);
  if(!count){list.push({id,n,poses:read(Int16Array,n*(id<=36?5:7))});continue}
  const pp=read(Int16Array,n*3),nn=read(Int8Array,n*3),cc=read(Uint8Array,n*3);
  let uv=(id===47||id>=32&&id<37)?read(Uint16Array,n*2):null;
  const ix=read(Uint16Array,count).slice(),pos=new Int16Array(n*3);
  for(let i=1;i<count;i++)ix[i]+=ix[i-1];
  for(let a=0;a<3;a++){let t=0;for(let i=0;i<n;i++)pos[i*3+a]=t+=pp[a*n+i]}
  if(id===2){
   uv=new Uint16Array(n*2);
   for(let i=0;i<n;i++){uv[2*i]=Math.round((pos[i*3]/51200+.5)*65535);uv[2*i+1]=Math.round((pos[i*3+2]/51200+.5)*65535)}
  }
  list.push({id,pos,nn,cc,ix,uv})
 }
 return list
}
function geometry(o){
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.BufferAttribute(o.pos,3));
 g.setAttribute('normal',new T.BufferAttribute(o.nn,3,true));
 g.setAttribute('color',new T.BufferAttribute(o.cc,3,true));
 if(o.uv)g.setAttribute('uv',new T.BufferAttribute(o.uv,2,true));
 g.setIndex(new T.BufferAttribute(o.ix,1));return g
}
function surface(map=null,glow=false,leaf=false,light=null){
 const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map,alphaTest:leaf?.34:0});
 mat.onBeforeCompile=s=>{
 if(light){s.uniforms.uRiverNight=light;s.fragmentShader="uniform float uRiverNight;\n"+s.fragmentShader.replace("#include <emissivemap_fragment>","#include <emissivemap_fragment>\n if (vColor.g > vColor.r*1.45 && vColor.b > vColor.g*1.21 && vColor.b < 0.26) totalEmissiveRadiance += vec3(.76,.49,.23)*uRiverNight;")}s.vertexShader=s.vertexShader.replace('#include <color_vertex>','#include <color_vertex>\nvColor.rgb = pow(vColor.rgb, vec3(2.2));')};
 mat.customProgramCacheKey=()=>light?'river-glow':'river-plain';mat.name=leaf?'Branch canopy':glow?'Lantern':map?'Ground atlas':'River colours';return mat
}
const pause=()=>new Promise(r=>setTimeout(r,0));
async function unpack(b){const s=new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'));return new Response(s).arrayBuffer()}
function texture(img){const t=new T.Texture(img);t.colorSpace=T.SRGBColorSpace;t.flipY=false;t.needsUpdate=true;return t}
function freeTex(t){if(t){t.image?.close?.();t.dispose()}}
function freeze(o){o.updateMatrix();o.matrixAutoUpdate=false;return o}
function clean(o){o.removeFromParent();o.traverse(m=>{if(m.isInstancedMesh)m.dispose();else if(m.geometry)m.geometry.dispose();if(m.userData.owned){freeTex(m.material.map);m.material.dispose()}})}
function put(parent,m,id,x,z,own=false){
 m.name='RiverBends · '+(kindNames[id]||libNames[id-32]);m.position.set(x,0,z);
 m.userData.far=id===1?5200:id===2?2300:id===4?1120:id===41?850:id===47?2100:id>=32&&id<37?1100:6000;
 m.userData.dull=id===4||id>=32;m.userData.owned=own;m.castShadow=id===3||id>=37&&id<=40||id>=48&&id<56||id>=60;m.receiveShadow=id===2||id===3||id>=37;
 if(!m.isInstancedMesh){m.scale.setScalar(1/64);m.geometry.boundingSphere=sphere(0,0,640*64)}
 parent.add(freeze(m));return m
}
function copies(bank,parent,id,poses,x,z,mode=0,cell=-1){
 const step=mode?5:7;
 let n=poses.length/step;
 if(cell!==-1){
  n=0;for(let i=0;i<poses.length;i+=step)if((+(poses[i]>=0)+2*(poses[i+2]>=0))===cell)n++
 }
 if(!n)return;
 const mesh=new T.InstancedMesh(bank.libs[id],id===47||id<37?bank.leaf:bank.solid,n);
 const m=mesh.instanceMatrix.array;
 for(let i=0,j=0;i<poses.length;i+=step){
  if(cell!==-1&&+(poses[i]>=0)+2*(poses[i+2]>=0)!==cell)continue;
  let a=poses[i+3]/4000,c=Math.cos(a),s=Math.sin(a),h=poses[i+4]/1024;
  let sx=h/64,sy=mode?sx:poses[i+5]/65536,sz=mode?sx:poses[i+6]/65536;
  if(mode===2){sx*=11;sy*=11;sz*=11}
  m[j]=sx*c;m[j+2]=-sx*s;m[j+5]=sy;m[j+8]=sz*s;m[j+10]=sz*c;
  m[j+12]=poses[i]/64;m[j+13]=poses[i+1]/64+(mode===2?1.6*h:0);m[j+14]=poses[i+2]/64;m[j+15]=1;j+=16
 }
 mesh.boundingSphere=sphere(0,0,640);
 return put(parent,mesh,id,x,z)
}
export function createRiverBends({scene,base=new URL('./data/',import.meta.url),read,range=3650,detail=1220,previewSea=false,onError=console.error,onStep=()=>{},onChange=()=>{}}){
 const root=freeze(new T.Group());root.name='Hamilton, Bulimba, Balmoral and Teneriffe';scene.add(root);
 const files=new Map(rows.map(([u,v,k])=>[key(u,v),'blocks/']));
 const loaded=new Map(),zones=new Map(),pending=new Set(),want=new Map();
 let bank,bankPromise,epoch=0,closed=false,night=0,eye=[0,0,0],active=0,last=0;
 const light={value:0},task=[],clock=()=>performance.now();
 const bytes=read|| (async path=>{const r=await fetch(new URL(path,base));if(!r.ok)throw Error(path+' '+r.status);return r.arrayBuffer()});
 function loadBank(){
  if(!bankPromise){
   const stamp=epoch;
   bankPromise=Promise.all([bytes('library.sbr').then(unpack),bytes('canopy.png').then(b=>createImageBitmap(new Blob([b]),{colorSpaceConversion:'none'}))]).then(([raw,img])=>{
    if(epoch!==stamp){img.close();return}
    const t=clock();const libs={};for(const o of parse(raw))libs[o.id]=geometry(o);
    bank={libs,solid:bank?.solid||surface(null,false,false,light),glow:surface(null,true),leaf:surface(texture(img),false,true)};
    onStep(clock()-t);bank.glow.emissive.setRGB(1.25*night,1.1*night,.68*night);return bank
   })
  }return bankPromise
 }
 function at(x,z){
  const u=floor(x/800),v=floor(z/800),tile=loaded.get(key(u,v)),rec=tile?.ground;
  if(!rec)return undefined;
  const {pos,n}=rec,A=(x/800-u)*n,B=(z/800-v)*n,i=floor(A),j=floor(B),s=A-i,t=B-j;
  const a=3*(j*(n+1)+i)+1,b=a+3*(n+1),lo=pos[a],hi=pos[b];
  return (lo+(pos[a+3]-lo)*s+(hi-lo)*t+(pos[b+3]+lo-hi-pos[a+3])*Math.max(0,s+t-1))/64
 }
 function land(o){
  const n=o.id===2?80:40;
  const rec={pos:o.pos,n};
  if(previewSea){
   o.pos=o.pos.slice();o.nn=o.nn.slice();
   for(let i=1;i<o.pos.length;i+=3)if(o.pos[i]<16&&o.pos[i]>=-256){o.pos[i]=16;o.nn[i-1]=0;o.nn[i]=127;o.nn[i+1]=0}
  }
  return rec
 }
 async function far(dir,u,v){
  const path=dir+'far'+key(floor(u/5),floor(v/5))+'.sbr';
  if(!zones.has(path))zones.set(path,bytes(path).then(unpack).then(b=>{
   const t=clock(),dir=new Map(),d=new DataView(b);
   for(let p=0;p<b.byteLength;){const k=key(d.getInt16(p,true),d.getInt16(p+2,true)),n=d.getUint32(p+4,true);dir.set(k,[b,p+8,p+8+n]);p+=8+n}
   onStep(clock()-t);return dir
  }));
  return [path,(await zones.get(path)).get(key(u,v))]
 }
 function show(tile){
  const [a,h,b]=eye,dx=a-tile.x,dz=b-tile.z,y=h-(at(a,b)??0);
  const near=Math.hypot(dx,dz)<636&&y<350;
  tile.high.visible=near;tile.low.visible=!near;
  const simple=Math.hypot(dx,dz)>870||y>310;
  tile.grove.visible=simple;tile.cells.visible=!simple;
  if(!simple)for(const q of tile.cells.children){
   const d=Math.hypot(dx-q.userData.dx,dz-q.userData.dz,Math.max(0,y));
   q.children[0].visible=d<320;q.children[1].visible=d>=320
  }
 }
 async function build(id,u,v,lod,stamp){
  const dir=files.get(id),x=u*800+400,z=v*800+400;
  const tile={x,z,lod,root:freeze(new T.Group())};tile.root.name='RiverBends '+id;
  let img,ok=false;
  const valid=()=>epoch===stamp&&want.get(id)===lod;
  try{
   if(lod===1){
    const [path,entry]=await far(dir,u,v);if(!valid())return;
    if(!entry)throw Error('Missing '+id);
    const startTime=clock();tile.path=path;const [o,...distant]=parse(...entry);tile.ground=land(o);
    if(!bank){bank={solid:surface(null,false,false,light),farOnly:true}}
    put(tile.root,new T.Mesh(geometry(o),bank.solid),1,x,z);for(const body of distant)put(tile.root,new T.Mesh(geometry(body),bank.solid),6,x,z);onStep(clock()-startTime)
   }else{
    const [buf,b]=await Promise.all([bytes(dir+id+'.sbr').then(unpack),loadBank()]);
    if(!valid())return;
    const [jpg,m,c]=new Uint32Array(buf,0,3),start=12+padded(jpg);
    img=await createImageBitmap(new Blob([new Uint8Array(buf,12,jpg)]),{colorSpaceConversion:'none'});if(!valid())return;
    let time=clock();
    tile.high=freeze(new T.Group());tile.low=freeze(new T.Group());tile.grove=freeze(new T.Group());tile.cells=freeze(new T.Group());
    tile.root.add(tile.high,tile.low,tile.grove,tile.cells);
    const tree=[];
    for(const [from,to,parent]of [[start,start+m,tile.root],[start+m,start+m+c,tile.low],[start+m+c,buf.byteLength,tile.high]]){
     for(const o of parse(buf,from,to)){
      if(o.poses){
       if(o.id<37)tree.push(o);else copies(b,parent,o.id,o.poses,x,z)
      }else{
       const ground=o.id===2;
       if(ground)tile.ground=land(o);
       const mat=ground?surface(texture(img)):o.id===5?b.glow:b.solid;
       put(parent,new T.Mesh(geometry(o),mat),o.id,x,z,ground);
       if(ground)img=null
      }
     }
     onStep(clock()-time);if(clock()-time>2){await pause();if(!valid())return;time=clock()}
    }
    const all=new Int16Array(tree.reduce((v,t)=>v+t.poses.length,0));
    let j=0;for(const t of tree){all.set(t.poses,j);j+=t.poses.length}
    copies(b,tile.grove,47,all,x,z,2);
    for(let i=0;i<4;i++){
     const cell=freeze(new T.Group()),near=freeze(new T.Group()),med=freeze(new T.Group());
     cell.add(near,med);cell.userData={dx:i%2?200:-200,dz:i>=2?200:-200};tile.cells.add(cell);
     for(const t of tree)copies(b,near,t.id,t.poses,x,z,1,i);
     copies(b,med,47,all,x,z,2,i);
     if(clock()-time>2){onStep(clock()-time);await pause();if(!valid())return;time=clock()}
    }
    onStep(clock()-time);show(tile)
   }
   if(!valid())return;
   const old=loaded.get(id);if(old)clean(old.root);
   loaded.set(id,tile);root.add(tile.root);ok=true;onChange()
  }finally{if(img)img.close();if(!ok)clean(tile.root)}
 }
 function pump(){
  while(active<3&&task.length){
   const [id,u,v,lod]=task.shift();
   if(pending.has(id)||want.get(id)!==lod||loaded.get(id)?.lod===lod)continue;
   active++;pending.add(id);const stamp=epoch;
   build(id,u,v,lod,stamp).catch(e=>{if(epoch===stamp)onError(e)}).finally(()=>{
    pending.delete(id);active--;
    if(want.has(id)&&(stamp!==epoch||want.get(id)!==lod))task.push([id,u,v,want.get(id)]);
    setTimeout(pump,0)
   })
  }
 }
 function reset(){
  epoch++;want.clear();task.length=0;
  for(const t of loaded.values())clean(t.root);loaded.clear();zones.clear();
  if(bank){
   bank.solid.dispose();bank.glow?.dispose();freeTex(bank.leaf?.map);bank.leaf?.dispose();
   for(const g of Object.values(bank.libs||{}))g.dispose()
  }
  bank=bankPromise=null
 }
 function update(x,y,z,force=false){
  if(closed)return;
  const now=clock();if(!force&&now-last<210&&last)return;last=now;eye=[x,y,z];
  want.clear();task.length=0;
  const live=new Set(),r=range+960;
  for(let u=floor((x-r)/800);u<=floor((x+r)/800);u++)for(let v=floor((z-r)/800);v<=floor((z+r)/800);v++){
   const id=key(u,v),dir=files.get(id);if(!dir)continue;
   const d=Math.hypot(u*800+400-x,v*800+400-z),t=loaded.get(id);
   if(d>range+((t||pending.has(id))?950:0))continue;
   const lod=d<detail+(t?.lod===2?140:0)&&y<2300?2:1;
   want.set(id,lod);
   if(lod===1)live.add(dir+'far'+key(floor(u/5),floor(v/5))+'.sbr');
   if(t?.lod===2)show(t);
   if(t?.lod!==lod)task.push([id,u,v,lod,d])
  }
  if(!want.size){if(bank||bankPromise||loaded.size||zones.size)reset();onStep(clock()-now);return}
  for(const [id,t]of loaded)if(!want.has(id)){clean(t.root);loaded.delete(id)}
  for(const id of zones.keys())if(!live.has(id))zones.delete(id);
  task.sort((a,b)=>a[4]-b[4]);pump();onStep(clock()-now)
 }
 return {root,update,hAt:at,night(value){night=value;light.value=value;bank?.glow?.emissive.setRGB(value*1.25,value*1.1,value*.68)},get count(){return loaded.size},get busy(){return active+task.length},async ready(){while(active||task.length)await new Promise(r=>setTimeout(r,10))},dispose(){closed=true;reset();root.removeFromParent()}}
}

