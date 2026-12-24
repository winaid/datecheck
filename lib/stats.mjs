// 방문 기록 — 공용 규칙과 집계(2026-12-10 오너 "각 프로젝트 관리자 페이지 전부 덴탈가이드 관리자 페이지랑 통일").
// 덴탈가이드·업종 가이드·동물병원 가이드·winai AEO 의 lib/stats.ts 를 그대로 옮긴 것(이 사이트는 TypeScript 를 쓰지 않아 .mjs).
// ★ 사람만 센다. 봇(검색·AI 수집기)과 우리 쪽 접속은 처음부터 기록하지 않는다.
// ★ 남기지 않는 것: IP·쿠키 식별자. 방문자 구분은 브라우저가 스스로 만든 무작위 글자(vid)뿐.

/** 이 사이트 설정 — 가이드들의 lib/admin.ts 와 같은 칸 */
export const ADMIN = {
  cookie: 'dc_admin',
  salt: 'datecheck-admin',
  nostat: 'dc_nostat',
  vid: 'dc_vid',
  ns: '',
  reportsLabel: '현황·문의',
  statsStart: '2026-12-10',
};

export const HIT_PREFIX = `hits/${ADMIN.ns}`;
export const SUM_PREFIX = `hitsum/${ADMIN.ns}`;
export const STATS_START = ADMIN.statsStart;
/** AI 답변에서 온 곳 — 관리 화면이 따로 더해 보여 준다 */
export const AI_SOURCES = ['챗GPT', '퍼플렉시티', '제미나이', '코파일럿', '클로드'];

