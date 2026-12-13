import {simplifyProp} from './lod.js'
import {effects} from './effects.js'
import {planner} from './flight.js'
import {staff} from './staff.js'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {build} from './interior.js'
import {paint} from './textures.js'

const presets={
  overview:[-2.36,3.28,9.18,-.95,.65,-1,56],
  lounge:[-1.2,1.78,6.85,-4.3,1.26,1.1,61],
  desk:[.28,2.05,5.28,4.25,1,0,62],
  meeting:[-4.35,1.64,-5.05,-4.84,1.04,-7.6,75],
  ceo:[5.65,1.65,-5.05,5.1,1.03,-7,66]
}
const furniture=['A_monstera','B_umbellata','C_strelitzia','D_mesh_chair','E_oak_desk','F1_cognac_sofa','F2_coffee_table']
const sizes={A:1.3,B:1.8,C:1.6,D:1.1,E:1.4,F1:2.1,F2:1.1}

export async function start(employees,openChat){
  const canvas=document.querySelector('canvas')
  const renderer=new T.WebGLRenderer({canvas,antialias:false})
  // Avoid queuing intermediate frames on software renderers.
  const gl=renderer.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info')
  const software=debug&&/SwiftShader|llvmpipe/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL))
  renderer.outputColorSpace=T.SRGBColorSpace
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.08
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(60,1,.04,85)
  const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment()
  scene.environment=pmrem.fromScene(room,.04).texture
  scene.environmentIntensity=.46
  pmrem.dispose();room.dispose()
  scene.add(new T.HemisphereLight(0xfff7ec,0xffdbc0,.72))
  const sun=new T.DirectionalLight(0xffdbab,2.05)
  sun.position.set(14,9,-6)
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:.5,far:38})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(1024,1024)
  sun.shadow.normalBias=.017
  scene.add(sun)
  const rim=new T.DirectionalLight(0xcdeaff,.68)
  rim.position.set(-3,2,-6)
  scene.add(rim)
  for(const x of [-5,4]){
    const lamp=new T.PointLight(0xffb571,13,6)
    lamp.position.set(x,3.72,0)
    scene.add(lamp)
  }

  const draco=new DRACOLoader().setDecoderPath(new URL('../vendor/three/examples/jsm/libs/draco/gltf/',import.meta.url).href).setWorkerLimit(2)
  const loader=new GLTFLoader().setDRACOLoader(draco)
  const models=new Map()
  const files=[...employees.map((e,i)=>[i,e.id]),...furniture.map(f=>[f.split('_')[0],'furn_'+f])]
  await Promise.all(files.map(async ([key,file])=>{
    if(typeof key==='number'){
      const {scene:model,animations}=await loader.loadAsync(new URL('../models/employees_rigged/'+file+'_rigged.glb',import.meta.url).href)
      model.scale.setScalar(1.73)
      model.animations=animations
      model.traverse(m=>{if(m.isSkinnedMesh){m.frustumCulled=false;m.receiveShadow=true}})
      models.set(key,model)
      return
    }
    const directory=software||['D','E'].includes(key)?'lod':'furniture'
    const {scene:model}=await loader.loadAsync(new URL('../models/'+directory+'/'+file+'_web.glb',import.meta.url).href)
    if(software)model.traverse(m=>{
      if(m.isMesh)simplifyProp(m.geometry,key==='D'?38:48)
    })
    const bounds=new T.Box3().setFromObject(model,true)
    const dim=bounds.getSize(new T.Vector3())
    model.scale.setScalar((sizes[key]??1.73)/(['E','F1','F2'].includes(key)?dim.x:dim.y))
    model.position.y=-bounds.min.y*model.scale.y
    model.traverse(m=>{
      if(!m.isMesh)return
      m.castShadow=m.receiveShadow=true
      if(key==='D')m.material.color.set(0x77736e)
      if(key==='E')m.material.color.set(0xd5b292)
    })
    models.set(key,model)
  }))
  draco.dispose()

  // Use the same faces for the directory and the space.
  const studio=new T.Scene(),portrait=new T.OrthographicCamera(-.235,.235,.235,-.235,.01,4)
  studio.background=new T.Color(0xc7baaa)
  studio.environment=scene.environment
  studio.add(new T.HemisphereLight(0xffffff,0xffe8dd,1.3))
  const keyLight=new T.DirectionalLight(0xfff4ee,1.5)
  keyLight.position.set(2,3,4);studio.add(keyLight)
  portrait.position.set(0,1.515,2)
  renderer.setSize(108,108,false)
  employees.forEach((e,i)=>{
    const model=models.get(i)
    studio.add(model)
    renderer.render(studio,portrait)
    document.getElementById(e.id).src=canvas.toDataURL()
    studio.remove(model)
  })

  const ao=new T.MeshBasicMaterial({map:paint(128,128,c=>{
    const gradient=c.createRadialGradient(64,64,0,64,64,64)
    gradient.addColorStop(0,'#140900ba');gradient.addColorStop(1,'#14090000')
    c.fillStyle=gradient;c.fillRect(0,0,128,128)
  }),transparent:true,depthWrite:false})
  const plane=new T.PlaneGeometry()
  const chairs=[]
  function shadow(id,x,z){
    const shade=new T.Mesh(plane,ao)
    shade.rotation.x=-Math.PI/2;shade.position.set(x,.005,z)
    shade.scale.set(...({E:[2,1.4],F1:[3,1.5],F2:[1.8,1.8],D:[1.2,1.2]}[id]||[1,.8]),1)
    scene.add(shade)
    return shade
  }
  build(scene,(id,x,z,angle,index)=>{
    const obj=models.get(id).clone()
    obj.position.setX(x).setZ(z)
    obj.rotation.y=angle
    scene.add(obj)
    if(Math.abs(new T.Box3().setFromObject(obj,true).min.y)>1e-5)throw Error('接地エラー '+id)
    const shade=shadow(id,x,z)
    if(id==='E')return new T.Box3().setFromObject(obj,true).max.y
    if(index!==undefined)chairs[index]={obj,shade,x,z,angle}
  })
  const people=employees.map((e,i)=>{
    const root=models.get(i)
    root.userData.employee=e.id
    scene.add(root)
    return root
  })
  const team=staff(people,employees,chairs,shadow)
  for(const person of people)person.traverse(m=>{
    if(!m.isSkinnedMesh)return
    m.computeBoundingSphere()
    m.boundingSphere.radius+=.18
    m.frustumCulled=true
  })
  const obstacles=scene.children.filter(o=>!people.includes(o))
  const sight=new T.Raycaster()
  let focus,angle,anchor,transition
  let name='overview',current
  function portraitView(p){
    const {root,stand}=p
    const hip=root.getObjectByName('hips').getWorldPosition(new T.Vector3())
    const aim=hip.clone()

    const yaw=root.rotation.y
    const seated=stand===0
    aim.y=seated?1.12:1.27
    const distance=seated?1.13:2.1
    function position([turn,height]){
      const a=yaw+turn
      return aim.clone().add(new T.Vector3(Math.sin(a)*distance,height-aim.y,Math.cos(a)*distance))
    }
    // Keep the portrait angle stable during breathing and nods.
    if(!anchor||anchor.pos.distanceTo(root.position)>.5||Math.abs(anchor.yaw-yaw)>.6||anchor.seated!==seated){
      anchor={pos:root.position.clone(),yaw,seated}
      scene.updateMatrixWorld(true)
      const probes=['head','chest','hips'].map(name=>root.getObjectByName(name).getWorldPosition(new T.Vector3()))
      if(seated)for(const side of ['L','R'])probes.push(root.getObjectByName('hand'+side).getWorldPosition(new T.Vector3()))
      let best=Infinity
      const turns=p===team.all[0]?[.48]:seated?[.62,-.62,.78,-.78,0]:[.15,-.15,.5,-.5,.78,-.78]
      search: for(const turn of turns)
        for(const height of seated?[1.39,1.29]:[1.55,1.59]){
          const candidate=[turn,height],eye=position(candidate)
          // Avoid looking through a conversation partner at close range.
          let score=people.some(other=>other!==root&&
            Math.hypot(other.position.x-eye.x,other.position.z-eye.z)<.65)?200:0
          for(const [i,point] of probes.entries()){
            const delta=point.clone().sub(eye)
            sight.far=delta.length()-.025
            sight.set(eye,delta.normalize())
            if(sight.intersectObjects(obstacles).length)score+=[100,50,3,8,8][i]
          }
          if(score<best){best=score;angle=candidate}
          if(!best)break search
        }
    }
    const eye=position(angle)
    const rect=s=>document.querySelector(s).getBoundingClientRect()
    const panel=rect('#chat'),mobile=matchMedia('(max-width: 760px)').matches
    const left=mobile?0:rect('#roster').right
    const right=mobile||!panel.width?innerWidth:panel.left
    const top=Math.max(rect('header').bottom,mobile?rect('#roster').bottom:0)
    const bottom=mobile&&panel.height?panel.top:rect('nav').top
    const pixels=Math.max(100,Math.min(bottom-top,(right-left)*1.15))
    const fov=2*Math.atan((seated ? .79 : .72)*innerHeight/(pixels*eye.distanceTo(aim)))*180/Math.PI
    return [...eye.toArray(),...aim.toArray(),fov,(innerWidth-left-right)/2,(innerHeight-top-bottom)/2]
  }
  function target(){
    if(focus)return portraitView(focus)
    if(camera.aspect>=1)return presets[name]
    return ({
      overview:[-8.8,3.28,5.6,0,.35,1.3,52],
      lounge:[-4,1.95,7.85,-4,1.23,.7,74],
      desk:[2.8,2.1,6,3,1.1,0,76],
      meeting:[-2.65,1.7,-5.05,-4.22,1.1,-7.3,78],
      ceo:[4.8,1.7,-5.05,4.78,1.11,-7,76]
    })[name]
  }
  const screen=scene.children.filter(o=>o.userData.ceoScreen)
  function draw(values,moving=false){
    current=values
    const [x,y,z,u,v,w,fov]=values
    const fade=T.MathUtils.smoothstep(Math.hypot(x-5.8,z+6.97,y-1.1),1.23,1.85)
    for(const part of screen){
      part.visible=fade>0
      part.material.opacity=fade
      part.material.transparent=fade<1
    }
    camera.position.set(x,y,z);camera.lookAt(u,v,w)
    camera.fov=fov
    camera.setViewOffset(innerWidth,innerHeight,values[7]||0,values[8]||0,innerWidth,innerHeight)
    const ratio=software ? .62 : moving ? .62 : Math.min(1.5,devicePixelRatio)
    if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio)

  }
  function resize(){
    transition=null
    camera.aspect=innerWidth/innerHeight
    renderer.setSize(innerWidth,innerHeight,false)
    draw(target())
  }
  addEventListener('resize',resize)
  resize()
  const fx=effects(scene,team,camera)
  const plan=planner(scene,camera)
  function travel(){
    const destination=target()
    transition=plan(current,destination)
    if(transition)transition.destination=destination
    if(!transition)console.warn('No clear camera path',current,destination)
  }
  function playIntro(){
    focus=null
    name='overview'
    document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===name))
    draw([-7.65,1.45,6.8,-2,1.22,.3,61],true)
    transition=plan(current,target(),true)
  }
  function interrupt(){if(transition?.intro)transition=null}
  for(const event of ['pointerdown','wheel','click','pointermove'])addEventListener(event,interrupt,{passive:true,capture:true})
  if(new URLSearchParams(location.search).get('intro')!=='0')playIntro()
  renderer.render(scene,camera)
  // SwiftShader queues shader compilation and the first shadow pass.
  // Wait once while the loading overlay is still up, before timing the sweep.
  if(software)gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
  renderer.shadowMap.autoUpdate=false
  let last=performance.now()
  if(transition)transition.start=last
  function animate(now){
    now=Math.max(now,performance.now())
    if(transition){
      const t=T.MathUtils.clamp((now-transition.start)/transition.duration,0,1)
      draw(transition.sample(t),t<1)
      if(t===1)transition=null
    }
    team.update(Math.max(0,(now-last)/1000),camera,focus)
    camera.updateMatrixWorld()
    fx.update(now)
    last=now
    renderer.render(scene,camera)
    requestAnimationFrame(animate)
  }
  requestAnimationFrame(animate)
  function setCameraPreset(next){
    if(!Object.hasOwn(presets,next))return
    focus=null
    name=next
    document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===name))
    travel()
  }
  // Ignore hits behind opaque architecture and furniture.
  const blockers=obstacles.filter(o=>!o.isMesh||!o.material.transparent)
  const ray=new T.Raycaster()
  function pick(e){
    ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera)
    // A cached skinned bound can still describe a previous pose.
    const nearby=people.filter(person=>{
      const center=person.position.clone()
      center.y=.86
      return ray.ray.distanceToPoint(center)<1.35
    })
    for(const person of nearby)person.traverse(mesh=>{
      if(mesh.isSkinnedMesh)mesh.boundingSphere=null
    })
    const hit=ray.intersectObjects(nearby)[0]
    if(!hit||ray.intersectObjects(blockers)[0]?.distance<hit.distance)return
    let node=hit.object
    while(node&&!node.userData.employee)node=node.parent
    return node?.userData.employee
  }
  canvas.onclick=e=>{const id=pick(e);if(id)openChat(id)}
  canvas.onpointermove=e=>canvas.style.cursor=pick(e)?'pointer':'default'
  function focusEmployee(id){
    const person=team.find(id)
    if(!person)return
    if(person===focus&&(transition?.destination??current)[7]===target()[7])return
    anchor=null
    focus=person
    travel()
  }
  return {beginWork:fx.start,endWork:fx.finish,fxState:fx.state,playIntro,cameraState:()=>({moving:!!transition,intro:!!transition?.intro}),setCameraPreset,focusEmployee,restorePreset:()=>setCameraPreset(name),debug:team.debug,talk:team.talk}
}
