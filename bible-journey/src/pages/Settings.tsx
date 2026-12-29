import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { BellRing, Download, Upload } from 'lucide-react';
import { useProfile, useSession, type Profile } from '../lib/session';
import { locale, useI18n } from '../lib/i18n';
import { useJourney } from '../lib/data';
import { db, ok } from '../lib/supabase';
import { todayIn, TOTAL } from '../lib/dates';
import { disablePush, enablePush, pushState, testPush, type PushState } from '../lib/push';
import { BiblePicker, DayPicker, TimePicker, ZonePicker } from '../components/Schedule';
import { Alert, errorKey, Page, useToast } from '../components/ui';
import { LangSelect } from '../components/Layout';
import { PasswordForm } from './Auth';
import { clearDrafts } from '../components/Notes';

const Box = ({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) => <section className="card space-y-5"><div><h2 className="text-xl">{title}</h2>{sub && <p className="mt-1 text-soft">{sub}</p>}</div>{children}</section>;
export interface InstallPrompt extends Event { prompt(): Promise<void> }
export const install: { event: InstallPrompt | null } = { event: null };
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); install.event = e as InstallPrompt; });

export default function Settings() {
  const p = useProfile(), { session, update } = useSession(), { t, lang } = useI18n(), toast = useToast(), j = useJourney().data, qc = useQueryClient(), nav = useNavigate();
  const [name, setName] = useState(p.display_name), [bio, setBio] = useState(p.bio), [push, setPush] = useState<PushState | null>(null), [busy, setBusy] = useState(false), [gone, setGone] = useState(''), [canInstall, setCanInstall] = useState(!!install.event);
  useEffect(() => { pushState().then(setPush, () => setPush('unsupported')); }, []);
  const save = (x: Partial<Profile>) => update(x).then(() => toast(t('saved')), (e) => toast(t(errorKey(e))));
  // A new weekly rhythm or time zone restarts the plan from today with the next open lesson.
  const replan = (x: Partial<Profile>) => { const next = j?.next.type === 'lesson' ? j.next.day : Math.min((j?.done ?? 0) + 1, TOTAL); return save({ ...x, plan_day: next, plan_date: todayIn(x.timezone ?? p.timezone) }); };
  const run = async (f: () => Promise<void>) => { setBusy(true); try { await f(); } catch (e) { toast(t(errorKey(e))); } finally { setBusy(false); } };
  const paused = p.reminders_paused_until && new Date(p.reminders_paused_until) > new Date() ? p.reminders_paused_until : null;
  const exportAll = () => run(async () => {
    const out: Record<string, unknown> = { app: 'bible-journey', version: 1, exported_at: new Date().toISOString(), profile: p };
    for (const x of ['notes', 'favourites', 'lesson_progress', 'exam_attempts', 'study_time', 'achievements', 'certificates', 'conversations', 'chat_messages']) {
      const rows: unknown[] = [];
      for (let i = 0; ; i += 1000) { const part = await ok(db.from(x).select('*').range(i, i + 999)) as unknown[]; rows.push(...part); if (part.length < 1000) break; }
      out[x] = rows;
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 1)], { type: 'application/json' })); a.download = `bible-journey-${todayIn(p.timezone)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  });
  const importAll = (f: File) => run(async () => {
    let d: { app?: string; notes?: Record<string, unknown>[]; favourites?: { ref: string }[] };
    try { d = JSON.parse(await f.text()); } catch { d = {}; }
    if (d.app !== 'bible-journey') return toast(t('s.badFile'));
    // Notes that still exist are left as they are; only missing ones come back.
    const have = new Set((await ok(db.from('notes').select('id')) as { id: string }[]).map((x) => x.id)), uid = session!.user.id;
    const notes = (d.notes ?? []).filter((n) => !have.has(n.id as string)).map((n) => ({ id: p.id === n.user_id ? n.id : crypto.randomUUID(), kind: n.kind, day: n.day, book_id: n.book_id, title: n.title, body: n.body, answered_at: n.answered_at, created_at: n.created_at, user_id: uid }));
    for (let i = 0; i < notes.length; i += 200) await ok(db.from('notes').insert(notes.slice(i, i + 200)).select('id'));
    const fav = (d.favourites ?? []).map((x) => ({ ref: x.ref, user_id: uid }));
    if (fav.length) await ok(db.from('favourites').upsert(fav, { ignoreDuplicates: true }).select('ref'));
    await qc.invalidateQueries(); toast(t('s.imported', { n: notes.length + fav.length }));
  });
  return <Page title={t('s.title')}><div className="space-y-5">
    <Box title={t('s.profile')}><div className="grid gap-5 sm:grid-cols-2"><div><label className="label" htmlFor="sn">{t('name')}</label><input id="sn" className="field" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></div><div><span className="label">{t('language')}</span><LangSelect className="min-h-12! w-full" /></div></div>
      <div><label className="label" htmlFor="sb">{t('s.about')} <span className="font-normal text-soft">({t('optional')})</span></label><textarea id="sb" rows={2} className="field" maxLength={500} value={bio} onChange={(e) => setBio(e.target.value)} /></div>
      <button className="btn-main" disabled={!name.trim() || (name === p.display_name && bio === p.bio)} onClick={() => save({ display_name: name.trim(), bio })}>{t('save')}</button><BiblePicker lang={lang} value={p.translation} onChange={(translation) => save({ translation })} /></Box>
    <Box title={t('s.schedule')} sub={t('s.replan')}><TimePicker value={p.study_time} onChange={(study_time) => save({ study_time })} /><DayPicker value={p.study_days} onChange={(study_days) => replan({ study_days })} /><ZonePicker value={p.timezone} onChange={(timezone) => replan({ timezone })} /></Box>
    <Box title={t('s.reminders')} sub={t('s.remindersSub')}>
      {push === 'ios' && <p>{t('s.ios')}</p>}{push === 'unsupported' && <p>{t('s.unsupported')}</p>}{push === 'denied' && <Alert>{t('s.denied')}</Alert>}
      {push === 'off' && <button className="btn-main" disabled={busy} onClick={() => run(async () => { const s = await enablePush(); setPush(s); if (s === 'on') await update({ reminders_enabled: true }); })}><BellRing className="size-5" aria-hidden />{t('s.enable')}</button>}
      {push === 'on' && <><p className="font-semibold">{t(p.reminders_enabled ? 's.on' : 's.off')}</p><div className="flex flex-wrap gap-3"><button className="btn-line" disabled={busy} onClick={() => run(async () => toast(t((await testPush()) ? 's.testSent' : 's.testFail')))}>{t('s.test')}</button>
        <button className="btn-line" disabled={busy} onClick={() => run(async () => { await disablePush(); const { count } = await db.from('push_subscriptions').select('endpoint', { count: 'exact', head: true }); if (!count) await update({ reminders_enabled: false }); setPush('off'); })}>{t('s.turnOff')}</button></div></>}
      <label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5 shrink-0 accent-[#1f4a38]" checked={p.remind_missed} onChange={(e) => save({ remind_missed: e.target.checked })} />{t('s.missed')}</label>
      {paused ? <div className="flex flex-wrap items-center gap-3"><p>{t('s.pausedUntil', { date: new Intl.DateTimeFormat(locale(lang), { day: 'numeric', month: 'long', timeZone: p.timezone }).format(new Date(paused)) })}</p><button className="btn-line" onClick={() => save({ reminders_paused_until: null })}>{t('s.unpause')}</button></div>
        : <fieldset><legend className="label">{t('s.pause')}</legend><div className="flex flex-wrap gap-2">{([[1, 's.pause1'], [7, 's.pause7'], [30, 's.pause30']] as const).map(([d, k]) => <button key={d} className="btn-line" onClick={() => save({ reminders_paused_until: new Date(Date.now() + d * 86400000).toISOString() })}>{t(k)}</button>)}</div></fieldset>}</Box>
    <Box title={t('s.look')}><fieldset><legend className="label">{t('s.theme')}</legend><div className="flex flex-wrap gap-2">{(['light', 'dark', 'system'] as const).map((x) => <button key={x} aria-pressed={p.theme === x} className={`min-h-11 rounded-xl border px-4 font-medium ${p.theme === x ? 'border-green bg-leaf' : 'border-line hover:bg-sunk'}`} onClick={() => save({ theme: x })}>{t(`s.${x}`)}</button>)}</div></fieldset>
      <fieldset><legend className="label">{t('s.font')}</legend><div className="flex flex-wrap items-end gap-2">{[0.9, 1, 1.15, 1.3, 1.5].map((x) => <button key={x} aria-pressed={Number(p.font_scale) === x} aria-label={`${Math.round(x * 100)}%`} style={{ fontSize: `${x * 18}px` }} className={`grid size-12 place-items-center rounded-xl border font-semibold ${Number(p.font_scale) === x ? 'border-green bg-leaf' : 'border-line hover:bg-sunk'}`} onClick={() => save({ font_scale: x })}>{lang === 'ar' ? 'أ' : 'A'}</button>)}</div></fieldset><p className="read">{t('s.sample')}</p></Box>
    {canInstall && <Box title={t('s.install')} sub={t('s.installSub')}><button className="btn-main" onClick={async () => { await install.event?.prompt(); install.event = null; setCanInstall(false); }}>{t('s.install')}</button></Box>}
    <Box title={t('s.data')} sub={t('s.dataSub')}><div className="flex flex-wrap gap-3"><button className="btn-line" disabled={busy} onClick={exportAll}><Download className="size-5" aria-hidden />{t('s.export')}</button><label className="btn-line cursor-pointer focus-within:outline-3 focus-within:outline-gold"><Upload className="size-5" aria-hidden />{t('s.import')}<input type="file" accept="application/json,.json" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void importAll(f); }} /></label></div></Box>
    <Box title={t('s.password')}><PasswordForm onDone={() => toast(t('auth.resetDone'))} /></Box>
    <Box title={t('s.deleteAcc')} sub={t('s.deleteWarn')}><input className="field" type="email" dir="ltr" autoComplete="off" aria-label={t('email')} value={gone} onChange={(e) => setGone(e.target.value)} /><button className="btn-line text-bad" disabled={busy || gone.trim().toLowerCase() !== session!.user.email?.toLowerCase()} onClick={() => run(async () => { const { error } = await db.rpc('delete_my_account'); if (error) throw error; clearDrafts(); await db.auth.signOut({ scope: 'local' }); nav('/'); })}>{t('s.deleteAcc')}</button></Box>
  </div></Page>;
}
