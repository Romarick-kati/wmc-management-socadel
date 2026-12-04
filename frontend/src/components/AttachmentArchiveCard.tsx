import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { useI18n } from '../i18n';
import { subscribeUploads } from '../lib/uploadQueue';

/** Compact card on the registration page: the incident's attachment archive, named with its number. */
export default function AttachmentArchiveCard({ incidentId, incidentNumber }: { incidentId: number; incidentNumber: string }) {
  const { t } = useI18n();
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    api.get<{ data: unknown[] }>(`/incidents/${incidentId}/attachments`).then((r) => setCount(r.data.length)).catch(() => setCount(0));
  }, [incidentId]);
  // refreshed when the background upload of this incident's files finishes a batch
  useEffect(() => subscribeUploads(() => { api.get<{ data: unknown[] }>(`/incidents/${incidentId}/attachments`).then((r) => setCount(r.data.length)).catch(() => undefined); }), [incidentId]);
  const empty = count === 0;
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-5">
      <div className="flex items-center gap-4">
        <span className={`flex h-12 w-12 items-center justify-center rounded-xl transition-transform duration-300 hover:-translate-y-0.5 ${empty ? 'bg-slate-100 text-slate-400' : 'bg-blue-50 text-socadel-blue'}`}>
          <i className={`fa-solid ${empty ? 'fa-folder-open' : 'fa-folder-tree'} text-lg`} aria-hidden="true" />
        </span>
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('arch2.title')} · {incidentNumber}</div>
          <div className="font-semibold text-socadel-navy">
            {count === null ? '…' : empty ? t('arch2.noneShort') : `${count} ${t('arch2.files')}`}
          </div>
        </div>
      </div>
      <Link to={`/incidents/${incidentId}/archive`} className="btn-primary">
        <i className="fa-solid fa-folder-open" aria-hidden="true" />{t('arch2.open')}<i className="fa-solid fa-arrow-right" aria-hidden="true" />
      </Link>
    </div>
  );
}
