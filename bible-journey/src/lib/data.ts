import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { db, ok } from './supabase';
import { useI18n, type Lang } from './i18n';
import { useSession, type Profile } from './session';
import { BOOK_IDS } from '../i18n/books';
import { diffDays, planDates, streak, todayIn, TOTAL } from './dates';
import { loadTranslations } from './bible';

export interface LessonRow { day: number; book_ids: string[]; readings: string[]; passage: string; key_verses: string[] }
export interface QuizQ { type: 'mc' | 'tf'; q: string; options?: string[]; answer: number | boolean; why: string }
export interface LessonContent { day: number; lang: Lang; title: string; intro: string; explanation: string; principles: string[]; applications: string[]; reflections: string[]; prayer: string; quiz: QuizQ[]; status: string; source: string }
export interface BookContent { book_id: string; lang: Lang; author: string; summary: string; history: string; message: string; characters: { name: string; about: string }[]; status: string; source: string }
export interface Progress { day: number; step: number; seconds_spent: number; quiz_score: number | null; completed_at: string | null; completed_on: string | null }
export interface ExamResult { id: string; type: 'mc' | 'tf' | 'short'; cat: 'people' | 'message' | 'application' | 'knowledge'; q: string; options?: string[]; given: unknown; correct: boolean; answer: number | boolean | string; why: string }
export interface Attempt { id: string; book_id: string; score: number; passed: boolean; created_at: string }

const forever = { staleTime: Infinity, gcTime: Infinity };
/** Picks the learner's language when a published translation exists, otherwise English. */
export const pick = <T extends { lang: string }>(rows: T[], lang: string) => rows.find((r) => r.lang === lang) ?? rows.find((r) => r.lang === 'en') ?? null;

export const useTranslations = () => useQuery({ queryKey: ['translations'], queryFn: loadTranslations, ...forever });

export function useCurriculum() {
  const { lang } = useI18n();
  return useQuery({
    queryKey: ['curriculum', lang], ...forever,
    queryFn: async () => {
      const [lessons, titles] = await Promise.all([
        ok(db.from('lessons').select('*').order('day')) as Promise<LessonRow[]>,
        ok(db.from('lesson_content').select('day, lang, title').eq('status', 'published').in('lang', [lang, 'en'])) as Promise<{ day: number; lang: string; title: string }[]>,
      ]);
      const title = new Map<number, string>();
      for (const t of titles) if (t.lang === lang || !title.has(t.day)) title.set(t.day, t.title);
      const daysOf = Object.fromEntries(BOOK_IDS.map((b) => [b, lessons.filter((l) => l.book_ids.includes(b)).map((l) => l.day)]));
      return { lessons, title, daysOf };
    },
  });
}
export const useLesson = (day: number) => {
  const { lang } = useI18n();
  return useQuery({
    queryKey: ['lesson', day, lang], staleTime: 3600000,
    queryFn: async () => pick(await ok(db.from('lesson_content').select('*').eq('day', day).eq('status', 'published').in('lang', [lang, 'en'])) as LessonContent[], lang),
  });
};
export const useBookContent = (book: string) => {
  const { lang } = useI18n();
  return useQuery({
    queryKey: ['book', book, lang], staleTime: 3600000,
    queryFn: async () => pick(await ok(db.from('book_content').select('*').eq('book_id', book).eq('status', 'published').in('lang', [lang, 'en'])) as BookContent[], lang),
  });
};
export const useProgressRows = () => {
  const { session } = useSession();
  return useQuery({ queryKey: ['progress', session!.user.id], queryFn: async () => ok(db.from('lesson_progress').select('day, step, seconds_spent, quiz_score, completed_at, completed_on').order('day')) as Promise<Progress[]> });
};
export const useAttempts = () => {
  const { session } = useSession();
  return useQuery({ queryKey: ['attempts', session!.user.id], queryFn: async () => ok(db.from('exam_attempts').select('id, book_id, score, passed, created_at').order('created_at', { ascending: false })) as Promise<Attempt[]> });
};

export type NextStep = { type: 'exam'; book: string } | { type: 'lesson'; day: number } | { type: 'finished' };
export interface Journey {
  lessons: LessonRow[]; title: Map<number, string>; daysOf: Record<string, number[]>;
  rows: Map<number, Progress>; best: Map<string, number>; done: number; next: NextStep; currentBook: string;
  examsDue: string[]; examOpen: (b: string) => boolean; lessonOpen: (d: number) => boolean;
  plan: Map<number, string>; today: string; doneToday: boolean; behind: number; streak: number; percent: number;
}
export function buildJourney(c: { lessons: LessonRow[]; title: Map<number, string>; daysOf: Record<string, number[]> }, progress: Progress[], attempts: Attempt[], p: Profile): Journey {
  const rows = new Map(progress.map((r) => [r.day, r]));
  const isDone = (d: number) => !!rows.get(d)?.completed_at;
  const best = new Map<string, number>();
  for (const a of attempts) best.set(a.book_id, Math.max(best.get(a.book_id) ?? 0, a.score));
  const passed = (b: string) => (best.get(b) ?? 0) >= 70;
  const examOpen = (b: string) => c.daysOf[b].length > 0 && c.daysOf[b].every(isDone);
  const examsDue = BOOK_IDS.filter((b) => examOpen(b) && !passed(b));
  const firstOpen = c.lessons.find((l) => !isDone(l.day))?.day ?? TOTAL + 1;
  const lessonOpen = (d: number) => isDone(d) || (d === firstOpen && !examsDue.some((b) => Math.max(...c.daysOf[b]) < d));
  const next: NextStep = examsDue.length ? { type: 'exam', book: examsDue[0] } : firstOpen > TOTAL ? { type: 'finished' } : { type: 'lesson', day: firstOpen };
  const today = todayIn(p.timezone), plan = planDates(p);
  const done = progress.filter((r) => r.completed_at).length;
  const behind = c.lessons.filter((l) => !isDone(l.day) && plan.has(l.day) && diffDays(today, plan.get(l.day)!) > 0).length;
  return {
    ...c, rows, best, done, next, examsDue, examOpen, lessonOpen, plan, today, behind,
    currentBook: next.type === 'exam' ? next.book : c.lessons[Math.min(firstOpen, TOTAL) - 1]?.book_ids[0] ?? 'GEN',
    doneToday: progress.some((r) => r.completed_on === today),
    streak: streak(progress.map((r) => r.completed_on), p.study_days, today),
    percent: Math.floor((done / TOTAL) * 100),
  };
}
export function useJourney() {
  const c = useCurriculum(), pr = useProgressRows(), at = useAttempts(), { profile } = useSession();
  const data = useMemo(() => (c.data && pr.data && at.data && profile ? buildJourney(c.data, pr.data, at.data, profile) : null), [c.data, pr.data, at.data, profile]);
  return { data, error: c.error ?? pr.error ?? at.error, refetch: () => { void c.refetch(); void pr.refetch(); void at.refetch(); } };
}
