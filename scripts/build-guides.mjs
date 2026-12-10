// 가이드 쪽(카드 가이드 7 + 글 가이드 ARTICLES) + 가이드 모음(/guide) + 이용약관·개인정보 처리방침 + 사이트맵 + robots
// + llms.txt + rss.xml + 홈 머리말(검색·공유 정보)·홈 가이드 칸을 content/guides.mjs·articles.mjs·legal.mjs 에서 만든다.
// 실행: node scripts/build-guides.mjs   (SITE_URL 로 주소를 바꿀 수 있다 — 기본 https://datecheck.co.kr)
// 새 쪽을 올린 뒤에는 배포가 끝나고 node scripts/indexnow.mjs 로 네이버·빙에 알린다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GUIDES, SITE, assertCardRules } from '../content/guides.mjs';
import { ARTICLES, ARTICLE_CATS, assertArticles } from '../content/articles.mjs';
import { LINKS } from '../lib/links.mjs';
import { TERMS, PRIVACY, COMPANY, LEGAL_UPDATED } from '../content/legal.mjs';

assertCardRules();
assertArticles(GUIDES);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUB = path.join(ROOT, 'public');
const TODAY = '2026-10-27'; // 카드 가이드 7편을 처음 올린 날(내용을 고치면 그 가이드에 date 를 따로 준다)
const HUB_DAY = '2026-11-23';
const WJ = String.fromCharCode(0x2060);

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// 화면 글자: 가운뎃점·숫자 하이픈에서 꺾이지 않게 묶는다 (속성 값에는 쓰지 않는다)
const glue = (s) => esc(s).replace(/([^\s])([·ㆍ/])(?=[^\s])/g, `$1${WJ}$2${WJ}`).replace(/(\d)-(?=\d)/g, `$1${WJ}-${WJ}`);
const url = (p) => `${SITE}${p}`;
const cardImg = (g) => `/img/card/${g.slug}.jpg`;
const jsonLd = (obj) => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;
const dateOf = (g) => g.date || TODAY;
const modOf = (g) => g.updated || dateOf(g);

const MARK = '<svg viewBox="0 0 64 64" aria-hidden="true"><g fill="#E8506A" stroke="#E8506A" stroke-linejoin="round"><rect x="4" y="6" width="56" height="42" rx="14" stroke-width="0"/><path d="M15 42 L15.5 57 L31 45 Z" stroke-width="3"/></g><polyline points="19.5,27.5 28,35.5 44.5,18.5" fill="none" stroke="#fff" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const LOGO = `<span class="logo-mark">${MARK}</span><span class="logo-a">DATE</span><span class="logo-b">CHECK</span>`;
const ORG = { '@type': 'Organization', '@id': `${SITE}/#org`, name: 'DATE CHECK', url: `${SITE}/`, logo: { '@type': 'ImageObject', url: url('/img/logo-512.png'), width: 512, height: 512 } };
const HEAD_ICONS = [
  '<link rel="icon" href="/favicon.ico" sizes="32x32">',
  '<link rel="icon" href="/favicon.svg" type="image/svg+xml">',
  '<link rel="apple-touch-icon" href="/apple-touch-icon.png">',
  '<link rel="manifest" href="/site.webmanifest">',
  '<link rel="alternate" type="application/rss+xml" title="DATE CHECK 확인 가이드" href="/rss.xml">',
].join('\n  ');

const NAV = `<header class="nav solid" id="nav">
    <div class="nav-in">
      <a class="logo" href="/" aria-label="DATE CHECK 처음으로">${LOGO}</a>
      <nav class="nav-links" aria-label="주요 메뉴">
        <a href="/#checks">조회 항목</a>
        <a href="/#process">진행 방식</a>
        <a href="/#safety">안전 원칙</a>
        <a href="/guide">확인 가이드</a>
        <a href="/#usage">이용 안내</a>
      </nav>
      <a class="nav-login" href="/my">내 조회</a>
      <a class="btn btn-rose btn-sm" href="/?start=1">조회 시작</a>
      <button class="nav-burger" type="button" aria-label="메뉴 열기" aria-expanded="false" aria-controls="mnav"><span></span><span></span><span></span></button>
    </div>
  </header>
  <nav class="mnav" id="mnav" aria-label="모바일 메뉴">
    <a href="/#checks">조회 항목</a>
    <a href="/#process">진행 방식</a>
    <a href="/#safety">안전 원칙</a>
    <a href="/guide">확인 가이드</a>
    <a href="/#usage">이용 안내</a>
    <a href="/my">내 조회</a>
    <a class="btn btn-rose" href="/?start=1">조회 시작</a>
  </nav>`;

