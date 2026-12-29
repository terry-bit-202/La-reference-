import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Check, CircleCheck, CircleX, MessageCircleQuestion, Pause, Play } from 'lucide-react';
import { useJourney, useLesson, type Journey, type LessonContent, type LessonRow, type Progress, type QuizQ } from '../lib/data';
import { useSession } from '../lib/session';
import { useI18n, type Key } from '../lib/i18n';
import { showRef } from '../lib/bible';
import { clock } from '../lib/dates';
import { db, ok } from '../lib/supabase';
import { errorKey, Loading, Problem, useToast } from '../components/ui';
import { Passage, VerseQuote } from '../components/Scripture';
import { LessonNote, useNotes } from '../components/Notes';

export const LESSON_SECONDS = 1800;
const STEPS: [Key, number][] = [['l.read', 5], ['l.understand', 10], ['l.learn', 5], ['l.reflect', 5], ['l.quiz', 5]];

/** Counts study time, saves it every 20 seconds and whenever the page is left, and pauses while the page is hidden. */
function useLessonTimer(day: number, step: number, start: number, onSaved: (r: Progress) => void) {
  // Seconds not yet confirmed by the server are also kept on the device, so closing the page loses nothing.
  const { session } = useSession(), key = `bj-time-${session!.user.id}-${day}`, [kept] = useState(() => Number(localStorage.getItem(key)) || 0);
  const [spent, setSpent] = useState(start + kept), [paused, setPaused] = useState(false);
  const unsaved = useRef(kept), stepRef = useRef(step), saved = useRef(onSaved);
  stepRef.current = step; saved.current = onSaved;
  const save = useCallback(async () => {
    const s = Math.min(Math.round(unsaved.current), 300); unsaved.current -= s;
    try { saved.current(await ok(db.rpc('save_lesson', { p_day: day, p_step: stepRef.current, p_seconds: s })) as Progress); if (unsaved.current > 1) localStorage.setItem(key, String(unsaved.current)); else localStorage.removeItem(key); } catch { unsaved.current += s; }
  }, [day, key]);
  useEffect(() => { void save(); }, [step, save]);
  useEffect(() => {
    if (paused) { void save(); return; }
    let last = performance.now();
    const tick = setInterval(() => { const now = performance.now(), d = (now - last) / 1000; last = now; if (document.visibilityState === 'visible' && d < 5) { unsaved.current += d; localStorage.setItem(key, String(unsaved.current)); setSpent((x) => x + d); } }, 1000);
    const sync = setInterval(save, 20000), hide = () => { if (document.visibilityState === 'hidden') void save(); };
    document.addEventListener('visibilitychange', hide);
    return () => { clearInterval(tick); clearInterval(sync); document.removeEventListener('visibilitychange', hide); };
  }, [paused, save, key]);
  useEffect(() => () => { void save(); }, [save]);
  return { left: LESSON_SECONDS - spent, paused, setPaused, save };
}

