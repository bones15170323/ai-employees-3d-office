import * as T from 'three'
const V=T.Vector3
const vector=(a,i=0)=>new V().fromArray(a,i)
const mix=T.MathUtils.lerp

// Static architecture uses axis-aligned boxes. Expanded bounds also catch
// grazing near-plane hits and rays starting inside a thin glass pane.
export function planner(scene,camera){
  scene.updateMatrixWorld(true)
  const solids=scene.children.filter(o=>o.userData.architecture||
    (o.isMesh&&o.geometry.type==='BoxGeometry'&&o.position.y+o.scale.y/2>1.4))
  const bounds=solids.map(mesh=>{
    const box=new T.Box3().setFromObject(mesh).expandByScalar(camera.near+.6)
    return {mesh,box,margin:box.clone().expandByScalar(.055)}
  })
  const ray=new T.Raycaster(),hit=new V()
  function clear(a,b,planning=false){
    const length=a.distanceTo(b)
    ray.set(a,b.clone().sub(a).normalize())
    ray.far=length
    for(const obstacle of bounds){
      const {mesh}=obstacle
      const box=planning&&!obstacle.margin.containsPoint(a)&&!obstacle.margin.containsPoint(b)?obstacle.margin:obstacle.box
      if(box.containsPoint(a)||box.containsPoint(b))return false
      if(!ray.ray.intersectBox(box,hit)||hit.distanceTo(a)>length)continue
      // Exact mesh hit or a near miss inside the clearance envelope.
      if(ray.intersectObject(mesh,false).length)return false
      if(box.distanceToPoint(hit)<1e-6)return false
    }
    return true
  }
  function route(a,b,height){
    const points=[a,b,new V(0,height,-6.4),new V(0,height,-3),new V(0,height,.65),
      new V(-1,height,.95),new V(-4,height,.65),new V(4,height,2),new V(-1,height,4)]
    for(const s of [-1,1]){
      points.push(new V(s*3,height,-6.4),new V(s*1.8,height,-6.4),new V(s*.72,height,-6.4))
    }
    const costs=points.map(()=>Infinity),prev=[],seen=new Set()
    costs[0]=0
    while(true){
      let i=-1
      for(const j of points.keys())if(!seen.has(j)&&costs[j]<(costs[i]??Infinity))i=j
      if(i<0)return
      if(i===1)break
      seen.add(i)
      for(const [j,p] of points.entries()){
        const cost=costs[i]+points[i].distanceTo(p)
        if(!seen.has(j)&&cost<costs[j]&&clear(points[i],p,true)){
          costs[j]=cost;prev[j]=i
        }
      }
    }
    const path=[]
    for(let i=1;i!==undefined;i=prev[i])path.unshift(points[i])
    return path
  }
  // Each Bézier lies inside the convex hull of its controls. Subdivide
  // ambiguous spans so clearance also holds between rendered frames.
  function safe(a,b,c,d,depth=0){
    const hull=new T.Box3().setFromPoints([a,b,c,d])
    if(!bounds.some(({box})=>box.intersectsBox(hull)))return true
    if(depth===12)return false
    const mid=(x,y)=>x.clone().lerp(y,.5)
    const e=mid(a,b),f=mid(b,c),g=mid(c,d),h=mid(e,f),i=mid(f,g),j=mid(h,i)
    return safe(a,e,h,j,depth+1)&&safe(j,i,g,d,depth+1)
  }
  function curve(points,bend,intro){
    const path=new T.CurvePath()
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],d=a.distanceTo(b)
      const lift=Math.min(.85,d*.22,3.76-Math.max(a.y,b.y))*bend
      const c=a.clone().lerp(b,.33),e=a.clone().lerp(b,.67)
      if(i>1)c.copy(a).addScaledVector(b.clone().sub(points[i-2]).normalize(),d*.36*bend)
      else if(intro)c.y+=lift
      else c.lerp(a,.6).setY(mix(a.y,b.y,.78))
      if(i+1<points.length)e.copy(b).addScaledVector(a.clone().sub(points[i+1]).normalize(),d*.36*bend)
      else if(intro)e.y+=lift
      else e.lerp(b,.6).setY(mix(b.y,a.y,.78))
      if(intro){c.x+=2.4*bend;e.x+=1.6*bend}
      const segment=new T.CubicBezierCurve3(a,c,e,b)
      if(!safe(a,c,e,b))return
      path.add(segment)
    }
    return path
  }
  return function plan(from,to,intro=false){
    const a=vector(from),b=vector(to)
    if(a.distanceTo(b)<.001)return {intro,start:performance.now(),duration:450,
      sample(t){return Array.from({length:9},(_,i)=>mix(from[i]||0,to[i]||0,t*t*(3-2*t)))}}
    let path
    const room=p=>p.z<-4.25&&Math.abs(p.x)>1.8?Math.sign(p.x):0
    function approach(p){
      const side=room(p)
      if(side)return [new V(side*3.55,2.5,-6.4),new V(side*2.6,2.14,-6.4),
        new V(side*1,2.14,-6.4),new V(0,2.64,-5.25),new V(0,2.83,-1)]
      if(p.x<-3&&p.z<1)return [new V(-3.55,2.65,1.05)]
      return [new V(p.x*.75,2.72,p.z*.75)]
    }
    if(!intro&&(!room(a)||room(a)!==room(b))){
      const points=[a,...approach(a),...approach(b).reverse(),b]
      for(const bend of [.85,.48,.2]){
        path=curve(points,bend,false)
        if(path)break
      }
    }
    for(const height of [2.16,2.52,1.85]){
      if(path)break
      const points=route(a,b,height)
      if(!points)continue
      for(const bend of [1,.6,.25,.08,.015]){
        path=curve(points,bend,intro)
        if(path)break
      }
      if(path)break
    }
    if(!path)return null
    const angles=v=>new T.Spherical().setFromVector3(vector(v,3).sub(vector(v)))
    const start=angles(from),end=angles(to),delta=end.theta-start.theta
    const turn=Math.atan2(Math.sin(delta),Math.cos(delta))
    return {intro,start:performance.now(),duration:intro?3600:Math.min(2600,2000+path.getLength()*45),
      sample(t){
        if(t>=1)return to
        const k=t*t*t*(10+t*(-15+6*t)),arc=Math.sin(Math.PI*k)**2
        const eye=path.getPoint(k)
        const pitch=mix(start.phi,end.phi,k)+arc*(intro?.04:.32)
        const aim=new V().setFromSphericalCoords(1,pitch,start.theta+turn*k).add(eye)
        if(!intro){
          const central=new V(0,1.05,3).sub(eye).normalize()
          if(eye.z<-4&&Math.abs(eye.x)>0){
            const side=Math.sign(eye.x)
            central.lerp(new V(-side,-.18,0).normalize(),T.MathUtils.smoothstep(Math.abs(eye.x),.58,2.75)).normalize()
          }

          const reception=v=>v[3]<-5&&v[5]>-2&&v[5]<-1
          const progress=reception(to)?k:reception(from)?1-k:0
          const weight=T.MathUtils.smoothstep(Math.min(k,1-k),0,progress>.5?.09:.2)
          if(progress>.50){
            const subject=vector(reception(to)?to:from,3).sub(eye).normalize()
            central.lerp(subject,T.MathUtils.smoothstep(progress,.50,.82)).normalize()
          }
          const target=new T.Spherical().setFromVector3(central)
          const yaw=start.theta+turn*k,diff=target.theta-yaw
          aim.setFromSphericalCoords(1,mix(pitch,target.phi,weight),
            yaw+weight*Math.atan2(Math.sin(diff),Math.cos(diff))).add(eye)
        }
        return [...eye.toArray(),...aim.toArray(),mix(from[6],to[6],k)+arc*5,
          mix(from[7]||0,to[7]||0,k),mix(from[8]||0,to[8]||0,k)]
      }}
  }
}
