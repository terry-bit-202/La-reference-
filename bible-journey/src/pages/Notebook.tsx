import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { db } from '../lib/supabase';
import { locale, useI18n } from '../lib/i18n';
import { BOOK_IDS, bookName } from '../i18n/books';
import { showRef } from '../lib/bible';
import { errorKey, Loading, Page, Problem, Tabs, useToast } from '../components/ui';
import { SaveState, useAutosave, useNotes, type Kind, type Note, type NoteDraft } from '../components/Notes';
import { useFavourites, VerseQuote } from '../components/Scripture';

const KINDS: Kind[] = ['note', 'learned', 'verse', 'question', 'reflection', 'prayer'];
const day = (iso: string, l: Parameters<typeof locale>[0]) => new Intl.DateTimeFormat(locale(l), { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso));

export default function Notebook() {
  const { t, lang } = useI18n(), [sp, setSp] = useSearchParams(), tab = (sp.get('tab') ?? 'notes') as 'notes' | 'prayers' | 'verses', notes = useNotes(), fav = useFavourites();
  const [q, setQ] = useState(''), [book, setBook] = useState(''), [kind, setKind] = useState('');
  const base = (notes.data ?? []).filter((n) => (n.title || n.body).trim() && (tab === 'prayers') === (n.kind === 'prayer'));
  const f = q.trim().toLowerCase(), list = base.filter((n) => (!f || `${n.title} ${n.body}`.toLowerCase().includes(f)) && (!book || n.book_id === book) && (!kind || n.kind === kind));
  const used = BOOK_IDS.filter((b) => base.some((n) => n.book_id === b));
  return <Page title={t('n.title')} sub={t('n.private')} action={tab !== 'verses' && <Link className="btn-main" to={`/notebook/new?kind=${tab === 'prayers' ? 'prayer' : 'note'}`}><Plus className="size-5" aria-hidden />{t(tab === 'prayers' ? 'n.newPrayer' : 'n.new')}</Link>}>
    <Tabs label={t('n.title')} value={tab} onChange={(v) => { setSp({ tab: v }, { replace: true }); setKind(''); setBook(''); }} items={[['notes', t('n.notes')], ['prayers', t('n.prayers')], ['verses', t('n.verses')]]} />
    {tab === 'verses' ? (fav.query.isPending ? <Loading /> : fav.query.error ? <Problem error={fav.query.error} retry={() => fav.query.refetch()} /> : fav.list.length ? <ul className="grid gap-4 sm:grid-cols-2">{fav.list.map((x) => <li key={x.ref} className="card"><VerseQuote r={x.ref} /></li>)}</ul> : <p className="text-soft">{t('n.emptyVerses')}</p>)
      : notes.isPending ? <Loading /> : notes.error ? <Problem error={notes.error} retry={() => notes.refetch()} /> : !base.length ? <p className="text-soft">{t(tab === 'prayers' ? 'n.emptyPrayers' : 'n.empty')}</p> : <>
        <div className="mb-5 grid gap-2 sm:grid-cols-[1fr_auto_auto]"><input type="search" className="field" aria-label={t('n.search')} placeholder={t('n.search')} value={q} onChange={(e) => setQ(e.target.value)} />
          {used.length > 0 && <select aria-label={t('n.book')} className="field" value={book} onChange={(e) => setBook(e.target.value)}><option value="">{t('n.allBooks')}</option>{used.map((b) => <option key={b} value={b}>{bookName(b, lang)}</option>)}</select>}
          {tab === 'notes' && <select aria-label={t('n.kind')} className="field" value={kind} onChange={(e) => setKind(e.target.value)}><option value="">{t('n.allKinds')}</option>{KINDS.filter((k) => k !== 'prayer').map((k) => <option key={k} value={k}>{t(`k.${k}`)}</option>)}</select>}</div>
        {list.length ? <ul className="space-y-3">{list.map((n) => <li key={n.id}><Link to={`/notebook/${n.id}`} className="block rounded-box border border-line bg-card px-5 py-4 hover:bg-sunk"><p className="flex flex-wrap items-center gap-x-3 text-sm text-soft"><span className="font-semibold text-gold-ink">{n.kind === 'prayer' ? t(n.answered_at ? 'n.answered' : 'n.waiting') : t(`k.${n.kind}`)}</span>{n.book_id && <span>{bookName(n.book_id, lang)}</span>}{n.day && <span>{t('l.day', { n: n.day })}</span>}<span className="ms-auto">{day(n.updated_at, lang)}</span></p>{n.title && <p className="mt-1 text-lg font-semibold" dir="auto">{n.title}</p>}<p className="mt-1 line-clamp-3 whitespace-pre-line" dir="auto">{n.body}</p></Link></li>)}</ul> : <p>{t('n.noMatch')}</p>}</>}
  </Page>;
}

