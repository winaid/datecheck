// 방문 통계 — 가이드 관리 화면(app/admin/stats/page.tsx)과 같은 내용·모양을 이 사이트에서 그린다(2026-12-10 오너 "관리자 페이지 전부 덴탈가이드랑 통일").
// 숫자는 서버(/api/admin/visits, lib/visits.mjs)가 가이드와 같은 셈으로 낸다. 로그인 전이면 /admin(로그인 상자)으로.
const root = document.querySelector('#admin');
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style') el.setAttribute('style', v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}
const AI = ['챗GPT', '퍼플렉시티', '제미나이', '코파일럿', '클로드'];
const n = (v) => (v || 0).toLocaleString('ko-KR');
const stay = (sec) => (!sec ? '-' : sec < 60 ? `${sec}초` : `${Math.floor(sec / 60)}분${sec % 60 ? ` ${sec % 60}초` : ''}`);
/** 막대 높이 — 아래 글자 자리(22px)를 빼고 비율대로, 0 이어도 바닥 줄은 보이게 */
const barH = (r) => `max(2px, calc((100% - 22px) * ${Math.max(0, Math.min(1, r)).toFixed(4)}))`;
const dLabel = (d) => `${Number(d.slice(5, 7))}.${d.slice(8)}`;
const hm = (iso) => new Date(iso).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
const safeDecode = (u) => { try { return decodeURI(u); } catch { return u; } };
const top = (rec, k) => Object.entries(rec || {}).sort((a, b) => b[1] - a[1]).slice(0, k);

// open = 처리 안 된 삭제요청·문의·신고 수 → 있으면 빨간 느낌표(2026-12-11 오너)
function tabs(open = 0) {
  return h('nav', { class: 'adm-seg', 'aria-label': '관리 화면 바꾸기' },
    h('a', { href: '/admin' }, '현황·문의', open > 0 ? h('i', { class: 'adm-alert', role: 'img', 'aria-label': `처리 안 된 문의 ${open}건`, title: `처리 안 된 문의 ${open}건` }, '!') : null),
    h('a', { href: '/admin/stats', class: 'is-on', 'aria-current': 'page' }, '방문 통계'));
}

async function load() {
  const d = new URLSearchParams(location.search).get('d') || '30';
  let r;
  try {
    r = await fetch(`/api/admin/visits?d=${encodeURIComponent(d)}`);
  } catch {
    return fail('서버에 연결하지 못했습니다. 잠시 뒤 새로고침해 주세요.');
  }
  if (r.status === 401) { location.href = '/admin'; return; }
  const j = await r.json().catch(() => null);
  if (!r.ok || !j) return fail('방문 통계를 불러오지 못했습니다. 잠시 뒤 새로고침해 주세요.');
  render(j);
}
function fail(msg) {
  root.replaceChildren(h('section', { class: 'section admin' }, h('div', { class: 'wrap' }, tabs(), h('p', { class: 'admin-empty' }, msg))));
}

