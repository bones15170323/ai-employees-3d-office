// Cluster vertices on repeated high-density props in memory. UVs and
// normals stay on their original side of each seam.
export function simplifyProp(geometry,divisions){
  const pos=geometry.attributes.position
  if(!geometry.index||pos.count<4000)return
  geometry.computeBoundingBox()
  const {min,max}=geometry.boundingBox
  const cell=Math.max(max.x-min.x,max.y-min.y,max.z-min.z)/divisions
  const groups=new Map(),points=[]
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    const key=Math.round((x-min.x)/cell)*65536+Math.round((y-min.y)/cell)*256+Math.round((z-min.z)/cell)
    if(!groups.has(key))groups.set(key,{x:0,y:0,z:0,n:0})
    const p=groups.get(key)
    p.x+=x;p.y+=y;p.z+=z;p.n++
    points.push(p)
  }
  for(const p of groups.values()){
    for(const axis of ['x','y','z'])p[axis]/=p.n
    if(p.y-min.y<cell*.5)p.y=min.y
  }
  points.forEach(({x,y,z},i)=>pos.setXYZ(i,x,y,z))
  const indices=geometry.index.array,kept=[]
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2]
    if(points[a]!==points[b]&&points[a]!==points[c]&&points[b]!==points[c])kept.push(a,b,c)
  }
  geometry.setIndex(kept)
}
