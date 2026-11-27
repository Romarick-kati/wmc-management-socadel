import { useEffect, useRef, useState } from 'react';
import { ApiError, fetchBlob, upload } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useI18n } from '../i18n';

/** Profile photo, name and role, with "change photo" and "sign out". */
export default function UserMenu() {
  const { t } = useI18n();
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadPhoto = () => {
    fetchBlob('/auth/avatar')
      .then((b) => setPhoto((old) => { if (old) URL.revokeObjectURL(old); return URL.createObjectURL(b); }))
      .catch(() => setPhoto(null));
  };
  useEffect(() => { loadPhoto(); }, []);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  async function changePhoto(file: File) {
    setMsg('');
    const form = new FormData();
    form.append('avatar', file);
    try {
      await upload('/auth/avatar', form);
      loadPhoto(); setMsg(t('user.photoSaved'));
    } catch (e) {
      setMsg(e instanceof ApiError && e.status === 422 ? t('user.photoInvalid') : t('c.error'));
    }
  }

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(!open)} className="flex items-center gap-3 rounded-lg px-2 py-1 hover:bg-slate-100" aria-haspopup="menu" aria-expanded={open}>
        {photo ? (
          <img src={photo} alt={t('user.photoAlt')} className="h-9 w-9 rounded-full object-cover ring-2 ring-socadel-yellow" />
        ) : (
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-socadel-navy text-sm font-bold text-socadel-yellow">{user?.full_name.charAt(0)}</span>
        )}
        <span className="hidden text-left leading-tight sm:block">
          <span className="block text-sm font-semibold text-slate-800">{user?.full_name}</span>
          <span className="block text-xs text-slate-500">{user?.email}</span>
        </span>
        <i className="fa-solid fa-chevron-down text-xs text-slate-400" />
      </button>

      {open && (
        <div role="menu" className="absolute right-0 z-40 mt-2 w-64 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
          <div className="border-b border-slate-100 px-4 py-3">
            <div className="text-sm font-semibold text-slate-800">{user?.full_name}</div>
            <div className="text-xs text-slate-500">{user?.email}</div>
          </div>
          <button role="menuitem" onClick={() => fileRef.current?.click()} className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50">
            <i className="fa-solid fa-camera w-4 text-slate-400" />{t('user.changePhoto')}
          </button>
          <button role="menuitem" onClick={logout} className="flex w-full items-center gap-3 border-t border-slate-100 px-4 py-2.5 text-left text-sm font-semibold text-socadel-red hover:bg-red-50">
            <i className="fa-solid fa-right-from-bracket w-4" />{t('c.logout')}
          </button>
          {msg && <div className="border-t border-slate-100 px-4 py-2 text-xs text-slate-600">{msg}</div>}
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) changePhoto(f); e.target.value = ''; }} />
        </div>
      )}
    </div>
  );
}
