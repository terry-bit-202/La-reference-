import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Award, BookCheck, CalendarCheck, Crown, Download, Footprints, GraduationCap, Landmark, Printer, Sparkles, Sun } from 'lucide-react';
import { useAttempts, useJourney, type ExamResult } from '../lib/data';
import { useProfile, useSession } from '../lib/session';
import { locale, useI18n, type Key } from '../lib/i18n';
import { BOOK_IDS, bookName } from '../i18n/books';
import { addDays, showDate, todayIn, TOTAL, weekday } from '../lib/dates';
import { db, ok } from '../lib/supabase';
import { Bar, Dialog, Loading, Page, Problem } from '../components/ui';
import { useDuration } from '../components/Countdown';
import { Answered } from './Exam';

const BADGES = [['first_lesson', Footprints], ['seven_days', CalendarCheck], ['thirty', Sun], ['ninety', Landmark], ['first_exam', GraduationCap], ['old_testament', BookCheck], ['new_testament', Sparkles], ['journey', Crown]] as const;

function PastExam({ id, onClose }: { id: string; onClose: () => void }) {
  const q = useQuery({ queryKey: ['attempt', id], staleTime: Infinity, queryFn: async () => ok(db.from('exam_attempts').select('results, lang, book_id, score').eq('id', id).single()) as Promise<{ results: ExamResult[]; lang: string; book_id: string; score: number }> }), { t, lang } = useI18n();
  return <Dialog title={q.data ? `${bookName(q.data.book_id, lang)}: ${q.data.score}%` : t('x.history')} onClose={onClose}>{q.error ? <Problem error={q.error} /> : !q.data ? <Loading /> : <ul className="space-y-3">{[...q.data.results].sort((a, b) => Number(a.correct) - Number(b.correct)).map((r) => <Answered key={r.id} r={r} lang={q.data.lang} />)}</ul>}</Dialog>;
}
export default function ProgressPage() {
  const { t, lang } = useI18n(), p = useProfile(), { session } = useSession(), { data: j, error, refetch } = useJourney(), at = useAttempts(), dur = useDuration(), [show, setShow] = useState<string | null>(null);
  const today = todayIn(p.timezone), from = addDays(today, -((weekday(today) + 6) % 7)), week = Array.from({ length: 7 }, (_, i) => addDays(from, i));
  const time = useQuery({ queryKey: ['time', from], queryFn: async () => ok(db.from('study_time').select('on_date, seconds').gte('on_date', from)) as Promise<{ on_date: string; seconds: number }[]> });
  const ach = useQuery({ queryKey: ['achievements', session!.user.id], queryFn: async () => ok(db.from('achievements').select('key, earned_at')) as Promise<{ key: string; earned_at: string }[]> });
  if (error) return <Problem error={error} retry={refetch} />;
  if (!j) return <Loading />;
  const secs = (d: string) => time.data?.find((x) => x.on_date === d)?.seconds ?? 0, total = week.reduce((a, d) => a + secs(d), 0), max = Math.max(1800, ...week.map(secs));
  const lessons = [...j.rows.values()].filter((r) => r.completed_on && r.completed_on >= from).length, inWeek = (at.data ?? []).filter((a) => a.created_at.slice(0, 10) >= from);
  const d = (iso: string) => new Intl.DateTimeFormat(locale(lang), { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso));
  return <Page title={t('p.title')}>
    <section className="card"><div className="mb-2 flex justify-between font-semibold"><h2 className="font-sans! text-base">{t('p.overall')}</h2><span>{j.done}/{TOTAL}</span></div><Bar value={j.percent} label={t('p.overall')} /></section>
    <section className="card mt-4"><h2 className="text-xl">{t('p.week')}</h2><p className="text-soft">{t('p.weekSub', { a: showDate(week[0], locale(lang), { day: 'numeric', month: 'long' }), b: showDate(week[6], locale(lang), { day: 'numeric', month: 'long' }) })}</p>
      <dl className="mt-4 grid grid-cols-3 gap-3">{([['p.lessons', lessons], ['p.time', dur(Math.floor(total / 60) * 60000)], ['p.exams', inWeek.filter((a) => a.passed).length]] as [Key, string | number][]).map(([k, v]) => <div key={k}><dt className="text-sm text-soft">{t(k)}</dt><dd className="text-2xl font-semibold">{v}</dd></div>)}</dl>
      <ol className="mt-5 grid h-36 grid-cols-7 items-end gap-2" aria-label={t('p.time')}>{week.map((x) => <li key={x} className="flex h-full flex-col items-center justify-end gap-1"><span className="text-xs text-soft">{secs(x) >= 60 ? Math.round(secs(x) / 60) : ''}</span><span className="w-full max-w-10 rounded-t-md bg-green" style={{ height: `${(secs(x) / max) * 70}%`, minHeight: 2 }} aria-label={t('minutes', { n: Math.round(secs(x) / 60) })} role="img" /><span className={`text-xs ${x === today ? 'font-bold' : 'text-soft'}`}>{showDate(x, locale(lang), { weekday: 'short' })}</span></li>)}</ol></section>
    <section className="mt-8"><h2 className="mb-3 text-2xl">{t('p.achievements')}</h2>{ach.isPending ? <Loading /> : <ul className="grid gap-3 sm:grid-cols-2">{BADGES.map(([k, I]) => { const got = ach.data?.find((a) => a.key === k); return <li key={k} className={`flex items-center gap-4 rounded-box border p-4 ${got ? 'border-gold bg-card' : 'border-dashed border-line text-soft'}`}><span className={`grid size-12 shrink-0 place-items-center rounded-full ${got ? 'bg-gold text-[#18243a]' : 'bg-sunk'}`}><I className="size-6" aria-hidden /></span><div><p className={`font-semibold ${got ? 'text-ink' : ''}`}>{t(`a.${k}`)}</p><p className="text-sm">{t(`a.${k}.d`)}</p><p className="text-sm">{got ? t('p.earned', { date: d(got.earned_at) }) : t('p.toCome')}</p></div></li>; })}</ul>}</section>
    <section className="card mt-8"><h2 className="flex items-center gap-2 text-xl"><Award className="size-6 text-gold-ink" aria-hidden />{t('p.certTitle')}</h2>{j.next.type === 'finished' ? <Link className="btn-main mt-4" to="/certificate">{t('dash.certificate')}</Link> : <p className="mt-2 text-soft">{t('p.certLocked')}</p>}</section>
    <section className="mt-8"><h2 className="mb-3 text-2xl">{t('x.history')}</h2>{!at.data?.length ? <p className="text-soft">{t('x.noHistory')}</p> : <ul className="divide-y divide-line rounded-box border border-line bg-card">{BOOK_IDS.filter((b) => at.data.some((a) => a.book_id === b)).map((b) => <li key={b} className="px-4 py-3"><div className="flex items-center justify-between font-semibold"><span>{bookName(b, lang)}</span><span className={j.best.get(b)! >= 70 ? 'text-green' : ''}>{t('x.best')}: {j.best.get(b)}%</span></div><p className="flex flex-wrap gap-x-4 text-sm">{at.data.filter((a) => a.book_id === b).map((a) => <button key={a.id} className="min-h-9 text-soft underline decoration-line underline-offset-4" onClick={() => setShow(a.id)}>{d(a.created_at)}: {a.score}%</button>)}</p></li>)}</ul>}</section>
    {show && <PastExam id={show} onClose={() => setShow(null)} />}</Page>;
}

