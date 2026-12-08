import { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import { useAuth } from '../lib/auth';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import type { IncidentDetail as Detail, Unit } from '../lib/types';
import { STEPS } from '../lib/steps';
import { useI18n } from '../i18n';
import { Card, Empty, Modal, Notice, PageHeader, PriorityBadge, Spinner, StatusBadge } from '../components/ui';
import StepForm from '../components/StepForm';
import IncidentForm from '../components/IncidentForm';
import WorkOrderForm from '../components/WorkOrderForm';
import Timeline from '../components/Timeline';
import PointsMap from '../components/PointsMap';
import RegistrationSummary from '../components/RegistrationSummary';
import IncidentArchive from './IncidentArchive';
import { PositionPicker } from '../components/PositionMap';
import { parsePoints } from '../lib/geo';
import ArchiveDialog from '../components/ArchiveDialog';

/** The incident's own sequence: phase, step key, and what kind of item it is. */
const FLOW: { key: string; phase: 1 | 2 | 3 | 4 | 5; kind: 'info' | 'form' | 'link' | 'create'; no: string }[] = [
  { key: 'reception', phase: 1, kind: 'info', no: '2' },
  { key: 'qualify', phase: 2, kind: 'form', no: '3' },
  { key: 'safety', phase: 2, kind: 'form', no: '4a' },
  { key: 'impact', phase: 2, kind: 'form', no: '4b' },
  { key: 'priority', phase: 2, kind: 'form', no: '4c' },
  { key: 'orient', phase: 2, kind: 'form', no: '5' },
  { key: 'wo', phase: 3, kind: 'create', no: '6' },
  { key: 'woExec', phase: 4, kind: 'link', no: '12 to 20' },
  { key: 'closure', phase: 5, kind: 'form', no: '25' },
  { key: 'kpi_archive', phase: 5, kind: 'form', no: '26' },
  { key: 'rex', phase: 5, kind: 'form', no: '27' },
];

type Tab = 'overview' | 'process' | 'workorders' | 'attachments' | 'history';
const TABS: { id: Tab; icon: string; key: string }[] = [
  { id: 'overview', icon: 'fa-circle-info', key: 'inc.reception' },
  { id: 'process', icon: 'fa-route', key: 'proc.tab' },
  { id: 'workorders', icon: 'fa-file-lines', key: 'inc.workOrders' },
  { id: 'attachments', icon: 'fa-paperclip', key: 'inc.attachments' },
  { id: 'history', icon: 'fa-clock-rotate-left', key: 'inc.history' },
];

/** Qualification: the system found an open incident close to this one. The operator opens it or archives this record. */
function DuplicateBox({ incidentId, onArchive }: { incidentId: number; onArchive: () => void }) {
  const { t, fmtDate } = useI18n();
  const [rows, setRows] = useState<{ id: number; incident_number: string; location: string | null; quarter: string | null; received_at: string | null; distance_m: number }[]>([]);
  useEffect(() => { api.get<{ data: typeof rows }>(`/incidents/${incidentId}/duplicates`).then((r) => setRows(r.data)).catch(() => setRows([])); }, [incidentId]);
  if (rows.length === 0) return null;
  return (
    <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm">
      <div className="mb-2 font-semibold text-amber-900">{t('dup.title')}</div>
      <ul className="divide-y divide-amber-200">
        {rows.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span>
              <span className="font-semibold text-socadel-navy">{r.incident_number}</span>
              <span className="text-slate-600"> · {[r.quarter, r.location].filter(Boolean).join(' · ') || '—'}</span>
              <span className="text-xs text-slate-500"> · {fmtDate(r.received_at)} · {r.distance_m} m</span>
            </span>
            <Link to={`/incidents/${r.id}`} className="btn-ghost !py-0.5 text-xs"><i className="fa-solid fa-arrow-up-right-from-square" />{t('c.open')}</Link>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex justify-end">
        <button type="button" className="btn-ghost !py-1" onClick={onArchive}><i className="fa-solid fa-box-archive" />{t('dup.archiveThis')}</button>
      </div>
    </div>
  );
}

export default function IncidentDetail() {
  const { id } = useParams();
  const [search] = useSearchParams();
  const { t, fmtDate } = useI18n();
  const { config } = useAuth();
  const nav = useNavigate();
  const [d, setD] = useState<Detail | null>(null);
  const [units, setUnits] = useState<Unit[]>([]);
  const [tab, setTab] = useState<Tab>(search.get('tab') === 'attachments' ? 'attachments' : search.get('created') === '1' ? 'process' : 'overview');
  const [sel, setSel] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [creatingWo, setCreatingWo] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [addingUnit, setAddingUnit] = useState(false);
  const role = useAuth().user?.role ?? '';
  // The operator controls the archive: archives and restores incidents and work orders.
  const canArchive = ['administrator', 'wmc_operator'].includes(role);

  // Work-order number of the form, so that it starts empty after each save.
  const [woFormKey, setWoFormKey] = useState(0);
  const currentId = useRef(id);
  currentId.current = id;
  const load = useCallback(() => {
    const want = id;
    api.get<Detail>(`/incidents/${want}`)
      .then((r) => { if (String(currentId.current) === String(want)) setD(r); })
      .catch(() => { if (String(currentId.current) === String(want)) setNotFound(true); });
  }, [id]);
  // Moving to another incident clears what was shown for the previous one.
  useEffect(() => { setD(null); setNotFound(false); }, [id]);
  useEffect(load, [load]);
  useEffect(() => { api.get<{ data: Unit[] }>('/units').then((r) => setUnits(r.data)).catch(() => undefined); }, []);
  const geoTried = useRef<number | null>(null);
  // The map is kept up to date: an incident opened without coordinates gets them calculated once.
  useEffect(() => {
    if (!d || !d.incident || d.incident.latitude || !d.incident.location || geoTried.current === d.incident.id) return;
    geoTried.current = d.incident.id;
    api.post(`/incidents/${d.incident.id}/geocode`).then(() => load()).catch(() => undefined);
  }, [d, load]);

  const keys = useMemo(() => new Set(d?.events.map((e) => e.step_key)), [d]);
  if (notFound) return <p className="text-sm text-red-600">{t('c.error')}</p>;
  if (!d || String(d.incident.id) !== String(id)) return <Spinner />;
  const inc = d.incident;
  const closed = inc.status === 'Closed';

  const form = (key: string, extra: Partial<React.ComponentProps<typeof StepForm>> = {}) => {
    const s = STEPS[key];
    return (
      <StepForm key={key} step={s} endpoint={`/incidents/${inc.id}/steps/${key}`}
        events={d.events.filter((e) => e.step_key === key && !e.work_order_id)}
        missing={s.requires.filter((r) => !keys.has(r))} onDone={load}
        disabledReason={closed && key !== 'rex' && key !== 'kpi_archive' ? t('st.Closed') : undefined} {...extra} />
    );
  };

  const row = (k: string, v: React.ReactNode) => (
    <div className="grid grid-cols-3 gap-3 border-b border-slate-100 py-2.5 text-sm last:border-0">
      <dt className="text-slate-500">{k}</dt><dd className="col-span-2 whitespace-pre-line text-slate-800">{v || <span className="text-slate-400">{t('c.notProvided')}</span>}</dd>
    </div>
  );

  // Right after registration the page shows the summary and the attachments only; processing opens with "Continue".
  if (search.get('created') === '1' && d?.incident) {
    return (
      <>
        <PageHeader icon="fa-triangle-exclamation" title={d.incident.incident_number} subtitle={t('reg.title')} />
        <section className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-socadel-blue/25 bg-blue-50/70 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-socadel-blue text-white"><i className="fa-solid fa-route" aria-hidden="true" /></span>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-socadel-blue">{t('reg.nextStep')}</div>
              <div className="font-semibold text-socadel-navy">{t('reg.nextStepText')}</div>
            </div>
          </div>
          <button className="btn-primary !px-6 !py-3 text-base shadow-lg cta-ring" onClick={() => nav(`/incidents/${d.incident.id}`, { replace: true })}>
            {t('reg.continue')}<i className="fa-solid fa-arrow-right" aria-hidden="true" />
          </button>
        </section>
        <RegistrationSummary inc={d.incident} />
      </>
    );
  }

  return (
    <>
      <PageHeader icon="fa-triangle-exclamation" title={inc.incident_number} subtitle={`${t('f.received_at')} : ${fmtDate(inc.received_at)}`}
        actions={<>{canArchive && <button className="btn-ghost !text-socadel-red" onClick={() => setArchiving(true)}><i className="fa-solid fa-box-archive" />{t('arch.incident')}</button>}
          <a className="btn-ghost" href={`/print/incident/${inc.id}`} target="_blank" rel="noreferrer"><i className="fa-solid fa-file-pdf" />{t('rep.printIncident')}</a>
          <button className="btn-ghost" onClick={() => nav('/incidents')}><i className="fa-solid fa-arrow-left" />{t('c.back')}</button></>} />

      <RegistrationSummary inc={inc} />
      <div className="card mb-4 flex flex-wrap items-center gap-x-6 gap-y-2 px-5 py-3">
        <div><span className="label !mb-0.5">{t('f.status')}</span><StatusBadge kind="st" value={inc.status} /></div>
        <div><span className="label !mb-0.5">{t('f.priority')}</span><PriorityBadge value={inc.priority} /></div>
        <div><span className="label !mb-0.5">{t('inc.unit')}</span><span className="text-sm font-medium">{d.target_unit?.name ?? '—'}</span></div>
        {!closed && <div className="ml-auto text-right"><span className="label !mb-0.5">{t('inc.nextStep')}</span><span className="text-sm font-semibold text-socadel-navy">{t(`w.${inc.current_step}`)}</span></div>}
      </div>

      <div className="mb-4 flex gap-1 overflow-x-auto border-b border-slate-200">
        {TABS.map((x) => (
          <button key={x.id} onClick={() => setTab(x.id)} className={`flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold ${tab === x.id ? 'border-socadel-navy text-socadel-navy' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>
            <i className={`fa-solid ${x.icon}`} />{t(x.key)}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card title={t('inc.reception')} icon="fa-circle-info" className="lg:col-span-2" actions={!closed && <button className="btn-ghost !py-1" onClick={() => setEditing(true)}><i className="fa-solid fa-pen" />{t('c.edit')}</button>}>
            <dl>
              {row(t('f.channel'), inc.channel && t(`ch.${inc.channel}`))}
              {row(t('f.source'), inc.source && t(`src.${inc.source}`))}
              {row(t('f.reporter_information'), inc.reporter_information)}
              {row(t('f.channel_detail'), inc.channel_detail)}
              {row(t('f.occurred_at'), fmtDate(inc.occurred_at))}
              {row(t('f.reporter_phone'), inc.reporter_phone)}
              {row(t('f.nearby_places'), inc.nearby_places ? (JSON.parse(inc.nearby_places) as string[]).join(' · ') : null)}
              {row(t('f.reported_location'), inc.reported_location)}
              {row(t('f.location'), inc.location)}
              {row(t('f.description'), inc.description)}
              {row(t('f.related_equipment'), inc.related_equipment)}
              {row(t('f.incident_type'), inc.incident_type)}
              {row(t('f.teams'), [...new Set(d.work_orders.map((w) => w.team_name).filter(Boolean))].join(', '))}
              {row(t('f.recorded_at'), fmtDate(inc.created_at))}
              {row(t('f.recorded_by'), (inc as unknown as { created_by_name?: string }).created_by_name)}
            </dl>
          </Card>
          <Card title={t('inc.network')} icon="fa-network-wired">
            {d.network_tasks.length ? d.network_tasks.map((n) => (
              <Link key={n.id} to="/network" className="mb-2 flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm hover:bg-slate-50">
                <span className="font-semibold text-socadel-navy">{n.task_number}</span><StatusBadge kind="net" value={n.status} />
              </Link>
            )) : <p className="text-sm text-slate-400">{t('wo.noGtr')}</p>}
          </Card>
          <Card title={t('geo.label')} icon="fa-location-dot">
            <p className="text-sm text-slate-700">{inc.geo_status ? t(`geo.${inc.geo_status}`) : '—'}</p>
            {inc.latitude && inc.longitude && <p className="mt-1 text-xs text-slate-500">{t('geo.coords')} : {Number(inc.latitude).toFixed(5)}, {Number(inc.longitude).toFixed(5)}</p>}
            {parsePoints(inc.geo_points).length > 0 && <div className="mt-3"><PointsMap points={parsePoints(inc.geo_points)} height={200} /></div>}
            {!closed && <button className="btn-ghost mt-3 w-full" onClick={() => api.post(`/incidents/${inc.id}/geocode`).then(load).catch(() => undefined)}><i className="fa-solid fa-rotate" />{t('geo.retry')}</button>}
          </Card>
        </div>
      )}

      {tab === 'process' && (() => {
        const done = (k: string) => (k === 'reception' ? true : k === 'wo' ? d.work_orders.length > 0 : k === 'woExec' ? keys.has('field_report') : keys.has(k));
        const firstOpen = FLOW.find((f) => !done(f.key))?.key ?? FLOW[FLOW.length - 1].key;
        const current = sel ?? firstOpen;
        const idx = FLOW.findIndex((f) => f.key === current);
        const go = (i: number) => { if (i >= 0 && i < FLOW.length) setSel(FLOW[i].key); };
        const cur = FLOW[idx];
        const extraFor: Record<string, Partial<React.ComponentProps<typeof StepForm>>> = {
          safety: { dynamicOptions: { level: (config?.safety_levels ?? []).map((x) => ({ value: x, label: x })), field_information: (config?.field_information ?? []).map((x) => ({ value: x, label: x })), imminent_danger: [{ value: 'yes', label: t('imminent.yes') }, { value: 'no', label: t('imminent.no') }] } },
          impact: { dynamicOptions: { level: (config?.impact_levels ?? []).map((x) => ({ value: x, label: x })), customers_band: ['Faible', 'Modéré', 'Important', 'Très important', 'Majeur'].map((x) => ({ value: x, label: x })) } },
          orient: { above: <div className="mb-3 flex justify-end"><button type="button" className="btn-primary" onClick={() => setAddingUnit(true)}><i className="fa-solid fa-plus" />{t('unit.add')}</button></div>, dynamicOptions: { target_unit_id: units.filter((u) => Number(u.is_active)).map((u) => ({ value: String(u.id), label: u.name })) } },
        };
        const label = (k: string) => t(k === 'wo' ? 'inc.workOrders' : k === 'reception' ? 'inc.reception' : k === 'woExec' ? 'proc.woExec' : `s.${k}`);
        return (
          <div className="grid gap-4 lg:grid-cols-[17rem_1fr]">
            <aside className="card h-fit p-3 lg:sticky lg:top-4">
              {[1, 2, 3, 4, 5].map((ph) => (
                <div key={ph} className="mb-3 last:mb-0">
                  <div className="flex items-center gap-2 px-2 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500"><span className="h-px flex-1 bg-slate-200" />{t(`ph.${ph}`)}</div>
                  <ul>
                    {FLOW.filter((f) => f.phase === ph).map((f) => {
                      const isDone = done(f.key);
                      const isCur = f.key === current;
                      return (
                        <li key={f.key}>
                          <button onClick={() => setSel(f.key)} className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors ${isCur ? 'bg-socadel-navy text-white' : 'text-slate-700 hover:bg-slate-100'}`}>
                            <i className={`${isCur ? 'fa-solid fa-circle-dot text-white' : isDone ? 'fa-solid fa-circle-check text-emerald-500' : 'fa-regular fa-circle text-slate-400'} text-xs`} aria-hidden="true" />
                            <span className="w-10 shrink-0 text-xs font-bold tabular-nums">{f.no}</span>
                            <span className="flex-1">{label(f.key)}</span>
                            {isDone && !isCur && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">{t('proc.done')}</span>}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </aside>
            <section className="space-y-3">
              <div className="card flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('proc.title')}</div>
                  <div className="text-base font-bold text-socadel-navy">{label(cur.key)}</div>
                </div>
                <div className="flex gap-2">
                  <button className="btn-ghost" disabled={idx <= 0} onClick={() => go(idx - 1)}><i className="fa-solid fa-arrow-left" />{t('proc.prev')}</button>
                  <button className="btn-primary" disabled={idx >= FLOW.length - 1} onClick={() => go(idx + 1)}>{t('proc.next')}<i className="fa-solid fa-arrow-right" /></button>
                </div>
              </div>
              <div key={current} className="animate-fade-in">
                {cur.kind === 'info' && <Card title={t('inc.reception')} icon="fa-circle-info"><p className="text-sm text-slate-600">{t('proc.receptionDone')}</p></Card>}
                {cur.kind === 'create' && <Card title={t('inc.newWo')} icon="fa-file-lines"><p className="mb-4 text-sm text-slate-600">{t('proc.woHint')}</p>{d.work_orders.length > 0 && <ul className="mb-4 divide-y divide-slate-100 rounded-md border border-slate-200">{d.work_orders.map((w) => <li key={w.id} className="flex items-center justify-between px-3 py-2 text-sm"><span className="font-semibold text-socadel-navy">{w.wo_number}</span><Link to={`/work-orders/${w.id}`} className="btn-ghost !py-0.5 text-xs">{t('c.open')}</Link></li>)}</ul>}<div className="mb-3 flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm"><i className="fa-solid fa-file-circle-plus text-socadel-blue" aria-hidden="true" /><span className="text-slate-500">{t('wo.forIncident')} :</span><span className="font-semibold text-socadel-navy">{inc.incident_number}</span></div>
                    <WorkOrderForm key={`${inc.id}-${woFormKey}`} incidentId={inc.id} onCancel={() => go(idx - 1)} onCreated={() => { setWoFormKey((k) => k + 1); load(); }} /></Card>}
                {cur.kind === 'link' && cur.key === 'woExec' && <Card title={t('proc.woExec')} icon="fa-screwdriver-wrench"><p className="mb-3 text-sm text-slate-600">{t('proc.woExecHint')}</p><button className="btn-primary" disabled={!d.work_orders.length} onClick={() => nav(`/work-orders/${d.work_orders[0]?.id}`)}><i className="fa-solid fa-arrow-right" />{t('proc.woExec')}</button></Card>}
                {cur.kind === 'form' && form(cur.key, { defaultOpen: true, ...(extraFor[cur.key] ?? {}), ...(cur.key === 'qualify' ? { initial: { latitude: inc.latitude, longitude: inc.longitude }, above: <><PositionPicker incidentId={inc.id} latitude={inc.latitude} longitude={inc.longitude} onSaved={load} /><label className="mb-3 flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" className="h-4 w-4" checked={!!Number(inc.duplicate_checked)} disabled readOnly /><span>{t('q.duplicateChecked')}</span></label>{inc.duplicate_checked ? <DuplicateBox incidentId={inc.id} onArchive={() => setArchiving(true)} /> : null}<div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md bg-slate-50 px-3 py-2 text-sm"><span className="text-slate-600">{inc.latitude ? `${t('geo.coords')} : ${Number(inc.latitude).toFixed(5)}, ${Number(inc.longitude).toFixed(5)}` : t('geo.none')}</span><button type="button" className="btn-ghost !py-1" onClick={() => api.post(`/incidents/${inc.id}/geocode`).then(load).catch(() => undefined)}><i className="fa-solid fa-location-crosshairs" />{t('geo.calc')}</button></div></> } : {}), onDone: () => { load(); go(idx + 1); } })}
              </div>
            </section>
          </div>
        );
      })()}

      {tab === 'workorders' && (
        <Card title={t('inc.workOrders')} icon="fa-file-lines" actions={!closed && <button className="btn-primary !py-1" onClick={() => setCreatingWo(true)} disabled={!keys.has('orient')}><i className="fa-solid fa-plus" />{t('inc.newWo')}</button>}>
          {!keys.has('orient') && <Notice icon="fa-lock">{t('inc.needOrient')}</Notice>}
          {d.work_orders.length === 0 ? <Empty text={t('inc.noWo')} /> : (
            <ul className="divide-y divide-slate-100">
              {d.work_orders.map((w) => (
                <li key={w.id}><Link to={`/work-orders/${w.id}`} className="flex flex-wrap items-center gap-3 px-1 py-3 hover:bg-slate-50">
                  <span className="font-semibold text-socadel-navy">{w.wo_number}</span><span className="text-sm text-slate-600">{w.intervention_type}</span>
                  <span className="ml-auto flex items-center gap-2"><StatusBadge kind="iv" value={w.intervention_status} /><StatusBadge kind="wo" value={w.status} /></span>
                </Link></li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {tab === 'attachments' && (
        <Card title={t('att.title')} icon="fa-paperclip">
          <IncidentArchive embedded />
        </Card>
      )}

      {tab === 'history' && <Card title={t('inc.history')} icon="fa-clock-rotate-left"><Timeline events={d.events} /></Card>}

      {addingUnit && <NewUnitDialog onClose={() => setAddingUnit(false)} onDone={() => { setAddingUnit(false); api.get<{ data: Unit[] }>('/units').then((r) => setUnits(r.data)).catch(() => undefined); }} />}
      {archiving && <ArchiveDialog kind="incident" path={`/incidents/${inc.id}`} onClose={() => setArchiving(false)} onDone={() => nav('/trash')} />}
      {editing && <Modal title={t('inc.reception')} wide onClose={() => setEditing(false)}><IncidentForm incident={inc} onCancel={() => setEditing(false)} onSaved={() => { setEditing(false); load(); }} /></Modal>}
      {creatingWo && <Modal title={t('inc.newWo')} wide onClose={() => setCreatingWo(false)}><div className="mb-3 flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm"><i className="fa-solid fa-file-circle-plus text-socadel-blue" aria-hidden="true" /><span className="text-slate-500">{t('wo.forIncident')} :</span><span className="font-semibold text-socadel-navy">{inc.incident_number}</span></div><WorkOrderForm key={`dlg-${inc.id}`} incidentId={inc.id} onCancel={() => setCreatingWo(false)} onCreated={() => { setCreatingWo(false); setWoFormKey((k) => k + 1); load(); }} /></Modal>}
    </>
  );
}

/** Adds an exploitation unit (orientation target). Name is required; zone is optional. */
function NewUnitDialog({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { t } = useI18n();
  const [name, setName] = useState('');
  const [zone, setZone] = useState('');
  const [err, setErr] = useState('');
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) { setErr(t('c.required')); return; }
    try { await api.post('/units', { name: name.trim(), zone: zone.trim() }); onDone(); }
    catch { setErr(t('c.error')); }
  }
  return (
    <Modal title={t('coord.newUnit')} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <div><label className="label">{t('f.name')}<span className="text-red-500"> *</span></label><input className="input" value={name} onChange={(e) => setName(e.target.value)} autoFocus /></div>
        <div><label className="label">{t('f.zone')}</label><input className="input" value={zone} onChange={(e) => setZone(e.target.value)} /></div>
        {err && <p className="text-sm text-red-600">{err}</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}><i className="fa-solid fa-xmark" aria-hidden="true" />{t('c.cancel')}</button><button className="btn-primary">{t('c.create')}</button></div>
      </form>
    </Modal>
  );
}
