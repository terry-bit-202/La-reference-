import { Fragment, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Bookmark, BookmarkCheck, Copy, MessageCircleQuestion, NotebookPen, X } from 'lucide-react';
import { getVerses, parseRef, showRef } from '../lib/bible';
import { useI18n } from '../lib/i18n';
import { useProfile, useSession } from '../lib/session';
import { useTranslations } from '../lib/data';
import { db, ok } from '../lib/supabase';
import { Dialog, errorKey, Loading, useToast } from './ui';

export function useVerses(ref: string) {
  const { translation } = useProfile();
  return useQuery({
    queryKey: ['verses', translation, ref], staleTime: Infinity, retry: 1,
    queryFn: async () => (await Promise.all(ref.split(';').map((s) => { const r = parseRef(s); return r ? getVerses(translation, r).then((vs) => vs.map((v) => ({ ...v, book: r.book }))) : []; }))).flat(),
  });
}
export function useBible() {
  const { translation } = useProfile(), { data } = useTranslations();
  return data?.find((x) => x.id === translation) ?? data?.[0];
}
export function useFavourites() {
  const { session } = useSession(), qc = useQueryClient(), toast = useToast(), { t } = useI18n();
  const key = ['favourites', session!.user.id];
  const q = useQuery({ queryKey: key, queryFn: async () => ok(db.from('favourites').select('ref, created_at').order('created_at', { ascending: false })) as Promise<{ ref: string; created_at: string }[]> });
  const m = useMutation({
    mutationFn: async (ref: string) => {
      const has = q.data?.some((f) => f.ref === ref);
      const { error } = has ? await db.from('favourites').delete().eq('ref', ref) : await db.from('favourites').insert({ ref });
      if (error) throw error;
      return !has;
    },
    onSuccess: (added) => { if (added) toast(t('v.saved')); void qc.invalidateQueries({ queryKey: key }); },
    onError: (e) => toast(t(errorKey(e))),
  });
  return { list: q.data ?? [], query: q, has: (r: string) => !!q.data?.some((f) => f.ref === r), toggle: m.mutate };
}

/** A Bible passage. Tapping a verse offers: save, copy, write a note, ask the Companion. */
export function Passage({ refs, highlight }: { refs: string; highlight?: string }) {
  const q = useVerses(refs), bible = useBible(), { t, lang } = useI18n(), fav = useFavourites(), nav = useNavigate(), toast = useToast();
  const [sel, setSel] = useState<string | null>(null);
  if (q.isPending) return <Loading />;
  if (q.error || !q.data?.length) return <div role="alert" className="rounded-xl bg-sunk p-5"><p>{t('b.textError')}</p><button className="btn-line mt-3" onClick={() => q.refetch()}>{t('retry')}</button></div>;
  const hi = highlight ? parseRef(highlight) : null;
  const chosen = sel ? q.data.find((v) => `${v.book} ${v.c}:${v.v}` === sel) : null;
  let last = '';
  return <div>
    <div className="read max-w-[65ch]" lang={bible?.lang} dir={bible?.dir}>
      {q.data.map((v, i) => {
        const id = `${v.book} ${v.c}:${v.v}`, ch = `${v.book} ${v.c}`, head = ch !== last && (refs.includes(';') || q.data[0].c !== q.data.at(-1)!.c), gap = i > 0 && ch === last && q.data[i - 1].v < v.v - 1 && refs.includes(';');
        last = ch;
        const on = sel === id || (hi && v.c === hi.c1 && v.v >= hi.v1 && v.v <= hi.v2);
        return <Fragment key={id}>
          {head && <h3 className="mb-1 mt-5 text-lg text-gold-ink first:mt-0" lang={lang} dir="auto">{showRef(ch, lang)}</h3>}{gap && <br />}
          <span id={`v${v.v}`} role="button" tabIndex={0} aria-pressed={sel === id} onClick={() => setSel(sel === id ? null : id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSel(sel === id ? null : id); } }}
            className={`scroll-mt-24 rounded-sm ${on ? 'bg-leaf' : fav.has(id) ? 'underline decoration-gold decoration-2 underline-offset-4' : ''}`}>
            <sup className="me-1 select-none font-sans text-[0.65em] font-semibold text-gold-ink">{v.v}</sup>{v.text}</span>{' '}
        </Fragment>;
      })}
    </div>
    <p className="mt-3 text-sm text-soft">{bible?.name}</p>
    {chosen && <div role="toolbar" aria-label={t('v.selected')} className="fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-lg rounded-box border border-line bg-card p-2 shadow-xl lg:bottom-6">
      <div className="flex items-center justify-between ps-3"><p className="font-semibold">{showRef(sel!, lang)}</p><button className="grid size-10 place-items-center" aria-label={t('close')} onClick={() => setSel(null)}><X className="size-5" /></button></div>
      <div className="grid grid-cols-4 gap-1 text-center text-sm">
        {([[fav.has(sel!) ? BookmarkCheck : Bookmark, t(fav.has(sel!) ? 'v.unsave' : 'v.save'), () => fav.toggle(sel!)],
          [Copy, t('copy'), async () => { try { await navigator.clipboard.writeText(`${chosen.text} (${showRef(sel!, lang)}, ${bible?.short})`); toast(t('copied')); } catch { toast(t('err.generic')); } }],
          [NotebookPen, t('v.note'), () => nav(`/notebook/new?kind=verse&book=${chosen.book}&ref=${encodeURIComponent(sel!)}`)],
          [MessageCircleQuestion, t('v.ask'), () => nav(`/companion?ref=${encodeURIComponent(sel!)}`)]] as const).map(([Icon, name, go]) =>
          <button key={name} onClick={go} className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-lg p-1 leading-tight hover:bg-sunk"><Icon className="size-5 text-green" aria-hidden />{name}</button>)}
      </div></div>}
  </div>;
}

/** One verse shown as a quotation, always taken from the Bible text itself. */
export function VerseQuote({ r, big }: { r: string; big?: boolean }) {
  const q = useVerses(r), bible = useBible(), { t, lang } = useI18n(), fav = useFavourites();
  return <figure>
    <blockquote className={`read text-pretty ${big ? 'text-xl! sm:text-2xl!' : ''}`} lang={bible?.lang} dir={bible?.dir}>{q.data?.map((v) => v.text).join(' ') || (q.isPending ? '…' : t('b.textError'))}</blockquote>
    <figcaption className="mt-2 flex items-center justify-between gap-3 text-soft"><span className="font-semibold">{showRef(r, lang)}</span>
      <button className="grid size-11 place-items-center rounded-lg text-gold-ink hover:bg-sunk" aria-pressed={fav.has(r)} aria-label={`${t(fav.has(r) ? 'v.unsave' : 'v.save')}: ${showRef(r, lang)}`} onClick={() => fav.toggle(r)}>{fav.has(r) ? <BookmarkCheck className="size-5" /> : <Bookmark className="size-5" />}</button></figcaption></figure>;
}

/** A reference inside text; opens the passage without leaving the page. */
export function RefLink({ r }: { r: string }) {
  const [open, setOpen] = useState(false), { lang } = useI18n();
  if (!parseRef(r)) return <>{r}</>;
  return <><button className="font-semibold text-green underline decoration-gold underline-offset-3" onClick={() => setOpen(true)}>{showRef(r, lang)}</button>{open && <Dialog title={showRef(r, lang)} onClose={() => setOpen(false)}><Passage refs={r} /></Dialog>}</>;
}
