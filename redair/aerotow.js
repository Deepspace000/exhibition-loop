import * as THREE from 'three';
import { buildFor, pose, dispose } from './fleet.js';

// Attach this group to the simulation's own route. Units are metres and seconds.
export function makeAerotow({glider='G103',lod=0,ropeLength=36,tugPaint={},gliderPaint={}}={}){
  if (!['G103','L13','H205'].includes(glider)) throw new Error('Choose a sailplane');
  if (!(ropeLength>=12)) throw new Error('Choose a longer visual separation');
  const root=new THREE.Group();root.name='RedcliffeAerotow';
  const tug=buildFor('PA25',{...tugPaint,lod}),sail=buildFor(glider,{...gliderPaint,lod});
  const rope=new THREE.Line(new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(new Float32Array(6),3)),new THREE.LineBasicMaterial({color:0x594832}));
  rope.frustumCulled=false;rope.name='towline';
  root.add(tug,sail,rope);
  const a=tug.getObjectByName('towHook').position,b=sail.getObjectByName('towHook').position;
  const start=new THREE.Vector3(),end=new THREE.Vector3();
  let released=false;
  function update(seconds){
    tug.rotation.set(.104,0,.026*Math.sin(seconds*1.05),'YXZ');
    pose(tug,{spin:seconds*24,elevator:.04});
    if(released)return;
    sail.rotation.set(.013*Math.sin(seconds),.022*Math.sin(seconds*.69),.047*Math.sin(seconds*.91),'YXZ');
    pose(sail,{gear:0,aileron:.08*Math.sin(seconds*.91)});
    start.copy(a).applyQuaternion(tug.quaternion).add(tug.position);
    const x=.56*Math.sin(seconds*.68),y=-.42+.23*Math.sin(seconds*.831);
    end.set(x,y,-Math.sqrt(ropeLength**2-x*x-y*y)).add(start);
    sail.position.copy(end).sub(b.clone().applyQuaternion(sail.quaternion));
    const p=rope.geometry.attributes.position;
    p.setXYZ(0,start.x,start.y,start.z);p.setXYZ(1,end.x,end.y,end.z);p.needsUpdate=true;
  }
  function release(parent){
    if(!parent)throw new Error('Pass the destination group for the glider');
    if(!released){released=true;rope.visible=false;parent.attach(sail)}
    return sail;
  }
  function remove(){
    root.removeFromParent();dispose(tug);
    if(!released)dispose(sail);
    rope.geometry.dispose();rope.material.dispose()
  }
  update(0);return {root,tug,sail,rope,update,release,remove}
}
