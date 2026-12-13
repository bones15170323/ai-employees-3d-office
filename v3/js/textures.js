import * as T from 'three'
let seed=773
export const random=()=> (seed=seed*16807%2147483647)/2147483647

export function paint(w,h,draw){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  draw(c.getContext('2d'),w,h)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=4
  return map
}

export function wood(floor){
  return paint(1024,1024,c=>{
    c.fillStyle='#4d3426';c.fillRect(0,0,1024,1024)
    function plank(x,y,vertical){
      c.save()
      c.translate(x*64,y*64)
      if(vertical)c.rotate(Math.PI/2)
      const l=floor?256:1024
      c.fillStyle='hsl('+(24+random()*5)+' 32% '+(floor?39+random()*12:38+random()*5)+'%)'
      c.fillRect(0,0,l-1,63)
      for(let i=0;i<370;i++){
        c.fillStyle=random()<.5?'#32160216':'#ffdbab18'
        const a=random()*l
        c.fillRect(a,random()*62,Math.min(l-a,random()*150),random()*1.5)
      }
      c.restore()
    }
    if(!floor)for(let i=0;i<16;i++)plank(0,i,false)
    // Four units along each board, one unit across the diagonal.
    else for(let y=-5;y<16;y++)for(let x=-8;x<22;x++){
      if((x+y)%8===0){plank(x,y,false);plank(x+5,y,true)}
    }
  })
}

export const carpet=()=>paint(512,512,c=>{
  c.fillStyle='#545353';c.fillRect(0,0,512,512)
  for(let i=0;i<130000;i++){
    c.fillStyle=random()<.5?'#ffffff21':'#0004'
    const x=random()*512,y=random()*512
    const dir=(Math.floor(x/128)+Math.floor(y/128))%2
    c.fillRect(x,y,dir?4:1,dir?1:4)
  }
})

export const sky=()=>paint(4096,1024,c=>{
  const grad=c.createLinearGradient(0,0,0,850)
  grad.addColorStop(0,'#82afce');grad.addColorStop(.63,'#f2eee6');grad.addColorStop(1,'#b2bcc3')
  c.fillStyle=grad;c.fillRect(0,0,4096,1024)
  for(let layer=0;layer<3;layer++)for(let x=0;x<4096;){
    const w=35+random()*95,y=450+random()*210+layer*65-(random()<.16?170:0)
    const light=79-layer*8+random()*10
    c.fillStyle='hsl(207 16% '+light+'%)'
    c.fillRect(x,y,w,1024);c.fillRect(x+w*.2,y-10,w*.5,12)
    c.fillStyle='#37475c35';c.fillRect(x,y,w*.3,1024)
    const gap=5+layer*2
    for(let j=y+4;j<1024;j+=gap)for(let i=x+2;i<x+w-4;i+=gap){
      c.fillStyle=random()<.8?'#38526b40':'#fff3'
      c.fillRect(i,j,gap-2,gap-3)
    }
    x+=w+random()*22
  }
})
