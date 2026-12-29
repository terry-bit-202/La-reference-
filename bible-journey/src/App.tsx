import { Component, lazy, Suspense, useEffect, type ReactNode } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import { supabase } from './lib/supabase';
import { useSession } from './lib/session';
import { useI18n } from './lib/i18n';
import { reportError } from './lib/errors';
import { Loading, Page, Problem } from './components/ui';
import Layout from './components/Layout';
import Auth, { ResetPassword, Setup } from './pages/Auth';
import Dashboard from './pages/Dashboard';

const Onboarding = lazy(() => import('./pages/Onboarding')), JourneyPage = lazy(() => import('./pages/JourneyPage')), Lesson = lazy(() => import('./pages/Lesson')), Exam = lazy(() => import('./pages/Exam'));
const Library = lazy(() => import('./pages/Library')), BookPage = lazy(() => import('./pages/Library').then((m) => ({ default: m.BookPage }))), ReadPage = lazy(() => import('./pages/Library').then((m) => ({ default: m.ReadPage })));
const Notebook = lazy(() => import('./pages/Notebook')), NotePage = lazy(() => import('./pages/Notebook').then((m) => ({ default: m.NotePage }))), Companion = lazy(() => import('./pages/Companion'));
const ProgressPage = lazy(() => import('./pages/ProgressPage')), Certificate = lazy(() => import('./pages/ProgressPage').then((m) => ({ default: m.Certificate }))), Settings = lazy(() => import('./pages/Settings')), Help = lazy(() => import('./pages/Help')), Admin = lazy(() => import('./pages/Admin'));

function NotFound() { const { t } = useI18n(); return <Page title={t('err.notFound')}><Link className="btn-main" to="/">{t('home')}</Link></Page>; }
function Crash() { const { t } = useI18n(); return <div role="alert" className="card mx-auto my-12 max-w-md text-center"><p>{t('err.page')}</p><button className="btn-main mt-4" onClick={() => location.reload()}>{t('retry')}</button></div>; }
class Guard extends Component<{ children: ReactNode; at: string }, { bad: boolean }> {
  state = { bad: false };
  static getDerivedStateFromError() { return { bad: true }; }
  componentDidCatch(e: unknown) {
    // After an update, an open page may ask for a file that no longer exists: load the new version once.
    if (/dynamically imported|Importing a module|Failed to fetch/i.test(String(e)) && !sessionStorage.getItem('bj-reloaded')) { sessionStorage.setItem('bj-reloaded', '1'); location.reload(); return; }
    reportError(e);
  }
  componentDidUpdate(p: { at: string }) { if (p.at !== this.props.at && this.state.bad) this.setState({ bad: false }); }
  render() { return this.state.bad ? <Crash /> : this.props.children; }
}
export default function App() {
  const s = useSession(), loc = useLocation();
  useEffect(() => { const x = setTimeout(() => sessionStorage.removeItem('bj-reloaded'), 10000); return () => clearTimeout(x); }, []);
  if (!supabase) return <Setup />;
  if (s.recovering && s.session) return <ResetPassword />;
  if (s.failed) return <Problem error={new Error('profile')} retry={s.reload} />;
  if (s.loading || (s.session && !s.profile)) return <Loading page />;
  if (!s.session) return <Auth />;
  const wrap = (el: ReactNode) => <Guard at={loc.pathname}><Suspense fallback={<Loading />}>{el}</Suspense></Guard>;
  if (!s.profile!.onboarded) return wrap(<Onboarding />);
  return <Routes><Route element={<Layout />}>
    <Route index element={wrap(<Dashboard />)} /><Route path="journey" element={wrap(<JourneyPage />)} /><Route path="lesson/:day" element={wrap(<Lesson />)} /><Route path="exam/:book" element={wrap(<Exam key={loc.pathname} />)} />
    <Route path="bible" element={wrap(<Library />)} /><Route path="bible/:book" element={wrap(<BookPage />)} /><Route path="bible/:book/:chapter" element={wrap(<ReadPage />)} />
    <Route path="notebook" element={wrap(<Notebook />)} /><Route path="notebook/:id" element={wrap(<NotePage />)} /><Route path="companion" element={wrap(<Companion />)} />
    <Route path="progress" element={wrap(<ProgressPage />)} /><Route path="certificate" element={wrap(<Certificate />)} /><Route path="settings" element={wrap(<Settings />)} /><Route path="help" element={wrap(<Help />)} />
    {s.isAdmin && <Route path="admin/*" element={wrap(<Admin />)} />}<Route path="*" element={<NotFound />} /></Route></Routes>;
}
