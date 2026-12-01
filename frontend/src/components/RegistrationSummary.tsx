import { useI18n } from '../i18n';
import Attachments from './Attachments';
import type { Incident } from '../lib/types';

/** Shown on the incident page after registration: the number, the three times, the report, and its attachments. */
export default function RegistrationSummary({ inc, onChanged }: { inc: Incident & { created_by_name?: string | null }; onChanged: () => void }) {
  const { t, fmtDate } = useI18n();
  const times = [
    { icon: 'fa-clock', label: t('auto.received'), value: fmtDate(inc.received_at) },
    { icon: 'fa-circle-check', label: t('auto.recorded'), value: fmtDate(inc.created_at) },
    { icon: 'fa-bolt', label: t('auto.occurred'), value: inc.occurred_at ? fmtDate(inc.occurred_at) : '—' },
  ];
  const facts: [string, string | null | undefined][] = [
    [t('f.channel'), inc.channel ? t(`ch.${inc.channel}`) : null],
    [t('f.reporter_information'), inc.reporter_information],
    [t('f.reporter_phone'), inc.reporter_phone],
    [t('f.town'), inc.town],
    [t('f.quarter'), inc.quarter],
    [t('f.location'), inc.location],
    [t('auto.by'), inc.created_by_name],
  ];

  return (
    <section className="mb-5 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 px-6 py-4">
        <div className="flex items-center gap-4">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-50 text-socadel-blue"><i className="fa-solid fa-circle-check text-lg" /></span>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('reg.title')}</div>
            <div className="text-xl font-semibold tabular-nums text-socadel-navy">{inc.incident_number}</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('reg.status')}</span>
          <span className={`rounded-full px-3 py-1 text-sm font-semibold ${inc.status === 'New' ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200' : 'bg-slate-100 text-slate-700'}`}><i className="fa-solid fa-circle mr-1.5 text-[7px]" aria-hidden="true" />{t(`st.${inc.status}`)}</span>
        </div>
      </header>

      <div className="grid gap-3 border-b border-slate-100 bg-slate-50/60 px-6 py-4 sm:grid-cols-3">
        {times.map((x) => (
          <div key={x.label} className="flex items-start gap-3 rounded-lg bg-white px-4 py-3 ring-1 ring-slate-200">
            <i className={`fa-solid ${x.icon} mt-1 text-socadel-blue`} aria-hidden="true" />
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{x.label}</div>
              <div className="font-medium tabular-nums text-slate-800">{x.value}</div>
            </div>
          </div>
        ))}
      </div>

      <dl className="grid gap-x-8 gap-y-4 px-6 py-5 text-sm sm:grid-cols-2 lg:grid-cols-3">
        {facts.map(([k, v]) => (
          <div key={k}>
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{k}</dt>
            <dd className="mt-0.5 text-slate-800">{v || <span className="text-slate-400">{t('c.notProvided')}</span>}</dd>
          </div>
        ))}
      </dl>

      {inc.description && (
        <div className="border-t border-slate-100 px-6 py-4">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('f.description')}</div>
          <p className="mt-1 whitespace-pre-line text-sm text-slate-800">{inc.description}</p>
        </div>
      )}

      <div className="border-t border-slate-100 px-6 py-5">
        <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
          <i className="fa-solid fa-paperclip" aria-hidden="true" />{t('reg.attachments')}
        </div>
        <Attachments listPath={`/incidents/${inc.id}/attachments`} uploadPath={`/incidents/${inc.id}/attachments`} categories={['incident_photo', 'document']} onChanged={onChanged} />
      </div>
    </section>
  );
}
