import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, CloudOff, LoaderCircle } from 'lucide-react';
import { db, ok } from '../lib/supabase';
import { useSession } from '../lib/session';
import { useI18n } from '../lib/i18n';

export type Kind = 'note' | 'learned' | 'verse' | 'question' | 'reflection' | 'prayer';
export interface Note { id: string; kind: Kind; day: number | null; book_id: string | null; title: string; body: string; answered_at: string | null; created_at: string; updated_at: string }
export type NoteDraft = Pick<Note, 'id' | 'kind' | 'day' | 'book_id' | 'title' | 'body' | 'answered_at'>;

export function useNotes() {
  const { session } = useSession();
  return useQuery({ queryKey: ['notes', session!.user.id], queryFn: async () => { await flushDrafts(session!.user.id); return ok(db.from('notes').select('id, kind, day, book_id, title, body, answered_at, created_at, updated_at').order('updated_at', { ascending: false })) as Promise<Note[]>; } });
}

// Unsaved writing is kept on the device until the server confirms it.
const prefix = (uid: string) => `bj-draft-${uid}-`;
const waiting = (uid: string) => Object.keys(localStorage).filter((k) => k.startsWith(prefix(uid)));
export const clearDrafts = () => Object.keys(localStorage).filter((k) => k.startsWith('bj-draft-')).forEach((k) => localStorage.removeItem(k));
async function flushDrafts(uid: string) {
  for (const k of waiting(uid)) {
    const raw = localStorage.getItem(k); if (!raw) continue;
    const { error } = await db.from('notes').upsert(JSON.parse(raw));
    if (!error && localStorage.getItem(k) === raw) localStorage.removeItem(k);
  }
}

type State = 'idle' | 'saving' | 'saved' | 'failed';
/** Saves a note by itself shortly after typing stops, when leaving the page, and again after a lost connection. */
export function useAutosave() {
  const { session } = useSession(), uid = session!.user.id, qc = useQueryClient();
  const [state, setState] = useState<State>('idle');
  const latest = useRef<NoteDraft | null>(null), timer = useRef(0), busy = useRef(false), alive = useRef(true);
  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    if (busy.current || !latest.current) return;
    const n = latest.current, k = prefix(uid) + n.id;
    busy.current = true; latest.current = null;
    if (alive.current) setState('saving');
    const { error } = await db.from('notes').upsert({ ...n, user_id: uid });
    busy.current = false;
    if (error) {
      latest.current ??= n;
      if (alive.current) { setState('failed'); timer.current = window.setTimeout(flush, 8000); }
      return;
    }
    if (latest.current) return void flush();
    localStorage.removeItem(k);
    if (alive.current) setState('saved');
    void qc.invalidateQueries({ queryKey: ['notes', uid] });
  }, [uid, qc]);
  const change = useCallback((n: NoteDraft) => {
    latest.current = n;
    try { localStorage.setItem(prefix(uid) + n.id, JSON.stringify({ ...n, user_id: uid })); } catch { /* storage full */ }
    clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, 900);
  }, [uid, flush]);
  const forget = useCallback((id: string) => { latest.current = null; clearTimeout(timer.current); localStorage.removeItem(prefix(uid) + id); }, [uid]);
  useEffect(() => {
    alive.current = true;
    const hide = () => { if (document.visibilityState === 'hidden') void flush(); };
    window.addEventListener('online', flush); document.addEventListener('visibilitychange', hide);
    return () => { alive.current = false; window.removeEventListener('online', flush); document.removeEventListener('visibilitychange', hide); void flush(); };
  }, [flush]);
  return { state, change, flush, forget };
}
export function SaveState({ state }: { state: State }) {
  const { t } = useI18n();
  return <span role="status" className="flex min-h-6 items-center gap-1.5 text-sm text-soft">
    {state === 'saving' && <><LoaderCircle className="size-4 animate-spin" aria-hidden />{t('saving')}</>}{state === 'saved' && <><Check className="size-4 text-green" aria-hidden />{t('saved')}</>}{state === 'failed' && <><CloudOff className="size-4" aria-hidden />{t('notSaved')}</>}</span>;
}

/** One of the writing boxes on the lesson page. */
export function LessonNote({ day, book, kind, label, notes }: { day: number; book: string; kind: Kind; label: string; notes: Note[] }) {
  const found = notes.find((n) => n.day === day && n.kind === kind);
  const [id] = useState(() => found?.id ?? crypto.randomUUID());
  const [body, setBody] = useState(found?.body ?? '');
  const { state, change } = useAutosave();
  return <div><div className="flex items-center justify-between gap-2"><label className="label" htmlFor={id}>{label}</label><SaveState state={state} /></div>
    <textarea id={id} className="field" rows={4} maxLength={20000} value={body} onChange={(e) => { setBody(e.target.value); change({ id, kind, day, book_id: book, title: found?.title ?? '', body: e.target.value, answered_at: found?.answered_at ?? null }); }} /></div>;
}
