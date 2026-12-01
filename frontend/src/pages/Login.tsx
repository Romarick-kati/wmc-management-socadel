import { useState } from 'react';
import { ApiError } from '../lib/api';
import { MiniSpinner } from '../components/MiniSpinner';
import { useAuth } from '../lib/auth';
import { useI18n } from '../i18n';

export default function Login() {
  const { t, lang, setLang } = useI18n();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      await login(email, password);
    } catch (err) {
      setError(err instanceof ApiError && err.status === 0 ? t('login.unreachable') : t('login.failed'));
    } finally { setBusy(false); }
  }

  return (
    <div className="grid min-h-full lg:grid-cols-2">
      <div className="relative hidden flex-col items-center justify-center bg-socadel-navy p-12 text-white lg:flex">
        <div className="rounded-2xl bg-white px-10 py-8 shadow-xl"><img src="/socadel-logo.png" alt={t('login.logoAlt')} className="h-48 w-auto" /></div>
        <h2 className="mt-8 text-2xl font-bold">{t('app.name')}</h2>
        <p className="mt-2 text-sm uppercase tracking-[0.25em] text-socadel-yellow">{t('app.short')}</p>
        <div className="absolute bottom-0 left-0 h-1.5 w-full bg-gradient-to-r from-socadel-green via-socadel-yellow to-socadel-red" />
      </div>
      <div className="flex items-center justify-center p-6">
        <form onSubmit={submit} className="card w-full max-w-xl p-12 shadow-lg">
          <div className="mb-6 flex items-start justify-between">
            <div>
              <img src="/socadel-logo.png" alt={t('login.logoAlt')} className="mb-4 h-14 lg:hidden" />
              <h1 className="text-2xl font-bold text-socadel-navy">{t('login.title')}</h1>
              <p className="text-sm text-slate-500">{t('login.subtitle')}</p>
            </div>
            <div className="flex items-center gap-2">
              <i className="fa-solid fa-globe text-slate-400" aria-hidden="true" />
              <div className="flex overflow-hidden rounded-lg border border-slate-300 text-xs font-bold" role="group" aria-label={t('lang.group')} title={t('lang.switch')}>
                {([['fr', 'FR', 'Français'], ['en', 'EN', 'English']] as const).map(([l, code, name]) => (
                  <button type="button" key={l} onClick={() => setLang(l)} aria-pressed={lang === l} title={name}
                    className={`px-2.5 py-1 ${lang === l ? 'bg-socadel-navy text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}>{code}</button>
                ))}
              </div>
            </div>
          </div>
          <label className="label">{t('login.email')}</label>
          <input className="input mb-5 !py-3 text-base" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <label className="label">{t('login.password')}</label>
          <input className="input mb-5 !py-3 text-base" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          {error && <p className="mb-3 text-sm text-red-600"><i className="fa-solid fa-circle-exclamation mr-1" />{error}</p>}
          <button className="btn-primary w-full !py-3 text-base" disabled={busy}>{busy && <MiniSpinner />}{t('login.submit')}</button>
        </form>
      </div>
    </div>
  );
}
