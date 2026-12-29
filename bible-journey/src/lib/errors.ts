import { supabase } from './supabase';
let sent = 0;
/** Unexpected errors reach the administrators' issue list (at most five per visit, no personal text). */
export function reportError(e: unknown) {
  if (sent >= 5 || !supabase || !navigator.onLine) return;
  const m = e instanceof Error ? e.message : String(e);
  if (/ResizeObserver|Load failed|Failed to fetch|NetworkError|AbortError|dynamically imported module/i.test(m)) return;
  sent++;
  void supabase.auth.getSession().then(({ data }) => { if (data.session) void supabase!.from('issues').insert({ kind: 'error', message: m.slice(0, 1000) || 'Unknown error', page: location.pathname, detail: `${e instanceof Error ? e.stack ?? '' : ''}\n${navigator.userAgent}`.slice(0, 4000) }).then(); });
}
export function watchErrors() {
  addEventListener('error', (e) => reportError(e.error ?? e.message));
  addEventListener('unhandledrejection', (e) => reportError(e.reason));
}
