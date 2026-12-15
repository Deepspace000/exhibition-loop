import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
export const anchor=Object.freeze({latitude:-27.4595,longitude:152.9763});
export function localPoint(lat,lon,y=0){return new THREE.Vector3((lon-152.9763)*98837,y,(-27.4595-lat)*110805)}
export function geoPoint(x,z){return {longitude:152.9763+x/98837,latitude:-27.4595-z/110805}}
export function files(city=false,trees=true,terrain=true,market=true){
 const suffix=city?'-city':'';
 return { ...(terrain?{land:'land'+suffix}:{}),centre:'centre',...(market?{market:'market'}:{}),homes:'homes'+suffix,...(trees?{trees:'trees'+suffix}:{})}
}
export async function loadBardon({base=new URL('./',import.meta.url),city=false,trees=true,terrain=true,market=true,position=new THREE.Vector3(),yaw=0,shadows=false,loader=new GLTFLoader(),readGLB}={}){
 const root=new THREE.Group();root.name='Bardon';root.position.copy(position);root.rotation.y=yaw;
 const read=readGLB|| (async path=>(await loader.loadAsync(new URL(path,base).href)).scene);
 const layers={};
 await Promise.all(Object.entries(files(city,trees,terrain,market)).map(async ([k,f])=>{
  const part=await read('models/'+f+'.glb');layers[k]=part;part.name='Bardon '+k;root.add(part);
  part.traverse(o=>{if(o.isMesh){
   o.castShadow=shadows&&k!=='land'&&!/^(stone|bush)/.test(o.name);o.receiveShadow=shadows;
   if(o.material.map)o.material.map.anisotropy=4;
  }})
 }));
 root.updateMatrixWorld(true);
 const land=layers.land?.children.filter(o=>o.name.startsWith('terrain'));
 const ray=new THREE.Raycaster();
 const mask=new Map();
 // Optional instance compaction for a single active camera. Call only on camera changes.
 function cull(camera,margin=22){
  camera.updateMatrixWorld();root.updateMatrixWorld(true);
  const m=new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  const F=new THREE.Frustum().setFromProjectionMatrix(m);
  const p=new THREE.Vector3();
  root.traverse(o=>{
   if(!o.isInstancedMesh||o.instanceMatrix.count<25)return;
   if(!mask.has(o))mask.set(o,o.instanceMatrix.array.slice());
   const input=mask.get(o),output=o.instanceMatrix.array;
   let count=0;
   for(let i=0;i<input.length;i+=16){
    p.fromArray(input,i+12).applyMatrix4(o.matrixWorld);
    if(F.planes.every(plane=>plane.distanceToPoint(p)>=-margin)){
     for(let j=0;j<16;j++)output[16*count+j]=input[i+j];count++;
    }
   }
   o.count=count;o.instanceMatrix.needsUpdate=true;o.frustumCulled=false;
  })
 }
 function restore(){mask.forEach((arr,m)=>{m.instanceMatrix.array.set(arr);m.count=arr.length/16;m.instanceMatrix.needsUpdate=true});mask.clear()}
 function groundY(x,z){
  if(!land?.length)return null;
  const p=root.localToWorld(new THREE.Vector3(x,500,z));
  ray.set(p,new THREE.Vector3(0,-1,0));
  const hit=ray.intersectObjects(land,false)[0];
  return hit?root.worldToLocal(hit.point).y:null;
 }
 function dispose(){
  root.removeFromParent();mask.clear();
  const mats=new Set(),geos=new Set();
  root.traverse(o=>{if(o.isMesh){geos.add(o.geometry);mats.add(o.material);if(o.isInstancedMesh)o.dispose()}});
  geos.forEach(g=>g.dispose());mats.forEach(m=>{if(m.map){m.map.source.data?.close?.();m.map.dispose()}m.dispose()});
 }
 return {root,layers,groundY,cull,restore,dispose};
}
