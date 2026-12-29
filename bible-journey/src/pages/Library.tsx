import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Check, Search } from 'lucide-react';
import { useBookContent, useJourney } from '../lib/data';
import { useProfile } from '../lib/session';
import { useI18n } from '../lib/i18n';
import { BOOK_IDS, bookName, chaptersOf, matchBooks } from '../i18n/books';
import { SECTIONS } from '../lib/sections';
import { parseRef, searchBible, showRef, typedRef } from '../lib/bible';
import { Loading, Page, Problem, Tabs } from '../components/ui';
import { Passage, useBible } from '../components/Scripture';

const refPath = (r: string) => { const p = parseRef(r)!; return `/bible/${p.book}/${p.c1}${r.includes(':') ? `?v=${r.split(':')[1]}` : ''}`; };

export default function Library() {
  const { t, lang } = useI18n(), { translation } = useProfile(), bible = useBible(), [sp, setSp] = useSearchParams(), q = sp.get('q') ?? '', [text, setText] = useState(q), j = useJourney().data;
  const [tab, setTab] = useState<'ot' | 'nt'>('ot');
  useEffect(() => setText(q), [q]);
  const ref = q ? typedRef(q, lang) : null, books = q ? matchBooks(q, lang) : [];
  const s = useQuery({ queryKey: ['search', translation, q], enabled: q.trim().length > 1, staleTime: Infinity, retry: 1, queryFn: ({ signal }) => searchBible(translation, q, signal) });
  const nav = useNavigate(), submit = (e: FormEvent) => { e.preventDefault(); const exact = typedRef(text.trim(), lang); if (exact) nav(refPath(exact)); else setSp(text.trim() ? { q: text.trim() } : {}); };
  return <Page title={t('b.title')} sub={bible?.name} wide>
    <form onSubmit={submit} role="search" className="mb-7 max-w-2xl"><label className="label" htmlFor="find">{t('b.find')}</label><div className="flex gap-2"><input id="find" type="search" className="field" value={text} onChange={(e) => setText(e.target.value)} placeholder={t('b.findHint')} /><button className="btn-main shrink-0" aria-label={t('search')}><Search className="size-5" aria-hidden /></button></div></form>
    {q ? <div>
      <div className="mb-5 flex flex-wrap gap-2">{ref && <Link className="btn-main" to={refPath(ref)}>{t('b.go', { ref: showRef(ref, lang) })}</Link>}{books.map((b) => <Link key={b} className="btn-line" to={`/bible/${b}`}>{bookName(b, lang)}</Link>)}</div>
      {s.isFetching && <p role="status" className="py-6 text-soft">{t('b.searching')}</p>}{s.error && <Problem error={s.error} retry={() => s.refetch()} />}
      {s.data && (s.data.total ? <><p className="mb-3 font-semibold" role="status">{t('b.results', { n: s.data.total })} {s.data.total > s.data.hits.length && t('b.first', { n: s.data.hits.length })}</p><ul className="space-y-2">{s.data.hits.map((h) => <li key={h.ref}><Link to={refPath(h.ref)} className="block rounded-xl border border-line bg-card px-4 py-3 hover:bg-sunk"><span className="font-semibold text-green">{showRef(h.ref, lang)}</span><span className="read mt-0.5 block text-base!" lang={bible?.lang} dir={bible?.dir}>{h.text}</span></Link></li>)}</ul></> : !ref && !books.length && <p>{t('b.noResults')}</p>)}
    </div> : <><Tabs label={t('b.title')} value={tab} onChange={setTab} items={[['ot', t('ot')], ['nt', t('nt')]]} />
      <div className="space-y-8">{SECTIONS.slice(tab === 'ot' ? 0 : 5, tab === 'ot' ? 5 : 8).map((sec) => <section key={sec.key}><h2 className="mb-3 text-xl">{t(sec.key)}</h2><ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">{sec.books.map((b) => { const days = j?.daysOf[b] ?? [], done = days.length > 0 && days.every((d) => j!.rows.get(d)?.completed_at);
        return <li key={b}><Link to={`/bible/${b}`} className="flex min-h-14 items-center gap-3 overflow-hidden rounded-xl border border-line bg-card pe-3 font-medium hover:bg-sunk"><span className="h-14 w-2 shrink-0 dark:brightness-150" style={{ background: sec.color }} aria-hidden /><span className="min-w-0 py-2 leading-tight">{bookName(b, lang)}</span>{done && <Check className="ms-auto size-5 shrink-0 text-green" aria-label={t('j.completed')} />}</Link></li>; })}</ul></section>)}</div></>}
  </Page>;
}

