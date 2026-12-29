// Checks that need no server: every language is complete and the curriculum files are sound.  npm test
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const root = new URL('..', import.meta.url).pathname, read = (f) => JSON.parse(fs.readFileSync(root + f, 'utf8'));
const en = read('src/i18n/en.json'), vars = (s) => (s.match(/\{\w+\}/g) ?? []).sort().join();
for (const l of ['fr', 'rn', 'rw', 'sw', 'de', 'ar']) test(`interface language ${l} is complete`, () => {
  const d = read(`src/i18n/${l}.json`);
  assert.deepEqual(Object.keys(d), Object.keys(en));
  for (const k in en) { assert.ok(d[k], k); assert.equal(vars(d[k]), vars(en[k]), k); }
});
test('Kirundi and Kinyarwanda are not mixed', () => {
  const words = (l) => new Set(Object.values(read(`src/i18n/${l}.json`)).join(' ').toLowerCase().match(/[a-z’]+/g));
  const rn = words('rn'), rw = words('rw');
  for (const w of ['cyangwa', 'uyu’munsi', 'munsi', 'byose', 'isomo', 'igisubizo', 'kugeza', 'reba', 'rishya', 'ariko’']) assert.ok(!rn.has(w), `Kinyarwanda word in Kirundi: ${w}`);
  for (const w of ['canke', 'musi', 'vyose', 'icigwa', 'inyishu', 'gushika', 'raba', 'rishasha']) assert.ok(!rw.has(w), `Kirundi word in Kinyarwanda: ${w}`);
});
test('reminder messages exist in every language, with the exact English wording', () => {
  const r = read('content/reminders.json');
  for (const l of ['en', 'fr', 'rn', 'rw', 'sw', 'de', 'ar']) for (const k of ['30', '15', '5', 'missed']) assert.ok(JSON.stringify(r[l]?.[k] ?? r[k]?.[l] ?? '').length > 10, `${l} ${k}`);
  const t = JSON.stringify(r);
  for (const s of ["Your time with God's Word is approaching! Your Bible lesson starts in 30 minutes. Get ready.", 'Your Bible study begins in 15 minutes. Prepare your heart and mind.', "Just 5 minutes until your Bible Journey lesson! Let's grow together in God's Word."]) assert.ok(t.replaceAll('’', "'").includes(s), s);
});
test('curriculum: 180 lessons, 66 examinations, every chapter', () => {
  const o = execFileSync('node', [root + 'scripts/build-content.mjs'], { encoding: 'utf8' });
  assert.match(o, /^180 lessons, 66 examinations .* All 1189 chapters covered/);
});
test('every Bible has all chapters and verses, a licence, and no notes inside the text', () => {
  const counts = read('content/versecounts.json');
  for (const t of read('public/bible/index.json')) {
    assert.ok(t.license, t.id);
    for (const b in counts) read(`public/bible/${t.id}/${b}.json`).forEach((c, i, all) => {
      assert.equal(all.length, counts[b].length, `${t.id} ${b}`);
      const known = b === '3JN' || (t.id === 'web' && b === 'ROM'); // older differences in where a few verses stand
      if (!known) assert.equal(c.length, counts[b][i], `${t.id} ${b} ${i + 1}`);
      for (const v of c) assert.doesNotMatch(v, /\d+:\d+|cf\./, `${t.id} ${b} ${i + 1}`);
    });
  }
});