function Editor({ note, isNew }: { note: NoteDraft; isNew: boolean }) {
  const { t, lang } = useI18n(), [n, setN] = useState(note), { state, change, forget } = useAutosave(), nav = useNavigate(), qc = useQueryClient(), toast = useToast();
  const set = (p: Partial<NoteDraft>) => { const x = { ...n, ...p }; setN(x); if (x.title || x.body) change(x); };
  const back = `/notebook?tab=${n.kind === 'prayer' ? 'prayers' : 'notes'}`;
  const remove = async () => { if (!confirm(t('n.deleteAsk'))) return; forget(n.id); const { error } = await db.from('notes').delete().eq('id', n.id); if (error) return toast(t(errorKey(error))); await qc.invalidateQueries({ queryKey: ['notes'] }); nav(back); };
  return <Page title={n.title || t(isNew ? (n.kind === 'prayer' ? 'n.newPrayer' : 'n.new') : `k.${n.kind}`)} action={<SaveState state={state} />}><div className="card space-y-5">
    <div><label className="label" htmlFor="nt">{t('n.titleField')} <span className="font-normal text-soft">({t('optional')})</span></label><input id="nt" className="field" maxLength={200} dir="auto" value={n.title} onChange={(e) => set({ title: e.target.value })} /></div>
    <textarea aria-label={t('n.body')} className="field read min-h-64" dir="auto" maxLength={20000} placeholder={t('n.body')} autoFocus={isNew} value={n.body} onChange={(e) => set({ body: e.target.value })} />
    <div className="grid gap-4 sm:grid-cols-2"><div><label className="label" htmlFor="nk">{t('n.kind')}</label><select id="nk" className="field" value={n.kind} onChange={(e) => set({ kind: e.target.value as Kind })}>{KINDS.map((k) => <option key={k} value={k}>{t(`k.${k}`)}</option>)}</select></div>
      <div><label className="label" htmlFor="nb">{t('n.book')}</label><select id="nb" className="field" value={n.book_id ?? ''} onChange={(e) => set({ book_id: e.target.value || null })}><option value="">–</option>{BOOK_IDS.map((b) => <option key={b} value={b}>{bookName(b, lang)}</option>)}</select></div></div>
    {n.kind === 'prayer' && <label className="flex min-h-11 items-center gap-3 font-medium"><input type="checkbox" className="size-5 accent-[#1f4a38]" checked={!!n.answered_at} onChange={(e) => set({ answered_at: e.target.checked ? new Date().toISOString() : null })} />{t('n.markAnswered')}</label>}
    <div className="flex flex-wrap justify-between gap-3 border-t border-line pt-4"><Link className="btn-main" to={back}>{t('n.title')}</Link>{!isNew && <button className="btn-line text-bad" onClick={remove}><Trash2 className="size-5" aria-hidden />{t('delete')}</button>}</div></div></Page>;
}
export function NotePage() {
  const id = useParams().id!, [sp] = useSearchParams(), notes = useNotes(), { t, lang } = useI18n();
  const [draft] = useState<NoteDraft>(() => { const r = sp.get('ref'), k = sp.get('kind') as Kind; return { id: crypto.randomUUID(), kind: KINDS.includes(k) ? k : 'note', day: null, book_id: sp.get('book'), title: r ? showRef(r, lang).replace(/[\u2066\u2069]/g, '') : '', body: '', answered_at: null }; });
  if (id === 'new') return <Editor note={draft} isNew />;
  if (notes.isPending) return <Loading />;
  const n = notes.data?.find((x) => x.id === id);
  if (!n) return <Page title={t('n.title')}><p>{t('err.notFound')}</p></Page>;
  const { created_at: _c, updated_at: _u, ...rest } = n as Note;
  return <Editor key={id} note={rest} isNew={false} />;
}
