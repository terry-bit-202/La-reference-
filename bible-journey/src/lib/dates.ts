/** Dates are plain "YYYY-MM-DD" strings in the learner's own timezone. */
export type Ymd = string;
const DAY = 86400000;
const utc = (d: Ymd) => Date.parse(`${d}T00:00:00Z`);
export const addDays = (d: Ymd, n: number): Ymd => new Date(utc(d) + n * DAY).toISOString().slice(0, 10);
export const weekday = (d: Ymd) => new Date(utc(d)).getUTCDay();
export const diffDays = (a: Ymd, b: Ymd) => Math.round((utc(a) - utc(b)) / DAY);

const cache = new Map<string, Intl.DateTimeFormat>();
function parts(t: number, tz: string) {
  let f = cache.get(tz);
  if (!f) cache.set(tz, (f = new Intl.DateTimeFormat('en-US-u-ca-gregory-nu-latn', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })));
  return Object.fromEntries(f.formatToParts(t).map((p) => [p.type, p.value]));
}
export const todayIn = (tz: string, now = Date.now()): Ymd => { const p = parts(now, tz); return `${p.year}-${p.month}-${p.day}`; };

/** The real moment at which a wall clock in `tz` shows the given date and time (daylight saving included). */
export function instant(d: Ymd, hhmm: string, tz: string): number {
  const want = Date.parse(`${d}T${hhmm.slice(0, 5)}:00Z`);
  const offset = (t: number) => { const p = parts(t, tz); return Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`) - Math.floor(t / 1000) * 1000; };
  const guess = want - offset(want);
  return want - offset(guess);
}

export interface Plan { study_days: number[]; study_time: string; timezone: string; plan_day: number; plan_date: Ymd }
export const TOTAL = 180;

/** The planned date of every lesson from `plan_day` on, following the chosen study days. */
export function planDates(p: Plan): Map<number, Ymd> {
  const out = new Map<number, Ymd>();
  let d = p.plan_date;
  for (let n = p.plan_day; n <= TOTAL; n++) {
    while (!p.study_days.includes(weekday(d))) d = addDays(d, 1);
    out.set(n, d);
    d = addDays(d, 1);
  }
  return out;
}
/** When the next study begins. `doneToday` moves it to the following study day. A session stays "now" for two hours. */
export function nextStudy(p: Plan, doneToday: boolean, now = Date.now()): { at: number; date: Ymd; isNow: boolean } {
  const today = todayIn(p.timezone, now);
  for (let i = doneToday ? 1 : 0; i < 16; i++) {
    const d = addDays(today, i);
    if (!p.study_days.includes(weekday(d))) continue;
    const at = instant(d, p.study_time, p.timezone);
    if (at > now) return { at, date: d, isNow: false };
    if (now - at < 2 * 3600000) return { at, date: d, isNow: true };
  }
  return { at: now, date: today, isNow: true };
}
/** Consecutive study days ending today; days off never break it. Mirrors the server's rule. */
export function streak(completedOn: (Ymd | null)[], studyDays: number[], today: Ymd): number {
  const done = new Set(completedOn);
  let n = 0, d = today;
  for (let i = 0; i <= 400; i++, d = addDays(d, -1)) {
    if (done.has(d)) n++;
    else if (i > 0 && studyDays.includes(weekday(d))) break;
  }
  return n;
}
export const clock = (s: number) => { const x = Math.max(0, Math.floor(s)); return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; };
export const showDate = (d: Ymd, loc: string | string[], o: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' }) =>
  new Intl.DateTimeFormat(loc, { ...o, timeZone: 'UTC' }).format(utc(d));
export const showTime = (hhmm: string, loc: string | string[]) =>
  new Intl.DateTimeFormat(loc, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).format(Date.parse(`2000-01-01T${hhmm.slice(0, 5)}:00Z`));
