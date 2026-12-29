// Turns a Bible downloaded from bible.helloao.org (api/<id>/complete.json) into public/bible/<id>/, one file per book: [chapter][verse].
//   node scripts/import-bible.mjs <complete.json> <our id> [lsg]
// "lsg" renumbers Louis Segond 1910, whose chapters and verses differ in places, to the numbering the lessons use.
import fs from 'node:fs';
const [src, id, mode] = process.argv.slice(2), root = new URL('..', import.meta.url).pathname;
const counts = JSON.parse(fs.readFileSync(root + 'content/versecounts.json')), data = JSON.parse(fs.readFileSync(src));
const words = (c) => c.map((y) => (typeof y === 'string' ? y : y.text ?? '')).join(' ').replace(/\s+/g, ' ').replace(/ ([,.;:!?”’)])/g, '$1').trim();
const bible = Object.fromEntries(data.books.map((b) => [b.id, b.chapters.map(({ chapter: c }) => {
  const title = c.content.filter((x) => x.type === 'hebrew_subtitle').map((x) => words(x.content)).join(' '), vs = [];
  for (const x of c.content) if (x.type === 'verse') { if (x.number !== vs.length + 1) throw new Error(`${b.id} ${c.number}:${x.number} out of order`); vs.push(words(x.content)); }
  if (title) vs[0] = `${title} ${vs[0]}`;
  return vs;
})]));
// Verses in the downloads that contain a study heading or cross-references instead of Scripture: [reference, first words to drop, first words to keep].
const CUT = {
  lsg: [['GEN 29:14', 'Léa et Rachel V.', 'Jacob demeura'], ['1SA 1:19', 'Naissance de Samuel V.', 'Elkana connut'], ['2KI 5:19', 'Guéhazi, serviteur', 'Lorsque Naaman'], ['1CH 1:4', 'Les fils de Noé et leurs', 'Sem, Cham'],
    ['NEH 7:73', 'Lecture solennelle', 'Le septième mois'], ['ISA 57:13', 'Promesse de consolation', 'Mais celui'], ['ISA 59:15', 'V. 16-21', 'L’Éternel voit'], ['ISA 63:19', 'V. 1-6', 'Oh! Si tu'], ['MAT 12:15', 'V. 16-21', 'Une grande foule'],
    ['MRK 6:6', 'Mission des douze', 'Jésus parcourait'], ['LUK 9:43', 'Jésus annonce', 'Tandis que'], ['JHN 12:36', 'Incrédulité', 'Jésus dit ces'], ['ACT 8:1', 'Persécution à', 'Il y eut'], ['PHP 3:1', 'Se tenir en garde', 'Je ne me lasse']],
  swh: [['MRK 6:6', '(Mathayo', 'Kisha Yesu'], ['JHN 19:16', '(Mathayo', 'Kwa hiyo']],
};
for (const [ref, from, keep] of CUT[id] ?? []) {
  const [, b, c, v] = /^(\w+) (\d+):(\d+)$/.exec(ref), a = bible[b][c - 1], x = a[v - 1].indexOf(from), y = a[v - 1].indexOf(keep, x);
  if (x < 1 || y < x) throw new Error(`${ref}: ${a[v - 1]}`);
  a[v - 1] = `${a[v - 1].slice(0, x).trim()} ${a[v - 1].slice(y)}`;
}
// A bracket opened at the end of a verse belongs to the next one.
for (const b in bible) for (const c of bible[b]) c.forEach((v, i) => { if (/\s*\[$/.test(v) && i + 1 < c.length) { c[i] = v.replace(/\s*\[$/, ''); c[i + 1] = `[${c[i + 1]}`; } });
for (const b in bible) bible[b].forEach((c, i) => c.forEach((v, k) => { if (/\d:\d|cf\.|\bV\. ?\d/.test(v)) throw new Error(`${b} ${i + 1}:${k + 1} still has notes: ${v}`); }));
if (mode === 'lsg') {
  const join = (b, c, v) => { const a = bible[b][c - 1]; a.splice(v - 1, 2, `${a[v - 1]} ${a[v]}`); };
  const split = (b, c, v, at) => { const a = bible[b][c - 1], i = a[v - 1].indexOf(at); if (i < 1) throw new Error(`${b} ${c}:${v}: "${at}" not found in: ${a[v - 1]}`); a.splice(v - 1, 1, a[v - 1].slice(0, i).trim(), a[v - 1].slice(i)); };
  bible.PSA.forEach((_, i) => { while (bible.PSA[i].length > counts.PSA[i]) join('PSA', i + 1, 1); }); // the titles are counted as verses
  join('1SA', 20, 42); join('1KI', 22, 43); join('MRK', 9, 50); join('MRK', 10, 52); join('3JN', 1, 14);
  bible.REV[12][0] = `${bible.REV[11].pop()} ${bible.REV[12][0]}`;
  split('JOB', 34, 36, 'Car il ajoute'); split('ACT', 19, 40, 'Après ces paroles'); split('2CO', 13, 12, 'Tous les saints');
  split('ISA', 63, 19, 'Oh! Si tu déchirais'); bible.ISA[63].unshift(bible.ISA[62].pop());
  for (const b in bible) { // the rest only begins a chapter earlier or later
    if (bible[b].flat().length !== counts[b].reduce((x, y) => x + y)) throw new Error(`${b}: verse total differs`);
    const all = bible[b].flat(); let at = 0; bible[b] = counts[b].map((n) => all.slice(at, (at += n)));
  }
}
let odd = 0;
for (const b in counts) { if (bible[b]?.length !== counts[b].length) throw new Error(`${b}: chapters`); bible[b].forEach((c, i) => { if (c.length !== counts[b][i]) { odd++; console.log(`${b} ${i + 1}: ${c.length} verses, lessons use ${counts[b][i]}`); } if (c.some((v) => !v)) console.log(`${b} ${i + 1}: empty verse`); }); }
fs.mkdirSync(`${root}public/bible/${id}`, { recursive: true });
for (const b in counts) fs.writeFileSync(`${root}public/bible/${id}/${b}.json`, JSON.stringify(bible[b]));
console.log(`${id}: 66 books, ${Object.values(bible).flat(2).length} verses, ${odd} chapters differ`);
