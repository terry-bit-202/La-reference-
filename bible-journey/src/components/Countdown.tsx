import { useEffect, useState } from 'react';
import { useI18n } from '../lib/i18n';
export function useNow(every = 1000) {
  const [now, set] = useState(Date.now);
  useEffect(() => { const i = setInterval(() => set(Date.now()), every); return () => clearInterval(i); }, [every]);
  return now;
}
export function useDuration() {
  const { t } = useI18n();
  return (ms: number) => {
    const m = Math.max(0, Math.ceil(ms / 60000));
    if (m < 60) return t('time.m', { n: m });
    if (m < 1440) return `${t('time.h', { n: Math.floor(m / 60) })} ${t('time.m', { n: m % 60 })}`;
    return `${t('time.d', { n: Math.floor(m / 1440) })} ${t('time.h', { n: Math.floor((m % 1440) / 60) })}`;
  };
}
/** 02:14:09 style live clock */
export function Ticker({ to }: { to: number }) {
  const s = Math.max(0, Math.floor((to - useNow()) / 1000)), p = (n: number) => String(n).padStart(2, '0');
  const d = Math.floor(s / 86400);
  return <span dir="ltr" className="w-fit font-(family-name:--font-read) text-4xl font-semibold tabular-nums" aria-hidden>{d > 0 && `${d}:`}{p(Math.floor((s % 86400) / 3600))}:{p(Math.floor((s % 3600) / 60))}:{p(s % 60)}</span>;
}
