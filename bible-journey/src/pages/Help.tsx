import { useState } from 'react';
import { useTranslations } from '../lib/data';
import { useI18n, type Key } from '../lib/i18n';
import { db } from '../lib/supabase';
import { Alert, errorKey, Page } from '../components/ui';

export default function Help() {
  const { t } = useI18n(), tr = useTranslations(), [msg, setMsg] = useState(''), [state, setState] = useState<Key | 'sent' | null>(null);
  return <Page title={t('h.title')}><div className="divide-y divide-line rounded-box border border-line bg-card">{[1, 2, 3, 4, 5, 6, 7].map((n) => <details key={n} open={n === 1} className="px-5 py-1"><summary className="flex min-h-12 items-center text-lg font-semibold">{t(`h.q${n}` as Key)}</summary><p className="max-w-[65ch] pb-4">{t(`h.a${n}` as Key)}</p></details>)}</div>
    <section className="card mt-6"><h2 className="text-xl">{t('h.report')}</h2><p className="mb-4 text-soft">{t('h.reportSub')}</p>{state === 'sent' ? <Alert tone="good">{t('h.thanks')}</Alert> : <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); const { error } = await db.from('issues').insert({ kind: 'report', message: msg.trim(), page: document.referrer.slice(0, 300) || location.pathname, detail: navigator.userAgent.slice(0, 500) }); if (error) setState(errorKey(error)); else { setState('sent'); setMsg(''); } }}><textarea required rows={4} maxLength={4000} aria-label={t('h.report')} className="field" value={msg} onChange={(e) => setMsg(e.target.value)} />{state && <Alert>{t(state)}</Alert>}<button className="btn-main" disabled={!msg.trim()}>{t('h.sendReport')}</button></form>}</section>
    <section className="mt-6"><h2 className="mb-2 text-xl">{t('h.sources')}</h2><ul className="space-y-1 text-soft">{tr.data?.map((x) => <li key={x.id}><bdi>{x.name}</bdi> ({x.short}): {x.license}</li>)}</ul></section></Page>;
}