function render(v) {
  const { days, all, recent, range, isAll, entries = [] } = v;
  const rl = isAll ? '전체' : `${range}일`;
  const today = days[days.length - 1] || { visits: 0, views: 0, avgStay: 0, stayN: 0, mobile: 0, srcs: {} };
  const yesterday = days.length > 1 ? days[days.length - 2] : null;
  const maxVisit = Math.max(1, ...days.map((x) => x.visits));
  // 날짜 글자는 몇 칸마다 하나 — 오늘부터 거꾸로 세어 오늘은 늘 보인다(2026-12-14 오너 모바일)
  const dayStep = days.length <= 8 ? 1 : Math.ceil(days.length / 6);
  const showDay = (i) => (days.length - 1 - i) % dayStep === 0;
  const srcs = Object.entries(all.srcs || {}).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const gpt = srcs.find(([k]) => k === '챗GPT') || ['챗GPT', 0];
  const rows = [gpt, ...srcs.filter(([k]) => k !== '챗GPT')];
  const total = srcs.reduce((a, [, x]) => a + x, 0);
  const aiTotal = srcs.filter(([k]) => AI.includes(k)).reduce((a, [, x]) => a + x, 0);
  const srcMax = Math.max(1, ...rows.map(([, x]) => x));
  const chip = (key, text, on) => h('a', { href: `/admin/stats?d=${key}`, class: `st-chip${on ? ' is-on' : ''}` }, text);
  const kpi = (label, val, small) => h('div', { class: 'st-kpi' }, h('span', {}, label), h('b', {}, val), h('small', {}, small));
  const empty = (t) => h('p', { class: 'admin-empty' }, t);
  // 오늘 칸(2026-12-10 오너 "오늘 데이터를 맨 위에 보기 좋게, 그래프에 마우스 갖다 대면 숫자") — 기간과 상관없이 늘 오늘
  const nowK = new Date(Date.now() + 9 * 3600_000);
  const nowHour = nowK.getUTCHours();
  const todayLabel = `${nowK.getUTCMonth() + 1}월 ${nowK.getUTCDate()}일 (${'일월화수목금토'[nowK.getUTCDay()]}) · ${String(nowHour).padStart(2, '0')}:${String(nowK.getUTCMinutes()).padStart(2, '0')} 지금까지`;
  const yd = (x) => (yesterday ? `어제 ${n(x)}명` : '');
  /** 처음 본 쪽 — 많은 순 3곳 + 나머지 수(쪽 이름은 서버가 붙여 준다) */
  const firstPages = (pages) => pages.slice(0, 3).map(([p, k]) => `${p}${k > 1 ? ` ${k}` : ''}`).join(' · ') + (pages.length > 3 ? ` 외 ${pages.length - 3}곳` : '');
  const tnum = (label, val, small) => h('div', {}, h('span', {}, label), h('b', {}, val), h('small', {}, small));
  const todayCard = h('div', { class: 'st-today' },
    h('div', { class: 'st-today-h' }, h('h2', {}, '오늘'), h('span', {}, todayLabel)),
    // 숫자는 방문·평균 머문 시간 둘만(2026-12-11 오너 "방문이랑 평균 머문 시간만 냅두고, 명·초 단위도")
    h('div', { class: 'st-today-nums' },
      tnum('방문', `${n(today.visits)}명`, yd(yesterday?.visits)),
      tnum('평균 머문 시간', stay(today.avgStay), today.stayN ? `${n(today.stayN)}건 기준` : '')),
    // 들어온 곳 — 한 줄에 하나, 어느 쪽으로 들어왔는지까지(2026-12-11 오너 "직접 들어옴은 어디로 · 시간 그래프 대신 리스트처럼")
    h('div', { class: 'st-entry' }, h('h3', {}, '들어온 곳'),
      entries.length === 0 ? h('p', { class: 'admin-empty' }, '아직 없습니다.') : h('ul', {}, entries.map((e) => h('li', { class: AI.includes(e.src) ? 'is-ai' : null },
        h('b', {}, e.src), h('span', { class: 'num' }, `${n(e.n)}명`), h('small', {}, firstPages(e.pages)))))));

  root.replaceChildren(h('section', { class: 'section admin' }, h('div', { class: 'wrap' },
    tabs(v.openReports || 0),
    h('div', { class: 'section-head' }, h('div', {},
      h('h1', { class: 'h-section' }, '방문 통계'),
      h('p', { class: 'section-desc' }, '사람이 본 것만 셉니다. 검색·AI 수집기와 우리 쪽 접속은 빼고 기록합니다.'))),
    v.ready === false ? h('p', { class: 'rf-err' }, '방문 기록 저장소가 아직 연결되지 않았습니다.') : null,
    todayCard,
    h('div', { class: 'st-range' }, chip('7', '최근 7일', !isAll && range === 7), chip('30', '최근 30일', !isAll && range === 30), chip('90', '최근 90일', !isAll && range === 90), chip('all', '전체', isAll)),
    h('div', { class: 'st-kpis st-kpis--two' },
      kpi(`${rl} 방문`, `${n(all.visits)}명`, `하루 평균 ${n(Math.round(all.visits / range))}명`),
      kpi('평균 머문 시간', stay(all.avgStay), `${n(all.stayN)}건 기준`)),
    h('div', { class: 'st-card' },
      h('h2', {}, '들어온 곳 ', h('span', { class: 'st-sub' }, `${rl} ${n(total)}명 · AI 답변에서 ${n(aiTotal)}명`)),
      h('ul', { class: 'st-srcs' }, rows.map(([k, x]) => h('li', { class: AI.includes(k) ? 'is-ai' : null },
        h('span', { class: 'st-src-k' }, k),
        h('span', { class: 'st-src-bar', 'aria-hidden': 'true' }, h('i', { style: `width:${x ? Math.max(2, Math.round((x / srcMax) * 100)) : 0}%` })),
        h('b', {}, `${n(x)}명`),
        h('small', {}, `${total ? Math.round((x / total) * 100) : 0}%`))))),
    h('div', { class: 'st-card' },
      h('h2', {}, '날짜별 방문'),
      h('div', { class: 'st-bars', role: 'img', 'aria-label': `${isAll ? '전체 기간' : `최근 ${range}일`} 날짜별 방문 수` },
        days.map((x, i) => h('span', { class: 'st-bar', tabindex: '0', 'aria-label': `${dLabel(x.date)} 방문 ${x.visits}명` },
          h('i', { style: `height:${barH(x.visits / maxVisit)}`, 'data-tip': `${dLabel(x.date)} · 방문 ${x.visits}명` }), h('em', {}, showDay(i) ? dLabel(x.date) : ''))))),
    h('div', { class: 'st-card' },
      h('h2', {}, '최근 들어온 사람 ', h('span', { class: 'st-sub' }, `${recent.length}건 · 오늘·어제`)),
      recent.length === 0 ? empty('아직 기록이 없습니다.') : h('div', { class: 'tbl-scroll' }, h('table', { class: 'st-table st-recent' },
        h('thead', {}, h('tr', {}, h('th', {}, '시각'), h('th', {}, '본 쪽'), h('th', {}, '기기'), h('th', {}, '머문 시간'), h('th', {}, '들어온 곳'))),
        h('tbody', {}, recent.map((x) => h('tr', {},
          h('td', { class: 'num' }, hm(x.at)),
          h('td', {}, h('a', { href: x.p, target: '_blank', rel: 'noopener' }, x.label), h('small', {}, safeDecode(x.p))),
          h('td', {}, x.w > 0 && x.w < 1024 ? '휴대폰' : 'PC'),
          h('td', { class: 'num' }, typeof x.d === 'number' ? stay(x.d) : '-'),
          h('td', {}, x.src))))))),
    h('div', { class: 'st-two' },
      h('div', { class: 'st-card' }, h('h2', {}, '많이 본 쪽'),
        top(all.pages, 15).length === 0 ? empty('아직 기록이 없습니다.') : h('table', { class: 'st-table st-pages' },
          h('thead', {}, h('tr', {}, h('th', {}, '쪽'), h('th', {}, '열람'))),
          h('tbody', {}, top(all.pages, 15).map(([p, x]) => h('tr', {}, h('td', {}, h('a', { href: p, target: '_blank', rel: 'noopener' }, (v.pageLabels || {})[p] || safeDecode(p)), h('small', {}, safeDecode(p))), h('td', { class: 'num' }, n(x))))))),
      h('div', { class: 'st-card' }, h('h2', {}, '어디서 들어왔나'),
        top(all.refs, 12).length === 0 ? empty('아직 기록이 없습니다.') : h('table', { class: 'st-table' },
          h('thead', {}, h('tr', {}, h('th', {}, '들어온 곳'), h('th', {}, '열람'))),
          h('tbody', {}, top(all.refs, 12).map(([k, x]) => h('tr', {}, h('td', {}, k), h('td', { class: 'num' }, n(x)))))))),
    h('p', { class: 'st-note' }, '머문 시간은 쪽을 닫거나 다른 쪽으로 옮길 때 재며, 보내지 못한 경우가 있어 일부 열람에는 값이 없습니다. 방문은 같은 사람이 30분 안에 이어 본 것을 한 번으로 셉니다. 들어온 곳은 방문 한 번을 한 명으로 세고, 챗GPT 처럼 주소 뒤에 utm_source 가 붙은 것은 그것으로 가려냅니다. 한 사람이 이어 본 쪽은 모두 처음 들어온 곳으로 셉니다. 자기 접속을 빼려면 주소 뒤에 ', h('code', {}, '?nostat=1'), ' 을 붙여 한 번 열면 됩니다.'))));
}

load();
