// Turns the readable curriculum files in content/ into database seed files, and refuses to continue if
// a reference does not exist, a chapter is missing from the journey, or a lesson is too long.
// Usage: npm run content
import fs from 'node:fs';
const root = new URL('..', import.meta.url).pathname, read = (f) => fs.readFileSync(root + f, 'utf8');
const VC = JSON.parse(read('content/versecounts.json'));
const IDS = 'GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV'.split(' ');
const errors = [], fail = (m) => errors.push(m);
const need = (c, m) => { if (!c) fail(m); return c; };
const web = {}; const bible = (b) => (web[b] ??= JSON.parse(read(`public/bible/web/${b}.json`)));

function ref(s, where) {
  const m = /^([1-3A-Z]{3}) (\d+)(?::(\d+))?(?:-(?:(\d+):)?(\d+))?$/.exec(s);
  if (!m || !VC[m[1]]) return fail(`${where}: bad reference "${s}"`), null;
  const c1 = +m[2], v1 = +(m[3] ?? 1), c2 = m[3] ? +(m[4] ?? c1) : +(m[5] ?? c1), v2 = m[3] ? +(m[5] ?? v1) : VC[m[1]][c2 - 1];
  if (!VC[m[1]][c1 - 1] || !VC[m[1]][c2 - 1] || v1 < 1 || v1 > VC[m[1]][c1 - 1] || v2 > VC[m[1]][c2 - 1] || c2 < c1 || (c1 === c2 && v2 < v1)) return fail(`${where}: "${s}" does not exist`), null;
  return { b: m[1], c1, v1, c2, v2 };
}
const words = (r) => { let n = 0; for (let c = r.c1; c <= r.c2; c++) bible(r.b)[c - 1].forEach((t, i) => { if ((c > r.c1 || i + 1 >= r.v1) && (c < r.c2 || i + 1 <= r.v2)) n += t.split(' ').length; }); return n; };
// The correct answer is written first in the source; this gives it a fixed but varied place.
let turn = 0;
function mc(line, where) {
  const [body, why] = line.split('>>').map((x) => x.trim()), [q, right, ...rest] = body.split('|').map((x) => x.trim());
  need(why && right && rest.length >= 2, `${where}: incomplete question "${line.slice(0, 50)}"`);
  need(new Set([right, ...rest]).size === rest.length + 1, `${where}: repeated answer in "${q}"`);
  const answer = [1, 0, 2, 3, 0, 2, 1, 3][turn++ % 8] % (rest.length + 1), options = [...rest]; options.splice(answer, 0, right);
  return { type: 'mc', q, options, answer, why };
}
function tf(line, where) {
  const [body, why] = line.split('>>').map((x) => x.trim()), m = /^(.*)\|\s*([TF])$/.exec(body);
  if (!need(m && why, `${where}: incomplete true/false "${line.slice(0, 50)}"`)) return {};
  return { type: 'tf', q: m[1].trim(), answer: m[2] === 'T', why };
}
const files = (p) => fs.readdirSync(root + 'content').filter((f) => f.startsWith(p) && f.endsWith('.txt')).sort().map((f) => read(`content/${f}`)).join('\n');

