import { Lock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { BrowserRouter, Link, Route, Routes } from 'react-router';
import { FeedbackProvider } from './components/feedback';
import Layout from './components/Layout';
import { Button, EmptyState, Spinner } from './components/ui';
import { ApiError, api } from './lib/api';
import { ConfigContext, DEFAULT_CONFIG, type AppConfig } from './lib/config';
import { useI18n } from './lib/i18n';
import { UserContext } from './lib/user';
import AgenciesPage from './pages/Agencies';
import DashboardPage from './pages/Dashboard';
import LeasesPage from './pages/Leases';
import MessagesPage from './pages/Messages';
import PropertiesPage from './pages/Properties';
import PropertyDetailPage from './pages/PropertyDetail';
import TenantsPage from './pages/Tenants';
import type { User } from './types';

function NotFound() {
  const { t } = useI18n();
  return (
    <EmptyState
      title={t('notFound.title')}
      description={t('notFound.description')}
      action={
        <Link to="/" className="text-sm font-medium text-indigo-600 hover:text-indigo-700">
          {t('notFound.back')}
        </Link>
      }
    />
  );
}

export default function App() {
  const { t, locale, setLocale, applyDefaultLocale } = useI18n();
  const [user, setUser] = useState<User | null>(null);
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [error, setError] = useState<{ status: number; message: string } | null>(null);

  useEffect(() => {
    Promise.all([
      api.get<User>('/me'),
      // Older Workers without /config still work with the built-in defaults.
      api.get<AppConfig>('/config').catch(() => DEFAULT_CONFIG),
    ])
      .then(([me, cfg]) => {
        applyDefaultLocale(cfg.default_locale);
        setConfig(cfg);
        setUser(me);
      })
      .catch((e) => setError({ status: e instanceof ApiError ? e.status : 0, message: (e as Error).message }));
  }, [applyDefaultLocale]);

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
            <Lock className="size-5" />
          </div>
          <h1 className="text-lg font-semibold">
            {error.status === 401 ? t('auth.notSignedIn') : t('auth.unableToLoad')}
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            {error.status === 401 ? t('auth.sessionError') : error.message}
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <Button onClick={() => window.location.reload()}>{t('auth.reload')}</Button>
            <Button variant="secondary" onClick={() => setLocale(locale === 'pt-BR' ? 'en' : 'pt-BR')}>
              {locale === 'pt-BR' ? 'EN' : 'PT-BR'}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!user || !config) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner className="size-6" />
      </div>
    );
  }

  return (
    <ConfigContext.Provider value={config}>
    <UserContext.Provider value={user}>
      <FeedbackProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<DashboardPage />} />
              <Route path="properties" element={<PropertiesPage />} />
              <Route path="properties/:id" element={<PropertyDetailPage />} />
              <Route path="leases" element={<LeasesPage />} />
              <Route path="tenants" element={<TenantsPage />} />
              <Route path="agencies" element={<AgenciesPage />} />
              <Route path="messages" element={<MessagesPage />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </FeedbackProvider>
    </UserContext.Provider>
    </ConfigContext.Provider>
  );
}
