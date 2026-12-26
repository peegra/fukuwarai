// 踊る体 6種類。首の付け根が原点、足先が y=100。頭の高さは300なので 3:1
const Bodies=(()=>{
  const I='#2a1512';
  const R=(g,x,y,w,h,r,f)=>{g.fillStyle=f;g.beginPath();g.roundRect?g.roundRect(x,y,w,h,r):g.rect(x,y,w,h);g.fill()};
  const E=(g,x,y,a,b,f)=>{g.fillStyle=f;g.beginPath();g.ellipse(x,y,a,b,0,0,7);g.fill()};
  const S=(g,f,...p)=>{g.fillStyle=f;g.beginPath();p.forEach((q,i)=>i?g.lineTo(...q):g.moveTo(...q));g.closePath();g.fill()};
  const SK='#f6c9a4';
  // 腕: 肩から回して描く。draw は腕先がy+方向
  const arm=(g,s,a,draw,x=34,y=16)=>{g.save();g.translate(s*x,y);g.scale(s,1);g.rotate(-a);draw(g);g.restore()};
  const legs=(g,m,col,foot,x=17,top=62)=>{for(const s of[-1,1]){const up=Math.max(0,s*m)*13;R(g,s*x-8,top,16,36-up,7,col);E(g,s*(x+3),96-up,13,6,foot)}};
  const fan=(g,f)=>{g.save();g.translate(0,54);g.rotate(-.5);g.beginPath();g.moveTo(0,0);g.arc(0,0,38,.35,2.4);g.closePath();g.fillStyle=f;g.fill();g.strokeStyle='#fff';g.lineWidth=2;for(let i=0;i<=5;i++){const t=.35+i*.41;g.beginPath();g.moveTo(0,0);g.lineTo(38*Math.cos(t),38*Math.sin(t));g.stroke()}g.restore()};
  const V=(g,c,w=15)=>{S(g,'#fff',[-w,-6],[w,-6],[0,34]);g.strokeStyle=c;g.lineWidth=5;g.beginPath();g.moveTo(-w,-6);g.lineTo(3,36);g.moveTo(w,-6);g.lineTo(-3,36);g.stroke()};
  const L=[
    {name:'紋付袴',d(g,a,b,m){
      const sl=f=>q=>{S(q,'#26211f',[-8,-8],[12,-8],[22,44],[-14,48]);E(q,3,50,8,8,SK);if(f)fan(q,'#d9301f')};
      arm(g,-1,a,sl(0));for(const s of[-1,1]){const up=Math.max(0,s*m)*9;S(g,'#8a8f98',[0,50],[s*34,50],[s*48,95-up],[s*4,95-up]);g.strokeStyle='#5f646d';g.lineWidth=2.4;for(const t of[.3,.55,.8]){g.beginPath();g.moveTo(s*34*t,52);g.lineTo(s*(4+44*t),95-up);g.stroke()}E(g,s*25,97-up,13,5,'#fff')}
      S(g,'#26211f',[-38,4],[38,4],[44,72],[16,72],[7,-6],[-7,-6],[-16,72],[-44,72]);S(g,'#fff',[-13,-6],[13,-6],[6,46],[-6,46]);V(g,'#cfd2d6',12);
      for(const s of[-1,1])E(g,s*27,22,5,5,'#fff');E(g,0,52,8,8,'#fff');R(g,-3,54,6,16,3,'#fff');arm(g,1,b,sl(1))}},
    {name:'振袖',d(g,a,b,m){
      const fl=(q,x,y,r)=>{for(let i=0;i<5;i++){const t=i*1.257;E(q,x+Math.cos(t)*r,y+Math.sin(t)*r,r*.8,r*.8,'#fff')}E(q,x,y,r*.6,r*.6,'#ffc93c')};
      const sl=q=>{S(q,'#e0568c',[-8,-8],[12,-8],[17,40],[40,84],[4,88],[-12,44]);S(q,'#fff',[36,76],[40,84],[4,88],[3,80]);fl(q,16,62,5);E(q,2,46,8,8,SK)};
      arm(g,-1,a,sl);S(g,'#e0568c',[-34,0],[34,0],[30+m*3,95],[-30+m*3,95]);S(g,'#b93a6d',[0,55],[31+m*3,95],[10+m*3,95]);fl(g,-15,80,6);fl(g,17,72,4.5);E(g,-12,97,11,5,'#fff');E(g,12,97,11,5,'#fff');
      V(g,'#ffc93c');R(g,-35,32,70,23,3,'#ffc93c');R(g,-35,41,70,5,0,'#17a398');E(g,0,43.5,6,6,'#d9301f');arm(g,1,b,sl)}},
    {name:'はっぴ',d(g,a,b,m){
      const sl=f=>q=>{R(q,-4,20,14,32,7,SK);S(q,'#1f57a8',[-8,-8],[12,-8],[18,28],[-12,30]);S(q,'#fff',[17,20],[18,28],[-12,30],[-11,22]);E(q,3,52,8,8,SK);if(f){R(q,1,52,5,24,2,'#c69252');E(q,3,86,20,19,'#fff');q.save();q.translate(3,86);q.scale(1,-1);q.fillStyle='#d9301f';q.font='900 22px "Zen Maru Gothic",sans-serif';q.textAlign='center';q.textBaseline='middle';q.fillText('祝',0,1);q.restore()}};
      arm(g,-1,a,sl(0));legs(g,m,SK,I,17,58);R(g,-29,52,58,20,6,'#fff');S(g,'#1f57a8',[-36,0],[36,0],[40,62],[-40,62]);
      for(let x=-38;x<38;x+=19)S(g,'#fff',[x,60],[x+9.5,49],[x+19,60]);V(g,'#fff');S(g,'#d9301f',[-15,-6],[-8,-6],[6,60],[-2,60]);S(g,'#d9301f',[15,-6],[8,-6],[-6,60],[2,60]);R(g,-38,36,76,8,2,'#fff');arm(g,1,b,sl(1))}},
    {name:'だるま',d(g,a,b,m){
      const sl=q=>{R(q,-7,-6,14,40,7,'#c2281a');E(q,0,38,10,10,'#fff')};legs(g,m,'#c2281a','#fff',20,72);arm(g,-1,a,sl,50,30);
      E(g,0,40,60,48,'#d9301f');g.save();g.beginPath();g.ellipse(0,40,60,48,0,0,7);g.clip();E(g,18,58,60,46,'#e8483a');g.strokeStyle='#ffc93c';g.lineWidth=5;for(const s of[-1,1])for(const t of[0,1,2]){g.beginPath();g.arc(s*66,44,20+t*11,0,7);g.stroke()}g.restore();
      g.strokeStyle='#ffc93c';g.lineWidth=4;g.beginPath();g.ellipse(0,40,58,46,0,0,7);g.stroke();E(g,0,55,20,20,'#fff');g.fillStyle=I;g.font='900 27px "Potta One",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('福',0,56);arm(g,1,b,sl,50,30)}},
    {name:'鏡餅',d(g,a,b,m){
      const sl=q=>{R(q,-6,-6,12,38,6,'#fff');E(q,0,36,10,10,'#fff')};legs(g,m,'#f2e6d8','#d9301f',18,76);arm(g,-1,a,sl,48,24);
      for(const s of[-1,1]){S(g,'#2f8f4e',[s*10,2],[s*62,-6],[s*74,10],[s*20,18])}
      E(g,0,62,68,24,'#e9dccd');E(g,0,58,68,24,'#fffaf2');E(g,0,30,52,22,'#e9dccd');E(g,0,26,52,22,'#fffaf2');
      S(g,'#fff',[-13,36],[13,36],[17,62],[8,70],[15,84],[-15,84],[-8,70],[-17,62]);S(g,'#d9301f',[-13,36],[-5,36],[-5,62],[-13,64]);S(g,'#d9301f',[13,36],[5,36],[5,62],[13,64]);arm(g,1,b,sl,48,24)}},
    {name:'サッカー',d(g,a,b,m){
      const C='#45aee8',D='#2c8fc9',K='#14161a';
      const sl=q=>{R(q,-4,16,14,34,7,SK);S(q,C,[-9,-8],[12,-8],[17,24],[-11,26]);S(q,K,[16,18],[17,24],[-11,26],[-10.5,20]);E(q,3,51,8,8,SK)};
      arm(g,-1,a,sl);
      for(const s of[-1,1]){const up=Math.max(0,s*m)*13,x=s*17;R(g,x-7,58,14,26-up,5,SK);R(g,x-8,74-up,16,20,5,C);R(g,x-8,76-up,16,4,0,K);E(g,s*20,96-up,14,6,K);R(g,s*20-10,98-up,20,3,1,'#fff')}
      S(g,K,[-30,50],[30,50],[36,78],[4,78],[0,68],[-4,78],[-36,78]);S(g,'#fff',[-32,54],[-29,54],[-34,78],[-36,78]);S(g,'#fff',[32,54],[29,54],[34,78],[36,78]);
      S(g,C,[-36,0],[36,0],[33,60],[-33,60]);S(g,D,[14,0],[36,0],[33,60],[20,60]);
      S(g,K,[-15,-6],[15,-6],[0,17]);S(g,SK,[-10,-8],[10,-8],[0,10]);
      g.fillStyle='#fff';g.font='900 26px "Potta One",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('風呂',0,38);
      arm(g,1,b,sl);
      // 足もとではずむボール
      const y=88-Math.abs(m)*34;E(g,-66,y,12,12,'#fff');g.strokeStyle=K;g.lineWidth=2;g.beginPath();g.arc(-66,y,12,0,7);g.stroke();
      const P=(x,y,r,t)=>S(g,K,...[0,1,2,3,4].map(i=>[x+r*Math.sin(t+i*1.257),y-r*Math.cos(t+i*1.257)]));P(-66,y,4.6,m);for(let i=0;i<5;i++){const t=m+i*1.257+.628;E(g,-66+Math.sin(t)*9.4,y-Math.cos(t)*9.4,2,2,K)}}}
  ];
  return L;
})();
