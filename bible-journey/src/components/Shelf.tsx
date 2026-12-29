import { Link } from 'react-router-dom';
import type { Journey } from '../lib/data';
import { SECTIONS } from '../lib/sections';
import { bookName } from '../i18n/books';
import { useI18n } from '../lib/i18n';

/** The whole Bible as 66 spines. Each one fills with colour as its lessons are completed. */
export function Shelf({ j }: { j: Journey }) {
  const { t, lang } = useI18n();
  const row = (from: number, to: number, name: string) => <div>
    <p className="mb-2 text-sm font-semibold text-soft">{name}</p>
    <ul className="flex h-24 items-end gap-[2px] border-b-4 border-gold/60 sm:h-28 sm:gap-[3px]">
      {SECTIONS.slice(from, to).flatMap((s, si) => s.books.map((b, i) => {
        const days = j.daysOf[b], done = days.filter((d) => j.rows.get(d)?.completed_at).length, pct = days.length ? (done / days.length) * 100 : 0, now = b === j.currentBook && j.next.type !== 'finished';
        return <li key={b} className={`h-full ${i === 0 && si > 0 ? 'ms-1.5' : ''}`} style={{ flex: `${1 + days.length * 0.45} 1 0` }}>
          <Link to={`/bible/${b}`} title={bookName(b, lang)} aria-label={`${bookName(b, lang)}: ${done}/${days.length}`} className="flex h-full items-end">
            <span className={`relative block w-full overflow-hidden rounded-t-[3px] border ${now ? 'border-gold' : 'border-line'} bg-sunk transition-transform hover:-translate-y-1 ${now ? '-translate-y-1.5' : ''}`} style={{ height: `${72 + ((b.charCodeAt(0) * 7 + b.charCodeAt(2) * 3) % 24)}%` }}>
              <span className="absolute inset-x-0 bottom-0 dark:brightness-150" style={{ height: `${pct}%`, background: s.color }} />
              {pct === 100 && <span className="absolute inset-x-0 top-[14%] h-[3px] bg-[#e4c376]" />}
            </span></Link></li>;
      }))}
    </ul></div>;
  return <div className="grid gap-5 lg:grid-cols-[39fr_30fr] lg:gap-7">{row(0, 5, t('ot'))}{row(5, 8, t('nt'))}</div>;
}