// ── Lessons ──
const lessons = [];
for (const block of files('lessons').split(/^=/m).slice(1)) {
  const [head, ...ls] = block.split('\n'), [n, title, books, readings, passage] = head.split('|').map((x) => x.trim()), at = `Day ${n}`;
  const g = (k) => ls.filter((l) => l.startsWith(`${k}: `)).map((l) => l.slice(3).trim());
  const L = { day: +n, title, books: books.split(' '), readings: readings.split(';').map((x) => x.trim()), passage: passage.split(';').map((x) => x.trim()), keys: g('V').join(';').split(';').map((x) => x.trim()).filter(Boolean), intro: g('I').join(' '), explanation: g('E').join('\n\n'), principles: g('L'), applications: g('A'), reflections: g('R'), prayer: g('P').join(' '), quiz: ls.flatMap((l) => (l.startsWith('Q: ') ? [mc(l.slice(3), at)] : l.startsWith('T: ') ? [tf(l.slice(3), at)] : [])) };
  for (const l of ls) if (l.trim() && !/^[IELVARPQT]: /.test(l)) fail(`${at}: cannot read line "${l.slice(0, 60)}"`);
  L.books.forEach((b) => need(IDS.includes(b), `${at}: unknown book ${b}`));
  L.readings.forEach((r) => ref(r, at)); L.keys.forEach((r) => ref(r, at));
  const w = L.passage.map((r) => ref(r, at)).filter(Boolean).reduce((a, r) => a + words(r), 0), teach = `${L.intro} ${L.explanation}`.split(/\s+/).length;
  L.minutes = w / 150; if (w > 1000) fail(`${at}: main passage is ${w} words; too long for five to seven minutes`);
  if (w < 120) fail(`${at}: main passage is only ${w} words`);
  need(teach >= 110 && teach <= 420, `${at}: teaching text is ${teach} words`);
  need(L.principles.length >= 3 && L.applications.length >= 2 && L.reflections.length >= 2 && L.prayer && L.quiz.length >= 3 && L.keys.length >= 1 && title, `${at}: a section is missing`);
  lessons.push(L);
}
lessons.sort((a, b) => a.day - b.day);
lessons.forEach((l, i) => need(l.day === i + 1, `Day ${i + 1} is missing or repeated`));
need(lessons.length === 180, `There are ${lessons.length} lessons, not 180`);
const seen = new Set();
for (const l of lessons) for (const r of l.readings) { const x = ref(r, ''); if (x) { need(l.books.includes(x.b), `Day ${l.day}: reading ${r} is outside its book`); for (let c = x.c1; c <= x.c2; c++) seen.add(`${x.b} ${c}`); } }
for (const b of IDS) VC[b].forEach((_, i) => need(seen.has(`${b} ${i + 1}`), `${b} ${i + 1} is not covered by any lesson`));
let lastBook = -1; for (const l of lessons) for (const b of l.books) { const i = IDS.indexOf(b); need(i >= lastBook, `Day ${l.day}: ${b} is out of order`); lastBook = i; }

// ── Book guides and examinations ──
const books = {}, exams = {};
for (const block of files('books').split(/^=/m).slice(1)) {
  const [id, ...ls] = block.split('\n'), g = (k) => ls.filter((l) => l.startsWith(`${k}: `)).map((l) => l.slice(3).trim()).join(' ');
  books[id.trim()] = { author: g('D'), summary: g('S'), history: g('H'), message: g('M'), characters: g('C').split(';').map((x) => { const [name, ...a] = x.split('='); return { name: name.trim(), about: a.join('=').trim() }; }) };
  need(Object.values(books[id.trim()]).every((x) => x.length) && books[id.trim()].characters.every((c) => c.name && c.about), `Guide ${id}: a part is missing`);
}
const CAT = { P: 'people', M: 'message', A: 'application', K: 'knowledge' };
for (const block of files('exams').split(/^=/m).slice(1)) {
  const [head, ...ls] = block.split('\n'), id = head.trim(), at = `Exam ${id}`; let n = 0;
  exams[id] = ls.filter((l) => l.trim()).map((l) => {
    const m = /^([QTS])([PMAK]): (.*)$/.exec(l); if (!m) { fail(`${at}: cannot read "${l.slice(0, 60)}"`); return {}; }
    const base = { id: `${id.toLowerCase()}${++n}`, cat: CAT[m[2]] };
    if (m[1] === 'Q') return { ...base, ...mc(m[3], at) };
    if (m[1] === 'T') return { ...base, ...tf(m[3], at) };
    const [body, why] = m[3].split('>>').map((x) => x.trim()), [q, keys, need_, model] = body.split('|').map((x) => x.trim());
    const keywords = (keys ?? '').split('/').map((x) => x.split(',').map((y) => y.trim()).filter(Boolean));
    need(why && model && +need_ >= 1 && +need_ <= keywords.length, `${at}: incomplete short answer "${q}"`);
    const low = ' ' + (model ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' '); need(keywords.filter((k) => k.some((w) => low.includes(' ' + w.toLowerCase()))).length >= +need_, `${at}: the example answer would not pass: "${q}"`);
    return { ...base, type: 'short', q, keywords, need: +need_, model, why };
  });
  const t = exams[id].map((q) => q.type), c = new Set(exams[id].map((q) => q.cat));
  need(exams[id].length >= 8 && t.includes('mc') && t.includes('tf') && t.includes('short') && c.has('people') && c.has('message') && c.has('application'), `${at}: needs 8 questions of every type, on people, message and application`);
}
IDS.forEach((b) => { need(books[b], `Guide for ${b} is missing`); need(exams[b], `Examination for ${b} is missing`); });
const verses = read('content/daily.txt').split(/[;\n]/).map((x) => x.trim()).filter(Boolean); verses.forEach((r) => ref(r, 'Daily verse'));
const templates = JSON.parse(read('content/reminders.json'));

