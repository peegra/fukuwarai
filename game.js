{
const $=id=>document.getElementById(id),cv=$('stage'),g=cv.getContext('2d'),TAU=Math.PI*2;
// レベル: sec=1つを置く秒数, arrow=上の向きの▲, fade=だんだん薄くなる, hide=指を置くとマウスの矢印に変わる
const LEVELS=[{sec:5,arrow:true,guide:'置くパーツ（▲が上）'},{sec:4,fade:true,guide:'だんだん薄くなる（▲なし）'},{sec:4,hide:true,guide:'指を置くと矢印に変わる'}];
let level=0;try{level=Math.min(2,Math.max(0,localStorage.getItem('fukuwarai-level')|0))}catch(e){}
const GAP=.55,SMIN=.3,SMAX=1.7;            // 次までの間、元の大きさに対する下限と上限
const MOVE=1.25,TURN=1.6;                           // 指の動きに対する、パーツの移動と回転の倍率
let S=1,W=1200,H=900,DPR=1;                        // 盤面は高さ900以上・幅1200以上の仮想座標、原点は画面中央
let mode='title',t=0,face=null,parts=[],body=0,from='title',photoUI=null,lastSec=0,K=.62,confetti=[],revealed=false;
const okame=okameFace();
const rand=(a,b)=>a+Math.random()*(b-a),clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),ease=x=>x<=0?0:x>=1?1:1-(1-x)**3,shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};

/* ---------- 盤面の大きさ ---------- */
let wave;
function fit(){
  const w=innerWidth,h=innerHeight;DPR=Math.min(devicePixelRatio||1,2);cv.width=w*DPR;cv.height=h*DPR;S=Math.min(h/900,w/1200);W=w/S;H=h/S;
}
function makeWave(){const c=mk(120,60),q=c.getContext('2d');q.strokeStyle='#ffffff20';q.lineWidth=3;q.fillStyle='#d9301f';
  for(const [y,o] of [[0,0],[30,60],[60,0],[90,60],[120,0]])for(let x=-120+o;x<=240;x+=120){q.beginPath();q.arc(x,y+30,58,0,TAU);q.fill();for(const r of[57,42,27,12]){q.beginPath();q.arc(x,y+30,r,0,TAU);q.stroke()}}
  wave=g.createPattern(c,'repeat')}

/* ---------- 画面の切り替え ---------- */
const scr=['title','cam','crop','past','check','hud','over'];
function show(...ids){for(const i of scr)$(i).hidden=!ids.includes(i)}
function go(m){mode=m;t=0}
function toTitle(){$('result').hidden=true;Snd.stop();Snd.hush();stopCam();parts=[];face=null;confetti=[];from='title';go('title');show('title')}
function dialog(h,p,btns){$('overH').textContent=h;$('overP').textContent=p;$('overB').replaceChildren(...btns.map(([txt,fn,cls])=>{const b=document.createElement('button');b.textContent=txt;b.className=cls||'';b.onclick=fn;return b}));show('over')}

