(()=>{
  if(window.__rankingProbabilitySeparationV337)return;
  window.__rankingProbabilitySeparationV337=true;

  const BAD=/取消|出走取消|競走除外|除外|競走中止|中止|失格/;
  // 1着率は「絶対的な勝ち切る力」。
  // AIを主軸に、現騎手との相性と単勝市場を専用で加味する。
  const AI_WEIGHT=.70, MARKET_WEIGHT=.30, T=5.0;
  const PLACE_MODEL_WEIGHT=.85, PLACE_MARKET_WEIGHT=.15, PLACE_T=6.5;
  const RECENCY=[1,.82,.68,.56,.46];
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const tenth=v=>Math.round(v*10)/10;
  // 近走の着順だけでなく、実際に走ったレース格も3着内率へ反映する。
  // 格そのものを別加点せず、着順評価へ25%だけ混ぜて低級条件の好走と重賞好走を区別する。
  const GRADE={G1:100,G2:94,G3:88,L:82,OP:78,'3勝':72,'2勝':66,'1勝':60,'未勝利':56,'新馬':54};
  const gradeOf=r=>{
    const s=String(r?.grade||r?.race_grade||r?.class_name||r?.race_class||r?.class||r?.race_name||r?.raceName||r?.title||r?.race||'').normalize('NFKC').toUpperCase().replace(/\\s+/g,'');
    if(/G3|GIII|JPN3|JPNIII/.test(s))return'G3';
    if(/G2|GII|JPN2|JPNII(?!I)/.test(s))return'G2';
    if(/G1|GI|JPN1|JPNI(?!I)/.test(s))return'G1';
    if(/リステッド|(^|[^A-Z])L([^A-Z]|$)/.test(s))return'L';
    if(/オープン|OPEN|OP/.test(s))return'OP';
    if(/3勝/.test(s))return'3勝';if(/2勝/.test(s))return'2勝';if(/1勝/.test(s))return'1勝';
    if(/未勝利/.test(s))return'未勝利';if(/新馬/.test(s))return'新馬';return'';
  };
  const gradeScore=r=>GRADE[gradeOf(r)]||68;
  const raceRating=r=>{
    const v=Number(r?.rating??r?.rt??r?.race_rating??r?.horse_rating);
    return Number.isFinite(v)&&v>=70&&v<=130?v:null;
  };
  const performanceStrength=(r,field=16)=>{
    const rank=+r?.rank;if(!Number.isFinite(rank)||rank<=0)return 65;
    const fs=Math.max(2,Number.isFinite(+r?.field_size)&&+r.field_size>=2?+r.field_size:field);
    const pct=(rank-1)/Math.max(1,fs-1);
    const finish=clamp(100-pct*75,25,100);
    const grade=gradeScore(r);
    const rt=raceRating(r);
    const ratingScore=rt==null?68:clamp(50+(rt-90)*2.0,30,100);
    return clamp(finish*.55+grade*.25+ratingScore*.20,25,100);
  };
  const activeRows=arr=>(Array.isArray(arr)?arr:[]).filter(h=>h&&!BAD.test(String(h?.status||h?.result_status||h?.rank_text||'')));

  // AI順位側にも、近走の「実績レース強度」を限定的に反映する。
  // 近走表示値そのものは変更せず、着順×レース格×取得済みレーティングから別軸を作る。
  // 欠損は中立値にし、特定馬名には依存しない。
  function recentRaceStrength(h){
    const src=horseSource(h);
    const hist=(Array.isArray(src?.history)&&src.history.length?src.history:(Array.isArray(src?.jra_history)?src.jra_history:[])).slice(0,5);
    let n=0,d=0;
    hist.forEach((r,i)=>{
      const rank=+r?.rank;
      if(!Number.isFinite(rank)||rank<=0)return;
      const field=Math.max(2,Number.isFinite(+r?.field_size)&&+r.field_size>=2?+r.field_size:16,rank);
      const value=performanceStrength(r,field);
      const w=RECENCY[i]||.4;
      n+=value*w;d+=w;
    });
    return d?clamp(n/d,25,99):65;
  }

  // 同じレースを実際に走った現出走馬同士の直接比較。
  // 特定の馬名を固定せず、履歴に同一レースが存在する組み合わせだけを使う。
  const raceKey=r=>{
    const id=String(r?.race_id||r?.raceId||r?.race_key||'').trim();
    const date=String(r?.date||r?.race_date||r?.raceDate||'').replace(/[^0-9]/g,'');
    const name=String(r?.race_name||r?.raceName||r?.title||'').normalize('NFKC').trim();
    const course=String(r?.course_name||r?.track||r?.venue||'').normalize('NFKC').trim();
    const dist=String(r?.distance||r?.dist||'').replace(/[^0-9]/g,'');
    if(id)return 'id|'+id;
    if(!date)return '';
    if(name)return [date,name,course,dist].join('|');
    if(course&&dist)return [date,course,dist].join('|');
    return '';
  };
  const headToHeadScore=(h,allRows)=>{
    const src=horseSource(h);
    const hist=(Array.isArray(src?.history)&&src.history.length?src.history:(Array.isArray(src?.jra_history)?src.jra_history:[])).slice(0,5);
    const out=[];
    (Array.isArray(allRows)?allRows:[]).forEach(other=>{
      if(other===h)return;
      const oh=horseSource(other);
      const ohist=Array.isArray(oh?.history)&&oh.history.length?oh.history:(Array.isArray(oh?.jra_history)?oh.jra_history:[]);
      hist.forEach(r=>{
        const myRank=+r?.rank;
        if(!Number.isFinite(myRank)||myRank<=0)return;
        const key=raceKey(r);if(!key)return;
        const mate=ohist.find(x=>raceKey(x)===key);
        const oppRank=+mate?.rank;
        if(!Number.isFinite(oppRank)||oppRank<=0)return;
        const field=Math.max(2,Number.isFinite(+r?.field_size)&&+r.field_size>=2?+r.field_size:(Number.isFinite(+mate?.field_size)&&+mate.field_size>=2?+mate.field_size:Math.max(myRank,oppRank,16)));
        const diff=(oppRank-myRank)/Math.max(1,field-1);
        const grade=Math.max(54,gradeScore(r));
        const w=(RECENCY[hist.indexOf(r)]||.4)*(grade/100);
        out.push({score:clamp(50+diff*30,25,75),weight:w});
      });
    });
    if(!out.length)return null;
    const den=out.reduce((s,x)=>s+x.weight,0)||1;
    return clamp(out.reduce((s,x)=>s+x.score*x.weight,0)/den,25,75);
  };

  function marketAdjustment(h){
    const o=Number(h?.winOdds);
    if(!Number.isFinite(o)||o<=1)return 0;
    return clamp(((100/o)-10)*.06,-1.2,1.8);
  }

  // v55本体ではAI指数へ単勝オッズ由来の微補正が入るため、ここで除外する。
  // 以後のAI順位は能力・適性だけ、確率だけが市場を補助情報として使う。
  function separateAiScore(){
    let arr=[];try{arr=Array.isArray(evaluated)?evaluated:[]}catch(_){return []}
    const rows=activeRows(arr);
    rows.forEach(h=>{
      if(h?.rankingProbabilitySeparationV337)return;
      const before=Number(h?.score),adj=0;
      if(Number.isFinite(before)){
        h.scoreBeforeMarketV337=before;
        h.marketScoreAdjustmentV337=0;
        const raceStrength=recentRaceStrength(h);
        // AI順位は能力・適性のみ。単勝市場補正はここでは一切加えない。
        // 実績レース強度は既存AI点を主軸(85%)にした補助評価として維持する。
        h.raceStrengthV337=tenth(raceStrength);
        h.score=tenth(clamp(before*.85+raceStrength*.15,0,100));
        h.aiScoreV337=h.score;
      }
      h.rankingProbabilitySeparationV337=true;
    });
    arr.sort((a,b)=>(Number(b?.score)||0)-(Number(a?.score)||0)||(+a?.no||999)-(+b?.no||999));
    return activeRows(arr);
  }

  function roundToTarget(values,target,maxEach=100){
    const n=values.length;if(!n)return [];
    const sum=values.reduce((s,v)=>s+Math.max(0,Number(v)||0),0);
    const exact=sum>0?values.map(v=>Math.max(0,Number(v)||0)*target/sum):values.map(()=>target/n);
    const targetUnits=Math.round(target*10);
    const units=exact.map(v=>Math.floor(Math.min(maxEach,Math.max(0,v))*10+1e-9));
    let left=targetUnits-units.reduce((s,v)=>s+v,0);
    const order=exact.map((v,i)=>({i,frac:v*10-units[i]})).sort((a,b)=>b.frac-a.frac||a.i-b.i);
    let guard=0;
    while(left>0&&guard++<10000){let moved=false;for(const o of order){if(left<=0)break;if(units[o.i]<maxEach*10){units[o.i]++;left--;moved=true}}if(!moved)break}
    while(left<0&&guard++<20000){let moved=false;for(const o of [...order].reverse()){if(left>=0)break;if(units[o.i]>0){units[o.i]--;left++;moved=true}}if(!moved)break}
    return units.map(u=>tenth(u/10));
  }

  function conditionSurface(value){
    const s=String(value||'').normalize('NFKC').replace(/[\s　]+/g,'');
    if(/ダート|DIRT/i.test(s))return 'ダート';
    if(/芝|TURF/i.test(s))return '芝';
    return '';
  }
  function conditionCourse(value){
    return String(value||'').normalize('NFKC').replace(/競馬場/g,'').replace(/[\s　]+/g,'');
  }
  function conditionDistanceBucket(distance){
    const d=Number(distance)||0;
    return d<=1400?'短距離':d<=1800?'マイル中距離':d<=2200?'中距離':'長距離';
  }
  function conditionRaceKey(row){
    const id=String(row?.race_id||row?.raceId||row?.race_key||'').replace(/\D/g,'');
    if(/^20\d{10}$/.test(id))return 'id|'+id;
    const date=String(row?.date||row?.race_date||row?.raceDate||'').replace(/\D/g,'');
    const course=conditionCourse(row?.course||row?.venue||row?.course_name||row?.track);
    const name=String(row?.race_name||row?.raceName||row?.title||'').normalize('NFKC').replace(/[\s　]+/g,'');
    return date&&course&&name?[date,course,name].join('|'):'';
  }
  function conditionMemoryProfile(h,recentRows=[]){
    const src=horseSource(h);
    const memory=src?.legacyMemory||h?.legacyMemory;
    const learned=Array.isArray(memory?.learnedResults)?memory.learnedResults:[];
    const targetSurface=conditionSurface(document.getElementById('surface')?.value||'');
    const targetVenue=conditionCourse(document.getElementById('venue')?.value||'');
    const targetGoing=String(document.getElementById('going')?.value||'').normalize('NFKC').trim();
    const targetDistance=Number(document.getElementById('distance')?.value||0);
    const recentKeys=new Set((Array.isArray(recentRows)?recentRows:[]).map(conditionRaceKey).filter(Boolean));
    const seen=new Set();
    const rows=learned.filter(x=>{
      if(conditionSurface(x?.surface)!==targetSurface)return false;
      const pos=Number(x?.pos??x?.rank);
      if(!Number.isFinite(pos)||pos<=0)return false;
      const key=conditionRaceKey(x);
      if(key&&(recentKeys.has(key)||seen.has(key)))return false;
      if(key)seen.add(key);
      return true;
    });
    const stat=list=>{
      const positions=list.map(x=>Number(x?.pos??x?.rank)).filter(x=>Number.isFinite(x)&&x>0);
      if(!positions.length)return {bonus:0,rows:[]};
      const avg=positions.reduce((a,b)=>a+b,0)/positions.length;
      const top=positions.filter(x=>x<=3).length/positions.length;
      let bonus=avg<=3?2.5:avg>=8?-1.5:0;
      if(top>=.5)bonus+=1.5;
      return {bonus:bonus*(positions.length/(positions.length+4)),rows:list};
    };
    const course=stat(targetVenue?rows.filter(x=>conditionCourse(x?.course)===targetVenue):[]);
    const going=stat(targetGoing?rows.filter(x=>String(x?.going||'').normalize('NFKC').trim()===targetGoing):[]);
    const distance=stat(targetDistance>0?rows.filter(x=>Number(x?.distance)>0&&conditionDistanceBucket(x.distance)===conditionDistanceBucket(targetDistance)):[]);
    const count=new Set([...course.rows,...going.rows,...distance.rows]).size;
    const bonus=clamp(course.bonus*.40+going.bonus*.25+distance.bonus*.35,-3,3);
    return {bonus,score:65+bonus*5,count,courseCount:course.rows.length,goingCount:going.rows.length,distanceCount:distance.rows.length};
  }
  function winProbabilityBase(h,src,paceAdj){
    const rawRows=Array.isArray(src?.histScores?.rows)?src.histScores.rows:(Array.isArray(src?.history)&&src.history.length?src.history:(Array.isArray(src?.jra_history)?src.jra_history:[]));
    const targetSurface=conditionSurface(document.getElementById('surface')?.value||'');
    const sameSurfaceRows=rawRows.filter(r=>conditionSurface(r?.surface)===targetSurface);
    const memory=conditionMemoryProfile(src,rawRows);
    let sc=null,distanceSc=null;
    if(sameSurfaceRows.length&&typeof scoreLocalHistory==='function'){
      try{sc=scoreLocalHistory(sameSurfaceRows)}catch(_){}
    }
    const targetDistance=Number(document.getElementById('distance')?.value||0);
    const sameSurfaceDistanceRows=sameSurfaceRows.filter(r=>Number(r?.distance)>0&&conditionDistanceBucket(r.distance)===conditionDistanceBucket(targetDistance));
    if(sameSurfaceDistanceRows.length&&typeof scoreLocalHistory==='function'){
      try{distanceSc=scoreLocalHistory(sameSurfaceDistanceRows)}catch(_){}
    }
    const hasDistanceLast3f=sameSurfaceDistanceRows.some(r=>Number.isFinite(Number(r?.last3f))&&Number(r.last3f)>=20&&Number(r.last3f)<=60);
    const original=h?.aiSourceMetricsV57||{};
    const metrics=sc?.available?{...sc,last3f:hasDistanceLast3f?Number(distanceSc?.last3f):null}:original;
    const useConditionMetrics=!!sc?.available;
    const w=typeof weights==='object'&&weights?weights:{};
    const factors=[
      {value:Number(metrics?.speed),weight:Number(w.speed)},
      {value:useConditionMetrics&&hasDistanceLast3f?Number(metrics?.last3f):NaN,weight:Number(w.last3f)},
      {value:Number(h?.blood),weight:Number(w.blood)},
      {value:Number(h?.trainer),weight:Number(w.trainer)},
      {value:Number(h?.condition),weight:Number(w.condition)}
    ];
    if(useConditionMetrics){
      factors.push({value:Number(metrics?.course),weight:Number(w.course)});
      factors.push({value:Number(metrics?.distance),weight:Number(w.distance)});
    }
    const valid=factors.filter(x=>Number.isFinite(x.value)&&Number.isFinite(x.weight)&&x.weight>0);
    const total=valid.reduce((a,x)=>a+x.weight,0);
    const base=total?valid.reduce((a,x)=>a+x.value*x.weight,0)/total:Number(h?.score)||65;
    const quality=Number(h?.quality);
    const qualityFactor=clamp(Number.isFinite(quality)?quality/100:1,.55,1);
    const targetGoing=String(document.getElementById('going')?.value||'').normalize('NFKC').trim();
    const goingRows=sameSurfaceRows.filter(r=>String(r?.going||'').normalize('NFKC').trim()===targetGoing&&Number(r?.rank)>0);
    const goingAdj=goingRows.length?clamp(5-goingRows.reduce((a,r)=>a+Number(r.rank),0)/goingRows.length,-4,4):0;
    return clamp(base*qualityFactor+memory.bonus+goingAdj+paceAdj,0,100);
  }

  function winAiShares(rows,includeJockey=true){
    const scores=rows.map(h=>{
      const src=horseSource(h);
      const style=String(src?.style||h?.style||'');
      const manual=String(document.getElementById('pace')?.value||'自動');
      const pace=manual==='自動'?String(raceMeta?.autoPace||'ミドル'):manual;
      let paceAdj=0;
      if(pace==='ハイ')paceAdj=style==='差'||style==='追'?4:style==='逃'?-3:0;
      if(pace==='スロー')paceAdj=style==='逃'||style==='先'?3:style==='追'?-2:0;
      // 馬場適性は v341 が芝/ダート別・馬場の近さ別に評価し、
      // 馬場補正は winProbabilityBase 内で同surfaceの履歴だけを使って再計算する。
      // ここでは重ねず、既存の70:30配分・騎手補正だけを維持する。
      const goingAdj=0;
      let jockeyAdj=0;
      const jockey=fullHistoryJockeyScore(src);
      if(includeJockey&&Number(src?.jockeyFullHistorySamplesV1)>0)jockeyAdj=(jockey-65)*.10;
      const base=winProbabilityBase(h,src,paceAdj);
      const score=clamp((Number.isFinite(base)?base:65)+paceAdj+goingAdj+jockeyAdj,0,100);
      if(includeJockey){
        h.winAiScoreV337=tenth(score);
        h.winPaceAdjustmentV337=tenth(paceAdj);
        h.winGoingAdjustmentV337=tenth(goingAdj);
        h.winJockeyAdjustmentV337=tenth(jockeyAdj);
      }
      return score;
    });
    const max=scores.length?Math.max(...scores):0;
    const raw=scores.map(s=>Math.exp((s-max)/T)),sum=raw.reduce((a,b)=>a+b,0)||1;
    return raw.map(v=>v/sum);
  }

  function marketShares(rows,ai){
    const raw=rows.map(h=>{const o=Number(h?.winOdds);return Number.isFinite(o)&&o>1?1/o:0});
    const known=raw.reduce((n,v)=>n+(v>0?1:0),0);
    if(known<Math.max(3,Math.ceil(rows.length*.6)))return null;
    const knownRaw=raw.reduce((s,v)=>s+v,0),knownAi=ai.reduce((s,v,i)=>s+(raw[i]>0?v:0),0),scale=knownAi>0?knownRaw/knownAi:1;
    const filled=raw.map((v,i)=>v>0?v:ai[i]*scale),sum=filled.reduce((a,b)=>a+b,0)||1;
    return filled.map(v=>v/sum);
  }

  function horseSource(h){
    try{return (Array.isArray(horses)?horses:[]).find(x=>+x?.no===+h?.no||String(x?.name||'')===String(h?.name||''))||h}catch(_){return h}
  }

  // 騎手相性は着順・出走頭数・複勝圏率・成績のばらつきから算出した実績値をそのまま使う。
  function fullHistoryJockeyScore(h){
    try{
      // 全履歴取得処理が保存した実評価点を最優先で使う。
      // グローバル関数が未定義でも、中立65点へ戻ってしまわないようにする。
      const stored=Number(h?.jockeyFullHistoryScoreV1);
      if(Number.isFinite(stored))return stored;
      const fn=window.jockeyFullHistoryComboScore;
      const v=typeof fn==='function'?Number(fn(h)):65;
      return Number.isFinite(v)?v:65;
    }catch(_){return 65}
  }

  // 3着内率は「勝ち切る強度」と分離し、近走の複勝圏実績・着順の安定度・
  // 評価軸の弱点を使う。取得済みデータだけを参照し、欠損は中立扱いにする。
  // 3着内率は「勝ち切る強度」から明確に分離する。
  // 直近の複勝圏実績・安定度を最優先し、コース/距離/馬場/上がり適性を補助、
  // AI指数は最後の補助情報とする。脚質・展開の専用データは現行データ経路に
  // 安定して存在しないため、未取得を推測値で埋めず今回は加点しない。
  function placeHistory(h){
    const src=horseSource(h);
    const direct=Array.isArray(h?.history)&&h.history.length?h.history:Array.isArray(h?.jra_history)&&h.jra_history.length?h.jra_history:[];
    if(direct.length)return direct.slice(0,5);
    const srcRows=Array.isArray(src?.history)&&src.history.length?src.history:Array.isArray(src?.jra_history)?src.jra_history:[];
    if(srcRows.length)return srcRows.slice(0,5);
    try{
      const pool=Array.isArray(window.horses)?window.horses:[];
      const alt=pool.find(x=>+x?.no===+h?.no||String(x?.name||'')===String(h?.name||''));
      const rows=Array.isArray(alt?.history)&&alt.history.length?alt.history:(Array.isArray(alt?.jra_history)?alt.jra_history:[]);
      return rows.slice(0,5);
    }catch(_){return []}
  }
  function placeProfile(h,allRows,includeJockey=true){
    const src=horseSource(h),history=placeHistory(h);
    const headToHead=headToHeadScore(h,allRows);
    let inMoneyN=0,inMoneyD=0,gradeN=0,gradeD=0;const finishValues=[];
    history.forEach((r,i)=>{
      const rank=+r?.rank;if(!(Number.isFinite(rank)&&rank>0))return;
      const field=Math.max(rank,Number.isFinite(+r?.field_size)&&+r.field_size>=2?+r.field_size:16,2);
      const percentile=(rank-1)/Math.max(1,field-1);
      // 3着内率の主軸は「実際に3着以内へ入ったか」。
      // AI側のレース強度・レーティングはここでは混ぜず、着順事実を優先する。
      // 3着内率では「3着以内なら全部100点」とせず、
      // 1着・2着・3着を段階評価する。安定して上位に来る馬を高く評価する。
      const finishBase=clamp(100-percentile*75,25,100);
      // 格情報が確認できる走だけ、近走の着順評価へ25%反映する。
      // 格が欠損している走は着順評価をそのまま使い、中立点で補完しない。
      const gradeLabel=gradeOf(r),gradeValue=GRADE[gradeLabel];
      const finishWithGrade=Number.isFinite(gradeValue)
        ?clamp(finishBase*.75+gradeValue*.25,25,100)
        :finishBase;
      const finishScore=headToHead===null?finishWithGrade:clamp(finishWithGrade*.80+headToHead*.20,25,100);
      const w=RECENCY[i]||.4;
      if(Number.isFinite(gradeValue)){gradeN+=gradeValue*w;gradeD+=w}
      inMoneyN+=(rank<=3?100:0)*w;inMoneyD+=w;
      finishValues.push({value:finishScore,position:percentile,weight:w,gradeValue:Number.isFinite(gradeValue)?gradeValue:null});
    });
    const inMoney=inMoneyD?inMoneyN/inMoneyD:65;
    let consistency=65;
    if(finishValues.length>=2){
      const wd=finishValues.reduce((s,x)=>s+x.weight,0)||1;
      // 安定度は着順の良し悪し（近走評価）と分離し、頭数差を補正した着順位置の
      // ばらつきだけを評価する。同じ好走点・対戦相手補正を安定度へ重ねない。
      const meanPosition=finishValues.reduce((s,x)=>s+x.position*x.weight,0)/wd;
      const variance=finishValues.reduce((s,x)=>s+x.weight*(x.position-meanPosition)**2,0)/wd;
      consistency=clamp(100-Math.sqrt(variance)*110,35,100);
    }
    const samples=h?.placeModelSamples||{};
    const axisRows=[
      {value:h?.placeModelCourse,valid:Number(samples.course)>0},
      {value:h?.placeModelDistance,valid:Number(samples.distance)>0},
      {value:h?.placeModelGoing,valid:Number(samples.going)>0}
    ].filter(x=>x.valid&&Number.isFinite(Number(x.value)));
    const sourceAxes=axisRows.map(x=>Number(x.value));
    const recentBalance=sourceAxes.length
      ? sourceAxes.reduce((s,v)=>s+v,0)/sourceAxes.length*.60+Math.min(...sourceAxes)*.40
      : 65;
    const memoryProfile=conditionMemoryProfile(src,history);
    const memoryWeight=memoryProfile.count?Math.min(.65,(memoryProfile.count/(memoryProfile.count+5))*.65):0;
    const balance=recentBalance*(1-memoryWeight)+memoryProfile.score*memoryWeight;
    const balanceAvailable=sourceAxes.length>0||memoryProfile.count>0;
    const closing=Number.isFinite(+h?.placeModelLast3f)?+h.placeModelLast3f:((+h?.closingSamples||0)>0&&Number.isFinite(+h.last3f)?+h.last3f:65);
    const closingAvailable=Number(samples.closing)>0||(+h?.closingSamples||0)>0;
    const jockey=fullHistoryJockeyScore(src);
    const jockeyAvailable=Number(src?.jockeyFullHistorySamplesV1)>0;
    const count=finishValues.length;
    const credibility=clamp(count/5,0,1);
    // 履歴が取得できている場合は、3着内実績を中立値へ薄めず主軸にする。
    // これにより「履歴があるのに全馬同じ→AI順位へフォールバック」という経路を防ぐ。
    const finishDen=finishValues.reduce((s,x)=>s+x.weight,0)||1;
    const finishMean=finishValues.length
      ?finishValues.reduce((s,x)=>s+x.value*x.weight,0)/finishDen
      :65;
    // 複勝圏に入った割合だけでなく、1〜5着以下の連続的な着順評価も反映する。
    const recent=history.length?clamp(finishMean*.60+inMoney*.40,25,99):65;
    const stable=history.length?clamp(consistency,35,99):65;
    const recentV=clamp(Number(recent)||65,25,99);
    const stableV=clamp(Number(stable)||65,25,99);
    const balanceV=clamp(Number(balance)||65,25,99);
    const closingV=clamp(Number(closing)||65,25,99);
    const jockeyV=clamp(Number(jockey)||65,25,99);
    // 欠損軸は中立値で埋めず、取得できた軸だけで元の比率を再正規化する。
    const factors=[
      {name:'近走',value:recentV,weight:.40,valid:count>0},
      {name:'安定度',value:stableV,weight:.35,valid:count>=2},
      {name:'コース・距離・馬場',value:balanceV,weight:.10,valid:balanceAvailable},
      {name:'上がり',value:closingV,weight:.05,valid:closingAvailable},
      {name:'騎手相性',value:jockeyV,weight:.10,valid:includeJockey&&jockeyAvailable}
    ].filter(x=>x.valid);
    const factorWeight=factors.reduce((s,x)=>s+x.weight,0);
    const direct=factorWeight
      ?factors.reduce((s,x)=>s+x.value*x.weight,0)/factorWeight
      :65;
    // 診断専用。確率計算の式・係数には影響させない。
    if(includeJockey){
      h.placeModelBreakdownV337={
        historyCount:history.length,rankCount:count,headToHead:headToHead===null?null:tenth(headToHead),
        inMoney:tenth(inMoney),finishMean:tenth(finishMean),recent:tenth(recentV),
        gradeSamples:gradeD?finishValues.filter(x=>Number.isFinite(x.gradeValue)).length:0,
        gradeAverage:gradeD?tenth(gradeN/gradeD):null,
        consistency:tenth(consistency),stable:tenth(stableV),course:Number(samples.course)>0?tenth(h.placeModelCourse):null,
        distance:Number(samples.distance)>0?tenth(h.placeModelDistance):null,going:Number(samples.going)>0?tenth(h.placeModelGoing):null,
        closing:closingAvailable?tenth(closingV):null,jockey:jockeyAvailable?tenth(jockeyV):null,
        effectiveAxes:factors.map(x=>({name:x.name,value:tenth(x.value),weight:Math.round(x.weight/factorWeight*1000)/10}))
      };
    }
    const reliability=65+35*credibility;
    return clamp(
      direct*credibility+65*(1-credibility)+(reliability-65)*.08,
      25,99
    );
  }
  function placeShares(rows,includeJockey=true){
    const scores=rows.map(h=>placeProfile(h,rows,includeJockey)),max=scores.length?Math.max(...scores):0;
    const raw=scores.map(v=>Math.exp((v-max)/PLACE_T)),sum=raw.reduce((a,b)=>a+b,0)||1;
    if(includeJockey)rows.forEach((h,i)=>h.placeModelScoreV337=tenth(scores[i]));
    return raw.map(v=>v/sum);
  }

  function top3Probabilities(w){
    const n=w.length,W=w.reduce((a,b)=>a+b,0)||1,out=new Array(n).fill(0);
    for(let i=0;i<n;i++){
      const wi=w[i];let p=wi/W;
      for(let j=0;j<n;j++){
        if(j===i)continue;
        const d2=W-w[j];if(d2<=0)continue;
        const pj=w[j]/W;p+=pj*wi/d2;
        for(let k=0;k<n;k++){
          if(k===i||k===j)continue;
          const d3=d2-w[k];if(d3<=0)continue;
          p+=pj*(w[k]/d2)*(wi/d3);
        }
      }
      out[i]=Math.max(0,Math.min(1,p));
    }
    return out;
  }

  function recalcProbabilities(rows){
    if(rows.length<2)return false;
    const winAi=winAiShares(rows),winMarket=marketShares(rows,winAi);
    const winAiNoJockey=winAiShares(rows,false),winMarketNoJockey=marketShares(rows,winAiNoJockey);
    const winBase=winMarketNoJockey?winAiNoJockey.map((v,i)=>v*AI_WEIGHT+winMarketNoJockey[i]*MARKET_WEIGHT):winAiNoJockey;
    const winBaseSum=winBase.reduce((a,b)=>a+b,0)||1;
    const winBasePct=roundToTarget(winBase.map(v=>v/winBaseSum*100),100,100);
    const winStrength=winMarket
      ?winAi.map((v,i)=>v*AI_WEIGHT+winMarket[i]*MARKET_WEIGHT)
      :winAi;
    const winSum=winStrength.reduce((a,b)=>a+b,0)||1,winNormalized=winStrength.map(v=>v/winSum);
    const placeAi=placeShares(rows),placeMarket=marketShares(rows,placeAi);
    const placeAiNoJockey=placeShares(rows,false),placeMarketNoJockey=marketShares(rows,placeAiNoJockey);
    const placeBase=placeMarketNoJockey?placeAiNoJockey.map((v,i)=>v*PLACE_MODEL_WEIGHT+placeMarketNoJockey[i]*PLACE_MARKET_WEIGHT):placeAiNoJockey;
    const placeBaseSum=placeBase.reduce((a,b)=>a+b,0)||1;
    const placeBaseTop3=roundToTarget(top3Probabilities(placeBase.map(v=>v/placeBaseSum)).map(v=>v*100),Math.min(3,rows.length)*100,100);
    const placeStrength=placeMarket?placeAi.map((v,i)=>v*PLACE_MODEL_WEIGHT+placeMarket[i]*PLACE_MARKET_WEIGHT):placeAi;
    const placeSum=placeStrength.reduce((a,b)=>a+b,0)||1,placeNormalized=placeStrength.map(v=>v/placeSum);
    const win=roundToTarget(winNormalized.map(v=>v*100),100,100);
    const place=roundToTarget(top3Probabilities(placeNormalized).map(v=>v*100),Math.min(3,rows.length)*100,100);
    rows.forEach((h,i)=>{
      h.winP=win[i];h.place=place[i];
      h.winPWithoutJockeyV337=winBasePct[i];
      h.placeWithoutJockeyV337=placeBaseTop3[i];
      h.winJockeyEffectPpV337=tenth(win[i]-winBasePct[i]);
      h.placeJockeyEffectPpV337=tenth(place[i]-placeBaseTop3[i]);
      h.fairOdds=h.winP>0?100/h.winP:null;
      const o=Number(h?.winOdds)||0;h.valueIndex=o>0&&h.fairOdds?o/h.fairOdds:1;
      h.probabilitySourceV337=`1着AI70%${winMarket?'+単勝市場30%':''}／3着内モデル85%${placeMarket?'+単勝市場15%':''}`;
    });
    const probOrder=[...rows].sort((a,b)=>(Number(b?.winP)||0)-(Number(a?.winP)||0)||(+a?.no||999)-(+b?.no||999));
    const placeOrder=[...rows].sort((a,b)=>(Number(b?.place)||0)-(Number(a?.place)||0)||(Number(b?.score)||0)-(Number(a?.score)||0)||(+a?.no||999)-(+b?.no||999));
    rows.forEach((h,i)=>h.aiRankV337=i+1);
    probOrder.forEach((h,i)=>h.probabilityRankV337=i+1);
    placeOrder.forEach((h,i)=>h.placeProbabilityRankV337=i+1);
    document.documentElement.dataset.rankingModel='ai-ability-only-v337';
    document.documentElement.dataset.probabilityModel='win-ai70-market30-place-stability85-market15-v337';
    document.documentElement.dataset.probabilityMarketBlend=winMarket?'30':'0';
    return true;
  }

  // 履歴再取得後にv57側がscoreを再計算するため、その直後からも順位・確率分離を再適用できる入口を公開する。
  // 既存の分析式や市場補正は変更せず、最新scoreを入力として同じv337モデルを再計算する。
  function refreshAfterHistory(){
    try{
      const beforeRows=Array.isArray(evaluated)?activeRows(evaluated):[];
      const before=new Map(beforeRows.map(h=>[String(h?.no??h?.name??''),{
        win:Number(h?.winP),place:Number(h?.place),aiRank:Number(h?.aiRankV337)
      }]));
      if(Array.isArray(evaluated))evaluated.forEach(h=>{try{delete h.rankingProbabilitySeparationV337}catch(_){}});
      const ok=apply();
      const rows=Array.isArray(evaluated)?activeRows(evaluated):[];
      if(ok&&rows.length){
        rows.forEach(h=>{
          if(Number.isFinite(+h?.winP))h.win=+h.winP;
          if(Number.isFinite(+h?.place))h.place=+h.place;
        });
        let winChanged=0,placeChanged=0,aiRankChanged=0,maxWinDelta=0,maxPlaceDelta=0,compared=0;
        rows.forEach(h=>{
          const prev=before.get(String(h?.no??h?.name??''));
          if(!prev)return;
          const win=Number(h?.winP),place=Number(h?.place);
          if(Number.isFinite(prev.win)&&Number.isFinite(win)){compared++;const d=Math.abs(win-prev.win);if(d>=0.05)winChanged++;maxWinDelta=Math.max(maxWinDelta,d)}
          if(Number.isFinite(prev.place)&&Number.isFinite(place)){const d=Math.abs(place-prev.place);if(d>=0.05)placeChanged++;maxPlaceDelta=Math.max(maxPlaceDelta,d)}
          if(Number.isFinite(prev.aiRank)&&Number.isFinite(Number(h?.aiRankV337))&&prev.aiRank!==Number(h.aiRankV337))aiRankChanged++;
        });
        const jockeyByHorse=rows.map(h=>{
          const src=horseSource(h);
          const matched=Number(src?.jockeyFullHistoryMatchedV1)||0;
          const samples=Number(src?.jockeyFullHistorySamplesV1)||0;
          const score=Number(src?.jockeyFullHistoryScoreV1);
          return {
            no:String(h?.no??''),name:String(h?.name??''),
            matched,samples,score:Number.isFinite(score)?tenth(score):65,
            winInput:Number(h?.winJockeyAdjustmentV337)||0,
            placeInput:h?.placeModelBreakdownV337?.jockey!==null&&h?.placeModelBreakdownV337?.jockey!==undefined&&Number.isFinite(Number(h.placeModelBreakdownV337.jockey))?tenth(h.placeModelBreakdownV337.jockey):null,
            winEffect:Number(h?.winJockeyEffectPpV337)||0,
            placeEffect:Number(h?.placeJockeyEffectPpV337)||0
          };
        });
        const jockeyModelRows=jockeyByHorse.filter(x=>x.samples>0);
        window.__lastRankingProbabilityRefreshV337={
          total:rows.length,compared,winChanged,placeChanged,aiRankChanged,
          maxWinDelta:Math.round(maxWinDelta*10)/10,maxPlaceDelta:Math.round(maxPlaceDelta*10)/10,
          jockeyMatchedHorses:jockeyByHorse.filter(x=>x.matched>0).length,
          jockeySampleHorses:jockeyModelRows.length,
          jockeyMatchedRuns:jockeyByHorse.reduce((s,x)=>s+x.matched,0),
          jockeySampleRuns:jockeyByHorse.reduce((s,x)=>s+x.samples,0),
          jockeyNeutralHorses:jockeyByHorse.filter(x=>x.samples===0).length,
          jockeyWinInputHorses:jockeyModelRows.filter(x=>Math.abs(x.winInput)>0).length,
          jockeyPlaceInputHorses:jockeyByHorse.filter(x=>x.placeInput!==null).length,
          maxWinJockeyInput:Math.max(0,...jockeyByHorse.map(x=>Math.abs(x.winInput))),
          maxWinJockeyEffect:Math.max(0,...jockeyByHorse.map(x=>Math.abs(x.winEffect))),
          maxPlaceJockeyEffect:Math.max(0,...jockeyByHorse.map(x=>Math.abs(x.placeEffect))),
          jockeyByHorse,
          baselineAvailable:compared>0
        };
        try{if(typeof renderAnalysis==='function')renderAnalysis()}catch(_){}
        annotateUi();
      }else{
        window.__lastRankingProbabilityRefreshV337={total:rows.length,compared:0,baselineAvailable:false,error:'再計算対象なし'};
      }
      return rows;
    }catch(e){window.__lastRankingProbabilityRefreshV337={baselineAvailable:false,error:String(e?.message||e)};console.warn('v337 history refresh',e);return []}
  }
  window.__refreshRankingProbabilityV337=refreshAfterHistory;

  function annotateUi(){
    let rows=[];try{rows=activeRows(evaluated)}catch(_){return}
    if(!rows.length)return;
    const market=document.documentElement.dataset.probabilityMarketBlend==='30';
    const ranking=document.getElementById('ranking');
    if(ranking){
      const panel=ranking.closest('.panel');
      if(panel){
        let note=document.getElementById('rankingModelNoteV337');
        if(!note){
          note=document.createElement('div');
          note.id='rankingModelNoteV337';note.className='small';
          note.style.cssText='margin:-2px 0 10px;line-height:1.55;color:#9fb0cf';
          ranking.parentNode.insertBefore(note,ranking);
        }
        note.innerHTML=`<b style="color:#eef3ff">AI順位</b>＝能力・適性（騎手相性なし）　／　<b style="color:#eef3ff">1着率</b>＝${market?'能力・適性評価（騎手相性補正あり）70%＋単勝市場30%':'能力・適性評価（騎手相性補正あり）100%（市場未取得）'}　／　<b style="color:#eef3ff">3着内率</b>＝近走・安定度・コース/距離/馬場・上がり・騎手相性の別モデル${market?'＋単勝市場15%':'（市場未取得）'}`;
      }
      const cards=[...ranking.querySelectorAll('.ranking-card')];
      cards.forEach(card=>{
        const rank=card.querySelector('.rank');
        const label=String(rank?.textContent||'');
        // v345 displays cards in 3着内率 order, not evaluated's AI-score order.
        // Resolve the row by its displayed horse name instead of the card's array index.
        const h=rows.find(x=>String(x?.name||'')&&label.includes(String(x.name)));
        if(!h)return;
        const mark=['◎','○','▲','△','☆','注'][(h.placeProbabilityRankV337||1)-1]||'';
        // v345 owns the final visible card identity and rank labels; avoid overwriting them from this async annotation pass.
        // 順位バッジは1段だけ残す。旧表示処理とv345系の両方が走った場合に
        // 「AI順位・1着率・3着内率」と「1着率・3着内率」が二重表示されるため、
        // ranking-summary-main直下の重複する順位行だけを除去する。
        const summaryMain=card.querySelector('.ranking-summary-main');
        if(summaryMain){
          // 他の描画経路が順位バッジを後から内側へ追加しても、1段だけ残す。
          // 直下だけでなく配下の順位行も対象にし、同じ内容の重複表示を防ぐ。
          const rankRows=[...summaryMain.querySelectorAll('*')].filter(node=>{
            const t=String(node.textContent||'');
            return /1着率/.test(t)&&/3着内率/.test(t)&&node.children.length>=2;
          });
          const preferred=rankRows.find(node=>/AI順位/.test(String(node.textContent||'')))||rankRows[0];
          rankRows.forEach(node=>{if(node!==preferred)node.remove()});
        }
        const details=card.querySelector('.ranking-card-details');
        if(details){
          const metrics=[...details.querySelectorAll('.metric')];
          const winMetric=metrics.find(x=>/1着率/.test(x.textContent||''));
          // v345 already renders the correct win-probability rank for this row.
        }
      });
    }

    const tbody=document.getElementById('rows');
    if(tbody){
      [...tbody.querySelectorAll('tr')].forEach(tr=>{
        const label=String(tr.querySelector('td:first-child')?.textContent||'');
        // Comparison rows can be sorted independently; match by horse identity, not row index.
        const h=rows.find(x=>String(x?.name||'')&&label.includes(String(x.name)));
        if(!h)return;
        const rr=tr.querySelector('.comparison-rank');if(rr)rr.textContent=`AI ${h.aiRankV337}位`;
        const cells=[...tr.querySelectorAll('td')];
        const winCell=cells.find(td=>String(td.dataset?.label||'').includes('1着率'));
        if(winCell)winCell.dataset.label=`1着率（確率${h.probabilityRankV337}位）`;
      });
    }

    const evidence=document.getElementById('evidence');
    if(evidence){
      let d=evidence.querySelector('[data-rank-prob-v337]');
      if(!d){d=document.createElement('div');d.dataset.rankProbV337='1';d.style.marginTop='10px';evidence.appendChild(d)}
      const diag=[...rows].sort((a,b)=>(Number(b?.placeModelScoreV337)||0)-(Number(a?.placeModelScoreV337)||0)||(+a?.no||999)-(+b?.no||999)).map(h=>`${h.no}:${tenth(Number(h.placeModelScoreV337)||0)}点／騎手相性${tenth(Number(h.jockeyFullHistoryScoreV1)||65)}点・${Number(h.jockeyFullHistorySamplesV1)||0}件→${h.placeProbabilityRankV337}位`).join('　');
      const effect=[...rows].sort((a,b)=>(Number(b?.winJockeyEffectPpV337)||0)-(Number(a?.winJockeyEffectPpV337)||0)||(+a?.no||999)-(+b?.no||999)).map(h=>`${h.no}:${h.name||''} 1着 ${Number(h.winJockeyEffectPpV337)>=0?'+':''}${h.winJockeyEffectPpV337}pt／3着内 ${Number(h.placeJockeyEffectPpV337)>=0?'+':''}${h.placeJockeyEffectPpV337}pt`).join('　');
      d.innerHTML=`<b>順位・確率の分離 v337：</b> AI指数は能力・適性のみ。1着率は勝ち切る強度、3着内率は直近5走の複勝圏実績・着順安定度・コース/距離/馬場・上がり・騎手相性を別モデルで統合。単勝市場が取得できる場合のみ15%を補助的に加味。<br><small>内部3着内モデル：${diag}<br>騎手相性の実確率差（騎手補正あり−なし）：${effect}</small>`;
    }
  }

  function apply(){
    const rows=separateAiScore();
    if(!rows.length)return false;
    recalcProbabilities(rows);
    return true;
  }

  function renderAndAnnotate(){
    try{if(typeof renderAnalysis==='function')renderAnalysis()}catch(e){console.warn('v337 render',e)}
    annotateUi();
  }

  function wrapEval(){
    try{
      const old=window.evalAll;if(typeof old!=='function'||old.__rankProbV337)return;
      const fn=function(...args){const out=old.apply(this,args);if(apply())renderAndAnnotate();return out};
      fn.__rankProbV337=true;fn.__original=old;window.evalAll=fn;try{evalAll=fn}catch(_){}
    }catch(e){console.warn('v337 eval wrap',e)}
  }

  function wrapRender(){
    try{
      const old=window.renderAnalysis;if(typeof old!=='function'||old.__rankProbRenderV337)return;
      const fn=function(...args){const out=old.apply(this,args);queueMicrotask(annotateUi);return out};
      fn.__rankProbRenderV337=true;fn.__original=old;window.renderAnalysis=fn;try{renderAnalysis=fn}catch(_){}
    }catch(e){console.warn('v337 render wrap',e)}
  }

  function settle(){wrapEval();wrapRender();if(apply())renderAndAnnotate()}
  addEventListener('keiba-data-updated',()=>setTimeout(settle,220));
  addEventListener('pageshow',()=>setTimeout(settle,0));
  setTimeout(settle,0);
})();
