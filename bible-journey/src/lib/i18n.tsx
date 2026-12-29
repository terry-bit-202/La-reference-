import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import en from '../i18n/en.json';
import { supabase } from './supabase';

export type Lang = 'en' | 'fr' | 'rn' | 'rw' | 'sw' | 'de' | 'ar';
export type Key = keyof typeof en;
export const LANGS: { id: Lang; name: string }[] = [
  { id: 'en', name: 'English' }, { id: 'fr', name: 'Français' }, { id: 'rn', name: 'Ikirundi' }, { id: 'rw', name: 'Ikinyarwanda' },
  { id: 'sw', name: 'Kiswahili' }, { id: 'de', name: 'Deutsch' }, { id: 'ar', name: 'العربية' },
];
type Dict = Record<string, string>;
const files = import.meta.glob<{ default: Dict }>('../i18n/*.json');
const isLang = (l: unknown): l is Lang => LANGS.some((x) => x.id === l);

export function guessLang(): Lang {
  const saved = localStorage.getItem('bj-lang');
  if (isLang(saved)) return saved;
  for (const l of navigator.languages ?? []) { const s = l.slice(0, 2); if (isLang(s)) return s; }
  return 'en';
}
/** Kirundi and Kinyarwanda dates are missing from some browsers; French dates are widely understood there. */
export const locale = (l: Lang) => (l === 'ar' ? 'ar-u-nu-latn' : l === 'rn' || l === 'rw' ? [l, 'fr'] : l === 'en' ? 'en-GB' : l);

type T = (key: Key, vars?: Record<string, string | number>) => string;
const Ctx = createContext<{ lang: Lang; setLang: (l: Lang) => void; t: T; dir: 'ltr' | 'rtl' }>(null!);
export const useI18n = () => useContext(Ctx);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(guessLang);
  const [dict, setDict] = useState<{ lang: Lang; d: Dict }>({ lang: 'en', d: en });
  useEffect(() => {
    let live = true;
    localStorage.setItem('bj-lang', lang);
    (async () => {
      const base = lang === 'en' ? en : { ...en, ...(await files[`../i18n/${lang}.json`]()).default };
      if (!live) return;
      setDict({ lang, d: base });
      document.documentElement.lang = lang;
      document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
      // Wording corrected by administrators replaces the built-in wording.
      const { data } = (await supabase?.from('ui_strings').select('key, value').eq('lang', lang)) ?? { data: null };
      if (live && data?.length) setDict({ lang, d: { ...base, ...Object.fromEntries(data.map((r) => [r.key, r.value])) } });
    })().catch(() => { /* offline: built-in wording stays */ });
    return () => { live = false; };
  }, [lang]);
  const t = useCallback<T>((key, vars) => {
    let s = dict.d[key] ?? en[key] ?? key;
    if (vars) for (const k in vars) s = s.replaceAll(`{${k}}`, String(vars[k]));
    return s;
  }, [dict]);
  const value = useMemo(() => ({ lang, setLang, t, dir: (lang === 'ar' ? 'rtl' : 'ltr') as 'ltr' | 'rtl' }), [lang, t]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