/* ---------- 写真 ---------- */
let stream=null,facing='user',camReq=0;
function stopCam(){camLive=false;camReq++;stream?.getTracks().forEach(x=>x.stop());stream=null;$('video').srcObject=null}
// 端末によっては、許可されても真っ黒な映像しか来ないことがある。
// 先に画面を出してから映像をつなぎ、本当に映っているかを確かめ、だめなら条件をゆるめてつなぎ直す
let camLive=false;
function camReady(on){camLive=on;$('shut').disabled=!on;$('camP').textContent=on?'顔を枠に合わせて、正面を向いてください':'カメラを準備しています…'}
function camFail(h,p){stopCam();camReady(false);dialog(h,p,[['タブレットのカメラで撮る',()=>$('fileCam').click(),'main'],['もう一度ためす',openCam],['もどる',toTitle,'sub']])}
async function openCam(){
  from='cam';Snd.init();stopCam();prepareAI().catch(()=>{});go('photo');show('cam');camReady(false);
  if(!navigator.mediaDevices?.getUserMedia)return camFail('この画面ではカメラを直接使えません','下のボタンからタブレットのカメラで撮影すると、そのまま続けられます。');
  const tries=[{facingMode:facing,width:{ideal:1280},height:{ideal:960}},{facingMode:facing},true];
  for(let n=0;n<tries.length;n++){
    stopCam();const my=camReq;let st;
    try{st=await navigator.mediaDevices.getUserMedia({video:tries[n],audio:false})}
    catch(e){
      if(my!==camReq)return;
      if(e.name==='NotAllowedError'||e.name==='SecurityError')return camFail('カメラの許可が必要です','ブラウザの設定で、このページのカメラを「許可」にしてください。下のボタンからタブレットのカメラで撮影しても、そのまま続けられます。');
      continue;
    }
    if(my!==camReq){st.getTracks().forEach(x=>x.stop());return}
    stream=st;
    const old=$('video'),v=old.cloneNode();v.muted=true;v.playsInline=true;old.replaceWith(v); // 毎回新しい video を使う
    v.classList.toggle('mir',st.getVideoTracks()[0].getSettings?.().facingMode!=='environment'&&facing==='user');
    v.srcObject=st;v.play().catch(()=>{});
    if(await picture(v,my))return camReady(true);
    if(my!==camReq)return;
  }
  camFail('カメラの映像が届きません','ほかのアプリがカメラを使っている、画面を2つに分けて使っている、レンズがふさがっている、などのときに黒くなります。下のボタンからタブレットのカメラで撮影すると、そのまま続けられます。');
}
// 映像が来ていて、真っ黒ではないか
const eye=mk(16,12),eg=eye.getContext('2d',{willReadFrequently:true});
function lit(v){if(v.readyState<2||!v.videoWidth)return false;eg.drawImage(v,0,0,16,12);const d=eg.getImageData(0,0,16,12).data;for(let i=0;i<d.length;i+=4)if(d[i]+d[i+1]+d[i+2]>42)return true;return false}
async function picture(v,my){for(let i=0;i<20;i++){await new Promise(r=>setTimeout(r,150));if(my!==camReq)return false;if(v.paused)v.play().catch(()=>{});if(lit(v))return true}return false}
// 使っている途中で映像が止まったら、つなぎ直す
setInterval(()=>{if(!camLive||document.hidden||$('cam').hidden)return;const k=stream?.getVideoTracks()[0];if(!k||k.muted||k.readyState==='ended'){camReady(false);openCam()}},1500);
$('camAlt').onclick=()=>$('fileCam').click();
$('shut').onclick=()=>{const v=$('video');if(!camLive||!v.videoWidth)return;const c=mk(v.videoWidth,v.videoHeight);c.getContext('2d').drawImage(v,0,0);Snd.tick1(1);stopCam();analyse(c)};
$('flip').onclick=()=>{facing=facing==='user'?'environment':'user';openCam()};
async function fromFile(inp,choose){
  const f=inp.files[0];inp.value='';if(!f)return;const url=URL.createObjectURL(f);
  try{const im=new Image();im.src=url;await im.decode();if(choose){if(photo)URL.revokeObjectURL(photo.url);photo={im,url,w:im.naturalWidth,h:im.naturalHeight,sel:null};from='file';return openCrop()}const k=Math.min(1,1920/Math.max(im.naturalWidth,im.naturalHeight)),c=mk(im.naturalWidth*k,im.naturalHeight*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);await analyse(c)}
  catch(e){go('photo');dialog('写真を開けませんでした','JPEGかPNGの写真を選んでください。',[['写真を選びなおす',pickFile,'main'],['もどる',toTitle,'sub']])}
  finally{if(photo?.url!==url)URL.revokeObjectURL(url)}
}
function pickFile(){Snd.init();from='file';prepareAI().catch(()=>{});$('file').click()}
$('file').onchange=e=>fromFile(e.target,true);$('fileCam').onchange=e=>fromFile(e.target);
const retry=()=>from==='cam'?openCam():from==='file'?(photo?openCrop():pickFile()):from==='past'?openPast():toTitle();
/* ---------- 選んだ写真から、遊ぶ顔を指で囲む ---------- */
let photo=null,stroke=null,cropId=null,view=null; // photo.sel は写真の画素での四角
const cc=$('cropCv');
function openCrop(){go('photo');show('crop');stroke=null;cropId=null;fitCrop()}
function fitCrop(){
  if(!photo||$('crop').hidden)return;const b=cc.getBoundingClientRect(),r=Math.min(devicePixelRatio||1,2);cc.width=b.width*r;cc.height=b.height*r;
  const k=Math.min(cc.width/photo.w,cc.height/photo.h),im=mk(photo.w*k,photo.h*k),q=im.getContext('2d');q.imageSmoothingQuality='high';q.drawImage(photo.im,0,0,im.width,im.height);
  view={k,r,im,x:(cc.width-im.width)/2,y:(cc.height-im.height)/2};drawCrop();
}
function drawCrop(){
  const q=cc.getContext('2d'),v=view,s=photo.sel;q.clearRect(0,0,cc.width,cc.height);q.drawImage(v.im,v.x,v.y);q.lineWidth=6*v.r;q.lineCap=q.lineJoin='round';q.strokeStyle='#ffc93c';
  if(stroke){q.beginPath();for(const [x,y] of stroke)q.lineTo(v.x+x*v.k,v.y+y*v.k);q.stroke()}
  else if(s){const e=[v.x+(s.x+s.w/2)*v.k,v.y+(s.y+s.h/2)*v.k,s.w/2*v.k,s.h/2*v.k,0,0,TAU];q.fillStyle='#1b0d0bb0';q.beginPath();q.rect(v.x,v.y,v.im.width,v.im.height);q.moveTo(e[0]+e[2],e[1]);q.ellipse(...e);q.fill('evenodd');q.beginPath();q.ellipse(...e);q.stroke()}
  $('cropOk').disabled=!s||!!stroke;$('cropP').textContent=s?'囲みなおすときは、もう一度指で囲みます。':'何人か写っていても、囲んだ1人だけを使います。';
}
const cropPos=e=>{const b=cc.getBoundingClientRect(),v=view;return[clamp(((e.clientX-b.left)*v.r-v.x)/v.k,0,photo.w),clamp(((e.clientY-b.top)*v.r-v.y)/v.k,0,photo.h)]};
cc.addEventListener('pointerdown',e=>{if(cropId!==null)return;e.preventDefault();cropId=e.pointerId;try{cc.setPointerCapture(cropId)}catch(_){}stroke=[cropPos(e)];drawCrop()});
cc.addEventListener('pointermove',e=>{if(e.pointerId!==cropId)return;stroke.push(cropPos(e));drawCrop()});
const cropEnd=ok=>e=>{if(e.pointerId!==cropId)return;cropId=null;const b=box(stroke),w=b.x1-b.x0,h=b.y1-b.y0,min=36*view.r/view.k;stroke=null;if(ok&&w>min&&h>min)photo.sel={x:b.x0,y:b.y0,w,h};drawCrop()};
cc.addEventListener('pointerup',cropEnd(true));cc.addEventListener('pointercancel',cropEnd(false));addEventListener('resize',fitCrop);
$('cropRe').onclick=pickFile;$('cropBack').onclick=toTitle;
$('cropOk').onclick=()=>{ // 髪や輪郭が切れないよう、囲みより広めに切り出す。元の写真の細かさをそのまま使う
  const s=photo.sel,m=Math.max(s.w,s.h)*.6,x=Math.max(0,s.x-m),y=Math.max(0,s.y-m),w=Math.min(photo.w,s.x+s.w+m)-x,h=Math.min(photo.h,s.y+s.h+m)-y,k=clamp(900/Math.max(w,h),Math.min(1,1600/Math.max(w,h)),3),c=mk(w*k,h*k),q=c.getContext('2d');
  q.imageSmoothingQuality='high';q.drawImage(photo.im,x,y,w,h,0,0,c.width,c.height);analyse(c,{x:(s.x-x)*k,y:(s.y-y)*k,w:s.w*k,h:s.h*k});
};
async function analyse(c,target){
  go('photo');dialog('顔のパーツを見つけています','はじめの1回は、少し時間がかかります。',[]);
  await new Promise(r=>setTimeout(r,60));
  let lm;try{lm=await findFace(c,target)}catch(e){console.error(e);return dialog('顔認識を読み込めませんでした','インターネットの接続を確認して、もう一度お試しください。',[['もう一度ためす',()=>analyse(c,target),'main'],['もどる',toTitle,'sub']])}
  if(!lm&&target)return dialog('囲んだ中に、顔が見つかりませんでした','顔全体が入るように、少し大きめに囲んでください。横顔や、小さく写った顔は見つからないことがあります。',[['もう一度囲む',openCrop,'main'],['写真を選びなおす',pickFile],['もどる',toTitle,'sub']]);
  if(!lm)return dialog('顔が見つかりませんでした','正面を向いて、明るい場所で、顔が大きく写った写真にしてください。前髪は眉にかからないほうが、きれいに切り離せます。',[[from==='cam'?'撮りなおす':'写真を選びなおす',retry,'main'],['もどる',toTitle,'sub']]);
  setFace(cutFace(c,lm),true);
}

