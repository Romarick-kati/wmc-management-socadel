import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import type { Stats } from '../lib/types';
import { useI18n } from '../i18n';
import { Bars, Card, Kpi, Notice, PageHeader, Spinner } from '../components/ui';
import { fetchBlob, saveBlob } from '../lib/api';
import { CHANNELS, INCIDENT_STATUSES, PRIORITIES } from '../lib/steps';

export default function Reports() {
  const { t } = useI18n();
  const [s, setS] = useState<Stats | null>(null);
  useEffect(() => { api.get<Stats>('/stats').then(setS).catch(() => undefined); }, []);
  if (!s) return <Spinner />;
  const I = s.incidents, W = s.work_orders, N = s.network_tasks;
  const netTotal = Object.values(N).reduce((a, b) => a + b, 0);
  const netPending = (N.ToProcess ?? 0) + (N.InProgress ?? 0) + (N.OnHold ?? 0);

  return (
    <>
      <PageHeader icon="fa-chart-column" title={t('rep.title')} />
      <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">{t('rep.counts')}</h2>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Kpi icon="fa-folder-open" label={t('rep.open')} value={I.total - (I.by_status.Closed ?? 0)} />
        <Kpi icon="fa-folder-closed" label={t('rep.closed')} value={I.by_status.Closed ?? 0} />
        <Kpi icon="fa-file-lines" label={t('rep.woCreated')} value={W.total} />
        <Kpi icon="fa-file-circle-check" label={t('rep.woClosed')} value={W.by_status.Closed ?? 0} />
        <Kpi icon="fa-network-wired" label={t('rep.netDeclared')} value={netTotal} />
        <Kpi icon="fa-hourglass-half" label={t('rep.netPending')} value={netPending} />
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        <Card title={t('dash.total')} icon="fa-triangle-exclamation"><Bars rows={INCIDENT_STATUSES.map((x) => ({ label: t(`st.${x}`), value: I.by_status[x] ?? 0 }))} /></Card>
        <Card title={t('dash.byPriority')} icon="fa-flag"><Bars rows={PRIORITIES.map((x) => ({ label: t(`p.${x}`), value: I.by_priority[x] ?? 0, color: '#0F3D66' }))} /></Card>
        <Card title={t('dash.byChannel')} icon="fa-phone-volume"><Bars rows={CHANNELS.map((x) => ({ label: t(`ch.${x}`), value: I.by_channel[x] ?? 0, color: '#0B7A43' }))} /></Card>
      </div>
      <Card title={t('rep.exports')} icon="fa-file-export" className="mt-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <button className="btn-ghost justify-start" onClick={() => fetchBlob('/export/incidents.csv').then((b) => saveBlob(b, 'wmc-incidents.csv'))}><i className="fa-solid fa-file-csv" />{t('rep.csvIncidents')}</button>
          <button className="btn-ghost justify-start" onClick={() => fetchBlob('/export/work-orders.csv').then((b) => saveBlob(b, 'wmc-work-orders.csv'))}><i className="fa-solid fa-file-csv" />{t('rep.csvWo')}</button>
        </div>
        <p className="mt-3 text-xs text-slate-500">{t('rep.exportNote')}</p>
        <p className="mt-1 text-xs text-slate-500">{t('rep.printHint')}</p>
      </Card>
      <Card title={t('rep.formulas')} icon="fa-stopwatch" className="mt-4">
        <Notice icon="fa-circle-info">{t('rep.formulasNote')}</Notice>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {['rep.mttr', 'rep.mtbf', 'rep.sla', 'rep.woAnalysis'].map((k) => (
            <div key={k} className="rounded-lg border border-dashed border-slate-300 p-4">
              <div className="text-sm font-semibold text-slate-700">{t(k)}</div>
              <div className="mt-2 text-xs font-semibold uppercase tracking-wide text-amber-600"><i className="fa-solid fa-hourglass-half mr-1" />{t('c.confirmPending')}</div>
            </div>
          ))}
        </div>
        <p className="mt-4 text-xs text-slate-400">{t('rep.export')}</p>
      </Card>
    </>
  );
}