if (errors.length) { console.error(errors.slice(0, 60).join('\n')); console.error(`\n${errors.length} problem(s). Nothing was written.`); process.exit(process.argv.includes('--partial') ? 0 : 1); }

// ── SQL ──
const q = (s) => `'${String(s).replaceAll("'", "''")}'`, j = (o) => `${q(JSON.stringify(o))}::jsonb`, arr = (a) => `array[${a.map(q).join(',')}]`;
const out = (n, name, sql) => { fs.writeFileSync(`${root}supabase/migrations/202701010001${String(n).padStart(2, '0')}_${name}.sql`, `-- Generated by scripts/build-content.mjs. Existing rows are kept, so administrators' edits are never overwritten.\n${sql}`); };
for (const f of fs.readdirSync(root + 'supabase/migrations')) if (/^202701010001/.test(f)) fs.unlinkSync(`${root}supabase/migrations/${f}`);
out(1, 'content_books', [
  `insert into public.books (id, ord, testament, chapters) values\n${IDS.map((b, i) => `(${q(b)},${i + 1},${q(i < 39 ? 'OT' : 'NT')},${VC[b].length})`).join(',\n')}\non conflict do nothing;`,
  `insert into public.book_content (book_id, lang, author, summary, history, message, characters) values\n${IDS.map((b) => { const x = books[b]; return `(${q(b)},'en',${q(x.author)},${q(x.summary)},${q(x.history)},${q(x.message)},${j(x.characters)})`; }).join(',\n')}\non conflict do nothing;`,
  `insert into public.daily_verses (ref) values\n${verses.map((v) => `(${q(v)})`).join(',')}\non conflict do nothing;`,
  `insert into public.notification_templates (kind, lang, title, body) values\n${Object.entries(templates).flatMap(([l, t]) => Object.entries(t).map(([k, [a, b]]) => `(${q(k)},${q(l)},${q(a)},${q(b)})`)).join(',\n')}\non conflict do nothing;`].join('\n'));
for (let p = 0; p < 4; p++) { const part = lessons.slice(p * 45, p * 45 + 45);
  out(2 + p, `content_lessons_${p + 1}`, `insert into public.lessons (day, book_ids, readings, passage, key_verses) values\n${part.map((l) => `(${l.day},${arr(l.books)},${arr(l.readings)},${q(l.passage.join(';'))},${arr(l.keys)})`).join(',\n')}\non conflict do nothing;\ninsert into public.lesson_content (day, lang, title, intro, explanation, principles, applications, reflections, prayer, quiz) values\n${part.map((l) => `(${l.day},'en',${q(l.title)},${q(l.intro)},${q(l.explanation)},${j(l.principles)},${j(l.applications)},${j(l.reflections)},${q(l.prayer)},${j(l.quiz)})`).join(',\n')}\non conflict do nothing;\n`); }
out(6, 'content_exams', `insert into public.exam_content (book_id, lang, questions) values\n${IDS.map((b) => `(${q(b)},'en',${j(exams[b])})`).join(',\n')}\non conflict do nothing;\n`);
console.log(`${lessons.length} lessons, ${Object.keys(exams).length} examinations with ${Object.values(exams).flat().length} questions, ${Object.keys(books).length} book guides, ${verses.length} daily verses. All 1189 chapters covered. Longest passage: ${Math.max(...lessons.map((l) => l.minutes)).toFixed(1)} min.`);
