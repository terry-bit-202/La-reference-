import { useMemo } from 'react';
import { LANGS, locale, useI18n, type Lang } from '../lib/i18n';
import { addDays, showDate, showTime } from '../lib/dates';
import { useTranslations } from '../lib/data';

const TIMES = ['05:00', '06:00', '12:00', '18:00', '20:00'];
export function TimePicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t, lang } = useI18n(), v = value.slice(0, 5);
  return <fieldset><legend className="label">{t('studyTime')}</legend><div className="flex flex-wrap items-center gap-2">
    {TIMES.map((x) => <button type="button" key={x} aria-pressed={x === v} onClick={() => onChange(x)} className={`min-h-11 rounded-xl border px-4 font-medium ${x === v ? 'border-green bg-leaf' : 'border-line bg-card hover:bg-sunk'}`}>{showTime(x, locale(lang))}</button>)}
    <label className={`flex min-h-11 items-center gap-2 rounded-xl border px-3 ${TIMES.includes(v) ? 'border-line bg-card' : 'border-green bg-leaf'}`}><span className="font-medium">{t('customTime')}</span><input type="time" className="min-h-9 bg-transparent" value={v} onChange={(e) => e.target.value && onChange(e.target.value)} /></label></div></fieldset>;
}
export function DayPicker({ value, onChange }: { value: number[]; onChange: (v: number[]) => void }) {
  const { t, lang } = useI18n();
  return <fieldset><legend className="label">{t('studyDays')}</legend><div className="flex flex-wrap gap-2">
    {[1, 2, 3, 4, 5, 6, 0].map((d) => { const on = value.includes(d), date = addDays('2023-01-01', d); // 1 January 2023 was a Sunday
      return <button type="button" key={d} aria-pressed={on} aria-label={showDate(date, locale(lang), { weekday: 'long' })} onClick={() => { const n = on ? value.filter((x) => x !== d) : [...value, d].sort(); if (n.length) onChange(n); }} className={`min-h-11 min-w-12 rounded-xl border px-2 font-medium ${on ? 'border-green bg-leaf' : 'border-line bg-card text-soft'}`}>{showDate(date, locale(lang), { weekday: 'short' })}</button>; })}</div></fieldset>;
}
export function ZonePicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t } = useI18n();
  const zones = useMemo(() => { const z: string[] = Intl.supportedValuesOf?.('timeZone') ?? []; return [...new Set([value, 'UTC', ...z])].sort(); }, [value]);
  return <div><label className="label" htmlFor="tz">{t('timezone')}</label><select id="tz" className="field" value={value} onChange={(e) => onChange(e.target.value)}>{zones.map((z) => <option key={z} value={z}>{z.replaceAll('_', ' ')}</option>)}</select></div>;
}
export function BiblePicker({ value, onChange, lang }: { value: string; onChange: (v: string) => void; lang: Lang }) {
  const { t } = useI18n(), { data } = useTranslations(), name = (l: string) => LANGS.find((x) => x.id === l)?.name ?? l;
  return <div><label className="label" htmlFor="tr">{t('translation')}</label><select id="tr" className="field" value={value} onChange={(e) => onChange(e.target.value)}>{data?.map((x) => <option key={x.id} value={x.id}>{name(x.lang)}: {x.name}</option>)}</select>
    {data && !data.some((x) => x.lang === lang) && <p className="mt-2 text-sm text-soft">{t('translation.none')}</p>}</div>;
}
