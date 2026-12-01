import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, post } from '../lib/api';
import { useI18n } from '../i18n';
import { useAuth } from '../lib/auth';
import { ApiError } from '../lib/api';
import { Card, Empty, Notice, PageHeader, Spinner } from '../components/ui';

interface TrashIncident { id: number; incident_number: string; location: string | null; status: string; priority: string | null; deleted_at: string; deleted_reason: string; deleted_by_name: string | null }
interface TrashWo { id: number; wo_number: string; incident_id: number; intervention_type: string; status: string; deleted_at: string; deleted_reason: string; deleted_by_name: string | null }

export default function Trash() {
  const { t, fmtDate } = useI18n();
  const canView = ['administrator', 'wmc_operator'].includes(useAuth().user?.role ?? '');
  const reasonText = (r: string) => (r.startsWith('AUTO:incident:') ? `${t('trash.autoIncident')} ${r.slice('AUTO:incident:'.length)}` : r);
  const [data, setData] = useState<{ incidents: TrashIncident[]; work_orders: TrashWo[] } | null>(null);
  const [msg, setMsg] = useState('');
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const match = (...v: (string | null | undefined)[]) => !needle || v.some((x) => (x ?? '').toLowerCase().includes(needle));
  const load = useCallback(() => { api.get<{ incidents: TrashIncident[]; work_orders: TrashWo[] }>('/trash').then(setData).catch(() => setData({ incidents: [], work_orders: [] })); }, []);
  useEffect(load, [load]);

  const restore = async (kind: 'incidents' | 'work-orders', id: number) => {
    try {
      await post(`/trash/${kind}/${id}/restore`);
      setMsg(t('trash.restored'));
    } catch (e) {
      setMsg(e instanceof ApiError && e.status === 409 ? t('trash.restoreParentFirst') : t('c.error'));
    }
    load();
  };

  if (!canView) return <Notice tone="amber" icon="fa-lock">{t('set.adminOnly')}</Notice>;
  if (!data) return <Spinner />;
  const empty = data.incidents.length === 0 && data.work_orders.length === 0;

  return (
    <>
      <PageHeader icon="fa-box-archive" title={t('trash.title')} subtitle={t('trash.subtitle')} />
      <div className="mb-4"><input className="input max-w-xl" placeholder={t('arch.search')} value={q} onChange={(e) => setQ(e.target.value)} /></div>
      {msg && <div className="mb-4"><Notice tone="blue" icon="fa-circle-check">{msg}</Notice></div>}
      {empty ? <Card><Empty text={t('trash.empty')} /></Card> : (
        <div className="space-y-4">
          {data.incidents.length > 0 && (
            <Card title={t('trash.incidents')} icon="fa-triangle-exclamation" className="!p-0">
              <div className="overflow-x-auto"><table className="w-full">
                <thead className="border-b border-slate-100 bg-slate-50/60"><tr>
                  <th className="th">{t('inc.number')}</th><th className="th">{t('f.location')}</th><th className="th">{t('f.status')}</th>
                  <th className="th">{t('trash.archivedAt')}</th><th className="th">{t('trash.by')}</th><th className="th">{t('trash.reason')}</th><th className="th" />
                </tr></thead>
                <tbody className="divide-y divide-slate-100 motion-rows">{data.incidents.filter((r) => match(r.incident_number, r.location, r.deleted_reason)).map((r) => (
                  <tr key={r.id}>
                    <td className="td font-semibold text-socadel-navy">{r.incident_number}</td>
                    <td className="td">{r.location ?? '—'}</td>
                    <td className="td text-xs">{t(`st.${r.status}`)}</td>
                    <td className="td whitespace-nowrap text-xs">{fmtDate(r.deleted_at)}</td>
                    <td className="td text-xs">{r.deleted_by_name ?? '—'}</td>
                    <td className="td max-w-xs text-xs text-slate-600">{reasonText(r.deleted_reason)}</td>
                    <td className="td whitespace-nowrap text-right">
                      <Link to={`/archives/${r.id}`} className="btn-ghost !py-1 mr-1" title={t('c.view')}><i className="fa-solid fa-eye" /></Link>
                      <button className="btn-primary !py-1" onClick={() => restore('incidents', r.id)}><i className="fa-solid fa-rotate-left" />{t('trash.restore')}</button>
                    </td>
                  </tr>
                ))}</tbody>
              </table></div>
            </Card>
          )}
          {data.work_orders.length > 0 && (
            <Card title={t('trash.workOrders')} icon="fa-file-lines" className="!p-0">
              <div className="overflow-x-auto"><table className="w-full">
                <thead className="border-b border-slate-100 bg-slate-50/60"><tr>
                  <th className="th">{t('f.wo_number')}</th><th className="th">{t('f.intervention_type')}</th><th className="th">{t('f.status')}</th>
                  <th className="th">{t('trash.archivedAt')}</th><th className="th">{t('trash.by')}</th><th className="th">{t('trash.reason')}</th><th className="th" />
                </tr></thead>
                <tbody className="divide-y divide-slate-100 motion-rows">{data.work_orders.filter((r) => match(r.wo_number, r.deleted_reason)).map((r) => (
                  <tr key={r.id}>
                    <td className="td font-semibold text-socadel-navy">{r.wo_number}</td>
                    <td className="td">{r.intervention_type}</td>
                    <td className="td text-xs">{t(`wo.${r.status}`)}</td>
                    <td className="td whitespace-nowrap text-xs">{fmtDate(r.deleted_at)}</td>
                    <td className="td text-xs">{r.deleted_by_name ?? '—'}</td>
                    <td className="td max-w-xs text-xs text-slate-600">{reasonText(r.deleted_reason)}</td>
                    <td className="td whitespace-nowrap text-right">
                      <button className="btn-primary !py-1" onClick={() => restore('work-orders', r.id)}><i className="fa-solid fa-rotate-left" />{t('trash.restore')}</button>
                    </td>
                  </tr>
                ))}</tbody>
              </table></div>
            </Card>
          )}
        </div>
      )}
    </>
  );
}
