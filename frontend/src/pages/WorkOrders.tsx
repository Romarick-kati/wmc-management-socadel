import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, qs } from '../lib/api';
import type { WorkOrder } from '../lib/types';
import { WO_STATUSES } from '../lib/steps';
import { useI18n } from '../i18n';
import { Card, Empty, PageHeader, PriorityBadge, Spinner, StatusBadge } from '../components/ui';

export function WorkOrderTable({ rows }: { rows: WorkOrder[] }) {
  const { t, fmtDate } = useI18n();
  if (!rows.length) return <Empty />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead className="border-b border-slate-100 bg-slate-50/60"><tr>
          <th className="th">{t('f.wo_number')}</th><th className="th">{t('wo.incident')}</th><th className="th">{t('f.intervention_type')}</th><th className="th">{t('f.priority')}</th>
          <th className="th">{t('f.team')}</th><th className="th">{t('f.status')}</th><th className="th">{t('f.intervention_status')}</th><th className="th">{t('f.received_at')}</th>
        </tr></thead>
        <tbody className="divide-y divide-slate-100 motion-rows">
          {rows.map((w) => (
            <tr key={w.id} className="hover:bg-slate-50/70">
              <td className="td font-semibold text-socadel-navy"><Link to={`/work-orders/${w.id}`} className="hover:underline">{w.wo_number}</Link></td>
              <td className="td"><Link to={`/incidents/${w.incident_id}`} className="text-slate-600 hover:underline">{w.incident_number}</Link></td>
              <td className="td text-slate-600">{w.intervention_type}</td>
              <td className="td"><PriorityBadge value={w.priority} /></td>
              <td className="td text-slate-600">{w.team_name ?? '—'}</td>
              <td className="td"><StatusBadge kind="wo" value={w.status} /></td>
              <td className="td"><StatusBadge kind="iv" value={w.intervention_status} /></td>
              <td className="td whitespace-nowrap text-slate-500">{fmtDate(w.created_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function WorkOrders() {
  const { t } = useI18n();
  const [rows, setRows] = useState<WorkOrder[] | null>(null);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  useEffect(() => { api.get<{ data: WorkOrder[] }>(`/work-orders${qs({ q, status })}`).then((r) => setRows(r.data)).catch(() => setRows([])); }, [q, status]);

  return (
    <>
      <PageHeader icon="fa-file-lines" title={t('wo.title')} subtitle={t('wo.hint')}
        actions={<Link to="/work-orders/new" className="btn-primary"><i className="fa-solid fa-plus" />{t('wo.new')}</Link>} />
      <Card className="!p-0">
        <div className="flex flex-wrap gap-3 border-b border-slate-100 p-4">
          <input className="input max-w-xs" placeholder={t('c.search')} value={q} onChange={(e) => setQ(e.target.value)} />
          <select className="input max-w-[12rem]" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">{t('c.all')}</option>{WO_STATUSES.map((s) => <option key={s} value={s}>{t(`wo.${s}`)}</option>)}
          </select>
        </div>
        {rows ? <WorkOrderTable rows={rows} /> : <Spinner />}
      </Card>
    </>
  );
}
