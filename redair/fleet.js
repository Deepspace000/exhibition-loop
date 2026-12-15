import * as THREE from 'three';
// [display name, family, length, span, height, main gear fraction aft of nose, half beam, prop blades, tail, accent, description]
export const types={
 C172:['Cessna 172SP','high',8.28,11.00,2.72,.373,.59,2,0x166099,0x49cad2,'High-wing four-seat trainer'],
 PA28:['Piper Archer','low',7.32,10.82,2.24,.41,.615,2,0xa12f38,0xe8a749,'Low wing with fixed gear'],
 C150:['Cessna A150M','high',7.29,10.11,2.59,.372,.524,2,0xdc4d31,0x263b50,'Compact two-seat trainer'],
 C182:['Cessna 182T','high',8.84,10.97,2.84,.381,.633,3,0x20494e,0xce9c43,'Broad cowl and three-blade propeller'],
 P28R:['Piper Arrow','low',7.62,10.8,2.39,.423,.61,3,0x20417c,0x989ec0,'Low-wing retractable single'],
 C310:['Cessna 310R','twin',9.74,11.28,3.26,.46,.71,3,0x852545,0xd89942,'Long nose, swept tail and tip tanks'],
 P68:['Vulcanair P68','twin',9.55,12,3.4,.459,.731,2,0x254f89,0xe97c3c,'High-wing observation twin'],
 PA25:['Piper Pawnee','tow',7.49,11.02,2.18,.305,.47,2,0xbf361f,0x252e3b,'Tailwheel glider tug'],
 L13:['LET L-13 Blaník','sail',8.4,16.2,2.08,.368,.395,0,0xc7392d,0x9d2528,'Forward-swept metal two-seater'],
 G103:['Grob Twin Astir','sail',8.10,17.5,1.60,.359,.387,0,0xf45124,0x27598d,'Tandem canopy and high T-tail'],
 H205:['Club Libelle 205','sail',6.45,15,1.48,.31,.344,0,0x008e9c,0xeab231,'Single-seat 15 m sailplane']
};
export const ids=Object.keys(types);
const V=(...v)=>new THREE.Vector3(...v),X=V(1,0,0),Y=V(0,1,0),Z=V(0,0,1),T=2*Math.PI;
const add=(a,b,s=1)=>a.clone().addScaledVector(b,s),sub=(a,b)=>a.clone().sub(b),mix=(a,b,t)=>a.clone().lerp(b,t);
export function buildFor(id,opt={}){
 const row=types[id]; if(!row)throw new Error('Unknown type '+id);
 const [label,f,L,S,H,m,R,blades,base,flash]=row;
 const small=id==='C150',sky=id==='C182',arrow=id==='P28R',twin=f==='twin',high=f==='high',upper=id==='P68',sail=f==='sail',tow=f==='tow',solo=id==='H205',metal=id==='L13',lite=opt.lod===1;
 const body=opt.body??(tow?0xffc52c:metal?0xc9d2d7:0xfaf9f3),tail=opt.tail??base,accent=opt.accent??flash,engine=opt.engine??body,belly=opt.belly??(tow?0xe09220:metal?0xadb9c0:0xd9dfe2);
 const dark=0x222935,silver=0xadb6ba,black=0x161b23,white=0xfffdfa,rim=0x77838a,glass=-1;
 const root=new THREE.Group();root.name=id;
 const paint=new THREE.MeshStandardMaterial({side:THREE.DoubleSide,vertexColors:true,roughness:.48,metalness:.09});paint.name='paint';
 const windows=new THREE.MeshStandardMaterial({vertexColors:true,color:0xffffff,roughness:.21,metalness:.32});windows.name='windows';
 const nose=m*L,back=nose-L,z=u=>nose-u*L,half=S/2,spanY=H/2.72;
 const bins=new Map(),colors=new Map();
 function joint(name,p,axis,travel,kind){
  let g=new THREE.Group();g.name=name;g.position.copy(p);g.userData={axis:axis.clone().normalize().toArray(),travel,kind};root.add(g);return g;
 }
 function mark(name,p){let a=new THREE.Object3D();a.name=name;a.position.copy(p);root.add(a)}
 let part=root;
 function poly(c,points,n,smooth=false){
  if(!bins.has(part))bins.set(part,[null,null]);let mats=bins.get(part),b=mats[+(c===glass)]??={p:[],c:[],n:[],ix:[],map:new Map()};
  if(!colors.has(c))colors.set(c,new THREE.Color(c<0?0xffffff:c).toArray());
  let rgb=colors.get(c);
  for(let i=1;i<points.length-1;i++){
   let a=points[0],d=points[i],e=points[i+1],normal=sub(d,a).cross(sub(e,a));
   if(normal.lengthSq()<1e-16)continue;
   if(normal.dot(n)<0){let t=d;d=e;e=t;normal.negate()}
   normal.normalize();
   for(let v of [a,d,e]){
    if(c===glass){
     let f=Math.max(0,Math.min(1,(v.y-(sail?.707:axle+.106))/(sail?.497:.693)));
     rgb=[.012+.087*f*f,.031+.184*f*f,.057+.249*f*f];
    }
    let key=c+'|'+[v.x,v.y,v.z,...(smooth?[]:normal.toArray())].map(q=>Math.round(q*1e5)).join('/');
    let j=b.map.get(key);
    if(j===undefined){
     j=b.p.length/3;b.p.push(...(part===root?v:sub(v,part.position)).toArray());b.c.push(...rgb);b.n.push(0,0,0);b.map.set(key,j)
    }
    b.n[3*j]+=normal.x;b.n[3*j+1]+=normal.y;b.n[3*j+2]+=normal.z;b.ix.push(j)
   }
  }
 }
 function join(a,b,ca,cb,c,smooth=false){
  for(let i=0;i<a.length;i++){
   let k=(i+1)%a.length;
   poly(typeof c==='function'?c(i):c,[a[i],a[k],b[k],b[i]],sub(mix(mix(a[i],a[k],.5),mix(b[i],b[k],.5),.5),mix(ca,cb,.5)),smooth)
  }
 }
 function shaft(c,a,b,r,r2=r,N=lite?4:8,caps=true){
  let v=sub(b,a).normalize(),u=v.clone().cross(Math.abs(v.x)>.8?Y:X).normalize(),w=v.clone().cross(u),ring=(p,r)=>Array.from({length:N},(_,j)=>add(add(p,u,r*Math.cos(j*T/N)),w,r*Math.sin(j*T/N)));
  let A=ring(a,r),B=ring(b,r2);join(A,B,a,b,c,true);
  if(caps){poly(c,A,sub(a,b));poly(c,B,v)}
 }
 function box(c,p,x,y,q){
  let r=s=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>add(add(add(p,X,a*x/2),Y,b*y/2),Z,s*q/2)),a=r(-1),b=r(1);
  join(a,b,add(p,Z,-q/2),add(p,Z,q/2),c);poly(c,a,Z.clone().negate());poly(c,b,Z);
 }
 function pod(rows,c,steps=lite?5:14){
  let prev,last;
  for(let [x,y,z0,w,h] of rows){
   let p=V(x,y,z0),a=Array.from({length:steps},(_,i)=>V(x+Math.cos(T*i/steps)*w,y+Math.sin(T*i/steps)*h,z0));
   if(prev)join(prev,a,last,p,c,true);else poly(c,a,Z);
   prev=a;last=p;
  }
  poly(c,prev,Z.clone().negate())
 }
 const axle=high?(small?1.12:sky?1.29:1.22):tow?1.13:twin?(upper?1.48:1.39):1.12;
 const bottom=high?axle-.52:twin?.64:.48,roof=high?axle+.83:upper?2.28:twin?2.21:tow?1.957:1.91;
 // Station fields are fraction aft, half-width ratio, keel, belt and crown.
 let stations=high?[
 [.051,.58,axle-.239,axle,axle+.246],[.077,.82,axle-.34,axle,axle+.322],[.173,.96,bottom+.055,axle+.055,axle+.353],
 [.208,.98,bottom,axle+.124,axle+.371],[.276,1,bottom,axle+.113,roof-.018],[.29,1,bottom,axle+.102,roof],[.369,.993,bottom,axle+.088,roof],[.383,.984,bottom+.02,axle+.09,roof],
 [.474,.86,bottom+.097,axle+.094,roof-.074],[.563,.73,bottom+.186,axle+.09,axle+.459],[.677,.51,bottom+.36,axle+.082,axle+.28],[.87,.247,axle+.025,axle+.165,axle+.298],[.96,.125,axle+.102,axle+.2,axle+.26]
 ]:twin?[
 [0,.047,1.21,1.25,1.29],[.022,.364,.972,1.24,1.435],[.087,.661,.79,1.23,1.56],[.18,.895,.669,1.26,1.617],[.226,.96,bottom,1.32,1.648],[.306,1,bottom,1.322,roof-.04],[.326,1,bottom,1.321,roof],[.401,1,bottom,1.322,roof],[.417,.995,bottom,1.321,roof],[.486,.97,bottom+.046,1.336,roof-.041],[.502,.958,bottom+.063,1.347,roof-.077],[.57,.861,bottom+.185,1.36,roof-.205],[.65,.707,1.016,1.412,1.866],[.855,.282,1.337,1.585,1.792],[.972,.114,1.56,1.68,1.77]
 ]:tow?[
 [.052,.671,.75,1.11,1.44],[.089,.949,.657,1.118,1.48],[.229,.953,.551,1.122,1.396],[.308,1,.481,1.1,1.49],[.407,.958,.436,1.039,1.556],[.48,.93,.403,1.02,roof],[.562,.833,.38,.977,roof-.019],[.68,.62,.319,.773,1.15],[.887,.256,.226,.4,.632],[.958,.123,.219,.319,.441]
 ]:sail?[
 [0,.015,.588,.6,.612],[.018,.46,.41,.615,.761],[.051,.76,.265,.613,.86],[.09,.907,.206,.611,.931],[.154,.982,.182,.595,1.168],[.221,1,.151,.582,1.205],[.237,1,.151,.582,1.209],[.35,.982,.158,.593,solo?1.013:1.194],[.417,.917,.201,.594,solo?.85:1.076],[.492,.714,.315,.604,.874],[.619,.39,.47,.623,.782],[.881,.261,.517,.631,.753],[.968,.187,.553,.657,.737]
 ]:[
 [.055,.491,.865,1.12,1.352],[.084,.821,.739,1.121,1.403],[.195,.96,.572,1.132,1.44],[.227,.984,.516,1.167,1.495],[.31,.994,.479,1.179,roof-.022],[.334,1,.47,1.163,roof],[.414,1,.471,1.151,roof],[.43,.99,.492,1.146,roof-.025],[.512,.932,.559,1.15,roof-.11],[.59,.77,.728,1.149,1.512],[.72,.519,.918,1.164,1.381],[.879,.25,1.067,1.22,1.363],[.96,.145,1.11,1.231,1.337]
 ];
 if(solo)for(let a of stations){a[2]*=.91;a[3]*=.91;a[4]*=.9}
 // Cross sections preserve the beltline so glazing and paint follow the shell.
 let ring=([u,w,b,h,t],s,offset=0)=>{
  let shape=sail?[[0,b],[.65,b+.165*(h-b)],[.92,b+.534*(h-b)],[1,h],[.979,h+.18*(t-h)],[.812,h+.587*(t-h)],[.501,h+.876*(t-h)],[0,t]]:
   [[0,b],[.78,b+.08*(h-b)],[.982,b+.335*(h-b)],[1,h],[.973,h+.149*(t-h)],[.879,h+.774*(t-h)],[.668,h+.954*(t-h)],[0,t]];
  return shape.map(([w0,y])=>V((w*R+offset)*w0*s,y,z(u)));
 };
 function shell(i,j){
  if(sail)return ((i===3||i===4||(!solo&&(i===6||i===7)))&&j>=4)?glass:(j===0?belly:body);
  let screen=i===(twin?4:tow?4:3);
  let panel=twin?[6,8,10].includes(i):tow?i===5:[5,7].includes(i)&&(!small||i!==7);
  if((screen&&j>=4)||(panel&&j===4)||(tow&&i===6&&j>=5))return glass;
  if(j===0)return belly;
  if(i<3&&!twin&&!sail)return engine;
  return body;
 }
 for(let s of [-1,1]){
  let indices=lite?(sail?[0,2,3,4,5,7,8,10,12]:[0,2,3,4,5,7]):[0,1,2,3,4,5,6,7];
  if(sail&&lite)indices=[0,2,3,4,5,7];
  for(let i=0;i<stations.length-1;i++){
   let a=stations[i],b=stations[i+1],A=ring(a,s),B=ring(b,s);
   for(let k=0;k<indices.length-1;k++){
    let j=indices[k],l=indices[k+1];
    poly(shell(i,j),[A[j],B[j],B[l],A[l]],V(s*(j===0||j===6?.23:1),j<3?-.65:j>4?.83:0,0),true)
   }
   if(lite&&(i===0||i===stations.length-2)){
    if(!i)poly(body,indices.map(j=>A[j]),Z);
    if(i===stations.length-2)poly(body,indices.map(j=>B[j]),Z.clone().negate());
   }
   if(!lite){
    let c=V(0,a[3],z(a[0])),d=V(0,b[3],z(b[0]));
    if(!i)poly(body,A,Z);
    if(i===stations.length-2)poly(body,B,Z.clone().negate());
    if(shell(i,4)===glass){
     let top=shell(i,6)===glass?7:5;
     for(let h=4;h<top;h++){
      if(i===3||i===4&&twin||shell(i-1,4)!==glass)shaft(body,A[h],A[h+1],.014,.014,5,false);
      if(shell(i+1,4)!==glass)shaft(body,B[h],B[h+1],.015,.015,5,false);
     }
     shaft(tail,A[4],B[4],.012,.012,5,false);
     if(top===5)shaft(body,A[5],B[5],.017,.017,5,false);
     if(top===7&&!sail&&s===1)shaft(body,A[7],B[7],.019,.019,5,false)
    }
    if(!sail&&(i===(twin?6:5)||i===7&&!twin&&!tow)){
     for(let j=1;j<4;j++)shaft(rim,A[j],A[j+1],.005,.005,4,false);
     if(i===(twin?6:5))box(silver,add(B[3],X,s*.015),.036,.03,.134)
    }
   }
   // Two swept paint ribbons sit just above the fuselage.
   for(let k=0;k<(lite?1:2);k++){
    function stripe(st,j){
     let [u,w,b,h,t]=st,up=Math.max(0,(u-.53)*1.69),th=(sail?.128:.24)*(1-.4*u);
     let f=.52+up*.56-(k?th+.064:0)+j*th*(k?.39:1);
     let A=ring(st,s,lite?.017:.009);
     return mix(A[2],A[3],f);
    }
    poly(k?accent:tail,[stripe(a,0),stripe(b,0),stripe(b,1),stripe(a,1)],V(s,0,0))
   }
  }
 }
 
 let mainY=high?roof-.133:upper?roof-.144:sail?(metal?.907:solo?.78:.811):tow?.639:twin?.871:.61;
 let chord=high?1.635:twin?1.935:tow?1.783:sail?(solo?.927:1.205):1.72;
 let lead=z(sail?(solo?.303:.329):high?.26:tow?.296:twin?.319:.301);
 let finbase=stations.at(-1)[3],tipDepth=sail?.47:twin?1.046:tow?.712:.698;
 let finroot=sail?.193:.241,finEnd=sail?.968:.954;
 let sideY=sail?(metal?1.262:H-.09):twin?(upper?1.84:1.74):tow?.418:high?axle+.16:1.189;
 let endz=back+(sail?.118:.106);
 function section(a,b,axis,thick){
  let pts=lite?[[0,0],[.33,.53],[1,0],[.28,-.37]]:[[0,0],[.034,.28],[.165,.531],[.368,.61],[.712,.33],[1,.05],[1,-.057],[.62,-.201],[.229,-.387],[.032,-.234]];
  return pts.map(([t,h])=>add(mix(a,b,t),axis,h*thick))
 }
 function loftR(rings,c){
  let cen=a=>a.reduce((p,v)=>p.add(v),V(0,0,0)).multiplyScalar(1/a.length);
  for(let i=0;i<rings.length-1;i++){
   let a=rings[i],b=rings[i+1],ca=cen(a),cb=cen(b);
   join(a,b,ca,cb,typeof c==='function'?c(i):c,!lite);
   if(i===0)poly(typeof c==='function'?c(i):c,a,sub(ca,cb));
   if(i===rings.length-2)poly(typeof c==='function'?c(i):c,b,sub(cb,ca))
  }
 }
 // Vertical fin with a separate trailing surface
 let f0=V(0,finbase-.061,z(1-finroot)),f1=V(0,H-(lite?0:.09),back+tipDepth);
 let r0=V(0,finbase-.045,back),r1=V(0,H-(lite?0:.09),back+(tow?.156:0));
 let u0=mix(f0,r0,.687),u1=mix(f1,r1,.62);
 for(let moving of [false,true]){
  if(moving) part=joint('rudder',u0,sub(u1,u0),.42,'rudder');
  let slices=lite?[0,1]:[0,.21,.45,.74,.82,.93,1];
  let v=slices.map(t=>{
   let a=mix(moving?u0:f0,moving?r0:u0,0),b=moving?r0:u0;
   let l=mix(a,moving?u1:f1,t),r=mix(b,moving?r1:u1,t);
   if(!moving)l.z+=.38*Math.max(0,1-4*t);
   if(moving)l.z-=.014;
   return section(l,r,X,(sail?.12:.183)*(1-.56*t)*(moving?.53:1))
  });
  loftR(v,i=>!lite&&i===4?accent:tail);part=root
 }
 if(!lite){
  let a=V(0,H-.089,back+tipDepth*.5);box(tail,a,.088,.063,tipDepth*.88);
  shaft(0xff453b,a,V(0,H,a.z),.048,.035,10)
 }
 
 for(let s of [1,-1]){
  let LR=s===1?'L':'R',light=s===1?0xe7352c:0x17cc84;
  for(let stab of [false,true]){
   let reach=stab?(sail?(solo?1.11:1.34):S*.159+(twin?.17:0)):half-(id==='C310'?.173:0);
   let rootX=stab?.018:(high||upper?.035:sail?.187:.075);
   let baseC=stab?(sail?.657:twin?1.24:1.017):chord;
   function pt(t,k){
    let taper=stab?.49*t:sail?.37*t+.269*Math.max(0,(t-.59)/.41):high?.44*Math.max(0,(t-.34)/.66):tow?.04*t:upper?.212*t:.412*Math.max(0,(t-.24)/.76);
    let sweep=stab?.432*t:sail?(metal?-.573*t:solo?.033*t:-.097*t):high?.243*Math.max(0,t-.32):twin?.462*t:tow?.012:.39*Math.max(0,t-.23);
    let h=stab?(twin&&!upper?.164:0):sail?.406:high?.161:upper?.19:tow?.228:.366;
    return V(s*(rootX+t*(reach-rootX)),(stab?sideY:mainY)+t*h,(stab?endz+baseC:lead)-sweep-baseC*(1-taper)*k)
   }
   const pivot=stab?.653:.739;
   function foil(ts,start,end,c){
    let rows=ts.map(t=>section(pt(t,start),pt(t,end),Y,(stab?.104:sail?.112:high?.198:.217)*(1-.57*t)*(start>0?.421:1)*(t===1?.48:1)));
    loftR(rows,c)
   }
   if(lite){
    foil(stab?[0,1]:[0,.495,1],0,1,body)
   }else{
    let ts=[0,.16,.335,.561,.75,.917,.96,.994,1];
    foil(ts,0,pivot,i=>i>=6?tail:i===5?accent:body);
    foil([0,.16],pivot,1,body);
    let segs=stab?[[.16,.96,'elevator',.36]]:[[.16,.561,sail?'aileronInner':'flap',.59],[.561,.96,'aileron',s*.297]];
    for(let [a,b,key,amp] of segs){
     let p=pt(a,pivot),q=pt(b,pivot);
     part=joint(key+LR,p,sub(q,p).multiplyScalar(s),amp,key==='aileronInner'?'aileron':key);
     foil([a+.002,...ts.filter(t=>t>a&&t<b),b-.002],pivot+.006,1,body);
     part=root
    }
    foil([.96,.994,1],pivot,1,tail);
    if(!stab){
     for(let k of [.17,.33,.47,.57,.75,.935]){
      let p=pt(k,.73);
      shaft(rim,add(p,Z,.071),add(p,Z,-.056),.012,.012,4,false)
     }
     if(sail){
      let a=add(pt(.22,.51),Y,.055),b=add(pt(.465,.51),Y,.044);
      part=joint('spoiler'+LR,a,sub(b,a).multiplyScalar(s),1.37,'spoiler');
      let v=Z.clone().multiplyScalar(-.163);
      poly(0xba4232,[a,b,add(b,v),add(a,v)],Y);part=root
     }else{
      let p=pt(.252,.27);p.y+=.11;shaft(rim,p,add(p,Y,.018),.081,.081,10)
     }
    }
   }
   if(!stab){
    let q=pt(1,.196);q.x=s*half;
    mark('nav'+(s===1?'Left':'Right'),q);mark('strobe'+LR,add(q,Z,-.182));mark('landing'+LR,pt(.58,0));
    if(!lite&&!sail){
     let p=pt(.989,.166);shaft(light,p,add(p,Z,.12),.041,.029,7);
     let lamp=pt(.585,0);shaft(0xffedc4,add(lamp,Z,-.032),add(lamp,Z,.011),.061,.061,9)
    }
    if(high){
     let p=V(s*R*.87,bottom+.11,z(.293)),q=pt(.603,.294);
     shaft(belly,p,q,lite?.049:.042,.034,lite?4:7);
     if(!lite)shaft(body,add(p,Z,.05),add(q,Z,.043),.04,.034,6)
    }
    if(id==='C310'){
     let x=s*(half-.169),a=pt(1,0);
     pod([[x,a.y,a.z+.57,.01,.015],[x,a.y,a.z+.29,.154,.181],[x,a.y,a.z-.29,.169,.22],[x,a.y,a.z-1.14,.154,.186],[x,a.y,a.z-1.66,.02,.042]].filter((_,i)=>!lite||i!==1&&i!==3),tail,lite?4:12)
    }
   }
  }
 }
 // Engines and individual propeller blades
 const dx=twin?(upper?1.953:1.927):0;
 if(!sail)for(let s of (twin?[1,-1]:[0])){
  let x=s*dx,hub=twin?z(upper?.212:.174):nose-.273;
  let h=upper?1.883:axle;
  if(twin){
   let y=upper?mainY-.174:1.183;
   pod([[x,h,hub-.09,.316,.329],[x,h,hub-.276,.422,.421],[x,h,hub-.964,.446,.468],[x,y,hub-1.62,.378,.369],[x,y,hub-2.21,.282,.28],[x,y,hub-3.07,.015,.024]],engine,lite?5:16);
  }else{
   pod([[x,h,hub-.046,.204,.209],[x,h,hub-.204,R*.671,.268],[x,h,hub-.44,R*.76,.305]],engine,lite?5:12);
  }
  if(!lite){
   for(let j of [-1,1]){
    let p=V(x+j*(twin?.232:.215),h+.065,hub-(twin?.07:.111));
    const aperture=(u,r)=>Array.from({length:14},(_,i)=>V(p.x+r*Math.cos(T*i/14),p.y+r*.605*Math.sin(T*i/14),p.z+u-.039*j*Math.cos(T*i/14)));
    let A=aperture(.01,.113),B=aperture(-.151,.159);
    join(A,B,p,add(p,Z,-.151),engine,true);
    poly(black,aperture(.013,.102),Z);
    if(!twin){
     for(let i=0;i<3;i++){
      let q=V(x+j*R*.959,h+.068,hub-.894-i*.058);
      shaft(dark,q,add(add(q,Y,-.096),Z,-.037),.011,.009,5)
     }
    }
   }
   let a=V(x+.174,h-.233,hub-.659);shaft(dark,a,add(a,Y,-.201),.043,.047,9);
   shaft(dark,V(x,h,hub-.078),V(x,h,hub+.046),.197,.203,16);
  }
  part=joint(s===0?'prop':s===1?'propL':'propR',V(x,h,hub),Z,1,'spin');
  let rr=twin?1.025:sky?1.009:small?.816:tow?.924:.948;
  for(let j=0;j<blades;j++){
   const angle=j*T/blades+.43,u=V(Math.sin(angle),Math.cos(angle),0),v=V(Math.cos(angle),-Math.sin(angle),0);
   let sections=(lite?[[.11,.054],[1,.037]]:[[.09,.032],[.28,.068],[.586,.072],[.892,.055],[.958,.048],[1,.026]]).map(([r,w])=>{
    let p=add(add(part.position,u,r*rr),v,.06*r*r);
    let a=add(add(p,v,-w),Z,(1-r)*.025),b=add(add(p,v,w),Z,-(1-r)*.025);
    return [a,add(p,Z,.019),b,add(p,Z,-.018)]
   });
   if(lite){
    let a=add(part.position,u,.09),b=add(part.position,u,rr);
    poly(dark,[add(a,v,-.051),add(b,v,-.038),add(b,v,.05),add(a,v,.051)],Z)
   }else loftR(sections,k=>k===3?white:k===4?0xf7b829:dark)
  }
  let noseTip=twin?hub+.295:nose;
  pod([[x,h,noseTip,.006,.006],[x,h,hub+.151,.132,.132],[x,h,hub-.028,.191,.191]],tow?body:tail,lite?5:14);part=root
 }

 // Wheels and fairings, authored gear-down
 const retract=id==='C310'||arrow;
 function wheel(name,x,r,z0,support,extra=false){
  let p=V(x,r,z0);
  let v=sub(p,support),a=new THREE.Vector3().crossVectors(v,Math.abs(x)>.01?V(-Math.sign(x),0,0):Z.clone().negate());
  part=joint(name,support,a.lengthSq()<1e-6?X:a,retract?1.39:0,'gear');
  if(!sail){
   shaft(silver,support,p,lite?.046:.042,.039,lite?4:9);
   if(!lite){
    if(x!==0){
     shaft(belly,support,mix(support,p,.796),.071,.047,7);
     if(tow)shaft(silver,p,add(support,Z,-.925),.035,.032,7)
    }
    else {
     let elbow=add(p,Z,.096);
     shaft(dark,add(elbow,Y,.164),add(elbow,Y,.294),.055,.067,9);
     for(let s of [1,-1])shaft(silver,add(p,X,r*.391),add(elbow,Y,.217),.019,.026,6)
    }
   }
  }
  let w=r*.389;
  if(lite)shaft(black,add(p,X,-w),add(p,X,w),r,r,8);
  else{
   let sections=[[-1,.68],[-.865,.887],[-.44,1],[.44,1],[.865,.887],[1,.68]];
   let N=16;loftR(sections.map(([t,u])=>Array.from({length:N},(_,i)=>V(x+w*t,r+u*r*Math.sin(i*T/N),z0+u*r*Math.cos(i*T/N)))),black);
   for(let sign of [-1,1]){
    let b=add(p,X,w*sign);
    shaft(silver,b,add(b,X,.012*sign),r*.517,r*.478,12);
    shaft(dark,add(b,X,.012*sign),add(b,X,.016*sign),r*.29,r*.261,10);
    shaft(tinColour,add(b,X,.016*sign),add(b,X,.034*sign),r*.142,r*.113,8);
   }
   if(!retract&&!sail&&!small&&!tow&&!upper){
    let h=r*1.66;
    pod([[x,h,z0+1.19*r,.012,.019],[x,h,z0+.58*r,w*1.4,r*.59],[x,h,z0-.4*r,w*1.44,r*.642],[x,h,z0-1.92*r,.041,.041]],body,10)
   }
  }
  part=root
 }
 const tinColour=0xf7f5ed;
 if(sail){
  wheel('gearMain',0,solo?.159:.191,0,V(0,.357,0));
  let y=solo?.46:.52;shaft(silver,V(0,y+.069,z(.896)),V(0,y-.108,z(.896)),.052,.051,6);
  shaft(black,V(-.032,y-.143,z(.896)),V(.032,y-.143,z(.896)),.086,.086,10);
  mark('towHook',V(0,.467,nose-.056))
 }else{
  let track=twin?(upper?1.44:1.938):tow?1.098:high?(small?1.066:1.294):1.515;
  let radius=twin?.279:small?.193:tow?.276:.228;
  for(let s of [1,-1]){
   let baseX=high||tow||upper?R*.77:track*.943;
   let sup=V(baseX*s,high||tow||upper?bottom+.164:mainY,z(m-.006));
   if(id==='C310')sup.y=1.132;
   wheel(s===1?'gearLeft':'gearRight',s*track,radius,0,sup)
  }
  if(tow){wheel('gearTail',0,.116,z(.939),V(0,.313,z(.906)));mark('towHook',V(0,.298,back+.035))}
  else wheel('gearNose',0,twin?.214:small?.151:.182,z(twin?.145:.128),V(0,twin?.924:axle-.176,z(.105)));
 }
 if(!lite&&!sail&&high&&!small){
  // Quarter lights, set into the sloped aft cabin.
  for(let s of [-1,1]){
   let a=ring(stations[8],s,.012),b=ring(stations[9],s,.012);
   let q=(u,v)=>mix(mix(a[4],b[4],u),mix(a[5],b[5],u),v);
   poly(glass,[q(.12,.05),q(.82,.08),q(.16,.83)],V(s,0,0))
  }
 }
 if(!lite&&!sail){
  let a=V(0,roof-.086,z(twin?.376:high?.358:tow?.51:.357));
  shaft(white,a,add(add(a,Y,tow?.197:.286),Z,-.145),.026,.009,6);
  if(!tow)for(let s of [-1,1]){
   let p=V(s*R*.8,bottom+.05,z(.313)),q=add(add(p,X,s*.179),Y,-.169);
   shaft(silver,p,q,.027,.022,6);box(dark,q,.133,.037,.329)
  }
 }
 mark('beaconTop',V(0,H,back+tipDepth/2));mark('beaconBottom',V(0,bottom,z(.35)));
 mark('navTail',V(0,finbase,back));mark('doorFrontLeft',V(R,sail?.69:axle,z(.329)));
 for(let [g,bins0]of bins)bins0.forEach((b,j)=>{
  if(!b)return;let geo=new THREE.BufferGeometry();
  geo.setIndex(b.ix);
  for(let [key,arr]of [['position',b.p],['normal',b.n],['color',b.c]]){
   
   geo.setAttribute(key,new THREE.Float32BufferAttribute(arr,3))
  }
  geo.normalizeNormals();geo.computeBoundingSphere();
  let o=new THREE.Mesh(geo,j?windows:paint);o.name=(g===root?'airframe':g.name)+(j?'Glass':'Shell');g.add(o)
 });
 root.userData={id,label,length:L,span:S,height:H,lod:+lite,glider:sail,retractable:retract};
 return root;
}
const cache=new WeakMap();
export function pose(root,{spin=0,gear=1,flap=0,rudder=0,elevator=0,aileron=0,spoiler=0,night=0}={}){
 if(!cache.has(root)){
  let parts=[],glass=new Set();
  root.traverse(o=>{
   let u=o.userData;if(u.kind&&u.axis)parts.push([o,new THREE.Vector3(...u.axis),u.kind,u.travel]);
   if(o.material?.name==='windows')glass.add(o.material)
  });cache.set(root,{parts,glass});
 }
 let {parts,glass}=cache.get(root),amt={spin,gear:1-gear,flap:-flap,rudder,elevator,aileron,spoiler};
 for(let [o,axis,k,t]of parts){
  o.quaternion.setFromAxisAngle(axis,amt[k]*t);
  if(k==='gear'&&t)o.visible=gear>.03
 }
 for(let m of glass){m.emissive.setHex(0xffbe75);m.emissiveIntensity=night*.29}
 return root
}
// Optional visual stance for a stationary, unsupported sailplane.
export function parkSailplane(root,side=1){
 const u=root.userData;
 if(!u.glider)return root;
 const r=u.id==='H205'?.159:.191;
 const y=u.id==='H205'?.46:.52;
 const aft=.896*u.length-(u.id==='L13'?.368:u.id==='H205'?.31:.359)*u.length;
 const pitch=-Math.atan2(y-.229,aft);
 const roll=side*Math.atan2((u.id==='L13'?.907:u.id==='H205'?.78:.811)+.39,u.span/2);
 root.rotation.set(pitch,0,roll,'YXZ');
 root.position.y=r*(1-Math.cos(pitch)*Math.cos(roll))+(u.lod?.008:.003)*Math.abs(side);
 return root;
}
export function dispose(root){
 let a=new Set(),b=new Set();root.traverse(o=>{if(o.isMesh){a.add(o.geometry);b.add(o.material)}});
 a.forEach(g=>g.dispose());b.forEach(m=>m.dispose());
}




export const C172={build:(options)=>buildFor("C172",options)};
export const PA28={build:(options)=>buildFor("PA28",options)};
export const C150={build:(options)=>buildFor("C150",options)};
export const C182={build:(options)=>buildFor("C182",options)};
export const P28R={build:(options)=>buildFor("P28R",options)};
export const C310={build:(options)=>buildFor("C310",options)};
export const P68={build:(options)=>buildFor("P68",options)};
export const PA25={build:(options)=>buildFor("PA25",options)};
export const L13={build:(options)=>buildFor("L13",options)};
export const G103={build:(options)=>buildFor("G103",options)};
export const H205={build:(options)=>buildFor("H205",options)};