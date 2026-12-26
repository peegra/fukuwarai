// 音はすべてその場で合成する
const Snd=(()=>{
  let ac,out,rot,siz,timer=null,t0=0,step=0;
  const hz=m=>440*2**((m-69)/12);
  // ペンタトニックを上から順に下る。i=0 が一番高い音
  const down=(top,i)=>{const s=[0,2,4,7,9];let o=Math.floor(top/12),k=s.indexOf(top%12)-i;while(k<0){k+=5;o--}return hz(o*12+s[k])};
  function voice(type,vol){const o=ac.createOscillator(),g=ac.createGain();o.type=type;g.gain.value=0;o.connect(g).connect(out);o.start();return{o,g,vol,last:-9,on:false}}
  function init(){if(!ac){const A=window.AudioContext||window.webkitAudioContext;if(!A)return;ac=new A();out=ac.createDynamicsCompressor();out.connect(ac.destination);rot=voice('triangle',.3);siz=voice('sine',.3);const v=ac.createOscillator(),vg=ac.createGain();v.frequency.value=7;vg.gain.value=9;v.connect(vg).connect(siz.o.detune);v.start()}if(ac.state!=='running')ac.resume()}
  function hold(v,f){if(!ac)return;v.o.frequency.setTargetAtTime(f,ac.currentTime,.006);v.g.gain.cancelScheduledValues(ac.currentTime);v.g.gain.setTargetAtTime(v.vol,ac.currentTime,.01);v.last=ac.currentTime;v.on=true}
  function tick(){if(!ac)return;for(const v of[rot,siz])if(v.on&&ac.currentTime-v.last>.13){v.g.gain.setTargetAtTime(0,ac.currentTime,.03);v.on=false}}
  function note(f,at,len,vol,type='triangle',to){if(!ac)return;const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(f,at);if(to)o.frequency.exponentialRampToValueAtTime(to,at+len);g.gain.setValueAtTime(.0001,at);g.gain.linearRampToValueAtTime(vol,at+.008);g.gain.exponentialRampToValueAtTime(.0001,at+len);o.connect(g).connect(out);o.start(at);o.stop(at+len+.02)}
  let nb;function noise(at,len,vol,fq){if(!ac)return;if(!nb){nb=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);const d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=nb;f.type='bandpass';f.frequency.value=fq;g.gain.setValueAtTime(vol,at);g.gain.exponentialRampToValueAtTime(.0001,at+len);s.connect(f).connect(g).connect(out);s.start(at,0,len+.02)}
  // お琴: 弦をはじいた音を計算で作る（Karplus-Strong）。高さごとに1回だけ作って使い回す
  const strings=new Map();
  function string(m){
    if(strings.has(m))return strings.get(m);
    const sr=ac.sampleRate,f=hz(m),b=.36,N=Math.max(8,Math.round(sr/f-b)),len=sr*2.4|0,buf=ac.createBuffer(1,len,sr),d=buf.getChannelData(0),k=10**(-3/(f*2.6*Math.sqrt(262/f)));
    const ex=new Float32Array(N);let l=0;for(let i=0;i<N;i++){l+=.62*(Math.random()*2-1-l);ex[i]=l}
    const c=Math.max(1,Math.round(N*.14));for(let i=0;i<N;i++)d[i]=ex[i]-ex[(i-c+N)%N];
    for(let i=N;i<len;i++)d[i]=k*((1-b)*d[i-N]+b*(i>N?d[i-N-1]:0));
    let mx=0;for(let i=0;i<len;i++)mx=Math.max(mx,Math.abs(d[i]));for(let i=0;i<len;i++)d[i]*=.9/mx*Math.min(1,(len-i)/(sr*.2));
    const o={buf,rate:f/(sr/(N+b))};strings.set(m,o);return o;
  }
  function koto(m,at,vol,dst=out){if(!ac)return;const o=string(m),s=ac.createBufferSource(),v=ac.createGain();s.buffer=o.buf;s.playbackRate.value=o.rate;v.gain.value=vol;s.connect(v).connect(dst);s.start(Math.max(at,ac.currentTime))}
  // 待ち時間の曲。都節（ミ・ファ・ラ・シ・ド）で作ったオリジナル
  const A1=[76,0,0,77,76,0,72,0, 71,0,0,72,71,0,69,0, 65,0,69,0,71,0,72,0, 71,0,0,0,64,0,0,0],
        A2=[76,0,0,77,76,0,72,0, 71,0,72,0,76,0,77,0, 81,0,77,76,0,72,71,0, 69,0,0,0,57,0,0,0],
        B1=[81,0,0,83,81,0,77,0, 76,0,77,76,72,0,0,0, 77,0,76,0,72,71,69,0, 71,0,0,0,76,0,0,0],
        B2=[69,71,72,0,76,0,0,0, 77,76,72,0,71,0,0,0, 65,0,69,71,72,0,71,0, 69,0,0,0,0,0,0,0],
        tune=[...A1,...A2,...B1,...B2],low=[45,52,53,52, 45,52,53,45, 53,45,53,52, 45,52,53,45],QS=.3;
  let bg=null,bt=null,b0=0,bi=0;
  function bgm(vol){
    if(!ac||ac.state!=='running')return false;
    if(!bg){bg=ac.createGain();bg.gain.value=0;bg.connect(out);const dl=ac.createDelay(1),fb=ac.createGain();dl.delayTime.value=.23;fb.gain.value=.22;bg.connect(dl);dl.connect(fb).connect(dl);fb.connect(out)}
    bg.gain.cancelScheduledValues(ac.currentTime);bg.gain.setTargetAtTime(vol,ac.currentTime,vol?.25:.08);
    if(!vol){clearInterval(bt);bt=null}else if(!bt){b0=ac.currentTime+.15;bi=0;bstep();bt=setInterval(bstep,100)}
    return true;
  }
  function bstep(){while(b0+bi*QS<ac.currentTime+.4){const i=bi%128,at=b0+bi*QS,l=low[i>>3];if(tune[i])koto(tune[i],at+Math.random()*.012,i%8?.62:.8,bg);
    if(i%8===0){koto(l,at,.6,bg);koto(l+12,at+.03,.35,bg)}if(i%8===4)koto(l===53?60:l===52?59:64,at,.3,bg);
    if(i===60)[88,84,83,81,77,76,72,71,69].forEach((m,j)=>koto(m,at+j*.055,.4,bg)); // サラリン
    if(i===122)[69,71,72,76,77,81].forEach((m,j)=>koto(m,at+j*.07,.34,bg));bi++}}
  const don=(at,v=.8)=>{note(150,at,.32,v,'sine',58);noise(at,.05,v*.4,900)};
  const kane=(at,v=.09)=>{note(2637,at,.12,v,'square');note(3951,at,.09,v*.6,'square')};
  const now=()=>ac?ac.currentTime:0;
  const BPM=144,E8=60/BPM/2,_=0;
  const mel=[76,_,79,76,74,72,74,_, 76,79,81,79,76,_,_,_, 84,_,81,79,81,79,76,_, 74,76,74,72,69,_,_,_, 72,_,74,76,79,76,74,72, 81,84,81,79,76,_,79,_, 84,81,79,76,74,72,74,76, 72,_,72,_,84,_,_,_];
  const bass=[48,48,45,45,53,45,55,48];
  function sched(){while(t0+step*E8<ac.currentTime+.25){const i=step%64,at=t0+step*E8,b=bass[i>>3];if(mel[i]){const l=mel[(i+1)%64]?E8*.95:E8*1.9;note(hz(mel[i]),at,l,.1,'triangle');koto(mel[i],at,.5);note(hz(mel[i]+12)*1.003,at,l,.07,'sine')}
    if(i%2===0)note(hz(b+(i%4?7:0)),at,.22,.2,'triangle');else note(hz(b+16),at,.1,.07,'square');
    if([0,3,4,6].includes(i%8))don(at,i%8?.45:.75);kane(at,i%2?.03:.07);if(i%32===28||i%32===30)noise(at,.12,.3,2400);step++}}
  return{init,tick,bgm,
    tap(main){if(!ac)return;const t=now()+.005;if(main)[69,76,81].forEach((m,j)=>koto(m,t+j*.045,.55));else koto([76,77,81,83][Math.random()*4|0],t,.45)},
    pause(){ac?.suspend()},score(i){koto([69,71,72,76,77,81,83,84][i%8],now(),.3)},
    // 角度の段: 0=水平から10度以内, 1=11〜20度 … 8=81〜90度
    angle:i=>rot&&hold(rot,down(96,i)),size:i=>siz&&hold(siz,down(91,Math.min(i,16))),
    hush(){for(const v of[rot,siz])if(v)v.last=-9},
    grab(){note(520,now(),.09,.3,'sine',900)},miss(){note(190,now(),.14,.25,'sine',120)},drop(){don(now(),.6);note(660,now(),.14,.2)},
    call(){note(784,now(),.1,.26);note(1175,now()+.09,.16,.26)},tick1(hi){note(hi?1318:880,now(),.1,.22)},fly(){for(let i=0;i<6;i++)note(500+i*120,now()+i*.07,.1,.13)},vanish(){note(1400,now(),1.3,.16,'sine',240)},
    roll(d){for(let t=0;t<d;t+=.075)don(now()+t,.15+.35*t/d)},ta(){don(now(),1);noise(now(),.7,.5,5200);[72,76,79,84].forEach(m=>note(hz(m),now(),.6,.13))},
    play(){if(!ac)return;clearInterval(timer);t0=now()+.08;step=0;sched();timer=setInterval(sched,60)},stop(){clearInterval(timer);timer=null},BPM};
})();
