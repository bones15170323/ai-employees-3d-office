import * as T from 'three';
import {paint,basic} from './textures.js';
const clamp=T.MathUtils.clamp;
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function move(p,dx,dz,boxes,people){
  p.x+=dx;p.z+=dz;
  function separate(x,z,r){
    const l=Math.hypot(p.x-x,p.z-z);
    if(l<r&&l>0){p.x+=(p.x-x)*(r/l-1);p.z+=(p.z-z)*(r/l-1)}
  }
  for(let i=0;i<3;i++){
    p.x=clamp(p.x,-19.48,19.48);p.z=clamp(p.z,-13.44,13.44);
    for(const b of boxes)separate(clamp(p.x,b.x1,b.x2),clamp(p.z,b.z1,b.z2),.36);
    for(const e of people)separate(e.x,e.z,.76);
  }
}

// Flood the walkable grid backwards from the report. Reuse the field as the player walks.
const W=101,H=71,step=.4;
const cell=p=>Math.round((p.x+20)/step)+W*Math.round((p.z+14)/step);
const point=i=>({x:i%W*step-20,z:Math.floor(i/W)*step-14});
function routeTo(end,boxes,people){
  const open=p=>!boxes.some(b=>p.x>b.x1-.37&&p.x<b.x2+.37&&p.z>b.z1-.37&&p.z<b.z2+.37)
    && !people.some(e=>e!==end && distance(e,p)<.77);
  const start=cell(end),next=new Int32Array(W*H).fill(-1),queue=[start];
  next[start]=start;
  for(let i=0;i<queue.length;i++){
    for(const d of [-1,1,W,-W]){
      const k=queue[i]+d;
      if(k<W||k>=W*(H-1)||k%W===0||k%W===W-1||next[k]!==-1||!open(point(k)))continue;
      next[k]=queue[i];queue.push(k);
    }
  }
  function clear(a,b){
    const n=distance(a,b)/.16;
    for(let i=1;i<n;i++)if(!open({x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n}))return false;
    return true;
  }
  return from=>{
    let k=cell(from);
    if(next[k]<0)k=queue.reduce((best,i)=>distance(point(i),from)<distance(point(best),from)?i:best,start);
    const path=[];
    while(k!==start){path.push(point(k));k=next[k]}
    path.push(end);
    const out=[from];
    for(let i=0;i<path.length;){
      let j=path.length-1;
      while(j>i&&!clear(out.at(-1),path[j]))j--;
      out.push(path[j]);i=j+1;
    }
    return out;
  };
}
export function makeGuide(scene,boxes,people){
  const map=paint(256,128,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);
    for(const [p,v] of [[0,'#684aff00'],[.4,'#5732ffdd'],[.5,'#baedff'],[.6,'#5732ffdd'],[1,'#684aff00']])g.addColorStop(p,v);
    c.fillStyle=g;c.fillRect(0,0,w,h);c.strokeStyle='white';c.lineWidth=10;
    c.beginPath();c.moveTo(90,29);c.lineTo(130,64);c.lineTo(90,99);c.stroke();
  });
  map.wrapS=T.RepeatWrapping;
  const mat=basic(map,1,true);mat.side=T.DoubleSide;
  const mesh=new T.Mesh(new T.BufferGeometry(),mat);
  mesh.renderOrder=4;scene.add(mesh);mesh.visible=false;
  let target,path,last;
  return (p,end,time)=>{
    mesh.visible=!!end;map.offset.x=-time*1.34;
    if(!end){target=null;return}
    if(end!==target){target=end;path=routeTo(end,boxes,people);last=null}
    if(last&&distance(last,p)<.09)return;
    last={x:p.x,z:p.z};
    const points=path(p),verts=[],uv=[];
    let len=0;
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],d=distance(a,b);
      if(!d)continue;
      const dx=(a.z-b.z)/d*.31,dz=(b.x-a.x)/d*.31;
      for(const [q,s] of [[a,1],[a,-1],[b,1],[b,1],[a,-1],[b,-1]]){
        verts.push(q.x+dx*s,.037,q.z+dz*s);uv.push(len+(q===a?0:d),(s+1)*.5);
      }
      len+=d;
    }
    mesh.geometry.dispose();mesh.geometry=new T.BufferGeometry();
    mesh.geometry.setAttribute('position',new T.Float32BufferAttribute(verts,3));
    mesh.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  };
}
export function miniMap(canvas,boxes,people){
  const c=canvas.getContext('2d');
  function circle(x,y,r,fill,stroke='white'){
    c.beginPath();c.arc(x,y,r,0,7);c.fillStyle=fill;c.fill();c.strokeStyle=stroke;c.lineWidth=3;c.stroke();
  }
  return (p,angle)=>{
    c.clearRect(0,0,360,360);c.save();c.translate(180,180);
    c.fillStyle='#54647c';c.textAlign='center';c.font='bold 23px Arial';c.fillText('N',0,-140);
    c.scale(7.1,7.1);c.fillStyle='#f5f6ff';c.fillRect(-20,-14,40,28);
    c.strokeStyle='#a8b4c6';c.lineWidth=.43;c.strokeRect(-20,-14,40,28);
    c.fillStyle='#ced6e3';
    for(const b of boxes)c.fillRect(b.x1,b.z1,b.x2-b.x1,b.z2-b.z1);
    c.restore();c.save();c.translate(180,180);
    for(const e of people)circle(e.x*7.1,e.z*7.1,e.hasMarker?13:9,e.hasMarker?'#ff8221':e.status==='作業中'?'#579bff':'#22b08c');
    c.translate(p.x*7.1,p.z*7.1);c.rotate(angle);
    c.beginPath();c.moveTo(0,0);c.arc(0,0,66,-2.13,-1.01);c.fillStyle='#7461ff32';c.fill();
    c.beginPath();c.moveTo(0,-23);c.lineTo(17,17);c.lineTo(0,10);c.lineTo(-17,17);c.closePath();
    c.lineJoin='round';c.strokeStyle='#fff';c.lineWidth=6;c.stroke();c.fillStyle='#5e47f9';c.fill();c.restore();
  };
}
