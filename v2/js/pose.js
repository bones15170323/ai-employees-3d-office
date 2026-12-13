import {MathUtils,Float32BufferAttribute} from 'three';

// All weights use metres above the calibrated ground plane. Only the in-memory
// geometry changes. The vertex positions at the crown and sole stay untouched.
export function preparePose(mesh,info,walking){
  const geometry=mesh.geometry,{position,normal}=geometry.attributes;
  const [ox,oy]=info.offset,s=info.scale;
  const smooth=MathUtils.smoothstep;
  const relax=Math.max(0,info.sizeAfter[0]-.76)*.87;
  if(!walking&&!relax)return;
  const shapes=walking?Array.from({length:3},()=>new Float32Array(position.count*3)):null;
  for(let i=0;i<position.count;i++){
    const x=position.getX(i)*s+ox,y=position.getY(i)*s+oy,r=Math.abs(x),side=Math.sign(x);
    const arm=smooth(r,.197,.335)*(1-smooth(y,1.19,1.42));
    if(walking){
      // Relative morphs for opposing arm and leg swings, plus one lift per foot.
      const leg=(1-smooth(y,.49,.88))*(1-smooth(r,.19,.24))*smooth(r,0,.052);
      shapes[0][3*i+2]=side*(leg*(.88-y)*.36-arm*(1.28-y)*.29)/s;
      shapes[side<0?1:2][3*i+1]=leg*.091*(1-smooth(y,.1,.68))/s;
    }else if(arm>0){
      const a=-side*relax*arm,c=Math.cos(a),sn=Math.sin(a);
      const u=x-side*.195,v=y-1.265;
      position.setX(i,(u*c-v*sn+side*.195-ox)/s);
      position.setY(i,(u*sn+v*c+1.265-oy)/s);
      const nx=normal.getX(i),ny=normal.getY(i);
      normal.setX(i,nx*c-ny*sn);normal.setY(i,nx*sn+ny*c);
    }
  }
  if(shapes){
    geometry.morphTargetsRelative=true;
    geometry.morphAttributes.position=shapes.map(data=>new Float32BufferAttribute(data,3));
    mesh.updateMorphTargets();
  }
  geometry.computeBoundingBox();geometry.computeBoundingSphere();
  return mesh.morphTargetInfluences;
}
