// 顔を「のっぺらぼう」と6つのパーツに切り離す
// 顔データ: {base, hh, parts:[{key,name,img,x,y,w,h}]}  座標は顔キャンバス(800x1000)の中心が原点
const FW=800,FH=1000,NAMES={browR:'右眉',browL:'左眉',eyeR:'右目',eyeL:'左目',nose:'鼻',mouth:'口'};
const mk=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c};
const loadScript=src=>new Promise((ok,ng)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>{s.remove();ng(Error('load '+src))};document.head.append(s)});

let aiReady=null;
function prepareAI(){
  return aiReady??=(async()=>{
    await Promise.all([loadScript('https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15/dist/face-api.js'),loadScript('face-models.js')]);
    const tf=faceapi.tf;await tf.ready();
    for(const [net,key] of [[faceapi.nets.tinyFaceDetector,'tiny_face_detector_model'],[faceapi.nets.faceLandmark68Net,'face_landmark_68_model']]){
      const m=FACE_MODELS[key],bin=Uint8Array.from(atob(m.data),c=>c.charCodeAt(0));
      net.loadFromWeightMap(tf.io.decodeWeights(bin.buffer,m.specs));
    }
  })().catch(e=>{aiReady=null;throw e});
}
// target を渡すと、その四角の中に中心がある顔だけを選ぶ
async function findFace(cv,target){
  await prepareAI();
  for(const [inputSize,scoreThreshold] of [[416,.45],[608,.3],[224,.3],[160,.25]]){
    let r=await faceapi.detectAllFaces(cv,new faceapi.TinyFaceDetectorOptions({inputSize,scoreThreshold})).withFaceLandmarks();
    if(target){
      const mid=q=>{const b=q.detection.box;return[b.x+b.width/2,b.y+b.height/2]},cx=target.x+target.w/2,cy=target.y+target.h/2,far=q=>{const m=mid(q);return Math.hypot((m[0]-cx)/target.w,(m[1]-cy)/target.h)};
      r=r.filter(q=>{const m=mid(q);return Math.abs(m[0]-cx)<target.w/2&&Math.abs(m[1]-cy)<target.h/2}).sort((a,b)=>far(a)-far(b));
    }else r.sort((a,b)=>b.detection.box.area-a.detection.box.area);
    if(r.length){return r[0].landmarks.positions.map(p=>[p.x,p.y])}
  }
  return null;
}

function hull(p){
  p=[...p].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const cr=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);
  const half=q=>{const s=[];for(const a of q){while(s.length>1&&cr(s.at(-2),s.at(-1),a)<=0)s.pop();s.push(a)}s.pop();return s};
  return [...half(p),...half([...p].reverse())];
}
const box=p=>{const x=p.map(a=>a[0]),y=p.map(a=>a[1]);return{x0:Math.min(...x),x1:Math.max(...x),y0:Math.min(...y),y1:Math.max(...y)}};
const ell=(cx,cy,rx,ry,n=24)=>Array.from({length:n},(_,i)=>{const t=i/n*2*Math.PI;return[cx+rx*Math.cos(t),cy+ry*Math.sin(t)]});
function smooth(g,p,k=1){
  g.beginPath();const m=(a,b)=>[(a[0]+b[0])/2*k,(a[1]+b[1])/2*k],n=p.length;g.moveTo(...m(p[n-1],p[0]));
  for(let i=0;i<n;i++)g.quadraticCurveTo(p[i][0]*k,p[i][1]*k,...m(p[i],p[(i+1)%n]));g.closePath();
}
// 1/4サイズのマスク。grow=ふくらませる量(px), r=ぼかし半径(縮小後px)
const Q=4,LW=FW/Q,LH=FH/Q;
function mask(polys,grow,r){
  const c=mk(LW,LH),g=c.getContext('2d',{willReadFrequently:true});g.fillStyle=g.strokeStyle='#000';g.lineJoin='round';g.lineWidth=grow*2/Q;
  for(const p of polys){smooth(g,p,1/Q);g.fill();if(grow)g.stroke()}
  const d=g.getImageData(0,0,LW,LH).data;let a=new Float32Array(LW*LH);for(let i=0;i<a.length;i++)a[i]=d[i*4+3]/255;
  for(let pass=0;r&&pass<2;pass++)for(const [st,n,m,ot] of [[1,LW,LH,LW],[LW,LH,LW,1]]){
    const b=new Float32Array(a.length);
    for(let j=0;j<m;j++)for(let i=0;i<n;i++){let s=0;for(let k=-r;k<=r;k++){const q=i+k;if(q>=0&&q<n)s+=a[j*ot+q*st]}b[j*ot+i*st]=s/(2*r+1)}
    a=b;
  }
  return a;
}
function maskCanvas(a,rgb){
  const c=mk(LW,LH),g=c.getContext('2d'),im=g.createImageData(LW,LH);
  for(let i=0;i<a.length;i++){if(rgb)for(let k=0;k<3;k++)im.data[i*4+k]=rgb[i*3+k];im.data[i*4+3]=a[i]*255}
  g.putImageData(im,0,0);return c;
}

