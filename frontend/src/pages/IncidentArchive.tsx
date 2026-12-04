import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useI18n } from '../i18n';
import { Card, PageHeader, Spinner } from '../components/ui';
import Attachments from '../components/Attachments';

interface Att { id: number; mime_type: string | null; category: string; work_order_id: number | null }
const isPhoto = (a: Att) => a.category.includes('photo') || (a.mime_type ?? '').startsWith('image/');

/** Automatic archive of one incident: every attachment of the incident, under its number. Empty when none. */
export default function IncidentArchive() {
  const { id } = useParams();
  const { t } = useI18n();
  const [number, setNumber] = useState<string | null>(null);
  const [rows, setRows] = useState<Att[] | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    api.get<{ incident: { incident_number: string } }>(`/incidents/${id}`).then((r) => setNumber(r.incident.incident_number)).catch(() => setNumber('—'));
  }, [id]);
  useEffect(() => {
    api.get<{ data: Att[] }>(`/incidents/${id}/attachments`).then((r) => setRows(r.data)).catch(() => setRows([]));
  }, [id, tick]);

  if (!rows || !number) return <Spinner />;
  const photos = rows.filter(isPhoto).length;
  const docs = rows.length - photos;
  const workOrders = new Set(rows.filter((a) => a.work_order_id).map((a) => a.work_order_id)).size;
  // back button: outlined in the brand blue
  const stat = (icon: string, label: string, value: number) => (
    <div className="card flex items-center gap-4 p-5">
      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-socadel-blue"><i className={`fa-solid ${icon}`} aria-hidden="true" /></span>
      <div><div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</div><div className="text-2xl font-semibold tabular-nums text-socadel-navy">{value}</div></div>
    </div>
  );

  return (
    <>
      <PageHeader icon="fa-folder-open" title={`${t('arch2.title')} · ${number}`} subtitle={t('arch2.subtitle')}
        actions={<Link to={`/incidents/${id}`} className="btn-outline"><i className="fa-solid fa-arrow-left" aria-hidden="true" />{t('arch2.back')}</Link>} />

      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        {stat('fa-paperclip', t('arch2.total'), rows.length)}
        {stat('fa-image', t('arch2.photos'), photos)}
        {stat('fa-file-lines', t('arch2.docs'), docs)}
      </div>

      {rows.length === 0 && (
        <Card title={t('arch2.emptyTitle')} icon="fa-circle-info" className="mb-5">
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-slate-100 text-slate-400"><i className="fa-regular fa-folder-open text-2xl" aria-hidden="true" /></span>
            <p className="max-w-md text-sm text-slate-600">{t('arch2.empty')}</p>
          </div>
        </Card>
      )}

      <Card title={`${rows.length} ${t('arch2.files')} · ${workOrders} ${t('arch2.workOrders')}`} icon="fa-paperclip">
        <Attachments listPath={`/incidents/${id}/attachments`} uploadPath={`/incidents/${id}/attachments`} categories={['incident_photo', 'document']} onChanged={() => setTick((k) => k + 1)} />
      </Card>
    </>
  );
}
