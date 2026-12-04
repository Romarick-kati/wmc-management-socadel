import { useEffect, useState } from 'react';
import { subscribeUploads, uploadJobs, type UploadJob } from '../lib/uploadQueue';
import { useI18n } from '../i18n';

/** Progress of the files sent in the background after a registration. */
export default function UploadBanner() {
  const { t } = useI18n();
  const [jobs, setJobs] = useState<UploadJob[]>(uploadJobs());
  useEffect(() => subscribeUploads(() => setJobs(uploadJobs())), []);
  if (!jobs.length) return null;
  return (
    <div className="fixed bottom-4 right-4 z-40 flex w-80 flex-col gap-2" aria-live="polite">
      {jobs.map((j) => {
        const pct = Math.round((j.done / j.total) * 100);
        const tone = j.state === 'error' ? 'border-red-200' : j.state === 'done' ? 'border-emerald-200' : 'border-socadel-blue/30';
        return (
          <div key={j.id} className={`animate-rise rounded-xl border ${tone} bg-white p-4 shadow-lg`}>
            <div className="flex items-center justify-between gap-2 text-sm font-semibold text-socadel-navy">
              <span className="flex items-center gap-2">
                <i className={`fa-solid ${j.state === 'error' ? 'fa-triangle-exclamation text-red-600' : j.state === 'done' ? 'fa-circle-check text-emerald-600' : 'fa-cloud-arrow-up text-socadel-blue'}`} aria-hidden="true" />
                {j.state === 'sending' ? t('up.sending') : j.state === 'done' ? t('up.done') : t('up.error')}
              </span>
              <span className="tabular-nums text-slate-500">{j.done}/{j.total}</span>
            </div>
            <div className="mt-1 truncate text-xs text-slate-500">{j.label}</div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
              <div className={`h-full rounded-full transition-all duration-500 ${j.state === 'error' ? 'bg-red-500' : 'bg-socadel-blue'}`} style={{ width: `${pct}%` }} />
            </div>
            {j.message && <div className="mt-2 text-xs text-red-700">{j.message}</div>}
          </div>
        );
      })}
    </div>
  );
}
