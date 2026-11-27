import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, post } from '../lib/api';
import { useI18n } from '../i18n';

interface Notif { id: number; event_type: string; incident_id: number | null; reference: string | null; created_at: string; is_read: boolean }

/** Bell in the header: what happened (new incident, access request, ...) for the signed-in profile. */
export default function Notifications() {
  const { t, fmtDate } = useI18n();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Notif[]>([]);
  const [unread, setUnread] = useState(0);
  const ref = useRef<HTMLDivElement>(null);

  const load = () => api.get<{ data: Notif[]; unread: number }>('/notifications').then((r) => { setRows(r.data); setUnread(r.unread); }).catch(() => undefined);
  useEffect(() => { load(); const id = setInterval(load, 60000); return () => clearInterval(id); }, []);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h);
  }, []);

  const go = async (n: Notif) => {
    if (!n.is_read) await post(`/notifications/${n.id}/read`).catch(() => undefined);
    setOpen(false);
    if (n.incident_id) nav(`/incidents/${n.incident_id}`);
    else if (n.event_type === 'access_requested') nav('/settings');
    load();
  };

  return (
    <div className="relative" ref={ref}>
      <button className="btn-ghost relative !px-3" onClick={() => { setOpen(!open); load(); }} aria-label={t('notif.title')} title={t('notif.title')}>
        <i className="fa-solid fa-bell" />
        {unread > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-socadel-red px-1 text-[10px] font-bold text-white">{unread}</span>}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-96 max-w-[90vw] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
            <span className="text-sm font-bold text-socadel-navy">{t('notif.title')}{unread > 0 && <span className="font-normal text-slate-500"> · {unread} {t('notif.unread')}</span>}</span>
            {unread > 0 && <button className="text-xs font-semibold text-socadel-blue hover:underline" onClick={() => post('/notifications/read-all').then(load)}>{t('notif.markAll')}</button>}
          </div>
          <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
            {rows.length === 0 && <li className="px-4 py-6 text-center text-sm text-slate-400">{t('notif.empty')}</li>}
            {rows.map((n) => (
              <li key={n.id}>
                <button onClick={() => go(n)} className={`flex w-full gap-3 px-4 py-3 text-left hover:bg-slate-50 ${n.is_read ? '' : 'bg-blue-50/60'}`}>
                  <span className={`mt-1.5 h-2 w-2 flex-none rounded-full ${n.is_read ? 'bg-transparent' : 'bg-socadel-blue'}`} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-slate-800">{t(`notif.${n.event_type}`)}</span>
                    <span className="block truncate text-xs text-slate-500">{n.reference ?? ''} · {fmtDate(n.created_at)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
