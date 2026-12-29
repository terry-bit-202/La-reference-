import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Award, CircleCheck, CircleX, RotateCcw } from 'lucide-react';
import { useJourney, type ExamResult } from '../lib/data';
import { useSession } from '../lib/session';
import { useI18n, type Key } from '../lib/i18n';
import { bookName } from '../i18n/books';
import { db, ok } from '../lib/supabase';
import { errorKey, Loading, Page, Problem, useToast } from '../components/ui';

interface Q { id: string; type: 'mc' | 'tf' | 'short'; cat: string; q: string; options?: string[] }
interface Paper { book: string; lang: string; questions: Q[] }
type Answers = Record<string, number | boolean | string>;
const shuffle = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [b[i], b[k]] = [b[k], b[i]]; } return b; };

export function Answered({ r, lang }: { r: ExamResult; lang: string }) {
  const { t } = useI18n(), say = (v: unknown) => (v == null || v === '' ? t('x.none') : r.type === 'mc' ? r.options?.[v as number] : r.type === 'tf' ? t(v ? 'x.true' : 'x.false') : String(v));
  return <li className="card"><p className="mb-1 text-sm font-semibold text-soft">{t(`cat.${r.cat}` as Key)}</p><p className="flex gap-3 text-lg font-semibold">{r.correct ? <CircleCheck className="mt-1 size-5 shrink-0 text-green" aria-label={t('l.right')} /> : <CircleX className="mt-1 size-5 shrink-0 text-bad" aria-label={t('l.wrong')} />}<span lang={lang} dir="auto">{r.q}</span></p>
    <dl className="mt-3 space-y-2 ps-8">{(!r.correct || r.type === 'short') && <div><dt className="text-sm text-soft">{t('x.yours')}</dt><dd dir="auto">{say(r.given)}</dd></div>}<div><dt className="text-sm text-soft">{t(r.type === 'short' ? 'x.model' : 'x.right')}</dt><dd className="font-medium" lang={lang} dir="auto">{say(r.answer)}</dd></div></dl><p className="mt-3 ps-8 text-soft" lang={lang} dir="auto">{r.why}</p></li>;
}

