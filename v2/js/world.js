import * as T from 'three';
import {preparePose} from './pose.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {buildOffice,light,stations} from './office.js';
import {makeGuide,miniMap,distance,move} from './navigation.js';

const $=s=>document.querySelector(s),V=T.Vector3,clamp=T.MathUtils.clamp;
const turn=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*(1-Math.exp(-t*9));
export async function createWorld({ceo,employees},meta,ui,api){
  const canvas=$('#world'),scene=new T.Scene(),camera=new T.PerspectiveCamera(56,1,.055,320);
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false});
  const mobile=()=>matchMedia('(pointer:coarse)').matches||innerWidth<=760;
  const manager=new T.LoadingManager(),loader=new GLTFLoader(manager),clickable=[];
  const actors=[ceo,...employees],talkRange=2.2;
  const loads=actors.map(async e=>{
    const gltf=await loader.loadAsync('./'+e.model);
    const info=meta[e.model.split('/').pop().split('.')[0]];
    const m=gltf.scene;
    m.scale.setScalar(info.scale);m.position.fromArray(info.offset);
    m.traverse(o=>{
      if(!o.isMesh)return;
      e.gait=preparePose(o,info,e===ceo);
      o.castShadow=true;
      const mat=o.material;
      mat.roughness=.76;mat.metalness=0;mat.envMapIntensity=1.55;
      if(mat.map)mat.map.colorSpace=T.SRGBColorSpace;
      if(e===ceo)ceo.material=mat;
      else{clickable.push(o);o.userData.employee=e}
    });
    e.group=new T.Group();e.group.add(m);scene.add(e.group);
    $('progress').value=++api.loadedModels;
    $('#progress').textContent='人物モデルを読み込み中　'+api.loadedModels+' / 9';
  });
  light(scene,renderer);
  const room=buildOffice(scene,employees);
  const ready=new Promise(resolve=>{manager.onLoad=resolve});
  await Promise.all([...loads,ready]);
  for(const e of actors){
    const [x,z,yaw]=stations[e.id]||[0,9.78,Math.PI];
    e.group.position.set(x,0,z);e.group.rotation.y=yaw;
    e.shadow=new T.Mesh(new T.PlaneGeometry(1.35,.84),room.shadow);
    e.shadow.rotation.x=-Math.PI/2;e.shadow.position.set(x,.015,z);e.shadow.renderOrder=3;scene.add(e.shadow);
    if(e===ceo)continue;
    Object.assign(e,{x,z,yaw,status:'待機中',hasMarker:false});
    const button=document.createElement('button');button.className='tag';
    button.innerHTML='<em hidden>!</em><span></span><small><b class="dot"></b><span></span></small>';
    button.children[1].textContent=e.name;
    button.title=e.dept+' ｜ '+e.skills;
    button.onclick=()=>ui.talkTo(e.id);
    $('#labels').append(button);e.tag=button;
  }
  const p=ceo.group.position,guide=makeGuide(scene,room.obstacles,employees),map=miniMap($('#map canvas'),room.obstacles,employees);
  let angle=0,pitch=.178,zoom=3.85,view='third',stride=0,goal=Math.PI,firstPitch=.045;
  const keys=new Set(),stick=$('#stick'),joy=new T.Vector2();
  let measureTags=true;
  function resize(){
    measureTags=true;
    const w=innerWidth,h=innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio,mobile()?1.5:1.75));renderer.setSize(w,h,false);
    camera.aspect=w/h;camera.fov=camera.aspect<.8?68:56;camera.updateProjectionMatrix();
  }
  resize();addEventListener('resize',resize);
  if(camera.aspect<.8)angle=-.124;
  function nearest(){
    let best=null,limit=talkRange;
    for(const e of employees){
      const dist=distance(p,e);
      if(dist<=limit){best=e;limit=dist}
    }
    return best;
  }
  function setView(value){
    if(!['first','third'].includes(value))return;
    view=value;ceo.group.visible=ceo.shadow.visible=view==='third';
    renderer.shadowMap.needsUpdate=true;
    $('#view').classList.toggle('on',view==='first');
    $('#view').title=view==='first'?'三人称に切替（V）':'一人称に切替（V）';
  }
  function teleportNear(id){
    const e=employees.find(v=>v.id===id);if(!e)return;
    ui.closeChat();placeNear(e);
  }
  function approach(e){
    if(distance(p,e)<=talkRange)return;
    placeNear(e);
    canvas.animate([{opacity:.08},{opacity:1}],{duration:260,easing:'ease-out'});
  }
  function placeNear(e){
    stop();portrait=0;shoulder=0;nearby=null;
    angle=-e.yaw;
    p.set(e.x+1.5*Math.sin(e.yaw),0,e.z+1.5*Math.cos(e.yaw));
    ceo.group.rotation.y=goal=Math.PI+e.yaw;pitch=.178;firstPitch=.045;
    renderer.shadowMap.needsUpdate=true;
  }
  let portrait=0,subject=null,guideTarget=null,shoulder=0,nearby=null;
  const eye=new V(),aimAt=new V(),portraitRotation=new T.Quaternion(),lookMatrix=new T.Matrix4();
  function fadeCeo(target,dt){
    // Test the sight line to the employee's upper body against the CEO's torso.
    let opacity=1;
    if(target){
      const c=camera.position,vx=target.x-c.x,vz=target.z-c.z;
      const u=((p.x-c.x)*vx+(p.z-c.z)*vz)/(vx*vx+vz*vz);
      if(u>0&&u<1&&c.y+(1.3-c.y)*u<1.8){
        const gap=Math.hypot(c.x+vx*u-p.x,c.z+vz*u-p.z);
        opacity=.35+.65*T.MathUtils.smoothstep(gap,.32,.45);
      }
    }
    const mat=ceo.material;
    mat.opacity=T.MathUtils.damp(mat.opacity,opacity,16,dt);
    if(Math.abs(mat.opacity-opacity)<.002)mat.opacity=opacity;
    if(mat.transparent!==(mat.opacity<1)){
      mat.transparent=mat.opacity<1;mat.needsUpdate=true;
    }
  }
  function follow(dt=0,near=null){
    const dx=Math.sin(angle),dz=-Math.cos(angle);
    if(near)nearby=near;
    shoulder=clamp(shoulder+dt*(near&&view==='third'?2.8:-3.5),0,1);
    let showCeo=false;
    if(view==='first'){
      camera.position.set(p.x,1.59+p.y*.35,p.z);
      camera.rotation.set(-firstPitch,-angle,0,'YXZ');
    }else{
      const blend=T.MathUtils.smoothstep(shoulder,0,1);
      const x=clamp(p.x-dz*.76*blend,-19.66,19.66);
      const z=clamp(p.z+dx*.76*blend,-13.69,13.69);
      let d=Math.min(zoom*(1-.32*blend),(19.66+Math.sign(dx)*x)/(Math.abs(dx)||.00001),(13.69+Math.sign(dz)*z)/(Math.abs(dz)||.00001));
      // The two full-height monitor walls project beyond the glass.
      if(dz>0){
        for(const [wallX,wallZ,half] of [[0,-12.75,4.1],[15.2,-12.8,3.45]]){
          const limit=(z-wallZ)/dz;
          if(limit>0&&Math.abs(x-limit*dx-wallX)<half)d=Math.min(d,limit);
        }
      }
      const y=Math.min(5.25,1.74+d*Math.tan(pitch));
      camera.position.set(x-dx*d,y,z-dz*d);
      camera.rotation.set(-Math.atan2(y-1.74,d),-angle,0,'YXZ');
      if(blend>0){
        aimAt.set(nearby.x,1.53,nearby.z);
        portraitRotation.setFromRotationMatrix(lookMatrix.lookAt(camera.position,aimAt,camera.up));
        camera.quaternion.slerp(portraitRotation,blend);
      }
      showCeo=d>.8;
    }
    const talking=employees.find(e=>e.id===ui.speaker()&&distance(e,p)<=talkRange);
    if(talking)subject=talking;
    portrait=clamp(portrait+dt*(talking?2.55:-3.2),0,1);
    if(portrait>0){
      const f=portrait*portrait*(3-2*portrait);
      const scale=1.43/distance(p,subject);
      eye.set(subject.x+(p.x-subject.x)*scale,1.59,subject.z+(p.z-subject.z)*scale);
      aimAt.set(subject.x,1.27,subject.z);
      portraitRotation.setFromRotationMatrix(lookMatrix.lookAt(eye,aimAt,camera.up));
      camera.position.lerp(eye,f);camera.quaternion.slerp(portraitRotation,f);
      showCeo=showCeo&&f<.32;
    }
    if(ceo.group.visible!==showCeo)renderer.shadowMap.needsUpdate=true;
    ceo.shadow.visible=ceo.group.visible=showCeo;
    fadeCeo(showCeo?near:null,dt);
    camera.updateMatrixWorld();
  }
  const toggle=()=>setView(view==='third'?'first':'third');
  $('#view').onclick=toggle;
  $('#talk').onclick=()=>{const e=nearest();if(e)ui.talkTo(e.id)};
  const blocked=()=>!api.ready||ui.blocked()||document.activeElement?.tagName==='INPUT';
  addEventListener('keydown',e=>{
    if(e.code==='Escape'&&!api.ready){api.skipIntro();return}
    if(e.isComposing||e.ctrlKey||e.altKey||e.metaKey||blocked())return;
    if(e.code.startsWith('Arrow'))e.preventDefault();
    keys.add(e.code);
    if(!e.repeat&&e.code==='KeyV')toggle();
    if(!e.repeat&&e.code==='KeyE')$('#talk').click();
  });
  addEventListener('keyup',e=>keys.delete(e.code));
  let drag=null,stickId=null;
  function stop(){
    keys.clear();joy.set(0,0);stick.firstElementChild.style.transform='';stickId=null;drag=null;
  }
  addEventListener('blur',stop);
  document.addEventListener('focusin',e=>{if(e.target.matches('input,dialog'))stop()});
  const ray=new T.Raycaster();
  canvas.onpointerdown=e=>{
    if(!api.ready||ui.blocked()||e.button!==0||drag)return;
    canvas.focus({preventScroll:true});
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:0};canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove=e=>{
    if(e.pointerId!==drag?.id)return;
    const x=e.clientX-drag.x,y=e.clientY-drag.y;
    drag.moved+=Math.hypot(x,y);drag.x=e.clientX;drag.y=e.clientY;
    if(drag.moved<4)return;
    const speed=e.pointerType==='touch'?.006:.004;
    angle+=x*speed;
    if(view==='first')firstPitch=clamp(firstPitch+y*speed,-1.22,1.22);
    else pitch=clamp(pitch+y*speed,-.12,.78);
  };
  canvas.onpointerup=e=>{
    if(e.pointerId!==drag?.id)return;
    if(drag.moved<5){
      ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera);
      const hit=ray.intersectObjects(clickable,false)[0];
      if(hit)ui.talkTo(hit.object.userData.employee.id);
    }
    drag=null;
  };
  canvas.onpointercancel=()=>drag=null;
  canvas.onwheel=e=>{if(!blocked()&&view==='third')zoom=clamp(zoom+e.deltaY*.004,1.75,6.8)};
  stick.onpointerdown=e=>{if(stickId===null){stickId=e.pointerId;stick.setPointerCapture(stickId);stick.onpointermove(e)}};
  stick.onpointermove=e=>{
    if(e.pointerId!==stickId)return;
    const r=stick.getBoundingClientRect();
    joy.set(e.clientX-r.x-r.width/2,e.clientY-r.y-r.height/2).divideScalar(40).clampLength(0,1);
    stick.firstElementChild.style.transform='translate('+joy.x*39+'px,'+joy.y*39+'px)';
  };
  stick.onlostpointercapture=e=>{if(e.pointerId===stickId){stickId=null;joy.set(0,0);stick.firstElementChild.style.transform=''}};

  let shadowTime=0;
  const key=(a,b)=>Number(keys.has(a)||keys.has(b));
  function walk(dt,t){
    if(ui.blocked()&&(keys.size||drag||stickId!==null))stop();
    const x=joy.x+key('KeyD','ArrowRight')-key('KeyA','ArrowLeft'),z=joy.y+key('KeyS','ArrowDown')-key('KeyW','ArrowUp');
    const l=Math.hypot(x,z),active=l>.06&&!blocked();
    let walking=false;
    if(active){
      const speed=(key('ShiftLeft','ShiftRight')?5.5:3.05)*Math.min(1,l);
      const dx=(x*Math.cos(angle)-z*Math.sin(angle))/l,dz=(x*Math.sin(angle)+z*Math.cos(angle))/l;
      const n=Math.ceil(dt*speed/.095),px=p.x,pz=p.z;
      for(let i=0;i<n;i++)move(p,dx*speed*dt/n,dz*speed*dt/n,room.obstacles,employees);
      const travelled=Math.hypot(px-p.x,pz-p.z);
      walking=travelled>.0001;stride+=travelled*3.9;goal=Math.atan2(dx,dz);
      if(t-shadowTime>.055){renderer.shadowMap.needsUpdate=true;shadowTime=t}
    }
    const weights=ceo.gait,blend=1-Math.exp(-dt*20);
    weights[0]+=((walking?Math.sin(stride):0)-weights[0])*blend;
    for(let j=1;j<=2;j++){
      const lift=walking?Math.max(0,(j===1?-1:1)*Math.cos(stride)):0;
      weights[j]+=(lift-weights[j])*blend;
    }
    p.y=walking?.032*Math.abs(Math.cos(stride)):0;
    ceo.shadow.position.set(p.x,.018,p.z);
    ceo.group.rotation.z=walking?.037*Math.sin(stride):.003*Math.sin(t);
    ceo.group.rotation.y=turn(ceo.group.rotation.y,goal,dt);
    ceo.group.scale.y=1+.006*Math.sin(t*1.85);
  }
  const projecting=new V();
  function labels(near){
    if(ui.speaker())return;
    const w=innerWidth,h=innerHeight,used=[],small=w<761;
    if(measureTags){
      // Measure unscaled text once after status/viewport changes, including hidden tags.
      for(const e of employees)e.tag.hidden=false;
      for(const e of employees){
        e.tagWidth=e.tag.offsetWidth;
        e.tagHeight=e.tag.offsetHeight;
      }
      measureTags=false;
    }
    for(const e of employees)e.cameraDist=projecting.set(e.x,1.875,e.z).distanceTo(camera.position);
    const ordered=employees.slice().sort((a,b)=>Number(b.hasMarker)-Number(a.hasMarker)||a.cameraDist-b.cameraDist);
    for(const e of ordered){
      const tag=e.tag,d=e.cameraDist;
      projecting.set(e.x,1.875,e.z).project(camera);
      let x=(projecting.x+1)*w/2,y=(1-projecting.y)*h/2;
      if(projecting.z>=1||projecting.z<=-1||x<=0||x>=w||y>=h||y<=0||(d>=22&&!e.hasMarker)){
        tag.hidden=true;continue;
      }
      const far=T.MathUtils.smoothstep(d,15,18);
      const scale=e.hasMarker?1:clamp(1.22-d*.034,.76,1)*(small ? .89 : 1)*(1-.2*far);
      // Include the pointer and the full bounce of the report marker.
      const half=e.tagWidth*scale/2+4,above=(e.tagHeight+(e.hasMarker?56:0))*scale+4,below=6*scale+4;
      const top=small?116:90;
      x=clamp(x,half,w-half);
      y=clamp(y,top+above,h-below);
      const free=(cx,cy)=>used.every(r=>cx+half<=r.left||cx-half>=r.right||cy+below<=r.top||cy-above>=r.bottom);
      if(!free(x,y)){
        if(!e.hasMarker){tag.hidden=true;continue}
        // Stack simultaneous reports in the closest available space.
        const xs=[x,...used.flatMap(r=>[r.left-half,r.right+half])];
        const ys=[y,...used.flatMap(r=>[r.top-below,r.bottom+above])];
        let best=Infinity;
        for(const cx of xs)for(const cy of ys){
          if(cx<half||cx>w-half||cy<top+above||cy>h-below||!free(cx,cy))continue;
          const delta=Math.hypot(cx-xs[0],cy-ys[0]);
          if(delta<best){best=delta;x=cx;y=cy}
        }
      }
      tag.hidden=false;
      used.push({left:x-half,right:x+half,top:y-above,bottom:y+below});
      tag.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-100%) scale('+scale+')';
      tag.style.opacity=e.hasMarker?1:clamp((23-d)/10,.22,1)*(1-.32*far);
    }
    $('#talk').hidden=!near;
  }
  function update(tasks){
    measureTags=true;
    room.updateBoard(tasks);
    const active=tasks.find(t=>t.status==='報告あり');
    guideTarget=employees.find(e=>e.id===active?.employeeId);
    for(const e of employees){
      e.hasMarker=tasks.some(t=>t.employeeId===e.id&&t.status==='報告あり');
      e.status=e.hasMarker?'報告あり':tasks.some(t=>t.employeeId===e.id&&t.status==='作業中')||ui.pending(e.id)?'作業中':'待機中';
      e.tag.querySelector('em').hidden=!e.hasMarker;
      e.tag.querySelector('small span').textContent=e.dept+' ・ '+e.status;
      e.tag.style.setProperty('--dot',e.hasMarker?'#ff842e':e.status==='作業中'?'#5188ff':'#13be88');
    }
  }
  function destination(){return guideTarget}
  function state(){
    const near=nearest();
    return {view,ceo:{x:p.x,z:p.z},nearest:near?{id:near.id,name:near.name,dist:distance(p,near)}:null,employees:employees.map(({id,name,status,hasMarker,x,z})=>({id,name,status,hasMarker,x,z})),guideVisible:!!destination()};
  }
  let last=null,lastMap=-1,introTime=0;
  function finish(){
    api.introProgress=1;api.ready=true;room.roof.visible=true;$('#skip').hidden=true;$('main').hidden=false;follow();
  }
  const positions=new T.CatmullRomCurve3([new V(-12,28,12),new V(-6,23,15),new V(1.5,15,13.4),new V(1.2,7,12.6),new V(0,3.5,13.03),new V(0,2.43,13.63)]);
  const aim=new T.CatmullRomCurve3([new V(0,0,0),new V(0,.7,0),new V(0,.8,1),new V(0,1,2),new V(0,1,4),new V(0,.82,4.65)]);
  function flyIn(f){
    const u=f*f*(3-2*f);
    positions.getPoint(u,camera.position);const look=aim.getPoint(u);
    if(camera.aspect<.8){camera.position.y+=14*(1-u);look.x-=.66*u;camera.position.x+=.47*u}
    camera.lookAt(look);room.roof.visible=camera.position.y<3.85;
  }
  function frame(now){
    const t=now/1000,dt=last===null?0:clamp((now-last)/1000,0,.1);last=now;
    if(!api.ready){
      introTime+=Math.min(dt,1/30);
      api.introProgress=Math.min(1,introTime/4.2);
      if(api.introProgress>=1||ui.skipped())finish();
      else flyIn(api.introProgress);
    }
    employees.forEach((e,i)=>{
      const g=e.group;
      g.scale.y=1+.006*Math.sin(t*1.63+i*2);g.rotation.z=.005*Math.sin(t*1.4+i);
      const yaw=ui.speaker()===e.id?Math.atan2(p.x-e.x,p.z-e.z):e.yaw;
      if(Math.abs(Math.sin((yaw-g.rotation.y)*.5))>.015&&t-shadowTime>.1){renderer.shadowMap.needsUpdate=true;shadowTime=t}
      g.rotation.y=turn(g.rotation.y,yaw,dt);
    });
    room.holo.rotation.y=t*.37;room.holo.position.y=1.95+Math.sin(t*1.5)*.074;
    if(api.ready){
      walk(dt,t);
      const near=nearest();
      follow(dt,near);labels(near);guide(p,destination(),t);
      if(t-lastMap>.08){map(p,angle);lastMap=t}
    }
    renderer.render(scene,camera);requestAnimationFrame(frame);
  }
  flyIn(0);
  renderer.shadowMap.needsUpdate=true;
  renderer.compile(scene,camera);
  renderer.render(scene,camera);
  $('#loading').hidden=true;$('#skip').hidden=false;
  requestAnimationFrame(frame);
  return {state,setView,teleportNear,approach,update,finish};
}