const FOOT = `<footer class="foot">
    <div class="wrap foot-in">
      <div>
        <a class="logo logo-sm" href="/">${LOGO}</a>
        <p class="foot-note w">DATE&nbsp;CHECK는 어떤 사람의 신원이나 안전을 보증하지 않으며, 입력한 정보 범위에서 사실관계와 확인이 필요한 신호를 보여 드립니다.</p>
        <p class="foot-biz">${COMPANY.name} · 대표 ${COMPANY.ceo} · 사업자등록번호 ${COMPANY.biz} · ${COMPANY.address} · ${COMPANY.tel} · ${COMPANY.email}</p>
      </div>
      <div class="foot-links">
        <a class="link-btn" href="/terms">이용약관</a>
        <a class="link-btn foot-strong" href="/privacy">개인정보 처리방침</a>
        <a class="link-btn" href="/guide">확인 가이드</a>
      </div>
    </div>
  </footer>`;

// 카드 가이드를 가리키는 글 가이드(역방향) — 카드 가이드 쪽 '함께 보면 좋은 글'
const ARTICLES_FOR = (slug) => ARTICLES.filter((a) => (a.related || []).includes(slug));
const ALL = [...GUIDES, ...ARTICLES];
const titleOf = (g) => g.title || g.h1;

function sectionsHtml(list) {
  return list.map((s) => `
        <section class="g-sec">
          <h2>${glue(s.h2)}</h2>
          ${(s.p || []).map((p) => `<p class="w">${glue(p)}</p>`).join('\n          ')}
          ${s.list ? `<ul class="g-list">${s.list.map((li) => `<li>${glue(li)}</li>`).join('')}</ul>` : ''}
          ${(s.after || []).map((p) => `<p class="w">${glue(p)}</p>`).join('\n          ')}
        </section>`).join('');
}

function guidePage(g) {
  const isCard = GUIDES.includes(g);
  // 네이버 캐러셀(ListItem): 한 페이지 목록 하나·6개·이름·사진 — 카드 가이드는 자기 빼고 6장, 글 가이드는 카드 가이드 앞 6장
  const others = (isCard ? GUIDES.filter((x) => x.slug !== g.slug) : GUIDES).slice(0, 6);
  const img = isCard ? { url: url(cardImg(g)), w: 800, h: 800 } : { url: url('/og.jpg'), w: 1200, h: 630 };
  const pageUrl = url(`/guide/${g.slug}`);
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      ORG,
      {
        '@type': 'Article',
        headline: g.h1,
        description: g.desc,
        image: img.url,
        inLanguage: 'ko-KR',
        datePublished: dateOf(g),
        dateModified: modOf(g),
        author: { '@id': `${SITE}/#org` },
        publisher: { '@id': `${SITE}/#org` },
        mainEntityOfPage: pageUrl,
        ...(g.sources?.length ? { citation: g.sources.map((s) => s.url) } : {}),
      },
      ...(g.faq?.length ? [{ '@type': 'FAQPage', mainEntity: g.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }] : []),
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'DATE CHECK', item: `${SITE}/` },
          { '@type': 'ListItem', position: 2, name: '확인 가이드', item: url('/guide') },
          { '@type': 'ListItem', position: 3, name: g.name, item: pageUrl },
        ],
      },
      {
        '@type': 'ItemList',
        name: '다른 확인 가이드',
        itemListElement: others.map((o, i) => ({ '@type': 'ListItem', position: i + 1, url: url(`/guide/${o.slug}`), name: o.name, image: url(cardImg(o)) })),
      },
    ],
  };
  const links = (g.links || []).map((k) => LINKS[k]).filter(Boolean);
  const related = isCard ? ARTICLES_FOR(g.slug) : (g.related || []).map((s) => ALL.find((x) => x.slug === s)).filter(Boolean);
  const faq = g.faq?.length
    ? `
        <section class="g-sec g-faq">
          <h2>자주 묻는 질문</h2>
          ${g.faq.map(([q, a]) => `<div class="g-qa"><h3>${glue(q)}</h3><p class="w">${glue(a)}</p></div>`).join('\n          ')}
        </section>`
    : '';
  const sources = g.sources?.length
    ? `
        <section class="g-sec g-src">
          <h2>근거로 쓴 공식 안내</h2>
          <ul>${g.sources.map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${glue(s.label)}</a></li>`).join('')}</ul>
          <p class="g-src-date">${esc(modOf(g))} 기준으로 원문을 확인했습니다. 제도와 연락처는 바뀔 수 있으니 공식 사이트에서 다시 확인해 주세요.</p>
        </section>`
    : '';
  const rel = related.length
    ? `
        <section class="g-sec g-rel">
          <h2>함께 보면 좋은 글</h2>
          <ul>${related.map((r) => `<li><a href="/guide/${r.slug}">${glue(r.h1)}</a></li>`).join('')}</ul>
        </section>`
    : '';
  return `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${esc(titleOf(g))} | DATE CHECK</title>
  <meta name="description" content="${esc(g.desc)}">
  <link rel="canonical" href="${pageUrl}">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="DATE CHECK">
  <meta property="og:locale" content="ko_KR">
  <meta property="og:title" content="${esc(g.h1)}">
  <meta property="og:description" content="${esc(g.desc)}">
  <meta property="og:url" content="${pageUrl}">
  <meta property="og:image" content="${img.url}">
  <meta property="og:image:width" content="${img.w}">
  <meta property="og:image:height" content="${img.h}">
  <meta property="article:published_time" content="${dateOf(g)}">
  <meta property="article:modified_time" content="${modOf(g)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="theme-color" content="#0B1424">
  ${HEAD_ICONS}
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
  <link rel="stylesheet" href="/app.css">
  ${jsonLd(graph)}
