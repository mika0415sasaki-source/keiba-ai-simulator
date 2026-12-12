import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const cors={
  "Access-Control-Allow-Origin":"*",
  "Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods":"GET, POST, OPTIONS"
};
const json=(d:any,s=200)=>new Response(JSON.stringify(d),{status:s,headers:{...cors,"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
const clean=(s:any)=>String(s||"").replace(/\s+/g," ").trim();
const strip=(s:any)=>clean(String(s||"")
  .replace(/<script[\s\S]*?<\/script>/gi," ")
  .replace(/<style[\s\S]*?<\/style>/gi," ")
  .replace(/<br\s*\/?>/gi," ")
  .replace(/<[^>]+>/g," ")
  .replace(/&nbsp;|&#160;/gi," ")
  .replace(/&amp;/gi,"&")
  .replace(/&#39;/gi,"'")
  .replace(/&quot;/gi,'"')
  .normalize("NFKC"));
const cells=(row:string)=>[...row.matchAll(/<t[dh]\b([^>]*)>([\s\S]*?)<\/t[dh]>/gi)].map(m=>({attrs:m[1]||"",html:m[2],text:strip(m[2])}));

function sourceKind(url:string){
  const u=new URL(url),h=u.hostname.toLowerCase();
  if(h==="jra.jp"||h.endsWith(".jra.jp")||h==="jra.go.jp"||h.endsWith(".jra.go.jp"))return "jra";
  if(h==="netkeiba.com"||h.endsWith(".netkeiba.com"))return "netkeiba";
  throw new Error("JRAまたはnetkeibaのレース結果URLを使用してください");
}
function raceId(url:string){
  let s=String(url||"");
  for(let i=0;i<3;i++){try{s=decodeURIComponent(s)}catch{break}}
  const n=(s.match(/(?:race_id[=:_\/-]*|\/race\/)(20\d{10})/i)||s.match(/\b(20\d{10})\b/)||[])[1];
  if(n)return n;
  const j=s.match(/(?:sw01|pw01)(?:ddd|dde|sde)(?:10|01)?(\d{2})(20\d{2})(\d{2})(\d{2})(\d{2})(?:20\d{6})?/i);
  return j?`${j[2]}${j[1]}${j[3]}${j[4]}${j[5]}`:"";
}
function decode(buf:ArrayBuffer){
  let t=new TextDecoder("utf-8").decode(buf);
  const head=t.slice(0,12000);
  if(/charset\s*=\s*["']?(shift_jis|shift-jis|sjis|windows-31j)/i.test(head)||/�/.test(t.slice(0,30000))){
    try{t=new TextDecoder("shift_jis").decode(buf)}catch{}
  }
  return t;
}
async function fetchText(url:string,kind:"jra"|"netkeiba"){
  const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),9000);
  try{
    const r=await fetch(url,{headers:{
      "User-Agent":"Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1",
      "Accept-Language":"ja-JP,ja;q=0.9",
      "Referer":kind==="netkeiba"?"https://race.netkeiba.com/":"https://www.jra.go.jp/"
    },redirect:"follow",signal:ac.signal});
    if(!r.ok)throw new Error(`${kind==="jra"?"JRA":"netkeiba"}ページ取得失敗 (${r.status})`);
    return decode(await r.arrayBuffer());
  }finally{clearTimeout(timer)}
}
function validHorseName(s:string){
  const x=clean(s);
  return x.length>=2&&x.length<=40&&/[ァ-ヶーA-Za-z一-龠]/.test(x)&&!/(騎手|調教師|結果|払戻|オッズ|人気|着順|馬番|枠番|レース)/.test(x);
}
function num18(s:string){const m=clean(s).match(/^(1[0-8]|[1-9])\s*(?:着)?$/);return m?+m[1]:0}
function anchorHorseName(html:string,kind:"jra"|"netkeiba"){
  const as=[...String(html||"").matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)];
  for(const a of as){const href=a[1],txt=strip(a[2]);
    const horseLink=kind==="jra"?(/accessU\.html/i.test(href)||/pw01dud/i.test(href)||/horse/i.test(href)):/\/horse\//i.test(href);
    if(horseLink&&validHorseName(txt))return txt;
  }
  for(const a of as){const txt=strip(a[2]);if(validHorseName(txt))return txt}
  return "";
}
function textHorseName(s:string){
  let x=clean(s).replace(/^\s*[★☆◎○▲△注]\s*/,"");
  x=x.split(/\d+\s*番人気|[牡牝セ騙]\s*\d|せん\s*\d|\s\/\s/)[0].trim();
  return validHorseName(x)?x:"";
}
function parseByHeader(html:string,kind:"jra"|"netkeiba"){
  const allResult=html.match(/<table\b(?=[^>]*\bid=["']All_Result_Table["'])[^>]*>[\s\S]*?<\/table>/i);
  const tables=allResult?[allResult[0]]:[...html.matchAll(/<table\b[^>]*>[\s\S]*?<\/table>/gi)].map(m=>m[0]);
  let best:any[]=[];
  for(const table of tables){
    const rows=[...table.matchAll(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi)].map(m=>m[0]);
    let hi=-1,rankIdx=-1,noIdx=-1,nameIdx=-1;
    for(let i=0;i<rows.length;i++){
      const hs=cells(rows[i]).map(c=>c.text.replace(/\s+/g,""));
      const rr=hs.findIndex(x=>x.includes("着順")),nn=hs.findIndex(x=>x.includes("馬番")),nm=hs.findIndex(x=>x.includes("馬名"));
      if(rr>=0&&nn>=0&&nm>=0){hi=i;rankIdx=rr;noIdx=nn;nameIdx=nm;break}
    }
    if(hi<0)continue;
    const candidate:any[]=[];
    for(const row of rows.slice(hi+1)){
      const cs=cells(row);if(cs.length<=Math.max(rankIdx,noIdx,nameIdx))continue;
      const rank=num18(cs[rankIdx].text),no=num18(cs[noIdx].text);if(!rank||!no)continue;
      const name=anchorHorseName(cs[nameIdx].html,kind)||textHorseName(cs[nameIdx].text);if(!name)continue;
      candidate.push({rank,no,name});
    }
    const byRank=new Map<number,any>();for(const x of candidate)if(!byRank.has(x.rank))byRank.set(x.rank,x);
    const normalized=[...byRank.values()].sort((a,b)=>a.rank-b.rank);
    if(new Set(normalized.map(x=>x.no)).size===normalized.length&&normalized.length>best.length)best=normalized;
  }
  return best.slice(0,18);
}
function findCellByClass(cs:any[],patterns:string[]){
  for(const p of patterns){const re=new RegExp(p,"i");const c=cs.find(x=>re.test(x.attrs));if(c)return c}
  return null;
}
function parseFallback(html:string,kind:"jra"|"netkeiba"){
  const out:any[]=[];
  for(const rm of html.matchAll(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi)){
    const row=rm[0],cs=cells(row);if(cs.length<2)continue;
    let name="";
    if(kind==="netkeiba"){
      const hm=row.match(/<a\b[^>]*href=["'][^"']*(?:\/horse\/|db\.netkeiba\.com\/horse\/)[^"']*["'][^>]*>([\s\S]*?)<\/a>/i);
      name=hm?strip(hm[1]):"";
    }else name=anchorHorseName(row,kind);
    if(!validHorseName(name))continue;
    let rank=0,no=0;
    const rankCell=findCellByClass(cs,kind==="netkeiba"?["Result[_ -]?Num","Rank","Order","着順"]:["rank","order","place","着順"]);if(rankCell)rank=num18(rankCell.text);
    const noCell=findCellByClass(cs,kind==="netkeiba"?["Umaban","Horse[_ -]?Num","HorseNo","Num Txt_C","馬番"]:["umaban","horse.?num","horse.?no","馬番"]);if(noCell)no=num18(noCell.text);
    const nums=cs.map(c=>num18(c.text)).filter((n:number)=>n>0);
    if(!rank)rank=nums[0]||0;
    if(!no){
      // 通常の結果表は 着順・枠・馬番 の順。クラスが無い場合は3番目の数値を馬番として優先する。
      no=nums.length>=3?nums[2]:(nums.find((n:number)=>n!==rank)||0);
    }
    if(rank&&no)out.push({rank,no,name});
  }
  const best=new Map<number,any>();for(const x of out){if(!best.has(x.rank))best.set(x.rank,x)}
  return [...best.values()].sort((a,b)=>a.rank-b.rank).slice(0,18);
}
function parseResults(html:string,kind:"jra"|"netkeiba"){
  const header=parseByHeader(html,kind),fallback=parseFallback(html,kind);
  const candidates=[header,fallback].filter(a=>a.length>=3);
  candidates.sort((a,b)=>{
    if(b.length!==a.length)return b.length-a.length;
    const contiguous=(x:any[])=>x.every((v,i)=>v.rank===i+1);
    return Number(contiguous(b))-Number(contiguous(a));
  });
  return candidates[0]||[];
}
function expectedFieldSize(html:string){
  const text=strip(html);
  const matches=[...text.matchAll(/(?:^|\s)(1[0-8]|[1-9])\s*頭/g)].map(m=>+m[1]);
  return matches.length?Math.max(...matches):0;
}
function cancelledHorseCount(html:string,kind:"jra"|"netkeiba"){
  const table=html.match(/<table\b(?=[^>]*\bid=["']All_Result_Table["'])[^>]*>([\s\S]*?)<\/table>/i);
  if(!table)return 0;
  const names=new Set<string>();
  for(const m of table[1].matchAll(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi)){
    const row=m[0],plain=strip(row);
    if(!/(?:取消|競走除外|除外|中止|失格)/.test(plain))continue;
    const name=anchorHorseName(row,kind);
    if(name)names.add(name);
  }
  return names.size;
}

Deno.serve(async(req:Request)=>{
  if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
  if(!["GET","POST"].includes(req.method))return json({error:"GET/POST only"},405);
  try{
    let url="";
    if(req.method==="GET")url=new URL(req.url).searchParams.get("url")||"";
    else{const b=await req.json();url=String(b.url||"")}
    if(!url)throw new Error("レース結果URLがありません");
    const kind=sourceKind(url);
    let target=url;
    if(kind==="netkeiba"){
      const rid=raceId(url);if(!rid)throw new Error("netkeibaのrace_idを取得できません");
      target=`https://race.netkeiba.com/race/result.html?race_id=${rid}`;
    }
    const html=await fetchText(target,kind);
    const result=parseResults(html,kind);
    const expected=expectedFieldSize(html);
    const cancelled=cancelledHorseCount(html,kind);
    const expectedActive=expected?Math.max(0,expected-cancelled):0;
    if(result.length<3)return json({error:kind+"結果を解析できませんでした",debug:{rows:result.length,expected,race_id:raceId(url),source:kind}},422);
    if(expectedActive&&result.length!==expectedActive){
      const tables=[...html.matchAll(/<table\b([^>]*)>([\s\S]*?)<\/table>/gi)].map(m=>({
        id:(m[1].match(/\bid=["']([^"']+)/i)||[])[1]||"",
        cls:(m[1].match(/\bclass=["']([^"']+)/i)||[])[1]||"",
        rows:[...m[2].matchAll(/<tr\b/gi)].length,
        horseLinks:[...m[2].matchAll(/href=["'][^"']*\/horse\//gi)].length
      })).filter(x=>x.rows>1).slice(0,12);
      const tableMatch=html.match(/<table\b(?=[^>]*\bid=["']All_Result_Table["'])[^>]*>([\s\S]*?)<\/table>/i);
      const tableHtml=tableMatch?.[1]||"";
      const rawRows=[...tableHtml.matchAll(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi)].map(m=>m[0]);
      const rowDebug=rawRows.filter(row=>/\/horse\//i.test(row)).map((row,index)=>{
        const cs=cells(row);
        const rankCell=cs.find(c=>/Result[_ -]?Num|Rank|Order|着順/i.test(c.attrs));
        const noCell=cs.find(c=>/Umaban|Horse[_ -]?Num|HorseNo|Num Txt_C|馬番/i.test(c.attrs));
        const link=(row.match(/<a\b[^>]*href=["']([^"']*\/horse\/[^"']*)["'][^>]*>([\s\S]*?)<\/a>/i)||[]);
        return {i:index+1,td:cs.length,rankAttrs:rankCell?.attrs||"",rankText:rankCell?.text||"",noAttrs:noCell?.attrs||"",noText:noCell?.text||"",cells:cs.map(c=>({a:c.attrs.slice(0,100),t:c.text.slice(0,90)})),cellsText:cs.map(c=>c.text).join("|"),horseHref:link[1]||"",horseName:link[2]?strip(link[2]):""};
      });
      const parseHeaderIndex=rawRows.findIndex(row=>{const hs=cells(row).map(c=>c.text.replace(/\s+/g,""));return hs.some(x=>x.includes("着順"))&&hs.some(x=>x.includes("馬番"))&&hs.some(x=>x.includes("馬名"));});
      const parseHeaderCells=parseHeaderIndex>=0?cells(rawRows[parseHeaderIndex]):[];
      const parseRankIndex=parseHeaderCells.findIndex(c=>c.text.replace(/\s+/g,"").includes("着順"));
      const parseNoIndex=parseHeaderCells.findIndex(c=>c.text.replace(/\s+/g,"").includes("馬番"));
      const parseNameIndex=parseHeaderCells.findIndex(c=>c.text.replace(/\s+/g,"").includes("馬名"));
      const parseChecks=rawRows.slice(parseHeaderIndex+1).filter(row=>/\/horse\//i.test(row)).map((row,index)=>{
        const cs=cells(row),rankText=cs[parseRankIndex]?.text||"",noText=cs[parseNoIndex]?.text||"",nameHtml=cs[parseNameIndex]?.html||"";
        const rank=num18(rankText),no=num18(noText),name=anchorHorseName(nameHtml,kind)||textHorseName(cs[parseNameIndex]?.text||"");
        return {i:index+1,rankText,noText,rank,no,name,rankOk:!!rank,noOk:!!no,nameOk:!!name,accepted:!!(rank&&no&&name)};
      });
      const headerDebug=rawRows.slice(0,3).map(row=>cells(row).map(c=>({a:c.attrs.slice(0,100),t:c.text.slice(0,80)})));
      const tableSummary=tables.map(x=>(x.id||"(idなし)")+"/"+(x.cls||"(classなし)")+"/tr"+x.rows+"/horseLink"+x.horseLinks).join(" | ")||"tableなし";
      const rowSummary=rowDebug.map(x=>x.i+":"+x.rankText+"/"+x.noText+"/"+x.horseName+" [cells="+x.cellsText+"]").join(" ; ");
      const headerSummary=headerDebug.map((row,i)=>"H"+i+":"+row.map(c=>c.t).join("|")).join(" / ");
      const diagnostic="取得診断：HTML "+html.length+"文字／All_Result_Table="+(tableMatch?"あり":"なし")+"／表="+tableSummary+"／馬行="+rowDebug.length+"／見出し="+headerSummary+"／各馬="+rowSummary;
      return json({error:"結果の取得件数が一致しません（出走頭数"+expected+"頭／取消・除外"+cancelled+"頭を除く照合対象"+expectedActive+"頭／取得"+result.length+"頭）。不完全な結果は保存しません。\n"+diagnostic,debug:{rows:result.length,expected,expected_active:expectedActive,cancelled,race_id:raceId(url),source:kind,html_length:html.length,has_all_result_table:!!tableMatch,tables,header:headerDebug,parse_header_index:parseHeaderIndex,parse_indexes:{rank:parseRankIndex,no:parseNoIndex,name:parseNameIndex},parse_checks:parseChecks,header_candidate_count:parseByHeader(html,kind).length,fallback_candidate_count:parseFallback(html,kind).length,horse_rows:rowDebug}},422);
    }
    const ranks=result.map(x=>x.rank),nos=result.map(x=>x.no);
    if(new Set(ranks).size!==result.length||new Set(nos).size!==result.length||!ranks.every((x,i)=>x===i+1))return json({error:"着順または馬番が重複・欠落しているため保存しません。",debug:{rows:result.length,expected,race_id:raceId(url),source:kind}},422);
    return json({ok:true,result,source:kind,race_id:raceId(url),expected_count:expectedActive||result.length,declared_field_size:expected||result.length,cancelled_count:cancelled});
  }catch(e){
    const msg=(e as any)?.name==="AbortError"?"結果ページ取得が9秒を超えたため中断しました。再度お試しください。":String((e as any)?.message||e);
    return json({error:msg},422);
  }
});
