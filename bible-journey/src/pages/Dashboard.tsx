import { useQuery } from '@tanstack/react-query';
import { Award, CalendarClock, ChevronRight, Flame, GraduationCap, MessageCircleQuestion, NotebookPen, Play } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useProfile, useSession } from '../lib/session';
import { useJourney, type Journey } from '../lib/data';
import { locale, useI18n, type Key } from '../lib/i18n';
import { bookName } from '../i18n/books';
import { diffDays, nextStudy, showDate, showTime, TOTAL } from '../lib/dates';
import { showRef } from '../lib/bible';
import { db, ok } from '../lib/supabase';
import { Bar, errorKey, Loading, Problem, useToast } from '../components/ui';
import { Shelf } from '../components/Shelf';
import { Ticker, useDuration, useNow } from '../components/Countdown';
import { VerseQuote } from '../components/Scripture';

function NextStudy({ j }: { j: Journey }) {
  const p = useProfile(), { t, lang } = useI18n(), now = useNow(15000), dur = useDuration(), n = nextStudy(p, j.doneToday, now);
  return <section className="card flex flex-col justify-between gap-3"><div className="flex items-center gap-2 font-semibold text-soft"><CalendarClock className="size-5 text-gold-ink" aria-hidden /><h2 className="font-sans! text-base">{t('dash.nextStudy')}</h2></div>
    {n.isNow ? <p className="font-(family-name:--font-read) text-2xl font-semibold">{t('dash.now')}</p> : <><Ticker to={n.at} /><p>{t('dash.startsIn', { time: dur(n.at - now) })}</p></>}
    <Link to="/settings" className="text-soft underline decoration-line underline-offset-4">{showDate(n.date, locale(lang))}, {showTime(p.study_time, locale(lang))}</Link></section>;
}
function DailyVerse({ today }: { today: string }) {
  const { t } = useI18n();
  const q = useQuery({ queryKey: ['daily'], staleTime: 3600000, queryFn: async () => ok(db.from('daily_verses').select('ref').eq('active', true).order('id')) as Promise<{ ref: string }[]> });
  if (!q.data?.length) return null;
  return <section className="card"><h2 className="mb-3 font-sans! text-base font-semibold text-soft">{t('dash.verse')}</h2><VerseQuote big r={q.data[diffDays(today, '2026-01-01') % q.data.length].ref} /></section>;
}
export default function Dashboard() {
  const p = useProfile(), { update } = useSession(), { t, lang } = useI18n(), { data: j, error, refetch } = useJourney(), toast = useToast();
  if (error) return <Problem error={error} retry={refetch} />;
  if (!j) return <Loading />;
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: p.timezone }).format(Date.now()));
  const hello: Key = hour < 12 ? 'dash.morning' : hour < 18 ? 'dash.afternoon' : 'dash.evening';
  const n = j.next, day = n.type === 'lesson' ? n.day : Math.min(j.done, TOTAL), lesson = j.lessons[day - 1];
  const scores = [...j.best.values()], avg = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
  const shift = () => update({ plan_day: n.type === 'lesson' ? n.day : Math.min(j.done + 1, TOTAL), plan_date: j.today }).catch((e) => toast(t(errorKey(e))));
  return <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 lg:py-9">
    <h1 className="text-3xl sm:text-4xl">{t(hello, { name: p.display_name })}</h1>
    <p className="mt-1.5 text-soft">{t(`enc.${(((diffDays(j.today, '2026-01-01') % 7) + 7) % 7) + 1}` as Key)}</p>
    <div className="mt-6 grid gap-4 lg:grid-cols-[1.7fr_1fr]">
      <section className="flex flex-col rounded-box bg-[#1f4a38] p-6 text-[#fbf7ec] sm:p-8">
        {n.type === 'lesson' && lesson && <><p className="font-semibold text-[#e4c376]">{t('dash.dayOf', { n: n.day })}</p><p className="mt-1 text-[#dfe8dc]">{t(j.doneToday ? 'dash.doneToday' : 'dash.todayLesson')}</p>
          <h2 className="mt-3 text-3xl sm:text-4xl">{j.title.get(n.day)}</h2><p className="mt-2 mb-6 text-lg text-[#dfe8dc]">{lesson.readings.map((r) => showRef(r, lang)).join('; ')}</p>
          <Link to={`/lesson/${n.day}`} className="btn mt-auto w-full bg-[#e4c376] text-lg text-[#18243a] hover:brightness-105 sm:w-fit sm:px-8"><Play className="size-5 rtl:rotate-180" aria-hidden />{t(j.rows.get(n.day)?.seconds_spent ? 'dash.continue' : j.doneToday ? 'dash.goAhead' : 'dash.start')}</Link></>}
        {n.type === 'exam' && <><p className="flex items-center gap-2 font-semibold text-[#e4c376]"><GraduationCap className="size-5" aria-hidden />{t('dash.dayOf', { n: day })}</p><h2 className="mt-3 text-3xl sm:text-4xl">{t('dash.examReady', { book: bookName(n.book, lang) })}</h2><p className="mt-3 mb-6 max-w-[50ch] text-lg text-[#dfe8dc]">{t('dash.examSub')}</p><Link to={`/exam/${n.book}`} className="btn mt-auto w-full bg-[#e4c376] text-lg text-[#18243a] sm:w-fit sm:px-8">{t('dash.takeExam')}</Link></>}
        {n.type === 'finished' && <><Award className="size-10 text-[#e4c376]" aria-hidden /><h2 className="mt-3 text-3xl">{t('dash.finished')}</h2><Link to="/certificate" className="btn mt-6 bg-[#e4c376] text-lg text-[#18243a] sm:w-fit">{t('dash.certificate')}</Link></>}
      </section>
      {n.type !== 'finished' ? <NextStudy j={j} /> : <DailyVerse today={j.today} />}
    </div>
    {j.behind > 1 && n.type !== 'finished' && <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-box bg-leaf px-5 py-3"><p className="max-w-[60ch]">{t('dash.behind', { n: j.behind })}</p><button className="btn-line" onClick={shift}>{t('dash.shift')}</button></div>}
    <section className="card mt-4"><div className="mb-3 flex flex-wrap items-baseline justify-between gap-2"><h2 className="text-xl">{t('dash.journey')}</h2><p className="font-semibold">{t('dash.complete', { n: j.percent })}</p></div>
      <Bar value={j.percent} label={t('dash.journey')} /><div className="mt-6"><Shelf j={j} /></div>
      <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-line pt-5 sm:grid-cols-5">
        {([['dash.done', j.done], ['dash.left', TOTAL - j.done], ['dash.book', bookName(j.currentBook, lang)], ['dash.streak', j.streak], ['dash.examAvg', avg == null ? '–' : `${avg}%`]] as [Key, string | number][]).map(([k, v]) => <div key={k}><dt className="text-sm text-soft">{t(k)}</dt><dd className="mt-0.5 flex items-center gap-1.5 text-xl font-semibold">{k === 'dash.streak' && j.streak > 0 && <Flame className="size-5 text-gold-ink" aria-hidden />}{v}</dd></div>)}</dl></section>
    <div className="mt-4 grid gap-4 lg:grid-cols-[1.7fr_1fr]">{n.type !== 'finished' && <DailyVerse today={j.today} />}
      <nav className="grid content-start gap-3">{([['/notebook', NotebookPen, 'dash.notes'], ['/companion', MessageCircleQuestion, 'dash.ask'], ['/progress', GraduationCap, 'x.history']] as const).map(([to, I, k]) => <Link key={to} to={to} className="flex min-h-14 items-center gap-3 rounded-box border border-line bg-card px-5 font-semibold hover:bg-sunk"><I className="size-5 text-green" aria-hidden />{t(k)}<ChevronRight className="ms-auto size-5 text-soft rtl:rotate-180" aria-hidden /></Link>)}</nav></div>
  </div>;
}
