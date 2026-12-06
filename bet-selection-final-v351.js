(()=>{
  if(window.__betSelectionFinalV351)return;
  window.__betSelectionFinalV351=true;

  const el=id=>document.getElementById(id);
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const keyNums=arr=>(arr||[]).map(Number).filter(Number.isFinite).sort((a,b)=>a-b).join('-');
  const combos=(arr,n)=>{const out=[];const rec=(st,p)=>{if(p.length===n){out.push(p);return}for(let i=st;i<arr.length;i++)rec(i+1,[...p,arr[i]])};rec(0,[]);return out};
  const winOrder=rows=>[...rows].sort((x,y)=>(Number(y?.winP)||0)-(Number(x?.winP)||0)||(Number(y?.score)||0)-(Number(x?.score)||0)||(+x?.no||999)-(+y?.no||999));
  const topWin6=()=>{try{return Array.isArray(evaluated)?winOrder(evaluated).slice(0,6):[]}catch(_){return[]}};
  const candidatePool8=()=>{try{
    if(!Array.isArray(evaluated))return[];
    const win=winOrder(evaluated),base=win.slice(0,6),seen=new Set(base.map(h=>+h.no));
    const place=[...evaluated].sort((x,y)=>(Number(x?.placeProbabilityRankV337)||999)-(Number(y?.placeProbabilityRankV337)||999)||(Number(y?.place)||0)-(Number(x?.place)||0)||(Number(y?.placeModelScoreV337)||0)-(Number(x?.placeModelScoreV337)||0)||(+x?.no||999)-(+y?.no||999));
    for(const h of place){if(base.length>=8)break;const no=+h?.no;if(!Number.isFinite(no)||seen.has(no))continue;base.push(h);seen.add(no)}
    return base;
  }catch(_){return[]}};
  // 検証専用：1着率上位の採用頭数だけを変え、残りを3着内率順で補完する。
  // 実際の候補8頭・買い目には使用せず、比較用データだけを保存する。
  const candidatePoolVariant=winCount=>{try{
    if(!Array.isArray(evaluated))return[];
    const base=winOrder(evaluated).slice(0,winCount),seen=new Set(base.map(h=>+h.no));
    const place=[...evaluated].sort((x,y)=>(Number(x?.placeProbabilityRankV337)||999)-(Number(y?.placeProbabilityRankV337)||999)||(Number(y?.place)||0)-(Number(x?.place)||0)||(Number(y?.placeModelScoreV337)||0)-(Number(x?.placeModelScoreV337)||0)||(+x?.no||999)-(+y?.no||999));
    for(const h of place){if(base.length>=8)break;const no=+h?.no;if(!Number.isFinite(no)||seen.has(no))continue;base.push(h);seen.add(no)}
    return base;
  }catch(_){return[]}};
  const hs=()=>candidatePool8();
  const trioOdds=c=>{try{const o=Number(trioOddsFor(c));return Number.isFinite(o)&&o>0?o:null}catch(_){return null}};

  function shape(){
    const a0=topWin6();if(a0.length<3)return {strong:false,chaos:false,severe:false};
    const a=[...a0].sort((x,y)=>(Number(y?.winP)||0)-(Number(x?.winP)||0)||(Number(y?.score)||0)-(Number(x?.score)||0)||(+x?.no||999)-(+y?.no||999));
    const s1=+a[0].score||0,s2=+a[1].score||0,s3=+a[2].score||0,s6=+a[a.length-1].score||0;
    const p1=+a[0].winP||0,p3=+a[2].winP||0;
    const g12=s1-s2,g13=s1-s3,spread=s1-s6;
    const close5=a.filter(h=>s1-(+h.score||0)<=5).length;
    const close7=a.filter(h=>s1-(+h.score||0)<=7).length;
    const strong=(p1>=62&&(g12>=2.8||g13>=5))||(p1>=68&&g13>=3.5)||(g12>=5&&p1>=56);
    const severe=(close5>=5&&spread<=6.5&&p1<58)||(close7>=6&&spread<=7.5&&p1<55&&g12<3);
    const chaos=severe||(close5>=4&&spread<=7&&p1<58&&g12<3.2)||(g12<2.5&&g13<4.5&&p1<54&&p3>=38);
    return {strong,chaos,severe};
  }

  function budget(){
    const raw=String(el('budget')?.value||'').trim();
    const fixed=raw!==''&&Number(raw)>0;
    return {fixed,cap:fixed?Math.max(100,Math.floor(Number(raw)/100)*100):null};
  }

  function decide(){
    const b=budget(),s=shape();
    if(!b.fixed){if(s.severe)return {mode:'wide',cap:500};if(s.strong)return {mode:'axis',cap:800};return {mode:'form',cap:s.chaos?900:800}}
    if(s.strong)return {mode:'axis',cap:b.cap};
    if(s.severe&&b.cap<=800)return {mode:'wide',cap:b.cap};
    if(s.chaos&&b.cap<=700)return {mode:'wide',cap:b.cap};
    return {mode:'form',cap:b.cap};
  }

  function item(c,a,cap){
    const rm=new Map(a.map((h,i)=>[+h.no,i]));
    const r=c.map(h=>rm.get(+h.no)??99).sort((x,y)=>x-y);
    const o=trioOdds(c);
    // 3連複は3頭それぞれの「3着内率」を組み合わせ評価の主軸にする。
    // 欠損値は除外し、取得できた馬の幾何平均から3頭分へ正規化する。
    const placeValues=c.map(h=>Number(h?.place)).filter(v=>Number.isFinite(v)&&v>0);
    const placeJoint=placeValues.length?Math.pow(placeValues.reduce((p,v)=>p*(v/100),1),3/placeValues.length):0;
    const ai=c.reduce((s,h)=>s+(+h.score||0),0);
    const rankSum=r.reduce((s,v)=>s+v,0);
    const market=o?clamp(Math.log10(Math.max(1,o))*5,0,12):0;
    const profitBias=o?clamp(((o*100-cap)/Math.max(100,cap))*18,-20,18):0;
    const placeScore=placeJoint*520,aiScore=ai*.48,rankPenalty=rankSum*2.2;
    const score=placeScore+aiScore-rankPenalty+market+profitBias;
    return {c,r,o,key:keyNums(c.map(h=>h.no)),score,components:{
      place_joint_probability:placeJoint,place_score:placeScore,ai_score:aiScore,
      rank_sum:rankSum,rank_penalty:-rankPenalty,market_score:market,
      profit_bias:profitBias,total:score
    }};
  }

  function scenarioOrder(pool){
    const groups={
      both:pool.filter(x=>x.r.includes(0)&&x.r.includes(1)),
      onlyA:pool.filter(x=>x.r.includes(0)&&!x.r.includes(1)),
      onlyB:pool.filter(x=>!x.r.includes(0)&&x.r.includes(1)),
      neither:pool.filter(x=>!x.r.includes(0)&&!x.r.includes(1))
    };
    Object.values(groups).forEach(g=>g.sort((a,b)=>b.score-a.score));
    const out=[],seen=new Set(),covered=new Map();
    const add=x=>{if(!x||seen.has(x.key))return;seen.add(x.key);out.push(x);x.r.forEach(v=>covered.set(v,(covered.get(v)||0)+1))};

    add(groups.both[0]);
    add(groups.onlyA[0]);
    add(groups.onlyB[0]);
    add(groups.neither[0]);

    // 中心2頭を含まない「本線＋押さえ＋3着内補完」の組み合わせも
    // 1点は独立して比較対象に残す。上位2頭への偏りを抑える選定枠であり、
    // 各馬の確率・評価値や通常の組み合わせスコアは変更しない。
    const roleMix=pool.filter(x=>
      !x.r.some(v=>v<=1) &&
      x.r.some(v=>v===2||v===3) &&
      x.r.some(v=>v===4||v===5) &&
      x.r.some(v=>v===6||v===7)
    ).sort((a,b)=>b.score-a.score);
    add(roleMix[0]);

    while(out.length<pool.length){
      const remaining=pool.filter(x=>!seen.has(x.key));
      if(!remaining.length)break;
      const bonus=x=>x.r.reduce((s,v)=>{
        const count=covered.get(v)||0;
        return s+(count===0?45:count===1?10:0);
      },0);
      remaining.sort((a,b)=>(b.score+bonus(b))-(a.score+bonus(a)));
      add(remaining[0]);
    }
    return out;
  }

  function metrics(items,stakes,total){
    let red=0,deficit=0,worst=0;
    for(let i=0;i<items.length;i++){
      const o=+items[i].o||0;if(!o)continue;
      const d=Math.max(0,total-o*(+stakes[i]||0));
      if(d>0){red++;deficit+=d;worst=Math.max(worst,d)}
    }
    return {red,deficit,worst};
  }

  function allocate(items,cap){
    const st=new Array(items.length).fill(100);
    let total=items.length*100;
    if(total>=cap)return {st,total};
    const maxStake=300;
    let guard=0;
    while(total+100<=cap&&guard++<200){
      const now=metrics(items,st,total),opts=[];
      for(let i=0;i<items.length;i++){
        if(st[i]>=maxStake)continue;
        const next=st.slice();next[i]+=100;
        const m=metrics(items,next,total+100);
        opts.push({i,m,score:items[i].score,stake:st[i]});
      }
      if(!opts.length)break;
      opts.sort((a,b)=>a.m.red-b.m.red||a.m.worst-b.m.worst||a.m.deficit-b.m.deficit||a.stake-b.stake||b.score-a.score||a.i-b.i);
      const best=opts[0];
      if(best.m.red>now.red)break;
      st[best.i]+=100;total+=100;
    }
    return {st,total};
  }

  function serialize(x){return {
    numbers:x.c.map(h=>+h.no).sort((a,b)=>a-b),odds:x.o||null,
    score:Number.isFinite(x.score)?+x.score.toFixed(6):null,
    score_components:x.components||null,rank_positions:x.r||[]
  }}

  function generateForm(){
    try{if(typeof evalAll==='function')evalAll()}catch(_){}
    const a=hs();if(a.length<3)return [];
    const d=decide();
    if(d.mode!=='form')return null;
    const betRows=[...a].sort((x,y)=>(Number(y?.winP)||0)-(Number(x?.winP)||0)||(Number(y?.score)||0)-(Number(x?.score)||0)||(+x?.no||999)-(+y?.no||999));

    const pool=combos(betRows,3).map(c=>item(c,betRows,d.cap));
    const ordered=scenarioOrder(pool);
    const buyCount=Math.min(ordered.length,Math.max(1,Math.floor(d.cap/100)));
    const selected=ordered.slice(0,buyCount);
    const alloc=allocate(selected,d.cap);
    const scoreRank=new Map([...pool].sort((x,y)=>y.score-x.score||x.key.localeCompare(y.key)).map((x,i)=>[x.key,i+1]));
    const roleNames=['中心','中心','本線','本線','押さえ','押さえ','3着内補完','3着内補完'];
    const winRank=new Map(winOrder(evaluated||[]).map((h,i)=>[+h.no,i+1]));
    const placeRank=new Map([...(Array.isArray(evaluated)?evaluated:[])].sort((x,y)=>
      (Number(x?.placeProbabilityRankV337)||999)-(Number(y?.placeProbabilityRankV337)||999)||
      (Number(y?.place)||0)-(Number(x?.place)||0)||
      (Number(y?.placeModelScoreV337)||0)-(Number(x?.placeModelScoreV337)||0)||
      (+x?.no||999)-(+y?.no||999)
    ).map((h,i)=>[+h.no,i+1]));
    const candidateHorses=a.map((h,i)=>({
      no:+h.no,name:String(h.name||''),role:roleNames[i]||'候補',
      pool_order:i+1,win_rank:winRank.get(+h.no)||null,
      place_rank:placeRank.get(+h.no)||null,
      ai_score:Number.isFinite(+h.score)?+h.score:null,
      win_probability:Number.isFinite(+h.winP)?+h.winP:null,
      place_probability:Number.isFinite(+h.place)?+h.place:null
    }));
    const selectedKeys=new Set(selected.map(x=>x.key));
    // 5+3 / 7+1 はシャドー比較のみ。現在の買い目生成結果は変更しない。
    const shadowModels=[{id:'5+3',winCount:5},{id:'7+1',winCount:7}].map(model=>{
      const shadowHorses=candidatePoolVariant(model.winCount);
      const shadowRows=[...shadowHorses].sort((x,y)=>(Number(y?.winP)||0)-(Number(x?.winP)||0)||(Number(y?.score)||0)-(Number(x?.score)||0)||(+x?.no||999)-(+y?.no||999));
      const shadowPool=combos(shadowRows,3).map(c=>item(c,shadowRows,d.cap));
      const shadowOrdered=scenarioOrder(shadowPool);
      const shadowBuyCount=Math.min(shadowOrdered.length,Math.max(1,Math.floor(d.cap/100)));
      const shadowSelected=shadowOrdered.slice(0,shadowBuyCount);
      const shadowAlloc=allocate(shadowSelected,d.cap);
      const shadowScoreRank=new Map([...shadowPool].sort((x,y)=>y.score-x.score||x.key.localeCompare(y.key)).map((x,i)=>[x.key,i+1]));
      return {
        model:model.id,
        candidate_horses:shadowHorses.map((h,i)=>({
          no:+h.no,name:String(h.name||''),pool_order:i+1,
          win_rank:winRank.get(+h.no)||null,place_rank:placeRank.get(+h.no)||null,
          ai_score:Number.isFinite(+h.score)?+h.score:null,
          win_probability:Number.isFinite(+h.winP)?+h.winP:null,
          place_probability:Number.isFinite(+h.place)?+h.place:null
        })),
        combination_count:shadowPool.length,
        odds_available_count:shadowPool.filter(x=>x.o).length,
        selected_count:shadowSelected.length,
        selected_tickets:shadowSelected.map((x,i)=>({
          ...serialize(x),selection_order:i+1,score_rank:shadowScoreRank.get(x.key)||null,
          stake:shadowAlloc.st[i]||100
        }))
      };
    });
    // 検証専用：同じ8頭候補・同じ56通りを、1,000円/2,000円で別々に再選定する。
    // 実際の予算・買い目・配分には一切反映しない。
    const budgetComparisons=[1000,2000].map(shadowCap=>{
      const shadowPool=combos(betRows,3).map(c=>item(c,betRows,shadowCap));
      const shadowOrdered=scenarioOrder(shadowPool);
      const shadowBuyCount=Math.min(shadowOrdered.length,Math.max(1,Math.floor(shadowCap/100)));
      const shadowSelected=shadowOrdered.slice(0,shadowBuyCount);
      const shadowAlloc=allocate(shadowSelected,shadowCap);
      const shadowScoreRank=new Map([...shadowPool].sort((x,y)=>y.score-x.score||x.key.localeCompare(y.key)).map((x,i)=>[x.key,i+1]));
      const selectedMap=new Map(shadowSelected.map((x,i)=>[x.key,i]));
      return {
        budget_yen:shadowCap,
        combination_count:shadowPool.length,
        odds_available_count:shadowPool.filter(x=>x.o).length,
        selected_count:shadowSelected.length,
        allocated_yen:shadowAlloc.total,
        combinations:shadowOrdered.map((x,i)=>({
          ...serialize(x),selection_order:i+1,
          score_rank:shadowScoreRank.get(x.key)||null,
          selected:selectedMap.has(x.key),
          stake:selectedMap.has(x.key)?(shadowAlloc.st[selectedMap.get(x.key)]||100):0
        }))
      };
    });
    const diagnostics={
      version:'bet-selection-diagnostics-v3',
      budget_comparisons:budgetComparisons,
      shadow_models:shadowModels,
      race_key:typeof raceKey==='function'?raceKey():null,
      candidate_pool_model:'1着率上位6頭＋3着内率上位2頭（重複除外）',
      candidate_horses:candidateHorses,
      combination_count:pool.length,
      score_formula:'place_joint_probability*520 + ai_score_sum*0.48 - win_rank_sum*2.2 + market_score + profit_bias',
      budget_cap:d.cap,
      combinations:ordered.map((x,i)=>({
        ...serialize(x),selection_order:i+1,
        score_rank:scoreRank.get(x.key)||null,
        selected:selectedKeys.has(x.key),
        stake:selectedKeys.has(x.key)?(alloc.st[selected.findIndex(y=>y.key===x.key)]||100):0
      })),
      selected_keys:[...selectedKeys]
    };
    const plan={
      type:'3連複フォーメーション',
      candidates:ordered.map(serialize),
      picks:selected.map((x,i)=>({...serialize(x),stake:alloc.st[i]})),
      total:alloc.total,
      candidateCount:ordered.length,
      recommendedCount:selected.length,
      budgetCap:d.cap,
      candidateModel:'1着率上位6頭＋3着内率上位2頭（重複除外）・最大8頭56候補',
      selectionModel:'AI期待度＋実3連複オッズ＋複数シナリオ',
      coverageFirst:true,
      finalBetLogic:'v351',
      diagnostics
    };
    try{lastBetPlan=plan}catch(_){};window.lastBetPlan=plan;
    try{window.dispatchEvent(new CustomEvent('keiba-bet-plan-updated',{detail:plan}))}catch(_){}
    return typeof currentTickets==='function'?currentTickets():plan.picks;
  }

  function install(){
    const old=window.generateTickets;
    if(typeof old!=='function')return false;
    if(old.__betFinalV351)return true;
    const fn=function(...args){
      const d=decide();
      if(d.mode==='form'){
        const out=generateForm();
        if(out!==null)return out;
      }
      return old.apply(this,args);
    };
    try{Object.assign(fn,old)}catch(_){}
    fn.__betFinalV351=true;
    fn.__original=old;
    window.generateTickets=fn;try{generateTickets=fn}catch(_){}
    document.documentElement.dataset.betLogic='v351';
    return true;
  }

  let tries=0;
  const timer=setInterval(()=>{
    tries++;
    install();
    if(tries>=16)clearInterval(timer);
  },120);
  setTimeout(install,360);
  addEventListener('keiba-patches-ready',()=>{setTimeout(install,220);setTimeout(install,520)});
})();