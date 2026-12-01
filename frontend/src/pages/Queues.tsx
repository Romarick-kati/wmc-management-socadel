import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api';
import type { Incident, Paged, Unit, WorkOrder } from '../lib/types';
import { useI18n } from '../i18n';
import { Badge, Card, Empty, Modal, PageHeader, Spinner } from '../components/ui';
import IncidentTable from '../components/IncidentTable';
import { WorkOrderTable } from './WorkOrders';
import { ApiError, del } from '../lib/api';
import { useAuth } from '../lib/auth';

type Kind = 'qualification' | 'coordination' | 'interventions' | 'validation';
const META: Record<Kind, { icon: string; title: string }> = {
  qualification: { icon: 'fa-clipboard-check', title: 'qual.title' },
  coordination: { icon: 'fa-diagram-project', title: 'coord.title' },
  interventions: { icon: 'fa-screwdriver-wrench', title: 'iv.title' },
  validation: { icon: 'fa-circle-check', title: 'val.title' },
};

function Units() {
  const { t } = useI18n();
  const [units, setUnits] = useState<Unit[]>([]);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [zone, setZone] = useState('');
  const [err, setErr] = useState('');
  const load = useCallback(() => { api.get<{ data: Unit[] }>('/units').then((r) => setUnits(r.data)); }, []);
  useEffect(load, [load]);

  async function add(e: React.FormEvent) {
    e.preventDefault(); setErr('');
    try { await api.post('/units', { name, zone }); setName(''); setZone(''); setAdding(false); load(); } catch { setErr(t('c.error')); }
  }
  const isAdmin = useAuth().user?.role === 'administrator';
  async function remove(u: Unit) {
    if (!window.confirm(t('del.confirm'))) return;
    try { await del(`/units/${u.id}`); load(); } catch (e) { setErr(e instanceof ApiError && e.status === 409 ? t('del.inUse') : t('c.error')); }
  }
  async function toggle(u: Unit) { await api.put(`/units/${u.id}`, { is_active: !Number(u.is_active) }); load(); }

  return (
    <Card title={t('coord.units')} icon="fa-building" actions={<button className="btn-ghost !py-1" onClick={() => setAdding(true)}><i className="fa-solid fa-plus" />{t('c.add')}</button>}>
      {units.length === 0 ? <Empty text={t('coord.noUnits')} /> : (
        <ul className="divide-y divide-slate-100">
          {units.map((u) => (
            <li key={u.id} className="flex items-center gap-3 py-2.5 text-sm">
              <span className="font-medium text-slate-800">{u.name}</span><span className="text-slate-500">{u.zone}</span>
              <button className="ml-auto" onClick={() => toggle(u)}>{Number(u.is_active) ? <Badge tone="green">{t('c.active')}</Badge> : <Badge>{t('c.inactive')}</Badge>}</button>
              {isAdmin && <button className="btn-ghost !py-1 !text-socadel-red" onClick={() => remove(u)} title={t('unit.delete')}><i className="fa-solid fa-trash-can" /></button>}
            </li>
          ))}
        </ul>
      )}
      {adding && (
        <Modal title={t('coord.newUnit')} onClose={() => setAdding(false)}>
          <form onSubmit={add} className="space-y-4">
            <div><label className="label">{t('f.name')}</label><input required className="input" placeholder={t('ex.unit_name')} value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div><label className="label">{t('f.zone')}</label><input className="input" placeholder={t('ex.zone')} value={zone} onChange={(e) => setZone(e.target.value)} /></div>
            {err && <p className="text-sm text-red-600">{err}</p>}
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setAdding(false)}><i className="fa-solid fa-xmark" aria-hidden="true" />{t('c.cancel')}</button><button className="btn-primary">{t('c.create')}</button></div>
          </form>
        </Modal>
      )}
    </Card>
  );
}

export default function Queues({ kind }: { kind: Kind }) {
  const { t } = useI18n();
  const [inc, setInc] = useState<Incident[] | null>(null);
  const [wos, setWos] = useState<WorkOrder[] | null>(null);
  const [closeList, setCloseList] = useState<Incident[] | null>(null);

  useEffect(() => {
    setInc(null); setWos(null); setCloseList(null);
    if (kind === 'qualification') api.get<Paged<Incident>>('/incidents?steps=3,4a,4b,4c&per_page=100').then((r) => setInc(r.data));
    if (kind === 'coordination') api.get<Paged<Incident>>('/incidents?steps=5&per_page=100').then((r) => setInc(r.data));
    if (kind === 'interventions' || kind === 'validation') api.get<{ data: WorkOrder[] }>('/work-orders').then((r) => setWos(r.data));
    if (kind === 'validation') api.get<Paged<Incident>>('/incidents?status=Resolved&per_page=100').then((r) => setCloseList(r.data));
  }, [kind]);

  const m = META[kind];
  const wrap = (title: string, body: React.ReactNode) => <Card title={title} className="mb-4 [&>div]:!p-0">{body}</Card>;

  return (
    <>
      <PageHeader icon={m.icon} title={t(m.title)} />
      {kind === 'qualification' && wrap(t('qual.queue'), inc ? <IncidentTable rows={inc} /> : <Spinner />)}
      {kind === 'coordination' && (
        <div className="grid gap-4 xl:grid-cols-3">
          <div className="xl:col-span-2">{wrap(t('coord.waiting'), inc ? <IncidentTable rows={inc} /> : <Spinner />)}</div>
          <Units />
        </div>
      )}
      {kind === 'interventions' && wrap(t('iv.title'), wos ? <WorkOrderTable rows={wos.filter((w) => ['Assigned', 'InProgress'].includes(w.status))} /> : <Spinner />)}
      {kind === 'validation' && (
        <>
          {wrap(t('val.toValidate'), wos ? <WorkOrderTable rows={wos.filter((w) => w.status === 'Done' && w.validation !== 'validated')} /> : <Spinner />)}
          {wrap(t('val.toClose'), closeList ? <IncidentTable rows={closeList} /> : <Spinner />)}
        </>
      )}
    </>
  );
}
