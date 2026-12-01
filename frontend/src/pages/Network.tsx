import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import type { NetworkTask } from '../lib/types';
import { NETWORK_STATUSES, NETWORK_SYSTEMS } from '../lib/steps';
import { useI18n } from '../i18n';
import { Card, Empty, Modal, PageHeader, Spinner, StatusBadge } from '../components/ui';

export default function Network() {
  const { t, fmtDate } = useI18n();
  const [rows, setRows] = useState<NetworkTask[] | null>(null);
  const [edit, setEdit] = useState<NetworkTask | null>(null);
  const [v, setV] = useState<Record<string, unknown>>({});
  const [err, setErr] = useState('');
  const load = useCallback(() => { api.get<{ data: NetworkTask[] }>('/network-tasks').then((r) => setRows(r.data)).catch(() => setRows([])); }, []);
  useEffect(load, [load]);

  const open = (x: NetworkTask) => { setErr(''); setEdit(x); setV({ status: x.status, modification_type: x.modification_type ?? '', description: x.description ?? '', equipment: x.equipment ?? '', assigned_to: x.assigned_to ?? '', notes: x.notes ?? '', systems_updated: x.systems_updated ?? [] }); };
  const set = (k: string, x: unknown) => setV((p) => ({ ...p, [k]: x }));
  const systems = (v.systems_updated as string[]) ?? [];

  async function save(e: React.FormEvent) {
    e.preventDefault();
    try { await api.put(`/network-tasks/${edit!.id}`, v); setEdit(null); load(); } catch { setErr(t('c.error')); }
  }

  return (
    <>
      <PageHeader icon="fa-network-wired" title={t('net.title')} subtitle={t('net.subtitle')} />
      <Card className="!p-0">
        {!rows ? <Spinner /> : rows.length === 0 ? <Empty /> : (
          <div className="overflow-x-auto"><table className="w-full">
            <thead className="border-b border-slate-100 bg-slate-50/60"><tr>
              <th className="th">{t('net.taskNo')}</th><th className="th">{t('wo.incident')}</th><th className="th">{t('f.wo_number')}</th><th className="th">{t('f.status')}</th><th className="th">{t('f.systems_updated')}</th><th className="th">{t('f.received_at')}</th><th className="th" />
            </tr></thead>
            <tbody className="divide-y divide-slate-100 motion-rows">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/70">
                  <td className="td font-semibold text-socadel-navy">{r.task_number}</td>
                  <td className="td"><Link className="hover:underline" to={`/incidents/${r.incident_id}`}>{r.incident_number}</Link></td>
                  <td className="td"><Link className="hover:underline" to={`/work-orders/${r.work_order_id}`}>{r.wo_number}</Link></td>
                  <td className="td"><StatusBadge kind="net" value={r.status} /></td>
                  <td className="td text-xs text-slate-600">{r.systems_updated.map((s) => t(`sys.${s}`)).join(', ') || '—'}</td>
                  <td className="td whitespace-nowrap text-slate-500">{fmtDate(r.created_at)}</td>
                  <td className="td text-right"><button className="btn-ghost !py-1" onClick={() => open(r)}><i className="fa-solid fa-pen" />{t('c.edit')}</button></td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </Card>
      {edit && (
        <Modal title={`${edit.task_number} · ${t('net.edit')}`} wide onClose={() => setEdit(null)}>
          <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
            <div><label className="label">{t('f.status')}</label><select className="input" value={String(v.status)} onChange={(e) => set('status', e.target.value)}>{NETWORK_STATUSES.map((s) => <option key={s} value={s}>{t(`net.${s}`)}</option>)}</select></div>
            <div><label className="label">{t('f.assigned_to')}</label><input className="input" value={String(v.assigned_to)} onChange={(e) => set('assigned_to', e.target.value)} /></div>
            <div><label className="label">{t('f.modification_type')}</label><input className="input" value={String(v.modification_type)} onChange={(e) => set('modification_type', e.target.value)} /></div>
            <div><label className="label">{t('f.equipment')}</label><input className="input" value={String(v.equipment)} onChange={(e) => set('equipment', e.target.value)} /></div>
            <div className="sm:col-span-2"><label className="label">{t('f.description')}</label><textarea rows={2} className="input" value={String(v.description)} onChange={(e) => set('description', e.target.value)} /></div>
            <div className="sm:col-span-2"><span className="label">{t('f.systems_updated')}</span>
              <div className="flex flex-wrap gap-x-5 gap-y-2">{NETWORK_SYSTEMS.map((s) => (
                <label key={s} className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 rounded border-slate-300" checked={systems.includes(s)} onChange={(e) => set('systems_updated', e.target.checked ? [...systems, s] : systems.filter((x) => x !== s))} />{t(`sys.${s}`)}</label>
              ))}</div></div>
            <div className="sm:col-span-2"><label className="label">{t('f.notes')}</label><textarea rows={2} className="input" value={String(v.notes)} onChange={(e) => set('notes', e.target.value)} /></div>
            {err && <p className="text-sm text-red-600 sm:col-span-2">{err}</p>}
            <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" className="btn-ghost" onClick={() => setEdit(null)}><i className="fa-solid fa-xmark" aria-hidden="true" />{t('c.cancel')}</button><button className="btn-primary"><i className="fa-solid fa-floppy-disk" aria-hidden="true" />{t('c.save')}</button></div>
          </form>
        </Modal>
      )}
    </>
  );
}