function cutFace(src,lm){
  const mean=(a,b)=>{let x=0,y=0;for(let i=a;i<=b;i++){x+=lm[i][0];y+=lm[i][1]}return[x/(b-a+1),y/(b-a+1)]};
  const er=mean(36,41),el=mean(42,47),roll=Math.atan2(el[1]-er[1],el[0]-er[0]),c=Math.cos(-roll),s=Math.sin(-roll);
  const rot=lm.map(([x,y])=>[x*c-y*s,x*s+y*c]);
  // 輪郭: あごの線を少し広げ、額から髪までを丸くつなぐ
  const browY=rot.slice(17,27).reduce((t,p)=>t+p[1],0)/10,chin=rot[8][1],B=chin-browY,mx=(rot[0][0]+rot[16][0])/2,my=(rot[0][1]+rot[16][1])/2,hw=(rot[16][0]-rot[0][0])/2;
  const out=rot.slice(0,17).map(([x,y])=>[mx+(x-mx)*1.05,y+Math.max(0,(y-my)/(chin-my))*B*.05]);
  const top=my-(browY-B*.66),N=22,sg=(v,e)=>Math.sign(v)*Math.abs(v)**e;
  for(let i=1;i<N;i++){const t=i/N*Math.PI;out.push([mx+hw*1.05*sg(Math.cos(t),.82),my-top*sg(Math.sin(t),.9)])}
  const b=box(out),k=Math.min(740/(b.x1-b.x0),940/(b.y1-b.y0)),cx=(b.x0+b.x1)/2,cy=(b.y0+b.y1)/2;
  const T=([x,y])=>[(x-cx)*k+FW/2,(y-cy)*k+FH/2],L=rot.map(T),O=out.map(T),hh=(b.y1-b.y0)*k,FWd=hw*2*k;

  const full=mk(FW,FH),g=full.getContext('2d',{willReadFrequently:true});
  g.imageSmoothingQuality='high';g.setTransform(k*c,k*s,-k*s,k*c,FW/2-cx*k,FH/2-cy*k);
  const w=src.width,h=src.height; // 写真の外にはみ出した所は端の色を伸ばす
  g.drawImage(src,0,0,w,2,-w,-h,3*w,h+1);g.drawImage(src,0,h-2,w,2,-w,h-1,3*w,h);g.drawImage(src,0,0,2,h,-w,0,w+1,h);g.drawImage(src,w-2,0,2,h,w-1,0,w,h);
  g.drawImage(src,0,0);g.setTransform(1,0,0,1,0,0);

  // パーツの形
  const P={},u=FWd;
  const brow=(a,z)=>{const q=[];for(let i=a;i<=z;i++)q.push([L[i][0],L[i][1]-u*.045],[L[i][0],L[i][1]+u*.05]);const f=L[a],e=L[z];q.push([f[0]-u*.04,f[1]+u*.02],[e[0]+u*.04,e[1]+u*.02]);return hull(q)};
  P.browR=brow(17,21);P.browL=brow(22,26);
  const eye=(a,bs)=>{const e=box(L.slice(a,a+6)),bb=box(P[bs]),W=e.x1-e.x0,ym=(e.y0+e.y1)/2;const up=Math.max(W*.24,Math.min(W*.42,ym-bb.y1+u*.01));return ell((e.x0+e.x1)/2,ym+(W*.4-up)/2,W*.72,(W*.4+up)/2)};
  P.eyeR=eye(36,'browR');P.eyeL=eye(42,'browL');
  const nw=(L[35][0]-L[31][0])/2,nx=L[33][0];
  P.nose=hull([[L[27][0]-nw*.45,L[27][1]+u*.03],[L[27][0]+nw*.45,L[27][1]+u*.03],[L[29][0]-nw*.95,L[29][1]],[L[29][0]+nw*.95,L[29][1]],[nx-nw*1.75,L[30][1]],[nx+nw*1.75,L[30][1]],[nx-nw*1.7,L[33][1]+u*.01],[nx+nw*1.7,L[33][1]+u*.01],[nx-nw*.7,L[33][1]+u*.045],[nx+nw*.7,L[33][1]+u*.045]]);
  const mb=box(L.slice(48,68)),mw=mb.x1-mb.x0,mh=mb.y1-mb.y0,mt=Math.max(mb.y0-mh*.3-u*.02,L[33][1]+u*.03);
  P.mouth=ell((mb.x0+mb.x1)/2,(mt+mb.y1+mh*.25+u*.025)/2,mw*.64,(mb.y1+mh*.25+u*.025-mt)/2);

  const parts=Object.keys(P).map(key=>{
    const e=box(P[key]),pad=12,x=Math.floor(e.x0-pad),y=Math.floor(e.y0-pad),pw=Math.ceil(e.x1-e.x0+pad*2),ph=Math.ceil(e.y1-e.y0+pad*2),c=mk(pw,ph),q=c.getContext('2d');
    q.drawImage(full,-x,-y);q.globalCompositeOperation='destination-in';q.imageSmoothingQuality='high';q.drawImage(maskCanvas(mask([P[key]],0,1)),-x,-y,FW,FH);
    return{key,name:NAMES[key],img:c,x:x+pw/2-FW/2,y:y+ph/2-FH/2,w:pw,h:ph};
  });

  // のっぺらぼう: パーツのあった所を、まわりの肌の色でなめらかに埋める
  const small=mk(LW,LH),sg2=small.getContext('2d',{willReadFrequently:true});sg2.imageSmoothingQuality='high';sg2.drawImage(full,0,0,LW,LH);
  const d=sg2.getImageData(0,0,LW,LH).data,mid=(a,z,t=.5)=>[L[a][0]*(1-t)+L[z][0]*t,L[a][1]*(1-t)+L[z][1]*t],sam=[];
  for(const [x,y] of [mid(2,31),mid(14,35),mid(2,31,.7),mid(14,35,.7),mid(3,48),mid(13,54),mid(27,28)])for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){const o=((Math.round(y/Q)+j)*LW+Math.round(x/Q)+i)*4;if(d[o+3]!==undefined)sam.push([d[o],d[o+1],d[o+2]])}
  sam.sort((a,z)=>a[0]+a[1]+a[2]-z[0]-z[1]-z[2]);const mm=sam.slice(sam.length*.3|0,sam.length*.7|0),skin=[0,1,2].map(i=>mm.reduce((t,p)=>t+p[i],0)/mm.length);
  const mbx=box(P.mouth),nbx=box(P.nose),ny=nbx.y1-u*.1;
  const polys=[...Object.values(P),hull([[nbx.x0-u*.05,ny],[nbx.x1+u*.05,ny],...P.mouth.map(([x,y])=>[x,Math.min(y,(mbx.y0+mbx.y1)/2)])])],inn=mask(polys,34,0),alpha=mask(polys,20,3),rgb=new Float32Array(LW*LH*3),idx=[];
  for(let i=0;i<LW*LH;i++){const x=i%LW,y=i/LW|0,isIn=inn[i]>.5&&x&&y&&x<LW-1&&y<LH-1;if(isIn)idx.push(i);
    for(let k=0;k<3;k++)rgb[i*3+k]=isIn?skin[k]:Math.min(skin[k]*1.18+6,Math.max(skin[k]*.88,d[i*4+k]))}
  for(let it=0;it<420;it++)for(let q=0;q<idx.length;q++){const i=idx[it&1?idx.length-1-q:q]*3;for(let k=0;k<3;k++){const v=(rgb[i+k-3]+rgb[i+k+3]+rgb[i+k-LW*3]+rgb[i+k+LW*3])/4;rgb[i+k]+=1.7*(v-rgb[i+k])}}
  const base=mk(FW,FH),bg=base.getContext('2d');bg.imageSmoothingQuality='high';bg.drawImage(full,0,0);bg.drawImage(maskCanvas(alpha,rgb),0,0,FW,FH);
  bg.globalCompositeOperation='destination-in';smooth(bg,O);bg.fill();
  return{base,hh,parts};
}

