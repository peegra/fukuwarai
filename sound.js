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
  const don=(at,v=.8)=>{note(150,at,.32,v,'sine',58);noise(at,.05,v*.4,900)};
  const kane=(at,v=.09)=>{note(2637,at,.12,v,'square');note(3951,at,.09,v*.6,'square')};
  const now=()=>ac?ac.currentTime:0;
  const BPM=144,E8=60/BPM/2,_=0;
  const mel=[76,_,79,76,74,72,74,_, 76,79,81,79,76,_,_,_, 84,_,81,79,81,79,76,_, 74,76,74,72,69,_,_,_, 72,_,74,76,79,76,74,72, 81,84,81,79,76,_,79,_, 84,81,79,76,74,72,74,76, 72,_,72,_,84,_,_,_];
  const bass=[48,48,45,45,53,45,55,48];
  function sched(){while(t0+step*E8<ac.currentTime+.25){const i=step%64,at=t0+step*E8,b=bass[i>>3];if(mel[i]){const l=mel[(i+1)%64]?E8*.95:E8*1.9;note(hz(mel[i]),at,l,.2,'triangle');note(hz(mel[i]+12)*1.003,at,l,.07,'sine')}
    if(i%2===0)note(hz(b+(i%4?7:0)),at,.22,.2,'triangle');else note(hz(b+16),at,.1,.07,'square');
    if([0,3,4,6].includes(i%8))don(at,i%8?.45:.75);kane(at,i%2?.03:.07);if(i%32===28||i%32===30)noise(at,.12,.3,2400);step++}}
  return{init,tick,
    // 角度の段: 0=水平から10度以内, 1=11〜20度 … 8=81〜90度
    angle:i=>rot&&hold(rot,down(96,i)),size:i=>siz&&hold(siz,down(91,Math.min(i,16))),
    hush(){for(const v of[rot,siz])if(v)v.last=-9},
    grab(){note(520,now(),.09,.3,'sine',900)},miss(){note(190,now(),.14,.25,'sine',120)},drop(){don(now(),.6);note(660,now(),.14,.2)},
    call(){note(784,now(),.1,.26);note(1175,now()+.09,.16,.26)},tick1(hi){note(hi?1318:880,now(),.1,.22)},fly(){for(let i=0;i<6;i++)note(500+i*120,now()+i*.07,.1,.13)},vanish(){note(1400,now(),1.3,.16,'sine',240)},
    roll(d){for(let t=0;t<d;t+=.075)don(now()+t,.15+.35*t/d)},ta(){don(now(),1);noise(now(),.7,.5,5200);[72,76,79,84].forEach(m=>note(hz(m),now(),.6,.13))},
    play(){if(!ac)return;clearInterval(timer);t0=now()+.08;step=0;sched();timer=setInterval(sched,60)},stop(){clearInterval(timer);timer=null},BPM};
})();