</head>
<body class="guide-page">
  <a class="skip" href="#main">본문으로 건너뛰기</a>
  ${NAV}
  <main id="main">
    <article class="guide">
      <header class="g-head">
        <div class="wrap g-narrow">
          <nav class="crumbs" aria-label="현재 위치"><a href="/">DATE CHECK</a><span aria-hidden="true">›</span><a href="/guide">확인 가이드</a><span aria-hidden="true">›</span><span>${glue(g.name)}</span></nav>
          <h1>${glue(g.h1)}</h1>
          <p class="g-lead w">${glue(g.desc)}</p>
        </div>
      </header>
      <div class="wrap g-narrow g-body">${sectionsHtml(g.sections)}${faq}
        ${links.length ? `<section class="g-sec">
          <h2>공식 조회 바로가기</h2>
          <div class="g-links">${links.map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${glue(l.label)}</a>`).join('')}</div>
        </section>` : ''}${sources}${rel}
        <aside class="g-cta">
          <p class="g-cta-t">내 정보와 받은 정보로 한 번에 확인하세요</p>
          <p class="w">받은 대화, 링크, 계좌, 사진을 넣으면 13개 항목을 살펴 확인 신호를 근거와 함께 짚어 드립니다. 가입하면 결제 없이 모두 조회할 수 있습니다.</p>
          <a class="btn btn-rose" href="/?start=1">조회 시작</a>
        </aside>
      </div>
      <section class="g-more" aria-labelledby="more-title">
        <div class="wrap">
          <h2 id="more-title">다른 확인 가이드</h2>
          <div class="g-cards">${others.map((o) => `
            <a class="g-card" href="/guide/${o.slug}"><img src="${cardImg(o)}" alt="${esc(o.name)}" width="800" height="800" loading="lazy"><span>${glue(o.name)}</span></a>`).join('')}
          </div>
        </div>
      </section>
    </article>
  </main>
  ${FOOT}
  <script src="/wrap.js"></script>
  <script src="/guide.js"></script>
  <script src="/hit.js" defer></script>
</body>
</html>
`;
}

// ---------- 가이드 쪽 ----------
const gdir = path.join(PUB, 'guide');
fs.mkdirSync(gdir, { recursive: true });
for (const f of fs.readdirSync(gdir)) if (f.endsWith('.html')) fs.unlinkSync(path.join(gdir, f));
for (const g of ALL) fs.writeFileSync(path.join(gdir, `${g.slug}.html`), guidePage(g));

