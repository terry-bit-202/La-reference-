import { Fragment, useEffect, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageCircleQuestion, Plus, SendHorizontal, Square, Trash2 } from 'lucide-react';
import { callFunction, db, ok } from '../lib/supabase';
import { useI18n, type Key } from '../lib/i18n';
import { useSession } from '../lib/session';
import { showRef } from '../lib/bible';
import { errorKey, Page, useToast } from '../components/ui';
import { RefLink } from '../components/Scripture';

interface Msg { role: 'user' | 'assistant'; content: string }
/** Shows an answer: paragraphs, simple lists, and [[JHN 3:16]] as a link to the real verse. */
function Rich({ text }: { text: string }) {
  const clean = text.replace(/\[\[[^\]]*\]?$/, '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/^#+ /gm, '');
  const inline = (s: string) => s.split(/(\[\[[^\]]+\]\])/).map((x, i) => <Fragment key={i}>{x.startsWith('[[') ? <RefLink r={x.slice(2, -2)} /> : x}</Fragment>);
  return <div className="space-y-3">{clean.split(/\n{2,}/).map((p, i) => { const lines = p.split('\n').filter(Boolean); return lines.length && lines.every((l) => /^[-•*] /.test(l)) ? <ul key={i} className="list-disc space-y-1.5 ps-5">{lines.map((l, k) => <li key={k}>{inline(l.slice(2))}</li>)}</ul> : <p key={i} className="whitespace-pre-line">{inline(p)}</p>; })}</div>;
}
const ERR: Record<string, Key> = { ai_not_configured: 'c.off', daily_limit: 'c.limit', ai_busy: 'c.busy', ai_declined: 'c.declined', account_blocked: 'err.blocked' };