// レベル2以上のゲーム中に使う、平らな顔。形は輪郭だけで決めるので、パーツの場所の手がかりにならない
function flatFace(f){
  if(f.flat)return f.flat;
  const c=mk(LW,LH),q=c.getContext('2d',{willReadFrequently:true});q.imageSmoothingQuality='high';q.drawImage(f.base,0,0,LW,LH);
  const d=q.getImageData(0,0,LW,LH).data,mid=LH/2+f.hh*.05/Q|0;let x0=LW,x1=0;for(let x=0;x<LW;x++)if(d[(mid*LW+x)*4+3]>128){x0=Math.min(x0,x);x1=Math.max(x1,x)}
  const cx=(x0+x1)/2*Q,rx=(x1-x0)*Q*.455,top=FH/2-f.hh*.27,bot=FH/2+f.hh*.53,cy=(top+bot)/2,ry=(bot-top)/2,sg=(v,e)=>Math.sign(v)*Math.abs(v)**e;
  const O=Array.from({length:40},(_,i)=>{const t=i/40*2*Math.PI;return[cx+rx*sg(Math.cos(t),.8),cy+ry*sg(Math.sin(t),.8)]});
  const inn=mask([O],24,0),alpha=mask([O],0,5),sam=[];
  for(let i=0;i<LW*LH;i+=3)if(alpha[i]>.99&&d[i*4+3]>250)sam.push([d[i*4],d[i*4+1],d[i*4+2]]);
  sam.sort((a,b)=>a[0]+a[1]+a[2]-b[0]-b[1]-b[2]);const mm=sam.slice(sam.length*.4|0,sam.length*.75|0),skin=[0,1,2].map(k=>mm.reduce((t,p)=>t+p[k],0)/mm.length);
  const rgb=new Float32Array(LW*LH*3),idx=[];
  for(let i=0;i<LW*LH;i++){const x=i%LW,y=i/LW|0,isIn=inn[i]>.5&&x&&y&&x<LW-1&&y<LH-1;if(isIn)idx.push(i);const solid=d[i*4+3]>250;
    for(let k=0;k<3;k++)rgb[i*3+k]=isIn||!solid?skin[k]:Math.min(skin[k]*1.06,Math.max(skin[k]*.92,d[i*4+k]))}
  for(let it=0;it<300;it++)for(let n=0;n<idx.length;n++){const i=idx[it&1?idx.length-1-n:n]*3;for(let k=0;k<3;k++)rgb[i+k]+=1.85*((rgb[i+k-3]+rgb[i+k+3]+rgb[i+k-LW*3]+rgb[i+k+LW*3])/4-rgb[i+k])}
  const o=mk(FW,FH),g=o.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(f.base,0,0);g.drawImage(maskCanvas(alpha,rgb),0,0,FW,FH);g.globalCompositeOperation='destination-in';g.drawImage(f.base,0,0);
  return f.flat=o;
}

