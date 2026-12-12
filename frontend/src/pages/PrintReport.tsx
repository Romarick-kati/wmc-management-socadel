import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../lib/api';
import type { Attachment, Incident, IncidentDetail, NetworkTask, WfEvent, WorkOrder } from '../lib/types';
import { useI18n } from '../i18n';
import { Spinner } from '../components/ui';
import { kindKey } from '../lib/files';

/**
 * Printable professional report (use the browser's "Save as PDF").
 * Route: /print/incident/:id  and  /print/work-order/:id  (no sidebar).
 */
/** Translates a stored system value (e.g. 'validated', 'P1', 'WaitingConsignation') into the current language. */
const VALUE_PREFIXES = ['dec', 'p', 'rs', 'nm', 'iv', 'st', 'wo', 'net', 'av', 'ch', 'src', 'sys', 'role'];
function translateValue(t: (k: string) => string, v: string): string {
  for (const pre of VALUE_PREFIXES) {
    const k = `${pre}.${v}`;
    if (t(k) !== k) return t(k);
  }
  return v;
}

export default function PrintReport({ kind }: { kind: 'incident' | 'work-order' }) {
  const { id } = useParams();
  const { t, fmtDate } = useI18n();
  const [data, setData] = useState<{ incident: Incident; events: WfEvent[]; work_orders?: WorkOrder[]; network_tasks?: NetworkTask[]; wo?: WorkOrder; attachments: Attachment[] } | null>(null);
  const [err, setErr] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        if (kind === 'incident') {
          const d = await api.get<IncidentDetail>(`/incidents/${id}`);
          const a = await api.get<{ data: Attachment[] }>(`/incidents/${id}/attachments`).then((r) => r.data).catch(() => []);
          setData({ incident: d.incident, events: d.events, work_orders: d.work_orders, network_tasks: d.network_tasks, attachments: a });
        } else {
          const d = await api.get<{ work_order: WorkOrder; incident: Incident; events: WfEvent[]; network_tasks: NetworkTask[] }>(`/work-orders/${id}`);
          const a = await api.get<{ data: Attachment[] }>(`/incidents/${d.incident.id}/attachments`).then((r) => r.data.filter((x) => x.work_order_id === d.work_order.id)).catch(() => []);
          setData({ incident: d.incident, events: d.events, wo: d.work_order, network_tasks: d.network_tasks, attachments: a });
        }
      } catch { setErr(true); }
    })();
  }, [kind, id]);

  if (err) return <p className="p-8 text-red-600">{t('c.error')}</p>;
  if (!data) return <Spinner />;
  const inc = data.incident;
  const row = (k: string, v: React.ReactNode) => (
    <tr className="border-b border-slate-200 align-top"><th className="w-40 py-1.5 pr-3 text-left text-xs font-semibold text-slate-500">{k}</th><td className="py-1.5 text-sm">{v || '—'}</td></tr>
  );

  return (
    <div className="mx-auto max-w-4xl bg-white p-8 text-slate-800 print:p-0">
      <div className="mb-4 flex items-center justify-between print:hidden">
        <span className="text-xs text-slate-500">{t('rep.printHint')}</span>
        <div className="flex gap-2"><button className="btn-primary" onClick={() => window.print()}><i className="fa-solid fa-print" />{t('print.button')}</button>
          <button className="btn-ghost" onClick={() => window.close()}>{t('print.close')}</button></div>
      </div>

      <header className="flex items-center justify-between border-b-4 border-socadel-navy pb-4">
        <img src="/socadel-logo.png" alt="SOCADEL" className="h-16 w-auto" />
        <div className="text-right">
          <div className="text-xs font-semibold uppercase tracking-wider text-socadel-blue">{t('app.name')}</div>
          <h1 className="text-2xl font-bold text-socadel-navy">{kind === 'incident' ? inc.incident_number : data.wo?.wo_number}</h1>
          <div className="text-xs text-slate-500">{t('print.title')} · {kind === 'incident' ? t('inc.detail') : t('wo.detail')} · {t('print.generated')} {fmtDate(new Date().toISOString())}</div>
        </div>
      </header>

      <section className="mt-5">
        <h2 className="mb-2 border-l-4 border-socadel-yellow pl-2 text-sm font-bold uppercase text-socadel-navy">{t('print.summary')}</h2>
        <table className="w-full"><tbody>
          {kind === 'incident' ? <>
            {row(t('inc.number'), inc.incident_number)}
            {row(t('f.received_at'), fmtDate(inc.received_at))}
            {row(t('f.channel'), inc.channel && t(`ch.${inc.channel}`))}
            {row(t('f.source'), inc.source && t(`src.${inc.source}`))}
            {row(t('f.reporter_information'), inc.reporter_information)}
            {row(t('f.reported_location'), inc.reported_location)}
            {row(t('f.location'), inc.location)}
            {row(t('f.description'), inc.description)}
            {row(t('f.related_equipment'), inc.related_equipment)}
            {row(t('f.priority'), inc.priority && t(`p.${inc.priority}`))}
            {row(t('f.status'), t(`st.${inc.status}`))}
          </> : <>
            {row(t('wo.incident'), `${inc.incident_number} · ${t('f.priority')} ${inc.priority ?? '—'}`)}
            {row(t('f.intervention_type'), data.wo?.intervention_type)}
            {row(t('f.actions'), data.wo?.actions)}
            {row(t('f.team'), data.wo?.team_name)}
            {row(t('f.team_leader'), data.wo?.team_leader)}
            {row(t('f.status'), data.wo && t(`wo.${data.wo.status}`))}
            {row(t('f.intervention_status'), data.wo?.intervention_status && t(`iv.${data.wo.intervention_status}`))}
          </>}
        </tbody></table>
      </section>

      {kind === 'incident' && data.work_orders && data.work_orders.length > 0 && (
        <section className="mt-5">
          <h2 className="mb-2 border-l-4 border-socadel-yellow pl-2 text-sm font-bold uppercase text-socadel-navy">{t('print.workOrders')}</h2>
          <table className="w-full text-sm"><thead><tr className="border-b text-left text-xs text-slate-500"><th className="py-1">{t('f.wo_number')}</th><th>{t('f.intervention_type')}</th><th>{t('f.team')}</th><th>{t('f.status')}</th></tr></thead>
            <tbody>{data.work_orders.map((w) => <tr key={w.id} className="border-b"><td className="py-1">{w.wo_number}</td><td>{w.intervention_type}</td><td>{w.team_name ?? '—'}</td><td>{t(`wo.${w.status}`)}</td></tr>)}</tbody></table>
        </section>
      )}

      {data.network_tasks && data.network_tasks.length > 0 && (
        <section className="mt-5">
          <h2 className="mb-2 border-l-4 border-socadel-yellow pl-2 text-sm font-bold uppercase text-socadel-navy">{t('print.gtr')}</h2>
          <ul className="text-sm">{data.network_tasks.map((n) => <li key={n.id}>{n.task_number} — {t(`net.${n.status}`)}</li>)}</ul>
        </section>
      )}

      <section className="mt-5">
        <h2 className="mb-2 border-l-4 border-socadel-yellow pl-2 text-sm font-bold uppercase text-socadel-navy">{t('print.steps')}</h2>
        <table className="w-full text-sm"><thead><tr className="border-b text-left text-xs text-slate-500"><th className="py-1">{t('c.step')}</th><th>{t('f.received_at')}</th><th>{t('print.by')}</th><th>{t('print.summary')}</th></tr></thead>
          <tbody>{data.events.map((e) => (
            <tr key={e.id} className="border-b align-top">
              <td className="py-1.5 pr-2 whitespace-nowrap font-semibold">{t(`s.${e.step_key}`)}</td>
              <td className="whitespace-nowrap pr-2 text-xs">{fmtDate(e.created_at)}</td>
              <td className="pr-2 text-xs">{e.user_name ?? '—'}</td>
              <td className="text-xs text-slate-600">{Object.entries(e.data ?? {}).filter(([k, v]) => v !== '' && v !== null && typeof v !== 'object' && t(`f.${k}`) !== `f.${k}`).map(([k, v]) => `${t(`f.${k}`)}: ${typeof v === 'boolean' ? (v ? t('c.yes') : t('c.no')) : translateValue(t, String(v))}`).join(' · ')}</td>
            </tr>
          ))}</tbody></table>
      </section>

      <section className="mt-5">
        <h2 className="mb-2 border-l-4 border-socadel-yellow pl-2 text-sm font-bold uppercase text-socadel-navy">{t('print.attachments')}</h2>
        {data.attachments.length === 0 ? <p className="text-sm text-slate-500">—</p> : (
          <ul className="text-sm">{data.attachments.map((a) => <li key={a.id}>{a.original_name} · {t(kindKey(a))} · {fmtDate(a.created_at)}</li>)}</ul>
        )}
      </section>

      <footer className="mt-8 border-t pt-3 text-[11px] text-slate-500">{t('print.footer')}</footer>
    </div>
  );
}
