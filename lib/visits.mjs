// 방문 기록 받기·모으기 — Vercel Blob 비공개 저장소(2026-12-10, 덴탈가이드 관리 화면과 통일).
// 가이드들의 app/api/hit/route.ts · app/admin/stats/page.tsx(loadDays) · app/api/stats/today/route.ts 를 이 사이트 함수로 옮긴 것.
import crypto from 'node:crypto';
import { del, get, list, put } from '@vercel/blob';
import { GUIDES } from '../content/guides.mjs';
import { ARTICLES } from '../content/articles.mjs';
import { ADMIN, HIT_PREFIX, SUM_PREFIX, STATS_START, attribute, isBot, isOurs, isSkippedCountry, kstDate, mergeSums, refLabel, sourceOf, summarize, entrySummary } from './stats.mjs';

const SELF = (() => {
  try {
    return new URL(process.env.SITE_URL || 'https://datecheck.co.kr').hostname;
  } catch {
    return 'datecheck.co.kr';
  }
})();
const clip = (v, max) => (typeof v === 'string' ? v.replace(/\u0000/g, '').trim().slice(0, max) : '');
const ready = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);

/** 방문 한 줄 남기기 — 수집기·우리 쪽은 아무것도 남기지 않는다(응답은 똑같이) */
export async function recordHit(req, b, ip) {
  if (isBot(req.headers['user-agent'])) return;
  if (isSkippedCountry(req.headers['x-vercel-ip-country'])) return;
  if (String(req.headers.cookie || '').includes(`${ADMIN.nostat}=1`)) return;
  if (isOurs(ip) || !ready()) return;
  const id = clip(b.id, 40);
  const vid = clip(b.vid, 40);
  const p = clip(b.p, 300);
  if (!id || !vid || !p) return;
  const at = new Date();
  const d = typeof b.d === 'number' && b.d >= 0 && b.d < 7200 ? Math.round(b.d) : undefined;
  const doc = { id, vid, at: at.toISOString(), p, r: refLabel(clip(b.r, 300), SELF, req.headers['user-agent']), w: typeof b.w === 'number' && b.w > 0 && b.w < 10000 ? Math.round(b.w) : 0, ...(d === undefined ? {} : { d }) };
  try {
    const name = `${HIT_PREFIX}${kstDate(at)}/${at.toISOString().replace(/[:.]/g, '-')}-${id}${d === undefined ? '' : '-end'}.json`;
    await put(name, JSON.stringify(doc), { access: 'private', contentType: 'application/json', addRandomSuffix: false });
  } catch {
    // 기록이 실패해도 방문자 화면에는 아무 일도 없어야 한다
  }
}

async function readJson(pathname) {
  try {
    const r = await get(pathname, { access: 'private' });
    if (!r || r.statusCode !== 200) return null;
    return JSON.parse(await new Response(r.stream).text());
  } catch {
    return null;
  }
}

async function hitsOf(prefix) {
  const out = [];
  let cursor;
  do {
    const res = await list({ prefix, limit: 1000, cursor });
    cursor = res.hasMore ? res.cursor : undefined;
    await Promise.all(res.blobs.map(async (b) => { const h = await readJson(b.pathname); if (h) out.push({ path: b.pathname, h }); }));
  } while (cursor);
  return out;
}

/** 오늘 방문 숫자(운영 앱 목록) */
export async function todayCount() {
  if (!ready()) return { visits: 0, views: 0, people: 0 };
  const today = kstDate();
  const s = summarize(today, (await hitsOf(`${HIT_PREFIX}${today}/`)).map((x) => x.h));
  return { date: today, visits: s.visits, views: s.views, people: s.people };
}

