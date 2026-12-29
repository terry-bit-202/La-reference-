import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { db, ok, supabase } from './supabase';
import { useI18n, type Lang } from './i18n';

export interface Profile {
  id: string; display_name: string; bio: string; language: Lang; translation: string; timezone: string; study_time: string; study_days: number[];
  reminders_enabled: boolean; reminders_paused_until: string | null; remind_missed: boolean; theme: 'system' | 'light' | 'dark'; font_scale: number;
  onboarded: boolean; plan_day: number; plan_date: string; blocked: boolean; created_at: string;
}
interface S { session: Session | null; profile: Profile | null; isAdmin: boolean; loading: boolean; failed: boolean; recovering: boolean; endRecovery: () => void; reload: () => void; update: (p: Partial<Profile>) => Promise<void> }
const Ctx = createContext<S>(null!);
export const useSession = () => useContext(Ctx);
// The last profile and sign-in stay on this device so that the Bible opens without internet.
const KEPT = 'bj-profile';
const kept = (): Profile | null => { try { return JSON.parse(localStorage.getItem(KEPT) ?? 'null'); } catch { return null; } };
const keptSession = (): Session | null => {
  try { const k = Object.keys(localStorage).find((x) => /^sb-.*-auth-token$/.test(x)); return k ? JSON.parse(localStorage.getItem(k)!) : null; } catch { return null; }
};
/** For pages behind sign-in. */
export const useProfile = () => useContext(Ctx).profile!;

export function applyLook(p: { theme: string; font_scale: number }) {
  localStorage.setItem('bj-theme', p.theme);
  const dark = p.theme === 'dark' || (p.theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
  document.documentElement.style.setProperty('--scale', String(p.font_scale));
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isAdmin, setAdmin] = useState(false);
  const [loading, setLoading] = useState(!!supabase);
  const [failed, setFailed] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [n, setN] = useState(0);
  const { setLang } = useI18n();
  const qc = useQueryClient();
  const uid = session?.user.id;

  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
      if (!s && event === 'INITIAL_SESSION' && !navigator.onLine) s = keptSession();
      setSession(s);
      if (!s) { localStorage.removeItem(KEPT); setProfile(null); setAdmin(false); setLoading(false); qc.clear(); }
    });
    const online = () => setN((x) => x + 1);
    addEventListener('online', online);
    return () => { data.subscription.unsubscribe(); removeEventListener('online', online); };
  }, [qc]);

  useEffect(() => {
    if (!uid) return;
    let live = true;
    const old = kept(), known = old?.id === uid ? old : null, show = (p: Profile) => { setProfile(p); applyLook(p); if (p.onboarded) setLang(p.language); };
    if (known) show(known);
    setLoading(!known); setFailed(false);
    (async () => {
      const p = await ok(db.from('profiles').select('*').eq('id', uid).single()) as Profile;
      const { data: a } = await db.from('admins').select('user_id').eq('user_id', uid).maybeSingle();
      if (!live) return;
      show(p); setAdmin(!!a); localStorage.setItem(KEPT, JSON.stringify(p));
      void db.from('profiles').update({ last_seen: new Date().toISOString() }).eq('id', uid).then();
    })().catch(() => live && !known && setFailed(true)).finally(() => live && setLoading(false));
    return () => { live = false; };
  }, [uid, n, setLang]);

  useEffect(() => {
    if (!profile) return;
    const m = matchMedia('(prefers-color-scheme: dark)'), f = () => applyLook(profile);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, [profile]);

  const update = useCallback(async (p: Partial<Profile>) => {
    const row = await ok(db.from('profiles').update(p).eq('id', uid!).select('*').single()) as Profile;
    setProfile(row); applyLook(row); localStorage.setItem(KEPT, JSON.stringify(row));
    if (p.language) setLang(row.language);
  }, [uid, setLang]);
  return <Ctx.Provider value={{ session, profile, isAdmin, loading, failed, recovering, endRecovery: () => setRecovering(false), reload: () => setN((x) => x + 1), update }}>{children}</Ctx.Provider>;
}