export function Certificate() {
  const { t, lang, dir } = useI18n(), p = useProfile(), { session } = useSession(), [img, setImg] = useState<string | null>(null);
  const q = useQuery({ queryKey: ['certificate', session!.user.id], queryFn: async () => { const { data, error } = await db.from('certificates').select('code, completed_on, average_score').maybeSingle(); if (error) throw error; return data; } });
  const c = q.data;
  useEffect(() => { if (!c) return; let live = true; void (async () => {
    await Promise.all([document.fonts.load('600 60px "Literata Variable"', p.display_name), document.fonts.load('400 30px "Figtree Variable"'), document.fonts.load('600 60px "Noto Naskh Arabic Variable"', 'شهادة')]);
    const W = 2000, H = 1414, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d')!;
    x.fillStyle = '#fffdf6'; x.fillRect(0, 0, W, H); x.strokeStyle = '#1f4a38'; x.lineWidth = 26; x.strokeRect(50, 50, W - 100, H - 100); x.strokeStyle = '#c9a24a'; x.lineWidth = 5; x.strokeRect(84, 84, W - 168, H - 168);
    const logo = new Image(); logo.src = '/icon.svg'; await logo.decode().catch(() => {}); x.drawImage(logo, W / 2 - 75, 140, 150, 150);
    x.textAlign = 'center'; x.direction = dir;
    const line = (s: string, y: number, size: number, color: string, serif = true, weight = 600) => { x.fillStyle = color; let z = size; do x.font = `${weight} ${z}px ${serif ? '"Literata Variable"' : '"Figtree Variable"'}, "Noto Naskh Arabic Variable", serif`; while (x.measureText(s).width > W - 320 && (z -= 2) > 20); x.fillText(s, W / 2, y); };
    line(t('cert.title'), 420, 92, '#1f4a38'); line(t('cert.sub'), 500, 46, '#7d5c12', true, 400); line(t('cert.given'), 620, 34, '#596173', false, 400); line(p.display_name, 750, 100, '#18243a');
    x.strokeStyle = '#c9a24a'; x.lineWidth = 3; x.beginPath(); x.moveTo(500, 795); x.lineTo(1500, 795); x.stroke();
    line(t('cert.text'), 875, 34, '#18243a', false, 400); line(t('cert.date', { date: showDate(c.completed_on, locale(lang), { day: 'numeric', month: 'long', year: 'numeric' }) }), 975, 36, '#18243a', false); line(`${t('cert.progress')}   ·   ${t('cert.avg', { n: c.average_score })}`, 1035, 32, '#596173', false, 400);
    line(t('app'), 1170, 48, '#1f4a38'); line(t('tagline'), 1225, 30, '#7d5c12', true, 400); line(c.code, 1290, 22, '#596173', false, 400);
    if (live) setImg(cv.toDataURL('image/png'));
  })(); return () => { live = false; }; }, [c, t, lang, dir, p.display_name]);
  if (q.isPending) return <Loading />;
  if (q.error) return <Problem error={q.error} retry={() => q.refetch()} />;
  return <Page title={t('p.certTitle')} wide>{!c ? <p>{t('p.certLocked')}</p> : <><div className="no-print mb-5 flex flex-wrap gap-3">{img && <a className="btn-main" href={img} download="bible-journey-certificate.png"><Download className="size-5" aria-hidden />{t('cert.download')}</a>}<button className="btn-line" onClick={() => print()}><Printer className="size-5" aria-hidden />{t('cert.print')}</button></div>{img ? <img src={img} className="w-full rounded-lg shadow-lg" alt={`${t('cert.title')}. ${t('cert.sub')}. ${p.display_name}. ${t('cert.date', { date: c.completed_on })}`} /> : <Loading />}</>}</Page>;
}
