import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronLeft, ChevronRight, GraduationCap, Lock, Play } from 'lucide-react';
import { useJourney, type Journey } from '../lib/data';
import { locale, useI18n } from '../lib/i18n';
import { BOOK_IDS, bookName } from '../i18n/books';
import { addDays, showDate, TOTAL, weekday } from '../lib/dates';
import { Loading, Page, Problem, Tabs, useToast } from '../components/ui';

const status = (j: Journey, d: number) => (j.rows.get(d)?.completed_at ? 'completed' : j.next.type === 'lesson' && j.next.day === d ? 'current' : j.plan.has(d) && j.plan.get(d)! < j.today ? 'missed' : 'upcoming');
const TONE = { completed: 'bg-green text-on-green border-green', current: 'border-gold border-2 bg-card', missed: 'border-dashed border-gold-ink bg-card', upcoming: 'border-line bg-card text-soft' };

function Books({ j }: { j: Journey }) {
  const { t, lang } = useI18n(), toast = useToast();
  return <div className="space-y-3">{BOOK_IDS.map((b) => {
    const days = j.daysOf[b], best = j.best.get(b), all = days.every((d) => j.rows.get(d)?.completed_at), passed = (best ?? 0) >= 70;
    return <details key={b} open={b === j.currentBook} className="group rounded-box border border-line bg-card">
      <summary className="flex min-h-14 list-none items-center gap-3 px-4 [&::-webkit-details-marker]:hidden"><ChevronRight className="size-5 shrink-0 text-soft transition-transform group-open:rotate-90 rtl:rotate-180 rtl:group-open:rotate-90" aria-hidden /><h2 className="text-lg">{bookName(b, lang)}</h2><span className="ms-auto text-sm text-soft">{days.filter((d) => j.rows.get(d)?.completed_at).length}/{days.length}</span>{passed && <GraduationCap className="size-5 text-gold-ink" aria-label={t('j.passed', { n: best! })} />}</summary>
      <ol className="border-t border-line p-2">{days.map((d) => { const s = status(j, d), open = j.lessonOpen(d);
        const inner = <><span className={`grid size-9 shrink-0 place-items-center rounded-full border text-sm font-semibold ${TONE[s]}`}>{s === 'completed' ? <Check className="size-4" aria-label={t('j.completed')} /> : d}</span><span className="min-w-0"><span className="block font-medium">{j.title.get(d)}</span><span className="text-sm text-soft">{t('l.day', { n: d })}{s !== 'completed' && j.plan.has(d) && <>, {showDate(j.plan.get(d)!, locale(lang), { day: 'numeric', month: 'short' })}</>}</span></span>{!open ? <Lock className="ms-auto size-4 shrink-0 text-soft" aria-hidden /> : s !== 'completed' && <Play className="ms-auto size-5 shrink-0 text-green rtl:rotate-180" aria-hidden />}</>;
        return <li key={d}>{open ? <Link to={`/lesson/${d}`} className="flex min-h-14 items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-sunk">{inner}</Link> : <button aria-disabled className="flex min-h-14 w-full items-center gap-3 rounded-lg px-2 py-1.5 text-start opacity-75" onClick={() => toast(t('j.locked'))}>{inner}</button>}</li>; })}
        <li>{all ? <Link to={`/exam/${b}`} className="flex min-h-14 items-center gap-3 rounded-lg px-2 font-semibold text-green hover:bg-sunk"><GraduationCap className="mx-2 size-5" aria-hidden />{passed ? `${t('j.exam')}. ${t('j.passed', { n: best! })}` : t('dash.takeExam')}</Link> : <p className="flex min-h-12 items-center gap-3 px-2 text-soft"><GraduationCap className="mx-2 size-5" aria-hidden />{t('j.exam')}</p>}</li></ol></details>; })}</div>;
}
function Calendar({ j }: { j: Journey }) {
  const { t, lang } = useI18n(), [m, setM] = useState(j.today.slice(0, 7)), toast = useToast();
  const at = new Map<string, number[]>();
  for (const l of j.lessons) { const d = j.rows.get(l.day)?.completed_on ?? j.plan.get(l.day); if (d) at.set(d, [...(at.get(d) ?? []), l.day]); }
  const first = `${m}-01`, start = addDays(first, -((weekday(first) + 6) % 7)), move = (n: number) => { const [y, mo] = m.split('-').map(Number); setM(new Date(Date.UTC(y, mo - 1 + n, 1)).toISOString().slice(0, 7)); };
  const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i)).filter((_, i, a) => i < 35 || a[35].startsWith(m));
  return <div className="card px-2 sm:px-6"><div className="mb-4 flex items-center justify-between"><button className="grid size-11 place-items-center rounded-lg hover:bg-sunk" onClick={() => move(-1)} aria-label="‹"><ChevronLeft className="size-5 rtl:rotate-180" /></button><h2 className="text-xl">{showDate(first, locale(lang), { month: 'long', year: 'numeric' })}</h2><button className="grid size-11 place-items-center rounded-lg hover:bg-sunk" onClick={() => move(1)} aria-label="›"><ChevronRight className="size-5 rtl:rotate-180" /></button></div>
    <div className="grid grid-cols-7 gap-1 text-center sm:gap-2">{cells.slice(0, 7).map((d) => <span key={d} className="pb-1 text-xs font-semibold text-soft sm:text-sm">{showDate(d, locale(lang), { weekday: 'short' })}</span>)}
      {cells.map((d) => { const ls = at.get(d) ?? [], l = ls[0], s = l ? status(j, l) : null, body = <><span className={`text-xs ${d === j.today ? 'rounded-full bg-gold px-1.5 font-bold text-[#18243a]' : 'opacity-75'}`}>{Number(d.slice(8))}</span>{l && <span className="text-sm font-semibold">{ls.length > 1 ? `${l}–${ls.at(-1)}` : l}</span>}</>;
        const cls = `flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-lg border ${s ? TONE[s] : 'border-transparent text-soft'} ${d.startsWith(m) ? '' : 'opacity-40'}`;
        return l && j.lessonOpen(l) ? <Link key={d} to={`/lesson/${l}`} className={cls} title={j.title.get(l)}>{body}</Link> : l ? <button key={d} className={cls} title={j.title.get(l)} onClick={() => toast(`${j.title.get(l)}. ${t('j.locked')}`)}>{body}</button> : <div key={d} className={cls}>{body}</div>; })}</div>
    <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm" aria-label={t('j.legend')}>{(['completed', 'current', 'upcoming', 'missed'] as const).map((s) => <span key={s} className="flex items-center gap-2"><span className={`size-4 rounded border ${TONE[s]}`} />{t(`j.${s}`)}</span>)}</div>
    {j.plan.get(TOTAL) && !j.rows.get(TOTAL)?.completed_at && <p className="mt-4 text-soft">{t('j.finish', { date: showDate(j.plan.get(TOTAL)!, locale(lang), { day: 'numeric', month: 'long', year: 'numeric' }) })}</p>}</div>;
}
export default function JourneyPage() {
  const { t } = useI18n(), { data: j, error, refetch } = useJourney(), [tab, setTab] = useState<'list' | 'calendar'>('list');
  return <Page title={t('j.title')} sub={t('j.sub')}>{error ? <Problem error={error} retry={refetch} /> : !j ? <Loading /> : <><Tabs label={t('j.title')} value={tab} onChange={setTab} items={[['list', t('j.list')], ['calendar', t('j.calendar')]]} />{tab === 'list' ? <Books j={j} /> : <Calendar j={j} />}</>}</Page>;
}
