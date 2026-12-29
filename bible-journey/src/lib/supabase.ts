import { createClient } from '@supabase/supabase-js';

declare global { interface Window { BIBLE_JOURNEY?: { supabaseUrl?: string; supabaseKey?: string } } }
const cfg = window.BIBLE_JOURNEY ?? {};
export const SUPABASE_URL = (cfg.supabaseUrl || import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
const KEY = cfg.supabaseKey || import.meta.env.VITE_SUPABASE_KEY || '';

/** null until the app is connected to a Supabase project (public/config.js). */
export const supabase = SUPABASE_URL && KEY ? createClient(SUPABASE_URL, KEY) : null;
/** For code that only runs after sign-in, where the connection is known to exist. */
export const db = supabase!;

/** Turns a Supabase answer into data or a thrown error. */
export async function ok<T>(q: PromiseLike<{ data: T; error: { message: string; code?: string } | null }>): Promise<NonNullable<T>> {
  const { data, error } = await q;
  if (error) throw Object.assign(new Error(error.message), { code: error.code });
  return data as NonNullable<T>;
}

/** Calls an Edge Function as the signed-in person. */
export async function callFunction(name: string, init: { method?: string; body?: unknown; signal?: AbortSignal } = {}) {
  const { data } = await db.auth.getSession();
  return fetch(`${SUPABASE_URL}/functions/v1/${name}`, {
    method: init.method ?? 'POST', signal: init.signal,
    headers: { apikey: KEY, 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token ?? KEY}` },
    body: init.method === 'GET' ? undefined : JSON.stringify(init.body ?? {}),
  });
}
