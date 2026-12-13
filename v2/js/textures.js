import * as T from 'three';

let seed=8560;
export function rand(){seed=seed*16807%2147483647;return seed/2147483647}
export const pick=a=>a[Math.floor(rand()*a.length)];
export function paint(w,h,draw){
  const canvas=document.createElement('canvas');
  canvas.width=w; canvas.height=h;
  draw(canvas.getContext('2d'),w,h);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}
export function basic(map,opacity=1,alpha=false){
  return new T.MeshBasicMaterial({map,toneMapped:false,transparent:alpha||opacity<1,depthWrite:!alpha&&opacity===1,opacity});
}
export function wood(){
  const map=paint(2048,1024,(c,w,h)=>{
    c.fillStyle='#aa8663';c.fillRect(0,0,w,h);
    for(let y=0;y<h;y+=32){
      for(let x=-Math.floor(rand()*420);x<w;){
        const length=300+Math.floor(rand()*300);
        const v=rand()*16;
        c.fillStyle=`rgb(${202+v},${163+v},${121+v})`;
        c.fillRect(x,y,length-.9,31);
        for(let i=0;i<100;i++){
          c.strokeStyle=rand()>.48?'#92562819':'#fff5dc26';
          const u=x+rand()*length,t=rand()*30+y;
          c.lineWidth=.25+rand()*1.45;
          c.beginPath();c.moveTo(u,t);c.quadraticCurveTo(u+65,t+rand()*4-2,Math.min(u+rand()*240,x+length),t+rand()*2-1);c.stroke();
        }
        c.fillStyle='#fff1db96';c.fillRect(x,y,length,1);
        x+=length;
      }
    }
  });
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(3,4.2);
  return new T.MeshStandardMaterial({map,roughness:.58,envMapIntensity:.54});
}
export function rug(){
  const map=paint(256,256,(c,w,h)=>{
    c.fillStyle='#eeeeee';c.fillRect(0,0,w,h);
    for(let i=0;i<34000;i++){
      c.fillStyle=pick(['#49494930','#ffffffa6','#ffffffbd']);c.fillRect(rand()*w,rand()*h,1,3);
    }
  });
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(5,4);
  return new T.MeshStandardMaterial({map,roughness:1});
}
export function shade(){
  return basic(paint(128,128,c=>{
    const g=c.createRadialGradient(64,64,1,64,64,64);
    g.addColorStop(0,'#241b16bd');g.addColorStop(.45,'#36201575');g.addColorStop(1,'#37231000');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  }),.62);
}
export function sunlight(){
  return basic(paint(1800,1260,(c,w,h)=>{
    c.filter='blur(7px)';
    for(let j=0;j<2;j++){
      c.save();c.translate(j?w:0,0);c.scale(j?-1:1,1);
      c.transform(1,.39,0,1,0,0);
      let g=c.createLinearGradient(0,0,1160,0);
      g.addColorStop(0,'#fff8d3cc');g.addColorStop(.58,'#fff6db94');g.addColorStop(1,'#ffebbb00');
      c.fillStyle=g;
      for(let i=-6;i<10;i++){
        c.fillRect(0,140*i,845,130);c.fillRect(858,140*i,302,130);
      }
      c.restore();
    }
  }),.56);
}
export function facade(){
  return basic(paint(512,1024,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,235,h);
    g.addColorStop(0,'#bcdff0');g.addColorStop(.45,'#97bed8');g.addColorStop(1,'#7898b6');
    c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let y=0;y<h;y+=16)for(let x=0;x<w;x+=24){
      c.fillStyle=pick(['#4571a042','#ffffff30','#36588930','#ffffff08']);c.fillRect(x,y,23,13);
    }
    c.fillStyle='#ebf6ff80';
    for(let x=0;x<w;x+=48)c.fillRect(x,0,3,h);
    for(let y=0;y<h;y+=16)c.fillRect(0,y,w,2);
    for(let x=0;x<w;x+=240)c.fillRect(x,0,8,h);
  }));
}
export function screen(){
  return basic(paint(512,320,(c,w,h)=>{
    c.fillStyle='#eff3fb';c.fillRect(0,0,w,h);c.fillStyle='#293754';c.fillRect(0,0,102,h);
    c.fillStyle='white';c.font='bold 14px Arial';c.fillText('WORKSPACE',5,25);
    for(let i=0;i<8;i++){c.fillStyle=i?'#92a5c1':'#8a7aff';c.fillRect(12,50+i*25,68,6)}
    c.fillStyle='#fff';c.fillRect(118,22,375,152);
    for(let i=0;i<18;i++){
      const a=15+rand()*85;c.fillStyle=i%3?'#6e64e8':'#45c2cb';c.fillRect(135+i*19,157-a,12,a);
    }
    for(let i=0;i<5;i++){c.fillStyle='#a6b8d2';c.fillRect(120,200+20*i,105+rand()*100,9)}
    c.lineWidth=20;
    for(let i=0;i<3;i++){c.beginPath();c.arc(425,247,40,i*2.09,i*2.09+2.04);c.strokeStyle=['#6654da','#5cb8f1','#1ab78f'][i];c.stroke()}
  }));
}
export function board(){
  const map=paint(1536,720,()=>{});
  const c=map.image.getContext('2d');
  function update(tasks){
    const bg=c.createLinearGradient(0,0,1450,400);
    bg.addColorStop(0,'#131d40');bg.addColorStop(.6,'#2a3077');bg.addColorStop(1,'#6c60e8');
    c.fillStyle=bg;c.fillRect(0,0,1536,720);
    for(let i=0;i<78;i++){
      c.strokeStyle=i%4?'#acf4ff60':'#ffffff92';c.lineWidth=2;c.beginPath();c.moveTo(650,410+i*3);
      c.bezierCurveTo(1090,-130+i*9,1260,680-i*6,1650,40-i*2);c.stroke();
    }
    c.fillStyle='white';c.font='bold 125px Arial';c.fillText('AI OFFICE',85,212);
    c.font='bold 43px sans-serif';c.fillText('タスク状況',92,330);
    ['作業中','報告あり','完了'].forEach((s,i)=>{
      const x=90+i*462;
      c.fillStyle='#101d49ba';c.beginPath();c.roundRect(x,400,430,230,26);c.fill();
      c.fillStyle=['#acbfff','#ffbc73','#5af4c1'][i];c.beginPath();c.arc(x+50,516,14,0,7);c.fill();
      c.fillStyle='white';c.font='bold 41px sans-serif';c.fillText(s,x+85,532);
      c.font='bold 84px Arial';c.fillText(tasks.filter(t=>t.status===s).length,x+303,544,114);
    });map.needsUpdate=true;
  }
  update([]);
  return {mat:basic(map),update};
}
export function sign(title,subtitle,color='#263b59'){
  return basic(paint(1024,256,(c,w,h)=>{
    c.textAlign='center';c.fillStyle=color;c.font='bold 104px Arial,sans-serif';
    c.fillText(title,w/2,125,w-32);c.font='600 53px sans-serif';c.fillText(subtitle,w/2,215,w-32);
  }),1,true);
}
