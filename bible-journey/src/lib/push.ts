import { callFunction, db, ok } from './supabase';

export type PushState = 'on' | 'off' | 'denied' | 'unsupported' | 'ios';
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export async function pushState(): Promise<PushState> {
  if (isIos() && !('PushManager' in window)) return 'ios';
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  const s = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
  if (!s || Notification.permission !== 'granted') return 'off';
  // The device may have been registered by another person who used it before.
  const { data } = await db.from('push_subscriptions').select('endpoint').eq('endpoint', s.endpoint).maybeSingle();
  return data ? 'on' : 'off';
}
export async function enablePush(): Promise<PushState> {
  if ((await Notification.requestPermission()) !== 'granted') return Notification.permission === 'denied' ? 'denied' : 'off';
  const r = await callFunction('send-reminders', { method: 'GET' });
  if (!r.ok) throw new Error('push_not_ready');
  const { key } = await r.json() as { key: string };
  const bytes = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  const reg = await navigator.serviceWorker.ready;
  await (await reg.pushManager.getSubscription())?.unsubscribe();
  const s = (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes })).toJSON();
  await ok(db.from('push_subscriptions').insert({ endpoint: s.endpoint, p256dh: s.keys!.p256dh, auth: s.keys!.auth }).select('endpoint'));
  return 'on';
}
export async function disablePush() {
  const s = await (await navigator.serviceWorker?.getRegistration())?.pushManager?.getSubscription();
  if (s) { await db.from('push_subscriptions').delete().eq('endpoint', s.endpoint); await s.unsubscribe(); }
}
export async function testPush(): Promise<boolean> {
  const r = await callFunction('send-reminders');
  return r.ok && ((await r.json()) as { sent: number }).sent > 0;
}
