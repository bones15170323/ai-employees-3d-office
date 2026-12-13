import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import * as tex from './textures.js';
const {rand,pick}=tex;
const PI=Math.PI,H=PI/2,V=T.Vector3;
const white='#f5f5f1',ink='#263344',metal='#596672',oak='#bf8654',pine='#e6b77e';

// Coordinates are in metres. Each employee faces the open side of their station.
export const stations={
  E01:[-1.68,7.32,.38], E02:[-5.85,-8.8,.56], E03:[-5.65,1.9,.72],
  E04:[4.65,4.05,-.52], E05:[-10.5,-3,.96], E06:[6.25,-5.8,-.58],
  E07:[12.35,3.63,-.52], E08:[12.15,-7.7,-.65]
};

export function light(scene,renderer){
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.08;
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
  const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment();
  scene.environment=pmrem.fromScene(room,.04).texture;
  scene.environmentIntensity=.49;
  room.dispose();pmrem.dispose();
  scene.add(new T.HemisphereLight(0xe1f1ff,0xffe2cb,1.23));
  function sun(x,y,z,c,power){
    const l=new T.DirectionalLight(c,power);
    l.position.set(x,y,z);scene.add(l);return l;
  }
  const key=sun(-24,27,13,0xffeed4,2.02);
  key.castShadow=true;
  Object.assign(key.shadow.camera,{left:-24,right:24,bottom:-23,top:23,near:1,far:75});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.mapSize.set(2048,2048);key.shadow.bias=-.00019;key.shadow.normalBias=.018;
  sun(11,8,-14,0xd3ebff,.98);sun(7,3,11,0xfff8eb,.48);
}