/** 날짜별 기록을 모은다. 오늘·어제가 아닌 날은 요약 한 파일로 접고 원본을 지운다(가이드 loadDays 와 같다) */
async function loadDays(days) {
  const today = kstDate();
  const want = [];
  for (let i = 0; i < days; i++) want.push(new Date(Date.now() + 9 * 3600_000 - i * 86400_000).toISOString().slice(0, 10));
  const sums = new Map();
  const { blobs: sumBlobs } = await list({ prefix: SUM_PREFIX, limit: 1000 });
  await Promise.all(sumBlobs.map(async (b) => {
    const date = b.pathname.slice(SUM_PREFIX.length).replace(/\.json$/, '');
    if (!want.includes(date)) return;
    const s = await readJson(b.pathname);
    if (s) sums.set(date, s);
  }));
  const raw = new Map();
  for (const { path, h } of await hitsOf(HIT_PREFIX)) {
    const date = path.slice(HIT_PREFIX.length, HIT_PREFIX.length + 10);
    if (!want.includes(date) || sums.has(date)) continue;
    const arr = raw.get(date) ?? [];
    arr.push(h);
    raw.set(date, arr);
  }
  for (const [date, hits] of raw) sums.set(date, summarize(date, hits));

  // 최근 방문 목록 — 접지 않은 날(오늘·어제)을 하나로 합쳐 최신순, 들어온 곳은 그 방문 기준
  const merged = new Map();
  for (const hits of raw.values()) for (const h of hits) {
    const cur = merged.get(h.id);
    merged.set(h.id, cur ? { ...cur, ...h, at: cur.at, d: h.d ?? cur.d } : { ...h });
  }
  const srcOf = attribute([...merged.values()]).byId;
  const recent = [...merged.values()].sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 60).map((h) => ({ ...h, src: srcOf.get(h.id) ?? sourceOf(h), label: pathLabel(h.p) }));

  const keepRaw = new Set([today, kstDate(new Date(Date.now() - 86400_000))]);
  for (const [date, hits] of raw) {
    if (keepRaw.has(date) || hits.length === 0) continue;
    try {
      await put(`${SUM_PREFIX}${date}.json`, JSON.stringify(sums.get(date)), { access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true });
      const { blobs } = await list({ prefix: `${HIT_PREFIX}${date}/`, limit: 1000 });
      await Promise.all(blobs.map((b) => del(b.pathname).catch(() => {})));
    } catch {
      // 접기에 실패해도 화면은 그대로 보여 준다
    }
  }
  return {
    sums: want.map((d) => sums.get(d) ?? { date: d, views: 0, visits: 0, people: 0, avgStay: 0, stayN: 0, mobile: 0, pages: {}, refs: {} }).sort((a, b) => (a.date < b.date ? -1 : 1)),
    recent,
    // 오늘 들어온 곳마다 사람 수와 처음 본 쪽(같은 열람의 들어올 때·떠날 때는 하나로) — 쪽은 사람 말로
    entries: entrySummary([...new Map((raw.get(today) ?? []).map((h) => [h.id, h])).values()]).map((e) => ({ ...e, pages: e.pages.map(([p, k]) => [pathLabel(p), k]) })),
  };
}

/** 관리 화면 방문 통계에 줄 것 — d = 7·30·90·all */
export async function visitsFor(d) {
  const isAll = d === 'all';
  const range = isAll ? Math.max(1, Math.round((Date.parse(kstDate()) - Date.parse(STATS_START)) / 86400_000) + 1) : d === '7' ? 7 : d === '90' ? 90 : 30;
  if (!ready()) return { range, isAll, days: [], all: mergeSums([]), recent: [], entries: [], pageLabels: {}, ready: false };
  const { sums, recent, entries } = await loadDays(range);
  const all = mergeSums(sums);
  const pageLabels = Object.fromEntries(Object.keys(all.pages).map((p) => [p, pathLabel(p)]));
  return { range, isAll, days: sums, all, recent, entries, pageLabels, ready: true };
}

/* ── 주소를 사람 말로(관리 화면 '최근 들어온 사람') ── */
const NAMES = new Map([...GUIDES, ...ARTICLES].map((g) => [g.slug, g.name]));
const FIXED = { '': '첫 화면', guide: '안내 글 모음', report: '조회 결과', my: '내 조회 기록', privacy: '개인정보 처리방침', terms: '이용약관', admin: '관리 화면' };
export function pathLabel(raw) {
  const [pathOnly] = String(raw).split('?');
  const seg = pathOnly.split('/').filter(Boolean);
  if (seg.length === 0) return FIXED[''];
  if (seg[0] === 'guide' && seg[1]) return NAMES.get(seg[1].replace(/\.html$/, '')) ?? FIXED.guide;
  return FIXED[seg[0].replace(/\.html$/, '')] ?? pathOnly;
}

/* ── 관리자 로그인 쿠키·운영 앱 열쇠 ── */
export const signAdmin = (key) => crypto.createHmac('sha256', key).update(ADMIN.salt).digest('hex');
const kstDay = (ms) => new Date(ms + 9 * 3600_000).toISOString().slice(0, 10);
const dayKey = (pw, day) => crypto.createHmac('sha256', pw).update(`open:${day}`).digest('hex').slice(0, 24);
/** 운영 앱이 들고 온 하루짜리 열쇠가 맞나 — 만드는 값 = OPS_OPEN_PW(없으면 ADMIN_KEY), 어제 열쇠도 받는다 */
export function openKeyOk(t) {
  const pw = process.env.OPS_OPEN_PW || process.env.ADMIN_KEY || '';
  if (!pw || String(t).length !== 24) return false;
  const got = Buffer.from(String(t));
  return [kstDay(Date.now()), kstDay(Date.now() - 86400_000)].some((d) => {
    const want = Buffer.from(dayKey(pw, d));
    return got.length === want.length && crypto.timingSafeEqual(got, want);
  });
}
