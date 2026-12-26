// 採点とひとこと。コメントを増やすときは、下の配列に足すだけでよい
const Result=(()=>{
  const c01=v=>Math.min(1,Math.max(0,v)),pick=a=>a[Math.random()*a.length|0];
  // 1つのパーツの出来(0〜1)。場所が合っているほど、向きと大きさの点も生きる
  function part(o){
    const dist=Math.hypot(o.x-o.hx,o.y-o.hy),deg=Math.abs(Math.atan2(Math.sin(o.a),Math.cos(o.a)))*180/Math.PI,big=Math.log(o.s);
    const pos=1-c01((dist-15)/245),ang=1-c01((deg-6)/114),siz=1-c01((Math.abs(big)-.05)/.75);
    return{name:o.p.name,dist,deg,big,v:pos*(.5+.35*ang+.15*siz),loss:{far:1-pos,turn:.25*(1-ang)*2,size:.15*(1-siz)*2}};
  }
  const WHO=['通りすがりの門松','こたつのみかん','となりの家の獅子舞','三日目のおせち','初夢に出てきたナス','親戚のおじさん（ほろ酔い）','ポストの年賀状','のびきったおもち'];
  const BANDS=[
    [95,['本人が、焦っています。','うますぎて、笑うところがありません。','免許証の写真は、これでいきましょう。','福笑いなのに、福だけが残りました。']],
    [80,['遠くから見れば、だいたい本人です。','親は気づきます。犬は迷います。','惜しい。でも、惜しい顔です。','この顔で初詣に行っても、二度見で済みます。']],
    [60,['寝起きだと言えば、通ります。','顔としては、合格です。人としては、保留です。','いとこに、こういう人がいた気がします。','証明写真の機械が、もう一度と言っています。']],
    [40,['部品は、そろっています。','顔が、会議中です。まだ結論は出ていません。','お年玉をあげるか、迷う顔です。','鏡が、先に目をそらしました。']],
    [20,['顔の引っ越しが、途中です。','神社で、こういう置物を見ました。','どこを見て話せばいいか、教えてください。','本日の顔は、終了しました。']],
    [0,['これは、地図ですか。','顔は、心で見るものです。','来年に、期待しましょう。来年の、来年に。','パーツは全員、無事です。それだけが救いです。']]
  ];
  const DETAIL={
    far:['NAMEは、帰省中です。','NAMEだけ、別の用事があったようです。','NAMEが、旅に出ました。探さないでください。'],
    flip:['NAMEは、逆立ちで新年を迎えました。','NAMEから見れば、世界のほうが逆です。'],
    turn:['NAMEが、何かに納得していません。','NAMEは、坂道にいるようです。'],
    big:['NAMEだけ、先に正月太りしました。','NAMEの自己主張が、すごいです。'],
    small:['NAMEが、遠慮しています。','NAMEは、奥ゆかしい性格です。']
  };
  function judge(parts){
    const r=parts.map(part),score=Math.round(r.reduce((t,p)=>t+p.v,0)/r.length*100),w=r.reduce((a,b)=>b.v<a.v?b:a),k=Object.entries(w.loss).sort((a,b)=>b[1]-a[1])[0];
    let kind=k[0];if(kind==='turn'&&w.deg>135)kind='flip';if(kind==='size')kind=w.big>0?'big':'small';
    return{score,who:pick(WHO),line:pick(BANDS.find(b=>score>=b[0])[1]),detail:w.v<.85?pick(DETAIL[kind]).replace('NAME',w.name):''};
  }
  return{judge};
})();