/* ---------- 過去の福笑い（この端末のブラウザに保存） ---------- */
const db=new Promise(ok=>{try{const r=indexedDB.open('fukuwarai',1);r.onupgradeneeded=()=>r.result.createObjectStore('g',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>ok(null)}catch(e){ok(null)}});
const mem=[];
const store=async(m,f)=>{const d=await db;if(!d)return null;return new Promise((ok,ng)=>{const x=d.transaction('g',m),r=f(x.objectStore('g'));x.oncomplete=()=>ok(r.result);x.onerror=x.onabort=()=>ng(x.error)})};
async function saveResult(){
  const f=face,c=mk(400,500),q=c.getContext('2d');q.fillStyle='#f6dcd6';q.fillRect(0,0,400,500);q.translate(200,250);q.scale(.5,.5);const keep=flat;flat=0;drawFace(q,f,parts.map(o=>({...o,alpha:1})));flat=keep;
  const rec={id:Date.now(),thumb:c.toDataURL('image/jpeg',.85),score:verdict?.score,builtin:f===okame||!!f.builtin};
  if(!rec.builtin){f.ser??={hh:f.hh,base:f.base.toDataURL(),parts:f.parts.map(p=>({...p,img:p.img.toDataURL()}))};rec.face=f.ser}
  try{if(!await db)throw 0;await store('readwrite',s=>s.put(rec));const all=(await store('readonly',s=>s.getAllKeys())).sort((a,b)=>a-b);for(const k of all.slice(0,-40))await store('readwrite',s=>s.delete(k))}catch(e){mem.push(rec)}
}
const img2cv=u=>new Promise((ok,ng)=>{const i=new Image();i.onload=()=>{const c=mk(i.width,i.height);c.getContext('2d').drawImage(i,0,0);ok(c)};i.onerror=ng;i.src=u});
async function openPast(){
  Snd.init();from='past';go('photo');show('past');const box=$('cards');box.replaceChildren();
  const card=(src,label,pick,del)=>{const a=document.createElement('article'),b=document.createElement('button'),i=new Image();i.src=src;i.alt='';b.className='pick';b.append(i,label);b.onclick=pick;a.append(b);
    if(del){const d=document.createElement('button');d.className='del';d.textContent='消す';d.onclick=async()=>{if(!d.dataset.a){d.dataset.a=1;d.textContent='本当に消す';setTimeout(()=>{delete d.dataset.a;d.textContent='消す'},3000);return}await del();a.remove()};a.append(d)}box.append(a)};
  const c=mk(400,500),q=c.getContext('2d');q.fillStyle='#f6dcd6';q.fillRect(0,0,400,500);q.translate(200,250);q.scale(.48,.48);drawFace(q,okame,home(okame));
  card(c.toDataURL(),'おかめ（見本の顔）',()=>setFace(okame));
  let list=[];try{list=await store('readonly',s=>s.getAll())||[]}catch(e){}
  for(const r of [...list,...mem].sort((a,b)=>b.id-a.id)){
    const d=new Date(r.id);card(r.thumb,`${d.getFullYear()}年${d.getMonth()+1}月${d.getDate()}日`+(r.score>=0?`　${r.score}点`:''),async()=>{
      if(r.builtin)return setFace(okame);
      try{setFace({hh:r.face.hh,ser:r.face,base:await img2cv(r.face.base),parts:await Promise.all(r.face.parts.map(async p=>({...p,img:await img2cv(p.img)})))})}
      catch(e){dialog('この福笑いは開けませんでした','データが壊れているようです。別の顔を選んでください。',[['もどる',openPast,'main']])}
    },async()=>{const m=mem.indexOf(r);if(m>=0)mem.splice(m,1);else await store('readwrite',s=>s.delete(r.id)).catch(()=>{})});
  }
}

/* ---------- ゲームの流れ ---------- */
// parts: s は元の大きさを1とした倍率、a は正しい向きからの角度
const home=f=>f.parts.map(p=>({p,x:p.x*K,y:p.y*K,s:1,a:0,alpha:1}));
let fresh=false,verdict=null,shown=-1;
function setFace(f,isNew){fresh=!!isNew;face=f;parts=home(f);go('check');$('checkH').textContent=isNew?'パーツが見つかりました':'この顔でいいですか？';show('check')}
// 「この顔であそぶ」のあと、画面の見かたを見せてスタートを待つ
function ready(){
  if(level)flatFace(face);
  Snd.init();
  parts=face.parts.map(p=>{const a=rand(0,TAU);return{p,out:outline(p.img),hx:p.x*K,hy:p.y*K,ox:Math.cos(a)*700,oy:Math.sin(a)*620,oa:rand(-3,3),
    s0:(55+5*(Math.random()*19|0))/100,x:p.x*K,y:p.y*K,s:1,a:0,alpha:1,fixed:false}});
  order=shuffle([...parts]);act=null;turnNo=0;ptr.clear();base=null;
  body=Math.random()*Bodies.length|0;revealed=false;go('intro');show('hud');$('next').hidden=true;$('quit').hidden=false;$('begin').hidden=true;side(true);say('','');Snd.fly();
}
function begin(){if(mode!=='ready')return;Snd.init();$('begin').hidden=true;go('count');say('よーい…','');Snd.tick1()}
// 次のパーツを左の画面に出す。場所・向き・大きさはランダム
function nextPart(){
  act=order[turnNo++];if(!act)return finish();
  Object.assign(act,{x:(Math.random()<.5?-1:1)*rand(150,235),y:rand(-250,250),a:rand(-2.1,2.1),s:act.s0,alpha:1});
  left=lastSec=LEVELS[level].sec;act.hidden=false;moved=false;rebase();say(act.p.name+'を置け！','');Snd.call();
}
function place(late){
  // 顔からはみ出したまま時間切れになったら、いちばん近い顔のふちに置く
  const r=onFace(act);if(r>1){act.x/=r;act.y/=r}
  act.fixed=true;act.alpha=0;rings.push({x:cx()+act.x,y:act.y,t:0,c:'#ffc93c'});act=null;base=null;wait=GAP;if(late)ptr.clear();Snd.hush();Snd.drop();say(late?'時間切れ！':'よし！','');
}
const onFace=p=>Math.hypot(p.x/(FW*K*.44),p.y/(face.hh*K*.5));
const cx=()=>-W/4;
const side=on=>$('msg').style.left=on?'25%':'50%';
function say(a,b){if($('msg').textContent!==a)$('msg').textContent=a;if($('tip').textContent!==b)$('tip').textContent=b}
function finish(){act=null;base=null;ptr.clear();side(false);go('reveal');say('','');$('quit').hidden=true;Snd.hush();Snd.roll(1.5)}
const lvBtns=[...document.querySelectorAll('#levels button')];
function setLevel(n){level=n;lvBtns.forEach((b,i)=>b.setAttribute('aria-pressed',i===n));try{localStorage.setItem('fukuwarai-level',n)}catch(e){}}
lvBtns.forEach((b,i)=>b.onclick=()=>setLevel(i));setLevel(level);
$('start').onclick=ready;$('begin').onclick=begin;$('redo').onclick=()=>retry();$('quit').onclick=()=>{Snd.hush();act=null;base=null;ptr.clear();rings=[];setFace(face,fresh)};$('next').onclick=toTitle;
$('goCam').onclick=openCam;$('goPast').onclick=openPast;$('goFile').onclick=pickFile;$('camBack').onclick=toTitle;$('pastBack').onclick=toTitle;
if(document.fullscreenEnabled){$('full').hidden=false;$('full').onclick=()=>document.documentElement.requestFullscreen().catch(()=>{$('full').hidden=true});document.addEventListener('fullscreenchange',()=>$('full').hidden=!!document.fullscreenElement)}

/* ---------- 操作: 指は画面のどこに置いてもよい。1本で移動、2本で回転と大きさ ---------- */
const ptr=new Map();let act=null,base=null,order=[],turnNo=0,left=0,wait=0,moved=false,rings=[];
const pos=e=>[(e.clientX-innerWidth/2)/S,(e.clientY-innerHeight/2)/S];
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const metric=(q=[...ptr.values()])=>{const [A,B=A]=q;return{x:(A[0]+B[0])/2,y:(A[1]+B[1])/2,d:Math.max(60,Math.hypot(B[0]-A[0],B[1]-A[1])),a:Math.atan2(B[1]-A[1],B[0]-A[0])}};
// 指の本数が変わるたびに基準を取り直すので、パーツは飛ばない
function rebase(){if(!act||!ptr.size){base=null;return}const m=metric();base={m,la:m.a,turn:0,two:ptr.size>1,x:act.x,y:act.y,a:act.a,s:act.s,ra:act.a,rs:act.s}}
// 水平からのずれ(0〜90度)。上下が逆でも同じ音になる
const angleStep=a=>{let d=Math.abs(a*180/Math.PI)%180;d=Math.round(Math.min(d,180-d));return d<=10?0:Math.ceil(d/10)-1};
const sizeStep=p=>Math.round(Math.abs(p.s-p.s0)/.05+1e-6);
function move(){
  const m=metric(),b=base,p=act;
  p.x=clamp(b.x+(m.x-b.m.x)*MOVE,-W/4+50,W/4-60);p.y=clamp(b.y+(m.y-b.m.y)*MOVE,-H/2+60,H/2-60);
  if(b.two){
    b.turn+=wrap(m.a-b.la);b.la=m.a;p.a=b.a+b.turn*TURN;
    let k=m.d/b.m.d;k=k>1.08?k/1.08:k<.92?k/.92:1; // 回しただけで大きさが変わらないための遊び
    p.s=clamp(b.s*k,SMIN,SMAX);
    if(Math.abs(p.a-b.ra)>.02){b.ra=p.a;Snd.angle(angleStep(p.a))}
    if(Math.abs(p.s-b.rs)>.008){b.rs=p.s;Snd.size(sizeStep(p))}
  }
  if(Math.hypot(p.x-b.x,p.y-b.y)>10||Math.abs(p.a-b.a)>.08||Math.abs(p.s-b.s)>.03)moved=true;
}
cv.addEventListener('pointerdown',e=>{if(mode==='title'){e.preventDefault();try{cv.setPointerCapture(e.pointerId)}catch(_){}return topDown(e)}if(mode!=='play')return;e.preventDefault();try{cv.setPointerCapture(e.pointerId)}catch(_){}
  if(ptr.size>=2)return;ptr.set(e.pointerId,pos(e));if(act&&LEVELS[level].hide)act.hidden=true;rebase()});
cv.addEventListener('pointermove',e=>{if(tp.has(e.pointerId)){tp.set(e.pointerId,pos(e));if(hb)topMove();return}if(!ptr.has(e.pointerId))return;ptr.set(e.pointerId,pos(e));if(act&&base)move()});
const up=ok=>e=>{if(tp.delete(e.pointerId)){if(!tp.size)held=null;holdBase();return}if(!ptr.delete(e.pointerId))return;
  // すべての指をはなしたら決定。触れただけ・顔の外のときは、時間内なら続けられる
  if(act&&!ptr.size&&ok&&moved&&onFace(act)<=1.05)place();else rebase()};
cv.addEventListener('pointerup',up(true));cv.addEventListener('pointercancel',up(false));
for(const n of['gesturestart','gesturechange','contextmenu','dblclick'])document.addEventListener(n,e=>e.preventDefault(),{passive:false});
document.addEventListener('touchmove',e=>{if(!e.target.closest?.('#past'))e.preventDefault()},{passive:false});

/* ---------- 描画 ---------- */
function outline(im){const o=9,c=mk(im.width+o*2,im.height+o*2),q=c.getContext('2d');for(let i=0;i<16;i++)q.drawImage(im,o+Math.cos(i/16*TAU)*7,o+Math.sin(i/16*TAU)*7);q.globalCompositeOperation='source-in';q.fillStyle='#fff';q.fillRect(0,0,c.width,c.height);return c}
function drawPart(q,o,k,line,alpha=o.alpha){if(alpha<=0)return;q.save();q.globalAlpha*=alpha;q.translate(o.x*k/K,o.y*k/K);q.rotate(o.a);q.scale(o.s*k,o.s*k);if(line&&o.out)q.drawImage(o.out,-o.out.width/2,-o.out.height/2);q.drawImage(o.p.img,-o.p.w/2,-o.p.h/2);q.restore()}
// 顔キャンバスと同じ縮尺で描く（呼ぶ側で拡大縮小する）
let flat=0; // 平らな顔の濃さ。レベル2以上のゲーム中だけ1になる
function drawFace(q,f,ps,line){q.drawImage(f.base,-FW/2,-FH/2);if(flat>0&&f.flat){q.save();q.globalAlpha*=flat;q.drawImage(f.flat,-FW/2,-FH/2);q.restore()}for(const o of ps)drawPart(q,o,1,line)}
function headAt(x,y,k,ps,rot=0,line=false,sx=1){g.save();g.translate(x,y);g.rotate(rot);g.scale(k*sx,k);if(face||mode==='title')drawFace(g,face||okame,ps,line);g.restore()}
// 動かしているパーツ。rest は残り時間の割合(1→0)
function aim(o,x,rest){
  if(o.hidden)return pointer(x+o.x,o.y);
  cursor(o,x);g.save();g.translate(x,0);drawPart(g,o,K,true,LEVELS[level].fade?clamp(rest,0,1):1);g.restore();
}
// マウスの矢印。先端がパーツの中心
function pointer(x,y){g.save();g.translate(x,y);g.scale(2.6,2.6);g.beginPath();[[0,0],[0,17],[4,13.2],[6.7,19.4],[9.4,18.2],[6.8,12.2],[12.2,12.2]].forEach((q,i)=>i?g.lineTo(...q):g.moveTo(...q));g.closePath();g.lineJoin='round';g.lineWidth=3;g.strokeStyle='#fff';g.stroke();g.fillStyle='#111';g.fill();g.restore()}
function cursor(o,x){
  const r=Math.max(o.p.w,o.p.h)*K*o.s/2+20;g.save();g.translate(x+o.x,o.y);g.strokeStyle='#17407a';g.lineWidth=4;g.setLineDash([10,9]);g.beginPath();g.arc(0,0,r,0,TAU);g.stroke();g.setLineDash([]);
  if(!LEVELS[level].arrow){g.restore();return}
  g.rotate(o.a);g.fillStyle='#17407a';g.beginPath();g.moveTo(0,-r-22);g.lineTo(15,-r+1);g.lineTo(-15,-r+1);g.fill();g.restore(); // ▲はパーツの上の向き
}
// スタート前に見せる、画面の見かた
function guide(x,R){
  const o=parts.find(q=>q.p.key==='nose')||parts[0],s={...o,x:o.hx,y:o.hy,a:Math.sin(clock*1.5)*.35,s:1,hidden:!!LEVELS[level].hide&&clock%3>1.5},r=Math.max(o.p.w,o.p.h)*K/2;
  g.strokeStyle='#ffc93c';g.lineWidth=20;g.beginPath();g.arc(x,0,R-10,0,TAU);g.stroke();
  aim(s,x,1-clock%3/2.6);
  label(LEVELS[level].guide,x,o.hy+r+58);label(`まわりの輪は残り時間（1つ${LEVELS[level].sec}秒）`,x,H/2-62);pad();
}
function label(txt,x,y){g.font='900 25px "Zen Maru Gothic",sans-serif';const w=g.measureText(txt).width+44;g.fillStyle='#17407a';g.beginPath();g.roundRect?g.roundRect(x-w/2,y-25,w,50,25):g.rect(x-w/2,y-25,w,50);g.fill();g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';g.fillText(txt,x,y+1)}
function pad(){
  const x=30,y=-H/2+110,w=W/2-60,h=H-150,m=x+w/2;g.fillStyle='#17407a';g.beginPath();g.roundRect?g.roundRect(x,y,w,h,36):g.rect(x,y,w,h);g.fill();
  g.fillStyle='#ffffff30';for(let j=y+50;j<y+h-20;j+=60)for(let i=x+w/2%60;i<x+w-10;i+=60){g.beginPath();g.arc(i,j,3,0,TAU);g.fill()}
  g.textAlign='center';g.textBaseline='middle';g.fillStyle='#ffc93c';g.font='900 30px "Zen Maru Gothic",sans-serif';g.fillText('レベル'+(level+1),m,y+44);g.fillStyle='#fff';
  if(!ptr.size){g.font='900 34px "Zen Maru Gothic",sans-serif';g.fillText('ここに指を置いて動かす',m,y+h/2-60);g.font='700 27px "Zen Maru Gothic",sans-serif';g.fillText('1本の指で移動',m,y+h/2);g.fillText('2本の指で向きと大きさ',m,y+h/2+44);g.fillText('はなすと決定',m,y+h/2+88)}
  parts.forEach((o,i)=>{g.fillStyle=i<parts.filter(q=>q.fixed).length?'#ffc93c':'#ffffff40';g.beginPath();g.arc(m+(i-2.5)*38,y+h-36,10,0,TAU);g.fill()});
  const q=[...ptr.values()];g.strokeStyle='#ffc93c';g.lineWidth=7;if(q[1]){g.beginPath();g.moveTo(...q[0]);g.lineTo(...q[1]);g.stroke()}for(const [a,b] of q){g.beginPath();g.arc(a,b,54,0,TAU);g.stroke()}
}
const disc=(x,y,r,c)=>{g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,TAU);g.fill()};
const titleParts=home(okame).map((o,i)=>({...o,out:outline(o.p.img),ox:o.x+[-70,60,40,-30,75,-85][i],oy:o.y+[-20,45,-55,60,20,-10][i],oa:[.5,-.35,.25,2.9,-.6,.4][i],s:[1.1,.85,1.2,1,1.25,1.1][i],ph:i*1.3}));
// トップの顔のパーツは、指で動かして遊べる。ox・oy・oa を動かし、ふわふわはその上に足す
const TK=.8/K,topX=()=>W*.27,tp=new Map();let held=null,hb=null;
function holdBase(){hb=held&&tp.size?{m:metric([...tp.values()]),x:held.ox,y:held.oy,a:held.oa,s:held.s,turn:0}:null;if(hb)hb.la=hb.m.a}
function topDown(e){
  if(tp.size>=2)return;tp.set(e.pointerId,pos(e));
  if(!held){const m=metric([...tp.values()]);let bd=1e9;for(const o of titleParts){const d=Math.hypot(topX()+o.x*TK-m.x,20+o.y*TK-m.y);if(d<Math.max(o.p.w,o.p.h)*o.s*.4+(tp.size>1?60:25)&&d<bd){bd=d;held=o}}
    if(held){titleParts.splice(titleParts.indexOf(held),1);titleParts.push(held);Snd.tap()}}
  holdBase();
}
function topMove(){
  const m=metric([...tp.values()]),b=hb,o=held;b.turn+=wrap(m.a-b.la);b.la=m.a;o.oa=b.a+b.turn;o.s=clamp(b.s*m.d/b.m.d,.4,2.4);
  const k=o.s/b.s,c=Math.cos(b.turn)*k,n=Math.sin(b.turn)*k,dx=topX()+b.x*TK-b.m.x,dy=20+b.y*TK-b.m.y; // 指と指の間を中心に回す
  o.ox=(clamp(m.x+dx*c-dy*n,0,W/2-50)-topX())/TK;o.oy=(clamp(m.y+dx*n+dy*c,-H/2+50,H/2-50)-20)/TK;
}
let clock=0;
let bgmNow=-1;
function frame(dt){
  const want=['title','photo','check','intro','ready'].includes(mode)?.9:['count','play'].includes(mode)?.2:0; // ゲーム中は音の手がかりを邪魔しない大きさ
  if(want!==bgmNow&&Snd.bgm(want))bgmNow=want;
  clock+=dt;t+=dt;Snd.tick();
  flat=!level||!face?0:mode==='count'?clamp(t/.6,0,1):mode==='play'?1:mode==='reveal'?clamp(1-(t-1.6)/.25,0,1):0;
  g.setTransform(1,0,0,1,0,0);g.fillStyle='#d9301f';g.fillRect(0,0,cv.width,cv.height);
  g.setTransform(DPR*S,0,0,DPR*S,cv.width/2,cv.height/2);g.fillStyle=wave;g.fillRect(-W/2,-H/2,W,H);
  if(mode==='title'){
    const x=topX();disc(x,20,420,'#fff');titleParts.forEach(o=>{const w=Math.sin(clock*1.6+o.ph);o.x=o.ox+w*5;o.y=o.oy+Math.cos(clock*1.3+o.ph)*6;o.a=o.oa+w*.07});
    headAt(x,20+Math.sin(clock*1.4)*6,.8,titleParts,Math.sin(clock*.9)*.04,true);
  }else if(mode==='check'){
    const x=-W*.14;disc(x,0,420,'#fff');headAt(x,0,.8,parts);
    g.font='900 22px "Zen Maru Gothic",sans-serif';g.textBaseline='middle';
    parts.forEach((o,i)=>{const a=ease((t-.15*i)*3);if(!a)return;const k=.8,px=x+o.p.x*k,py=o.p.y*k,s=o.p.key==='nose'||o.p.key==='mouth'?1:Math.sign(o.p.x),lx=x+s*355,ly=py+(o.p.key==='mouth'?30:o.p.key.startsWith('brow')?-46:o.p.key.startsWith('eye')?26:14);
      g.globalAlpha=a;g.strokeStyle='#d9301f';g.lineWidth=3;g.setLineDash([8,7]);g.beginPath();g.ellipse(px,py,o.p.w*k/2,o.p.h*k/2,0,0,TAU);g.stroke();g.setLineDash([]);
      g.beginPath();g.moveTo(px+s*o.p.w*k/2,py);g.lineTo(lx-s*40,ly);g.stroke();g.fillStyle='#17407a';g.beginPath();g.roundRect?g.roundRect(lx-40,ly-20,80,40,20):g.rect(lx-40,ly-20,80,40);g.fill();g.fillStyle='#fff';g.textAlign='center';g.fillText(o.p.name,lx,ly);g.globalAlpha=1});
  }else if(['intro','ready','count','play'].includes(mode)){
    const e=ease(t/.6),x=mode==='intro'?-W*.14+(cx()+W*.14)*e:cx(),R=Math.min(392,W/4-14);
    disc(x,0,R,'#fff');headAt(x,0,K,[]);
    if(mode==='intro'){
      for(const o of parts){const f=clamp((t-.35)/.7,0,1)**2;g.save();g.translate(x,0);drawPart(g,{...o,x:o.hx+o.ox*f,y:o.hy+o.oy*f,a:o.oa*f,alpha:1-f},K,true);g.restore()}
      if(t>1.2){go('ready');$('begin').hidden=false;say('左を見て、右で動かす','')}
    }else if(mode==='ready')guide(x,R);
    else if(mode==='count'){pad();if(t>1.1){go('play');nextPart()}}
    else{
      if(act){
        left-=dt;const n=Math.ceil(left);if(n<lastSec&&n>0){lastSec=n;if(n<=3)Snd.tick1(n===1)}
        g.strokeStyle=left<2?'#17407a':'#ffc93c';g.lineWidth=20;g.beginPath();g.arc(x,0,R-10,-Math.PI/2,-Math.PI/2+TAU*Math.max(0,left/LEVELS[level].sec));g.stroke();
        aim(act,x,left/LEVELS[level].sec);
        disc(x-R+44,H/2-66,42,'#17407a');g.fillStyle='#fff';g.font='400 46px "Potta One",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(Math.max(1,n),x-R+44,H/2-64);
        if(left<=0)place(true);
      }else if((wait-=dt)<=0)nextPart();
      if(mode==='play')pad();
    }
    rings=rings.filter(r=>(r.t+=dt)<.5);for(const r of rings){g.globalAlpha=1-r.t*2;g.strokeStyle=r.c;g.lineWidth=8;g.beginPath();g.arc(r.x,r.y,30+r.t*160,0,TAU);g.stroke();g.globalAlpha=1}
  }else if(mode==='reveal'){
    const rx=cx()*(1-ease((t-.1)/.9));disc(rx,0,392,'#fff');const open=t>1.6;if(open&&!revealed){revealed=true;verdict=Result.judge(parts);Snd.ta();burst();say('できた！','');saveResult().catch(console.error)}
    const e=open?Math.min(1,(t-1.6)/.25):0;for(const o of parts)o.alpha=e;
    headAt(open?0:rx+Math.sin(t*60)*3,0,K*(open?1+.12*Math.exp(-(t-1.6)*5):1),parts);
    if(t>4){go('dance');say('','');Snd.play();shown=-1;$('next').hidden=true;$('score').textContent=0;$('talk').style.visibility='hidden';$('who').textContent=verdict.who+'より';$('line').textContent=verdict.line;$('detail').textContent=verdict.detail;$('result').hidden=false}
  }else if(mode==='dance')dance();
  if(confetti.length){for(const c of confetti){c.y+=c.v*dt;c.x+=Math.sin(clock*2+c.r)*30*dt;if(c.y>H/2+20){c.y=-H/2-20;c.x=rand(-W/2,W/2)}g.save();g.translate(c.x,c.y);g.rotate(clock*c.w+c.r);g.scale(1,Math.cos(clock*3+c.r));g.fillStyle=c.c;g.fillRect(-9,-6,18,12);g.restore()}}
}
function burst(){confetti=Array.from({length:70},()=>({x:rand(-W/2,W/2),y:rand(-H*1.4,-H/2),v:rand(90,220),r:rand(0,6),w:rand(-2,2),c:['#ffc93c','#fff','#17407a','#ff8f86'][Math.random()*4|0]}))}
function dance(){
  const hk=570/face.hh,u=570/3/100,b=t*Snd.BPM/60,bar=Math.floor(b/8)%4,q=b%8,pop=ease(t*2.2),mx=W*.19*ease(t*1.4); // 左に点数を出すので、右寄りで踊る
  const hop=Math.abs(Math.sin(Math.PI*b)),side=Math.sin(Math.PI*b/2),foot=H/2-58;
  let x=side*26,y=-hop*22,tilt=side*.09,a=1+.7*Math.sin(Math.PI*b),c=1-.7*Math.sin(Math.PI*b),sx=1;
  if(bar===1){a=c=2.1+.5*Math.sin(TAU*b/2);y=-hop*40;tilt=side*.05}                       // ばんざい
  if(bar===2){x=Math.sin(Math.PI*b/4)*110;tilt=Math.sin(Math.PI*b/4)*.13;a=side>0?2.3:.5;c=side>0?.5:2.3}  // 横に歩く
  if(bar===3){sx=q<4?Math.cos(Math.PI*b/2):1;if(Math.abs(sx)<.06)sx=.06;a=c=1.5+.6*side;y=-hop*(q<4?14:46)}  // くるりと回る
  x+=mx;disc(mx,-20,410,'#ffc93c');
  g.fillStyle='#a81c12';g.beginPath();g.ellipse(0,foot+34,W,70,0,0,TAU);g.fill();g.fillStyle='#00000030';g.beginPath();g.ellipse(x,foot+4,150-hop*30,17,0,0,TAU);g.fill();
  g.save();g.translate(x,foot+y);g.scale(sx,1);
  const sq=1-.05*(1-hop),neck=-100*u*sq*pop;
  g.save();g.translate(0,neck);g.scale(u*pop,u*sq*pop);g.lineCap='round';g.lineJoin='round';Bodies[body].d(g,a,c,Math.sin(Math.PI*b));g.restore();
  g.translate(0,neck+5);g.rotate(tilt);g.translate(0,-285);headAt(0,0,hk,parts);g.restore();
  const n=Math.round(verdict.score*clamp((t-.7)/1.5,0,1));
  if(n!==shown){if(n>>3!==shown>>3&&n)Snd.score(n>>3);shown=n;$('score').textContent=n}
  if(t>2.5&&$('talk').style.visibility==='hidden'){$('talk').style.visibility='visible';Snd.drop()}
  if(t>3.2&&$('next').hidden)$('next').hidden=false;
}

let prev=0;
const portrait=matchMedia('(orientation:portrait)');
function loop(n){const dt=Math.min(.1,(n-prev)/1000||0);prev=n;if(!portrait.matches)frame(dt);requestAnimationFrame(loop)}
addEventListener('resize',fit);document.addEventListener('visibilitychange',()=>{if(document.hidden)Snd.pause();else Snd.init()});
// ブラウザの決まりで、音は最初のタップのあとから鳴る
for(const n of['touchend','pointerup'])addEventListener(n,()=>Snd.init(),true);
addEventListener('click',e=>{Snd.init();const b=e.target.closest?.('button');if(b||!['count','play','reveal','dance'].includes(mode))Snd.tap(b?.classList.contains('main'))},true);
fit();makeWave();show('title');document.fonts?.ready.then(()=>{});requestAnimationFrame(loop);
window.__game={titleParts,topX,TK,get W(){return W},get mode(){return mode},get parts(){return parts},get S(){return S},get act(){return act},angleStep,sizeStep,setBody:i=>body=i,frame};
}