// ---------- 가이드 모음 /guide ----------
function hubPage() {
  const hubUrl = url('/guide');
  const desc = '로맨스스캠·보이스피싱·스미싱·중고거래·투자 리딩방 같은 사기를 확인하는 방법과, 이미 돈을 보냈을 때 지급정지·신고·피해구제 절차를 공식 안내를 근거로 정리한 가이드 모음입니다.';
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      ORG,
      {
        '@type': 'CollectionPage',
        '@id': `${hubUrl}#page`,
        name: '사기 확인·신고 가이드',
        description: desc,
        url: hubUrl,
        inLanguage: 'ko-KR',
        publisher: { '@id': `${SITE}/#org` },
        mainEntity: { '@type': 'ItemList', numberOfItems: ALL.length, itemListElement: ALL.map((g, i) => ({ '@type': 'ListItem', position: i + 1, url: url(`/guide/${g.slug}`), name: g.name })) },
      },
      { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'DATE CHECK', item: `${SITE}/` }, { '@type': 'ListItem', position: 2, name: '확인 가이드', item: hubUrl }] },
    ],
  };
  const cats = ARTICLE_CATS.map((c) => ({ ...c, items: ARTICLES.filter((a) => a.cat === c.key) })).filter((c) => c.items.length);
  return `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>사기 확인·신고 가이드 모음 | DATE CHECK</title>
  <meta name="description" content="${esc(desc)}">
  <link rel="canonical" href="${hubUrl}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="DATE CHECK">
  <meta property="og:locale" content="ko_KR">
  <meta property="og:title" content="사기 확인·신고 가이드 모음">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:url" content="${hubUrl}">
  <meta property="og:image" content="${url('/og.jpg')}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="theme-color" content="#0B1424">
  ${HEAD_ICONS}
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
  <link rel="stylesheet" href="/app.css">
  ${jsonLd(graph)}
</head>
<body class="guide-page">
  <a class="skip" href="#main">본문으로 건너뛰기</a>
  ${NAV}
  <main id="main">
    <article class="guide">
      <header class="g-head">
        <div class="wrap g-narrow">
          <nav class="crumbs" aria-label="현재 위치"><a href="/">DATE CHECK</a><span aria-hidden="true">›</span><span>확인 가이드</span></nav>
          <h1>사기 확인·신고 가이드</h1>
          <p class="g-lead w">${glue(desc)}</p>
        </div>
      </header>
      <div class="wrap g-body">
        <section class="g-sec">
          <h2>보내기 전에 확인하기</h2>
          <div class="g-cards g-cards-home">${GUIDES.map((g) => `
            <a class="g-card" href="/guide/${g.slug}"><img src="${cardImg(g)}" alt="${esc(g.name)}" width="800" height="800" loading="lazy"><span>${glue(g.name)}</span></a>`).join('')}
          </div>
        </section>${cats.map((c) => `
        <section class="g-sec">
          <h2>${glue(c.label)}</h2>
          <ul class="g-index">${c.items.map((a) => `<li><a href="/guide/${a.slug}"><b>${glue(a.h1)}</b><span class="w">${glue(a.desc)}</span></a></li>`).join('')}</ul>
        </section>`).join('')}
        <aside class="g-cta">
          <p class="g-cta-t">받은 메시지와 요청을 한 번에 확인하세요</p>
          <p class="w">받은 대화, 링크, 계좌, 사진을 넣으면 13개 항목을 살펴 확인 신호를 근거와 함께 짚어 드립니다. 가입하면 결제 없이 모두 조회할 수 있습니다.</p>
          <a class="btn btn-rose" href="/?start=1">조회 시작</a>
        </aside>
      </div>
    </article>
  </main>
  ${FOOT}
  <script src="/wrap.js"></script>
  <script src="/guide.js"></script>
  <script src="/hit.js" defer></script>
</body>
</html>
`;
}
fs.writeFileSync(path.join(PUB, 'guide.html'), hubPage());

