import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { CircleAlert, LoaderCircle, X } from 'lucide-react';
import { useI18n, type Key } from '../lib/i18n';

export function Loading({ page }: { page?: boolean }) {
  const { t } = useI18n();
  return <div role="status" className={`flex items-center justify-center gap-3 text-soft ${page ? 'min-h-dvh' : 'py-16'}`}><LoaderCircle className="size-6 animate-spin text-gold" aria-hidden />{t('loading')}</div>;
}
export function errorKey(e: unknown): Key {
  const m = e instanceof Error ? e.message : String(e);
  if (m.includes('account_blocked')) return 'err.blocked';
  if (!navigator.onLine || /failed to fetch|networkerror|load failed/i.test(m)) return 'err.offline';
  return 'err.generic';
}
export function Problem({ error, retry }: { error: unknown; retry?: () => void }) {
  const { t } = useI18n();
  return <div role="alert" className="card mx-auto my-8 max-w-md text-center"><CircleAlert className="mx-auto mb-3 size-8 text-gold-ink" aria-hidden /><p>{t(errorKey(error))}</p>{retry && <button className="btn-line mt-4" onClick={retry}>{t('retry')}</button>}</div>;
}
export const Alert = ({ children, tone = 'bad' }: { children: ReactNode; tone?: 'bad' | 'good' }) =>
  <p role={tone === 'bad' ? 'alert' : 'status'} className={`rounded-xl px-4 py-3 ${tone === 'bad' ? 'bg-sunk text-bad' : 'bg-leaf text-ink'}`}>{children}</p>;

export function Page({ title, sub, action, children, wide }: { title: string; sub?: string; action?: ReactNode; children: ReactNode; wide?: boolean }) {
  useEffect(() => { document.title = `${title} | Bible Journey`; }, [title]);
  return <div className={`mx-auto w-full px-4 py-6 sm:px-6 lg:py-9 ${wide ? 'max-w-6xl' : 'max-w-4xl'}`}>
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-3xl">{title}</h1>{sub && <p className="mt-1 max-w-[60ch] text-soft">{sub}</p>}</div>{action}</header>{children}</div>;
}
export function Tabs<T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: [T, string][]; label: string }) {
  return <div role="group" aria-label={label} className="mb-6 flex w-full gap-1 overflow-x-auto rounded-xl bg-sunk p-1 sm:w-fit">
    {items.map(([v, name]) => <button key={v} aria-pressed={v === value} onClick={() => onChange(v)} className={`min-h-10 flex-1 whitespace-nowrap rounded-lg px-4 font-semibold ${v === value ? 'bg-card text-ink shadow-sm' : 'text-soft hover:text-ink'}`}>{name}</button>)}</div>;
}
export function Bar({ value, label }: { value: number; label: string }) {
  return <div role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} className="h-2.5 overflow-hidden rounded-full bg-sunk"><div className="h-full rounded-full bg-gold" style={{ width: `${value}%` }} /></div>;
}
export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null), { t } = useI18n();
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); }, []);
  return <dialog ref={ref} onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }} aria-label={title}
    className="m-auto max-h-[88dvh] w-[min(38rem,calc(100vw-1.5rem))] overflow-hidden rounded-box border border-line bg-card p-0 text-ink backdrop:bg-black/50">
    <div className="flex max-h-[88dvh] flex-col"><div className="flex items-center justify-between gap-3 border-b border-line py-2 ps-5 pe-2"><h2 className="text-xl">{title}</h2>
      <button className="grid size-11 place-items-center rounded-lg hover:bg-sunk" aria-label={t('close')} onClick={() => ref.current?.close()}><X className="size-5" /></button></div><div className="overflow-y-auto p-5">{children}</div></div></dialog>;
}

const Toast = createContext<(m: string) => void>(() => {});
export const useToast = () => useContext(Toast);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [list, set] = useState<{ id: number; m: string }[]>([]), n = useRef(0);
  const show = useCallback((m: string) => { const id = ++n.current; set((l) => [...l.slice(-2), { id, m }]); setTimeout(() => set((l) => l.filter((x) => x.id !== id)), 5000); }, []);
  return <Toast.Provider value={show}>{children}<div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-24 z-50 flex flex-col items-center gap-2 lg:bottom-8">{list.map((x) => <p key={x.id} className="max-w-md rounded-xl bg-[#18243a] px-5 py-3 font-medium text-[#f8f3e7] shadow-lg dark:bg-[#f8f3e7] dark:text-[#18243a]">{x.m}</p>)}</div></Toast.Provider>;
}
