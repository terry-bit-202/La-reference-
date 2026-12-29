import { useEffect, useState } from 'react';
import { LANGS, useI18n } from '../lib/i18n';
import { useProfile, useSession } from '../lib/session';
import { useTranslations } from '../lib/data';
import { defaultTranslation } from '../lib/bible';
import { todayIn } from '../lib/dates';
import { BiblePicker, DayPicker, TimePicker, ZonePicker } from '../components/Schedule';
import { Alert, errorKey } from '../components/ui';
import { Logo } from '../components/Layout';

export default function Onboarding() {
  const p = useProfile(), { update } = useSession(), { t, lang, setLang } = useI18n(), tr = useTranslations();
  const [bible, setBible] = useState(p.translation), [time, setTime] = useState(p.study_time.slice(0, 5)), [days, setDays] = useState(p.study_days);
  const [tz, setTz] = useState(() => Intl.DateTimeFormat().resolvedOptions().timeZone || p.timezone), [err, setErr] = useState<unknown>(null), [busy, setBusy] = useState(false);
  useEffect(() => { if (tr.data) setBible(defaultTranslation(tr.data, lang)); }, [lang, tr.data]);
  const start = async () => {
    setBusy(true); setErr(null);
    try { await update({ language: lang, translation: bible, study_time: time, study_days: days, timezone: tz, plan_day: 1, plan_date: todayIn(tz), onboarded: true }); } catch (e) { setErr(e); setBusy(false); }
  };
  return <main className="mx-auto max-w-2xl px-4 py-10"><Logo className="mb-5 size-12" /><h1 className="text-3xl">{t('onb.title', { name: p.display_name })}</h1><p className="mt-2 text-soft">{t('onb.sub')}</p>
    <section className="card mt-8 space-y-5"><h2 className="text-xl">{t('onb.lang')}</h2>
      <div className="flex flex-wrap gap-2">{LANGS.map((l) => <button key={l.id} lang={l.id} aria-pressed={l.id === lang} onClick={() => setLang(l.id)} className={`min-h-11 rounded-xl border px-4 font-medium ${l.id === lang ? 'border-green bg-leaf' : 'border-line hover:bg-sunk'}`}>{l.name}</button>)}</div>
      <BiblePicker value={bible} onChange={setBible} lang={lang} /></section>
    <section className="card mt-5 space-y-5"><h2 className="text-xl">{t('onb.time')}</h2><TimePicker value={time} onChange={setTime} /><DayPicker value={days} onChange={setDays} /><ZonePicker value={tz} onChange={setTz} /></section>
    {err != null && <div className="mt-5"><Alert>{t(errorKey(err))}</Alert></div>}
    <button className="btn-main mt-6 w-full text-lg" disabled={busy} onClick={start}>{t('onb.start')}</button></main>;
}
