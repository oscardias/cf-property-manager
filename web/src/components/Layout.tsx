import { Building2, FileText, Globe, Handshake, LayoutDashboard, Menu, MessagesSquare, Users, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { useFormat } from '../lib/format';
import { useI18n, type Locale, type TranslationKey } from '../lib/i18n';
import { useUser } from '../lib/user';
import { cx } from './ui';

const NAV: { to: string; labelKey: TranslationKey; icon: typeof LayoutDashboard; end?: boolean }[] = [
  { to: '/', labelKey: 'nav.dashboard', icon: LayoutDashboard, end: true },
  { to: '/properties', labelKey: 'nav.properties', icon: Building2 },
  { to: '/leases', labelKey: 'nav.leases', icon: FileText },
  { to: '/tenants', labelKey: 'nav.tenants', icon: Users },
  { to: '/agencies', labelKey: 'nav.agencies', icon: Handshake },
  { to: '/messages', labelKey: 'nav.messages', icon: MessagesSquare },
];

const LOCALE_OPTIONS: { id: Locale; label: string }[] = [
  { id: 'pt-BR', label: 'PT-BR' },
  { id: 'en', label: 'EN' },
];

function LanguageSwitcher({ variant = 'sidebar' }: { variant?: 'sidebar' | 'header' }) {
  const { locale, setLocale, t } = useI18n();

  if (variant === 'header') {
    return (
      <div
        className="ml-auto inline-flex items-center rounded-md bg-slate-100 p-0.5 text-xs font-medium"
        role="group"
        aria-label={t('app.language')}
      >
        {LOCALE_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => setLocale(opt.id)}
            aria-pressed={locale === opt.id}
            className={cx(
              'rounded px-2 py-1 transition-colors',
              locale === opt.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900',
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className="px-3 pb-3">
      <div
        className="flex items-center justify-between gap-2 rounded-md bg-slate-800/70 px-2.5 py-1.5"
        role="group"
        aria-label={t('app.language')}
      >
        <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
          <Globe className="size-3.5" />
          {t('app.language')}
        </span>
        <div className="inline-flex rounded bg-slate-900/70 p-0.5">
          {LOCALE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setLocale(opt.id)}
              aria-pressed={locale === opt.id}
              className={cx(
                'rounded px-2 py-0.5 text-xs font-medium transition-colors',
                locale === opt.id ? 'bg-indigo-500 text-white' : 'text-slate-400 hover:text-white',
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const user = useUser();
  const { t } = useI18n();
  const fmt = useFormat();

  return (
    <div className="flex h-full flex-col bg-slate-900 text-slate-300">
      <div className="flex items-center gap-2.5 px-5 py-5">
        <div className="flex size-8 items-center justify-center rounded-lg bg-indigo-500 text-white">
          <Building2 className="size-4.5" />
        </div>
        <div>
          <div className="text-sm font-semibold text-white">{t('app.title')}</div>
          <div className="text-xs text-slate-400">{t('app.subtitle')}</div>
        </div>
      </div>
      <nav className="flex-1 space-y-0.5 px-3">
        {NAV.map(({ to, labelKey, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              cx(
                'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                isActive ? 'bg-slate-800 text-white' : 'hover:bg-slate-800/60 hover:text-white',
              )
            }
          >
            <Icon className="size-4.5 shrink-0" />
            {t(labelKey)}
          </NavLink>
        ))}
      </nav>
      <LanguageSwitcher />
      <div className="border-t border-slate-800 px-5 py-4">
        <div className="truncate text-sm font-medium text-white">{user.name ?? user.email}</div>
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span className="truncate">{user.email}</span>
          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-300">{fmt.role(user.role)}</span>
        </div>
      </div>
    </div>
  );
}

export default function Layout() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  useEffect(() => setOpen(false), [location.pathname]);

  return (
    <div className="min-h-screen">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-60 lg:block">
        <Sidebar />
      </aside>

      {/* Mobile sidebar */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/60" onClick={() => setOpen(false)} />
          <aside className="relative h-full w-64">
            <Sidebar onNavigate={() => setOpen(false)} />
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="absolute right-3 top-5 text-slate-400 hover:text-white"
              aria-label={t('nav.closeMenu')}
            >
              <X className="size-5" />
            </button>
          </aside>
        </div>
      )}

      <div className="lg:pl-60">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
          <button type="button" onClick={() => setOpen(true)} aria-label={t('nav.openMenu')} className="text-slate-600">
            <Menu className="size-5" />
          </button>
          <span className="text-sm font-semibold">{t('app.title')}</span>
          <LanguageSwitcher variant="header" />
        </header>
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
