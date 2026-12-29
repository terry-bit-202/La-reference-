import { BOOK_IDS, bookName, chaptersOf, findBook } from '../i18n/books';
import type { Lang } from './i18n';

export interface Translation { id: string; name: string; short: string; lang: string; dir: 'ltr' | 'rtl'; license: string }
export interface Ref { book: string; c1: number; v1: number; c2: number; v2: number }
export type Book = string[][];

const mem = new Map<string, Promise<unknown>>();
function load<T>(url: string): Promise<T> {
  let p = mem.get(url) as Promise<T> | undefined;
  if (!p) {
    p = fetch(url).then((r) => { if (!r.ok) throw new Error(`${r.status} ${url}`); return r.json() as Promise<T>; });
    p.catch(() => mem.delete(url));
    mem.set(url, p);
  }
  return p;
}
export const loadTranslations = () => load<Translation[]>('/bible/index.json');
export const loadBook = (tr: string, book: string) => load<Book>(`/bible/${tr}/${book}.json`);

/** The Bible offered first for a language. Where no free Bible exists, the closest widely read one. */
export function defaultTranslation(list: Translation[], lang: Lang): string {
  const order: string[] = [lang, ...(lang === 'rn' || lang === 'rw' ? ['fr'] : []), 'en'];
  for (const l of order) { const t = list.find((x) => x.lang === l); if (t) return t.id; }
  return 'web';
}

/** "JHN 3:16-18", "GEN 1", "GEN 1-2", "LUK 1:39-2:7" */
export function parseRef(s: string): Ref | null {
  const m = /^([1-3A-Z]{3}) (\d+)(?::(\d+))?(?:-(?:(\d+):)?(\d+))?$/.exec(s.trim());
  if (!m || !BOOK_IDS.includes(m[1])) return null;
  const c1 = +m[2], v1 = m[3] ? +m[3] : 1;
  if (m[3]) return { book: m[1], c1, v1, c2: m[4] ? +m[4] : c1, v2: m[5] ? +m[5] : v1 };
  return { book: m[1], c1, v1, c2: m[5] ? +m[5] : c1, v2: 999 };
}
export function showRef(s: string, lang: Lang): string {
  const m = /^([1-3A-Z]{3}) (.+)$/.exec(s.trim());
  return m ? `${bookName(m[1], lang)} \u2066${m[2].replace('-', '–')}\u2069` : s;
}
export async function getVerses(tr: string, r: Ref): Promise<{ c: number; v: number; text: string }[]> {
  const b = await loadBook(tr, r.book), out: { c: number; v: number; text: string }[] = [];
  for (let c = r.c1; c <= Math.min(r.c2, b.length); c++) b[c - 1].forEach((text, i) => {
    const v = i + 1;
    if (text && (c > r.c1 || v >= r.v1) && (c < r.c2 || v <= r.v2)) out.push({ c, v, text });
  });
  return out;
}
/** Understands what people type: "John 3:16", "jean 3", "1 yohana 4:8-10". Returns an app reference. */
export function typedRef(q: string, lang: Lang): string | null {
  const m = /^\s*(.+?)\s*(?:(\d+)\s*(?:[:.,]\s*(\d+)\s*(?:[-–]\s*(\d+))?)?)?\s*$/u.exec(q);
  if (!m) return null;
  const book = findBook(m[1], lang);
  if (!book) return null;
  const c = Math.min(Math.max(+(m[2] ?? 1), 1), chaptersOf(book));
  return `${book} ${c}${m[3] ? `:${m[3]}${m[4] ? `-${m[4]}` : ''}` : ''}`;
}

const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u064b-\u065f\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ß/g, 'ss');
export interface Hit { ref: string; text: string }
/** Searches every verse for all the words typed. Works offline once the Bible has been opened. */
export async function searchBible(tr: string, q: string, signal: AbortSignal, max = 200): Promise<{ hits: Hit[]; total: number }> {
  const words = fold(q).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if (!words.length) return { hits: [], total: 0 };
  const books = await Promise.all(BOOK_IDS.map((b) => loadBook(tr, b)));
  const phrase = words.join(' '), exact: Hit[] = [], hits: Hit[] = []; let total = 0;
  for (let i = 0; i < books.length; i++) {
    if (i % 8 === 0) { await new Promise((r) => setTimeout(r)); if (signal.aborted) throw new DOMException('', 'AbortError'); }
    books[i].forEach((ch, c) => ch.forEach((text, v) => {
      const f = fold(text);
      if (words.every((w) => f.includes(w))) {
        // Verses with the words side by side come first.
        const list = words.length > 1 && ` ${f.replace(/[^\p{L}\p{N}]+/gu, ' ')}`.includes(` ${phrase}`) ? exact : hits;
        total++; if (list.length < max) list.push({ ref: `${BOOK_IDS[i]} ${c + 1}:${v + 1}`, text });
      }
    }));
  }
  return { hits: [...exact, ...hits].slice(0, max), total };
}
