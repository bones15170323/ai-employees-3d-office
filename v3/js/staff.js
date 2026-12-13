import * as T from 'three'


const point=new T.Vector3()


// Probe the deformed mesh, since the exported Sit translation varies by rig.
function fit(root,mixer,sit,chair){
  let skin
  root.traverse(o=>{if(o.isSkinnedMesh)skin=o})
  const soles=[]
  function vertex(i){
    return skin.getVertexPosition(i,point).applyMatrix4(skin.matrixWorld)
  }
  root.updateMatrixWorld(true)
  const count=skin.geometry.attributes.position.count
  for(let i=0;i<count;i++)if(vertex(i).y<.045)soles.push(i)
  sit.play()
  mixer.update(0)
  root.updateMatrixWorld(true)
  const hip=root.getObjectByName('hips').getWorldPosition(new T.Vector3())
  let contact=Infinity,foot=Infinity
  for(let i=0;i<count;i++){
    const {y,z}=vertex(i)
    if(y>hip.y-.17&&Math.abs(z-hip.z)<.055)contact=Math.min(contact,y)
    foot=Math.min(foot,y)
  }
  // Align the resting hands with the desk before freezing the pose.
  for(const side of ['L','R']){
    const arm=root.getObjectByName('forearm'+side)
    const hand=root.getObjectByName('hand'+side).getWorldPosition(new T.Vector3())
    if(hand.z-hip.z<.1){
      pitch(root.getObjectByName('upper_arm'+side),-.63)
      pitch(arm,-.92)
    }else pitch(arm,T.MathUtils.clamp((hand.y-foot-.82)/.24,-.16,.32))
  }
  function pitch(arm,angle){
    const track=sit.getClip().tracks.find(t=>t.name===arm.name+'.quaternion')
    const axis=new T.Vector3(1,0,0).applyQuaternion(arm.parent.getWorldQuaternion(new T.Quaternion()).invert())
    const rotation=new T.Quaternion().setFromAxisAngle(axis,angle)
    for(let i=0;i<track.values.length;i+=4){
      new T.Quaternion().fromArray(track.values,i).premultiply(rotation).toArray(track.values,i)
    }
  }
  sit.stop()
  const {obj,x,z,angle}=chair
  const dir=Math.cos(angle)
  const ray=new T.Raycaster(new T.Vector3(x,1,z+dir*.055),new T.Vector3(0,-1,0))
  obj.updateMatrixWorld(true)
  const cushion=ray.intersectObject(obj)[0].point.y
  // Adjust the chair height to the seated leg length.
  obj.scale.y*=(contact-foot)/cushion
  obj.position.y*=(contact-foot)/cushion
  obj.updateMatrixWorld(true)
  const seat=ray.intersectObject(obj)[0].point.y
  return {lift:seat-contact,offset:dir*(.055-hip.z),soles,vertex}
}

export function staff(roots,employees,chairs,shadow){
  const all=roots.map((root,i)=>{
    const mixer=new T.AnimationMixer(root),chair=chairs[i]
    const stand=Number(i===1),clip=stand?'Idle':'Sit'
    const action=name=>mixer.clipAction(root.animations.find(c=>c.name===name))
    const fitData=fit(root,mixer,action('Sit'),chair)
    // Bake one posture. No playback of typing or locomotion tracks.
    action(clip).play()
    mixer.update(0)
    root.rotation.y=chair.angle
    if(stand)root.position.set(-5.6,0,-1.48)
    else root.position.set(chair.x,fitData.lift,chair.z+fitData.offset)
    root.updateMatrixWorld(true)
    const feetY=Math.min(...fitData.soles.map(k=>fitData.vertex(k).y))
    if(stand)root.position.y-=feetY
    shadow('person',root.position.x,root.position.z)
    const joints=['spine','chest','neck','head'].map(name=>{
      const bone=root.getObjectByName(name)
      // Express the character's up and right axes in the joint's parent frame.
      const q=bone.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(root.quaternion)
      return {bone,base:bone.quaternion.clone(),up:new T.Vector3(0,1,0).applyQuaternion(q),
        right:new T.Vector3(1,0,0).applyQuaternion(q)}
    })
    return {root,employee:employees[i],clip,stand,feetY:stand?0:feetY,joints,yaw:0,gaze:0,nod:2,time:i*1.73,period:3.7+i*.15}
  })
  const find=id=>all.find(p=>[p.employee.id,p.employee.id.slice(0,2),'E'+p.employee.id.slice(0,2),p.employee.id.slice(3)].includes(id))
  const rotation=new T.Quaternion()
  function update(dt,camera,focus){
    for(const p of all){
      const d=camera.position.clone().sub(p.root.position).applyQuaternion(p.root.quaternion.clone().invert())
      const yaw=focus===p&&d.z>0?T.MathUtils.clamp(Math.atan2(d.x,d.z),-.4,.4):0
      p.yaw=T.MathUtils.damp(p.yaw,yaw,3,dt)
      p.gaze=T.MathUtils.damp(p.gaze,focus===p&&!p.stand&&d.z>0?-.085:0,3,dt)
      p.time+=dt
      p.nod+=dt
      const breath=.006*Math.sin(p.time*2*Math.PI/p.period)
      const nod=p.nod<1.25?.075*Math.sin(Math.PI*p.nod/1.25)**2:0
      p.joints.forEach(({bone,base,up,right},i)=>{
        bone.quaternion.copy(base)
          .premultiply(rotation.setFromAxisAngle(right,i<2?breath*.5:(nod+p.gaze)*.5))
          .premultiply(rotation.setFromAxisAngle(up,p.yaw*[0,.18,.45,.37][i]))
      })
    }
  }
  function debug(){
    return all.map(({employee,root,clip,stand,feetY})=>({
      id:employee.id,clip,...root.position,rotY:root.rotation.y,seated:stand===0,feetY
    }))
  }
  return {all,find,debug,update,talk(id){const p=find(id);if(p&&p.nod>=1.25)p.nod=0}}
}
