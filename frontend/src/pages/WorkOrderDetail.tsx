import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { MiniSpinner } from '../components/MiniSpinner';
import { api, ApiError, post } from '../lib/api';
import type { Incident, NetworkTask, Team, WfEvent, WorkOrder } from '../lib/types';
import { STEPS } from '../lib/steps';
import { useI18n } from '../i18n';
import { useAuth } from '../lib/auth';
import { Card, Notice, PageHeader, PriorityBadge, Spinner, StatusBadge } from '../components/ui';
import StepForm from '../components/StepForm';
import Timeline from '../components/Timeline';
import Attachments from '../components/Attachments';
import TravelPanel from '../components/TravelPanel';
import { REJECTION_RULES } from '../lib/lists';
import ArchiveDialog from '../components/ArchiveDialog';

interface Detail { work_order: WorkOrder; incident: Incident; events: WfEvent[]; network_tasks: NetworkTask[] }

const SECTIONS: { phase: string; keys: string[] }[] = [
  { phase: 'wo.phase3', keys: ['preparation', 'planning', 'team_designation', 'monitoring'] },
  { phase: 'wo.phase4', keys: ['ccr', 'departure', 'arrival', 'diagnosis', 'blockage', 'blockage_resolved', 'execution', 't1', 't2', 'field_report'] },
  { phase: 'wo.phase5', keys: ['wmc_validation', 'network_decision', 'gtr_sheet', 'reference_update', 'wo_closure'] },
];

/** Step 9 for the profile that performs it: create the field team here and record the step at once. */
function TeamQuickCreate({ workOrderId, onDone }: { workOrderId: number; onDone: () => void }) {
  const { t } = useI18n();
  const [name, setName] = useState('');
  const [leader, setLeader] = useState('');
  const [base, setBase] = useState('');
  const [zone, setZone] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  async function create(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      const r = await api.post<{ team: { id: number } }>('/field-teams', { name, leader_name: leader, base, zone });
      await post(`/work-orders/${workOrderId}/steps/team_designation`, { team_id: r.team.id, team_leader: leader || name });
      onDone();
    } catch (x) {
      setErr(x instanceof ApiError && x.status === 422 ? t('c.invalid') : t('c.error'));
    } finally { setBusy(false); }
  }
  return (
    <form onSubmit={create} className="mb-4 rounded-lg border border-dashed border-socadel-blue/40 bg-blue-50/40 p-4">
      <div className="mb-3 text-sm font-semibold text-socadel-navy">{t('team.quick')}</div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label className="label">{t('f.name')} *</label><input required className="input" placeholder={t('ex.team_name')} value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div><label className="label">{t('f.team_leader')}</label><input className="input" placeholder={t('ex.leader_name')} value={leader} onChange={(e) => setLeader(e.target.value)} /></div>
        <div><label className="label">{t('f.base')}</label><input className="input" placeholder={t('ex.base')} value={base} onChange={(e) => setBase(e.target.value)} /></div>
        <div><label className="label">{t('f.zone')}</label><input className="input" placeholder={t('ex.zone')} value={zone} onChange={(e) => setZone(e.target.value)} /></div>
      </div>
      {err && <p className="mt-2 text-sm text-red-600">{err}</p>}
      <div className="mt-3 flex justify-end"><button className="btn-primary" disabled={busy}>{busy && <MiniSpinner />}<i className="fa-solid fa-check" />{t('team.quickSave')}</button></div>
    </form>
  );
}

