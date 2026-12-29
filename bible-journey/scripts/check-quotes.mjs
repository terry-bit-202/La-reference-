// Lists quoted phrases in the lessons that do not occur word for word in the World English Bible or the KJV,
// so that a human can decide whether each is a Bible quotation that needs correcting or ordinary speech.
import fs from 'node:fs';
const root = new URL('..', import.meta.url).pathname;
const norm = (s) => ` ${s.toLowerCase().replace(/[’‘]/g, "'").replace(/yahweh/g, 'the lord').replace(/the the lord/g, 'the lord').replace(/[^a-z0-9' ]+/g, ' ').replace(/(^|\s)'|'(\s|$)/g, ' ').replace(/\s+/g, ' ').trim()} `;
let text = '';
for (const v of ['web', 'kjv']) for (const f of fs.readdirSync(`${root}public/bible/${v}`)) text += norm(JSON.parse(fs.readFileSync(`${root}public/bible/${v}/${f}`)).flat().join(' '));
text = text.replace(/ +/g, ' ');
const brit = (s) => s.replace(/\bfavour/g, 'favor').replace(/\bhonour/g, 'honor').replace(/\blabour/g, 'labor').replace(/\bneighbour/g, 'neighbor').replace(/\btowards\b/g, 'toward').replace(/\bjudgement/g, 'judgment').replace(/\bsaviour/g, 'savior').replace(/\bcounsellor/g, 'counselor').replace(/\bgrey\b/g, 'gray').replace(/practise/g, 'practice').replace(/baptis/g, 'baptiz').replace(/recognis/g, 'recogniz').replace(/plough/g, 'plow').replace(/colour/g, 'color').replace(/splendour/g, 'splendor').replace(/fulfil\b/g, 'fulfill');
let n = 0, bad = 0;
for (const f of fs.readdirSync(`${root}content`).filter((x) => /^lessons.*txt$/.test(x)).sort()) {
  let day = '';
  for (const line of fs.readFileSync(`${root}content/${f}`, 'utf8').split('\n')) {
    if (line[0] === '=') day = line.split('|')[0].slice(1);
    for (const [, q] of line.matchAll(/“([^”]+)”/g)) for (const part of q.split(/…|(?<=[.!?;:]) /)) {
      const p = brit(norm(part)); if (p.trim().split(' ').length < 4) continue;
      n++; if (!text.includes(p)) { bad++; console.log(`${day} ${line[0]}| ${part}`); }
    }
  }
}
console.log(`${n} phrases checked, ${bad} not found word for word`);
