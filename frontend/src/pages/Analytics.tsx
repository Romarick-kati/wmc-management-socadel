import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useI18n } from '../i18n';
import { Card, Kpi, PageHeader, Spinner } from '../components/ui';
import { BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, Tooltip, Legend, CartesianGrid, ResponsiveContainer } from 'recharts';

interface Analytics {
  incidents_per_day: { date: string; count: number }[];
  by_priority: { label: string; count: number }[];
  by_channel: { label: string; count: number }[];
  by_status: { label: string; count: number }[];
  work_orders_by_status: { label: string; count: number }[];
  teams_by_availability: { label: string; count: number }[];
  network_by_status: { label: string; count: number }[];
  funnel: { step: string; key: string; count: number }[];
  totals: { incidents: number; closed: number; located: number };
  kpi?: { mttr_hours: number | null; closed_measured: number; work_orders_done: number; work_orders_open: number; mtbf: null; sla: null };
}

const PALETTE = ['#0F3D66', '#1C74BC', '#0B7A43', '#FFCE08', '#C8102E', '#6d28d9', '#64748b', '#0891b2'];
const PRIO_COLOR: Record<string, string> = { P0: '#C8102E', P1: '#f97316', P2: '#FFCE08', P3: '#0B7A43' };

/** Charts computed from the database. Every label comes from the translation file. */
export default function Analytics() {
  const { t, lang } = useI18n();
  const [d, setD] = useState<Analytics | null>(null);
  useEffect(() => { api.get<Analytics>('/analytics').then(setD).catch(() => undefined); }, []);
  if (!d) return <Spinner />;

  const label = (kind: string, v: string) => (v === 'none' ? t('dash.notAssessed') : t(`${kind}.${v}`));
  const pie = (rows: { label: string; count: number }[], kind: string, colorOf?: (k: string) => string) =>
    rows.map((r, i) => ({ name: label(kind, r.label), value: r.count, color: colorOf ? colorOf(r.label) : PALETTE[i % PALETTE.length] }));
  const priority = pie(d.by_priority, 'p', (k) => PRIO_COLOR[k] ?? '#94a3b8');
  const channel = pie(d.by_channel, 'ch');
  const perDay = d.incidents_per_day.map((x) => ({ day: new Date(x.date).toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-GB', { day: '2-digit', month: '2-digit' }), count: x.count }));
  const funnel = d.funnel.filter((f) => f.count > 0 || ['qualify', 'orient', 'priority'].includes(f.key)).map((f) => ({ step: f.step, name: t(`s.${f.key}`), count: f.count }));

  const tip = { contentStyle: { borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 } };
  return (
    <>
      <PageHeader icon="fa-chart-line" title={t('an.title')} subtitle={t('an.subtitle')} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Kpi icon="fa-triangle-exclamation" label={t('an.totalIncidents')} value={d.totals.incidents} />
        <Kpi icon="fa-circle-check" label={t('an.closedIncidents')} value={d.totals.closed} />
        <Kpi icon="fa-location-dot" label={t('an.locatedIncidents')} value={d.totals.located} />
        <Kpi icon="fa-stopwatch" label={t('an.mttr')} value={d.kpi?.mttr_hours != null ? `${d.kpi.mttr_hours} h` : '—'} />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card title={t('an.perDay')} icon="fa-calendar-day" className="xl:col-span-2">
          <div className="h-64"><ResponsiveContainer width="100%" height="100%">
            <LineChart data={perDay}><CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" /><XAxis dataKey="day" tick={{ fontSize: 11 }} interval={3} /><YAxis allowDecimals={false} tick={{ fontSize: 11 }} /><Tooltip {...tip} />
              <Line type="monotone" dataKey="count" name={t('an.received')} stroke="#1C74BC" strokeWidth={2.5} dot={false} isAnimationActive /></LineChart>
          </ResponsiveContainer></div>
        </Card>
        <Card title={t('an.byPriority')} icon="fa-flag">
          <div className="h-64"><ResponsiveContainer width="100%" height="100%">
            <PieChart><Tooltip {...tip} /><Legend wrapperStyle={{ fontSize: 12 }} />
              <Pie data={priority} dataKey="value" nameKey="name" innerRadius={50} outerRadius={85} paddingAngle={2} isAnimationActive>
                {priority.map((p, i) => <Cell key={i} fill={p.color} />)}</Pie></PieChart>
          </ResponsiveContainer></div>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title={t('an.funnel')} icon="fa-filter">
          <p className="mb-2 text-xs text-slate-500">{t('an.funnelNote')}</p>
          <div className="h-72"><ResponsiveContainer width="100%" height="100%">
            <BarChart data={funnel} layout="vertical" margin={{ left: 10 }}><CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" /><XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} /><YAxis type="category" dataKey="name" width={170} tick={{ fontSize: 10 }} /><Tooltip {...tip} />
              <Bar dataKey="count" name={t('an.incidents')} fill="#1C74BC" radius={[0, 4, 4, 0]} isAnimationActive /></BarChart>
          </ResponsiveContainer></div>
        </Card>
        <Card title={t('an.byChannel')} icon="fa-phone-volume">
          <div className="h-72"><ResponsiveContainer width="100%" height="100%">
            <BarChart data={channel.map((c) => ({ name: c.name, count: c.value }))}><CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" /><XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-20} textAnchor="end" height={60} /><YAxis allowDecimals={false} tick={{ fontSize: 11 }} /><Tooltip {...tip} />
              <Bar dataKey="count" name={t('an.incidents')} fill="#0B7A43" radius={[4, 4, 0, 0]} isAnimationActive /></BarChart>
          </ResponsiveContainer></div>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {[
          { title: t('an.byStatus'), rows: d.by_status, kind: 'st' },
          { title: t('an.woStatus'), rows: d.work_orders_by_status, kind: 'wo' },
          { title: t('an.teams'), rows: d.teams_by_availability, kind: 'av' },
          { title: t('an.network'), rows: d.network_by_status, kind: 'net' },
        ].map((block) => (
          <Card key={block.title} title={block.title}>
            {block.rows.length === 0 ? <p className="text-sm text-slate-400">{t('c.empty')}</p> : (
              <div className="h-44"><ResponsiveContainer width="100%" height="100%">
                <PieChart><Tooltip {...tip} />
                  <Pie data={block.rows.map((r) => ({ name: label(block.kind, r.label), value: r.count }))} dataKey="value" nameKey="name" outerRadius={62} isAnimationActive>
                    {block.rows.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}</Pie><Legend wrapperStyle={{ fontSize: 11 }} /></PieChart>
              </ResponsiveContainer></div>
            )}
          </Card>
        ))}
      </div>
    </>
  );
}