export function Quiz({ quiz, lang, onScore }: { quiz: QuizQ[]; lang: string; onScore: (pct: number | null) => void }) {
  const { t } = useI18n(), [ans, setAns] = useState<Record<number, number | boolean>>({}), [shown, setShown] = useState(false), toast = useToast();
  const right = quiz.filter((q, i) => ans[i] === q.answer).length;
  const check = () => { if (Object.keys(ans).length < quiz.length) return toast(t('l.answerAll')); setShown(true); onScore(Math.round((right / quiz.length) * 100)); };
  return <div className="space-y-6" >{quiz.map((q, i) => {
    const opts: [number | boolean, string][] = q.type === 'tf' ? [[true, t('x.true')], [false, t('x.false')]] : q.options!.map((o, n) => [n, o]);
    return <fieldset key={i} lang={lang} dir="auto"><legend className="mb-3 text-lg font-semibold">{i + 1}. {q.q}</legend><div className="grid gap-2">{opts.map(([v, label]) => {
      const on = ans[i] === v, good = shown && v === q.answer, bad = shown && on && !good;
      return <label key={String(v)} className={`flex min-h-12 items-center gap-3 rounded-xl border px-4 py-2 ${good ? 'border-green bg-leaf' : bad ? 'border-bad' : on ? 'border-gold bg-sunk' : 'border-line'} ${shown ? '' : 'cursor-pointer hover:bg-sunk'}`}><input type="radio" className="size-4.5 shrink-0 accent-[#1f4a38]" name={`q${i}`} checked={on} disabled={shown} onChange={() => setAns({ ...ans, [i]: v })} />{label}{good && <CircleCheck className="ms-auto size-5 shrink-0 text-green" aria-hidden />}{bad && <CircleX className="ms-auto size-5 shrink-0 text-bad" aria-hidden />}</label>; })}</div>
      {shown && <p className="mt-2 text-soft"><strong className="text-ink">{t(ans[i] === q.answer ? 'l.right' : 'l.wrong')}.</strong> {q.why}</p>}</fieldset>; })}
    {shown ? <div className="flex flex-wrap items-center gap-4"><p role="status" className="font-semibold">{t('l.score', { a: right, b: quiz.length })}</p><button className="btn-text" onClick={() => { setAns({}); setShown(false); onScore(null); }}>{t('l.again')}</button></div> : <button className="btn-line" onClick={check}>{t('l.check')}</button>}</div>;
}

function List({ items, lang }: { items: string[]; lang: string }) {
  return <ul className="space-y-3" lang={lang} dir="auto">{items.map((x, i) => <li key={i} className="read flex gap-3"><Check className="mt-1.5 size-5 shrink-0 text-gold-ink" aria-hidden /><span>{x}</span></li>)}</ul>;
}