export function BookPage() {
  const book = useParams().book!, { t, lang } = useI18n(), c = useBookContent(book), j = useJourney().data;
  if (!BOOK_IDS.includes(book)) return <Problem error={new Error('missing')} />;
  const b = c.data;
  return <Page title={bookName(book, lang)} sub={b?.author} action={<Link className="btn-main" to={`/bible/${book}/1`}>{t('b.read')}</Link>}>
    {c.error ? <Problem error={c.error} retry={() => c.refetch()} /> : c.isPending ? <Loading /> : b && <div className="space-y-7">{b.lang !== lang && <p className="rounded-xl bg-sunk px-4 py-2.5 text-soft">{t('l.english')}</p>}
      {([['b.summary', b.summary], ['b.history', b.history], ['b.message', b.message]] as const).map(([k, x]) => <section key={k}><h2 className="mb-2 text-xl">{t(k)}</h2><p className="read max-w-[65ch]" lang={b.lang} dir="auto">{x}</p></section>)}
      <section><h2 className="mb-2 text-xl">{t('b.people')}</h2><dl className="grid gap-3 sm:grid-cols-2" lang={b.lang} dir="auto">{b.characters.map((p) => <div key={p.name} className="rounded-xl border border-line bg-card px-4 py-3"><dt className="font-semibold">{p.name}</dt><dd className="text-soft">{p.about}</dd></div>)}</dl></section></div>}
    {j && <section className="mt-8"><h2 className="mb-2 text-xl">{t('b.lessons')}</h2><ul className="divide-y divide-line rounded-box border border-line bg-card">{j.daysOf[book].map((d) => { const done = !!j.rows.get(d)?.completed_at, inner = <><span className="w-16 shrink-0 text-soft">{t('l.day', { n: d })}</span><span className="font-medium">{j.title.get(d)}</span>{done && <Check className="ms-auto size-5 shrink-0 text-green" aria-label={t('j.completed')} />}</>;
      return <li key={d}>{j.lessonOpen(d) ? <Link className="flex min-h-13 items-center gap-3 px-4 hover:bg-sunk" to={`/lesson/${d}`}>{inner}</Link> : <span className="flex min-h-13 items-center gap-3 px-4 text-soft">{inner}</span>}</li>; })}</ul>{j.examOpen(book) && <Link className="btn-line mt-3" to={`/exam/${book}`}>{t('x.title', { book: bookName(book, lang) })}</Link>}</section>}
    <section className="mt-8"><h2 className="mb-3 text-xl">{t('b.chapters')}</h2><ul className="grid grid-cols-[repeat(auto-fill,minmax(3rem,1fr))] gap-2">{Array.from({ length: chaptersOf(book) }, (_, i) => <li key={i}><Link to={`/bible/${book}/${i + 1}`} className="grid min-h-12 place-items-center rounded-lg border border-line bg-card font-medium hover:bg-sunk">{i + 1}</Link></li>)}</ul></section></Page>;
}

export function ReadPage() {
  const { book = 'GEN', chapter = '1' } = useParams(), [sp] = useSearchParams(), { t, lang } = useI18n(), n = Number(chapter), max = chaptersOf(book), nav = useNavigate(), v = sp.get('v'), done = useRef('');
  const i = BOOK_IDS.indexOf(book), prev = n > 1 ? [book, n - 1] : i > 0 ? [BOOK_IDS[i - 1], chaptersOf(BOOK_IDS[i - 1])] : null, next = n < max ? [book, n + 1] : i < 65 ? [BOOK_IDS[i + 1], 1] : null;
  useEffect(() => { if (!v) return; const key = `${book}${n}${v}`; const x = setInterval(() => { const el = document.getElementById(`v${v.split('-')[0]}`); if (el && done.current !== key) { done.current = key; el.scrollIntoView({ block: 'center' }); } if (el) clearInterval(x); }, 80); return () => clearInterval(x); }, [v, book, n]);
  if (i < 0 || !(n >= 1 && n <= max)) return <Problem error={new Error('missing')} />;
  return <Page title={`${bookName(book, lang)} ${n}`} action={<select aria-label={t('b.chapters')} className="min-h-11 rounded-xl border border-line bg-card px-3" value={n} onChange={(e) => nav(`/bible/${book}/${e.target.value}`)}>{Array.from({ length: max }, (_, k) => <option key={k} value={k + 1}>{t('b.chapter', { n: k + 1 })}</option>)}</select>}>
    <Passage refs={`${book} ${n}`} highlight={v ? `${book} ${n}:${v}` : undefined} />
    <nav className="mt-9 flex flex-wrap justify-between gap-3">{prev ? <Link className="btn-line" to={`/bible/${prev[0]}/${prev[1]}`}><ArrowLeft className="size-5 rtl:rotate-180" aria-hidden />{t('b.prev')}</Link> : <span />}<Link className="btn-text" to={`/bible/${book}`}>{t('b.about')}</Link>{next ? <Link className="btn-line" to={`/bible/${next[0]}/${next[1]}`}>{t('b.nextCh')}<ArrowRight className="size-5 rtl:rotate-180" aria-hidden /></Link> : <span />}</nav></Page>;
}
