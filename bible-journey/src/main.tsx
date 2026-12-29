import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@fontsource-variable/figtree';
import '@fontsource-variable/literata';
import '@fontsource-variable/noto-naskh-arabic';
import './index.css';
import App from './App';
import { I18nProvider } from './lib/i18n';
import { SessionProvider } from './lib/session';
import { ToastProvider } from './components/ui';
import { watchErrors } from './lib/errors';

watchErrors();
const client = new QueryClient({ defaultOptions: { queries: { networkMode: 'offlineFirst', retry: 2, staleTime: 30000, refetchOnWindowFocus: true }, mutations: { networkMode: 'always' } } });
createRoot(document.getElementById('root')!).render(<StrictMode><QueryClientProvider client={client}><BrowserRouter><I18nProvider><ToastProvider><SessionProvider><App /></SessionProvider></ToastProvider></I18nProvider></BrowserRouter></QueryClientProvider></StrictMode>);
if ('serviceWorker' in navigator && import.meta.env.PROD) addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => { /* the app still works online */ }); });
