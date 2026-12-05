import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import { downloadFile } from '../lib/files';
import { useI18n } from '../i18n';
import { Card, PageHeader, Spinner } from '../components/ui';
import Attachments from '../components/Attachments';
import FilePreview from '../components/FilePreview';

interface Att { id: number; original_name: string; mime_type: string | null; category: string; size_bytes: number | null; work_order_id: number | null; wo_number?: string | null; uploaded_by_name?: string | null; created_at: string }
const isPhoto = (a: Att) => a.category.includes('photo') || (a.mime_type ?? '').startsWith('image/');
const sizeOf = (n: number | null) => (n == null ? '—' : n > 1048576 ? `${(n / 1048576).toFixed(1)} Mo` : `${Math.max(1, Math.round(n / 1024))} Ko`);

/**
 * Attachment archive of one incident, in folders:
 *  - "Registration report": the files sent when the incident was registered;
 *  - one folder per work order ("Field work · OT-…"): the files of its field work.
 */
export default function IncidentArchive({ embedded = false }: { embedded?: boolean }) {
  const { id } = useParams<{ id: string }>();
  const { t, fmtDate } = useI18n();
  const [number, setNumber] = useState<string | null>(null);
  const [rows, setRows] = useState<Att[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [msg, setMsg] = useState('');

  useEffect(() => { api.get<{ incident: { incident_number: string } }>(`/incidents/${id}`).then((r) => setNumber(r.incident.incident_number)).catch(() => setNumber('—')); }, [id]);
  useEffect(() => { api.get<{ data: Att[] }>(`/incidents/${id}/attachments`).then((r) => setRows(r.data)).catch(() => setRows([])); }, [id, tick]);

  const folders = useMemo(() => {
    const map = new Map<string, { key: string; title: string; sub: string; icon: string; files: Att[] }>();
    for (const a of rows ?? []) {
      const key = a.work_order_id ? `wo-${a.work_order_id}` : 'registration';
      if (!map.has(key)) {
        map.set(key, a.work_order_id
          ? { key, title: `${t('arch2.fieldWork')} · ${a.wo_number ?? `OT #${a.work_order_id}`} · ${number ?? ''}`, sub: t('arch2.fieldWorkSub'), icon: 'fa-screwdriver-wrench', files: [] }
          : { key, title: `${t('arch2.registration')} · ${number ?? ''}`, sub: t('arch2.registrationSub'), icon: 'fa-file-circle-plus', files: [] });
      }
      map.get(key)!.files.push(a);
    }
    // the registration folder first, then the work orders by number
    return [...map.values()].sort((x, y) => (x.key === 'registration' ? -1 : y.key === 'registration' ? 1 : x.title.localeCompare(y.title)));
  }, [rows, t, number]);

  const current = folders.find((f) => f.key === open) ?? null;
  const total = rows?.length ?? 0;
  const photos = (rows ?? []).filter(isPhoto).length;

  const [preview, setPreview] = useState<Att | null>(null);
  const view = (a: Att) => setPreview(a);
  const download = async (a: Att) => { if (!(await downloadFile(a))) setMsg(t('c.error')); };

  if (!rows || !number) return <Spinner />;

  return (
    <>
      {embedded && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-100 bg-blue-50/60 px-4 py-3 text-sm">
          <span className="text-slate-700">{t('att.inAttachments')} <span className="font-semibold text-socadel-navy">{number}</span></span>
          <Link to={`/attachments?incident=${id}`} className="btn-outline"><i className="fa-solid fa-folder-open" aria-hidden="true" />{t('att.openInAttachments')}</Link>
        </div>
      )}
      {!embedded && <PageHeader icon="fa-folder-open" title={`${t('arch2.title')} · ${number}`}
        subtitle={current ? `${t('arch2.title')} › ${current.title}` : t('arch2.subtitle')}
        actions={current
          ? <button type="button" className="btn-outline" onClick={() => setOpen(null)}><i className="fa-solid fa-arrow-left" aria-hidden="true" />{t('arch2.allFolders')}</button>
          : <Link to={`/incidents/${id}`} className="btn-outline"><i className="fa-solid fa-arrow-left" aria-hidden="true" />{t('arch2.back')}</Link>} />}

      <div className="mb-5 grid gap-4 sm:grid-cols-4">
        {[['fa-paperclip', t('arch2.total'), total], ['fa-image', t('arch2.photos'), photos], ['fa-file-lines', t('arch2.docs'), total - photos], ['fa-folder', t('arch2.folders'), folders.length]].map(([icon, label, value]) => (
          <div key={String(label)} className="card flex items-center gap-4 p-5">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-socadel-blue"><i className={`fa-solid ${icon}`} aria-hidden="true" /></span>
            <div><div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</div><div className="text-2xl font-semibold tabular-nums text-socadel-navy">{value}</div></div>
          </div>
        ))}
      </div>

      {preview && <FilePreview file={{ id: preview.id, original_name: preview.original_name, mime_type: preview.mime_type, category: preview.category, incident_number: number ?? undefined, folder: current?.title }} onClose={() => setPreview(null)} />}
      {msg && <p className="mb-4 text-sm text-red-600">{msg}</p>}

      {!current && (
        total === 0 ? (
          <Card title={t('arch2.emptyTitle')} icon="fa-circle-info" className="mb-5">
            <div className="flex flex-col items-center gap-3 py-6 text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-slate-100 text-slate-400"><i className="fa-regular fa-folder-open text-2xl" aria-hidden="true" /></span>
              <p className="max-w-md text-sm text-slate-600">{t('arch2.empty')}</p>
            </div>
          </Card>
        ) : (
          <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {folders.map((f) => (
              <button key={f.key} type="button" onClick={() => setOpen(f.key)}
                className="card group flex items-start gap-4 p-5 text-left transition hover:border-socadel-blue/40">
                <span className="flex h-12 w-12 flex-none items-center justify-center rounded-xl bg-blue-50 text-socadel-blue transition group-hover:bg-socadel-blue group-hover:text-white"><i className={`fa-solid ${f.icon} text-lg`} aria-hidden="true" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block break-words font-semibold text-socadel-navy">{f.title}</span>
                  <span className="mt-0.5 block text-xs text-slate-500">{f.sub}</span>
                  <span className="mt-3 flex flex-wrap gap-2 text-xs">
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">{f.files.length} {t('arch2.files')}</span>
                    <span className="rounded-full bg-blue-50 px-2.5 py-1 text-socadel-blue">{f.files.filter(isPhoto).length} {t('arch2.photos')}</span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-600">{f.files.filter((x) => !isPhoto(x)).length} {t('arch2.docs')}</span>
                  </span>
                </span>
                <i className="fa-solid fa-chevron-right mt-4 text-slate-300 transition group-hover:text-socadel-blue" aria-hidden="true" />
              </button>
            ))}
          </div>
        )
      )}

      {current && (
        <Card title={`${current.title} · ${current.files.length} ${t('arch2.files')}`} icon={current.icon} className="mb-5 [&>div]:!p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-slate-200 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-5 py-2">{t('arch2.colName')}</th><th className="px-5 py-2">{t('arch2.colType')}</th><th className="px-5 py-2">{t('arch2.colSize')}</th><th className="px-5 py-2">{t('arch2.colBy')}</th><th className="px-5 py-2">{t('arch2.colDate')}</th><th className="px-5 py-2 text-right">{t('arch2.colActions')}</th>
              </tr></thead>
              <tbody className="divide-y divide-slate-100">
                {current.files.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3"><span className="flex items-center gap-3 font-medium text-slate-800"><i className={`fa-solid ${isPhoto(a) ? 'fa-image text-socadel-blue' : 'fa-file-lines text-slate-500'}`} aria-hidden="true" />{a.original_name}</span></td>
                    <td className="px-5 py-3"><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${isPhoto(a) ? 'bg-blue-50 text-socadel-blue' : 'bg-slate-100 text-slate-700'}`}>{isPhoto(a) ? t('att.incident_photo') : t('att.document')}</span></td>
                    <td className="px-5 py-3 text-slate-600">{sizeOf(a.size_bytes)}</td>
                    <td className="px-5 py-3 text-slate-600">{a.uploaded_by_name ?? '—'}</td>
                    <td className="px-5 py-3 text-slate-600">{fmtDate(a.created_at)}</td>
                    <td className="px-5 py-3 text-right">
                      <span className="inline-flex gap-1">
                        {isPhoto(a) && <button type="button" className="btn-ghost !py-1" onClick={() => view(a)} title={t('att.view')}><i className="fa-solid fa-eye" aria-hidden="true" /></button>}
                        <button type="button" className="btn-ghost !py-1" onClick={() => download(a)} title={t('att.download')}><i className="fa-solid fa-download" aria-hidden="true" /></button>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <details className="card group p-5" open={total === 0}>
        <summary className="flex cursor-pointer list-none items-center justify-between font-semibold text-socadel-navy">
          <span className="flex items-center gap-3"><i className="fa-solid fa-cloud-arrow-up text-socadel-blue" aria-hidden="true" />{t('arch2.addTitle')}</span>
          <i className="fa-solid fa-chevron-down text-slate-400 transition group-open:rotate-180" aria-hidden="true" />
        </summary>
        <p className="mb-4 mt-2 text-sm text-slate-500">{t('arch2.addHint')}</p>
        <Attachments listPath={`/incidents/${id}/attachments`} uploadPath={`/incidents/${id}/attachments`} categories={['incident_photo', 'document']} onChanged={() => setTick((k) => k + 1)} />
      </details>
    </>
  );
}