// ---------- 이용약관·개인정보 처리방침 ----------
function legalPage(l) {
  return `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${esc(l.title)} | DATE CHECK</title>
  <meta name="description" content="${esc(l.desc)}">
  <link rel="canonical" href="${url(`/${l.slug}`)}">
  <meta name="theme-color" content="#0B1424">
  ${HEAD_ICONS}
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
  <link rel="stylesheet" href="/app.css">
</head>
<body class="guide-page legal-page">
  <a class="skip" href="#main">본문으로 건너뛰기</a>
  ${NAV}
  <main id="main">
    <article class="guide">
      <header class="g-head">
        <div class="wrap g-narrow">
          <nav class="crumbs" aria-label="현재 위치"><a href="/">DATE CHECK</a><span aria-hidden="true">›</span><span>${glue(l.title)}</span></nav>
          <h1>${glue(l.title)}</h1>
          <p class="g-lead w">${glue(l.desc)}</p>
          <p class="legal-date">시행일 ${LEGAL_UPDATED}</p>
        </div>
      </header>
      <div class="wrap g-narrow g-body">${sectionsHtml(l.sections)}
      </div>
    </article>
  </main>
  ${FOOT}
  <script src="/wrap.js"></script>
  <script src="/guide.js"></script>
  <script src="/hit.js" defer></script>
</body>
</html>
`;
}
for (const l of [TERMS, PRIVACY]) fs.writeFileSync(path.join(PUB, `${l.slug}.html`), legalPage(l));

// ---------- 사이트맵·robots ----------
fs.writeFileSync(path.join(PUB, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${SITE}/</loc><lastmod>${HUB_DAY}</lastmod></url>
  <url><loc>${url('/guide')}</loc><lastmod>${HUB_DAY}</lastmod></url>
${ALL.map((g) => `  <url><loc>${url(`/guide/${g.slug}`)}</loc><lastmod>${modOf(g)}</lastmod></url>`).join('\n')}
${[TERMS, PRIVACY].map((l) => `  <url><loc>${url(`/${l.slug}`)}</loc><lastmod>${LEGAL_UPDATED}</lastmod></url>`).join('\n')}
</urlset>
`);
fs.writeFileSync(path.join(PUB, 'robots.txt'), `User-agent: *
Allow: /
Disallow: /api/
Disallow: /report/
Disallow: /my
Disallow: /admin

Sitemap: ${SITE}/sitemap.xml
`);

// ---------- llms.txt (llmstxt.org 형식 — 화면에 있는 말만) ----------
fs.writeFileSync(path.join(PUB, 'llms.txt'), [
  '# DATE CHECK',
  '',
  '> 받은 메시지·송금 요청 안전 점검 서비스. 카톡·DM 대화, 받은 링크, 입금하라는 계좌를 넣으면 금전 요구·투자 유도·사진 도용 같은 확인 신호를 근거와 함께 짚어 줍니다. 어떤 사람의 신원이나 안전을 보증하지 않습니다.',
  '',
  '## 서비스',
  `- [DATE CHECK](${SITE}/): 받은 메시지와 송금 요청을 13개 항목으로 살펴보는 조회 서비스(가입하면 결제 없이 이용)`,
  '',
  '## 보내기 전에 확인하기',
  ...GUIDES.map((g) => `- [${g.h1}](${url(`/guide/${g.slug}`)}): ${g.desc}`),
  ...ARTICLE_CATS.flatMap((c) => {
    const items = ARTICLES.filter((a) => a.cat === c.key);
    return items.length ? ['', `## ${c.label}`, ...items.map((a) => `- [${a.h1}](${url(`/guide/${a.slug}`)}): ${a.desc}`)] : [];
  }),
  '',
  '## 운영',
  `- ${COMPANY.name} · ${COMPANY.address} · ${COMPANY.tel}`,
  '',
].join('\n'));