// 写真がなくても遊べる、おかめの顔
function okameFace(plain){
  const base=mk(FW,FH),g=base.getContext('2d'),E=(q,x,y,a,b,f)=>{q.fillStyle=f;q.beginPath();q.ellipse(x,y,a,b,0,0,7);q.fill()};
  g.translate(400,500);
  g.fillStyle='#1d1416';g.beginPath();g.moveTo(-350,60);g.bezierCurveTo(-400,-330,-220,-470,0,-470);g.bezierCurveTo(220,-470,400,-330,350,60);g.bezierCurveTo(330,240,-330,240,-350,60);g.fill();
  g.fillStyle='#fff6ee';g.beginPath();g.moveTo(0,-330);g.bezierCurveTo(130,-300,300,-190,322,40);g.bezierCurveTo(400,230,260,470,0,470);g.bezierCurveTo(-260,470,-400,230,-322,40);g.bezierCurveTo(-300,-190,-130,-300,0,-330);g.fill();
  g.strokeStyle='#4a3639';g.lineWidth=6;g.lineCap='round';for(const s of[-1,1])for(const t of[0,1,2]){g.beginPath();g.moveTo(s*(14+t*26),-440+t*8);g.quadraticCurveTo(s*(190+t*40),-400+t*34,s*(306+t*14),-120+t*30);g.stroke()}
  const flat=plain?null:okameFace(true).base; // ほほ紅のない顔
  if(!plain)for(const s of[-1,1]){const r=g.createRadialGradient(s*222,170,10,s*222,170,112);r.addColorStop(0,'#ff8f86');r.addColorStop(1,'#ff8f8600');E(g,s*222,170,112,112,r)}
  for(let i=0;i<5;i++){const a=i/5*6.283-1.57;E(g,-190+Math.cos(a)*36,-372+Math.sin(a)*36,30,30,'#f2545b')}E(g,-190,-372,18,18,'#ffc93c');
  const part=(key,x,y,w,h,f)=>{const c=mk(w,h),q=c.getContext('2d');q.translate(w/2,h/2);q.lineCap='round';f(q);return{key,name:NAMES[key],img:c,x,y,w,h}};
  const brow=s=>q=>{q.rotate(s*.12);E(q,0,0,62,27,'#3a2a2d')};
  const eye=s=>q=>{q.strokeStyle='#1d1416';q.lineWidth=17;q.beginPath();q.moveTo(-74,16);q.quadraticCurveTo(0,-42,74,16);q.stroke();q.lineWidth=8;for(const t of[0,1]){q.beginPath();q.moveTo(s*(62-t*16),6-t*8);q.lineTo(s*(82-t*14),-14-t*10);q.stroke()}};
  return{base,flat,hh:940,parts:[part('browR',-135,-190,140,80,brow(-1)),part('browL',135,-190,140,80,brow(1)),part('eyeR',-150,-35,190,90,eye(-1)),part('eyeL',150,-35,190,90,eye(1)),
    part('nose',0,95,150,120,q=>{E(q,0,8,56,42,'#ffdccb');q.strokeStyle='#c98772';q.lineWidth=9;q.beginPath();q.moveTo(-54,16);q.quadraticCurveTo(-46,48,-14,40);q.quadraticCurveTo(0,52,14,40);q.quadraticCurveTo(46,48,54,16);q.stroke()}),
    part('mouth',0,275,190,130,q=>{q.fillStyle='#d9301f';q.beginPath();q.moveTo(-76,-14);q.quadraticCurveTo(-38,-52,0,-28);q.quadraticCurveTo(38,-52,76,-14);q.quadraticCurveTo(0,86,-76,-14);q.fill();q.strokeStyle='#8d140b';q.lineWidth=7;q.beginPath();q.moveTo(-74,-14);q.quadraticCurveTo(0,14,74,-14);q.stroke()})]};
}
