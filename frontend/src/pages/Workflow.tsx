import { Link } from 'react-router-dom';
import { OFFICIAL_STEPS } from '../lib/steps';
import { useI18n } from '../i18n';
import { Badge, PageHeader } from '../components/ui';

const COLORS = ['#0F3D66', '#1C74BC', '#0B7A43', '#d97706', '#6d28d9'];

export default function Workflow() {
  const { t } = useI18n();
  return (
    <>
      <PageHeader icon="fa-route" title={t('wf.title')} subtitle={t('wf.subtitle')} />
      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-5">
        {[1, 2, 3, 4, 5].map((p) => (
          <section key={p} className="card overflow-hidden">
            <header className="px-4 py-3 text-sm font-bold text-white" style={{ background: COLORS[p - 1] }}>{p}. {t(`ph.${p}`)}</header>
            <ul className="divide-y divide-slate-100">
              {OFFICIAL_STEPS.filter((s) => s.phase === p).map((s) => {
                const inner = (
                  <div className="flex items-start gap-3 px-4 py-2.5">
                    <span className="mt-0.5 flex h-7 min-w-7 items-center justify-center rounded-full bg-slate-100 px-1.5 text-xs font-bold text-socadel-navy">{s.no}</span>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-slate-800">{t(`w.${s.no}`)}</div>
                      <div className="text-xs text-slate-500">{t(`act.${s.actor}`)}</div>
                      {s.status === 'outside' && <div className="mt-1"><Badge>{t('wf.outside')}</Badge></div>}
                      {s.status === 'partial' && <div className="mt-1"><Badge tone="amber">{t('wf.partial')} · {t('wf.partialNote')}</Badge></div>}
                    </div>
                  </div>
                );
                return <li key={s.no}>{s.where ? <Link to={s.where} className="block hover:bg-slate-50">{inner}</Link> : inner}</li>;
              })}
            </ul>
          </section>
        ))}
      </div>
      <p className="mt-4 text-xs text-slate-400">{t('wf.outsideNote')}</p>
    </>
  );
}