export default function Exam() {
  const book = useParams().book!, { data: j, error, refetch } = useJourney(), { t, lang } = useI18n(), { session } = useSession(), qc = useQueryClient(), toast = useToast();
  const [ans, setAns] = useState<Answers>({}), [round, setRound] = useState(0), [started, setStarted] = useState(false);
  const open = !!j?.daysOf[book] && j.examOpen(book);
  const paper = useQuery({ queryKey: ['paper', book, lang], enabled: open, staleTime: 3600000, queryFn: async () => ok(db.rpc('get_exam', { p_book: book, p_lang: lang })) as Promise<Paper> });
  // Answers are listed in a new order on every attempt.
  const order = useMemo(() => Object.fromEntries((paper.data?.questions ?? []).map((q) => [q.id, shuffle((q.options ?? []).map((_, i) => i))])), [paper.data, round]); // eslint-disable-line react-hooks/exhaustive-deps
  const send = useMutation({
    mutationFn: async () => ok(db.rpc('submit_exam', { p_book: book, p_lang: paper.data!.lang, p_answers: ans })) as Promise<{ score: number; passed: boolean; results: ExamResult[]; achievements: string[] }>,
    onSuccess: async (r) => { window.scrollTo(0, 0); r.achievements.forEach((a) => toast(t('a.new', { name: t(`a.${a}` as Key) }))); void qc.invalidateQueries({ queryKey: ['achievements'] }); void qc.invalidateQueries({ queryKey: ['certificate'] }); await qc.invalidateQueries({ queryKey: ['attempts', session!.user.id] }); },
    onError: (e) => toast(t(errorKey(e))),
  });
  const name = bookName(book, lang), title = t('x.title', { book: name });
  if (error || paper.error) return <Problem error={error ?? paper.error} retry={() => { refetch(); void paper.refetch(); }} />;
  if (!j) return <Loading />;
  if (!open) return <Page title={title}><p>{t('x.locked')}</p><Link className="btn-main mt-5" to="/journey">{t('nav.journey')}</Link></Page>;
  if (!paper.data) return <Loading />;
  const qs = paper.data.questions, blank = qs.filter((q) => ans[q.id] === undefined || ans[q.id] === '').length, r = send.data;
  if (r) { const wrong = r.results.filter((x) => !x.correct), good = r.results.filter((x) => x.correct);
    return <Page title={title}><section className={`rounded-box p-7 text-center ${r.passed ? 'bg-[#1f4a38] text-[#fbf7ec]' : 'bg-sunk'}`} role="status">{r.passed && <Award className="mx-auto mb-2 size-10 text-[#e4c376]" aria-hidden />}<p className="text-sm">{t('x.score')}</p><p className="font-(family-name:--font-read) text-6xl font-semibold">{r.score}%</p><h2 className="mt-3 text-2xl">{t(r.passed ? 'x.passed' : 'x.failed')}</h2><p className="mx-auto mt-1 max-w-[50ch]">{t(r.passed ? 'x.passedSub' : 'x.failedSub')}</p></section>
      <div className="my-6 flex flex-wrap gap-3">{r.passed ? <Link className="btn-main" to="/">{t('l.toDash')}</Link> : <Link className="btn-main" to={`/bible/${book}`}>{t('x.reviewLessons')}</Link>}<button className="btn-line" onClick={() => { setAns({}); setRound(round + 1); send.reset(); setStarted(true); window.scrollTo(0, 0); }}><RotateCcw className="size-5" aria-hidden />{t('x.retake')}</button></div>
      <h2 className="mb-3 text-2xl">{t('x.toReview')}</h2>{wrong.length ? <ul className="space-y-3">{wrong.map((x) => <Answered key={x.id} r={x} lang={paper.data.lang} />)}</ul> : <p>{t('x.allRight')}</p>}
      {good.length > 0 && <details className="mt-7" ><summary className="min-h-11 text-xl font-semibold">{t('x.correctOnes')} ({good.length})</summary><ul className="mt-3 space-y-3">{good.map((x) => <Answered key={x.id} r={x} lang={paper.data.lang} />)}</ul></details>}</Page>; }
  if (!started) return <Page title={title}><div className="card max-w-xl"><p className="read">{t('x.intro', { n: qs.length })}</p>{paper.data.lang !== lang && <p className="mt-3 rounded-xl bg-sunk px-4 py-3">{t('x.english')}</p>}{j.best.has(book) && <p className="mt-3 font-semibold">{t('x.best')}: {j.best.get(book)}%</p>}<button className="btn-main mt-6" onClick={() => setStarted(true)}>{t('x.begin')}</button></div></Page>;
  return <Page title={title}><form onSubmit={(e) => { e.preventDefault(); if (blank && !confirm(`${t('x.unanswered', { n: blank })} ${t('x.submit')}?`)) return; send.mutate(); }}><ol className="space-y-5">{qs.map((q, i) => <li key={q.id} className="card"><p className="mb-1 text-sm font-semibold text-soft">{t(`cat.${q.cat}` as Key)}</p>
    {q.type === 'short' ? <><label htmlFor={q.id} className="mb-3 block text-lg font-semibold" lang={paper.data.lang} dir="auto">{i + 1}. {q.q}</label><textarea id={q.id} rows={3} maxLength={1000} className="field" placeholder={t('x.write')} value={(ans[q.id] as string) ?? ''} onChange={(e) => setAns({ ...ans, [q.id]: e.target.value })} /><p className="mt-1.5 text-sm text-soft">{t('x.shortNote')}</p></>
      : <fieldset lang={paper.data.lang} dir="auto"><legend className="mb-3 text-lg font-semibold">{i + 1}. {q.q}</legend><div className="grid gap-2">{(q.type === 'tf' ? [[true, t('x.true')], [false, t('x.false')]] as [boolean, string][] : order[q.id].map((n) => [n, q.options![n]] as [number, string])).map(([v, label]) => <label key={String(v)} className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-4 py-2 hover:bg-sunk ${ans[q.id] === v ? 'border-gold bg-sunk' : 'border-line'}`}><input type="radio" name={q.id} className="size-4.5 shrink-0 accent-[#1f4a38]" checked={ans[q.id] === v} onChange={() => setAns({ ...ans, [q.id]: v })} />{label}</label>)}</div></fieldset>}</li>)}</ol>
    <div className="mt-6 flex flex-wrap items-center gap-4"><button className="btn-main" disabled={send.isPending}>{t('x.submit')}</button>{blank > 0 && <p className="text-soft">{t('x.unanswered', { n: blank })}</p>}</div></form></Page>;
}
