import { useEffect, useState, type FormEvent } from 'react';
import { BellRing, BookOpenText, NotebookPen } from 'lucide-react';
import { db, SUPABASE_URL } from '../lib/supabase';
import { useI18n, type Key } from '../lib/i18n';
import { useSession } from '../lib/session';
import { Alert, errorKey } from '../components/ui';
import { LangSelect, Logo } from '../components/Layout';

function authError(e: { code?: string; message: string; status?: number }): Key {
  if (e.code === 'invalid_credentials') return 'auth.bad';
  if (e.code === 'email_not_confirmed') return 'auth.unconfirmed';
  if (e.code === 'user_already_exists' || e.code === 'email_exists') return 'auth.exists';
  if (e.code === 'weak_password') return 'auth.weak';
  if (e.status === 429 || e.code?.includes('rate_limit')) return 'auth.tooMany';
  if (e.code === 'otp_expired') return 'auth.linkExpired';
  return errorKey(new Error(e.message));
}
type Mode = 'in' | 'up' | 'forgot';

function Frame({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  return <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
    <section className="flex flex-col justify-between gap-5 bg-[#1f4a38] px-5 py-5 text-[#fbf7ec] sm:gap-8 sm:px-12 sm:py-8 lg:py-12">
      <p className="flex items-center gap-3 font-(family-name:--font-read) text-xl font-semibold"><Logo className="size-10 rounded-lg ring-1 ring-white/25" />{t('app')}</p>
      <div className="max-w-xl"><h1 className="text-2xl sm:text-5xl sm:leading-tight">{t('auth.welcome')}</h1><p className="mt-2 text-[#dfe8dc] sm:mt-4 sm:text-lg">{t('auth.sub')}</p>
        <ul className="mt-8 hidden gap-4 sm:grid">{([[BookOpenText, 'auth.p1'], [NotebookPen, 'auth.p2'], [BellRing, 'auth.p3']] as const).map(([I, k]) => <li key={k} className="flex items-center gap-3"><I className="size-5 shrink-0 text-[#e4c376]" aria-hidden />{t(k)}</li>)}</ul></div>
      <p className="hidden font-(family-name:--font-read) italic text-[#e4c376] sm:block">{t('tagline')}</p>
    </section>
    <section className="flex flex-col px-5 py-4 sm:px-12 sm:py-6"><LangSelect className="self-end" /><div className="mx-auto my-auto w-full max-w-sm py-4 sm:py-8">{children}</div></section></div>;
}

export function Setup() {
  const { t } = useI18n();
  return <Frame><h2 className="mb-3 text-2xl">{t('setup.title')}</h2><p className="text-soft">{t('setup.body')}</p></Frame>;
}

export default function Auth() {
  const { t, lang } = useI18n();
  const [mode, setMode] = useState<Mode>('in'), [email, setEmail] = useState(''), [password, setPassword] = useState(''), [name, setName] = useState('');
  const [err, setErr] = useState<Key | null>(null), [info, setInfo] = useState<string | null>(null), [busy, setBusy] = useState(false);
  useEffect(() => { document.title = 'Bible Journey'; const h = new URLSearchParams(location.hash.slice(1)); if (h.get('error_code')) { setErr('auth.linkExpired'); history.replaceState(null, '', location.pathname); } }, []);
  const go = (m: Mode) => { setMode(m); setErr(null); setInfo(null); };
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setErr(null); setInfo(null);
    try {
      if (mode === 'forgot') {
        const { error } = await db.auth.resetPasswordForEmail(email.trim(), { redirectTo: location.origin });
        if (error) setErr(authError(error)); else setInfo(t('auth.sent'));
      } else if (mode === 'in') {
        const { error } = await db.auth.signInWithPassword({ email: email.trim(), password });
        if (error) setErr(authError(error));
      } else {
        const { data, error } = await db.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: location.origin, data: { display_name: name.trim(), language: lang, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone } } });
        if (error) setErr(authError(error));
        else if (!data.session) setInfo(t('auth.confirm', { email: email.trim() }));
      }
    } catch (x) { setErr(errorKey(x)); } finally { setBusy(false); }
  };
  return <Frame>
    <h2 className="mb-5 text-2xl">{t(mode === 'in' ? 'signin' : mode === 'up' ? 'signup' : 'auth.forgot')}</h2>
    {mode === 'forgot' && <p className="mb-5 text-soft">{t('auth.forgotSub')}</p>}
    <form onSubmit={submit} className="space-y-4" data-url={SUPABASE_URL ? undefined : 'unset'}>
      {mode === 'up' && <div><label className="label" htmlFor="name">{t('name')}</label><input id="name" className="field" autoComplete="name" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></div>}
      <div><label className="label" htmlFor="email">{t('email')}</label><input id="email" type="email" className="field" autoComplete="email" dir="ltr" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
      {mode !== 'forgot' && <div><label className="label" htmlFor="password">{t('password')}</label><input id="password" type="password" className="field" dir="ltr" autoComplete={mode === 'in' ? 'current-password' : 'new-password'} minLength={mode === 'up' ? 8 : undefined} required value={password} onChange={(e) => setPassword(e.target.value)} />{mode === 'up' && <p className="mt-1.5 text-sm text-soft">{t('auth.passHint')}</p>}</div>}
      {err && <Alert>{t(err)}</Alert>}{info && <Alert tone="good">{info}</Alert>}
      <button className="btn-main w-full" disabled={busy}>{t(mode === 'in' ? 'signin' : mode === 'up' ? 'signup' : 'auth.sendLink')}</button>
    </form>
    {mode === 'in' && <button className="btn-text mt-2" onClick={() => go('forgot')}>{t('auth.forgot')}</button>}
    <p className="mt-6 border-t border-line pt-5">{mode === 'in' ? <>{t('auth.noAccount')} <button className="btn-text" onClick={() => go('up')}>{t('signup')}</button></> : mode === 'up' ? <>{t('auth.haveAccount')} <button className="btn-text" onClick={() => go('in')}>{t('signin')}</button></> : <button className="btn-text" onClick={() => go('in')}>{t('auth.back')}</button>}</p>
  </Frame>;
}

export function PasswordForm({ onDone }: { onDone: () => void }) {
  const { t } = useI18n(), [p, setP] = useState(''), [err, setErr] = useState<Key | null>(null), [busy, setBusy] = useState(false);
  return <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setErr(null); const { error } = await db.auth.updateUser({ password: p }); setBusy(false); if (error) setErr(authError(error)); else onDone(); }}>
    <div><label className="label" htmlFor="np">{t('newPassword')}</label><input id="np" type="password" className="field" dir="ltr" autoComplete="new-password" minLength={8} required value={p} onChange={(e) => setP(e.target.value)} /><p className="mt-1.5 text-sm text-soft">{t('auth.passHint')}</p></div>
    {err && <Alert>{t(err)}</Alert>}<button className="btn-main w-full" disabled={busy}>{t('save')}</button></form>;
}
export function ResetPassword() {
  const { t } = useI18n(), { endRecovery } = useSession();
  return <Frame><h2 className="mb-5 text-2xl">{t('auth.reset')}</h2><PasswordForm onDone={endRecovery} /></Frame>;
}
