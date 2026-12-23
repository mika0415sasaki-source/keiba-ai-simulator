import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, authorization, apikey, x-client-info",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS"
};
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...cors, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });

function decode(buffer: ArrayBuffer) {
  let value = new TextDecoder("utf-8").decode(buffer);
  if (value.includes("�")) {
    try { value = new TextDecoder("shift_jis").decode(buffer); } catch {}
  }
  return value;
}
function strip(value: string) {
  return value.replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ").replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"').replace(/&#39;/gi, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/\s+/g, " ").trim().normalize("NFKC");
}
async function page(url: string, userAgent = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1") {
  const response = await fetch(url, {
    headers: {
      "User-Agent": userAgent,
      "Accept-Language": "ja-JP,ja;q=0.9,en;q=0.7"
    },
    redirect: "follow"
  });
  if (!response.ok) throw new Error("netkeiba取得失敗: " + response.status + " " + url);
  return decode(await response.arrayBuffer());
}

async function inspectUserAgent(url: string, userAgent: string) {
  const response = await fetch(url, {
    headers: {
      "User-Agent": userAgent,
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "ja-JP,ja;q=0.9,en-US;q=0.7,en;q=0.5"
    },
    redirect: "follow"
  });
  const html = decode(await response.arrayBuffer());
  const trainerLinks = [...html.matchAll(/<a\b[^>]*href=["']([^"']*\/trainer\/[^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi)]
    .slice(0, 8).map(x => ({ href: x[1], text: strip(x[2]) }));
  return {
    status: response.status,
    final_url: response.url,
    html_length: html.length,
    horse_links: [...html.matchAll(/<a\b[^>]*href=["'][^"']*\/horse\/[0-9a-z]{10}[^"']*["']/gi)].length,
    trainer_link_count: [...html.matchAll(/<a\b[^>]*href=["'][^"']*\/trainer\/[^"']*["']/gi)].length,
    trainer_samples: trainerLinks,
    title: html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/<[^>]+>/g, " ").trim() || null
  };
}

function rows(html: string) {
  return [...html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map(match => {
    const body = match[1];
    const cells = [...body.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(x => strip(x[1]));
    const links = [...body.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)]
      .map(x => ({ href: x[1], text: strip(x[2]) }));
    return { body, cells, links, text: strip(body) };
  });
}
function horseLinkOf(row: any) {
  return row.links.find((x: any) => /\/horse\/[0-9a-z]{10}\/?(?:[?#]|$)/i.test(x.href) ||
    /\/horse\/[0-9a-z]{10}\/?/i.test(x.href)) || null;
}
function parseTrainingSummary(html: string) {
  const byId = new Map<string, any>();
  for (const row of rows(html)) {
    const horseLink = horseLinkOf(row);
    if (!horseLink) continue;
    const id = horseLink.href.match(/\/horse\/([0-9a-z]{10})/i)?.[1]?.toLowerCase();
    if (!id) continue;
    const evaluation = row.cells.map((x: string) => x.toUpperCase()).find((x: string) => /^[SABCD]$/.test(x)) || null;
    const review = row.cells.find((x: string) => /態勢|仕上|動き|気配|順調|目立|手応|余力|良化|平凡|劣る|素軽/.test(x)) || null;
    byId.set(id, {
      horse_id: id, horse_name: horseLink.text, records: [],
      summary: { text: row.text, cells: row.cells, review, evaluation },
      training_available: true, latest: { review, evaluation, text: row.text, source: "netkeiba-oikiri-summary" }
    });
  }
  return [...byId.values()];
}
function parseTraining(html: string) {
  const byId = new Map<string, any>();
  let current: any = null;
  for (const row of rows(html)) {
    const horseLink = horseLinkOf(row);
    const primaryHorseRow = /^\d+$/.test(row.cells[0] || "") &&
      /^\d+$/.test(row.cells[1] || "") && !!horseLink;
    if (primaryHorseRow) {
      const id = horseLink.href.match(/\/horse\/([0-9a-z]{10})/i)?.[1]?.toLowerCase();
      if (!id) { current = null; continue; }
      current = byId.get(id) || { horse_id: id, horse_name: horseLink.text, records: [], summary: null };
      const evalValue = row.cells.map((x: string) => x.toUpperCase()).find((x: string) => /^[SABCD]$/.test(x)) || null;
      current.summary = { text: row.text, cells: row.cells, review: row.cells.find((x: string) => /態勢|仕上|動き|気配|順調|目立|手応|余力|良化/.test(x)) || null, evaluation: evalValue };
      byId.set(id, current);
      continue;
    }
    if (!current) continue;
    const date = row.cells.find((x: string) => /^20\d{2}\/\d{1,2}\/\d{1,2}/.test(x)) || null;
    if (!date) continue;
    const dateIndex = row.cells.indexOf(date);
    const cells = row.cells.slice(dateIndex);
    const evaluation = [...cells].reverse().find((x: string) => /^[SABCD]$/.test(x.toUpperCase()))?.toUpperCase() || null;
    const effort = cells.find((x: string) => /^(馬也|一杯|強め|末強め|Ｇ強|強|軽め)$/.test(x)) || null;
    const timeValues = cells.flatMap((x: string) => [...x.matchAll(/\b\d{1,2}\.\d\b/g)].map((m: any) => Number(m[0])));
    current.records.push({
      date, course: cells[1] || null, going: cells[2] || null, rider: cells[3] || null,
      times: timeValues, paired_work: cells.find((x: string) => /併入|先着|遅れ/.test(x)) || null,
      position: cells.find((x: string) => /^外|^中|^内/.test(x)) || null,
      effort, review: cells.find((x: string) => /順調|動き|仕上|態勢|気配|余力|手応|良化|平凡|劣る/.test(x)) || null,
      evaluation, cells, source: "netkeiba-oikiri-intermediate"
    });
  }
  return [...byId.values()].map(entry => ({
    ...entry, training_available: entry.records.length > 0 || !!entry.summary,
    latest: entry.records[0] || entry.summary || null
  }));
}
function parseTrainers(html: string) {
  const out: any[] = [];
  for (const row of rows(html)) {
    const horseLink = row.links.find(x => /\/horse\/[0-9a-z]{10}\/?/i.test(x.href));
    if (!horseLink) continue;
    const horseId = horseLink.href.match(/\/horse\/([0-9a-z]{10})/i)?.[1]?.toLowerCase();
    if (!horseId) continue;
    const trainerLink = row.links.find(x => /\/trainer\/(?:result\/(?:recent\/)?)?[0-9]+\/?/i.test(x.href));
    const trainerId = trainerLink?.href.match(/\/trainer\/(?:result\/(?:recent\/)?)?([0-9]+)/i)?.[1] || null;
    out.push({
      horse_id: horseId,
      horse_name: horseLink.text,
      trainer_id: trainerId,
      trainer_name: trainerLink?.text || null,
      trainer_region: row.cells.find(x => /^(美浦|栗東)/.test(x)) || null,
      source: "netkeiba-shutuba",
      trainer_available: !!(trainerId || trainerLink?.text)
    });
  }
  return out;
}
function parseTrainerStats(html: string) {
  const all = rows(html);
  const totals = all.find(x => /^(通算|累計)$/.test(x.cells[0] || ""));
  const currentYear = String(new Date().getFullYear());
  const year = all.find(x => x.cells[0] === currentYear);
  const parseLine = (row: any) => {
    if (!row) return null;
    const c = row.cells;
    const num = (v: string) => {
      const n = Number(String(v || "").replace(/[,％%]/g, ""));
      return Number.isFinite(n) ? n : null;
    };
    return {
      label: c[0] || null,
      wins: num(c[2]), seconds: num(c[3]), thirds: num(c[4]), unplaced: num(c[5]),
      win_rate: num(c[16]), quinella_rate: num(c[17]), place_rate: num(c[18]),
      raw_cells: c
    };
  };
  return {
    career: parseLine(totals),
    current_year: parseLine(year),
    available: !!(totals || year)
  };
}
async function mapLimited<T, R>(items: T[], limit: number, work: (item: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const i = next++;
      if (i >= items.length) return;
      try { out[i] = await work(items[i]); } catch { out[i] = null as R; }
    }
  });
  await Promise.all(workers);
  return out;
}
Deno.serve(async request => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const url = new URL(request.url);
    const body = request.method === "POST" ? await request.json().catch(() => ({})) : {};
    const raceId = String(body.race_id || url.searchParams.get("race_id") || "").replace(/\D/g, "");
    if (!/^20\d{10}$/.test(raceId)) return json({ error: "race_id不正" }, 422);
    const [trainingSummaryHtml, trainingDetailHtml, shutubaHtml] = await Promise.all([
      page("https://race.netkeiba.com/race/oikiri.html?race_id=" + raceId),
      page("https://race.netkeiba.com/race/oikiri.html?race_id=" + raceId + "&type=1"),
      page("https://race.netkeiba.com/race/shutuba.html?race_id=" + raceId, "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36")
    ]);
    const diagnosticUrl = "https://race.netkeiba.com/race/shutuba.html?race_id=" + raceId;
    const userAgentComparison = await Promise.all([
      inspectUserAgent(diagnosticUrl, "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.7 Mobile/15E148 Safari/604.1"),
      inspectUserAgent(diagnosticUrl, "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36")
    ]);
    const summaryRows = parseTrainingSummary(trainingSummaryHtml);
    const detailRows = parseTraining(trainingDetailHtml);
    const trainingMap = new Map<string, any>(summaryRows.map((x: any) => [x.horse_id, x]));
    for (const detail of detailRows) {
      const prior = trainingMap.get(detail.horse_id) || {};
      trainingMap.set(detail.horse_id, {
        ...prior, ...detail,
        summary: detail.summary || prior.summary || null,
        records: detail.records || [],
        training_available: !!(detail.records?.length || detail.summary || prior.training_available),
        latest: detail.records?.[0] || detail.summary || prior.latest || null
      });
    }
    const training = [...trainingMap.values()];
    const trainers = parseTrainers(shutubaHtml);
    const trainerIds = [...new Set(trainers.map(x => x.trainer_id).filter(Boolean))];
    const trainerStatsRows = await mapLimited(trainerIds, 4, async id => {
      const html = await page("https://db.netkeiba.com/trainer/result/" + id + "/");
      return { trainer_id: id, ...parseTrainerStats(html), source: "netkeiba-trainer-result" };
    });
    const trainerStats = new Map(trainerStatsRows.filter(Boolean).map(x => [x.trainer_id, x]));
    const trainerMap = new Map(trainers.map(x => [x.horse_id, {
      ...x, trainer_stats: x.trainer_id ? trainerStats.get(x.trainer_id) || null : null
    }]));
    const merged = training.map(x => ({ ...x, ...(trainerMap.get(x.horse_id) || {}) }));
    for (const trainer of trainers) {
      if (!merged.some(x => x.horse_id === trainer.horse_id)) merged.push({
        ...trainer, records: [], training_available: false
      });
    }
    console.log("TRAINER_HTML_DIAG", JSON.stringify({
      race_id: raceId,
      shutuba_length: shutubaHtml.length,
      row_count: rows(shutubaHtml).length,
      row_trainer_links: rows(shutubaHtml).reduce((n, row) => n + row.links.filter(x => x.href.includes("/trainer/")).length, 0),
      global_horse_path_count: shutubaHtml.split("/horse/").length - 1,
      global_trainer_path_count: shutubaHtml.split("/trainer/").length - 1,
      trainer_samples: rows(shutubaHtml).flatMap(row => row.links.filter(x => x.href.includes("/trainer/")).map(x => ({ href: x.href, text: x.text }))).slice(0, 20),
      horse_trainer_pairs: rows(shutubaHtml).filter(row => row.links.some(x => x.href.includes("/horse/")) && row.links.some(x => x.href.includes("/trainer/"))).length,
      user_agent_comparison: userAgentComparison
    }));
    return json({
      race_id: raceId,
      source: "netkeiba",
      fetched_at: new Date().toISOString(),
      training_page_available: trainingSummaryHtml.length > 1000 || trainingDetailHtml.length > 1000,
      shutuba_page_available: shutubaHtml.length > 1000,
      count: merged.length,
      training_count: training.filter(x => x.training_available).length,
      trainer_count: trainers.filter(x => x.trainer_available).length,
      diagnostics: {
        summary_html_length: trainingSummaryHtml.length,
        detail_html_length: trainingDetailHtml.length,
        shutuba_html_length: shutubaHtml.length,
        summary_rows: rows(trainingSummaryHtml).length,
        detail_rows: rows(trainingDetailHtml).length,
        shutuba_rows: rows(shutubaHtml).length,
        summary_horse_rows: summaryRows.length,
        detail_horse_rows: detailRows.length,
        shutuba_horse_rows: trainers.length,
        shutuba_trainer_links: rows(shutubaHtml).reduce((n, row) => n + row.links.filter(x => /\/trainer\//i.test(x.href)).length, 0),
        global_horse_links: [...shutubaHtml.matchAll(/<a\b[^>]*href=["']([^"']*\/horse\/[0-9a-z]{10}[^"']*)["'][^>]*>/gi)].length,
        global_trainer_links: [...shutubaHtml.matchAll(/<a\b[^>]*href=["']([^"']*\/trainer\/[^"']*)["'][^>]*>/gi)].length,
        trainer_anchor_samples: [...shutubaHtml.matchAll(/<a\b[^>]*href=["']([^"']*\/trainer\/[^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi)].slice(0, 20).map(x => ({ href: x[1], text: strip(x[2]) })),
        horse_trainer_row_pairs: rows(shutubaHtml).filter(row => row.links.some(x => /\/horse\/[0-9a-z]{10}/i.test(x.href)) && row.links.some(x => /\/trainer\//i.test(x.href))).length,
        summary_preview: strip(trainingSummaryHtml).slice(0, 180),
        shutuba_preview: strip(shutubaHtml).slice(0, 180)
      },
      horses: merged
    });
  } catch (error) {
    return json({ error: String((error as Error)?.message || error) }, 502);
  }
});