export default function Companion() {
  const { t, lang } = useI18n(), { session } = useSession(), [sp] = useSearchParams(), qc = useQueryClient(), toast = useToast();
  const refQ = sp.get('ref'), day = Number(sp.get('day')) || undefined;
  const [cid, setCid] = useState<string | null>(null), [msgs, setMsgs] = useState<Msg[]>([]), [text, setText] = useState(refQ ? t('c.about', { ref: showRef(refQ, lang).replace(/[\u2066\u2069]/g, '') }).trim() + ' ' : ''), [live, setLive] = useState<string | null>(null), [err, setErr] = useState<Key | null>(null);
  const abort = useRef<AbortController | null>(null), end = useRef<HTMLDivElement>(null), box = useRef<HTMLTextAreaElement>(null);
  const key = ['conversations', session!.user.id];
  const past = useQuery({ queryKey: key, queryFn: async () => ok(db.from('conversations').select('id, title, updated_at').order('updated_at', { ascending: false }).limit(50)) as Promise<{ id: string; title: string }[]> });
  useEffect(() => { if (msgs.length) end.current?.scrollIntoView({ block: 'end' }); }, [msgs.length, live]);
  useEffect(() => { if (refQ) box.current?.focus(); return () => abort.current?.abort(); }, [refQ]);

  const open = async (id: string) => { abort.current?.abort(); setErr(null); try { setMsgs(await ok(db.from('chat_messages').select('role, content').eq('conversation_id', id).order('id')) as Msg[]); setCid(id); } catch (e) { toast(t(errorKey(e))); } };
  const fresh = () => { abort.current?.abort(); setCid(null); setMsgs([]); setErr(null); setText(''); box.current?.focus(); };
  const remove = async (id: string) => { if (!confirm(t('n.deleteAsk'))) return; const { error } = await db.from('conversations').delete().eq('id', id); if (error) return toast(t(errorKey(error))); if (id === cid) fresh(); void qc.invalidateQueries({ queryKey: key }); };
  const ask = async (q: string) => {
    q = q.trim(); if (!q || live != null) return;
    setText(''); setErr(null); setMsgs((m) => [...m, { role: 'user', content: q }]); setLive('');
    const ac = (abort.current = new AbortController()); let got = '', fail: Key | null = null;
    try {
      const r = await callFunction('companion', { body: { conversation_id: cid ?? undefined, message: q, lang, day }, signal: ac.signal });
      if (!r.ok || !r.body) fail = ERR[(await r.json().catch(() => ({}))).error] ?? (r.status === 404 ? 'c.off' : 'err.generic');
      else {
        const reader = r.body.pipeThrough(new TextDecoderStream()).getReader(); let buf = '';
        for (;;) {
          const { done, value } = await reader.read(); if (done) break;
          buf += value; const parts = buf.split('\n\n'); buf = parts.pop()!;
          for (const p of parts) { const d = JSON.parse(p.replace(/^data: /, '')); if (d.conversation_id) setCid(d.conversation_id); if (d.text) { got += d.text; setLive(got); } if (d.error) fail = ERR[d.error] ?? 'err.generic'; }
        }
      }
    } catch (e) { if (!ac.signal.aborted) fail = errorKey(e); }
    if (got && fail !== 'c.declined') setMsgs((m) => [...m, { role: 'assistant', content: got }]); else if (fail) setText(q);
    setErr(fail); setLive(null); void qc.invalidateQueries({ queryKey: key });
  };
  return <Page title={t('c.title')} action={msgs.length > 0 && <button className="btn-line" onClick={fresh}><Plus className="size-5" aria-hidden />{t('c.new')}</button>}>
    <div className="space-y-5" aria-live="polite" aria-busy={live != null}>
      {!msgs.length && <div className="card"><MessageCircleQuestion className="mb-3 size-8 text-gold-ink" aria-hidden /><p className="read">{t('c.hello')}</p><div className="mt-5 flex flex-wrap gap-2">{(['c.s1', 'c.s2', 'c.s3', 'c.s4'] as const).map((k) => <button key={k} className="min-h-11 rounded-xl border border-line px-4 py-2 text-start hover:bg-sunk" onClick={() => ask(t(k))}>{t(k)}</button>)}</div></div>}
      {msgs.map((m, i) => m.role === 'user' ? <p key={i} dir="auto" className="ms-auto w-fit max-w-[85%] whitespace-pre-line rounded-2xl rounded-ee-md bg-green px-4 py-3 text-on-green">{m.content}</p> : <div key={i} dir="auto" className="card max-w-[95%]"><Rich text={m.content} /></div>)}
      {live != null && <div className="card max-w-[95%]" dir="auto">{live ? <Rich text={live} /> : <p className="animate-pulse text-soft">{t('c.thinking')}</p>}</div>}
      {err && <p role="alert" className="rounded-xl bg-sunk px-4 py-3">{t(err)}</p>}<div ref={end} className="scroll-mb-56" />
    </div>
    <form className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] mt-6 bg-page pb-2 pt-3 lg:bottom-0" onSubmit={(e: FormEvent) => { e.preventDefault(); void ask(text); }}><div className="flex items-end gap-2"><textarea ref={box} rows={Math.min(4, text.split('\n').length)} maxLength={2000} dir="auto" className="field resize-none" aria-label={t('c.placeholder')} placeholder={t('c.placeholder')} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && matchMedia('(hover: hover)').matches) { e.preventDefault(); void ask(text); } }} />
      {live != null ? <button type="button" className="btn-line min-h-12 shrink-0" aria-label={t('c.stop')} onClick={() => abort.current?.abort()}><Square className="size-5" /></button> : <button className="btn-main min-h-12 shrink-0" aria-label={t('c.send')} disabled={!text.trim()}><SendHorizontal className="size-5 rtl:rotate-180" /></button>}</div><p className="mt-1.5 text-xs text-soft">{t('c.note')}</p></form>
    {!!past.data?.length && <details className="mt-6"><summary className="min-h-11 font-semibold">{t('c.past')}</summary><ul className="mt-2 divide-y divide-line rounded-box border border-line bg-card">{past.data.map((c) => <li key={c.id} className="flex items-center"><button className="min-h-12 min-w-0 flex-1 truncate px-4 text-start hover:underline" dir="auto" onClick={() => open(c.id)}>{c.title}</button><button className="grid size-12 shrink-0 place-items-center text-soft" aria-label={`${t('delete')}: ${c.title}`} onClick={() => remove(c.id)}><Trash2 className="size-4.5" /></button></li>)}</ul></details>}
  </Page>;
}