// ---------- rss.xml (네이버 서치어드바이저 RSS 제출·피드 리더) ----------
const rfc = (d) => new Date(`${d}T00:00:00+09:00`).toUTCString();
const feedItems = [...ALL].sort((a, b) => modOf(b).localeCompare(modOf(a)));
fs.writeFileSync(path.join(PUB, 'rss.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>DATE CHECK 확인 가이드</title>
<link>${SITE}/</link>
<atom:link href="${url('/rss.xml')}" rel="self" type="application/rss+xml"/>
<description>사기 확인 방법과 신고·피해구제 절차를 공식 안내를 근거로 정리한 가이드</description>
<language>ko</language>
<lastBuildDate>${rfc(modOf(feedItems[0]))}</lastBuildDate>
${feedItems.map((g) => `<item><title>${esc(g.h1)}</title><link>${url(`/guide/${g.slug}`)}</link><guid isPermaLink="true">${url(`/guide/${g.slug}`)}</guid><description>${esc(g.desc)}</description><pubDate>${rfc(dateOf(g))}</pubDate></item>`).join('\n')}
</channel>
</rss>
`);

// ---------- 홈: 머리말 검색·공유 정보 + 가이드 칸 ----------
const idxPath = path.join(PUB, 'index.html');
let idx = fs.readFileSync(idxPath, 'utf8');
const between = (html, tag, body) => {
  const a = `<!--${tag}:START-->`;
  const b = `<!--${tag}:END-->`;
  if (!html.includes(a) || !html.includes(b)) throw new Error(`index.html 에 ${a} 표식이 없음`);
  return html.slice(0, html.indexOf(a) + a.length) + body + html.slice(html.indexOf(b));
};
const homeTitle = 'DATE CHECK · 받은 메시지·송금 요청 안전 점검';
const homeDesc = '카톡·DM 대화, 받은 링크, 입금하라는 계좌를 넣으면 금전 요구·투자 유도·사진 도용 같은 확인 신호를 근거와 함께 짚어 드립니다. 가입하면 결제 없이 모든 항목을 조회할 수 있습니다.';
idx = between(idx, 'SEO', `
  <link rel="canonical" href="${SITE}/">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="DATE CHECK">
  <meta property="og:locale" content="ko_KR">
  <meta property="og:title" content="${esc(homeTitle)}">
  <meta property="og:description" content="${esc(homeDesc)}">
  <meta property="og:url" content="${SITE}/">
  <meta property="og:image" content="${url('/og.jpg')}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  ${HEAD_ICONS}
  ${jsonLd({
    '@context': 'https://schema.org',
    '@graph': [
      ORG,
      { '@type': 'WebSite', '@id': `${SITE}/#site`, name: 'DATE CHECK', url: `${SITE}/`, inLanguage: 'ko-KR', publisher: { '@id': `${SITE}/#org` } },
      // 화면 글과 같게: '가입하면 결제 없이 모든 항목' · '13개 조회 항목'
      { '@type': 'WebApplication', '@id': `${SITE}/#app`, name: 'DATE CHECK', url: `${SITE}/`, description: homeDesc, applicationCategory: 'SecurityApplication', operatingSystem: 'Web', inLanguage: 'ko-KR', isAccessibleForFree: true, offers: { '@type': 'Offer', price: 0, priceCurrency: 'KRW' }, publisher: { '@id': `${SITE}/#org` } },
    ],
  })}
  `);
idx = between(idx, 'GUIDES', `
      <section class="guides" id="guides" aria-labelledby="guides-title">
        <div class="wrap">
          <div class="sec-head rv">
            <p class="eyebrow">확인 가이드</p>
            <h2 id="guides-title">혼자 먼저 확인해 볼 수도 있습니다</h2>
            <p class="w">공식 조회 사이트와 확인하는 순서를 정리했습니다. 한 번에 확인하려면 DATE&nbsp;CHECK 조회를 이용하세요.</p>
          </div>
          <div class="g-cards g-cards-home">${GUIDES.map((g) => `
            <a class="g-card rv" href="/guide/${g.slug}"><img src="${cardImg(g)}" alt="${esc(g.name)}" width="800" height="800" loading="lazy"><span>${glue(g.name)}</span></a>`).join('')}
            <div class="g-card g-card-cta rv"><b>한 번에 확인하기</b><small>받은 메시지와 정보를 넣으면 13개 항목을 살펴봅니다.</small><button class="btn btn-rose btn-sm" type="button" data-open-wizard>조회 시작</button></div>
          </div>
          <p class="g-all rv"><a href="/guide">신고·지급정지·피해구제까지 가이드 ${ALL.length}편 모두 보기</a></p>
        </div>
      </section>
      `);
fs.writeFileSync(idxPath, idx);
console.log(`가이드 ${GUIDES.length}+${ARTICLES.length}쪽·모음·약관 2쪽·사이트맵·robots·llms.txt·rss·홈 머리말·홈 가이드 칸 완료 (${SITE})`);
