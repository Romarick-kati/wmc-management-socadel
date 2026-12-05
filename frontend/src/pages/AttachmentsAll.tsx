import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useI18n } from '../i18n';
import { Card, PageHeader, Spinner } from '../components/ui';
import { type AttRow, deleteFile, downloadFile, isPhotoRow, loadAllAttachments } from '../lib/files';
import FilePreview, { type PreviewFile } from '../components/FilePreview';

interface Folder { key: string; title: string; files: AttRow[] }
interface Archive { incident_id: number; incident_number: string; folders: Folder[]; total: number }

/**
 * Attachments as archives: one archive per incident, named with its number. Opening an archive shows its
 * folders (registration report, then each work order's field work) and their files. The back button returns
 * to the archives, from where any other archive can be opened.
 */
export default function AttachmentsAll() {
  const { t, fmtDate } = useI18n();
  const [rows, setRows] = useState<AttRow[] | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState('');
  const [tick, setTick] = useState(0);
  const [preview, setPreview] = useState<PreviewFile | null>(null);
  const [search] = useSearchParams();
  const fromIncident = Number(search.get('incident') ?? 0) || null;
  // an archive named in the address opens directly (from an incident's Attachments tab)
  const [deepDone, setDeepDone] = useState(false);

  useEffect(() => {
    loadAllAttachments().then(setRows).catch(() => { setRows([]); setMsg(t('att.preview.connection')); });
  }, [tick, t]);

  useEffect(() => {
    if (deepDone || !rows) return;
    if (fromIncident && rows.some((r) => r.incident_id === fromIncident)) setOpen(fromIncident);
    setDeepDone(true);
  }, [rows, fromIncident, deepDone]);

  const archives = useMemo<Archive[]>(() => {
    const map = new Map<number, Archive>();
    for (const r of rows ?? []) {
      let a = map.get(r.incident_id);
      if (!a) { a = { incident_id: r.incident_id, incident_number: r.incident_number, folders: [], total: 0 }; map.set(r.incident_id, a); }
      const key = r.work_order_id ? `wo-${r.work_order_id}` : 'registration';
      let f = a.folders.find((x) => x.key === key);
      if (!f) {
        const title = r.work_order_id
          ? `${t('arch2.fieldWork')} · ${r.wo_number ?? `OT #${r.work_order_id}`} · ${r.incident_number}`
          : `${t('arch2.registration')} · ${r.incident_number}`;
        f = { key, title, files: [] };
        a.folders.push(f);
      }
      f.files.push(r); a.total += 1;
    }
    for (const a of map.values()) a.folders.sort((x, y) => (x.key === 'registration' ? -1 : y.key === 'registration' ? 1 : x.title.localeCompare(y.title)));
    return [...map.values()].sort((x, y) => y.incident_number.localeCompare(x.incident_number));
  }, [rows, t]);

  const shown = archives.filter((a) => !q.trim() || a.incident_number.toLowerCase().includes(q.trim().toLowerCase()));
  const current = archives.find((a) => a.incident_id === open) ?? null;
  const sizeOf = (n: number | null) => (n == null ? '—' : n > 1048576 ? `${(n / 1048576).toFixed(1)} Mo` : `${Math.max(1, Math.round(n / 1024))} Ko`);

  if (!rows) return <Spinner />;

  const removeFile = async (r: AttRow) => {
    if (!window.confirm(t('att.confirmDelete'))) return;
    if (await deleteFile(r.id)) setTick((k) => k + 1); else setMsg(t('c.error'));
  };

  // ---- one archive, opened: its folders and files, with a back button
  if (current) {
    return (
      <>
        {preview && <FilePreview file={preview} onClose={() => setPreview(null)} />}
        <PageHeader icon="fa-folder-open" title={`${t('att.archive.title')} · ${current.incident_number}`} subtitle={`${current.total} ${t('arch2.files')} · ${current.folders.length} ${t('att.archive.folders')}`}
          actions={<div className="flex flex-wrap gap-2"><Link to={`/incidents/${current.incident_id}?tab=attachments`} className="btn-outline"><i className="fa-solid fa-file-lines" aria-hidden="true" />{t('att.openIncident')}</Link><button type="button" className="btn-outline" onClick={() => setOpen(null)}><i className="fa-solid fa-arrow-left" aria-hidden="true" />{t('att.archive.back')}</button></div>} />
        {msg && <p className="mb-3 text-sm text-red-600">{msg}</p>}
        <div className="space-y-5">
          {current.folders.map((f) => (
            <Card key={f.key} title={`${f.title} · ${f.files.length} ${t('arch2.files')}`} icon={f.key === 'registration' ? 'fa-file-circle-plus' : 'fa-screwdriver-wrench'} className="[&>div]:!p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="border-b border-slate-200 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <th className="px-5 py-2">{t('arch2.colName')}</th><th className="px-5 py-2">{t('arch2.colType')}</th><th className="px-5 py-2">{t('arch2.colSize')}</th><th className="px-5 py-2">{t('arch2.colBy')}</th><th className="px-5 py-2">{t('arch2.colDate')}</th><th className="px-5 py-2 text-right">{t('arch2.colActions')}</th>
                  </tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {f.files.map((r) => (
                      <tr key={r.id} className="align-top hover:bg-slate-50">
                        <td className="px-5 py-3"><Link to={`/attachments/${r.id}`} className="flex items-start gap-3 break-all font-medium text-slate-800 hover:text-socadel-blue"><i className={`fa-solid ${isPhotoRow(r) ? 'fa-image text-socadel-blue' : 'fa-file-lines text-slate-500'} mt-0.5`} aria-hidden="true" />{r.original_name}</Link></td>
                        <td className="px-5 py-3"><span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${isPhotoRow(r) ? 'bg-blue-50 text-socadel-blue' : 'bg-slate-100 text-slate-700'}`}>{isPhotoRow(r) ? t('att.incident_photo') : t('att.document')}</span></td>
                        <td className="px-5 py-3 whitespace-nowrap text-slate-600">{sizeOf(r.size_bytes)}</td>
                        <td className="px-5 py-3 text-slate-600">{r.uploaded_by_name ?? '—'}</td>
                        <td className="px-5 py-3 whitespace-nowrap text-slate-600">{fmtDate(r.created_at)}</td>
                        <td className="px-5 py-3 text-right whitespace-nowrap">
                          <span className="inline-flex gap-1">
                            <button type="button" className="btn-ghost !py-1" title={t('att.view')} onClick={() => setPreview({ id: r.id, original_name: r.original_name, mime_type: r.mime_type, category: r.category, incident_number: r.incident_number, folder: f.title })}><i className="fa-solid fa-eye" aria-hidden="true" /></button>
                            <button type="button" className="btn-ghost !py-1" title={t('att.download')} onClick={async () => { if (!(await downloadFile(r))) setMsg(t('att.preview.connection')); }}><i className="fa-solid fa-download" aria-hidden="true" /></button>
                            <button type="button" className="btn-ghost !py-1 text-red-600" title={t('att.delete')} onClick={() => removeFile(r)}><i className="fa-solid fa-trash" aria-hidden="true" /></button>
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          ))}
        </div>
        <div className="mt-6">
          <button type="button" className="btn-outline" onClick={() => setOpen(null)}><i className="fa-solid fa-arrow-left" aria-hidden="true" />{t('att.archive.back')}</button>
        </div>
      </>
    );
  }

  // ---- the list of archives
  return (
    <>
      <PageHeader icon="fa-paperclip" title={t('att.all.title')} subtitle={t('att.all.subtitle')} />
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <input className="input max-w-md" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('att.all.search')} />
        <span className="text-sm text-slate-500">{shown.length} {t('att.archive.title').toLowerCase()}</span>
      </div>
      {msg && <p className="mb-3 text-sm text-red-600">{msg}</p>}
      {shown.length === 0 ? (
        <Card title={t('att.archive.title')} icon="fa-folder-open"><p className="py-6 text-center text-sm text-slate-500">{t('att.archive.empty')}</p></Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((a) => (
            <button key={a.incident_id} type="button" onClick={() => setOpen(a.incident_id)} className="card group flex flex-col gap-3 p-5 text-left transition hover:border-socadel-blue/40">
              <span className="flex items-center gap-3">
                <span className="flex h-11 w-11 flex-none items-center justify-center rounded-xl bg-blue-50 text-socadel-blue transition group-hover:bg-socadel-blue group-hover:text-white"><i className="fa-solid fa-folder-open" aria-hidden="true" /></span>
                <span className="min-w-0">
                  <span className="block font-semibold text-socadel-navy">{t('att.archive.title')} · {a.incident_number}</span>
                  <span className="block text-xs text-slate-500">{a.total} {t('arch2.files')} · {a.folders.length} {t('att.archive.folders')}</span>
                </span>
              </span>
              <span className="flex flex-col gap-1.5">
                {a.folders.map((f) => (
                  <span key={f.key} className="break-words text-sm text-slate-700"><i className={`fa-solid ${f.key === 'registration' ? 'fa-file-circle-plus' : 'fa-screwdriver-wrench'} mr-2 text-socadel-blue`} aria-hidden="true" />{f.title} <span className="text-slate-400">({f.files.length})</span></span>
                ))}
              </span>
              <span className="mt-auto text-sm font-semibold text-socadel-blue">{t('att.archive.openHint')} <i className="fa-solid fa-arrow-right" aria-hidden="true" /></span>
            </button>
          ))}
        </div>
      )}
    </>
  );
}
