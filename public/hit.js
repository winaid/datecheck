// 방문 기록 보내기(2026-12-10, 덴탈가이드 관리 화면과 통일 — 가이드들의 components/Hit.tsx 와 같은 일).
// 쪽을 열 때 한 번, 떠날 때 한 번(머문 시간과 함께). 관리 화면은 세지 않는다.
// ★ 우리 쪽 접속은 주소 뒤에 ?nostat=1 을 한 번 붙여 열면 이 브라우저는 1년간 빠진다. 관리자로 들어가도 빠진다.
// ★ 사람을 알아보는 값은 브라우저가 스스로 만든 무작위 글자뿐이다(누구인지 알 수 없다).
(() => {
  const NOSTAT = 'dc_nostat';
  const VID = 'dc_vid';
  const rnd = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  if (location.pathname.startsWith('/admin')) return;
  if (new URLSearchParams(location.search).get('nostat') === '1') {
    document.cookie = `${NOSTAT}=1; path=/; max-age=31536000; samesite=lax`;
    return;
  }
  if (document.cookie.includes(`${NOSTAT}=1`)) return;
  let vid = '';
  try {
    vid = localStorage.getItem(VID) || '';
    if (!vid) { vid = rnd(); localStorage.setItem(VID, vid); }
  } catch {
    vid = rnd(); // 저장을 막아 둔 브라우저면 이번 열람만
  }
  let cur = null;
  const open = () => {
    const body = { id: rnd(), vid, p: location.pathname + location.search, r: document.referrer || '', w: window.innerWidth };
    fetch('/api/hit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true }).catch(() => {});
    cur = { body, t: Date.now(), sent: false };
  };
  const bye = () => {
    if (!cur || cur.sent) return;
    cur.sent = true;
    const payload = JSON.stringify({ ...cur.body, d: Math.round((Date.now() - cur.t) / 1000) });
    try {
      navigator.sendBeacon('/api/hit', new Blob([payload], { type: 'application/json' }));
    } catch {
      fetch('/api/hit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: payload, keepalive: true }).catch(() => {});
    }
  };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') bye(); });
  window.addEventListener('pagehide', bye);
  // 한 화면 안에서 주소만 바뀌는 이동(조회 결과·내 기록) — 경로가 바뀔 때만 새 열람으로
  let last = location.pathname;
  const moved = () => {
    if (location.pathname === last) return;
    last = location.pathname;
    bye();
    if (!location.pathname.startsWith('/admin')) open();
  };
  for (const k of ['pushState', 'replaceState']) {
    const orig = history[k];
    history[k] = function (...a) { const r = orig.apply(this, a); moved(); return r; };
  }
  window.addEventListener('popstate', moved);
  open();
})();
