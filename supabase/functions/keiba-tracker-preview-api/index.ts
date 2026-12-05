import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, authorization, apikey, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { ...cors, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
  });

// Prediction snapshots now share the production app_id. Legacy preview rows remain readable for historical verification.
const APP_ID = "keiba-independent";
const LEGACY_PREVIEW_APP_ID = "keiba-independent-preview-jockey-capture-v1";

// Verified metadata for existing unsettled snapshots whose stored race metadata was incomplete or inconsistent.
// This is a display-only fallback; prediction snapshots and learning records are not modified.
const FALLBACK_RACE_META: Record<string, any> = {
  "202407030211": { race_name: "産経賞セントウルステークス", race_date: "2024-09-08", course: "中京", race_no: 11, distance: 1200, surface: "芝" },
  "202605050907": { race_name: "3歳以上1勝クラス", race_date: "2026-11-30", course: "東京", race_no: 7, distance: 1600, surface: "ダート" },
  "202605050610": { race_name: "レジェンドトレーナーカップ", race_date: "2026-11-23", course: "東京", race_no: 10, distance: 2100, surface: "ダート" },
  "202606050111": { race_name: "ステイヤーズS", race_date: "2026-12-05", course: "中山", race_no: 11, distance: 3600, surface: "芝" },
  "202607040211": { race_name: "チャンピオンズカップ", race_date: "2026-12-06", course: "中京", race_no: 11, distance: 1800, surface: "ダート" },
  "202609050111": { race_name: "鳴尾記念", race_date: "2026-12-05", course: "阪神", race_no: 11, distance: 1800, surface: "芝" }
};
const clean = (value: unknown) => String(value ?? "").trim();

