import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, authorization, apikey, x-client-info",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS"
};
const DESKTOP_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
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
async function page(url: string) {
  const response = await fetch(url, {
    headers: {
      "User-Agent": DESKTOP_UA,
      "Accept-Language": "ja-JP,ja;q=0.9,en;q=0.7"
    },
    redirect: "follow"
  });
  if (!response.ok) throw new Error("netkeiba取得失敗: " + response.status + " " + url);
  return decode(await response.arrayBuffer());
}
function rows(html: string) {
  return [...html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map(match => {
    const body = match[1];
    const cells = [...body.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(x => strip(x[1]));
    const links = [...body.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)]
      .map(x => ({ href: x[1], text: strip(x[2]) }));
    return { cells, links };
  });
}
function parseTrainers(html: string) {
  const byHorse = new Map<string, any>();
  for (const row of rows(html)) {
    const horseLink = row.links.find(x => /\/horse\/[0-9a-z]{10}\/?/i.test(x.href));
    if (!horseLink) continue;
    const horseId = horseLink.href.match(/\/horse\/([0-9a-z]{10})/i)?.[1]?.toLowerCase();
    if (!horseId || byHorse.has(horseId)) continue;
    const trainerLink = row.links.find(x => /\/trainer\/(?:result\/(?:recent\/)?)?[0-9]+\/?/i.test(x.href));
    const trainerId = trainerLink?.href.match(/\/trainer\/(?:result\/(?:recent\/)?)?([0-9]+)/i)?.[1] || null;
    byHorse.set(horseId, {
      horse_id: horseId,
      horse_name: horseLink.text,
      trainer_id: trainerId,
      trainer_name: trainerLink?.text || null,
      trainer_region: row.cells.find(x => /^(美浦|栗東)/.test(x)) || null,
      source: "netkeiba-shutuba",
      trainer_available: !!(trainerId && trainerLink?.text)
    });
  }
  return [...byHorse.values()];
}
function parseHorseProfileTrainer(html: string) {
  const birthIndex = html.indexOf("生年月日");
  const searchStart = birthIndex >= 0 ? birthIndex : 0;
  const labelIndex = html.indexOf("調教師", searchStart);
  if (labelIndex < 0) return null;
  const context = html.slice(labelIndex, labelIndex + 1200);
  const match = context.match(/<a\b[^>]*href=["']([^"']*\/trainer\/(?:result\/(?:recent\/)?)?([0-9]+)\/?[^"']*)["'][^>]*>([\s\S]*?)<\/a>/i);
  if (!match) return null;
  const trainerName = strip(match[3]);
  if (!trainerName || trainerName.length > 30) return null;
  return {
    trainer_id: match[2],
    trainer_name: trainerName,
    trainer_region: strip(context).match(/(?:美浦|栗東)/)?.[0] || null,
    trainer_available: true,
    source: "netkeiba-horse-profile"
  };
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

    // 調教ページにはアクセスしない。出馬表から調教師を取得し、不足馬だけプロフィールで補完する。
    const shutubaHtml = await page("https://race.netkeiba.com/race/shutuba.html?race_id=" + raceId);
    const trainers = parseTrainers(shutubaHtml);
    const missingTrainerRows = trainers.filter(x => !x.trainer_available);
    const trainerProfileFallbackRows = await mapLimited(missingTrainerRows, 2, async horse => {
      const urls = [
        "https://db.netkeiba.com/horse/" + horse.horse_id + "/",
        "https://db.sp.netkeiba.com/horse/" + horse.horse_id + "/"
      ];
      for (const profileUrl of urls) {
        try {
          const html = await page(profileUrl);
          const profileTrainer = parseHorseProfileTrainer(html);
          if (profileTrainer) return { horse_id: horse.horse_id, horse_name: horse.horse_name, ...profileTrainer };
        } catch {}
      }
      return null;
    });
    for (const recovered of trainerProfileFallbackRows.filter(Boolean)) {
      const target = trainers.find(x => x.horse_id === recovered.horse_id);
      if (target) Object.assign(target, recovered);
    }

    const trainerIds = [...new Set(trainers.map(x => x.trainer_id).filter(Boolean))];
    const trainerStatsRows = await mapLimited(trainerIds, 4, async id => {
      const html = await page("https://db.netkeiba.com/trainer/result/" + id + "/");
      return { trainer_id: id, ...parseTrainerStats(html), source: "netkeiba-trainer-result" };
    });
    const trainerStats = new Map(trainerStatsRows.filter(Boolean).map(x => [x.trainer_id, x]));
    const merged = trainers.map(x => ({
      ...x,
      trainer_stats: x.trainer_id ? trainerStats.get(x.trainer_id) || null : null
    }));

    return json({
      race_id: raceId,
      source: "netkeiba-trainer-only",
      fetched_at: new Date().toISOString(),
      count: merged.length,
      trainer_count: merged.filter(x => x.trainer_available).length,
      diagnostics: {
        shutuba_horse_rows: trainers.length,
        shutuba_trainer_links: trainers.filter(x => x.source === "netkeiba-shutuba" && x.trainer_available).length,
        trainer_profile_fallback_requested_count: missingTrainerRows.length,
        trainer_profile_fallback_resolved_count: trainerProfileFallbackRows.filter(Boolean).length,
        trainer_stats_requested_count: trainerIds.length,
        trainer_stats_fetched_count: trainerStatsRows.filter(Boolean).length,
        trainer_stats_parsed_count: trainerStatsRows.filter(x => x?.available === true).length
      },
      horses: merged
    });
  } catch (error) {
    return json({ error: String((error as Error)?.message || error) }, 502);
  }
});