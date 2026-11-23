// IndexNow — 사이트맵의 주소를 네이버·빙(api.indexnow.org, 얀덱스·Seznam 등과 공유)에 알린다.
// node scripts/indexnow.mjs [--only=naver|indexnow] [--grep=글자] [--dry]
// 키 = public/<32자 16진>.txt (파일 이름과 내용이 같다). 색인을 보장하지는 않는다. 사이트맵·RSS 제출을 대신하지 않는다.
// 새 쪽·제목을 바꾸면 배포가 끝난 뒤 돌린다 (키 파일이 라이브에 있어야 받아 준다).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE } from '../content/guides.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const keyFile = fs.readdirSync(path.join(root, 'public')).find((f) => /^[0-9a-f]{32}\.txt$/.test(f));
if (!keyFile) throw new Error('public/ 에 IndexNow 키 파일이 없습니다');
const key = keyFile.replace(/\.txt$/, '');
const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1];
const only = arg('only');
const grep = arg('grep');
const dry = process.argv.includes('--dry');

const kr = await fetch(`${SITE}/${keyFile}`);
const kt = kr.ok ? (await kr.text()).trim() : '';
if (kt !== key) throw new Error(`키 파일이 사이트에 없음/다름: ${SITE}/${keyFile} → ${kr.status}`);

const xml = await (await fetch(`${SITE}/sitemap.xml`)).text();
const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim()).filter((u) => u.startsWith(SITE) && (!grep || u.includes(grep)));
const host = new URL(SITE).host;
const ends = [
  ['naver', 'https://searchadvisor.naver.com/indexnow'],
  ['indexnow', 'https://api.indexnow.org/indexnow'],
].filter(([n]) => !only || n === only);
console.log(`${SITE} · ${urls.length}개 · ${ends.map(([n]) => n).join('+')}${dry ? ' · 시험(보내지 않음)' : ''}`);
for (const [name, ep] of ends) {
  if (dry) { console.log(`  ${name} ${urls.length}개`); continue; }
  const res = await fetch(ep, { method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify({ host, key, keyLocation: `${SITE}/${keyFile}`, urlList: urls }) });
  const body = (await res.text()).slice(0, 120).replace(/\s+/g, ' ');
  console.log(`  ${name} → ${res.status}${body ? ' ' + body : ''}`);
}
