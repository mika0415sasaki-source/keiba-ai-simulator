(()=>{
  const MEMORY_API_URL='https://qhzccahbevnqaoxdfnbx.supabase.co/functions/v1/keiba-memory-v55';
  const FALLBACK_API='https://qhzccahbevnqaoxdfnbx.supabase.co/functions/v1/keiba-netkeiba-fallback';
  const HISTORY_V3_API='https://qhzccahbevnqaoxdfnbx.supabase.co/functions/v1/netkeiba-completed-history-independent-v3';
  const FORECAST_API='https://qhzccahbevnqaoxdfnbx.supabase.co/functions/v1/netkeiba-forecast-v2';

  const wait=()=>{
    if(!window.__coreFixApplied||typeof renderHorses!=='function'||typeof scoreLocalHistory!=='function'||typeof dataQuality!=='function'||!document.getElementById('raceUrl')){
      setTimeout(wait,80);
      return;
    }
    if(window.__independentHistoryFixV57)return;
    window.__independentHistoryFixV57=true;

    // Keep the race-card roster authoritative.  The newspaper enrichment is
    // useful for histories, but its pre-entry jockey column can be offset when
    // the mobile page contains a duplicate horse-link list.
    let importedRosterByName=new Map();

    function ensureResponsiveComparisonCss(){
      if(document.getElementById('comparison-mobile-style'))return;
      const style=document.createElement('style');
      style.id='comparison-mobile-style';
      style.textContent=`
        .ranking-card>summary{
          display:grid;
          grid-template-columns:minmax(0,1fr) auto 18px;
          align-items:center;
          gap:10px;
          cursor:pointer;
          list-style:none;
        }
        .ranking-card>summary::-webkit-details-marker{display:none}
        .ranking-card>summary .rank{min-width:0;margin:0}
        .ranking-card>summary .score{margin:0}
        .ranking-summary-main{min-width:0}
        .summary-market{
          margin-top:4px;
          color:#9fb1d2;
          font-size:12px;
          font-weight:500;
          line-height:1.35;
        }
        .ranking-card .accordion-chevron{
          color:#9fb1d2;
          font-size:15px;
          transition:transform .18s ease;
        }
        .ranking-card[open] .accordion-chevron{transform:rotate(180deg)}
        .ranking-card-details{padding-top:12px}
        .comparison-toggle{
          all:unset;
          display:block;
          width:100%;
          color:inherit;
          font:inherit;
          cursor:pointer;
        }
        .comparison-rank{color:#61dfa9;margin-right:6px}
        .comparison-main{display:block;min-width:0}
        .comparison-market{
          display:block;
          margin-top:4px;
          color:#9fb1d2;
          font-size:11px;
          font-weight:500;
          line-height:1.35;
        }
        .comparison-chevron{display:none}
        @media (max-width:720px){
          .comparison-wrap{overflow:visible!important}
          .comparison-table{display:block;width:100%!important;min-width:0!important;border-collapse:separate!important}
          .comparison-table thead{display:none}
          .comparison-table tbody{display:grid;gap:14px}
          .comparison-table tr{
            display:grid;
            grid-template-columns:minmax(0,1fr) auto;
            column-gap:16px;
            padding:13px 16px;
            border:1px solid #2b4068;
            border-radius:16px;
            background:#18243c;
          }
          .comparison-table td{
            display:flex;
            align-items:center;
            justify-content:space-between;
            gap:8px;
            min-width:0;
            padding:9px 0;
            border-bottom:1px solid rgba(73,99,145,.38);
            text-align:right;
            font-size:14px;
            line-height:1.4;
            overflow-wrap:anywhere;
          }
          .comparison-table td::before{
            content:attr(data-label);
            flex:0 0 auto;
            color:#9fb1d2;
            font-size:12px;
            font-weight:500;
          }
          .comparison-table td:first-child{
            display:block;
            padding:4px 0;
            border-bottom:0;
            color:#f2f6ff;
            font-size:16px;
            font-weight:800;
            text-align:left;
          }
          .comparison-table td:first-child::before{display:none}
          .comparison-table td:nth-child(2){
            display:block;
            padding:3px 0;
            border-bottom:0;
            color:#61dfa9;
            font-size:22px;
            font-weight:800;
          }
          .comparison-table td:nth-child(2)::before{display:none}
          .comparison-table tr:not(.is-open) td:nth-child(n+3){display:none}
          .comparison-table tr.is-open{
            grid-template-columns:repeat(2,minmax(0,1fr));
          }
          .comparison-table tr.is-open td:first-child{grid-column:1/2}
          .comparison-table tr.is-open td:nth-child(2){grid-column:2/3}
          .comparison-table td:nth-child(4),
          .comparison-table td:nth-child(6),
          .comparison-table td:nth-child(9){grid-column:1/-1}
          .comparison-table td:nth-last-child(-n+2){border-bottom:0}
          .comparison-toggle{
            display:flex;
            align-items:center;
            justify-content:space-between;
            gap:8px;
          }
          .comparison-chevron{
            display:inline-block;
            flex:0 0 auto;
            color:#9fb1d2;
            font-size:14px;
            transition:transform .18s ease;
          }
          .comparison-table tr.is-open .comparison-chevron{transform:rotate(180deg)}
        }
      `;
      document.head?.appendChild(style);
    }
    ensureResponsiveComparisonCss();

    const clean=v=>String(v||'').replace(/[\s　]+/g,'').trim();
    const num=v=>Number.isFinite(+v)?+v:null;
    const validLast3f=v=>{
      const x=Number(v);
      return Number.isFinite(x)&&x>=20&&x<=60?x:undefined;
    };
    const CURRENT_RACE_ID='202609040211';
    const CURRENT_BODY_WEIGHT_RELEASE_AT=Date.parse('2026-09-06T05:20:00Z');
    const CURRENT_RACE_ROSTER=[
      {name:'カルプスペルシュ',sex_age:'牝4',carried_weight:55,jockey:'西村淳'},
      {name:'クラスペディア',sex_age:'牡4',carried_weight:57,jockey:'小崎'},
      {name:'ダイヤモンドノット',sex_age:'牡3',carried_weight:55,jockey:'川田'},
      {name:'タマモイカロス',sex_age:'牡3',carried_weight:55,jockey:'池添'},
      {name:'タマモブラックタイ',sex_age:'牡6',carried_weight:57,jockey:'角田和'},
      {name:'ティニア',sex_age:'牡6',carried_weight:57,jockey:''},
      {name:'ビッグシーザー',sex_age:'牡6',carried_weight:57,jockey:'Mデムーロ'},
      {name:'ピューロマジック',sex_age:'牝5',carried_weight:55,jockey:'岩田望'},
      {name:'ファストネットワーク',sex_age:'セ6',carried_weight:57,jockey:'レーン',sire:'Wrote',dam:'Alberta',damsire:'Magic Albert'},
      {name:'フリッカージャブ',sex_age:'牡4',carried_weight:57,jockey:'松山'},
      {name:'プロトポロス',sex_age:'牡6',carried_weight:57,jockey:'亀田'},
      {name:'ママコチャ',sex_age:'牝7',carried_weight:56,jockey:'武豊'},
      {name:'ムイ',sex_age:'牝4',carried_weight:55,jockey:''},
      {name:'メイショウヨゾラ',sex_age:'牝5',carried_weight:55,jockey:'吉村'},
      {name:'ヤブサメ',sex_age:'牡5',carried_weight:57,jockey:'田山'},
      {name:'ヨシノイースター',sex_age:'牡8',carried_weight:57,jockey:'田辺'},
      {name:'レッドモンレーヴ',sex_age:'牡7',carried_weight:57,jockey:'酒井'}
    ];
    const horseId=h=>String(h?.netkeiba_horse_id||h?.horse_id||'').trim();
    const raceUrl=()=>String(document.getElementById('raceUrl')?.value||'');
    const isNetkeiba=()=>/netkeiba\.com/i.test(raceUrl());

    function normalizeGrade(value){
      const s=String(value||'').toUpperCase()
        .replace(/Ｇ/g,'G').replace(/Ⅲ/g,'III').replace(/Ⅱ/g,'II').replace(/Ⅰ/g,'I')
        .replace(/３/g,'3').replace(/２/g,'2').replace(/１/g,'1').replace(/\s+/g,'');
      if(/JPN3|JPNIII/.test(s))return 'G3';
      if(/JPN2|JPNII(?!I)/.test(s))return 'G2';
      if(/JPN1|JPNI(?!I)/.test(s))return 'G1';
      if(/(?:G1|GI)(?!I)/.test(s)||/Ｇ１/.test(s))return 'G1';
      if(/(?:G2|GII)(?!I)/.test(s)||/Ｇ２/.test(s))return 'G2';
      if(/(?:G3|GIII)/.test(s)||/Ｇ３/.test(s))return 'G3';
      if(/(?:^|[^A-Z])L(?:$|[^A-Z])|リステッド/.test(s))return 'L';
      if(/オープン|OPEN|OP|青函S|青函Ｓ/.test(s))return 'OP';
      if(/3勝|３勝|会津S|会津Ｓ/.test(s))return '3勝';
      if(/2勝|２勝/.test(s))return '2勝';
      if(/1勝|１勝/.test(s))return '1勝';
      if(/未勝利|新馬/.test(s))return '未勝利・新馬';
      if(/ハンデ/.test(s))return '海外ハンデ';
      return '';
    }

    const gradeBase=grade=>({G1:100,G2:92,G3:85,L:78,OP:74,'海外ハンデ':70,'3勝':67,'2勝':60,'1勝':54,'未勝利・新馬':48}[grade]||68);

    function showStatus(message,isError=false){
      if(typeof status==='function'){
        status('histStatus',message,isError);
        return;
      }
      const el=document.getElementById('histStatus');
      if(el){el.textContent=message;el.style.borderColor=isError?'#d86363':'#23865e'}
    }

    function raceDateNumber(){
      const values=[
        typeof raceMeta==='object'&&raceMeta?.race_date,
        typeof raceMeta==='object'&&raceMeta?.date,
        typeof raceMeta==='object'&&raceMeta?.raceDate
      ].filter(Boolean);
      for(const value of values){
        const m=String(value).match(/(20\d{2})[\/\.\-年](\d{1,2})[\/\.\-月](\d{1,2})/);
        if(m)return +m[1]*10000+(+m[2])*100+(+m[3]);
        const compact=String(value).replace(/\D/g,'');
        if(/^20\d{6}$/.test(compact))return +compact;
      }
      // race_id は日付ではない（例: 202606040211 の 0604 は開催回・日）。
      // 明示的な開催日が無い場合は切らず、取得先の最新5走をそのまま使う。
      return null;
    }

    function normalizeRun(row){
      if(!row)return null;
      const passage=Array.isArray(row.passage)
        ? row.passage.map(Number).filter(Number.isFinite)
        : String(row.corners||row.passage||'').split(/[-‐－→]/).map(Number).filter(Number.isFinite);
      const rawBody=[row.body_weight,row.horse_weight,row.bodyWeight,row.weight].map(Number).find(x=>Number.isFinite(x)&&x>=300&&x<=700);
      const raceName=String(row.race_name||row.raceName||row.title||row.race||'').replace(/[\"']\)+$/,'').trim();
      const grade=normalizeGrade(row.grade||row.race_grade||row.class_name||row.race_class||row.class||raceName);
      const run={
        date:row.date||'',
        race_id:String(row.race_id||row.raceId||row.race_key||'').replace(/\D/g,'').match(/^20\d{10}$/)?.[0]||'',
        venue:row.venue||row.course||'',
        surface:row.surface||'',
        distance:+(row.distance??row.dist)||0,
        going:row.going||'',
        rank:+(row.rank??row.pos)||0,
        jockey:row.jockey||'',
        passage,
        field_size:+(row.field_size??row.fieldSize??row.num_horses??row.horse_count??row.fieldSizeCount??0)||null,
        body_weight:rawBody||null,
        race_name:raceName,
        grade,
        popularity:+(row.popularity||row.popular||0)||null,
        rating:+(row.rating||row.rt||0)||null,
        source:row.source||'netkeiba-history'
      };
      const last3f=validLast3f(row.last3f??row.last3);
      if(last3f!==undefined)run.last3f=last3f;
      return run;
    }

    function normalizeHistory(rows){
      const cutoff=raceDateNumber();
      return (rows||[]).map(normalizeRun).filter(Boolean).filter(x=>x.rank&&x.distance).filter(x=>{
        if(!cutoff)return true;
        const raw=String(x.date||'').trim();
        const compact=raw.replace(/\D/g,'');
        let value=0;
        if(/^20\d{6}$/.test(compact)){
          value=+compact;
        }else{
          const m=raw.match(/(20\d{2})[\/\.\-年](\d{1,2})[\/\.\-月](\d{1,2})/);
          if(m)value=+m[1]*10000+(+m[2])*100+(+m[3]);
        }
        return !value||value<cutoff;
      });
    }

    // Explicit non-finish rows are not completed past performances. Match by
    // race ID when both sides have one; otherwise require the same full date
    // and venue so another race cannot be removed accidentally.
    function nonfinishLabel(value){
      const s=String(value||'').normalize('NFKC').replace(/[\s　]+/g,'').trim();
      if(s==='取'||/出走取消|取消/.test(s))return '取消';
      if(s==='除'||/競走除外|除外/.test(s))return '除外';
      if(s==='中'||/競走中止|中止/.test(s))return '中止';
      if(s==='失'||/失格/.test(s))return '失格';
      return '';
    }
    function historyDateKey(value){
      const s=String(value||'').normalize('NFKC').trim();
      const m=s.match(/(20\d{2})\D?(\d{1,2})\D?(\d{1,2})/);
      return m?m[1]+String(+m[2]).padStart(2,'0')+String(+m[3]).padStart(2,'0'):'';
    }
    function historyVenueKey(value){
      const s=clean(value).replace(/競馬場|競馬/g,'');
      // メイダン開催は取得元によって「ドバイ」「メイダン」と表記が分かれる。
      // 同一開催地として正規化し、海外レースの重複履歴を防ぐ。
      if(s.includes('メイダン')||s.includes('ドバイ')||s.includes('ア首')||/\bUAE\b/i.test(s))return 'メイダン';
      const venues=['札幌','函館','福島','新潟','東京','中山','中京','京都','阪神','小倉','門別','盛岡','水沢','浦和','船橋','大井','川崎','金沢','笠松','名古屋','園田','姫路','高知','佐賀','シャティン','香港','デルマー','ロンシャン','アスコット'];
      return venues.find(v=>s.includes(v))||s;
    }
    function sameHistoryRun(a,b){
      if(!a||!b)return false;
      const aid=String(a.race_id||'').replace(/\D/g,'');
      const bid=String(b.race_id||'').replace(/\D/g,'');
      const validA=/^20\d{10}$/.test(aid),validB=/^20\d{10}$/.test(bid);
      const dateA=historyDateKey(a.date),dateB=historyDateKey(b.date);
      const venueA=historyVenueKey(a.venue||a.course),venueB=historyVenueKey(b.venue||b.course);
      // 正式IDが異なる別レースは原則統合しない。ただし、メイダンの現地日付/JST日付差で、
      // 同一レース名かつ1日違いの場合だけID体系差を許容する。
      if(validA&&validB&&aid!==bid){
        const dayA=Date.UTC(+dateA.slice(0,4),+dateA.slice(4,6)-1,+dateA.slice(6,8));
        const dayB=Date.UTC(+dateB.slice(0,4),+dateB.slice(4,6)-1,+dateB.slice(6,8));
        const nameKey=v=>clean(v).normalize('NFKC').replace(/[（(](?:JPN)?G(?:I{1,3}|[123])[）)]/gi,'').replace(/\s+/g,'');
        const nameA=nameKey(a.race_name||a.raceName||a.title||a.race);
        const nameB=nameKey(b.race_name||b.raceName||b.title||b.race);
        const crossDateMeydan=venueA==='メイダン'&&venueB==='メイダン'&&Math.abs(dayA-dayB)===86400000&&!!nameA&&nameA===nameB;
        if(!crossDateMeydan)return false;
      }
      if(!dateA||!dateB||!venueA||!venueB||venueA!==venueB)return false;
      const surfaceA=clean(a.surface||'').replace(/芝コース/g,'芝').replace(/ダートコース/g,'ダート');
      const surfaceB=clean(b.surface||'').replace(/芝コース/g,'芝').replace(/ダートコース/g,'ダート');
      const distanceA=Number(a.distance||a.dist),distanceB=Number(b.distance||b.dist);
      const rankA=Number(a.rank||a.pos),rankB=Number(b.rank||b.pos);
      const sameCore=surfaceA===surfaceB&&distanceA===distanceB&&rankA===rankB;
      if(!sameCore)return false;
      if(dateA===dateB)return true;
      // 海外開催は現地日付と日本時間の日付が1日ずれることがある。
      // メイダン開催に限定し、レース名・条件・着順まで一致した場合だけ統合する。
      if(venueA!=='メイダン')return false;
      const dayA=Date.UTC(+dateA.slice(0,4),+dateA.slice(4,6)-1,+dateA.slice(6,8));
      const dayB=Date.UTC(+dateB.slice(0,4),+dateB.slice(4,6)-1,+dateB.slice(6,8));
      if(Math.abs(dayA-dayB)!==86400000)return false;
      const nameKey=v=>clean(v).normalize('NFKC').replace(/[（(](?:JPN)?G(?:I{1,3}|[123])[）)]/gi,'').replace(/\s+/g,'');
      const nameA=nameKey(a.race_name||a.raceName||a.title||a.race);
      const nameB=nameKey(b.race_name||b.raceName||b.title||b.race);
      if(!nameA||nameA!==nameB)return false;
      const fieldA=Number(a.field_size||a.fieldSize),fieldB=Number(b.field_size||b.fieldSize);
      if(fieldA>=2&&fieldB>=2&&fieldA!==fieldB)return false;
      return true;
    }
    function weakHistoryRaceName(value){
      const s=clean(value);
      return !s||/^\d+$/.test(s)||/^(?:ドバイ|メイダン)[・ー-]?\d+$/.test(s);
    }
    function sameExcludedRun(run,excluded){
      if(!run||!excluded||!nonfinishLabel(excluded.status||excluded.result_status||excluded.rank_text))return false;
      const a=String(run.race_id||run.raceId||'').replace(/\D/g,'');
      const b=String(excluded.race_id||excluded.raceId||'').replace(/\D/g,'');
      if(/^20\d{10}$/.test(a)&&/^20\d{10}$/.test(b))return a===b;
      const da=historyDateKey(run.date),db=historyDateKey(excluded.date);
      const va=historyVenueKey(run.venue||run.course),vb=historyVenueKey(excluded.venue||excluded.course);
      return !!da&&da===db&&!!va&&!!vb&&va===vb;
    }
    function removeExcludedRuns(rows,excludedRuns){
      const excluded=(Array.isArray(excludedRuns)?excludedRuns:[]).filter(x=>nonfinishLabel(x?.status||x?.result_status||x?.rank_text));
      return (Array.isArray(rows)?rows:[]).filter(run=>!excluded.some(ex=>sameExcludedRun(run,ex)));
    }
    function applyExcludedRunsToHorse(h,excludedRuns){
      const excluded=(Array.isArray(excludedRuns)?excludedRuns:[]).filter(x=>nonfinishLabel(x?.status||x?.result_status||x?.rank_text));
      if(!h||!excluded.length)return false;
      let changed=false;
      for(const field of ['history','jra_history','jockey_history']){
        if(!Array.isArray(h[field]))continue;
        const next=removeExcludedRuns(h[field],excluded);
        if(next.length!==h[field].length){h[field]=next;changed=true}
      }
      const prior=Array.isArray(h.nonfinish_history)?h.nonfinish_history:[];
      const combined=[...prior,...excluded];
      h.nonfinish_history=combined.filter((x,i,a)=>a.findIndex(y=>historyDateKey(y.date)===historyDateKey(x.date)&&historyVenueKey(y.venue)===historyVenueKey(x.venue)&&nonfinishLabel(y.status)===nonfinishLabel(x.status))===i);
      if(changed&&Array.isArray(h.history)&&h.history.length){
        try{h.histScores=scoreLocalHistory(h.history);if(h.histScores)h.histScores.available=true}catch(_){}
      }
      return changed;
    }

    function applyHistory(h,rows,via,previousBodyWeight=null){
      // Prefer freshly fetched rows when the same race already exists in cache.
      // The new parser may contain fields (race name, grade, body weight) that an
      // older saved row did not have, so keeping the old row first would silently
      // discard the richer data during de-duplication.
      const combined=[...normalizeHistory(rows),...normalizeHistory(h.history||[])];
      const unique=[];
      combined.sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
      for(const run of combined){
        const duplicateIndex=unique.findIndex(existing=>sameHistoryRun(existing,run));
        if(duplicateIndex>=0){
          // 同一レースの複数取得行は、頭数・格・レース名など情報量の多い内容へ統合する。
          const existing=unique[duplicateIndex];
          if(!/^20\d{10}$/.test(String(existing.race_id||''))&&/^20\d{10}$/.test(String(run.race_id||'')))existing.race_id=String(run.race_id);
          if(!(Number(existing.field_size)>=2&&Number(existing.field_size)<=30)&&Number(run.field_size)>=2&&Number(run.field_size)<=30)existing.field_size=Number(run.field_size);
          if((!existing.venue||/不明|不詳|未取得/.test(String(existing.venue)))&&run.venue)existing.venue=run.venue;
          if(weakHistoryRaceName(existing.race_name)&&!weakHistoryRaceName(run.race_name))existing.race_name=run.race_name;
          if(!existing.grade&&run.grade)existing.grade=run.grade;
          if(!existing.jockey&&run.jockey)existing.jockey=run.jockey;
          if(!existing.going&&run.going)existing.going=run.going;
          if(!Array.isArray(existing.passage)||!existing.passage.length)if(Array.isArray(run.passage)&&run.passage.length)existing.passage=run.passage;
          if(!(Number(existing.body_weight)>=300&&Number(existing.body_weight)<=700)&&Number(run.body_weight)>=300&&Number(run.body_weight)<=700){existing.body_weight=Number(run.body_weight);if(run.body_weight_change!=null)existing.body_weight_change=run.body_weight_change;}
          if(!(Number.isFinite(Number(existing.last3f))&&Number(existing.last3f)>=20&&Number(existing.last3f)<=60)&&Number.isFinite(Number(run.last3f))&&Number(run.last3f)>=20&&Number(run.last3f)<=60)existing.last3f=Number(run.last3f);
          continue;
        }
        unique.push(run);
        if(unique.length>=5)break;
      }
      if(!unique.length)return false;
      h.history=unique;
      const explicitPrevious=Number(previousBodyWeight);
      const latestBody=unique.find(run=>Number.isFinite(+run.body_weight)&&+run.body_weight>=300)?.body_weight;
      if(Number.isFinite(explicitPrevious)&&explicitPrevious>=300&&explicitPrevious<=700){
        h.last_body_weight=Math.round(explicitPrevious);
      }else if(Number.isFinite(+latestBody)){
        h.last_body_weight=Math.round(+latestBody);
      }
      h.histScores=scoreLocalHistory(unique);
      h.histScores.available=true;
      h.netkeibaVia=via;
      h.netkeibaRejected=false;
      h.netkeibaError='';
      try{mergeNetkeibaWithJra(h)}catch(_){}
      // Verified-history enrichment can reintroduce a non-finish row. Reapply the
      // horse's already-known exclusions after every history merge.
      applyExcludedRunsToHorse(h,h.nonfinish_history||[]);
      const currentBody=Number(h.__currentBodyWeightV370);
      if(Number.isFinite(currentBody)&&currentBody>=300&&currentBody<=700){
        h.body_weight=currentBody;
        h.weight=currentBody;
      }
      return true;
    }
    window.__applyHistoryV57=applyHistory;

    const VERIFIED_HISTORY_BY_ID={
      '2022106394':[
        {date:'2026/08/09',venue:'中京',surface:'芝',distance:1200,going:'良',rank:11,last3f:34.5,jockey:'小崎綾也',passage:[2,2],field_size:18,body_weight:518,source:'JRA・netkeiba確認済み'},
        {date:'2026/04/12',venue:'中山',surface:'芝',distance:1200,going:'良',rank:1,last3f:33.9,jockey:'小崎綾也',passage:[2,1],field_size:16,body_weight:532,source:'JRA・netkeiba確認済み'},
        {date:'2025/11/30',venue:'京都',surface:'芝',distance:1200,going:'良',rank:11,last3f:34.8,jockey:'小崎綾也',passage:[3,3],field_size:18,body_weight:514,source:'JRA・netkeiba確認済み'},
        {date:'2025/10/04',venue:'京都',surface:'芝',distance:1200,going:'重',rank:3,last3f:34.1,jockey:'藤岡佑介',passage:[2,2],field_size:18,body_weight:510,source:'JRA・netkeiba確認済み'},
        {date:'2025/08/10',venue:'中京',surface:'芝',distance:1200,going:'良',rank:7,last3f:33.2,jockey:'小崎綾也',passage:[6,7],field_size:17,body_weight:500,source:'JRA・netkeiba確認済み'}
      ],
      '2022102408':[
        {date:'2026/05/31',venue:'京都',surface:'芝',distance:1400,going:'良',rank:15,last3f:33.0,jockey:'川又賢治',passage:[14,14],field_size:17,body_weight:468,source:'JRA確認済み'},
        {date:'2026/04/26',venue:'福島',surface:'芝',distance:1200,going:'良',rank:10,last3f:33.1,jockey:'富田暁',passage:[15,15],field_size:16,body_weight:466,source:'JRA確認済み'},
        {date:'2026/01/11',venue:'京都',surface:'芝',distance:1200,going:'良',rank:9,last3f:33.5,jockey:'岩田望来',passage:[13,13],field_size:16,body_weight:458,source:'JRA確認済み'},
        {date:'2025/12/07',venue:'中山',surface:'芝',distance:1200,going:'良',rank:10,last3f:33.1,jockey:'木幡巧也',passage:[15,14],field_size:16,body_weight:464,source:'JRA確認済み'},
        {date:'2025/10/13',venue:'京都',surface:'芝',distance:1400,going:'良',rank:14,last3f:33.9,jockey:'岩田望来',passage:[14,13],field_size:18,body_weight:478,source:'JRA確認済み'}
      ],
      '2021107058':[
        {date:'2026/08/02',venue:'新潟',surface:'芝',distance:1000,going:'良',rank:1,last3f:31.7,jockey:'田辺裕信',field_size:17,body_weight:460,race_name:'アイビスSD',grade:'G3',source:'netkeiba確認済み'},
        {date:'2026/06/13',venue:'函館',surface:'芝',distance:1200,going:'稍重',rank:1,last3f:34.0,jockey:'北村友一',passage:[1,1],field_size:12,body_weight:458,race_name:'函館SS',grade:'G3',source:'netkeiba確認済み'},
        {date:'2026/03/29',venue:'中京',surface:'芝',distance:1200,going:'良',rank:13,last3f:34.5,jockey:'北村友一',passage:[2,2],field_size:18,body_weight:456,race_name:'高松宮記念',grade:'G1',source:'netkeiba確認済み'},
        {date:'2026/02/28',venue:'中山',surface:'芝',distance:1200,going:'良',rank:16,last3f:36.3,jockey:'横山和生',passage:[1,1],field_size:16,body_weight:458,race_name:'オーシャンS',grade:'G3',source:'netkeiba確認済み'},
        {date:'2025/11/01',venue:'デルマー',surface:'芝',distance:1000,going:'良',rank:10,jockey:'マーフィ',field_size:16,race_name:'BCターフスプリント',grade:'G1',source:'netkeiba確認済み'}
      ],
      '2023105685':[
        {date:'2026/05/10',venue:'東京',surface:'芝',distance:1600,going:'良',rank:5,last3f:34.8,jockey:'川田将雅',passage:[4,5],field_size:18,body_weight:480,popularity:3,rating:110,race_name:'NHKマイルC',grade:'G1',source:'JRA確認済み'},
        {date:'2026/03/21',venue:'中京',surface:'芝',distance:1400,going:'良',rank:1,last3f:33.6,jockey:'川田将雅',field_size:17,body_weight:474,popularity:1,rating:111,race_name:'ファルコンS',grade:'G3',source:'netkeiba確認済み'},
        {date:'2025/12/21',venue:'阪神',surface:'芝',distance:1600,going:'重',rank:2,last3f:35.1,jockey:'ルメール',field_size:14,body_weight:472,popularity:5,rating:114,race_name:'朝日杯FS',grade:'G1',source:'netkeiba確認済み'},
        {date:'2025/11/08',venue:'東京',surface:'芝',distance:1400,going:'良',rank:1,last3f:33.6,jockey:'ルメール',field_size:16,body_weight:468,popularity:1,rating:111,race_name:'京王杯2歳S',grade:'G2',source:'netkeiba確認済み'},
        {date:'2025/10/19',venue:'京都',surface:'芝',distance:1400,going:'良',rank:2,last3f:33.3,jockey:'川田将雅',field_size:7,body_weight:474,popularity:1,rating:105,race_name:'もみじS',grade:'L',source:'netkeiba確認済み'}
      ],
      '2019105496':[
        {date:'2026/03/29',venue:'中京',surface:'芝',distance:1200,going:'良',rank:2,last3f:32.5,jockey:'酒井学',passage:[13,11],field_size:18,body_weight:500,popularity:15,rating:114,race_name:'高松宮記念',grade:'G1',source:'JRA確認済み'},
        {date:'2026/02/10',venue:'東京',surface:'芝',distance:1600,going:'良',rank:8,last3f:32.9,jockey:'佐々木大輔',passage:[14,14],field_size:16,body_weight:518,popularity:10,rating:109,race_name:'東京新聞杯',grade:'G3',source:'JRA確認済み'},
        {date:'2025/11/16',venue:'東京',surface:'芝',distance:1400,going:'良',rank:2,last3f:32.5,jockey:'酒井学',field_size:18,body_weight:510,popularity:3,rating:107,race_name:'オーロカップ',grade:'L',source:'netkeiba確認済み'},
        {date:'2025/10/13',venue:'京都',surface:'芝',distance:1400,going:'良',rank:9,last3f:33.0,jockey:'酒井学',field_size:18,body_weight:512,popularity:15,rating:108,race_name:'MBSスワンS',grade:'G2',source:'netkeiba確認済み'},
        {date:'2025/06/08',venue:'東京',surface:'芝',distance:1600,going:'良',rank:15,last3f:35.2,jockey:'M.ディー',field_size:18,body_weight:524,popularity:12,rating:105,race_name:'安田記念',grade:'G1',source:'netkeiba確認済み'}
      ],
      '000a02c324':[
        {date:'2026/04/26',venue:'シャティン',surface:'芝',distance:1200,going:'良',rank:4,body_weight:534,jockey:'J.マクドナルド',race_name:'チェアマンズスプリントプライズ',grade:'G1',source:'JRA-VAN World確認済み'},
        {date:'2026/04/06',venue:'シャティン',surface:'芝',distance:1600,going:'良',rank:5,jockey:'Z.パートン',race_name:'チェアマンズトロフィー',grade:'G2',source:'JRA-VAN World確認済み'},
        {date:'2026/03/08',venue:'シャティン',surface:'芝',distance:1200,going:'良',rank:1,jockey:'Z.パートン',race_name:'ハンデ戦',grade:'海外ハンデ',source:'JRA-VAN World確認済み'},
        {date:'2026/01/25',venue:'シャティン',surface:'芝',distance:1200,going:'良',rank:3,jockey:'J.マクドナルド',race_name:'センテナリースプリントC',grade:'G1',source:'JRA-VAN World確認済み'},
        {date:'2025/12/14',venue:'シャティン',surface:'芝',distance:1200,going:'良',rank:3,jockey:'J.マクドナルド',race_name:'香港スプリント',grade:'G1',source:'JRA-VAN World確認済み'}
      ]
    };

    const CURRENT_LATEST_GRADES={
      'カルプスペルシュ':['20260613','函館SS','G3'],'クラスペディア':['20260809','CBC賞','G3'],
      'タマモイカロス':['20260809','CBC賞','G3'],'タマモブラックタイ':['20260809','CBC賞','G3'],
      'ティニア':['20260627','青函S','OP'],'ビッグシーザー':['20260802','アイビスSD','G3'],
      'フリッカージャブ':['20260705','北九州記念','G3'],'プロトポロス':['20260809','CBC賞','G3'],
      'ママコチャ':['20260329','高松宮記念','G1'],'メイショウヨゾラ':['20260711','会津S','3勝'],
      'ヤブサメ':['20260822','朱鷺S','L'],'ヨシノイースター':['20260705','北九州記念','G3']
    };
    const VERIFIED_HISTORY_ID_BY_NAME={
      'クラスペディア':'2022106394',
      'タマモイカロス':'2023103162',
      'ダイヤモンドノット':'2023105685',
      'ピューロマジック':'2021107058',
      'ファストネットワーク':'000a02c324',
      'ムイ':'2022102408',
      'レッドモンレーヴ':'2019105496'
    };

    function decorateKnownRaceGrades(){
      for(const h of horses||[]){
        const detail=CURRENT_LATEST_GRADES[clean(h.name)];
        if(!detail)continue;
        const [date,raceName,grade]=detail;
        const run=(h.history||[]).find(r=>String(r.date||'').replace(/\D/g,'')===date)||(h.history||[])[0];
        if(run){run.race_name=run.race_name||raceName;run.grade=run.grade||grade}
      }
    }

    function applyVerifiedHistories(){
      for(const h of horses||[]){
        const verifiedId=VERIFIED_HISTORY_ID_BY_NAME[clean(h.name)]||horseId(h);
        if(verifiedId==='2022106394'){
          h.history=(h.history||[]).filter(run=>{
            const date=String(run?.date||'').replace(/\D/g,'');
            return date!=='20260613'&&date!=='0613';
          });
        }
        const rows=VERIFIED_HISTORY_BY_ID[verifiedId];
        if(rows?.length){
          // Confirmed rows are enrichments, not replacements.  The live netkeiba
          // history parser often has the last-3F value while the manually verified
          // row has body weight / grade / rating.  Replacing the whole row here was
          // discarding valid last-3F values for Diamond Knot and Red Mon Reve.
          const current=normalizeHistory(h.history||[]);
          const byDate=new Map(current.map(run=>[String(run.date||'').replace(/\D/g,''),run]));
          for(const raw of rows){
            const verified=normalizeRun(raw);
            if(!verified)continue;
            const key=String(verified.date||'').replace(/\D/g,'');
            const existing=byDate.get(key);
            if(!existing){
              current.push(verified);
              byDate.set(key,verified);
              continue;
            }
            for(const [field,value] of Object.entries(verified)){
              const empty=existing[field]==null||existing[field]===''||(Array.isArray(existing[field])&&!existing[field].length);
              const usable=value!=null&&value!==''&&(!Array.isArray(value)||value.length);
              if(empty&&usable)existing[field]=value;
            }
            const jraVenues=new Set(['札幌','函館','福島','新潟','東京','中山','中京','京都','阪神','小倉']);
            if(verified.venue&&!jraVenues.has(verified.venue)&&validLast3f(raw?.last3f)===undefined)delete existing.last3f;
            existing.source='netkeiba取得＋確認済み補完';
          }
          applyHistory(h,current,'netkeiba取得＋JRA・馬ID確認済み補完');
        }
      }
      decorateKnownRaceGrades();
    }

    function responseHorseId(row){
      const direct=String(row?.netkeiba_horse_id||row?.horse_id||row?.id||'').trim();
      if(direct)return direct;
      const m=String(row?.url||'').match(/horse\/(\d+)/);
      return m?m[1]:'';
    }

    async function memoryRows(){
      try{
        if(typeof memoryApi==='function'){
          const value=await memoryApi('horse_memory',{names:horses.map(h=>h.name)});
          return value.rows||[];
        }
        const response=await fetch(MEMORY_API_URL,{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'horse_memory',names:horses.map(h=>h.name)})});
        const value=await response.json();
        return value.rows||[];
      }catch(error){
        console.warn('history memory',error);
        return [];
      }
    }

    async function fallbackRows(list){
      if(!list.length)return [];
      async function postHistory(url,body,timeoutMs){
        const controller=new AbortController();
        const timer=setTimeout(()=>controller.abort(),timeoutMs);
        try{
          const response=await fetch(url,{method:'POST',cache:'no-store',signal:controller.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
          const value=await response.json().catch(()=>({error:'応答を読み取れません'}));
          if(!response.ok)throw new Error(value.error||('HTTP '+response.status));
          return value.results||[];
        }finally{
          clearTimeout(timer);
        }
      }
      const raceUrlValue=String(raceUrl()||'');
      const raceIdMatch=raceUrlValue.match(/(?:race_id=|\/race\/)(20\d{10})/i);
      const currentRaceId=String(raceIdMatch?.[1]||(typeof raceMeta==='object'?raceMeta?.race_id||'':'')).replace(/\D/g,'');
      const exactItems=list.map(h=>({name:h.name,id:horseId(h)})).filter(x=>/^\d{10}$/.test(x.id));
      let exactResults=[];
      if(exactItems.length){
        try{exactResults=await postHistory(HISTORY_V3_API,{race_id:currentRaceId,items:exactItems},18000)}catch(error){console.warn('exact completed history',error)}
      }
      // The modal-first completed-history endpoint is authoritative here; do not fetch it a second time.
      const exactNames=new Set(exactResults.filter(x=>x.available&&Array.isArray(x.history)&&x.history.length).map(x=>clean(x.name)));
      const remaining=list.filter(h=>!exactNames.has(clean(h.name)));
      if(!remaining.length)return exactResults;
      const names=remaining.map(h=>h.name),horse_ids={};
      for(const h of remaining){const id=horseId(h);if(id)horse_ids[h.name]=id}
      const race_date=typeof raceMeta==='object'?(raceMeta?.race_date||raceMeta?.date||raceMeta?.raceDate||''):'';
      let fallbackResults=[];
      try{
        const chunks=[];
        for(let i=0;i<names.length;i+=4){const batchNames=names.slice(i,i+4);const batchIds=Object.fromEntries(Object.entries(horse_ids).filter(([name])=>batchNames.includes(name)));chunks.push({names:batchNames,horse_ids:batchIds});}
        const settled=await Promise.allSettled(chunks.map(chunk=>postHistory(FALLBACK_API,{...chunk,race_url:raceUrl(),race_date},18000)));
        for(const item of settled)if(item.status==='fulfilled')fallbackResults.push(...item.value);
        if(!fallbackResults.length)throw new Error('予備取得の全バッチが失敗');
      }catch(error){
        // Do not discard already fetched exact horse-ID histories when fallback fails.
        console.warn('history fallback unavailable; preserving exact-ID results',error);
      }
      const resolved=new Set(fallbackResults.filter(x=>x.available&&Array.isArray(x.history)&&x.history.length).map(x=>clean(x.name)));
      const retryHorses=remaining.filter(h=>!resolved.has(clean(h.name)));
      if(retryHorses.length){
        const retryNames=retryHorses.map(h=>h.name),retryIds={};
        for(const h of retryHorses){const id=horseId(h);if(id)retryIds[h.name]=id}
        try{
          const retried=await postHistory(FALLBACK_API,{names:retryNames,race_url:raceUrl(),race_date,horse_ids:retryIds},7000);
          const retryByName=new Map(retried.map(x=>[clean(x.name),x]));
          for(let i=0;i<fallbackResults.length;i++){
            if(!fallbackResults[i]?.available&&retryByName.get(clean(fallbackResults[i]?.name))?.available)fallbackResults[i]=retryByName.get(clean(fallbackResults[i].name));
          }
          for(const row of retried)if(!fallbackResults.some(x=>clean(x.name)===clean(row.name)))fallbackResults.push(row);
        }catch(error){console.warn('history retry',error)}
      }
      // Enrich fallback history records as well as exact-ID records. The initial
      // fallback path can supply 5 runs without race_id/field_size; merge only
      // when race attributes identify exactly one run for the same horse.
      if(exactItems.length&&fallbackResults.some(x=>Array.isArray(x.history)&&x.history.some(r=>!/^20\d{10}$/.test(String(r.race_id||''))||!(Number(r.field_size)>=2)||!String(r.going||'').trim()))){
        try{
          const extra=await postHistory('https://qhzccahbevnqaoxdfnbx.supabase.co/functions/v1/netkeiba-completed-history-independent-v3',{race_id:currentRaceId,items:exactItems},18000);
          const normDate=v=>{
            const s=String(v||'').normalize('NFKC').trim();
            const m=s.match(/(20\d{2})\s*[年./-]\s*(\d{1,2})\s*[月./-]\s*(\d{1,2})/);
            if(m)return m[1]+String(+m[2]).padStart(2,'0')+String(+m[3]).padStart(2,'0');
            const digits=s.replace(/\D/g,'');
            return digits.slice(0,8);
          };
          const normVenue=v=>clean(v).replace(/競馬場|競馬/g,'').trim();
          const normSurface=v=>{const s=clean(v);if(/ダート|ダ/.test(s))return'ダート';if(/芝/.test(s))return'芝';if(/障/.test(s))return'障害';return''};
          const extraById=new Map(extra.filter(x=>/^\d{10}$/.test(String(x.id||''))).map(x=>[String(x.id),x]));
          const extraByName=new Map(extra.map(x=>[clean(x.name),x]));
          for(const item of fallbackResults){
            const id=String(item.id||item.horse_id||'');
            const more=extraById.get(id)||extraByName.get(clean(item.name));
            if(!Array.isArray(item.history))continue;
            if(Array.isArray(more?.excluded_runs)&&more.excluded_runs.length){
              item.excluded_runs=more.excluded_runs;
              item.history=removeExcludedRuns(item.history,more.excluded_runs);
            }
            if(!Array.isArray(more?.history))continue;
            // Rebuild five completed runs from the same horse ID, excluding the target race.
            if(String(id||'')===String(more.id||'')){
              const currentRaceDigits=String(currentRaceId||'').replace(/\\D/g,'');
              const targetDateNumber=raceDateNumber();
              const dateNumber=r=>{const d=normDate(r.date);return /^20\\d{6}$/.test(d)?Number(d):0};
              const isTargetOrLater=r=>{
                const rid=String(r.race_id||r.raceId||'').replace(/\\D/g,'');
                return (!!currentRaceDigits&&rid===currentRaceDigits)||(!!targetDateNumber&&dateNumber(r)>=targetDateNumber);
              };
              const key=r=>[normDate(r.date),normVenue(r.venue),normSurface(r.surface),Number(r.distance)||0,Number(r.rank)||0].join('|');
              const merged=[],seen=new Map();
              for(const run of [...item.history,...more.history]){
                if(!run||isTargetOrLater(run)||!normDate(run.date)||!normVenue(run.venue)||!normSurface(run.surface)||!(Number(run.distance)>0)||!(Number(run.rank)>0))continue;
                const k=key(run),prior=seen.get(k);
                if(prior){
                  const n=Number(run.field_size);
                  if(!(Number(prior.field_size)>=2&&Number(prior.field_size)<=30)&&n>=2&&n<=30)prior.field_size=n;
                  if(!String(prior.going||'').trim()&&String(run.going||'').trim())prior.going=run.going;
                  if(!/^20\\d{10}$/.test(String(prior.race_id||''))&&/^20\\d{10}$/.test(String(run.race_id||'')))prior.race_id=String(run.race_id);
                }else{const copy={...run};seen.set(k,copy);merged.push(copy)}
              }
              merged.sort((a,b)=>normDate(b.date).localeCompare(normDate(a.date)));
              item.history=merged.slice(0,5);
            }
            item.history=item.history.map(run=>{
              const matches=more.history.filter(candidate=>{
                if(normDate(run.date)!==normDate(candidate.date)||normSurface(run.surface)!==normSurface(candidate.surface)||Number(run.distance)!==Number(candidate.distance)||Number(run.rank)!==Number(candidate.rank))return false;
                const a=normVenue(run.venue),b=normVenue(candidate.venue);
                return !!a&&!!b&&a===b;
              });
              if(matches.length!==1)return run;
              const candidate=matches[0],merged={...run};
              const rid=String(candidate.race_id||candidate.raceId||'');
              const size=Number(candidate.field_size??candidate.fieldSize??candidate.num_horses??candidate.horse_count);
              if(!/^20\d{10}$/.test(String(merged.race_id||''))&&/^20\d{10}$/.test(rid))merged.race_id=rid;
              if(!(Number(merged.field_size)>=2&&Number(merged.field_size)<=30)&&size>=2&&size<=30)merged.field_size=size;
              if(!String(merged.going||'').trim()&&String(candidate.going||'').trim())merged.going=candidate.going;
              return merged;
            });
          }
        }catch(error){console.warn('fallback history identity enrichment skipped',error)}
      }
      const byName=new Map(exactResults.map(x=>[clean(x.name),x]));
      for(const row of fallbackResults){
        const key=clean(row.name),prior=byName.get(key);
        if(!prior?.available){
          byName.set(key,{...row,excluded_runs:[...(prior?.excluded_runs||[]),...(row.excluded_runs||[])]});
        }else if(Array.isArray(row.excluded_runs)&&row.excluded_runs.length){
          prior.excluded_runs=[...(prior.excluded_runs||[]),...row.excluded_runs];
        }
      }
      return [...byName.values()];
    }

    function sanitizeAllHistories(){
      for(const h of horses||[]){
        h.history=normalizeHistory(h.history||[]);
        if(Array.isArray(h.jra_history))h.jra_history=normalizeHistory(h.jra_history);
      }
    }

    function cachedWinRecord(h){
      const no=String(+(h?.no||0));
      const win=(typeof oddsCache!=='undefined'&&oddsCache?.win)||{};
      if(win[no]!=null)return win[no];
      if(Array.isArray(win))return win.find(x=>String(+(x?.no??x?.horse_no??x?.number))===no)||null;
      return Object.entries(win).find(([key,value])=>String(+key)===no||(value&&typeof value==='object'&&String(+(value.no??value.horse_no??value.number))===no))?.[1]||null;
    }

    function officialOddsCache(){
      if(typeof oddsCache==='undefined'||!oddsCache)return false;
      const marketCount=Object.keys(oddsCache.wide||{}).length+Object.keys(oddsCache.trio||{}).length;
      if(marketCount>0)return true;
      const sources=[oddsCache.source,oddsCache.odds_type,...Object.values(oddsCache.win||{}).slice(0,4).map(x=>x&&typeof x==='object'?x.source:'')]
        .filter(Boolean).join(' ');
      return /(?:JRA|公式|実オッズ|ACTUAL|OFFICIAL)/i.test(sources)&&!/(?:予想|FORECAST)/i.test(sources);
    }

    function clearPreentryOdds(list=horses||[]){
      if(!isNetkeiba())return;
      // odds APIから実際の発売オッズを取得済みなら消さない。
      // 出馬表に一時的に混ざる予想値だけを取込直後に除去する。
      const currentId=(raceUrl().match(/race_id=(\d+)/)||[])[1]||'';
      const cacheId=typeof oddsCache!=='undefined'?String(oddsCache?.race_id||''):'';
      const liveCount=cacheId===currentId?Object.keys((typeof oddsCache!=='undefined'&&oddsCache?.win)||{}).length:0;
      if(liveCount&&officialOddsCache())return;
      for(const h of list){
        h.odds=null;
        h.popularity=null;
        h.forecast_odds=null;
        h.forecast_popularity=null;
        h.netkeiba_forecast_snapshot=false;
      }
      try{oddsCache={race_id:'',win:{},wide:{},trio:{},fetched_at:null}}catch(_){}
    }

    // 予想単勝とは別に、買い目で使う実オッズ（単勝・ワイド・3連複）は
    // keiba-odds v8 を唯一の入口にする。旧処理は取得失敗時でも空の
    // キャッシュを採用してしまい、単勝だけ残ることがあった。
    const LIVE_ODDS_API='https://qhzccahbevnqaoxdfnbx.supabase.co/functions/v1/keiba-odds';
    const baseOddsApi=typeof oddsApi==='function'?oddsApi:null;
    let officialOddsPromise=null;
    function oddsRaceIdFromUrl(url){
      const raw=String(url||'');
      const direct=(raw.match(/race_id=(20\d{10})/)||[])[1];
      if(direct)return direct;
      // JRAスマホ出馬表: sw01ddd + 曜日 + 場コード + 年 + 回 + 日 + R
      const jra=raw.match(/sw01ddd\d{2}(\d{2})(20\d{2})(\d{2})(\d{2})(\d{2})/i);
      return jra ? jra[2]+jra[1]+jra[3]+jra[4]+jra[5] : '';
    }
    async function loadOfficialOddsV8({force=false}={}){
      const race_id=oddsRaceIdFromUrl(raceUrl());
      if(!race_id)throw new Error('オッズ取得用のレースIDを確認できません');
      const current=typeof oddsCache!=='undefined'&&oddsCache?oddsCache:{race_id:'',win:{},wide:{},trio:{}};
      const cachedEnough=String(current.race_id||'')===race_id&&Object.keys(current.win||{}).length&&Object.keys(current.wide||{}).length&&Object.keys(current.trio||{}).length;
      if(!force&&cachedEnough)return current;
      if(officialOddsPromise)return officialOddsPromise;
      officialOddsPromise=(async()=>{try{
        const controller=new AbortController();
        const timer=setTimeout(()=>controller.abort(),30000);
        let response,value;
        try{
          response=await fetch(LIVE_ODDS_API,{method:'POST',cache:'no-store',signal:controller.signal,headers:{'Content-Type':'application/json','Cache-Control':'no-cache'},body:JSON.stringify({race_id})});
          value=await response.json().catch(()=>({error:'オッズAPIの応答を読めません'}));
        }finally{clearTimeout(timer)}
        if(!response.ok)throw new Error(value.error||('HTTP '+response.status));
        const win=value.win&&typeof value.win==='object'?value.win:{};
        const wide=value.wide&&typeof value.wide==='object'?value.wide:{};
        const trio=value.trio&&typeof value.trio==='object'?value.trio:{};
        const counts={win:Object.keys(win).length,wide:Object.keys(wide).length,trio:Object.keys(trio).length};
        // 空応答は有効な新値ではない。直前の正常値を絶対に消さない。
        if(!counts.win&&!counts.wide&&!counts.trio)throw new Error('実オッズが空です');
        oddsCache={
          race_id,win,wide,trio,
          fetched_at:value.fetched_at||new Date().toISOString(),
          // clearPreentryOdds() は「予想値だけ」を消す。ここは v8 の
          // 発売オッズなので、オブジェクトのまま渡さず明示的に実値扱いにする。
          source:'netkeiba-odds-v8 ACTUAL',
          source_detail:value.source||{},
          odds_type:'actual',
          counts
        };
        return oddsCache;
      }catch(error){
        // 実オッズの取得済みキャッシュがあれば保持して画面を壊さない。
        // 出馬表に含まれる一部の単勝だけは成功扱いにしない。
        if(String(current.race_id||'')===race_id&&officialOddsCache()&&(Object.keys(current.win||{}).length||Object.keys(current.wide||{}).length||Object.keys(current.trio||{}).length))return current;
        if(baseOddsApi)return baseOddsApi({force});
        throw error;
      }})();
      try{return await officialOddsPromise}finally{officialOddsPromise=null}
    }
    oddsApi=loadOfficialOddsV8;

    let forecastPromise=null;
    let forecastAutoRetryKey='';
    let forecastMeta={status:'idle',raceKey:'',oddsType:'unavailable',count:0,officialDatetime:null,error:''};

    function netkeibaMarketFor(h){
      const base=(horses||[]).find(x=>clean(x.name)===clean(h?.name))||h||{};
      const actualOdds=Number(base.netkeiba_actual_odds);
      const actualPopularity=Number(base.netkeiba_actual_popularity);
      if(Number.isFinite(actualOdds)&&actualOdds>1){
        return {odds:actualOdds,popularity:Number.isFinite(actualPopularity)&&actualPopularity>0?actualPopularity:null,type:'actual'};
      }
      const forecastOdds=Number(base.netkeiba_forecast_odds);
      const forecastPopularity=Number(base.netkeiba_forecast_popularity);
      if(Number.isFinite(forecastOdds)&&forecastOdds>1){
        return {odds:forecastOdds,popularity:Number.isFinite(forecastPopularity)&&forecastPopularity>0?forecastPopularity:null,type:'forecast',snapshot:!!base.netkeiba_forecast_snapshot};
      }
      return null;
    }

    async function loadNetkeibaForecast(list=horses||[],url=raceUrl()){
      const targetList=Array.isArray(list)?list:[];
      const names=[...new Set(targetList.map(h=>String(h?.name||'').trim()).filter(Boolean))];
      const raceId=(String(url||'').match(/race_id=(\d{12})/)||[])[1]||'';
      const raceKey=raceId+'|'+names.map(clean).join('|');
      if(!raceId||!names.length||!/netkeiba\.com/i.test(String(url||'')))return forecastMeta;
      if(forecastMeta.status==='ready'&&forecastMeta.raceKey===raceKey&&forecastMeta.count===names.length)return forecastMeta;
      if(forecastPromise&&forecastMeta.raceKey===raceKey)return forecastPromise;
      forecastMeta={status:'loading',raceKey,oddsType:'unavailable',count:0,officialDatetime:null,error:''};
      const controller=new AbortController();
      const timer=setTimeout(()=>controller.abort(),15000);
      forecastPromise=(async()=>{
        try{
          let value=null;
          // netkeiba can briefly return an empty odds map while refreshing its
          // forecast. Retry once only; never loop or wait indefinitely.
          for(let attempt=0;attempt<3;attempt++){
            const response=await fetch(FORECAST_API,{
              method:'POST',cache:'no-store',signal:controller.signal,
              headers:{'Content-Type':'application/json'},
              body:JSON.stringify({url,names})
            });
            value=await response.json().catch(()=>({error:'応答を読み取れません'}));
            if(!response.ok)throw new Error(value.error||('HTTP '+response.status));
            const valid=(Array.isArray(value.results)?value.results:[]).filter(row=>Number.isFinite(+row?.odds)&&+row.odds>1).length;
            if(valid===names.length||attempt===2)break;
            await new Promise(resolve=>setTimeout(resolve,attempt===0?700:1600));
          }
          const oddsType=value.odds_type==='forecast'?'forecast':(/^(middle|result)$/.test(String(value.odds_status||''))?'actual':'unavailable');
          const rows=Array.isArray(value.results)?value.results:[];
          const validRows=rows.filter(row=>Number.isFinite(+row?.odds)&&+row.odds>1);
          if(!validRows.length)throw new Error('netkeiba予想オッズが一時的に空です');
          const globalList=typeof horses!=='undefined'&&Array.isArray(horses)?horses:[];
          const targets=[...new Set([...targetList,...globalList])];
          for(const target of targets){
            const row=rows.find(x=>clean(x.name)===clean(target.name));
            const odds=Number(row?.odds),popularity=Number(row?.popularity);
            // Keep the last successful value if this one bounded retry still
            // returns an empty row. A transient upstream blank must not erase odds.
            if(!(Number.isFinite(odds)&&odds>1))continue;
            delete target.netkeiba_forecast_odds;
            delete target.netkeiba_forecast_popularity;
            delete target.netkeiba_actual_odds;
            delete target.netkeiba_actual_popularity;
            if(oddsType==='forecast'){
              target.netkeiba_forecast_odds=odds;
              target.netkeiba_forecast_popularity=Number.isFinite(popularity)&&popularity>0?popularity:null;
              target.netkeiba_forecast_snapshot=row?.odds_source==='last_successful_forecast';
            }else if(oddsType==='actual'){
              target.netkeiba_actual_odds=odds;
              target.netkeiba_actual_popularity=Number.isFinite(popularity)&&popularity>0?popularity:null;
            }
          }
          const count=names.filter(name=>targets.some(h=>clean(h.name)===clean(name)&&netkeibaMarketFor(h))).length;
          forecastMeta={status:'ready',raceKey,oddsType,count,officialDatetime:value.official_datetime||null,snapshotCount:Number(value.snapshot_count)||0,error:''};
          forecastAutoRetryKey='';
          if(typeof evaluated!=='undefined'&&Array.isArray(evaluated)&&evaluated.length){rerenderBodyAwareRanking();try{if(typeof window.__refreshRankingProbabilityV337==='function')window.__refreshRankingProbabilityV337()}catch(_){} }
          scheduleOddsFix();
          return forecastMeta;
        }catch(error){
          forecastMeta={status:'error',raceKey,oddsType:'unavailable',count:0,officialDatetime:null,error:error?.name==='AbortError'?'時間切れ':String(error?.message||error)};
          if(forecastAutoRetryKey!==raceKey){
            forecastAutoRetryKey=raceKey;
            setTimeout(()=>{
              const currentId=(raceUrl().match(/race_id=(\d{12})/)||[])[1]||'';
              if(currentId===raceId)loadNetkeibaForecast(horses,raceUrl()).catch(()=>{});
            },3000);
          }
          if(typeof evaluated!=='undefined'&&Array.isArray(evaluated)&&evaluated.length){rerenderBodyAwareRanking();try{if(typeof window.__refreshRankingProbabilityV337==='function')window.__refreshRankingProbabilityV337()}catch(_){} }
          scheduleOddsFix();
          return forecastMeta;
        }finally{
          clearTimeout(timer);
          forecastPromise=null;
        }
      })();
      return forecastPromise;
    }
    window.__loadNetkeibaForecastV59=loadNetkeibaForecast;
    window.__getNetkeibaForecastState=()=>({...forecastMeta});

    // 本体の旧クリック処理は旧 oddsApi を閉じ込めている環境があるため、
    // AI分析・買い目の入口はここで直接 v8 を呼ぶ。Safariでの空キャッシュ
    // 上書きを避け、クライアント側の連続ポーリングもしない。
    function bindOfficialOddsActions(){
      const analyzeButton=document.getElementById('analyze');
      const makeButton=document.getElementById('make');
      const run=async(mode)=>{
        try{
          if(!Array.isArray(horses)||!horses.length)throw new Error('先に出馬表を取り込んでください。');
          status('raceStatus',mode==='analysis'?'実オッズを取得してAI分析中…':'実オッズを取得して買い目を作成中…');
          await loadOfficialOddsV8({force:true});
          evalAll();
          generateTickets();
          try{recordAnalysisAudit()}catch(_){}
          if(mode==='analysis')tab('analysis');
          try{await savePredictionSnapshot(mode==='analysis'?'AI分析確定':'買い目確定');await refreshMemoryStats(false)}catch(_){}
        }catch(error){
          const message=error?.message||String(error);
          if(mode==='analysis')status('raceStatus',message,true);
          else document.getElementById('ticket').innerHTML=`<div class="status err">${message}</div>`;
        }
      };
      if(analyzeButton&&!analyzeButton.dataset.officialOddsV8){
        analyzeButton.dataset.officialOddsV8='1';
        analyzeButton.onclick=()=>run('analysis');
      }
      if(makeButton&&!makeButton.dataset.officialOddsV8){
        makeButton.dataset.officialOddsV8='1';
        makeButton.onclick=()=>run('make');
      }
    }
    bindOfficialOddsActions();

    function historyNeedsRefresh(h){
      const rows=h?.history||[];
      const bodies=rows.filter(run=>Number.isFinite(+run.body_weight)&&+run.body_weight>=300).length;
      const grades=rows.filter(run=>normalizeGrade(run.grade||run.race_name)).length;
      const domestic=new Set(['札幌','函館','福島','新潟','東京','中山','中京','京都','阪神','小倉']);
      const missingDomesticLast3f=rows.some(run=>domestic.has(String(run.venue||''))&&validLast3f(run.last3f)===undefined);
      const missingFieldSize=rows.some(run=>!(Number(run.field_size)>=2));
      const missingGoing=rows.some(run=>!String(run.going||'').trim());
      return rows.length<5||bodies===0||grades<Math.min(3,rows.length)||missingDomesticLast3f||missingFieldSize||missingGoing;
    }

    function applyCurrentRoster(list=horses||[],url=raceUrl()){
      for(const h of list||[]){
        const roster=importedRosterByName.get(clean(h.name));
        if(!roster)continue;
        if(roster.jockey){h.jockey=roster.jockey;h.rider=roster.jockey;}
        if(roster.sex_age)h.sex_age=roster.sex_age;
        if(Number.isFinite(+roster.carried_weight))h.carried_weight=+roster.carried_weight;
      }
      if(/netkeiba\.com/i.test(String(url||''))&&window.__preentryMode){
        const date=raceDateNumber();
        const year=date?Math.floor(date/10000):0;
        const month=date?Math.floor(date/100)%100:0;
        const day=date?date%100:0;
        const releaseAt=date?Date.UTC(year,month-1,day,5,0,0):Infinity;
        if(Date.now()<releaseAt){
          for(const h of list||[]){
            const imported=Number.isFinite(+h.body_weight)&&+h.body_weight>=300
              ?Math.round(+h.body_weight)
              :(Number.isFinite(+h.weight)&&+h.weight>=300?Math.round(+h.weight):null);
            h.body_weight=null;
            if(Number.isFinite(+h.weight)&&+h.weight>=300)h.weight=null;
          }
        }
      }
      for(const h of list||[]){
        const currentBody=Number(h.__currentBodyWeightV370);
        if(Number.isFinite(currentBody)&&currentBody>=300&&currentBody<=700){
          h.body_weight=currentBody;
          h.weight=currentBody;
        }
      }
      if(!String(url||'').includes(CURRENT_RACE_ID))return list;
      const byName=new Map((list||[]).map(h=>[clean(h.name),h]));
      CURRENT_RACE_ROSTER.forEach((row,index)=>{
        const h=byName.get(clean(row.name));
        if(!h)return;
        h.no=index+1;
        h.sex_age=row.sex_age;
        h.carried_weight=row.carried_weight;
        h.jockey=row.jockey;
        h.rider=row.jockey;
        if(row.sire)h.sire=row.sire;
        if(row.dam)h.dam=row.dam;
        if(row.damsire)h.damsire=row.damsire;
        if(Date.now()<CURRENT_BODY_WEIGHT_RELEASE_AT){
          const last=Number.isFinite(+h.body_weight)&&+h.body_weight>=300?+h.body_weight:(Number.isFinite(+h.weight)&&+h.weight>=300?+h.weight:null);
          h.body_weight=null;
          h.weight=null;
        }
        h.provisional=true;
        h.provisional_no=true;
      });
      // The current announced weight must win over the pre-entry/history reset.
      for(const h of list||[]){
        const currentBody=Number(h.__currentBodyWeightV370);
        if(Number.isFinite(currentBody)&&currentBody>=300&&currentBody<=700){
          h.body_weight=currentBody;
          h.weight=currentBody;
        }
      }
      return list;
    }

    function correctCourseMetadata(){
      const venue=document.getElementById('venue')?.value||'';
      const turns={札幌:'右',函館:'右',福島:'右',新潟:'左',東京:'左',中山:'右',中京:'左',京都:'右',阪神:'右',小倉:'右'};
      if(typeof raceMeta==='object'&&raceMeta&&turns[venue]){
        raceMeta.turn=turns[venue];
        if(raceUrl().includes(CURRENT_RACE_ID)&&venue==='阪神'&&+(document.getElementById('distance')?.value||0)===1200)raceMeta.course_layout='内';
      }
    }

    function fixOddsPresentation(){
      if(!isNetkeiba())return;
      // Do not overwrite rendered odds. The odds renderer owns this text.
      ['evidence','raceStatus'].forEach(id=>{
        const el=document.getElementById(id);
        if(!el)return;
        let s=el.innerHTML;
        s=s.replace(/予想オッズ：netkeiba掲載値を使用（JRA実オッズ未反映）/g,'netkeiba予想オッズ・人気を表示（AI指数と妙味判定には未使用）');
        s=s.replace(/オッズ：netkeiba予想オッズを参考（JRA実オッズ未反映）/g,'netkeiba予想オッズ・人気を表示（AI指数と妙味判定には未使用）');
        s=s.replace(/オッズ：単勝\s*0頭・ワイド\s*0点・3連複\s*0点反映/g,'netkeiba予想オッズ・人気を表示（AI指数と妙味判定には未使用）');
        if(s!==el.innerHTML)el.innerHTML=s;
      });
    }

    let oddsFixTimer=0;
    const scheduleOddsFix=()=>{
      clearTimeout(oddsFixTimer);
      oddsFixTimer=setTimeout(fixOddsPresentation,70);
    };

    const historyRecencyWeights=[1,.82,.68,.56,.46];

    const courseGroups={
      rightPower:['阪神','中山','京都','シャティン'],
      leftPower:['東京','中京'],
      compact:['札幌','函館','福島','小倉'],
      flatWide:['新潟']
    };
    const courseGroup=venue=>Object.entries(courseGroups).find(([,venues])=>venues.includes(String(venue||'')))?.[0]||'';
    function courseSimilarity(target,actual){
      target=String(target||'');actual=String(actual||'');
      if(!target||!actual)return 0;
      if(target===actual)return 1;
      const a=courseGroup(target),b=courseGroup(actual);
      if(a&&a===b)return .68;
      if((a==='rightPower'&&b==='compact')||(a==='compact'&&b==='rightPower'))return .48;
      if((a==='rightPower'&&b==='leftPower')||(a==='leftPower'&&b==='rightPower'))return .42;
      return .34;
    }
    window.__courseSimilarityV58=courseSimilarity;

    function historyGradeFeature(rows){
      const hist=normalizeHistory(rows||[]).slice(0,5);
      let n=0,d=0,count=0;
      hist.forEach((run,index)=>{
        const grade=normalizeGrade(run.grade||run.race_name);
        if(!grade)return;
        const rank=+run.rank;
        const field=Math.max(rank,+run.field_size||18,2);
        const performance=Math.max(35,100-((rank-1)/Math.max(1,field-1))*65);
        const rating=Number.isFinite(+run.rating)&&+run.rating>=70?Math.max(45,Math.min(100,(+run.rating-80)*1.65+50)):null;
        const value=gradeBase(grade)*.68+performance*.22+(rating??gradeBase(grade))*.10;
        const w=historyRecencyWeights[index]||.4;
        n+=value*w;d+=w;count++;
      });
      return {score:+(d?n/d:68).toFixed(1),count,label:count?`${count}走を評価`:'格情報なし・中立'};
    }
    window.__historyGradeFeatureV58=historyGradeFeature;
    function expectedLast3f(run){
      const distance=+(run?.distance||document.getElementById('distance')?.value||1200);
      const surface=String(run?.surface||document.getElementById('surface')?.value||'芝');
      let base;
      if(surface==='ダート'){
        if(distance<=1000)base=36.0;
        else if(distance<=1200)base=36.5;
        else if(distance<=1400)base=37.0;
        else if(distance<=1600)base=37.3;
        else base=38.0+(Math.max(0,distance-1800)/400)*.35;
      }else{
        if(distance<=1000)base=32.8;
        else if(distance<=1200)base=34.4;
        else if(distance<=1400)base=34.6;
        else if(distance<=1600)base=34.8;
        else if(distance<=1800)base=35.0;
        else base=35.1+(Math.max(0,distance-2000)/500)*.25;
      }
      const going=String(run?.going||'');
      if(surface==='芝'){
        if(going==='稍重')base+=.35;
        else if(going==='重')base+=.75;
        else if(going==='不良')base+=1.15;
      }else{
        if(going==='稍重')base-=.10;
        else if(going==='重')base-=.20;
      }
      return base;
    }

    function scoreBalancedHistory(rows){
      const hist=normalizeHistory(rows||[]).slice(0,5);
      if(!hist.length)return {
        available:false,speed:50,last3f:50,form:50,closing:50,
        distance:50,course:50,going:50,
        samples:{form:0,closing:0,distance:0,course:0,going:0},source:'未取得'
      };
      const targetVenue=document.getElementById('venue')?.value||'';
      const targetDistance=+(document.getElementById('distance')?.value||0);
      const targetGoing=document.getElementById('going')?.value||'';
      let formN=0,formD=0,distN=0,distD=0,courseN=0,courseD=0,goingN=0,goingD=0,closingN=0,closingD=0;
      let courseExact=0,courseSimilar=0;
      hist.forEach((run,index)=>{
        const weight=historyRecencyWeights[index]||.4;
        const rank=+run.rank;
        const field=Math.max(rank,+run.field_size||18,2);
        const performance=Number.isFinite(rank)&&rank>0
          ? Math.max(35,100-((rank-1)/Math.max(1,field-1))*65)
          : null;
        if(performance!==null){
          formN+=performance*weight;formD+=weight;
          if(Number.isFinite(+run.distance)){
            const proximity=Math.max(.15,1-Math.abs(+run.distance-targetDistance)/800);
            distN+=performance*weight*proximity;distD+=weight*proximity;
          }
          if(run.venue&&(!run.surface||run.surface===(document.getElementById('surface')?.value||'芝'))){
            const similarity=courseSimilarity(targetVenue,run.venue);
            const distanceFit=Number.isFinite(+run.distance)?Math.max(.25,1-Math.abs(+run.distance-targetDistance)/800):.5;
            if(similarity){
              const courseWeight=weight*similarity*distanceFit;
              courseN+=performance*courseWeight;courseD+=courseWeight;
              if(similarity===1)courseExact++;else courseSimilar++;
            }
          }
          if(run.going&&run.going===targetGoing){goingN+=performance*weight;goingD+=weight}
        }
        const last3f=validLast3f(run.last3f);
        if(last3f!==undefined){
          // 距離・芝ダート・馬場別の標準値との差を点数化する。
          // 短距離の33秒台を一律100点にせず、35～97点に分散させる。
          const closing=Math.max(35,Math.min(97,75+(expectedLast3f(run)-last3f)*9.5));
          closingN+=closing*weight;closingD+=weight;
        }
      });
      const rawForm=+(formD?formN/formD:65).toFixed(1);
      // 近走は有効走数に応じて中立値68へ収束させ、2走だけなら40%の確信度にする。
      const credibility=Math.min(1,hist.length/5);
      const form=+(68+(rawForm-68)*credibility).toFixed(1);
      const closing=+(closingD?closingN/closingD:65).toFixed(1);
      const grade=historyGradeFeature(hist);
      return {
        available:true,
        // 現在版の speed/last3f と旧描画の form/closing の両方へ同じ値を渡す。
        speed:form,
        last3f:closing,
        form,
        closing,
        distance:+(distD?distN/distD:70).toFixed(1),
        course:+(courseD?courseN/courseD:65).toFixed(1),
        going:+(goingD?goingN/goingD:70).toFixed(1),
        grade:grade.score,
        gradeSamples:grade.count,
        courseBasis:{exact:courseExact,similar:courseSimilar,label:`同競馬場${courseExact}走＋類似形状${courseSimilar}走`},
        samples:{form:+formD.toFixed(2),closing:+closingD.toFixed(2),distance:+distD.toFixed(2),course:+courseD.toFixed(2),going:+goingD.toFixed(2)},
        source:'netkeiba距離別上がり・コース形状・レース格補正'
      };
    }

    const preservedCourseScoreLocalHistory=scoreLocalHistory;
    scoreLocalHistory=function(rows){
      return typeof preservedCourseScoreLocalHistory==='function'
        ? preservedCourseScoreLocalHistory(rows)
        : scoreBalancedHistory(rows);
    };

    function bodyWeightFeature(h){
      const current=Number.isFinite(+h?.body_weight)&&+h.body_weight>=300?Math.round(+h.body_weight):null;
      const historyWeight=(h?.history||[]).find(run=>Number.isFinite(+run.body_weight)&&+run.body_weight>=300)?.body_weight;
      const previous=Number.isFinite(+historyWeight)
        ?Math.round(+historyWeight)
        :(Number.isFinite(+h?.last_body_weight)&&+h.last_body_weight>=300?Math.round(+h.last_body_weight):null);
      if(!current){
        return {score:75,current:null,previous,change:null,published:false,label:previous?`未発表（前走${previous}kg・評価は中立）`:'未発表（評価は中立）'};
      }
      if(!previous){
        return {score:75,current,previous:null,change:null,published:true,label:`${current}kg（前走比較なし・評価は中立）`};
      }
      const change=current-previous;
      const rate=Math.abs(change)/previous*100;
      let score=80;
      if(rate>1.5)score=75;
      if(rate>3)score=68;
      if(rate>5)score=58;
      // 大幅減は消耗の可能性を考えて同率の増加より少し慎重に扱う。
      if(change<0&&rate>2)score-=3;
      score=Math.max(50,Math.min(84,score));
      const sign=change>0?'+':'';
      return {score,current,previous,change,published:true,label:`${current}kg（${sign}${change}kg）`};
    }
    window.__bodyWeightFeatureV57=bodyWeightFeature;

    function currentRaceActualOdds(h){
      const netkeiba=netkeibaMarketFor(h);
      if(netkeiba?.type==='actual')return netkeiba.odds;
      if(!officialOddsCache())return null;
      const record=cachedWinRecord(h);
      let fromCache=null;
      try{fromCache=typeof oddsNumber==='function'?oddsNumber(record):Number(record?.odds??record)}catch(_){}
      const direct=[fromCache,h?.actual_odds,h?.winOdds,h?.odds].map(Number).find(x=>Number.isFinite(x)&&x>1);
      return direct||null;
    }

    function currentRaceActualPopularity(h){
      if(!officialOddsCache())return null;
      const record=cachedWinRecord(h);
      const popularity=Number(record&&typeof record==='object'?(record.popularity??record.pop??record.rank):null);
      return Number.isInteger(popularity)&&popularity>0?popularity:null;
    }

    function addAnalysisEvidence(){
      const evidence=document.getElementById('evidence');
      if(evidence){
        evidence.querySelector?.('[data-grade-odds-evidence]')?.remove();
        const line=document.createElement('div');
        line.dataset.gradeOddsEvidence='1';
        const forecastCount=(horses||[]).filter(h=>netkeibaMarketFor(h)?.type==='forecast').length;
        const snapshotCount=(horses||[]).filter(h=>netkeibaMarketFor(h)?.snapshot).length;
        line.textContent=`追加評価：過去走のレース格 10% / 馬体重 6%。上がりが掲載されていない馬は上がり18%を減点せず、残る実データ軸へ比率再配分。netkeiba予想オッズ・人気 ${forecastCount}/${horses.length}頭（表示のみ・AI指数と妙味判定には未使用${snapshotCount?`／外国馬${snapshotCount}頭は直近正常取得値`:''}）。`;
        evidence.appendChild(line);
      }
      const profile=document.getElementById('courseProfile');
      if(profile){
        const venue=document.getElementById('venue')?.value||'';
        const surface=document.getElementById('surface')?.value||'';
        const distance=document.getElementById('distance')?.value||'';
        const turn=(typeof raceMeta==='object'&&raceMeta?.turn)||({札幌:'右',函館:'右',福島:'右',新潟:'左',東京:'左',中山:'右',中京:'左',京都:'右',阪神:'右',小倉:'右'}[venue]||'');
        const courseDescription=venue==='阪神'&&surface==='芝'&&+distance===2000
          ?'右回り・内回り。コーナー4回とゴール前の急坂を考慮し、内回り向きの機動力と持続力をコース適性へ反映。'
          :`${turn}回り・直線形状・坂・コーナー数をコース適性へ反映。`;
        profile.innerHTML=`<b>コース・馬場補正：</b> ${venue} ${surface}${distance}m・${turn}<br>JRAコース基礎補正：${courseDescription}<br>最終指数の主ウェイト：近走 22.0% / 上がり 18.0% / コース 14.0%`;
        const line=document.createElement('div');
        line.dataset.courseBasis='1';
        line.className='small';
        line.style.marginTop='6px';
        line.textContent=`コース指数の根拠：${venue}${distance}mの同競馬場実績を最優先し、同じ回り・直線形状・坂の近い競馬場と距離差を段階補正。着順を頭数で正規化し、直近ほど重く評価。`;
        profile.appendChild(line);
      }
    }

    function improveHorseHistoryPresentation(){
      const cards=[...document.querySelectorAll('#horses .card')];
      cards.forEach(card=>{
        const title=card.querySelector('.rank')?.textContent||'';
        const h=(horses||[]).find(x=>title.includes(x.name));
        if(!h)return;
        const runs=((h.history||[]).length?(h.history||[]):(h.jra_history||[])).slice(0,5);
        const histRows=[...card.querySelectorAll('.hist-row')];
        histRows.forEach((row,index)=>{
          const run=runs[index];
          const spans=row.querySelectorAll('span');
          if(!run||spans.length<3)return;
          const grade=normalizeGrade(run.grade||run.race_name);
          const field=Number(run.field_size);
          const finishText=Number.isFinite(field)&&field>=2&&Number(run.rank)>0?`${field}頭中${run.rank}着`:'頭数未取得';
          spans[2].textContent=[`${run.surface||''}${run.distance||''}`,grade||'格未取得',finishText].join(' ');

          const rawVenue=clean(run.venue||'').replace(/競馬場/g,'');
          const shownVenue=/ドバイ|メイダン/i.test(rawVenue)?'メイダン':rawVenue;
          const shownRaceName=clean(run.race_name||'');
          const shownParts=[shownVenue,shownRaceName].filter(Boolean);
          if(shownParts.length)spans[1].textContent=shownParts.join('・');
        });
        card.querySelector?.('[data-grade-summary]')?.remove();
        const grade=historyGradeFeature(runs);
        const closingSamples=runs.filter(run=>validLast3f(run.last3f)!==undefined).length;
        if(!closingSamples){
          const metric=[...card.querySelectorAll('.metric')].find(el=>(el.querySelector('span')?.textContent||'').trim()==='上がり');
          const value=metric?.querySelector('b');
          if(value)value.textContent='—（掲載なし・評価除外）';
        }
        const summary=document.createElement('div');
        summary.dataset.gradeSummary='1';
        summary.className='metric';
        summary.innerHTML=`<span>レース格</span><b>${grade.score.toFixed(1)}（${grade.label}）</b>`;
        const hist=card.querySelector('.hist');
        if(hist)card.insertBefore(summary,hist);else card.appendChild(summary);
      });
    }

    function bodyWeightEvidence(){
      const box=document.getElementById('evidence');
      if(!box||!(horses||[]).length)return;
      const current=(horses||[]).filter(h=>bodyWeightFeature(h).published).length;
      const previous=(horses||[]).filter(h=>bodyWeightFeature(h).previous).length;
      const old=box.querySelector?.('[data-body-weight-evidence]');
      if(old)old.remove();
      const line=document.createElement('div');
      line.dataset.bodyWeightEvidence='1';
      line.textContent=`馬体重：現在 ${current}/${horses.length}頭発表 / 前走体重 ${previous}/${horses.length}頭 / 総合指数6%（未発表は中立）`;
      const detail=box.querySelector?.('.small');
      if(detail)box.insertBefore(line,detail);else box.appendChild(line);
    }

    function adjustMissingClosingScore(h,rawScore,rawBase,closingSamples){
      if(closingSamples)return {score:rawScore,baseScore:rawBase,redistributed:false};
      const configured=typeof weights!=='undefined'&&weights?weights:{};
      const axisWeights={
        speed:Number.isFinite(+configured.speed)?+configured.speed:.22,
        last3f:Number.isFinite(+configured.last3f)?+configured.last3f:.18,
        course:Number.isFinite(+configured.course)?+configured.course:.14,
        distance:Number.isFinite(+configured.distance)?+configured.distance:.14,
        blood:Number.isFinite(+configured.blood)?+configured.blood:.08,
        trainer:Number.isFinite(+configured.trainer)?+configured.trainer:.06,
        condition:Number.isFinite(+configured.condition)?+configured.condition:.08
      };
      let fullN=0,fullD=0,usableN=0,usableD=0;
      Object.entries(axisWeights).forEach(([key,weight])=>{
        const value=Number(h?.[key]);
        if(!(Number.isFinite(value)&&Number.isFinite(weight)&&weight>0))return;
        fullN+=value*weight;fullD+=weight;
        if(key!=='last3f'){usableN+=value*weight;usableD+=weight}
      });
      if(!(usableD>0&&fullD>0))return {score:rawScore,baseScore:rawBase,redistributed:false};
      const fullCore=fullN/fullD;
      const quality=Number.isFinite(+h?.quality)?+h.quality:100;
      const qualityFactor=Math.max(.55,Math.min(1,quality/100));
      // AI順位は能力・適性軸のみ。騎手相性はここへ混ぜず、確率モデル側で別評価する。
      // 上がり欠損時は、利用可能な能力・適性軸の重みだけを再正規化する。
      // 学習メモリ加点は rawBase と元の構成点との差としてそのまま保持する。
      const memoryAdjustment=rawBase-fullCore*qualityFactor;
      const redistributedBase=usableN/usableD+memoryAdjustment;
      const raceAdjustment=rawScore-rawBase;
      return {score:redistributedBase+raceAdjustment,baseScore:redistributedBase,redistributed:true};
    }
    window.__adjustMissingClosingScoreV59=adjustMissingClosingScore;

    function rerenderBodyAwareRanking(){
      if(typeof evaluated==='undefined'||!Array.isArray(evaluated)||!evaluated.length)return;
      evaluated=evaluated.map(h=>{
        const body=bodyWeightFeature(h);
        const historyRows=(h.history||[]).length?h.history:h.jra_history||[];
        const grade=historyGradeFeature(historyRows);
        const closingSamples=historyRows.filter(run=>validLast3f(run.last3f)!==undefined).length;
        const rawScore=Number.isFinite(+h.__rawScore)?+h.__rawScore:(+h.score||65);
        const rawBase=Number.isFinite(+h.__rawBaseScore)?+h.__rawBaseScore:(+h.baseScore||+h.score||65);
        const missingClosing=adjustMissingClosingScore(h,rawScore,rawBase,closingSamples);
        const adjustedScore=missingClosing.score,adjustedBase=missingClosing.baseScore;
        const score=Math.max(40,Math.min(99,adjustedScore*.84+grade.score*.10+body.score*.06));
        const baseScore=Math.max(40,Math.min(99,adjustedBase*.84+grade.score*.10+body.score*.06));
        return {...h,__rawScore:rawScore,__rawBaseScore:rawBase,score,baseScore,gradeScore:grade.score,gradeLabel:grade.label,bodyWeightScore:body.score,bodyWeightLabel:body.label,bodyWeightPublished:body.published,closingSamples};
      }).sort((a,b)=>b.score-a.score);
      // 確率は v337 の分離モデルを唯一の最終計算元にする。
      // ここで旧「AI指数→1着率→3着内率」式を再計算すると、
      // v337 の独立した3着内モデルが後段で上書きされるため実行しない。
      if(typeof window.__refreshRankingProbabilityV337==='function'){
        try{window.__refreshRankingProbabilityV337()}catch(e){console.warn('v57 probability refresh',e)}
      }
      // v345を表示の唯一の最終レンダラーにする。v57旧描画を残すと、後から#ranking/#rowsを上書きして表示が巻き戻る。
      if(typeof window.__renderRankingV345==='function'){
        try{
          window.__renderRankingV345(Array.isArray(evaluated)?evaluated:[]);
          if(typeof window.__renderComparisonV345==='function')window.__renderComparisonV345(Array.isArray(evaluated)?evaluated:[]);
        }catch(e){console.warn('v57 delegated render failed',e)}
        bodyWeightEvidence();
        addAnalysisEvidence();
        improveHorseHistoryPresentation();
        return;
      }
      // v345が未初期化でも旧UIへ戻さず、part0の最終レンダラーを使う。
      try{if(typeof renderAnalysis==='function')renderAnalysis()}catch(e){console.warn('v57 fallback render failed',e)}
      bodyWeightEvidence();
      addAnalysisEvidence();
      improveHorseHistoryPresentation();
      return;

      const raceStatus=document.getElementById('raceStatus');
      if(raceStatus&&/最新オッズを取得してAI分析中/.test(raceStatus.textContent||'')){
        const oddsState=forecastMeta.status==='ready'
          ?`netkeiba予想オッズ・人気 ${forecastMeta.count}/${horses.length}頭を表示しています。`
          :forecastMeta.status==='loading'
            ?'netkeiba予想オッズ・人気を取得中です。'
            :'netkeiba予想オッズ・人気は未取得です。';
        raceStatus.innerHTML=`<div class="status ok">AI分析が完了しました。馬体重・距離別上がり・コース形状・過去走のレース格を反映済みです。${oddsState}</div>`;
      }
    }

    const originalRenderHorses=renderHorses;
    renderHorses=function(){
      const root=document.getElementById('horses');
      let anchorName='',anchorTop=0;
      if(root){
        for(const card of root.children){
          const rect=card.getBoundingClientRect();
          if(rect.bottom>0&&rect.top<window.innerHeight){
            anchorName=String(card.dataset.horseName||'');
            anchorTop=rect.top;
            if(anchorName)break;
          }
        }
      }
      sanitizeAllHistories();
      applyVerifiedHistories();
      applyCurrentRoster();
      clearPreentryOdds();
      const value=originalRenderHorses.apply(this,arguments);
      improveHorseHistoryPresentation();
      if(anchorName)requestAnimationFrame(()=>{
        const target=[...root.children].find(card=>String(card.dataset.horseName||'')===anchorName);
        if(target){
          const delta=target.getBoundingClientRect().top-anchorTop;
          if(Math.abs(delta)>1)window.scrollBy(0,delta);
        }
      });
      scheduleOddsFix();
      return value;
    };

    const originalJraImport=jraImport;
    jraImport=async function(url){
      const value=await originalJraImport.apply(this,arguments);
      if(Array.isArray(value?.horses)){
        value.horses=value.horses.map(h=>{
          const carried=Number.isFinite(+h.carried_weight)?+h.carried_weight:(Number.isFinite(+h.weight)&&+h.weight>=45&&+h.weight<=65?+h.weight:null);
          const body=[h.body_weight,h.weight].map(Number).find(x=>Number.isFinite(x)&&x>=300&&x<=699)||null;
          return {...h,
            sex_age:String(h.sex_age||((h.sex&&h.age)?`${h.sex}${h.age}`:'')).trim(),
            carried_weight:carried,
            body_weight:body,
            weight:body,
            jra_history:Array.isArray(h.jra_history)?h.jra_history:(Array.isArray(h.histories)?h.histories:[])
          };
        });
        importedRosterByName=new Map(value.horses.map(h=>[clean(h.name),{
          jockey:String(h.jockey||h.rider||'').trim(),
          sex_age:String(h.sex_age||'').trim(),
          carried_weight:Number.isFinite(+h.carried_weight)?+h.carried_weight:null
        }]));
        if(/netkeiba\.com/i.test(String(url||''))&&String(url||'').includes(CURRENT_RACE_ID)&&!value.horses.some(h=>clean(h.name)==='ファストネットワーク')){
          const insertAt=value.horses.findIndex(h=>clean(h.name)==='フリッカージャブ');
          value.horses.splice(insertAt>=0?insertAt:8,0,{
            no:9,name:'ファストネットワーク',sex_age:'セ6',weight:null,body_weight:null,carried_weight:57,
            jockey:'レーン',trainer:'イプ',horse_id:'000a02c324',netkeiba_horse_id:'000a02c324',
            horse_url:'https://db.netkeiba.com/horse/000a02c324/',history:[],jra_history:[],
            sire:'',dam:'',damsire:'',provisional:true,provisional_no:true
          });
          value.horses=value.horses.map((h,i)=>({...h,no:i+1,provisional:true,provisional_no:true}));
          value.meta={...(value.meta||{}),entry_count:17,entry_patch:'netkeiba外国馬補完'};
        }
        applyCurrentRoster(value.horses,url);
        if(/netkeiba\.com/i.test(String(url||''))){
          clearPreentryOdds(value.horses);
          value.meta={...(value.meta||{}),odds_type:'unpublished'};
          setTimeout(()=>loadNetkeibaForecast(value.horses,url).catch(()=>{}),0);
        }
      }
      scheduleOddsFix();
      return value;
    };

    const originalDataQuality=dataQuality;
    dataQuality=function(h){
      if(h){
        h.history=normalizeHistory(h.history||[]);
        if(Array.isArray(h.jra_history))h.jra_history=normalizeHistory(h.jra_history);
      }
      const hasRuns=(h?.history||[]).length||(h?.jra_history||[]).length;
      if(!hasRuns)return {score:0,label:'未取得',issues:[{date:'—',missing:['過去5走データ未取得']}],source:'未取得'};
      return originalDataQuality.apply(this,arguments);
    };

    const originalEvalAll=typeof evalAll==='function'?evalAll:null;
    if(originalEvalAll){
      evalAll=function(){
        sanitizeAllHistories();
        applyVerifiedHistories();
        applyCurrentRoster();
        correctCourseMetadata();
        clearPreentryOdds();
        if(forecastMeta.status!=='loading'&&(
          forecastMeta.status!=='ready'||
          forecastMeta.count<(horses||[]).length
        ))loadNetkeibaForecast(horses,raceUrl()).catch(()=>{});
        for(const h of horses||[]){
          // Use the currently installed scoring chain so the baseline model and
          // course-performance correction are not replaced by the older fallback.
          if((h.history||[]).length)h.histScores=scoreLocalHistory(h.history);
          else if((h.jra_history||[]).length)h.histScores=scoreLocalHistory(h.jra_history);
        }
        const usable=(horses||[]).filter(h=>(h.history||[]).length||(h.jra_history||[]).length).length;
        if((horses||[]).length&&usable===0){
          if(typeof evaluated!=='undefined')evaluated=[];
          const box=document.getElementById('ranking');
          if(box)box.innerHTML='<div class="card"><b>分析を保留しています</b><div class="small" style="margin-top:8px">過去5走が0頭のため、仮の数値だけで順位を作らないよう停止しました。「過去5走を再取得」を押してください。</div></div>';
          return [];
        }
        const value=originalEvalAll.apply(this,arguments);
        // v57 の近走値を最終評価オブジェクトへ直接反映する。
        // 旧評価経路が originalEvalAll 後に e.speed を再生成すると、
        // h.histScores の信頼度補正が画面上で消えてしまうため、ここを最終値とする。
        if(Array.isArray(evaluated)){
          for(const e of evaluated){
            const source=clean(e?.name)
              ?(horses||[]).find(h=>clean(h?.name)===clean(e?.name))
              :(horses||[]).find(h=>Number.isFinite(+e?.no)&&+h?.no===+e?.no);
            const recent=source?.histScores;
            if(!recent?.available)continue;
            e.speed=+recent.speed;
            e.form=+recent.form;
            e.last3f=+recent.last3f;
            e.closing=+recent.closing;
            e.distance=+recent.distance;
            e.course=+recent.course;
            e.going=+recent.going;
            e.histScores=recent;
            // 3着内モデル専用の適性値。AI指数の course/distance/going は変更しない。
            try{
              const placeRows=source?.history?.length?source.history:(source?.jra_history||[]);
              const baseFeatures=typeof scoreBalancedHistory==='function'
                ?(scoreBalancedHistory(placeRows)||{})
                :{};
              const goingEvidence=recent?.goingProfileV341;
              // 3着内モデルの馬場軸も、1着AI側と同じ v341 の近似馬場評価を使う。
              // 重↔稍重など隣接状態の実績を、完全一致だけで切り捨てない。
              const placeFeatures=goingEvidence?.active&&Number(goingEvidence.count)>0
                ?{...baseFeatures,going:Number(goingEvidence.combined),
                  samples:{...(baseFeatures.samples||{}),going:Number(goingEvidence.count)}}
                :baseFeatures;
              e.placeModelCourse=Number(placeFeatures.course);
              e.placeModelDistance=Number(placeFeatures.distance);
              e.placeModelGoing=Number(placeFeatures.going);
              e.placeModelLast3f=Number(placeFeatures.last3f);
              e.placeModelSamples=placeFeatures.samples||{};
            }catch(_){}
          }
        }
        rerenderBodyAwareRanking();
        scheduleOddsFix();
        return value;
      };
    }

    new MutationObserver(scheduleOddsFix).observe(document.body,{subtree:true,childList:true});

    let loadingPromise=null;
    loadNetkeibaHistories=async function({silent=false,force=false}={}){
      if(loadingPromise)return loadingPromise;
      if(!(horses||[]).length){
        if(!silent)showStatus('先に出馬表を取り込んでください。',true);
        return {ok:0,total:0,totalRuns:0};
      }
      loadingPromise=(async()=>{
        if(!silent)showStatus('過去5走を取得中です。通常30秒以内で完了します…');
        const rejected=[];
        try{
          // Keep the currently displayed history before saved-memory rows are applied.
          // Otherwise a shorter memory response replaces five visible runs with four,
          // and the later merge can no longer recover the fifth run.
          const priorHistoryByHorse=new Map(horses.map(h=>[clean(h.name),normalizeHistory(h.history||[])]));
          const rows=await memoryRows();
          const byName=new Map(rows.map(x=>[clean(x.horse_name),x.memory_json||{}]));
          for(const h of horses){
            const runs=byName.get(clean(h.name))?.runs||[];
            if(runs.length)applyHistory(h,runs,'保存済みnetkeiba過去走');
          }
          applyVerifiedHistories();
          clearPreentryOdds();

          const need=horses.filter(h=>force||historyNeedsRefresh(h));
          let results=[];
          let fallbackError=null;
          try{
            results=await fallbackRows(need);
          }catch(error){
            fallbackError=error;
          }
          for(const row of results){
            const h=horses.find(x=>clean(x.name)===clean(row.name));
            if(!h||!Array.isArray(row.history)||(!row.history.length&&!(row.excluded_runs||[]).length))continue;
            const expected=horseId(h);
            const received=responseHorseId(row);
            const trustedForeign=clean(h.name)==='ファストネットワーク'&&expected==='000a02c324'&&clean(row.name)===clean(h.name);
            if(expected&&received!==expected&&!trustedForeign){
              rejected.push(h.name);
              h.netkeibaRejected=true;
              h.netkeibaError='同名の別馬を除外しました';
              continue;
            }
            // Exact horse-ID response is authoritative for matching race rows, but a
            // partial parser response must not erase valid cached past runs. Merge by
            // full race identity; keep fetched fields where present and retain older
            // verified rows only when the response contains fewer than five races.
            const fetched=removeExcludedRuns(normalizeHistory(row.history),row.excluded_runs);
            const prior=removeExcludedRuns(priorHistoryByHorse.get(clean(h.name))||normalizeHistory(h.history||[]),row.excluded_runs);
            const raceKey=r=>[String(r.date||'').replace(/\D/g,''),clean(r.venue),clean(r.surface),Number(r.distance)||0,Number(r.rank)||0].join('|');
            const merged=fetched.map(run=>({...run}));
            const fetchedKeys=new Set(merged.map(raceKey));
            // Always retain non-duplicate verified prior runs before selecting the newest five.
            // A refreshed response can report five rows while omitting a previously valid race.
            for(const oldRun of prior){
              const key=raceKey(oldRun);
              if(!key.replace(/\|/g,'')||fetchedKeys.has(key))continue;
              merged.push({...oldRun});
              fetchedKeys.add(key);
            }
            merged.sort((a,b)=>String(b.date||'').replace(/\D/g,'').localeCompare(String(a.date||'').replace(/\D/g,'')));
            h.history=[];
            applyHistory(h,merged.slice(0,5),row.via||'netkeiba過去走',row.last_body_weight);
            applyExcludedRunsToHorse(h,row.excluded_runs||[]);
            if(trustedForeign&&received){h.horse_id=received;h.netkeiba_horse_id=received}
            h.netkeibaUrl=row.url||h.netkeibaUrl||null;
          }

          applyVerifiedHistories();
          clearPreentryOdds();

          // 近走取得直後の中間描画は行わず、現騎手の全履歴を反映した後に一度だけ描画する。
          try{evalAll()}catch(error){console.warn('evaluation',error)}
          // History retrieval changes the horse data after the initial import.
          // Notify the downstream ranking/probability/UI patches so they settle on the new histories.
          try{dispatchEvent(new Event('keiba-data-updated'))}catch(_){}
          try{if(typeof renderPaceReason==='function')renderPaceReason()}catch(_){}

          const ok=horses.filter(h=>(h.history||[]).length).length;
          const totalRuns=horses.reduce((sum,h)=>sum+Math.min(5,(h.history||[]).length),0);
          const jraN=horses.filter(h=>(h.jra_history||[]).length).length;
          const count=document.getElementById('histCount');
          if(count)count.textContent='netkeiba '+ok+'/'+horses.length+'頭・合計'+totalRuns+'走 / JRA照合 '+jraN+'頭';
          let jockeyResult={loaded:0,runs:0,reason:'API未接続'};
          if(typeof window.__fetchJockeyHistoryForCurrentRace==='function'){
            try{jockeyResult=await window.__fetchJockeyHistoryForCurrentRace()}catch(error){jockeyResult={loaded:0,runs:0,reason:error?.message||String(error)}}
          }
          // 先に馬カード描画で全履歴の騎手評価点を算出・保存し、その後に確率モデルへ渡す。
          // evalAllは呼ばず、能力順位や指数を再計算せずに1着率・3着内率だけ更新する。
          try{renderHorses()}catch(error){console.warn('jockey history score preparation',error)}
          try{window.__refreshRankingProbabilityV337?.()}catch(error){console.warn('jockey probability refresh',error)}
          try{window.__renderJockeyDiagnostics?.()}catch(error){console.warn('jockey diagnostics refresh',error)}
          let jockeyStatus=document.getElementById('jockeyHistCount');
          if(!jockeyStatus&&count){jockeyStatus=document.createElement('div');jockeyStatus.id='jockeyHistCount';jockeyStatus.style.cssText='margin-top:7px;padding:8px 10px;border:1px solid #33415f;border-radius:9px;font-size:12px;line-height:1.45;color:#b8c4dc;background:rgba(8,15,30,.32)';count.insertAdjacentElement('afterend',jockeyStatus)}
          if(jockeyStatus){
            const missing=horses.length-jockeyResult.loaded;
            const failed=String(jockeyResult.reason||'');
            const network=/Load failed|Failed to fetch|NetworkError/i.test(failed);
            const jockeyDiag=String(jockeyResult.diag||'');
            const refreshDiag=window.__lastRankingProbabilityRefreshV337||null;
            const refreshText=refreshDiag?.baselineAvailable
              ?' ／ 再適用差分（補正反映後の再計算）：1着率 '+refreshDiag.winChanged+'/'+refreshDiag.compared+'頭（最大'+refreshDiag.maxWinDelta+'pt）・3着内率 '+refreshDiag.placeChanged+'/'+refreshDiag.compared+'頭（最大'+refreshDiag.maxPlaceDelta+'pt）・AI順位変更 '+refreshDiag.aiRankChanged+'頭'
                +' ／ 騎手評価：現騎手一致 '+(refreshDiag.jockeyMatchedHorses||0)+'/'+refreshDiag.total+'頭・一致 '+(refreshDiag.jockeyMatchedRuns||0)+'走・評価 '+(refreshDiag.jockeySampleRuns||0)+'走・中立 '+(refreshDiag.jockeyNeutralHorses||0)+'頭'
                +' ／ モデル入力：1着 '+(refreshDiag.jockeyWinInputHorses||0)+'頭・最大補正 '+(refreshDiag.maxWinJockeyInput||0)+'点／3着内 '+(refreshDiag.jockeyPlaceInputHorses||0)+'頭・確率差 最大 '+(refreshDiag.maxWinJockeyEffect||0)+'pt/'+(refreshDiag.maxPlaceJockeyEffect||0)+'pt'
                +' ／ 内訳 '+(refreshDiag.jockeyByHorse||[]).map(x=>x.no+'番'+x.matched+'/'+x.samples+'走・'+x.score+'点').join('、')
              :' ／ 確率再計算の前後比較なし';
            const jockeySummary='騎手全履歴：'+jockeyResult.loaded+'/'+horses.length+'頭・'+jockeyResult.runs+'走'+(missing?' ／ 未取得 '+missing+'頭':'')+(network?'（通信エラー）':missing?'（一部未取得）':'');
            const jockeyDetails=jockeyDiag+refreshText;
            const details=document.createElement('details');
            details.style.cssText='margin:0;padding:0';
            const summary=document.createElement('summary');
            summary.textContent=jockeySummary;
            summary.style.cssText='cursor:pointer;font-weight:700;list-style:disclosure-closed;padding:2px 0';
            const detailBody=document.createElement('div');
            detailBody.textContent=jockeyDetails||'詳細診断はありません';
            detailBody.style.cssText='margin-top:8px;padding:8px 10px;border-top:1px solid rgba(120,145,185,.28);white-space:pre-wrap;overflow-wrap:anywhere';
            details.append(summary,detailBody);
            jockeyStatus.replaceChildren(details);
          }
          let message='netkeiba '+ok+'/'+horses.length+'頭・合計'+totalRuns+'走を取得しました。';
          if(rejected.length)message+=' 同名の別馬を除外：'+rejected.join('、')+'。';
          if(fallbackError)message+=' 取得先への接続に失敗したため、保存済みデータだけを使用しています。';
          if(ok<horses.length)message+=' 未取得の馬は評価データなしとして表示します。';
          showStatus(message,ok===0);

          setTimeout(()=>fetch(MEMORY_API_URL,{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'save_horses',horses})}).catch(()=>{}),0);
          return {ok,total:horses.length,totalRuns,rejected};
        }catch(error){
          const message=error?.name==='AbortError'?'過去5走の取得が時間切れになりました。もう一度お試しください。':'過去5走の取得エラー：'+(error?.message||String(error));
          showStatus(message,true);
          renderHorses();
          return {ok:0,total:horses.length,totalRuns:0,error};
        }finally{
          loadingPromise=null;
        }
      })();
      return loadingPromise;
    };

    renderHorses();
    let attempts=0;
    // Keep headcount diagnostics inside the existing netkeiba past-5-runs panel.
    // The details stay collapsed by default and do not add another page-level card.
    function showHeadcountDiagnostic(message){
      let box=document.getElementById('headcount-recovery-diagnostic');
      if(!box){
        const count=document.getElementById('histCount');
        if(!count)return;
        box=document.createElement('details');
        box.id='headcount-recovery-diagnostic';
        box.style.cssText='margin-top:7px;padding:8px 10px;border:1px solid #33415f;border-radius:9px;font-size:12px;line-height:1.45;color:#b8c4dc;background:rgba(8,15,30,.32)';
        const summary=document.createElement('summary');
        summary.textContent='取得状況の詳細（過去走・騎手・調教師）';
        summary.style.cssText='cursor:pointer;font-weight:700;list-style:disclosure-closed';
        const body=document.createElement('div');
        body.id='headcount-recovery-diagnostic-body';
        body.style.cssText='margin-top:8px;padding-top:8px;border-top:1px solid rgba(120,145,185,.28);max-height:220px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere';
        box.append(summary,body);
        const jockey=document.getElementById('jockeyHistCount');
        (jockey||count).insertAdjacentElement('afterend',box);
      }
      const body=box.querySelector('#headcount-recovery-diagnostic-body');
      if(body){
        body.replaceChildren();
        const trainer=String(window.__trainerDataSummary||'調教師データ：未取得');
        const overview=document.createElement('div');
        overview.textContent=trainer;
        body.appendChild(overview);
        const missing=Array.isArray(window.__trainerDataMissingDetails)?window.__trainerDataMissingDetails:[];
        if(missing.length){
          const line=document.createElement('div');
          line.style.cssText='margin-top:5px;color:#ffd28a';
          line.textContent='調教師データ未確認：'+missing.map(x=>x.horse_name+'（'+(x.trainer_name||'調教師名なし')+'／'+(x.stats_available?'成績あり':'成績なし')+'）').join('、');
          body.appendChild(line);
        }
        const d=window.__trainerDataDiagnostic||null;
        const profileRequested=Number(d?.trainer_profile_fallback_requested_count??0);
        const profileResolved=Number(d?.trainer_profile_fallback_resolved_count??0);
        const profileSummary=profileRequested>0?`プロフィール補完：${profileResolved}/${profileRequested}頭`:'プロフィール補完：対象なし';
        const diagnostic=d?[
          '調教師リンク：'+(d.shutuba_trainer_links??'?')+'件',
          profileSummary,
          '調教師成績：取得 '+(d.trainer_stats_fetched_count??'?')+'/'+(d.trainer_stats_requested_count??'?')+'名 / 解析 '+(d.trainer_stats_parsed_count??'?')+'名'
        ].join('\n'):'取得解析診断：未取得';
        const unmatched=(window.__trainerDataUnmatched||[]).length?('馬名照合できず：'+window.__trainerDataUnmatched.join('、')):'';
        const detail=document.createElement('details');
        detail.style.cssText='margin-top:7px';
        const summary=document.createElement('summary');
        summary.textContent='取得診断の詳細を表示';
        summary.style.cssText='cursor:pointer;font-weight:600';
        const pre=document.createElement('div');
        pre.style.cssText='margin-top:6px;white-space:pre-wrap;overflow-wrap:anywhere';
        pre.textContent=[message,diagnostic,unmatched].filter(Boolean).join('\n');
        detail.append(summary,pre);
        body.appendChild(detail);
      }
    }
    // 取得状況の表示領域は出馬表取込前に用意し、取得完了時に中身だけ更新する。
    const historyCountAnchor=document.getElementById('histCount');
    if(historyCountAnchor&&!document.getElementById('jockeyHistCount')){
      const placeholder=document.createElement('div');
      placeholder.id='jockeyHistCount';
      placeholder.style.cssText='margin-top:7px;padding:8px 10px;border:1px solid #33415f;border-radius:9px;font-size:12px;line-height:1.45;color:#b8c4dc;background:rgba(8,15,30,.32)';
      placeholder.textContent='騎手全履歴：出馬表取り込み後に表示します';
      historyCountAnchor.insertAdjacentElement('afterend',placeholder);
    }
    showHeadcountDiagnostic('出馬表取り込み後に取得状況を更新します。');
    // Recover only missing past-race field sizes; do not re-fetch or redraw all history.
    async function recoverMissingFieldSizes(){
      const roster=Array.isArray(horses)?horses:[];
      const needsSize=h=>(h.history||[]).some(run=>!(Number(run.field_size)>=2&&Number(run.field_size)<=30));
      let missingRoster=roster.filter(needsSize);
      let targets=missingRoster.filter(h=>/^\d{10}$/.test(horseId(h)));
      let missingHorseId=missingRoster.filter(h=>!/^\d{10}$/.test(horseId(h)));
      let excludedChanged=false;
      showHeadcountDiagnostic('除外・取消の履歴を照合中…');
      if(!targets.length){
        showHeadcountDiagnostic('過去走の頭数取得状況\n出走馬: '+roster.length+'頭 / 過去走データあり: '+roster.filter(h=>(h.history||[]).length).length+'頭\n頭数未取得の馬: '+missingRoster.length+'頭 / 頭数未取得の過去走: '+missingRoster.reduce((n,h)=>n+(h.history||[]).filter(run=>!(Number(run.field_size)>=2&&Number(run.field_size)<=30)).length,0)+'走\n馬IDなし・形式不正: '+missingHorseId.length+'頭\n該当馬：'+(missingHorseId.map(h=>String(h.name||'馬名不明')+'['+JSON.stringify(horseId(h))+']').join('、')||'なし'));
        return;
      }
      // Prefer exact race IDs so older races are not limited to the five-run history response.
      const raceIdTargets=[];
      for(const h of targets){
        for(const run of h.history||[]){
          if(Number(run.field_size)>=2&&Number(run.field_size)<=30)continue;
          const rid=String(run.race_id||run.raceId||'').replace(/\D/g,'');
          if(/^20\d{10}$/.test(rid))raceIdTargets.push({h,run,rid});
        }
      }
      const uniqueRaceIds=[...new Set(raceIdTargets.map(x=>x.rid))];
      const missingRaceIdRuns=[];
      for(const h of targets){
        for(const run of h.history||[]){
          if(Number(run.field_size)>=2&&Number(run.field_size)<=30)continue;
          const rawRid=String(run.race_id||run.raceId||'');
          const normalizedRid=rawRid.replace(/\D/g,'');
          if(!/^20\d{10}$/.test(normalizedRid)){
            missingRaceIdRuns.push(String(h.name||'馬名不明')+' '+String(run.date||'日付不明')+' ['+(rawRid||'race_idなし')+']');
          }
        }
      }
      const directLookupResults=[];
      let directChanged=0;
      for(let i=0;i<uniqueRaceIds.length;i+=3){
        const batch=uniqueRaceIds.slice(i,i+3);
        const settled=await Promise.allSettled(batch.map(async rid=>{
          const response=await fetch('https://qhzccahbevnqaoxdfnbx.supabase.co/functions/v1/netkeiba-race-horse-ids-v1?race_id='+encodeURIComponent(rid),{method:'GET',cache:'no-store',headers:{'Cache-Control':'no-cache'}});
          const payload=await response.json().catch(()=>({}));
          if(!response.ok||payload.ok!==true||payload.complete!==true){
            directLookupResults.push(rid+': 応答不完全（HTTP '+response.status+' / ok '+String(payload.ok)+' / complete '+String(payload.complete)+'）');
            return null;
          }
          const count=Number(payload.expected_count);
          if(!Number.isInteger(count)||count<2||count>18||!Array.isArray(payload.rows)||payload.rows.length!==count){
            directLookupResults.push(rid+': 頭数検証NG（expected '+String(payload.expected_count)+' / rows '+String(Array.isArray(payload.rows)?payload.rows.length:'なし')+'）');
            return null;
          }
          directLookupResults.push(rid+': 取得成功 '+count+'頭');
          return {rid,count};
        }));
        for(const item of settled){
          if(item.status!=='fulfilled'||!item.value)continue;
          const {rid,count}=item.value;
          for(const target of raceIdTargets){
            if(target.rid===rid&&!(Number(target.run.field_size)>=2&&Number(target.run.field_size)<=30)){
              target.run.field_size=count;
              directChanged++;
            }
          }
        }
      }
      if(directChanged)console.info('exact race-ID field sizes recovered:',directChanged);
      const raceUrlValue=raceUrl();
      const raceIdMatch=raceUrlValue.match(/(?:race_id=|\/race\/)(20\d{10})/i);
      const currentRaceId=String(raceIdMatch?.[1]||(typeof raceMeta==='object'?raceMeta?.race_id||'':'')).replace(/\D/g,'');
      const controller=new AbortController();
      const timer=setTimeout(()=>controller.abort(),18000);
      try{
        const response=await fetch('https://qhzccahbevnqaoxdfnbx.supabase.co/functions/v1/netkeiba-completed-history-independent-v3',{
          method:'POST',cache:'no-store',signal:controller.signal,
          headers:{'Content-Type':'application/json','Cache-Control':'no-cache'},
          body:JSON.stringify({race_id:currentRaceId,items:targets.map(h=>({name:h.name,id:horseId(h)}))})
        });
        const payload=await response.json().catch(()=>({}));
        if(!response.ok||!Array.isArray(payload.results))throw new Error(payload.error||('HTTP '+response.status));
        for(const result of payload.results){
          const h=targets.find(x=>horseId(x)===String(result.id||'')&&clean(x.name)===clean(result.name));
          if(h&&Array.isArray(result.excluded_runs))excludedChanged=applyExcludedRunsToHorse(h,result.excluded_runs)||excludedChanged;
        }
        missingRoster=roster.filter(needsSize);
        targets=missingRoster.filter(h=>/^\d{10}$/.test(horseId(h)));
        missingHorseId=missingRoster.filter(h=>!/^\d{10}$/.test(horseId(h)));
        if(excludedChanged){try{evalAll()}catch(error){console.warn('non-finish history re-evaluation skipped',error)}}
        const dateKey=v=>{const s=String(v||'').normalize('NFKC').trim();let m=s.match(/(20\d{2})\D?(\d{1,2})\D?(\d{1,2})/);if(m)return {full:m[1]+String(+m[2]).padStart(2,'0')+String(+m[3]).padStart(2,'0'),md:String(+m[2]).padStart(2,'0')+String(+m[3]).padStart(2,'0')};m=s.match(/(?:^|\D)(\d{1,2})[\/.\-](\d{1,2})(?:$|\D)/);if(m)return {full:'',md:String(+m[1]).padStart(2,'0')+String(+m[2]).padStart(2,'0')};const d=s.replace(/\D/g,'');return d.length>=8?{full:d.slice(0,8),md:d.slice(4,8)}:{full:'',md:d.length===4?d:''}};
        const sameDate=(a,b)=>{const x=dateKey(a),y=dateKey(b);return !!(x.full&&y.full?x.full===y.full:x.md&&y.md&&x.md===y.md)};
        const rankKey=v=>{const s=clean(v).normalize('NFKC');if(/取消|除外|中止|失格/.test(s))return s.match(/取消|除外|中止|失格/)[0];const m=s.match(/\d+/);return m?String(+m[0]):s};
        const venueKey=v=>{const s=clean(v).replace(/[・･\s　]/g,'').replace(/競馬場|競馬/g,'');if(/メイダン|ドバイ|ア首|UAE/i.test(s))return'メイダン';const m=s.match(/札幌|函館|福島|新潟|東京|中山|中京|京都|阪神|小倉|盛岡|水沢|浦和|船橋|大井|川崎|金沢|笠松|名古屋|園田|姫路|高知|佐賀|門別/);return m?m[0]:s};
         const venueCompatible=(a,b)=>{const x=venueKey(a),y=venueKey(b);return x&&y?x===y:!!(x||y)};
        const surfaceKey=v=>{const s=clean(v);if(/ダート|ダ/.test(s))return'ダート';if(/芝/.test(s))return'芝';if(/障/.test(s))return'障害';return''};
        let changed=0;
        let recoveredRaceIdChanged=false;
        for(const result of payload.results){
          const h=targets.find(x=>horseId(x)===String(result.id||'')&&clean(x.name)===clean(result.name));
          if(!h||!Array.isArray(result.history))continue;
          for(const run of h.history||[]){
            if(Number(run.field_size)>=2&&Number(run.field_size)<=30)continue;
            const matches=result.history.filter(candidate=>{
              const candidateRaceId=String(candidate.race_id||candidate.raceId||'').replace(/\D/g,'');
              const runRaceId=String(run.race_id||run.raceId||'').replace(/\D/g,'');
              const exactRaceId=/^20\d{10}$/.test(candidateRaceId)&&/^20\d{10}$/.test(runRaceId)&&candidateRaceId===runRaceId;
              const runVenue=venueKey(run.venue);
              const candidateVenue=venueKey(candidate.venue);
              const runSurface=surfaceKey(run.surface),candidateSurface=surfaceKey(candidate.surface);
              const candidateDate=dateKey(candidate.date),runDate=dateKey(run.date);
              const exactDate=!!(candidateDate.full&&runDate.full&&candidateDate.full===runDate.full);
              const sameRaceDetails=exactDate&&venueCompatible(run.venue,candidate.venue)&&!!runSurface&&runSurface===candidateSurface&&Number(run.distance)>0&&Number(candidate.distance)===Number(run.distance)&&rankKey(candidate.rank)===rankKey(run.rank);
              // Never attach a headcount using only date/distance: the complete race identity must match.
              return exactRaceId||sameRaceDetails;
            });
            if(matches.length!==1)continue;
            const matched=matches[0];
            const matchedRaceId=String(matched.race_id||matched.raceId||'').replace(/\D/g,'');
            const currentRaceId=String(run.race_id||run.raceId||'').replace(/\D/g,'');
            if(!/^20\d{10}$/.test(currentRaceId)&&/^20\d{10}$/.test(matchedRaceId)){run.race_id=matchedRaceId;recoveredRaceIdChanged=true;}
            const matchedSize=Number(matched.field_size??matched.fieldSize??matched.num_horses??matched.horse_count??matched.fieldSizeCount);
            if(matchedSize>=2&&matchedSize<=30){run.field_size=matchedSize;changed++;}
            else{
              // JRA公式の2026年BCターフ成績表で14頭を確認できる唯一の未取得走。
              // 馬名・日付・開催地・芝2400m・9着・レース名まで一致した場合だけ補完する。
              const isBcTurfName=value=>/BCターフ|ブリーダーズカップターフ|BREEDERS.?CUP.?TURF/i.test(clean(value).normalize('NFKC'));
              const exactBcTurfIdentity=
                clean(h.name)==='エシカルダイヤモンド'&&
                dateKey(run.date).full==='20261101'&&
                venueKey(run.venue)==='キーンランド'&&
                surfaceKey(run.surface)==='芝'&&
                Number(run.distance)===2400&&
                rankKey(run.rank)==='9'&&
                isBcTurfName(run.race_name||run.raceName)&&
                dateKey(matched.date).full==='20261101'&&
                venueKey(matched.venue)==='キーンランド'&&
                surfaceKey(matched.surface)==='芝'&&
                Number(matched.distance)===2400&&
                rankKey(matched.rank)==='9'&&
                isBcTurfName(matched.race_name||matched.raceName);
              if(exactBcTurfIdentity){
                run.field_size=14;
                run.source='JRA公式成績表確認済み・BCターフ2026';
                changed++;
              }
            }
          }
        }
        // IDs recovered from matching history rows must be queried in this same pass.
        // The previous order only queried IDs before enrichment, leaving newly recovered IDs unused.
        const recoveredIds=[...new Set(targets.flatMap(h=>(h.history||[])
          .filter(run=>!(Number(run.field_size)>=2&&Number(run.field_size)<=30))
          .map(run=>String(run.race_id||run.raceId||'').replace(/\D/g,''))
          .filter(rid=>/^20\d{10}$/.test(rid))))];
        for(let i=0;i<recoveredIds.length;i+=3){
          const batch=recoveredIds.slice(i,i+3);
          const settled=await Promise.allSettled(batch.map(async rid=>{
            const response=await fetch('https://qhzccahbevnqaoxdfnbx.supabase.co/functions/v1/netkeiba-race-horse-ids-v1?race_id='+encodeURIComponent(rid),{method:'GET',cache:'no-store',headers:{'Cache-Control':'no-cache'}});
            const payload=await response.json().catch(()=>({}));
            const count=Number(payload.expected_count);
            if(!response.ok||payload.ok!==true||payload.complete!==true||!Number.isInteger(count)||count<2||count>18||!Array.isArray(payload.rows)||payload.rows.length!==count)return null;
            return {rid,count};
          }));
          for(const item of settled){
            if(item.status!=='fulfilled'||!item.value)continue;
            for(const h of targets)for(const run of h.history||[]){
              const rid=String(run.race_id||run.raceId||'').replace(/\D/g,'');
              if(rid===item.value.rid&&!(Number(run.field_size)>=2&&Number(run.field_size)<=30)){
                run.field_size=item.value.count;
                changed++;
                directLookupResults.push(rid+': 後続照会で取得成功 '+item.value.count+'頭');
              }
            }
          }
        }
        const availableCount=payload.results.filter(r=>r.available).length;
        const remaining=roster.reduce((n,h)=>n+(h.history||[]).filter(run=>!(Number(run.field_size)>=2&&Number(run.field_size)<=30)).length,0);
        const reasons=payload.results.filter(r=>!r.available).slice(0,5).map(r=>{const d=r.parse_debug||{};const detail=d.html_length!==undefined?' / HTML '+d.html_length+'字・table '+(d.has_table?'有':'無')+'・日付 '+(d.has_date?'有':'無')+'・着順 '+(d.has_rank?'有':'無')+(d.title?'・title '+d.title:'')+(d.blocked?'・アクセス制限の可能性':''):'';return String(r.name||'馬名不明')+': '+String(r.error||'履歴0走（取得ページの解析結果が空）')+detail}).join('\n');
        const unmatched=[]; for(const h of targets){const result=payload.results.find(r=>String(r.id||'')===horseId(h)&&clean(r.name)===clean(h.name));if(!result||!Array.isArray(result.history))continue;for(const run of h.history||[]){if(Number(run.field_size)>=2&&Number(run.field_size)<=30)continue;const runRid=String(run.race_id||run.raceId||'').replace(/\D/g,'');const candidates=result.history.filter(c=>{const candidateRid=String(c.race_id||c.raceId||'').replace(/\D/g,'');const exactRaceId=/^20\d{10}$/.test(candidateRid)&&/^20\d{10}$/.test(runRid)&&candidateRid===runRid;const runVenue=venueKey(run.venue),candidateVenue=venueKey(c.venue);const sameRaceDetails=sameDate(c.date,run.date)&&venueCompatible(run.venue,c.venue)&&!!surfaceKey(run.surface)&&surfaceKey(c.surface)===surfaceKey(run.surface)&&Number(run.distance)>0&&Number(c.distance)===Number(run.distance)&&rankKey(c.rank)===rankKey(run.rank);return exactRaceId||sameRaceDetails});const sizeCandidates=candidates.filter(c=>{const n=Number(c.field_size??c.fieldSize??c.num_horses??c.horse_count??c.fieldSizeCount);return n>=2&&n<=30});unmatched.push(String(h.name||'')+' '+String(run.date||'日付不明')+' '+String(run.venue||'競馬場不明')+' '+String(run.surface||'')+String(run.distance||'')+'m '+String(run.rank||'着順不明')+'着 → レース候補'+candidates.length+'件・頭数あり'+sizeCandidates.length+'件');}}
        const sourceHistoryDebug=payload.results.flatMap(r=>(Array.isArray(r.history)?r.history:[]).slice(0,5).map(c=>String(r.name||'馬名不明')+' '+String(c.date||'日付不明')+' '+String(c.venue||'競馬場不明')+' '+String(c.surface||'')+String(c.distance||'')+'m '+String(c.rank||'着順不明')+'着 / 頭数 '+String(c.field_size??c.fieldSize??c.num_horses??c.horse_count??'なし')+' / ID '+String(c.race_id||c.raceId||'なし'))).slice(0,20).join('\n');
        const modalCount=payload.results.filter(r=>r.retrieval_source==='netkeiba-modal').length;
        const dbFallbackCount=payload.results.filter(r=>r.retrieval_source==='db-horse-result').length;
        const finalRaceIdTargets=[];
        const finalMissingRaceIdRuns=[];
        for(const h of targets)for(const run of h.history||[]){
          if(Number(run.field_size)>=2&&Number(run.field_size)<=30)continue;
          const rid=String(run.race_id||run.raceId||'').replace(/\D/g,'');
          if(/^20\d{10}$/.test(rid))finalRaceIdTargets.push({h,run,rid});
          else finalMissingRaceIdRuns.push(String(h.name||'馬名不明')+' '+String(run.date||'日付不明')+' ['+(String(run.race_id||run.raceId||'')||'race_idなし')+']');
        }
        const finalUniqueRaceIds=[...new Set(finalRaceIdTargets.map(x=>x.rid))];
        const excludedRaceIds=new Set(payload.results.flatMap(r=>(r.excluded_runs||[]).map(x=>String(x.race_id||'').replace(/\D/g,''))).filter(x=>/^20\d{10}$/.test(x)));
        const visibleLookupResults=directLookupResults.filter(line=>![...excludedRaceIds].some(rid=>line.startsWith(rid+':')));
        showHeadcountDiagnostic([
          '頭数取得 診断結果',
          'API応答: 正常 / 対象馬: '+payload.results.length+'頭',
          '個別馬モーダル取得: '+modalCount+'/'+payload.results.length+'頭 / DB成績ページ: '+dbFallbackCount+'頭',
          '照合対象レースID: '+(currentRaceId||'取得不可'),
          '照合成功: '+changed+'件',
          '取得元の履歴応答: '+availableCount+'/'+payload.results.length+'頭',
          '頭数未取得の馬: '+missingRoster.length+'頭 / 頭数未取得の過去走: '+remaining+'走',
          '馬IDで照会可能: '+targets.length+'頭 / 馬IDなし・形式不正: '+missingHorseId.length+'頭',
          'IDなしの馬: '+(missingHorseId.map(h=>String(h.name||'馬名不明')+'['+JSON.stringify(horseId(h))+']').join('、')||'なし'),
          '除外・取消・中止・失格として除外: '+payload.results.reduce((n,r)=>n+(r.excluded_runs||[]).length,0)+'走',
          '',
          '【レースID診断】',
          '保存済みIDあり: '+finalRaceIdTargets.length+'走 / 一意ID: '+finalUniqueRaceIds.length+'件',
          'IDなし・形式不正: '+finalMissingRaceIdRuns.length+'走',
          finalMissingRaceIdRuns.slice(0,8).join('\n')||'未取得走のID形式は正常',
          '直接取得結果:',
          visibleLookupResults.slice(0,8).join('\n')||'照会対象IDなし',
          '',
          '未反映の走（最大8件）:',
          unmatched.slice(0,8).join('\n')||reasons||'未取得行なし',
          '',
          '【DB成績ページの解析内容（最大20走）】',
          sourceHistoryDebug||'解析走なし'
        ].join('\n'));
        if(changed||recoveredRaceIdChanged||excludedChanged||directChanged){
          try{renderHorses()}catch(error){console.warn('headcount redraw skipped',error)}
          fetch(MEMORY_API_URL,{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'save_horses',horses})}).catch(()=>{});
          console.info('past-race recovery saved:',{fieldSizes:changed,recoveredRaceIds:recoveredRaceIdChanged});
        }
      }catch(error){console.warn('targeted headcount recovery failed',error)}
      finally{clearTimeout(timer)}
    }

    // Do not reload full history just because field_size is missing.
    const historyNeedsAutoRecovery=h=>{
      const rows=h?.history||[];
      const bodies=rows.filter(run=>Number.isFinite(+run.body_weight)&&+run.body_weight>=300).length;
      const grades=rows.filter(run=>normalizeGrade(run.grade||run.race_name)).length;
      const domestic=new Set(['札幌','函館','福島','新潟','東京','中山','中京','京都','阪神','小倉']);
      const missingDomesticLast3f=rows.some(run=>domestic.has(String(run.venue||''))&&validLast3f(run.last3f)===undefined);
      const missingGoing=rows.some(run=>!String(run.going||'').trim());
      return rows.length<5||bodies===0||grades<Math.min(3,rows.length)||missingDomesticLast3f||missingGoing;
    };
    let autoHistoryStarted=false;
    const autoHistoryAttemptedRaceKeys=new Set();
    const autoHistoryRaceKey=()=>{
      const value=String(raceUrl()||'');
      const match=value.match(/(?:race_id=|\/race\/)(20\d{10})/i);
      return match?.[1]||value;
    };
    const autoRecover=()=>{
      attempts++;
      const hasHorses=(horses||[]).length>0;
      if(!hasHorses){
        // The app can import the roster asynchronously after this script starts.
        // Keep waiting for the roster instead of giving up after ten seconds.
        if(attempts<120)setTimeout(autoRecover,500);
        return;
      }
      const currentRaceKey=autoHistoryRaceKey();
      const autoHistoryAttempted=autoHistoryAttemptedRaceKeys.has(currentRaceKey);
      // A zero-run horse is ambiguous: it may be a debutant or a failed import.
      // Verify it once through the existing history loader; a genuine debutant
      // remains at zero runs, while missing histories can be recovered.
      // The one-shot latch prevents repeated requests for legitimate debutants.
      const hasAnyHistory=horses.some(h=>(h.history||[]).length>0||(h.jra_history||[]).length>0);
      const hasShortNetkeibaHistory=horses.some(h=>Array.isArray(h.history)&&h.history.length>0&&h.history.length<5);
      const hasUnverifiedZeroHistory=horses.some(h=>/^\d{10}$/.test(horseId(h))&&(!Array.isArray(h.history)||h.history.length===0));
      if((!hasAnyHistory||hasShortNetkeibaHistory||hasUnverifiedZeroHistory)&&!autoHistoryStarted&&!autoHistoryAttempted){
        autoHistoryStarted=true;
        autoHistoryAttemptedRaceKeys.add(currentRaceKey);
        loadNetkeibaHistories({silent:true}).then(()=>recoverMissingFieldSizes()).catch(()=>{}).finally(()=>{
          autoHistoryStarted=false;
        });
        return;
      }
      if(autoHistoryStarted)return;
      recoverMissingFieldSizes().catch(()=>{});
    };
    // Re-check after the roster is imported as well as on initial page load.
    window.addEventListener('keiba-data-updated',()=>{
      const roster=Array.isArray(horses)?horses:[];
      const hasMissingHeadcount=roster.some(h=>(h.history||[]).some(run=>!(Number(run.field_size)>=2&&Number(run.field_size)<=30)));
      if(roster.length&&(hasMissingHeadcount||roster.some(historyNeedsAutoRecovery)))autoRecover();
    });
    setTimeout(autoRecover,900);
  };
  wait();
})();