export default function WorkOrderDetail() {
  // Arrival time calculated on the departure step (seeds that step's ETA field).
  const [etaSeed, setEtaSeed] = useState<{ v: string; n: number } | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const { id } = useParams();
  const { t, fmtDate } = useI18n();
  const { config, user } = useAuth();
  const nav = useNavigate();
  const [d, setD] = useState<Detail | null>(null);
  const [teams, setTeams] = useState<Team[]>([]);
  const [bad, setBad] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const role = useAuth().user?.role ?? '';
  // The operator controls the archive: archives and restores incidents and work orders.
  const canArchive = ['administrator', 'wmc_operator'].includes(role);

  const load = useCallback(() => { api.get<Detail>(`/work-orders/${id}`).then(setD).catch(() => setBad(true)); }, [id]);
  useEffect(load, [load]);
  useEffect(() => { api.get<{ data: Team[] }>('/field-teams').then((r) => setTeams(r.data)).catch(() => undefined); }, []);

  const keys = useMemo(() => new Set(d?.events.map((e) => e.step_key)), [d]);
  if (bad) return <p className="text-sm text-red-600">{t('c.error')}</p>;
  if (!d) return <Spinner />;
  const { work_order: wo, incident } = d;
  const latest = (k: string) => [...d.events].filter((e) => e.step_key === k).sort((a, b) => b.id - a.id)[0];
  const validated = latest('wmc_validation')?.data?.decision === 'Approved';
  const blockedNow = latest('blockage')?.data?.blocked === true && !(latest('blockage_resolved') && latest('blockage_resolved')!.id > latest('blockage')!.id);
  const closed = incident.status === 'Closed';

  // first actionable step opens by default
  const order = SECTIONS.flatMap((s) => s.keys);
  const nextKey = order.find((k) => !keys.has(k) && STEPS[k].requires.every((r) => keys.has(r)) && (k !== 'blockage_resolved' || blockedNow));

  const form = (key: string) => {
    const s = STEPS[key];
    let reason: string | undefined;
    if (closed) reason = t('st.Closed');
    else if (key === 'blockage_resolved' && !blockedNow) reason = t('c.locked');
    else if (key === 'network_decision' && keys.has('wmc_validation') && !validated) reason = t('wo.notApproved');
    return (
      <StepForm key={key} step={s} endpoint={`/work-orders/${wo.id}/steps/${key}`} events={d.events.filter((e) => e.step_key === key)}
        missing={s.requires.filter((r) => !keys.has(r))} disabledReason={reason} defaultOpen={nextKey === key || focus === key} onDone={load}
        checklist={key === 'wmc_validation' ? (config?.checklist ?? []) : []}
        {...(key === 'departure' && etaSeed ? { fillField: { name: 'eta', value: etaSeed.v, n: etaSeed.n } } : {})}
        {...(key === 'wmc_validation' ? (() => { const v = [...d.events].reverse().find((e) => e.step_key === 'wmc_validation'); const dec = String(((v?.data as Record<string, unknown>) ?? {}).decision ?? ''); return dec === 'Approved' ? { outcome: { label: t('val.Approved'), tone: 'emerald' as const } } : dec === 'Rejected' ? { outcome: { label: t('val.Rejected'), tone: 'red' as const } } : dec === 'Requires Correction' ? { outcome: { label: t('val.Requires Correction'), tone: 'amber' as const } } : {}; })() : {})}
        above={key === 'departure' ? <TravelPanel workOrderId={wo.id} incidentId={wo.incident_id} onEta={(v: string) => setEtaSeed((p) => ({ v, n: (p?.n ?? 0) + 1 }))} /> : key === 'field_report' ? <Attachments listPath={`/work-orders/${wo.id}/attachments`} uploadPath={`/work-orders/${wo.id}/attachments`} categories={['field_photo', 'document']} onChanged={load} /> : key === 'team_designation' && (config?.step_roles?.team_designation ?? []).includes(user?.role ?? '') && !keys.has('team_designation') && s.requires.every((r) => keys.has(r)) ? <TeamQuickCreate workOrderId={wo.id} onDone={load} /> : undefined}
        dynamicOptions={key === 'team_designation' ? { team_id: teams.map((x) => ({ value: String(x.id), label: x.name })) } : {}} />
    );
  };

  return (
    <>
      <PageHeader icon="fa-file-lines" title={wo.wo_number} subtitle={wo.intervention_type}
        actions={<>{canArchive && <button className="btn-ghost !text-socadel-red" onClick={() => setArchiving(true)}><i className="fa-solid fa-box-archive" />{t('arch.workOrder')}</button>}
          <a className="btn-ghost" href={`/print/work-order/${wo.id}`} target="_blank" rel="noreferrer"><i className="fa-solid fa-file-pdf" />{t('rep.printWo')}</a>
          <button className="btn-ghost" onClick={() => nav(-1)}><i className="fa-solid fa-arrow-left" />{t('c.back')}</button></>} />

      {/* open refusals: the work order cannot move forward until the step that refused it is corrected */}
      {(() => {
        const open = REJECTION_RULES.map((r) => {
          const last = [...d.events].filter((e) => e.step_key === r.step).pop();
          const data = (last?.data as Record<string, unknown>) ?? {};
          return last && r.values.includes(String(data[r.field] ?? '')) ? { r, last, data } : null;
        }).filter(Boolean) as { r: typeof REJECTION_RULES[number]; last: (typeof d.events)[number]; data: Record<string, unknown> }[];
        if (!open.length) return null;
        return (
          <div className="mb-4 space-y-2">
            {open.map(({ r, last, data }, i) => (
              <div key={i} className="animate-rise flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
                <i className="fa-solid fa-rotate-left mt-0.5 text-red-600" aria-hidden="true" />
                <div className="min-w-0">
                  <div className="font-semibold">{t('wo.returnedAt')} {t(`s.${r.step}`)} · {String(data[r.field])}</div>
                  <div className="mt-0.5 text-red-800">{String(data.comments ?? '') || t('wo.noReason')}</div>
                  <div className="mt-1 text-xs text-red-700">{last.user_name ?? '—'} · {fmtDate(last.created_at)} · {t('wo.correctToContinue')}</div>
                </div>
              </div>
            ))}
          </div>
        );
      })()}

      <div className="card mb-4 grid gap-4 p-5 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <div><span className="label">{t('wo.incident')}</span><Link className="font-semibold text-socadel-navy hover:underline" to={`/incidents/${incident.id}`}>{incident.incident_number}</Link> <PriorityBadge value={incident.priority} /></div>
        <div><span className="label">{t('f.status')}</span><StatusBadge kind="wo" value={wo.status} /></div>
        <div><span className="label">{t('f.intervention_status')}</span><StatusBadge kind="iv" value={wo.intervention_status} /></div>
        <div><span className="label">{t('f.team')}</span>{wo.team_name ?? '—'}{wo.team_leader ? ` · ${wo.team_leader}` : ''}</div>
        <div className="sm:col-span-2 lg:col-span-4"><span className="label">{t('f.actions')}</span><p className="whitespace-pre-line text-slate-700">{wo.actions}</p></div>
        {(['skills', 'materials', 'resources', 'authorisations'] as const).map((k) => wo[k] && <div key={k}><span className="label">{t(`f.${k}`)}</span><p className="whitespace-pre-line text-slate-700">{wo[k]}</p></div>)}
      </div>

      <div className="grid min-w-0 gap-4 2xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="min-w-0 space-y-5">
          {/* step navigation: previous, next, and the step to do now (the call to action) */}
          {(() => {
            const flat = SECTIONS.flatMap((x) => x.keys);
            const cur = focus && flat.includes(focus) ? focus : nextKey ?? null;
            const i = cur ? flat.indexOf(cur) : -1;
            const go = (k: string) => { setFocus(k); setTimeout(() => document.getElementById(`step-${k}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60); };
            return (
              <div className="sticky top-2 z-10 grid grid-cols-1 items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:grid-cols-[auto_1fr_auto]">
                <button type="button" className="btn-outline whitespace-nowrap" disabled={i <= 0} onClick={() => go(flat[i - 1])}><i className="fa-solid fa-arrow-left" aria-hidden="true" />{t('wo.prevStep')}</button>
                {nextKey && (
                  <button type="button" className="btn-primary cta-ring justify-self-center whitespace-nowrap" onClick={() => go(nextKey)}>
                    <span className="text-xs font-normal opacity-80">{t('wo.doNow')}</span> {t(`s.${nextKey}`)}<i className="fa-solid fa-arrow-right" aria-hidden="true" />
                  </button>
                )}
                <button type="button" className="btn-outline whitespace-nowrap" disabled={i < 0 || i >= flat.length - 1} onClick={() => go(flat[i + 1])}>{t('wo.nextStep')}<i className="fa-solid fa-arrow-right" aria-hidden="true" /></button>
              </div>
            );
          })()}
          {SECTIONS.map((sec) => (
            <section key={sec.phase}>
              <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">{t(sec.phase)}</h2>
              {sec.phase === 'wo.phase4' && <div className="mb-2"><Notice tone="blue">{t('wo.t1t2')}</Notice></div>}
              {sec.phase === 'wo.phase5' && <div className="mb-2"><Notice tone="blue">{t('wo.validationNote')}</Notice></div>}
              <div className="space-y-2">{sec.keys.map((k) => <div key={k} id={`step-${k}`} className="scroll-mt-40">{form(k)}</div>)}</div>
            </section>
          ))}
          {keys.has('network_decision') && (
            <Notice tone={wo.network_modified ? 'amber' : 'blue'} icon="fa-network-wired">
              {wo.network_modified ? <>{t('wo.gtrCreated')} · <Link className="font-semibold underline" to="/network">{d.network_tasks.map((n) => n.task_number).join(', ')}</Link></> : t('wo.noGtr')}
            </Notice>
          )}
        </div>
        <div className="min-w-0 space-y-4">
          <Card title={t('att.title')} icon="fa-paperclip">
            <Attachments listPath={`/incidents/${incident.id}/attachments`} uploadPath={`/work-orders/${wo.id}/attachments`} categories={['field_photo', 'document']} onChanged={load} />
          </Card>
          <Card title={t('inc.history')} icon="fa-clock-rotate-left" className="h-fit"><Timeline events={d.events} /></Card>
        </div>
      </div>
      {archiving && <ArchiveDialog kind="workOrder" path={`/work-orders/${wo.id}`} onClose={() => setArchiving(false)} onDone={() => nav('/trash')} />}
    </>
  );
}
