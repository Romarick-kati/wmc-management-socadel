import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import type { Stats } from '../lib/types';
import { useI18n } from '../i18n';
import { useAuth } from '../lib/auth';
import { Bars, Card, Kpi, PageHeader, Spinner } from '../components/ui';
import IncidentTable from '../components/IncidentTable';
import { PRIORITIES, WO_STATUSES } from '../lib/steps';

/** The five phases of the workflow, with the steps that belong to each. Counts come from the database. */
const PHASES: { n: number; steps: string[]; to: string }[] = [
  { n: 1, steps: ['2'], to: '/incidents' },
  { n: 2, steps: ['3', '4a', '4b', '4c'], to: '/incidents' },
  { n: 3, steps: ['5', '6', '7', '8', '9', '10'], to: '/incidents' },
  { n: 4, steps: ['11', '12', '13', '14', '15', '16', '17', '18', '19'], to: '/work-orders' },
  { n: 5, steps: ['20', '21', '22', '23', '24', '25', '26'], to: '/validation' },
];

export default function Dashboard() {
  const { t } = useI18n();
  const nav = useNavigate();
  const { config } = useAuth();
  const [s, setS] = useState<Stats | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => { api.get<Stats>('/stats').then(setS).catch(() => setError(true)); }, []);

  if (error) return <p className="text-sm text-red-600">{t('c.error')}</p>;
  if (!s) return <Spinner />;

  const I = s.incidents;
  const open = (I.total ?? 0) - (I.by_status.Closed ?? 0);
  const phaseCount = (steps: string[]) => steps.reduce((a, k) => a + (I.by_step[k] ?? 0), 0);
  const canRegister = config?.allowed.reception ?? true;

  return (
    <>
      <PageHeader icon="fa-gauge-high" title={t('dash.title')}
        actions={canRegister ? <button className="btn-accent" onClick={() => nav('/incidents?new=1')}><i className="fa-solid fa-plus" />{t('dash.newIncident')}</button> : undefined} />

      <div className="motion-stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon="fa-triangle-exclamation" label={t('dash.open')} value={open} tone="blue" />
        <Kpi icon="fa-bell" label={t('dash.new')} value={I.by_status.New ?? 0} tone="green" />
        <Kpi icon="fa-screwdriver-wrench" label={t('dash.inProgress')} value={I.by_status.InProgress ?? 0} tone="amber" />
        <Kpi icon="fa-clipboard-check" label={t('dash.pendingValidation')} value={s.work_orders.pending_validation} tone="violet" />
      </div>

      <Card title={t('dash.phases')} icon="fa-route" className="mt-5">
        <div className="motion-stagger grid divide-y divide-slate-100 sm:grid-cols-5 sm:divide-x sm:divide-y-0">
          {PHASES.map((p) => (
            <Link key={p.n} to={p.to} className="group flex flex-col gap-1 px-4 py-3 first:pl-0 last:pr-0 hover:bg-slate-50">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t(`ph.${p.n}`)}</span>
              <span className="text-2xl font-semibold tabular-nums text-socadel-navy">{phaseCount(p.steps)}</span>
              <span className="text-xs text-slate-400 group-hover:text-socadel-blue">{t('c.view')} →</span>
            </Link>
          ))}
        </div>
      </Card>

      <div className="motion-stagger mt-5 grid gap-5 xl:grid-cols-3">
        <Card title={t('dash.recent')} icon="fa-clock-rotate-left" className="xl:col-span-2 [&>div]:!p-0"
          actions={<Link to="/incidents" className="text-xs font-semibold text-socadel-blue hover:underline">{t('c.view')} →</Link>}>
          <IncidentTable rows={s.recent} compact />
        </Card>
        <div className="grid gap-5">
          <Card title={t('dash.byPriority')} icon="fa-flag">
            <Bars rows={[...PRIORITIES, 'none'].map((p) => ({ label: p === 'none' ? t('dash.notAssessed') : t(`p.${p}`), value: I.by_priority[p] ?? 0 }))} />
          </Card>
          <Card title={t('dash.woStatus')} icon="fa-file-lines">
            <Bars rows={WO_STATUSES.map((x) => ({ label: t(`wo.${x}`), value: s.work_orders.by_status[x] ?? 0 }))} />
          </Card>
        </div>
      </div>
    </>
  );
}