/** 수집기로 보이는 이름들 — 걸리면 기록하지 않는다 */
const BOT = /bot|crawler|spider|crawl|slurp|scrapy|curl|wget|python-|httpx|aiohttp|urllib|okhttp|go-http-client|java\/|httpclient|libwww|postman|insomnia|undici|zgrab|axios|node-fetch|headless|phantom|puppeteer|playwright|lighthouse|pagespeed|preview|monitor|uptime|pingdom|gtmetrix|facebookexternalhit|embedly|quora link|vercel|datadog|checkly|ahrefs|semrush|mj12|dotbot|blexbot|dataforseo|serpstat|petalbot|yeti|daum|naver(?!\(inapp)|google|bing|yandex|duckduck|applebot|gptbot|oai-search|chatgpt|claude|anthropic|perplexity|bytespider|amazonbot|meta-externalagent|winaid/i;
/** 이름 대신 프로그램 이름만 적어 보내는 것 — 'node' 처럼 한 낱말짜리 */
const TOOL_ONLY = /^(node|java|ruby|perl|php|go|deno|bun)[\d./]*$/i;
/** 앱 안 브라우저는 사람이다 — 이름에 naver·kakao·daum 이 들어가 위 그물에 걸린다 */
const IN_APP_HUMAN = /NAVER\(inapp|KAKAOTALK\s|DaumApps|Instagram|FBAN|FBAV|Line\//i;

/**
 * 아주 오래된 브라우저 이름을 댄 것 — 사람이 아니다.
 *
 * 크롬·엣지·파이어폭스는 저절로 새 판으로 올라가므로 몇 해 묵은 판으로 들어오는 사람은 사실상 없다.
 * 이름을 숨기려는 수집기는 흔히 옛 판 이름 하나를 박아 두고 쓴다 — 2026-12-21 피부과 가이드에
 * 중국에서 `Chrome/99.0.4844.51`(2022년 3월 판)로 하루 수백 번 들어와 '오늘 방문'을 295 로
 * 부풀리던 것이 그것이다(같은 시각 진짜 사람은 하루 한 자리).
 *
 * 기준은 넉넉하게 잡는다 — 세 해 넘게 묵은 판만 거른다. 회사에서 판을 묶어 둔 사람까지 빼지 않도록.
 */
const STALE = [
  { re: /(?:Chrome|CriOS|Chromium)\/(\d+)/i, min: 115 }, // 115 = 2023-07
  { re: /Edg(?:e|A|iOS)?\/(\d+)/i, min: 115 },
  { re: /Firefox\/(\d+)/i, min: 115 },
];
/** 인터넷 익스플로러는 2022-06 에 끝났다 — 지금 이 이름으로 들어오는 건 전부 꾸며 댄 것이다 */
const DEAD = /MSIE |Trident\//i;
function isStaleBrowser(ua) {
  if (DEAD.test(ua)) return true;
  for (const { re, min } of STALE) {
    const n = Number(ua.match(re)?.[1]);
    if (Number.isFinite(n) && n > 0 && n < min) return true;
  }
  return false;
}

export function isBot(ua) {
  if (!ua) return true;
  if (IN_APP_HUMAN.test(ua)) return false;
  if (BOT.test(ua) || TOOL_ONLY.test(ua.trim())) return true;
  return isStaleBrowser(ua);
}

/** 우리 쪽에서 들어온 것인지 — 환경변수 STATS_EXCLUDE_IPS 에 쉼표로 적어 둔 주소들 */
export function isOurs(ip) {
  const list = (process.env.STATS_EXCLUDE_IPS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!ip) return false;
  return list.some((x) => (x.endsWith('.') ? ip.startsWith(x) : ip === x));
}

/**
 * 방문으로 세지 않는 나라 — Vercel 이 붙여 주는 접속 나라(x-vercel-ip-country)로 거른다.
 * 2026-12-24 동물병원·정형외과 가이드 '오늘 방문'을 부풀린 수집기 — 중국에서 요즘 크롬 이름(158~160판)을
 * 돌려 쓰며 한 쪽만 보고 사라졌다(묵은 판 거르기로는 못 잡는다). 접속을 막지는 않고 통계에서만 뺀다.
 * (덴탈가이드 lib/stats.ts 와 같은 규칙 — 고칠 땐 같이)
 */
const SKIP_COUNTRIES = new Set(['CN']);
export function isSkippedCountry(cc) {
  return !!cc && SKIP_COUNTRIES.has(String(cc).trim().toUpperCase());
}

/** 서울 기준 날짜(YYYY-MM-DD) */
export function kstDate(d = new Date()) {
  return new Date(d.getTime() + 9 * 3600_000).toISOString().slice(0, 10);
}

/** 앱 안 브라우저로 연 것 — 들어온 쪽 주소가 비어도 어느 앱에서 눌렀는지는 안다 */
export function inAppLabel(ua) {
  if (!ua) return '';
  if (/KAKAOTALK/i.test(ua)) return '카카오톡';
  if (/NAVER\(inapp/i.test(ua)) return '네이버 앱';
  if (/DaumApps/i.test(ua)) return '다음·카카오';
  if (/Instagram|FBAN|FBAV/i.test(ua)) return '인스타·페북';
  if (/\bLine\//.test(ua)) return '라인';
  if (/\bBAND\//.test(ua)) return '밴드';
  return '';
}

/** 들어온 쪽 주소에서 도메인만 — 우리 사이트 안에서 옮겨 다닌 것은 '사이트 안'. 주소가 비면 앱 이름, 그것도 없으면 '직접 들어옴' */
export function refLabel(ref, selfHost, ua) {
  if (!ref) return inAppLabel(ua) || '직접 들어옴';
  try {
    const h = new URL(ref).hostname.replace(/^www\./, '');
    if (h === selfHost.replace(/^www\./, '')) return '사이트 안';
    if (/google\./.test(h)) return '구글';
    if (/naver\./.test(h)) return '네이버';
    if (/daum\.|kakao\./.test(h)) return '다음·카카오';
    if (/bing\./.test(h)) return '빙';
    if (/chatgpt|openai/.test(h)) return '챗GPT';
    if (/perplexity/.test(h)) return '퍼플렉시티';
    if (/gemini|bard/.test(h)) return '제미나이';
    if (/copilot/.test(h)) return '코파일럿';
    if (/claude\.ai/.test(h)) return '클로드';
    if (/instagram|facebook|threads/.test(h)) return '인스타·페북';
    if (/youtube/.test(h)) return '유튜브';
    return h;
  } catch {
    return '직접 들어옴';
  }
}

/** 주소 뒤 utm_source 로 본 들어온 곳(챗GPT 는 utm_source=chatgpt.com 을 붙이고 referrer 는 비어 온다) */
export function utmLabel(p) {
  const q = p.indexOf('?');
  if (q < 0) return '';
  let v = '';
  try {
    v = (new URLSearchParams(p.slice(q + 1)).get('utm_source') ?? '').toLowerCase().trim();
  } catch {
    return '';
  }
  if (!v) return '';
  if (/chatgpt|openai/.test(v)) return '챗GPT';
  if (/perplexity/.test(v)) return '퍼플렉시티';
  if (/gemini|bard/.test(v)) return '제미나이';
  if (/copilot/.test(v)) return '코파일럿';
  if (/claude|anthropic/.test(v)) return '클로드';
  if (/naver/.test(v)) return '네이버';
  if (/google/.test(v)) return '구글';
  if (/daum|kakao/.test(v)) return '다음·카카오';
  if (/bing/.test(v)) return '빙';
  if (/instagram|facebook|threads|^ig$|^fb$/.test(v)) return '인스타·페북';
  if (/youtube/.test(v)) return '유튜브';
  return v.slice(0, 40);
}

/** 한 열람의 들어온 곳 — utm_source 가 있으면 그것, 없으면 들어온 쪽 주소 */
export const sourceOf = (h) => utmLabel(h.p) || h.r || '직접 들어옴';

/** 열람마다 그 방문의 들어온 곳. 방문 = 같은 사람이 30분 안에 이어 본 쪽 묶음.
 *  방문의 들어온 곳 = 그 묶음에서 처음 보이는 바깥 곳이고, 방문 안의 모든 쪽이 그것을 따른다.
 *  바깥 곳이 하나도 없으면 첫 쪽이 '사이트 안'일 때 그 사람이 앞서 들어온 곳, 아니면 '직접 들어옴'. */
export function attribute(views) {
  const weak = (s) => s === '직접 들어옴' || s === '사이트 안';
  const byVid = new Map();
  for (const v of views) {
    const t = Date.parse(v.at);
    if (!Number.isFinite(t)) continue;
    const arr = byVid.get(v.vid) ?? [];
    arr.push({ id: v.id, t, src: sourceOf(v), p: v.p });
    byVid.set(v.vid, arr);
  }
  const byId = new Map();
  const sessions = [];
  const firsts = []; // 방문마다 들어온 곳과 처음 본 쪽(2026-12-11 오너 "직접 들어옴은 어디로 들어온 건지")
  for (const arr of byVid.values()) {
    arr.sort((a, b) => a.t - b.t);
    const groups = [];
    for (let i = 0; i < arr.length; i++) {
      if (i === 0 || arr[i].t - arr[i - 1].t > 30 * 60_000) groups.push([]);
      groups[groups.length - 1].push(arr[i]);
    }
    let last = '직접 들어옴';
    for (const g of groups) {
      const src = g.find((x) => !weak(x.src))?.src ?? (g[0].src === '사이트 안' ? last : '직접 들어옴');
      for (const x of g) byId.set(x.id, src);
      sessions.push(src);
      firsts.push({ src, p: g[0].p });
      last = src;
    }
  }
  return { byId, sessions, firsts };
}

/** 들어온 곳마다 사람 수와 처음 본 쪽(많은 순) — 관리 화면 '오늘' 칸 목록(2026-12-11 오너 "들어온 곳 리스트처럼 한 줄씩") */
export function entrySummary(views) {
  const by = new Map();
  for (const { src, p } of attribute(views).firsts) {
    const m = by.get(src) ?? new Map();
    const path = String(p || '/').split('?')[0] || '/';
    m.set(path, (m.get(path) ?? 0) + 1);
    by.set(src, m);
  }
  return [...by]
    .map(([src, m]) => ({ src, n: [...m.values()].reduce((x, y) => x + y, 0), pages: [...m].sort((x, y) => y[1] - x[1]) }))
    .sort((x, y) => y.n - x.n || x.src.localeCompare(y.src));
}

/** 기록 여러 줄 → 하루 요약 */
export function summarize(date, hits) {
  const byId = new Map();
  for (const h of hits) {
    const cur = byId.get(h.id);
    if (!cur) byId.set(h.id, { ...h });
    else byId.set(h.id, { ...cur, ...h, d: h.d ?? cur.d });
  }
  const views = [...byId.values()];
  const people = new Set(views.map((v) => v.vid).filter(Boolean)).size;
  const stays = views.map((v) => v.d).filter((d) => typeof d === 'number' && d >= 0 && d < 3600);
  const pages = {};
  const refs = {};
  const { byId: srcOf, sessions } = attribute(views);
  for (const v of views) {
    pages[v.p] = (pages[v.p] ?? 0) + 1;
    const src = srcOf.get(v.id) ?? sourceOf(v);
    refs[src] = (refs[src] ?? 0) + 1;
  }
  const srcs = {};
  for (const src of sessions) srcs[src] = (srcs[src] ?? 0) + 1;
  return {
    date,
    views: views.length,
    visits: sessions.length,
    people,
    avgStay: stays.length ? Math.round(stays.reduce((a, b) => a + b, 0) / stays.length) : 0,
    stayN: stays.length,
    mobile: views.filter((v) => v.w > 0 && v.w < 1024).length,
    pages,
    refs,
    srcs,
  };
}

/** 여러 날 요약을 하나로 */
export function mergeSums(list) {
  const pages = {};
  const refs = {};
  const srcs = {};
  let views = 0, visits = 0, mobile = 0, staySum = 0, stayN = 0;
  for (const s of list) {
    views += s.views;
    visits += s.visits;
    mobile += s.mobile;
    staySum += s.avgStay * s.stayN;
    stayN += s.stayN;
    for (const [k, v] of Object.entries(s.pages)) pages[k] = (pages[k] ?? 0) + v;
    for (const [k, v] of Object.entries(s.refs)) refs[k] = (refs[k] ?? 0) + v;
    const ss = s.srcs ?? Object.fromEntries(Object.entries(s.refs).filter(([k]) => k !== '사이트 안'));
    for (const [k, v] of Object.entries(ss)) srcs[k] = (srcs[k] ?? 0) + v;
  }
  return { views, visits, people: list.reduce((a, s) => a + s.people, 0), avgStay: stayN ? Math.round(staySum / stayN) : 0, stayN, mobile, pages, refs, srcs, days: list.length };
}

/** 초 → '1분 20초' */
export function stayLabel(sec) {
  if (!sec) return '-';
  if (sec < 60) return `${sec}초`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return s ? `${m}분 ${s}초` : `${m}분`;
}
