import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../i18n';
import { Card, PageHeader, Spinner } from '../components/ui';
import { type AttRow, deleteFile, downloadFile, isPhotoRow, loadAllAttachments } from '../lib/files';
import FilePreview, { type PreviewFile } from '../components/FilePreview';

/** Every attachment of every incident in one list. Each row carries its incident number and folder, and the full file name. */
export default function AttachmentsAll() {
  const { t, fmtDate } = useI18n();
  const [rows, setRows] = useState<AttRow[] | null>(null);
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState('');
  const [tick, setTick] = useState(0);
  const [preview, setPreview] = useState<PreviewFile | null>(null);
  useEffect(() => { loadAllAttachments().then(setRows).catch(() => { setRows([]); setMsg(t('c.error')); }); }, [tick, t]);

  const shown = useMemo(() => (rows ?? []).filter((r) => {
    const s = q.trim().toLowerCase();
    return !s || r.incident_number.toLowerCase().includes(s) || r.original_name.toLowerCase().includes(s) || (r.wo_number ?? '').toLowerCase().includes(s);
  }), [rows, q]);

  if (!rows) return <Spinner />;
  const folderOf = (r: AttRow) => (r.work_order_id ? `${t('arch2.fieldWork')} · ${r.wo_number ?? `OT #${r.work_order_id}`}` : t('arch2.registration'));
  const sizeOf = (n: number | null) => (n == null ? '—' : n > 1048576 ? `${(n / 1048576).toFixed(1)} Mo` : `${Math.max(1, Math.round(n / 1024))} Ko`);

  return (
    <>
      <PageHeader icon="fa-paperclip" title={t('att.all.title')} subtitle={t('att.all.subtitle')} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input className="input max-w-md" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('att.all.search')} />
        <span className="text-sm text-slate-500">{shown.length} {t('arch2.files')}</span>
      </div>
      {msg && <p className="mb-3 text-sm text-red-600">{msg}</p>}
      {preview && <FilePreview file={preview} onClose={() => setPreview(null)} />}
      <Card title={t('att.all.title')} icon="fa-paperclip" className="[&>div]:!p-0">
        {shown.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">{t('att.all.empty')}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-slate-200 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-5 py-2">{t('att.all.colIncident')}</th><th className="px-5 py-2">{t('att.all.colFolder')}</th><th className="px-5 py-2">{t('arch2.colName')}</th><th className="px-5 py-2">{t('arch2.colType')}</th><th className="px-5 py-2">{t('arch2.colSize')}</th><th className="px-5 py-2">{t('arch2.colDate')}</th><th className="px-5 py-2 text-right">{t('arch2.colActions')}</th>
              </tr></thead>
              <tbody className="divide-y divide-slate-100">
                {shown.map((r) => (
                  <tr key={r.id} className="align-top hover:bg-slate-50">
                    <td className="px-5 py-3 font-semibold text-socadel-navy whitespace-nowrap"><Link to={`/incidents/${r.incident_id}`} className="hover:underline">{r.incident_number}</Link></td>
                    <td className="px-5 py-3 text-slate-600">{folderOf(r)}</td>
                    <td className="px-5 py-3"><Link to={`/attachments/${r.id}`} className="flex items-start gap-3 break-all font-medium text-slate-800 hover:text-socadel-blue"><i className={`fa-solid ${isPhotoRow(r) ? 'fa-image text-socadel-blue' : 'fa-file-lines text-slate-500'} mt-0.5`} aria-hidden="true" />{r.original_name}</Link></td>
                    <td className="px-5 py-3"><span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${isPhotoRow(r) ? 'bg-blue-50 text-socadel-blue' : 'bg-slate-100 text-slate-700'}`}>{isPhotoRow(r) ? t('att.incident_photo') : t('att.document')}</span></td>
                    <td className="px-5 py-3 whitespace-nowrap text-slate-600">{sizeOf(r.size_bytes)}</td>
                    <td className="px-5 py-3 whitespace-nowrap text-slate-600">{fmtDate(r.created_at)}</td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <span className="inline-flex gap-1">
                        <button type="button" className="btn-ghost !py-1" title={t('att.view')} onClick={() => setPreview({ id: r.id, original_name: r.original_name, mime_type: r.mime_type, category: r.category, incident_number: r.incident_number, folder: folderOf(r) })}><i className="fa-solid fa-eye" aria-hidden="true" /></button>
                        <button type="button" className="btn-ghost !py-1" title={t('att.download')} onClick={async () => { if (!(await downloadFile(r))) setMsg(t('c.error')); }}><i className="fa-solid fa-download" aria-hidden="true" /></button>
                        <button type="button" className="btn-ghost !py-1 text-red-600" title={t('att.delete')} onClick={async () => { if (!window.confirm(t('att.confirmDelete'))) return; if (await deleteFile(r.id)) setTick((k) => k + 1); else setMsg(t('c.error')); }}><i className="fa-solid fa-trash" aria-hidden="true" /></button>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
