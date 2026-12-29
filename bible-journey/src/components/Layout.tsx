import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { BookOpen, ChartNoAxesColumn, CircleHelp, House, LogOut, Map, Menu, MessageCircleQuestion, NotebookPen, Settings, ShieldCheck } from 'lucide-react';
import { LANGS, useI18n, type Key, type Lang } from '../lib/i18n';
import { useSession } from '../lib/session';
import { db } from '../lib/supabase';
import { Dialog, errorKey, useToast } from './ui';
import { clearDrafts } from './Notes';
import { disablePush } from '../lib/push';

export const Logo = ({ className = 'size-9' }: { className?: string }) => <img src="/icon.svg" alt="" className={className} width={36} height={36} />;
const MAIN = [['/', House, 'nav.today'], ['/journey', Map, 'nav.journey'], ['/bible', BookOpen, 'nav.bible'], ['/notebook', NotebookPen, 'nav.notebook'], ['/companion', MessageCircleQuestion, 'nav.companion']] as const;
const MORE = [['/progress', ChartNoAxesColumn, 'nav.progress'], ['/settings', Settings, 'nav.settings'], ['/help', CircleHelp, 'nav.help']] as const;

export function LangSelect({ className = '' }: { className?: string }) {
  const { lang, setLang, t } = useI18n(), { profile, update } = useSession(), toast = useToast();
  return <select aria-label={t('language')} className={`min-h-11 rounded-xl border border-line bg-card px-3 font-medium ${className}`} value={lang}
    onChange={(e) => { const l = e.target.value as Lang; setLang(l); if (profile) update({ language: l }).catch((x) => toast(t(errorKey(x)))); }}>{LANGS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>;
}
export async function signOut() { await disablePush().catch(() => {}); clearDrafts(); await db.auth.signOut(); }

export default function Layout() {
  const { t } = useI18n(), { isAdmin } = useSession(), [open, setOpen] = useState(false), loc = useLocation();
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [loc.pathname]);
  const more = isAdmin ? [...MORE, ['/admin', ShieldCheck, 'nav.admin'] as const] : MORE;
  const side = ([to, Icon, k]: readonly [string, typeof House, Key]) => <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `flex min-h-11 items-center gap-3 rounded-xl px-3 font-medium ${isActive ? 'bg-leaf text-green' : 'text-soft hover:bg-sunk hover:text-ink'}`}><Icon className="size-5 shrink-0" aria-hidden />{t(k)}</NavLink>;
  return <div className="lg:ps-64">
    <aside className="no-print fixed inset-y-0 start-0 z-20 hidden w-64 flex-col gap-1 overflow-y-auto border-e border-line bg-card p-4 lg:flex">
      <Link to="/" className="mb-5 flex items-center gap-3 px-2 font-(family-name:--font-read) text-xl font-semibold"><Logo />{t('app')}</Link>
      <nav aria-label={t('app')} className="flex flex-col gap-1">{MAIN.map(side)}<hr className="my-3 border-line" />{more.map(side)}</nav>
      <div className="mt-auto space-y-2 pt-4"><LangSelect className="w-full" /><button onClick={signOut} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 font-medium text-soft hover:bg-sunk"><LogOut className="size-5" aria-hidden />{t('signout')}</button></div>
    </aside>
    <header className="no-print flex items-center justify-between px-4 pt-3 lg:hidden"><Link to="/" className="flex min-h-11 items-center gap-2.5 font-(family-name:--font-read) text-lg font-semibold"><Logo className="size-8" />{t('app')}</Link>
      <button className="grid size-11 place-items-center rounded-lg" aria-label={t('nav.more')} onClick={() => setOpen(true)}><Menu className="size-6" /></button></header>
    {open && <Dialog title={t('nav.more')} onClose={() => setOpen(false)}><nav className="flex flex-col gap-1">{more.map(side)}</nav><div className="mt-4 space-y-3"><LangSelect className="w-full" /><button onClick={signOut} className="btn-line w-full"><LogOut className="size-5" aria-hidden />{t('signout')}</button></div></Dialog>}
    <main className="pb-28 lg:pb-10"><Outlet /></main>
    <nav aria-label={t('app')} className="no-print fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-line bg-card pb-[env(safe-area-inset-bottom)] lg:hidden">
      {MAIN.map(([to, Icon, k]) => <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 px-0.5 text-xs font-medium ${isActive ? 'text-green' : 'text-soft'}`}>{({ isActive }) => <><span className={`rounded-full px-4 py-0.5 ${isActive ? 'bg-leaf' : ''}`}><Icon className="size-5.5" aria-hidden /></span><span className="max-w-full truncate">{t(k)}</span></>}</NavLink>)}
    </nav></div>;
}