export function buildOffice(scene,employees){
  const dept=id=>employees.find(e=>e.id===id).dept;
  const obstacles=[],batches=new Map(),roof=new T.Group();
  scene.add(roof);
  const cube=new T.BoxGeometry(),plane=new T.PlaneGeometry(),cylinder=new T.CylinderGeometry(1,1,1,24),
    ball=new T.SphereGeometry(1,12,8),pot=new T.CylinderGeometry(1,.75,1,24);
  const std=new T.MeshStandardMaterial({roughness:.8}),flat=new T.MeshBasicMaterial({toneMapped:false}),
    glass=new T.MeshBasicMaterial({transparent:true,opacity:.065,depthWrite:false,side:T.DoubleSide}),
    shadow=tex.shade(),fabric=tex.rug(),screen=tex.screen(),board=tex.board();
  let parent=scene,frame=new T.Matrix4();
  const dummy=new T.Object3D();
  function local(x,y,z,a,draw){
    const outer=frame;
    frame=outer.clone().multiply(new T.Matrix4().makeRotationY(a).setPosition(x,y,z));
    draw();frame=outer;
  }
  function part(geo,c,x,y,z,w,h,d,mat=std,cast=false,rx=0,ry=0,rz=0){
    const key=[parent.id,geo.id,mat.id,cast].join('/');
    if(!batches.has(key))batches.set(key,{geo,mat,cast,parent,items:[]});
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(rx,ry,rz,'YXZ');
    dummy.updateMatrix();
    batches.get(key).items.push([new T.Matrix4().multiplyMatrices(frame,dummy.matrix),new T.Color(c)]);
  }
  const box=(...p)=>part(cube,...p);
  const cyl=(c,x,y,z,r,h,geo=cylinder,mat=std,cast=false)=>part(geo,c,x,y,z,r,h,r,mat,cast);
  const panel=(mat,x,y,z,w,h,rx=0,ry=0)=>part(plane,'white',x,y,z,w,h,1,mat,false,rx,ry);
  const ao=(x,z,w,d,y=.012)=>panel(shadow,x,y,z,w,d,-H);
  function block(x,z,w,d){
    const b=new T.Box3(new V(x-w/2,0,z-d/2),new V(x+w/2,1,z+d/2)).applyMatrix4(frame);
    obstacles.push({x1:b.min.x,x2:b.max.x,z1:b.min.z,z2:b.max.z});
  }
  function rod(c,a,b,r){
    const u=new V(...a),v=new V(...b),p=u.clone().lerp(v,.5);
    const rot=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),v.sub(u).normalize()),'YXZ');
    cylRod(c,p,r,u.distanceTo(p)*2,rot);
  }
  function cylRod(c,p,r,h,rot){part(cylinder,c,p.x,p.y,p.z,r,h,r,std,false,rot.x,rot.y,rot.z)}
  const floor=new T.Mesh(new T.PlaneGeometry(40,28),tex.wood());
  floor.rotation.x=-H;floor.receiveShadow=true;scene.add(floor);
  box('#e4dacc',0,-.17,0,40,.32,28);
  panel(tex.sunlight(),0,.002,0,40,28,-H);

  // Daylight, layered skyline and curtain wall.
  scene.fog=new T.FogExp2(0xd6ebfb,.011);
  const sky=new T.Mesh(new T.SphereGeometry(230,40,32),tex.basic(tex.paint(32,1024,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);
    for(const [p,color] of [[0,'#438deb'],[.38,'#77c0ff'],[.49,'#d9f3ff'],[.53,'#f5fbff'],[1,'#c9e1ef']])g.addColorStop(p,color);
    c.fillStyle=g;c.fillRect(0,0,w,h);
  })));
  sky.material.side=T.BackSide;sky.material.fog=false;scene.add(sky);
  const facade=tex.facade();
  for(let j=0;j<4;j++)local(0,0,0,H*j,()=>{
    for(let i=-11;i<=11;i++){
      const x=i*8.3+rand()*3,z=-35-rand()*65,width=5+rand()*7;
      const h=rand()*23-6,base=-45;
      const color=pick(['#ffffff','#bedaf3','#dde6eb','#8fb5d7','#b9d6eb']);
      box(color,x,(h+base)/2,z,width,h-base,width,facade);
      box('#b1cddd',x,h,z,width+.06,.32,width+.06,flat);
      box(color,x,h+.63,z,width*.7,1.2,width*.74,flat);
      if(i%4===0)cyl('#7692ac',x,h+2,z,.09,5,cylinder,flat);
    }
    const span=j%2?28:40,n=j%2?10:14,z=j%2?-20:-14;
    box(white,0,.09,z,span,.18,.21);box(metal,0,4.35,z,span,.06,.13);
    box(white,0,5.8,z,span,.5,.4);panel(glass,0,2.9,z,span,5.8);
    for(let k=0;k<=n;k++){
      const x=span*(k/n-.5);
      box('#586d7b',x,2.9,z,.084,5.8,.14);
      if(k%4===1)box('#f6f5ed',x,2.9,z+.12,.43,5.8,.45);
    }
  });
  // The suspended ceiling is visible only from inside during the fly-in.
  parent=roof;
  box('#edece7',0,6.03,0,40,.16,28);
  for(let i=-19;i<20;i+=2)box('#c9cdd2',i,5.935,0,.015,.03,28);
  for(let i=-13;i<14;i+=2)box('#c9cdd2',0,5.935,i,40,.03,.015);
  for(let x of [-14,-7,7,14])for(let z of [-9,0,9]){
    box('#a1a6ab',x,5.9,z,4.8,.1,.2);box('white',x,5.834,z,4.75,.05,.16,flat);
    for(let s of [-1,1])cyl(ink,x+s*1.94,5.02,z,.014,1.82);
    box('#475260',x,4.1,z,4.55,.095,.13);
    box('#fffdf3',x,4.043,z,4.5,.036,.135,flat);
  }
  for(let i=-23;i<=23;i++)box(i%3?pine:oak,i*.17,5.74,-.5,.11,.25,8.4);
  for(let i=0;i<2;i++){
    const y=4.42-i*.58,r=2.83-i*.87;
    const ring=new T.TorusGeometry(r,.071,8,72);
    part(ring,'#8b714c',0,y,-.5,1,1,1,std,false,H);
    part(ring,'#fffff6',0,y-.052,-.5,1,1,1,flat,false,H);
    for(let a=0;a<6;a++)cyl(metal,Math.sin(a*PI/3)*r,(y+5.8)/2,Math.cos(a*PI/3)*r-.5,.009,5.8-y);
  }
  parent=scene;
  // Curved leaf blades taper from stem to tip.
  const leaf=new T.PlaneGeometry(1,1,2,8),pos=leaf.attributes.position;
  for(let i=0;i<pos.count;i++){
    const t=.5-pos.getY(i),x=pos.getX(i);
    pos.setXYZ(i,x*Math.sin(PI*t)**.7,t-.72*t*t-Math.abs(x)*.052,t*.65);
  }
  leaf.computeVertexNormals();
  const leaves=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.77});
  function plant(x,z,s=1,y=0){
    cyl('#eae7dc',x,y+.29*s,z,.31*s,.58*s,pot);
    cyl('#544135',x,y+.582*s,z,.28*s,.012*s);
    if(!y){block(x,z,.53*s,.53*s);ao(x,z,1.6*s,1.5*s)}
    for(let i=0;i<24;i++){
      const a=i*2.4,t=i/24,r=(.23-.15*t)*s,h=(.69+t*.74)*s;
      const u=x+r*Math.sin(a),v=z+r*Math.cos(a);
      rod('#507237',[x,y+.56*s,z],[u,y+h,v],.009*s);
      part(leaf,pick(['#257044','#488331','#387139','#78a244','#1f633f']),u,y+h,v,
        (.19+rand()*.14)*s,.93*s,(.5+rand()*.46)*s,leaves,false,.64-t*1.24,a,rand()-.5);
    }
  }
  function carpet(x,z,w,d,c){part(plane,c,x,.007,z,w,d,1,fabric,false,-H)}
  function zone(x,z,title,sub){
    const mat=tex.sign(title,sub);mat.opacity=.58;panel(mat,x,.017,z,3.6,.9,-H);
  }
  function chair(x,z,a=0){
    local(x,0,z,a,()=>{
      ao(0,0,1.35,1.24);cyl(metal,0,.26,0,.053,.38);
      for(let i=0;i<5;i++)local(0,0,0,i*PI*.4,()=>{
        box(ink,0,.109,.149,.044,.045,.32);
        part(ball,ink,0,.06,.3,.043,.06,.06);
      });
      part(ball,'#34445a',0,.48,0,.343,.092,.312);
      box('#354659',0,.77,-.278,.552,.58,.08,std,false,-.13);
      box('#253449',0,.745,-.332,.066,.48,.068,std,false,-.13);
      for(let i of [-1,1]){
        box(ink,i*.31,.548,0,.034,.24,.038);
        box(ink,i*.31,.672,0,.065,.04,.262);
      }
    });
  }
  function pc(x,y,z,a=0){
    local(x,y,z,a,()=>{
      box(metal,0,.021,0,.31,.029,.21);
      box(metal,0,.19,0,.078,.36,.075);
      box(ink,0,.437,0,.883,.508,.054);
      panel(screen,0,.438,.03,.84,.47);
      box('#9ba6b2',0,.034,.353,.458,.036,.152);
      for(let i=0;i<5;i++)box(white,0,.053,.3+i*.026,.439,.008,.017);
      part(ball,'#d7dce2',.34,.044,.35,.041,.026,.061);
    });
  }
  function desk(x,z,a=0){
    local(x,0,z,a,()=>{
      block(0,.27,4.24,1.93);ao(0,.22,6.2,2.9);
      box(white,0,.76,0,4.3,.089,1.14,std,true);
      box('#c0c8ca',0,.666,0,4.06,.1,.09);
      for(const s of [-1,1]){
        box(white,s*1.91,.356,0,.12,.712,.93,std,true);
        pc(s*.98,.81,-.065,-s*.095);chair(s*1.02,.846,PI+s*.23);
      }
      plant(0,.04,.354,.805);
      box('#d8dedf',-1.51,.328,0,.51,.645,.76,std,true);
      for(let i=0;i<3;i++)box(white,-1.51,.13+i*.2,.39,.496,.19,.024);
      cyl('#438f9c',1.65,.88,.33,.064,.15);
      cyl('#583521',1.65,.96,.33,.054,.012);
    });
  }
  function shelf(x,z,a){
    local(x,0,z,a,()=>{
      block(0,0,3.5,.6);ao(0,0,5,1.45);
      box('#a27451',0,.77,-.24,3.55,1.54,.06);
      for(let x of [-1.75,-.59,.59,1.75])box(pine,x,.77,0,.066,1.54,.54);
      for(let i=0;i<=3;i++){
        box(pine,0,i*.49+.06,0,3.55,.068,.56);
        if(i===3)break;
        for(let j=-1;j<=1;j++){
          if((j+i)%3===0)box(white,j*1.17,.31+i*.49,0,1.09,.425,.493);
          else for(let k=0;k<9;k++){
            const h=.21+rand()*.18;
            box(pick(['#faf4dc','#97acbc','#547887','#495462','#e3a458']),j*1.17-.44+k*.082,.1+i*.49+h/2,0,.075,h,.32);
          }
        }
      }
      plant(-1.13,0,.48,1.57);
    });
  }
  // Reception and entrance.
  local(-4.65,0,7.25,0,()=>{
    block(0,-.18,4.53,1.41);ao(0,0,6.5,2.42);
    box('#885633',0,.54,0,4.34,1,.94,std,true);
    for(let j=-21;j<=21;j++)box(j%3?pine:'#d7a269',j*.1,.54,.508,.075,.95,.09);
    box(white,0,1.08,0,4.56,.146,1.19,std,true);
    box('#fff1d6',0,.983,.57,4.4,.03,.03,flat);
    box('#fff2ca',0,.061,.48,4.38,.05,.035,flat);
    box(white,.98,.56,.564,2.12,.64,.074);
    panel(tex.sign('RECEPTION','受 付'),.98,.55,.605,1.94,.485);
    pc(-.4,1.135,-.25,PI);plant(-1.72,0,.48,1.15);chair(-.4,-1.05);
    plant(-2.89,.12,1.38);
    zone(.15,1.59,'RECEPTION',dept('E01'));
  });
  for(const i of [-1,1]){
    box('#e9f4fc',i*1.12,2.01,13.82,.052,4.02,.11);
    cyl(metal,i*.135,1.16,13.71,.027,.7);
  }
  box('#e9f4fc',0,4,13.82,2.28,.057,.11);
  // Meeting table and executive display.
  carpet(0,-.5,7.55,5.92,'#a6b9c6');
  block(0,-.5,6.34,3.94);ao(0,-.5,8.4,4.7);
  box(pine,0,.765,-.5,5.36,.116,2.22,std,true);
  box('#eee3ce',0,.822,-.5,5.35,.015,2.21);
  box(ink,0,.844,-.5,3.7,.03,.148);
  for(const i of [-1,1]){
    box(metal,i*1.78,.365,-.5,.25,.73,1.52,std,true);
    chair(2.95*i,-.5,-i*H);
    for(let j=-2;j<=2;j++)chair(j*1.02,-.5+i*1.523,i===1?PI:0);
    plant(i*4.37,-11.8,1.4);
  }
  plant(0,-.5,.248,.853);
  zone(0,3.05,'MEETING','会議エリア');
  block(0,-13.6,7.8,.8);
  box('#815834',0,2.93,-13.68,7.85,5.86,.43);
  for(let i=-25;i<=25;i++)box(i%4?oak:pine,i*.153,2.93,-13.39,.119,5.86,.185);
  box(ink,0,2.85,-13.14,6.64,3.2,.26);
  panel(board.mat,0,2.85,-12.995,6.47,3.03);
  box(white,0,.4,-12.986,6.2,.76,.65,std,true);block(0,-13,6.25,.72);
  for(const s of [-1,1])box('#fff6d9',s*3.57,2.93,-13.26,.042,5.86,.05,flat);

  carpet(-10,1,6.5,5.25,'#c6c4bc');desk(-9.78,.42);plant(-7.11,-.79,1.07);
  zone(-8.46,4.22,'MARKETING',dept('E03'));
  carpet(8,2.35,6,4.9,'#a8bfcc');desk(8,2.03);plant(10.64,3.83,1.2);
  zone(7,5.29,'SALES',dept('E04'));
  carpet(-9.08,-9.6,6.84,5.2,'#c1bfb1');desk(-9.17,-10.14);plant(-11.97,-9.8,1.2);
  zone(-8.35,-6.42,'STRATEGY',dept('E02'));
  carpet(-14.86,-4,6.55,5.1,'#b9cfc7');desk(-14.55,-4.53);plant(-12,-5,1.13);
  zone(-13.9,-.76,'OPERATIONS',dept('E05'));
  carpet(7.04,-8.67,5.56,5.2,'#afc0cf');desk(7.1,-9.2);plant(9.31,-6.86,1.1);
  zone(7.52,-4.42,'DATA',dept('E06'));
  carpet(15.37,1.37,6.74,5.39,'#dfc7b0');desk(15.12,.91);plant(12.64,1.41,1.02);
  zone(15.13,4.74,'PEOPLE',dept('E07'));
  for(let i of [-1,1]){
    for(let z of [-9,0,9])shelf(i*19.47,z,-i*H);
    for(let z of [-12,-5.6,5.4,12])plant(i*18.84,z,1.28);
    for(let x of [8,15])shelf(x*i,13.44,PI);
  }
  // AI laboratory with luminous rails and a suspended wireframe sculpture.
  carpet(15.05,-9.14,6.9,6.42,'#677fa7');desk(15.81,-9.61);
  zone(14.64,-5.25,'AI LAB',dept('E08'));
  box('#304c6a',15.2,2.28,-13.32,6.38,4.55,.31);
  block(15.2,-13.33,6.4,.41);
  panel(tex.sign('AI LAB',dept('E08'),'#b2faff'),15.2,2.87,-13.03,4.34,1.085);
  for(let i of [-1,1]){
    box('#78faff',15.2+i*2.92,2.28,-13.12,.05,4.54,.084,flat);
    box('#84faff',15.05+i*3.43,.023,-9.14,.044,.03,6.42,flat);
  }
  cyl(ink,12.43,.45,-10.8,.65,.9);cyl('#80faff',12.43,.91,-10.8,.64,.046,cylinder,flat);
  block(12.43,-10.8,1.28,1.28);
  const holo=new T.Mesh(new T.IcosahedronGeometry(.65,1),new T.MeshBasicMaterial({color:0x4efaff,wireframe:true}));
  holo.position.set(12.43,1.95,-10.8);scene.add(holo);
  // Lounge groups, upholstered cushions and occasional tables.
  function sofa(x,z,a){
    local(x,0,z,a,()=>{
      block(0,0,3.54,1.13);ao(0,0,5.46,2.18);
      box('#967051',0,.16,0,3.39,.25,1,std,true);
      box('#ded5c7',0,.53,-.45,3.58,.82,.28,std,true);
      for(let i=-1;i<=1;i++){
        box('#efe9dc',1.028*i,.362,.13,1.007,.28,.91,std,true);
        box('#e9dfd2',1.028*i,.754,-.267,1.01,.61,.234,std,true,-.12);
      }
      for(let s of [-1,1]){
        box('#e4dbd0',1.68*s,.46,.03,.26,.66,1.13,std,true);
        box(s===1?'#e4a353':'#53959b',1.29*s,.774,.06,.54,.54,.184,std,false,-.24,-s*.18,s*.18);
      }
    });
  }
  function lounge(x,z,a){
    local(x,0,z,a,()=>{
      carpet(0,0,6.5,5.54,'#9ab9ba');sofa(1.88,0,-H);sofa(-.6,2.035,PI);
      ao(-.45,.03,3,2.74);block(-.45,.03,1.5,1.5);
      cyl(oak,-.45,.26,.03,.41,.48);cyl(white,-.45,.53,.03,.846,.086,cylinder,std,true);
      plant(-.71,-.17,.372,.577);
      for(let i=0;i<3;i++)box([ink,'#e0ac62',white][i],-.316,.598+i*.043,.32,.4,.04,.27,std,false,0,.3-i*.23);
      plant(2.06,-2.19,1.42);
    });
  }
  carpet(5.76,8.63,6.9,5.51,'#98b9bb');
  sofa(5.45,7.11,-.54);
  ao(3.71,8.28,2.7,2.46);block(3.71,8.28,1.39,1.39);
  cyl(oak,3.71,.255,8.28,.39,.47);cyl(white,3.71,.52,8.28,.75,.08,cylinder,std,true);
  plant(3.8,8.19,.43,.56);
  for(let i=0;i<3;i++)box([ink,'#cb8c45',white][i],3.43,.58+i*.043,8.45,.4,.04,.27,std,false,0,.3-i*.23);
  plant(7.26,8.02,1.3);
  lounge(-13.42,8.32,PI);lounge(14.45,9.13,0);
  plant(3.03,10.64,1.27);plant(-3.79,11.36,1.28);
  plant(-14.07,-11.6,1.5);
  for(const {geo,mat,items,cast,parent} of batches.values()){
    const mesh=new T.InstancedMesh(geo,mat,items.length);
    items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)});
    mesh.castShadow=cast;mesh.receiveShadow=mat.isMeshStandardMaterial;
    if(mat===shadow)mesh.renderOrder=2;
    parent.add(mesh);
  }
  batches.clear();
  return {roof,obstacles,holo,updateBoard:board.update,shadow};
}