function Body({ j, row, c, day }: { j: Journey; row: LessonRow; c: LessonContent; day: number }) {
  const { t, lang } = useI18n(), nav = useNavigate(), toast = useToast(), qc = useQueryClient(), { session } = useSession();
  const [review] = useState(() => !!j.rows.get(day)?.completed_at), first = j.rows.get(day);
  const [step, setStep] = useState(review ? 0 : Math.min(first?.step ?? 0, 4)), [score, setScore] = useState<number | null>(null), [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ exams: string[]; achievements: string[] } | null>(null);
  const key = useMemo(() => ['progress', session!.user.id], [session]);
  const onSaved = useCallback((r: Progress) => qc.setQueryData<Progress[]>(key, (o) => (o ? [...o.filter((x) => x.day !== r.day), r].sort((a, b) => a.day - b.day) : o)), [qc, key]);
  const timer = useLessonTimer(day, step, review ? 0 : first?.seconds_spent ?? 0, onSaved), notes = useNotes(), top = useRef<HTMLHeadingElement>(null);
  const said = useRef(new Set<number>()), startLeft = useRef(timer.left);
  useEffect(() => { for (const [at, k] of [[300, 't.nearly'], [60, 't.last'], [0, 't.over']] as [number, Key][]) if (timer.left <= at && startLeft.current > at && !said.current.has(at)) { said.current.add(at); toast(t(k)); } }, [timer.left, toast, t]);
  const go = (s: number) => { setStep(s); window.scrollTo(0, 0); top.current?.focus({ preventScroll: true }); };
  const minutes = Math.ceil(timer.left / 60);
  const finish = async () => {
    if (score == null) return toast(t('l.answerAll'));
    setBusy(true);
    try {
      await timer.save();
      const r = await ok(db.rpc('complete_lesson', { p_day: day, p_score: score })) as { exams: string[]; achievements: string[] };
      await qc.invalidateQueries({ queryKey: key }); void qc.invalidateQueries({ queryKey: ['achievements'] });
      r.achievements.forEach((a) => toast(t('a.new', { name: t(`a.${a}` as Key) })));
      setResult(r); window.scrollTo(0, 0);
    } catch (e) { toast(t(errorKey(e))); } finally { setBusy(false); }
  };
  if (result) return <div className="mx-auto max-w-xl px-4 py-14 text-center"><span className="mx-auto grid size-20 place-items-center rounded-full bg-leaf"><Check className="size-10 text-green" aria-hidden /></span><h1 className="mt-6 text-3xl">{t('l.finished')}</h1><p className="mt-2 text-soft">{t('l.finishedSub')}</p>
    <div className="card my-7 text-start"><VerseQuote r={row.key_verses[0]} /></div>
    <div className="grid gap-3">{result.exams.length ? <button className="btn-main" onClick={() => nav(`/exam/${result.exams[0]}`)}>{t('l.toExam')}</button> : day < 180 && j.lessonOpen(day + 1) && <Link className="btn-line" to={`/lesson/${day + 1}`}>{t('l.nextDay')}</Link>}<Link className={result.exams.length ? 'btn-line' : 'btn-main'} to="/">{t('l.toDash')}</Link></div></div>;
  return <div className="mx-auto max-w-3xl px-4 pb-10 sm:px-6">
    <div className="sticky top-0 z-10 -mx-4 bg-page/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6"><div className="flex items-center justify-between gap-3"><p className="min-w-0 truncate font-semibold">{t('l.day', { n: day })} <span className="font-normal text-soft">{row.readings.map((r) => showRef(r, lang)).join('; ')}</span></p>
      <div className="flex shrink-0 items-center gap-1"><span role="timer" aria-label={t('t.label')} dir="ltr" className={`text-xl font-semibold tabular-nums ${timer.left < 300 ? 'text-gold-ink' : ''}`}>{clock(timer.left)}</span><button className="grid size-11 place-items-center rounded-lg hover:bg-sunk" aria-label={t(timer.paused ? 't.resume' : 't.pause')} onClick={() => timer.setPaused(!timer.paused)}>{timer.paused ? <Play className="size-5 rtl:rotate-180" /> : <Pause className="size-5" />}</button></div></div>
      <ol className="mt-1 grid grid-cols-5 gap-1.5">{STEPS.map(([k, min], i) => <li key={k}><button onClick={() => go(i)} aria-current={i === step ? 'step' : undefined} className="w-full pb-1 pt-1.5 text-start"><span className={`block h-1.5 rounded-full ${i < step ? 'bg-green' : i === step ? 'bg-gold' : 'bg-line'}`} /><span className={`mt-1 hidden truncate text-sm sm:block ${i === step ? 'font-semibold' : 'text-soft'}`}>{t(k)} · {t('time.m', { n: min })}</span><span className="sr-only sm:hidden">{t(k)}</span></button></li>)}</ol>
      <p className="text-sm text-soft" >{timer.paused ? t('t.paused') : timer.left > 0 ? t('t.left', { n: minutes }) : t('t.over')}</p></div>
    {review && <p className="mt-3 rounded-xl bg-leaf px-4 py-2.5">{t('l.review')}</p>}{c.lang !== lang && <p className="mt-3 rounded-xl bg-sunk px-4 py-2.5 text-soft">{t('l.english')}</p>}
    <h1 ref={top} tabIndex={-1} className="mt-6 text-3xl outline-none sm:text-4xl" lang={c.lang} dir="auto">{c.title}</h1>
    <div className="mt-6 space-y-9">
      {step === 0 && <section><h2 className="text-2xl">{t('l.readTitle')}: {row.passage.split(';').map((r) => showRef(r, lang)).join('; ')}</h2><p className="mb-5 mt-1 text-soft">{t('l.readSub')}</p><Passage refs={row.passage} />
        <div className="mt-7 border-t border-line pt-4"><h3 className="mb-1 text-lg">{t('l.more')}</h3><p className="flex flex-wrap gap-x-4">{row.readings.map((r) => { const [b, ch] = r.split(' '); return <Link key={r} className="btn-text" to={`/bible/${b}/${ch.split('-')[0]}`}>{showRef(r, lang)}</Link>; })}</p></div></section>}
      {step === 1 && <><section lang={c.lang} dir="auto"><h2 className="mb-3 text-2xl" lang={lang}>{t('l.intro')}</h2><p className="read max-w-[65ch]">{c.intro}</p></section><section lang={c.lang} dir="auto"><h2 className="mb-3 text-2xl" lang={lang}>{t('l.explain')}</h2><div className="read max-w-[65ch] space-y-4">{c.explanation.split('\n\n').map((p, i) => <p key={i}>{p}</p>)}</div></section>
        <Link className="btn-text" to={`/companion?day=${day}`}><MessageCircleQuestion className="size-5" aria-hidden />{t('l.askAbout')}</Link></>}
      {step === 2 && <><section><h2 className="mb-4 text-2xl">{t('l.principles')}</h2><List items={c.principles} lang={c.lang} /></section><section><h2 className="mb-4 text-2xl">{t('l.keyVerses')}</h2><div className="grid gap-4">{row.key_verses.map((r) => <div key={r} className="card"><VerseQuote r={r} /></div>)}</div></section></>}
      {step === 3 && <><section><h2 className="mb-4 text-2xl">{t('l.apply')}</h2><List items={c.applications} lang={c.lang} /></section><section><h2 className="mb-4 text-2xl">{t('l.questions')}</h2><ol className="read list-decimal space-y-3 ps-6 marker:text-gold-ink" lang={c.lang} dir="auto">{c.reflections.map((x, i) => <li key={i}>{x}</li>)}</ol></section>
        <section className="card space-y-5"><h2 className="text-2xl">{t('l.myNotes')}</h2>{notes.isPending ? <Loading /> : (['learned', 'question', 'prayer'] as const).map((k) => <LessonNote key={k} day={day} book={row.book_ids[0]} kind={k} notes={notes.data ?? []} label={t(k === 'learned' ? 'l.learned' : k === 'question' ? 'l.question' : 'l.myPrayer')} />)}</section></>}
      {step === 4 && <><section><h2 className="mb-5 text-2xl">{t('l.checkTitle')}</h2><Quiz quiz={c.quiz} lang={c.lang} onScore={setScore} /></section><section className="rounded-box bg-leaf p-6" lang={c.lang} dir="auto"><h2 className="mb-3 text-2xl" lang={lang}>{t('l.prayer')}</h2><p className="read">{c.prayer}</p></section></>}
    </div>
    <div className="mt-10 flex justify-between gap-3">{step > 0 ? <button className="btn-line" onClick={() => go(step - 1)}><ArrowLeft className="size-5 rtl:rotate-180" aria-hidden />{t('back')}</button> : <Link className="btn-line" to="/">{t('l.toDash')}</Link>}{step < 4 ? <button className="btn-main" onClick={() => go(step + 1)}>{t('next')}: {t(STEPS[step + 1][0])}<ArrowRight className="size-5 rtl:rotate-180" aria-hidden /></button> : <button className="btn-main" aria-disabled={score == null} disabled={busy} onClick={finish}>{t('l.finish')}</button>}</div>
  </div>;
}

export default function Lesson() {
  const day = Number(useParams().day), { data: j, error, refetch } = useJourney(), c = useLesson(day), { t } = useI18n();
  useEffect(() => { if (c.data) document.title = `${c.data.title} | Bible Journey`; }, [c.data]);
  if (error || c.error) return <Problem error={error ?? c.error} retry={() => { refetch(); void c.refetch(); }} />;
  if (!j || c.isPending) return <Loading />;
  const row = j.lessons.find((l) => l.day === day);
  if (!row || !c.data) return <Problem error={new Error('missing')} />;
  if (!j.lessonOpen(day)) return <div className="card mx-auto my-12 max-w-md text-center"><p>{t('j.locked')}</p><Link className="btn-main mt-5" to="/">{t('home')}</Link></div>;
  return <Body key={day} j={j} row={row} c={c.data} day={day} />;
}
