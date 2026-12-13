import * as T from 'three'
const services=['Gemini Notebook 検索中…','Googleカレンダー 照会中…','Gemini Notebook 検索中…',
  'Google 検索中…','Gmail 確認中…','Googleドライブ 検索中…','Googleスプレッドシート 集計中…',
  'Googleカレンダー 照会中…','Notebook MCP 確認中…']

export function effects(scene,team,camera){
  const jobs=new Map(),hub=new T.Vector3(0,1.48,.25)
  const monitors=team.all.map((_,i)=>scene.children.find(o=>i===1?o.userData.reception:o.userData.station===i))
  // Extrude perpendicular to the projected tangent in CSS pixels.
  // Scale clip offsets by w so approaching the lens never widens the line.
  const vertexShader=`
    attribute vec3 tangentPoint;
    uniform vec2 viewport;
    varying vec2 coords;
    void main(){
      coords=uv;
      vec4 p=modelViewMatrix*vec4(position,1.);
      vec4 q=modelViewMatrix*vec4(tangentPoint,1.);
      vec2 d=(q.xy*(-p.z)+p.xy*q.z);
      vec2 normal=vec2(-d.y,d.x)/max(length(d),.000001);
      gl_Position=projectionMatrix*p;
      gl_Position.xy+=normal*uv.y*14./viewport*max(0.,gl_Position.w);
    }`
  const fragmentShader=`
    varying vec2 coords;
    uniform float opacity,phase;
    void main(){
      float x=coords.x, y=coords.y;
      float edge=smoothstep(0.,.035,min(x,1.-x));
      float glow=exp(-4.*y*y)*.45+exp(-38.*y*y)*.85;
      float pulse=fract(x*10.-phase);
      float dotLight=exp(-pow(abs(pulse-.5)*18.,2.)-4.*y*y);
      gl_FragColor=vec4(vec3(.12,.78,1.)*glow+vec3(1.,.96,.8)*dotLight,edge*opacity);
    }`
  function start(id){
    jobs.get(id)?.dispose()
    const person=team.find(id),index=team.all.indexOf(person)
    const monitor=monitors[index]
    const label=document.createElement('div')
    label.className='activity working'
    label.textContent=services[index]
    document.body.append(label)
    const group=new T.Group()
    scene.add(group)
    const origin=monitor.position.clone()
    origin.y+=index===1?.12:.19
    if(index===1)origin.x-=.12
    const mid=origin.clone().lerp(hub,.5)
    mid.y=2.72
    const points=[origin,mid,hub]
    if(index===0)points.splice(0,1,new T.Vector3(5.56,.79,-7.31),
      new T.Vector3(5.38,1.31,-7.49),new T.Vector3(5.05,1.63,-7.18))
    if(index===1)points.splice(1,0,new T.Vector3(-5.28,1.59,-.85),
      new T.Vector3(-4.94,1.84,-.8))
    const path=new T.CatmullRomCurve3(points)
    const geometry=new T.BufferGeometry(),vertices=[],next=[],uv=[],indices=[]
    for(let i=0;i<=320;i++){
      const t=i/320,p=path.getPoint(t),q=path.getTangent(t).add(p)
      for(const side of [-1,1]){
        vertices.push(...p.toArray())
        next.push(...q.toArray())
        uv.push(t,side)
      }
      const k=i*2
      if(i)indices.push(k-2,k-1,k,k,k-1,k+1)
    }
    geometry.setIndex(indices)
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geometry.setAttribute('tangentPoint',new T.Float32BufferAttribute(next,3))
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    const uniforms={opacity:{value:1},phase:{value:0},viewport:{value:new T.Vector2()}}
    const line=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,
      transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending})
    group.add(new T.Mesh(geometry,line))
    const job={label,update(now){
      const age=job.end===undefined?0:now-job.end
      const badgeDuration=4500
      const opacity=Math.max(0,1-age/900)
      if(age>badgeDuration)return job.dispose()
      label.style.opacity=Math.min(1,(badgeDuration-age)/500)
      const p=person.joints[3].bone.getWorldPosition(new T.Vector3())
      p.y+=.32
      p.project(camera)
      label.hidden=Math.abs(p.z)>1||Math.abs(p.x)>1||p.y< -1
      label.style.left=(p.x+1)*innerWidth/2+'px'
      label.style.top=Math.max(86,(1-p.y)*innerHeight/2)+'px'
      group.visible=opacity>0
      label.style.setProperty('--spin',now/950+'turn')
      uniforms.opacity.value=opacity
      uniforms.phase.value=now/620
      uniforms.viewport.value.set(innerWidth,innerHeight)
      monitor.material.color.setRGB(1,1+opacity*1.5,1+opacity*2.1)
    },dispose(){
      label.remove();group.removeFromParent()
      geometry.dispose()
      line.dispose();monitor.material.color.set(0xffffff)
      jobs.delete(id)
    }}
    jobs.set(id,job)
    job.update(performance.now())
  }
  function finish(id,tools,mode,pending){
    const job=jobs.get(id)
    if(!job)return
    job.end=performance.now()
    const failed=!tools||tools.some(t=>!t.ok)
    job.label.className='activity '+(failed?'failed':'complete')
    const title=failed?'取得できませんでした':pending?'承認待ち':!tools.length?'回答完了':mode==='live'?'実データ取得完了':mode==='mock'?'モック応答完了':'回答完了'
    job.label.textContent=title+(failed?' ':' ✓ ')+(tools||[]).map(t=>t.name).join(' · ')
  }
  return {start,finish,update(now){jobs.forEach(j=>j.update(now))},
    state:()=>Array.from(jobs,([id,j])=>({id,badge:j.label.textContent,arcs:j.end&&performance.now()-j.end>900?0:1,pending:j.end===undefined}))}
}