function raceIdFromUrl(value: unknown) {
  let input = clean(value);
  for (let i = 0; i < 3; i++) {
    try { input = decodeURIComponent(input); } catch { break; }
  }
  const match = input.match(/(?:race_id[=:_-]*|\/race\/)(20\d{10})/i) || input.match(/\b(20\d{10})\b/);
  return match?.[1] ?? "";
}
function memoryRaceKey(r: any) {
  const rid = String(r?.raceId || "").trim();
  if (/^20\d{10}$/.test(rid)) return rid;
  const rk = String(r?.raceKey || "").trim();
  if (/^rid\|20\d{10}$/.test(rk)) return rk.slice(4);
  return raceIdFromUrl(r?.resultUrl) || raceIdFromUrl(r?.raceUrl) || raceIdFromUrl(rk) ||
    rk || [r?.date, r?.course, r?.raceNo, r?.surface, r?.distance].filter(Boolean).join("|");
}
async function allHorseMemory(sb: any) {
  const out: any[] = [];
  for (let from = 0; ; from += 1000) {
    const q = await sb.from("keiba_horse_memory").select("horse_name,memory_json").range(from, from + 999);
    if (q.error) throw q.error;
    out.push(...(q.data || []));
    if ((q.data || []).length < 1000) break;
  }
  return out;
}
function ticketHit(tickets: any[], top3: number[]) {
  const topSet = new Set(top3);
  const lengths = tickets.map(t => Array.isArray(t) ? t.length : 0).filter(Boolean);
  if (!lengths.length) return { hit: false, bet_type: "3連複" };
  if (lengths.every(n => n === 2)) {
    return {
      hit: tickets.some(t => Array.isArray(t) && t.length === 2 && t.map(Number).every(n => topSet.has(n))),
      bet_type: "ワイド"
    };
  }
  const key = (a: number[]) => a.slice().sort((x, y) => x - y).join("-");
  const target = key(top3);
  return {
    hit: tickets.some(t => Array.isArray(t) && t.length === 3 && key(t.map(Number)) === target),
    bet_type: "3連複"
  };
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (request.method !== "POST") return json({ error: "POST only" }, 405);

  try {
    const body = await request.json();
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    if (body?.action === "save_prediction") {
      const raceUrl = clean(body.race_url);
      const raceId = clean(body.race_id || raceIdFromUrl(raceUrl));
      if (!/^20\d{10}$/.test(raceId)) return json({ error: "race_idを確認できません" }, 400);

      const ranking = Array.isArray(body.ranking) ? body.ranking.slice(0, 30) : [];
      if (!ranking.length) return json({ error: "rankingが空です" }, 400);
      const serialized = JSON.stringify(ranking);
      if (serialized.length > 1_500_000) return json({ error: "保存データが上限を超えています" }, 413);

      const row = {
        app_id: APP_ID,
        race_id: raceId,
        race_date: body.race_date || null,
        course: body.course || null,
        race_no: body.race_no || null,
        surface: body.surface || null,
        distance: body.distance || null,
        mode: body.mode || "AI分析",
        ticket_count: Number(body.ticket_count) || 0,
        tickets: Array.isArray(body.tickets) ? body.tickets : [],
        result_top3: null,
        hit: null,
        miss_type: null,
        settled_at: null,
        ranking,
        odds: {
          ...(body.odds && typeof body.odds === "object" ? body.odds : {}),
          capture_version: "jockey-history-field-size-v1",
          race_field_size: Number.isInteger(Number(ranking[0]?.current_field_size))
            ? Number(ranking[0].current_field_size) : null,
          race_field_size_source: "imported_entry_roster",
          jockey_capture_status: clean(body.jockey_capture_status) || "unknown"
        },
        snapshot_at: new Date().toISOString()
      };
      const { data, error } = await supabase
        .from("keiba_prediction_snapshots")
        .upsert(row, { onConflict: "app_id,race_id" })
        .select("id,app_id,race_id,snapshot_at")
        .single();
      if (error) throw error;
      return json({ saved: true, isolated: true, app_id: APP_ID, row: data });
    }

    if (body?.action === "settle_prediction") {
      const raceUrl = clean(body.race_url);
      const resultUrl = clean(body.result_url);
      const raceId = clean(body.race_id || raceIdFromUrl(raceUrl));
      if (!/^20\d{10}$/.test(raceId)) return json({ settled: false, reason: "race_idなし" });
      const resultRaceId = raceIdFromUrl(resultUrl);
      if (!resultRaceId || resultRaceId !== raceId) {
        return json({ settled: false, reason: "出馬表と結果URLのrace_idが一致しません" }, 400);
      }

      const actual = Array.isArray(body.actual_result) ? body.actual_result : [];
      const q = await supabase.from("keiba_prediction_snapshots")
        .select("id,tickets,ranking,settled_at")
        .in("app_id", [APP_ID, LEGACY_PREVIEW_APP_ID]).eq("race_id", raceId)
        .order("snapshot_at", { ascending: false }).limit(1);
      if (q.error) throw q.error;
      const prediction = q.data?.[0];
      if (!prediction) return json({ settled: false, reason: "検証用予想記録なし" });

      const ranking = Array.isArray(prediction.ranking) ? prediction.ranking : [];
      const cancelled = Array.isArray(body.cancelled_horses) ? body.cancelled_horses : [];
      const cancelledNos = cancelled.map((x: any) => Number(x?.no));
      const actualNos = actual.map((x: any) => Number(x?.no));
      const missingCount = ranking.length - actual.length;
      const validCancelled = cancelled.length === missingCount &&
        cancelledNos.every((n: number) => Number.isInteger(n) && n >= 1) &&
        new Set(cancelledNos).size === cancelledNos.length &&
        cancelledNos.every((n: number) => ranking.some((h: any) => Number(h?.no) === n)) &&
        cancelledNos.every((n: number) => !actualNos.includes(n)) &&
        cancelled.every((x: any) => {
          const match = ranking.find((h: any) => Number(h?.no) === Number(x?.no));
          return match && clean(x?.name) && clean(match?.name) === clean(x?.name);
        });
      const activeRanking = ranking.filter((h: any) => !cancelledNos.includes(Number(h?.no)));
      const expectedCount = activeRanking.length;
      const ranks = actual.map((x: any) => Number(x?.rank));
      const numbers = actualNos;
      const actualMatchesActive = numbers.every((n: number) => activeRanking.some((h: any) => Number(h?.no) === n)) &&
        activeRanking.every((h: any) => numbers.includes(Number(h?.no)));
      if (expectedCount < 2 || actual.length !== expectedCount ||
          (missingCount > 0 && !validCancelled) ||
          (missingCount === 0 && cancelled.length !== 0) ||
          !actualMatchesActive ||
          ranks.some((n: number) => !Number.isInteger(n) || n < 1 || n > expectedCount) ||
          numbers.some((n: number) => !Number.isInteger(n) || n < 1) ||
          new Set(ranks).size !== expectedCount || new Set(numbers).size !== expectedCount) {
        return json({ settled: false, reason: "結果頭数・着順・馬番または取消馬情報が予想記録と整合しません", expected_count: expectedCount, actual_count: actual.length, cancelled_count: cancelled.length }, 422);
      }
      const top3Rows = actual.slice().sort((a: any, b: any) => Number(a.rank) - Number(b.rank)).slice(0, 3);
      if (top3Rows.length !== 3) return json({ settled: false, reason: "3着までの結果が不足しています" }, 422);
      const top3 = top3Rows.map((x: any) => Number(x.no));
      const verdict = ticketHit(Array.isArray(prediction.tickets) ? prediction.tickets : [], top3);
      const settledAt = new Date().toISOString();
      const update = await supabase.from("keiba_prediction_snapshots")
        .update({
          result_top3: top3,
          hit: verdict.hit,
          miss_type: verdict.hit ? null : `${verdict.bet_type}不的中`,
          settled_at: settledAt
        }).eq("id", prediction.id);
      if (update.error) throw update.error;
      return json({ settled: true, isolated: true, hit: verdict.hit, bet_type: verdict.bet_type, result_top3: top3, settled_at: settledAt });
    }

    if (body?.action === "stats") {
      const [hmCount, hmRows, learningRows, predictions] = await Promise.all([
        supabase.from("keiba_horse_memory").select("horse_name", { count: "exact", head: true }),
        allHorseMemory(supabase),
        supabase.from("keiba_learning_results")
          .select("id,race_name,result_url,race_url,actual_result,created_at")
          .order("created_at", { ascending: false }).limit(5000),
        supabase.from("keiba_prediction_snapshots")
          .select("app_id,race_id,race_date,course,race_no,distance,surface,snapshot_at,settled_at,hit")
          .in("app_id", [APP_ID, LEGACY_PREVIEW_APP_ID]).order("snapshot_at", { ascending: false }).limit(5000)
      ]);
      if (hmCount.error) throw hmCount.error;
      if (learningRows.error) throw learningRows.error;
      if (predictions.error) throw predictions.error;

      const raceSet = new Set<string>(), entrySet = new Set<string>();
      for (const horse of hmRows) {
        const rows = Array.isArray(horse?.memory_json?.learnedResults) ? horse.memory_json.learnedResults : [];
        for (const row of rows) {
          const key = memoryRaceKey(row);
          if (!key) continue;
          raceSet.add(key);
          entrySet.add(`${horse.horse_name}|${key}`);
        }
      }

      const byRace = new Map<string, any>();
      for (const row of predictions.data || []) {
        const key = String(row?.race_id || "").trim();
        if (!key) continue;
        const old = byRace.get(key);
        if (!old || (!!row.settled_at && !old.settled_at) || (!!row.settled_at === !!old.settled_at && row.app_id === APP_ID && old.app_id !== APP_ID)) byRace.set(key, row);
      }
      const uniquePredictions = [...byRace.values()];
      const raceNames = new Map<string, string>();
      for (const row of learningRows.data || []) {
        const id = raceIdFromUrl(row?.race_url) || raceIdFromUrl(row?.result_url);
        if (id && row?.race_name && !raceNames.has(id)) raceNames.set(id, String(row.race_name));
      }
      const unverifiedRaces = uniquePredictions
        .filter(row => !row.settled_at)
        .map(row => {
          const id = String(row.race_id);
          const fallback = FALLBACK_RACE_META[id];
          return {
            race_id: id,
            race_name: fallback?.race_name || raceNames.get(id) || "",
            race_date: fallback?.race_date || row.race_date || null,
            course: fallback?.course || row.course || null,
            race_no: fallback?.race_no || row.race_no || null,
            distance: fallback?.distance || row.distance || null,
            surface: fallback?.surface || row.surface || null,
            snapshot_at: row.snapshot_at || null
          };
        });
      const latest = (learningRows.data || [])[0] || null;
      return json({
        stats_scope: "combined-production-and-legacy-preview",
        unverified_races: unverifiedRaces,
        saved_horses: hmCount.count || 0,
        total_result_races: raceSet.size,
        total_result_entries: entrySet.size,
        latest_current: latest,
        predictions: uniquePredictions.length,
        verified_predictions: uniquePredictions.filter(x => !!x.settled_at).length,
        hit_predictions: uniquePredictions.filter(x => !!x.settled_at && x.hit === true).length
      });
    }

    return json({ error: "unsupported action" }, 400);
  } catch (error) {
    return json({ error: String((error as Error)?.message || error) }, 500);
  }
});