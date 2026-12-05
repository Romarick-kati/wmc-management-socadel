import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useI18n } from '../i18n';
import { Card, PageHeader, Spinner } from '../components/ui';
import { type AttRow, deleteFile, downloadFile, isPhotoRow, loadAllAttachments, openFile } from '../lib/files';
import { fetchBlob } from '../lib/api';

/** One attachment: the file, its incident and folder, and the actions. The back button returns to the list. */
export default function AttachmentViewer() {
  const { id } = useParams<{ id: string }>();
  const nav = useNavigate();
  const { t, fmtDate } = useI18n();
  const [row, setRow] = useState<AttRow | null | undefined>(undefined);
  const [preview, setPreview] = useState<string | null>(null);
  const [kind, setKind] = useState<'image' | 'pdf' | 'other'>('other');
  const [msg, setMsg] = useState('');
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    loadAllAttachments().then((rows) => setRow(rows.find((r) => String(r.id) === id) ?? null)).catch(() => setRow(null));
  }, [id]);

  useEffect(() => {
    if (!row) return;
    const mime = row.mime_type ?? '';
    const k = isPhotoRow(row) || mime.startsWith('image/') ? 'image' : mime === 'application/pdf' || row.original_name.toLowerCase().endsWith('.pdf') ? 'pdf' : 'other';
    setKind(k);
    if (k === 'other') return;
    let url: string | null = null;
    fetchBlob(`/attachments/${row.id}/view`).then((b) => { url = URL.createObjectURL(b); setPreview(url); }).catch(() => setMsg(t('c.error')));
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [row, t]);

  if (row === undefined) return <Spinner />;
  if (row === null) {
    return (
      <>
        <PageHeader icon="fa-paperclip" title={t('att.viewer.notFound')} />
        <button type="button" className="btn-outline" onClick={() => nav('/attachments')}><i className="fa-solid fa-arrow-left" aria-hidden="true" />{t('att.backToList')}</button>
      </>
    );
  }
  const folder = row.work_order_id ? `${t('arch2.fieldWork')} · ${row.wo_number ?? `OT #${row.work_order_id}`}` : t('arch2.registration');

  return (
    <>
      <PageHeader icon="fa-paperclip" title={row.original_name} subtitle={`${row.incident_number} · ${folder}`}
        actions={<button type="button" className="btn-outline" onClick={() => nav('/attachments')}><i className="fa-solid fa-arrow-left" aria-hidden="true" />{t('att.backToList')}</button>} />

      <div className="mb-4 grid gap-3 sm:grid-cols-4 text-sm">
        <div className="card p-4"><div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('att.all.colIncident')}</div><Link to={`/incidents/${row.incident_id}`} className="font-semibold text-socadel-navy hover:underline">{row.incident_number}</Link></div>
        <div className="card p-4"><div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('att.all.colFolder')}</div><div className="font-semibold text-socadel-navy">{folder}</div></div>
        <div className="card p-4"><div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('arch2.colBy')}</div><div className="font-semibold text-socadel-navy">{row.uploaded_by_name ?? '—'}</div></div>
        <div className="card p-4"><div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('arch2.colDate')}</div><div className="font-semibold text-socadel-navy">{fmtDate(row.created_at)}</div></div>
      </div>

      <Card title={row.original_name} icon="fa-eye" className="mb-4">
        {kind === 'image' && (preview ? <img src={preview} alt={row.original_name} className="mx-auto max-h-[70vh] rounded-lg object-contain" /> : <Spinner />)}
        {kind === 'pdf' && (preview ? <iframe src={preview} title={row.original_name} className="h-[70vh] w-full rounded-lg border border-slate-200" /> : <Spinner />)}
        {kind === 'other' && <div className="py-10 text-center text-sm text-slate-600">{t('att.viewer.noPreview')}</div>}
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn-outline" onClick={async () => { if (!(await openFile(row))) setMsg(t('c.error')); }}><i className="fa-solid fa-up-right-from-square" aria-hidden="true" />{t('att.openTab')}</button>
        <button type="button" className="btn-primary" onClick={async () => { if (!(await downloadFile(row))) setMsg(t('c.error')); }}><i className="fa-solid fa-download" aria-hidden="true" />{t('att.download')}</button>
        {!confirm
          ? <button type="button" className="btn-ghost text-red-600" onClick={() => setConfirm(true)}><i className="fa-solid fa-trash" aria-hidden="true" />{t('att.delete')}</button>
          : <span className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {t('att.confirmDelete')}
              <button type="button" className="btn-primary !bg-red-600" onClick={async () => { if (await deleteFile(row.id)) nav('/attachments'); else setMsg(t('c.error')); }}>{t('att.delete')}</button>
              <button type="button" className="btn-ghost" onClick={() => setConfirm(false)}>{t('c.cancel')}</button>
            </span>}
      </div>
      {msg && <p className="mt-3 text-sm text-red-600">{msg}</p>}
    </>
  );
}
