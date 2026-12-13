import * as T from 'three'
import {paint, wood, carpet, sky, random} from './textures.js'

const material=(color,map=null)=>new T.MeshStandardMaterial({color,map,roughness:.72})
const basic=(color,map=null)=>new T.MeshBasicMaterial({color,map,toneMapped:false})
const cube=new T.BoxGeometry()
export function build(scene,place){
  const black=material(0x18191c),oak=material(0xd0b59c,wood(false)),wall=material(0x362318)
  const strip=basic(0xf8eddf),glass=new T.MeshStandardMaterial({color:0x9accdc,roughness:.12,metalness:.45,envMapIntensity:1.5,transparent:true,opacity:.18,depthWrite:false})
  function box(x,y,z,w,h,d,m,geometry=cube){
    const obj=new T.Mesh(geometry,m)
    obj.position.set(x,y,z);obj.scale.set(w,h,d)
    scene.add(obj)
    return obj
  }
  const floor=wood(true)
  floor.repeat.set(8,8);floor.rotation=Math.PI/4
  box(0,-.05,0,20,.1,20,Object.assign(material(0xc5b5ad,floor),{roughness:.38,metalness:.13})).receiveShadow=true
  // Keep all floor finishes at the same physical height.
  function covering(x,z,w,d,mat,geometry){
    Object.assign(mat,{polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
    const surface=box(x,0,z,w,d,1,mat,geometry)
    surface.rotation.x=-Math.PI/2
    surface.receiveShadow=true
  }
  const textile=carpet()
  textile.repeat.set(4,3)
  covering(4.5,0,8,6.5,material(0xc2c5cd,textile),new T.PlaneGeometry())
  const view=basic(0xffffff,sky())
  view.side=T.BackSide
  box(0,2,0,1,1,1,view,new T.CylinderGeometry(32,32,40,96,1,true))
  const walnut=material(0x9c7764,wood(false))
  const H=4.3
  const architectureStart=scene.children.length
  box(0,H+.05,0,20,.1,20,material(0x282829))
  for(let x=-9.9;x<10;x+=.16){
    if(Math.abs(x)>1.15)box(x,H-.09,0,.084,.18,20,walnut)
  }
  const glow=new T.MeshBasicMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    map:paint(128,4,c=>{
      const g=c.createLinearGradient(0,0,128,0)
      for(const [u,a] of [[0,0],[.34,.09],[.5,.45],[.66,.09],[1,0]])g.addColorStop(u,'rgba(255,170,92,'+a+')')
      c.fillStyle=g;c.fillRect(0,0,128,4)
    })
  })
  const cylinder=new T.CylinderGeometry(.5,.5,1,28)
  for(const x of [-8,-5,-1.2,1.2,5,8]){
    box(x,H-.195,0,.047,.015,19.9,strip)
    box(x,H-.21,0,.86,20,1,glow,new T.PlaneGeometry()).rotation.x=Math.PI/2
    for(let z=-8;z<=8;z+=3){
      box(x+.38,4.08,z,.19,.12,.19,black,cylinder)
      box(x+.38,4.01,z,.145,.02,.145,strip,cylinder)
    }
  }
  function frame(x,z,width,count,side=false,partition=false){
    const h=partition?3.35:H
    const bar=(u,y,w,b,d,m)=>side?box(x,y,z+u,d,b,w,m):box(x+u,y,z,w,b,d,m)
    for(let i=0;i<=count;i++)bar(width*(i/count-.5),h/2,.055,h,.09,black)
    for(const y of [.055,h-.055,h-.64])bar(0,y,width,.08,.09,black)
    if(partition){
      bar(0,h/2,width,h,.012,glass)
      bar(width/2-width/count+.12,1.05,.028,.56,.15,black)
      bar(0,h+.01,width,.025,.12,strip)
    }
  }
  for(const s of [-10,10]){
    frame(0,s,20,14);frame(s,0,20,14,true)
  }
  for(const x of [-5.6,5.6]){
    frame(x,-4.25,7.6,6,false,true)
    const side=Math.sign(x)
    frame(side*9.4,-7.1,5.7,5,true,true)
    // A clear doorway onto the central aisle.
    frame(side*1.8,-8.65,2.6,2,true,true)
    frame(side*1.8,-4.85,1.2,1,true,true)
    box(side*1.8,3.12,-6.4,.09,.46,1.9,glass)
    box(x,3.44,-7.1,7.69,.18,5.8,black)
    box(x,3.34,-7.1,7.4,.03,5.46,oak)
    box(x,3.31,-7,4,.035,.11,strip)
  }
  // Reception wall with a backlit wordmark and fluted counter.
  box(-5,2.1,-2.4,5.6,4.2,.25,wall)
  for(let i=0;i<70;i++)box(-7.76+i*.08,2.1,-2.24,.052,4.2,.09,walnut)
  const sign=paint(1024,210,c=>{
    c.fillStyle='#ffeed5';c.font='500 110px sans-serif';c.textAlign='center';c.fillText('A I   O F F I C E',512,143)
  })
  const logo=basic(0xffffff,sign);logo.transparent=true
  box(-5,2.46,-2.14,3.2,.66,1,logo,new T.PlaneGeometry())
  box(-5,.5,-.6,3.5,.9,.75,oak)
  box(-5,.99,-.6,3.64,.09,.86,material(0xd7c6b3))
  box(-5,.085,-.6,3.52,.045,.76,strip)
  for(let i=0;i<48;i++)box(-6.72+i*.073,.52,-.22,.042,.83,.038,oak)
  for(let i=0;i<3;i++){
    const x=-6+i
    box(x,3.77,-.56,.014,1.04,.014,black,cylinder)
    box(x,3.16,-.56,.24,.24,.24,strip,new T.SphereGeometry(.5,24,16))
  }
  for(const part of scene.children.slice(architectureStart)){
    if(part.geometry.type!=='PlaneGeometry')part.userData.architecture=true
  }
  for(const [key,x,z,a=0] of [
    ['F1',-4.25,1.7],['F1',-6.07,3.45,1.57],['F2',-4.25,3.45],
    ['B',-6.3,1.6],['A',-5.7,1.05],['C',-2.7,1.42],['A',-2.88,-1],
    ['B',-7.4,-.7],['C',-1.3,-4.9],['A',1.2,-5.2],['B',8.6,-5.3],
    ['C',8.9,3],['A',8.7,2],['C',8.85,-2],['B',1.06,-2.48],['A',1.75,-2.65],
    ['A',-8.5,-8.8],['B',-2.65,-8.9],['C',2.7,-9],['A',-6,5.25],['B',4.35,5.25],['A',3.67,5.55],['C',5.06,5.3],['A',-4.95,5.93],['C',-5.68,5.65]
  ])place(key,x,z,a|| (key.startsWith('F')?0:random()*5))
  const weave=carpet()
  weave.repeat.set(2,2)
  covering(-4.44,3.3,3.95,3.95,material(0xdad1c7,weave),new T.CircleGeometry(.5,80))
  box(-4.42,.319,3.38,.33,.033,.26,material(0x292322))
  box(-4.42,.353,3.38,.28,.035,.23,material(0xc3b19a)).rotation.y=.18
  const display=basic(0xffffff,paint(512,288,c=>{
    c.fillStyle='#1c2933';c.fillRect(0,0,512,288)
    for(let i=0;i<15;i++){
      c.fillStyle=i%3?'#a9c2cb':'#b58559'
      c.fillRect(22,i*16+20,35+random()*145,5)
      c.fillRect(242+i*16,230,10,-random()*185)
    }
  }))
  box(-5.05,1.16,-.59,.4,.24,.03,display.clone()).userData.reception=true
  const keycaps=basic(0xffffff,paint(512,176,c=>{
    c.fillStyle='#15161a'
    c.fillRect(0,0,512,176)
    for(let row=0;row<5;row++)for(let col=0;col<15;col++){
      if(!row&&col>3&&col<10)continue
      const x=9+33*col,y=8+32*row
      c.fillStyle='#393b40'
      c.fillRect(x,y,!row&&col===3?226:28,27)
      c.fillStyle='#a9aab0'
      c.fillRect(x+5,y+5,6,3)
    }
  }))
  function workstation(x,z,s,employee){
    const top=place('E',x,z,0)
    place('D',x,z+s*.75,s>0?Math.PI:0,employee)
    const first=scene.children.length
    box(x,.845,z-.13*s,.06,.23,.06,black)
    box(x,1.1,z-.13*s,.64,.38,.04,black)
    box(x,1.1,z-.105*s,.61,.35,.012,display.clone()).userData.station=employee
    if(employee===0)for(const part of scene.children.slice(first)){
      part.userData.ceoScreen=true
      part.material=part.material.clone()
    }
    const depth=z+.235*s
    box(x,top+.007,depth,.395,.014,.136,black)
    const keys=box(x,top+.0145,depth,.392,.133,1,keycaps,new T.PlaneGeometry())
    keys.rotation.x=-Math.PI/2
    if(s<0)keys.rotateZ(Math.PI)
  }
  // Back and front seats in each column, starting nearest the desk camera.
  const seats=[2,3,4,5,6,7,1,8]
  for(const x of [2.6,4.08,6.46,7.94])for(const s of [-1,1])workstation(x,.43*s,s,seats.shift())
  workstation(5.8,-7.1,-1,0)
  box(-5.8,.72,-7.25,3.6,.09,1.32,oak).castShadow=true
  for(const s of [-1,1]){
    box(-5.8+s*1.26,.34,-7.25,.18,.68,1,black)
    for(let i=-1;i<=1;i++)place('D',-5.8+i,-7.25+s*1.02,s>0?Math.PI:0)
  }
  // Lit oak shelving and a suspended conference light.
  const books=[0x392f2b,0xbaa184,0x6d4941,0x344145,0xe1d7bf].map(c=>material(c))
  for(const x of [6.6,-7.3]){
    box(x,1.65,-9.81,3.44,3.3,.11,wall)
    for(let k=0;k<4;k++)box(x-1.68+1.12*k,1.65,-9.61,.06,3.3,.43,walnut)
    for(let j=0;j<=5;j++){
      const y=.2+j*.6
      box(x,y,-9.61,3.4,.055,.45,oak)
      if(!j)continue
      box(x,y-.03,-9.47,3.33,.018,.022,strip)
      box(x,y-.185,-9.368,.38,3.36,1,glow,new T.PlaneGeometry()).rotation.z=Math.PI/2
      for(let k=-1;k<2;k++){
        const amount=3+Math.floor(random()*7)
        for(let i=0;i<amount;i++){
          const height=.24+random()*.19
          box(x+k*1.12-.43+i*.084,y-.57+height/2,-9.58,.079,height,.24,books[Math.floor(random()*5)])
        }
      }
    }
  }
  for(const x of [-7,-4.6])box(x,2.74,-7.25,.012,1.17,.012,black)
  box(-5.8,2.18,-7.25,3.13,.09,.12,black)
  box(-5.8,2.13,-7.25,3.08,.02,.09,strip)
}
