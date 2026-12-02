import { Link } from 'react-router-dom';
import { useI18n } from '../i18n';
import type { Incident } from '../lib/types';
import { Empty, PriorityBadge, StatusBadge } from './ui';

export default function IncidentTable({ rows, compact = false }: { rows: Incident[]; compact?: boolean }) {
  const { t, fmtDate } = useI18n();
  if (!rows.length) return <Empty />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead className="border-b border-slate-100 bg-slate-50/60">
          <tr>
            <th className="th">{t('inc.number')}</th><th className="th">{t('f.location')}</th>{!compact && <th className="th">{t('f.channel')}</th>}
            <th className="th">{t('f.priority')}</th><th className="th">{t('f.status')}</th>{!compact && <th className="th">{t('inc.nextStep')}</th>}<th className="th">{t('f.received_at')}</th><th className="th" />
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 motion-rows">
          {rows.map((r) => (
            <tr key={r.id} className="hover:bg-slate-50/70">
              <td className="td whitespace-nowrap font-semibold text-socadel-navy"><Link to={`/incidents/${r.id}`} className="hover:underline">{r.incident_number}</Link></td>
              <td className="td max-w-[14rem] truncate text-slate-700">{r.location || <span className="text-slate-400">—</span>}</td>
              {!compact && <td className="td text-slate-600">{r.channel ? t(`ch.${r.channel}`) : '—'}</td>}
              <td className="td"><PriorityBadge value={r.priority} /></td>
              <td className="td"><StatusBadge kind="st" value={r.status} /></td>
              {!compact && <td className="td text-xs text-slate-500">{r.status === 'Closed' ? '—' : t(`w.${r.current_step}`)}</td>}
              <td className="td whitespace-nowrap text-slate-500">{fmtDate(r.received_at)}</td>
              <td className="td text-right"><Link to={`/incidents/${r.id}`} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-socadel-blue/30 text-socadel-blue transition hover:border-socadel-blue hover:bg-socadel-blue hover:text-white" aria-label={t('c.view')}><i className="fa-solid fa-arrow-right" aria-hidden="true" /></Link></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
