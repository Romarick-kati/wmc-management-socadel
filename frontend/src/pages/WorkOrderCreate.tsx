import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useI18n } from '../i18n';
import { Card, Empty, PageHeader, PriorityBadge, Spinner } from '../components/ui';
import WorkOrderForm from '../components/WorkOrderForm';

interface Eligible { id: number; incident_number: string; location: string | null; town: string | null; quarter: string | null; priority: string | null; status: string; received_at: string | null; work_orders_count: number }

/**
 * Work order creation: choose the open incident first (the system keeps its number), describe the work,
 * then the incident opens on its process so the work can be followed step by step.
 */
export default function WorkOrderCreate() {
  const { t, fmtDate } = useI18n();
  const nav = useNavigate();
  const [rows, setRows] = useState<Eligible[] | null>(null);
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState<Eligible | null>(null);
  const [created, setCreated] = useState<{ id: number; incident: Eligible } | null>(null);

  useEffect(() => { api.get<{ data: Eligible[] }>('/work-orders/eligible').then((r) => setRows(r.data)).catch(() => setRows([])); }, []);
  const shown = useMemo(() => (rows ?? []).filter((r) => {
    const n = q.trim().toLowerCase();
    return !n || [r.incident_number, r.location, r.town, r.quarter].some((x) => (x ?? '').toLowerCase().includes(n));
  }), [rows, q]);

  return (
    <>
      <PageHeader icon="fa-file-circle-plus" title={t('wo.newTitle')} subtitle={t('wo.newSubtitle')} />

      <ol className="mb-5 grid gap-3 sm:grid-cols-3">
        {[['fa-list-check', 'wo.step1'], ['fa-pen-to-square', 'wo.step2'], ['fa-route', 'wo.step3']].map(([icon, key], i) => {
          const active = (i === 0 && !selected) || (i === 1 && !!selected);
          return (
            <li key={key} className={`flex items-center gap-3 rounded-lg border px-4 py-3 text-sm ${active ? 'border-socadel-blue bg-blue-50 text-socadel-navy' : 'border-slate-200 bg-white text-slate-500'}`}>
              <span className={`flex h-8 w-8 flex-none items-center justify-center rounded-full ${active ? 'bg-socadel-blue text-white' : 'bg-slate-100'}`}><i className={`fa-solid ${icon}`} /></span>
              <span className="font-semibold">{i + 1}. {t(key)}</span>
            </li>
          );
        })}
      </ol>

      <div className="grid gap-5 xl:grid-cols-5">
        <Card title={t('wo.chooseIncident')} icon="fa-triangle-exclamation" className="xl:col-span-2 [&>div]:!p-0"
          actions={<span className="text-xs text-slate-500">{rows ? `${shown.length}` : ''}</span>}>
          <div className="border-b border-slate-100 p-3">
            <input className="input" placeholder={t('wo.searchIncident')} value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          {!rows ? <Spinner /> : shown.length === 0 ? (
            <div className="p-5"><Empty /><p className="mt-2 text-center text-xs text-slate-500">{t('wo.noEligible')}</p></div>
          ) : (
            <ul className="max-h-[560px] divide-y divide-slate-100 overflow-y-auto">
              {shown.map((r) => (
                <li key={r.id}>
                  <button type="button" onClick={() => { setCreated(null); setSelected(r); }}
                    className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors ${selected?.id === r.id ? 'bg-blue-50' : 'hover:bg-slate-50'}`}>
                    <span className={`mt-1 h-2.5 w-2.5 flex-none rounded-full ${selected?.id === r.id ? 'bg-socadel-blue' : 'bg-slate-200'}`} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-socadel-navy">{r.incident_number}</span>
                        <PriorityBadge value={r.priority} />
                      </span>
                      <span className="mt-0.5 block truncate text-sm text-slate-600">{[r.quarter, r.location].filter(Boolean).join(' · ') || '—'}</span>
                      <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-600">{t(`st.${r.status}`)}</span>
                        <span>{fmtDate(r.received_at)}</span>
                        <span>· {r.work_orders_count} {t('wo.existingCount')}</span>
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="xl:col-span-3">
          {created ? (
            <Card title={t('wo.createdTitle')} icon="fa-circle-check">
              <p className="mb-4 text-sm text-slate-600"><span className="font-semibold text-socadel-navy">{created.incident.incident_number}</span> — {[created.incident.quarter, created.incident.location].filter(Boolean).join(' · ')}</p>
              <div className="flex flex-wrap gap-3">
                <button className="btn-primary" onClick={() => nav(`/work-orders/${created.id}`)}><i className="fa-solid fa-file-lines" />{t('wo.openWo')}</button>
                <button className="btn-ghost" onClick={() => { setCreated(null); }}><i className="fa-solid fa-plus" />{t('wo.addAnother')}</button>
                <button className="btn-ghost" onClick={() => nav(`/incidents/${created.incident.id}`)}><i className="fa-solid fa-route" />{t('reg.continue')}</button>
              </div>
            </Card>
          ) : !selected ? (
            <Card title={t('wo.describeWork')} icon="fa-pen-to-square">
              <p className="text-sm text-slate-500">{t('wo.pickFirst')}</p>
            </Card>
          ) : (
            <Card title={t('wo.describeWork')} icon="fa-pen-to-square">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 px-4 py-3 text-sm">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('wo.forIncident')}</div>
                  <div className="font-semibold text-socadel-navy">{selected.incident_number}</div>
                  <div className="text-slate-600">{[selected.quarter, selected.location].filter(Boolean).join(' · ') || '—'}</div>
                </div>
                <PriorityBadge value={selected.priority} />
              </div>
              <WorkOrderForm
                key={selected.id}
                incidentId={selected.id}
                onCancel={() => setSelected(null)}
                onCreated={(woId) => { setCreated({ id: woId, incident: selected }); void api.get<{ data: Eligible[] }>('/work-orders/eligible').then((r) => setRows(r.data)).catch(() => undefined); }}
              />
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
