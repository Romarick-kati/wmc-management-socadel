import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useI18n } from '../i18n';
import Notifications from '../components/Notifications';
import UploadBanner from '../components/UploadBanner';
import { useAuth } from '../lib/auth';
import { api } from '../lib/api';
import UserMenu from '../components/UserMenu';
import OfflineBanner from '../components/OfflineBanner';

/** Each entry is shown only when the signed-in role may use its module (see /api/config). */
const NAV: { group: string; items: { to: string; icon: string; key: string; module: string | null }[] }[] = [
  { group: 'nav.workspace', items: [
    { to: '/', icon: 'fa-gauge-high', key: 'nav.overview', module: null },
    { to: '/incidents', icon: 'fa-triangle-exclamation', key: 'nav.incidents', module: 'reception' },
    { to: '/attachments', icon: 'fa-paperclip', key: 'nav.attachments', module: null },
    { to: '/map', icon: 'fa-map-location-dot', key: 'nav.map', module: 'maps' },
    { to: '/analytics', icon: 'fa-chart-line', key: 'nav.analytics', module: null },
  ] },
  { group: 'nav.operations', items: [
    { to: '/coordination', icon: 'fa-diagram-project', key: 'nav.coordination', module: 'orientation' },
    { to: '/work-orders', icon: 'fa-file-lines', key: 'nav.workOrders', module: 'work_orders' },
    { to: '/teams', icon: 'fa-people-group', key: 'nav.teams', module: 'work_orders' },
  ] },
  { group: 'nav.control', items: [
    { to: '/network', icon: 'fa-network-wired', key: 'nav.network', module: 'network' },
    { to: '/validation', icon: 'fa-circle-check', key: 'nav.validation', module: 'validation' },
    { to: '/reports', icon: 'fa-chart-column', key: 'nav.reports', module: 'reporting' },
    { to: '/workflow', icon: 'fa-route', key: 'nav.workflow', module: null },
  ] },
  { group: 'nav.admin', items: [
    { to: '/trash', icon: 'fa-box-archive', key: 'nav.trash', module: 'trash' },
    { to: '/database', icon: 'fa-database', key: 'nav.database', module: 'settings' },
  ] },
];

function DoualaClock() {
  const { t } = useI18n();
  const [now, setNow] = useState(new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 15000); return () => clearInterval(id); }, []);
  const hm = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' }).format(now);
  return (
    <span className="hidden items-center gap-1.5 text-xs text-slate-500 lg:flex" title={t('clock.title')}>
      <i className="fa-regular fa-clock" aria-hidden="true" />{t('clock.douala')} <span className="font-semibold tabular-nums text-socadel-navy">{hm}</span>
    </span>
  );
}

export default function AppLayout() {
  const location = useLocation();
  const { pathname } = location;
  const { t, lang, setLang } = useI18n();
  const { config } = useAuth();
  const can = (m: string | null) => !config || m === null || (config.allowed[m] ?? false);
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');

  const changeLang = (l: 'fr' | 'en') => {
    setLang(l);
    api.put('/auth/language', { language: l }).catch(() => undefined);
  };

  const side = (
    <aside className="flex h-full w-64 flex-col bg-socadel-navy text-slate-200">
      <div className="p-4">
        <div className="rounded-xl bg-white px-4 py-3">
          <img src="/socadel-logo.png" alt={t('login.logoAlt')} className="mx-auto h-16 w-auto" />
        </div>
        <p className="mt-3 text-center text-[11px] font-semibold uppercase tracking-[0.18em] text-socadel-yellow">{t('app.name')}</p>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 pb-4">
        {NAV.map((g) => g.items.some((i) => can(i.module)) && (
          <div key={g.group} className="mb-4">
            <p className="mx-3 mb-1 mt-4 flex items-center gap-2 border-b border-white/10 pb-1.5 text-[11px] font-extrabold uppercase tracking-[0.16em] text-socadel-yellow">{t(g.group)}</p>
            {g.items.filter((i) => can(i.module)).map((it) => (
              <NavLink key={it.to} to={it.to} end={it.to === '/'} onClick={() => setOpen(false)}
                className={({ isActive }) => `group relative mb-0.5 flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? 'bg-white/10 text-white' : 'font-medium text-slate-200 hover:bg-white/5 hover:text-white'}`}>
                {({ isActive }) => (
                  <>
                    {isActive && <span className="absolute left-0 top-1.5 h-6 w-1 rounded-r bg-socadel-yellow" />}
                    <i className={`fa-solid ${it.icon} w-5 text-center ${isActive ? 'text-socadel-yellow' : 'text-slate-400 group-hover:text-slate-200'}`} />
                    <span className="flex-1">{t(it.key)}</span>
                  </>
                )}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      {can('settings') && (
        <div className="border-t border-white/10 p-3">
          <NavLink to="/settings" onClick={() => setOpen(false)} className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${isActive ? 'bg-white/10 text-white' : 'text-slate-300 hover:bg-white/5'}`}>
            <i className="fa-solid fa-gear w-5 text-center text-slate-400" />{t('nav.settings')}
          </NavLink>
        </div>
      )}
    </aside>
  );

  return (
    <div className="flex h-full">
      <div className="hidden lg:block">{side}</div>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <div className="relative h-full w-64">{side}</div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 lg:px-6">
          <button className="btn-ghost !px-3 lg:hidden" onClick={() => setOpen(true)} aria-label={t('a11y.menu')}><i className="fa-solid fa-bars" /></button>
          {/* back: one step back in the history of the session (hidden on the first page of the session) */}
          {location.key !== 'default' && (
            <button type="button" className="btn-outline !px-3 !py-2 whitespace-nowrap" onClick={() => nav(-1)} aria-label={t('a11y.back')}>
              <i className="fa-solid fa-arrow-left" aria-hidden="true" /><span className="hidden sm:inline">{t('a11y.back')}</span>
            </button>
          )}
          <form className="relative min-w-0 max-w-xl flex-1" onSubmit={(e) => { e.preventDefault(); nav(`/incidents?q=${encodeURIComponent(q)}`); }}>
            <i className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input className="input !pl-9" placeholder={t('top.search')} value={q} onChange={(e) => setQ(e.target.value)} />
          </form>
          <div className="ml-auto flex items-center gap-3">
            <div className="flex items-center gap-2">
              <i className="fa-solid fa-globe hidden text-slate-400 sm:inline" aria-hidden="true" />
              <div className="flex overflow-hidden rounded-lg border border-slate-300 text-xs font-bold" role="group" aria-label={t('lang.group')} title={t('lang.switch')}>
                {([['fr', 'FR', 'Français'], ['en', 'EN', 'English']] as const).map(([l, code, name]) => (
                  <button key={l} onClick={() => changeLang(l)} aria-pressed={lang === l} title={name}
                    className={`px-3 py-1.5 ${lang === l ? 'bg-socadel-navy text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}>{code}</button>
                ))}
              </div>
            </div>
            <DoualaClock />
            <Notifications />
            <div className="border-l border-slate-200 pl-3"><UserMenu /></div>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto p-4 lg:p-6"><OfflineBanner />
          <div key={pathname} className="motion-page"><Outlet /></div>
          <UploadBanner /></main>
      </div>
    </div>
  );
}
