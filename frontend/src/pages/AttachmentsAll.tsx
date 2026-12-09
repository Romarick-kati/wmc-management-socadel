import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useI18n } from '../i18n';
import { Card, PageHeader, Spinner } from '../components/ui';
import { type AttRow, deleteFile, downloadFile, isPhotoRow, loadAllAttachments } from '../lib/files';
import FilePreview, { type PreviewFile } from '../components/FilePreview';

/**
 * One archive per folder: the registration report of an incident, and each field work (work order) on its own.
 * The list shows only archives. Opening one shows only its files. The back button returns to the list.
 */
interface Archive {
  key: string;                // 'reg-<incident>' or 'wo-<workorder>'
  incident_id: number;
  incident_number: string;
  wo_id: number | null;
  wo_number: string | null;
  team_name: string | null;
  files: AttRow[];
}

export default function AttachmentsAll() {
  const { t, fmtDate } = useI18n();
  const [search, setSearch] = useSearchParams();
  const incidentParam = Number(search.get('incident') ?? 0) || null;
  const [rows, setRows] = useState<AttRow[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState('');
  const [tick, setTick] = useState(0);
  const [preview, setPreview] = useState<PreviewFile | null>(null);

  useEffect(() => {
    loadAllAttachments().then(setRows).catch(() => { setRows([]); setMsg(t('att.preview.connection')); });
  }, [tick, t]);

  const archives = useMemo<Archive[]>(() => {
    const map = new Map<string, Archive>();
    for (const r of rows ?? []) {
      const key = r.work_order_id ? `wo-${r.work_order_id}` : `reg-${r.incident_id}`;
      let a = map.get(key);
      if (!a) {
        a = { key, incident_id: r.incident_id, incident_number: r.incident_number, wo_id: r.work_order_id, wo_number: r.wo_number ?? null, team_name: r.team_name ?? null, files: [] };
        map.set(key, a);
      }
      a.files.push(r);
    }
    // registration report first, then the field works of the incident, by work order number
    return [...map.values()].sort((x, y) =>
      x.incident_number === y.incident_number ? (x.wo_id ? 1 : 0) - (y.wo_id ? 1 : 0) || String(x.wo_number ?? '').localeCompare(String(y.wo_number ?? ''))
        : y.incident_number.localeCompare(x.incident_number));
  }, [rows]);

  // field work: work order, team (when one is assigned), incident
  const titleOf = (a: Archive) => a.wo_id
    ? `${t('arch2.fieldWork')} · ${a.wo_number ?? `OT #${a.wo_id}`}${a.team_name ? ` · ${a.team_name}` : ''} · ${a.incident_number}`
    : `${t('arch2.registration')} · ${a.incident_number}`;

  // the incident filter comes from the address (opened from an incident); it can be removed
  const byIncident = incidentParam ? archives.filter((a) => a.incident_id === incidentParam) : archives;
  const needle = q.trim().toLowerCase();
  const shown = byIncident.filter((a) => !needle || titleOf(a).toLowerCase().includes(needle) || a.files.some((f) => f.original_name.toLowerCase().includes(needle)));
  const current = archives.find((a) => a.key === open) ?? null;
  const sizeOf = (n: number | null) => (n == null ? '—' : n > 1048576 ? `${(n / 1048576).toFixed(1)} Mo` : `${Math.max(1, Math.round(n / 1024))} Ko`);
  const incidentLabel = incidentParam ? archives.find((a) => a.incident_id === incidentParam)?.incident_number : null;

  if (!rows) return <Spinner />;

  const removeFile = async (r: AttRow) => {
    if (!window.confirm(t('att.confirmDelete'))) return;
    if (await deleteFile(r.id)) setTick((k) => k + 1); else setMsg(t('c.error'));
  };

  // ---- one archive opened: only its files
  if (current) {
    const isField = !!current.wo_id;
    return (
      <>
        {preview && <FilePreview file={preview} onClose={() => setPreview(null)} />}
        <PageHeader icon={isField ? 'fa-screwdriver-wrench' : 'fa-file-circle-plus'} title={titleOf(current)} subtitle={`${current.files.length} ${t('arch2.files')}`}
          actions={<div className="flex flex-wrap gap-2">
            <Link to={`/incidents/${current.incident_id}?tab=attachments`} className="btn-outline"><i className="fa-solid fa-file-lines" aria-hidden="true" />{t('att.openIncident')}</Link>
            <button type="button" className="btn-outline" onClick={() => setOpen(null)}><i className="fa-solid fa-arrow-left" aria-hidden="true" />{t('att.archive.back')}</button>
          </div>} />
        {msg && <p className="mb-3 text-sm text-red-600">{msg}</p>}
        <Card title={titleOf(current)} icon={isField ? 'fa-screwdriver-wrench' : 'fa-file-circle-plus'} className="[&>div]:!p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-slate-200 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-5 py-2">{t('arch2.colName')}</th><th className="px-5 py-2">{t('arch2.colType')}</th><th className="px-5 py-2">{t('arch2.colSize')}</th><th className="px-5 py-2">{t('arch2.colBy')}</th><th className="px-5 py-2">{t('arch2.colDate')}</th><th className="px-5 py-2 text-right">{t('arch2.colActions')}</th>
              </tr></thead>
              <tbody className="divide-y divide-slate-100">
                {current.files.map((r) => (
                  <tr key={r.id} className="align-top hover:bg-slate-50">
                    <td className="px-5 py-3"><Link to={`/attachments/${r.id}`} className="flex min-w-[12rem] items-start gap-3 font-medium text-slate-800 [overflow-wrap:anywhere] hover:text-socadel-blue"><i className={`fa-solid ${isPhotoRow(r) ? 'fa-image text-socadel-blue' : 'fa-file-lines text-slate-500'} mt-0.5`} aria-hidden="true" />{r.original_name}</Link></td>
                    <td className="px-5 py-3"><span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${isPhotoRow(r) ? 'bg-blue-50 text-socadel-blue' : 'bg-slate-100 text-slate-700'}`}>{isPhotoRow(r) ? t('att.incident_photo') : t('att.document')}</span></td>
                    <td className="px-5 py-3 whitespace-nowrap text-slate-600">{sizeOf(r.size_bytes)}</td>
                    <td className="px-5 py-3 text-slate-600">{r.uploaded_by_name ?? '—'}</td>
                    <td className="px-5 py-3 whitespace-nowrap text-slate-600">{fmtDate(r.created_at)}</td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <span className="inline-flex gap-1">
                        <button type="button" className="btn-ghost !py-1" title={t('att.view')} onClick={() => setPreview({ id: r.id, original_name: r.original_name, mime_type: r.mime_type, category: r.category, incident_number: r.incident_number, folder: titleOf(current) })}><i className="fa-solid fa-eye" aria-hidden="true" /></button>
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
        <div className="mt-6">
          <button type="button" className="btn-outline" onClick={() => setOpen(null)}><i className="fa-solid fa-arrow-left" aria-hidden="true" />{t('att.archive.back')}</button>
        </div>
      </>
    );
  }

  // ---- the list of archives (one per folder)
  return (
    <>
      <PageHeader icon="fa-paperclip" title={t('att.all.title')} subtitle={t('att.all.subtitle')} />
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <input className="input max-w-md" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('att.all.search')} />
        {incidentParam && (
          <button type="button" className="inline-flex items-center gap-2 rounded-full border border-socadel-blue/40 bg-blue-50 px-3 py-1.5 text-sm font-semibold text-socadel-navy" onClick={() => setSearch({})}>
            {incidentLabel ?? `#${incidentParam}`} <i className="fa-solid fa-xmark" aria-hidden="true" />
          </button>
        )}
        <span className="text-sm text-slate-500">{shown.length} {t('att.archive.count')}</span>
      </div>
      {msg && <p className="mb-3 text-sm text-red-600">{msg}</p>}
      {shown.length === 0 ? (
        <Card title={t('att.archive.title')} icon="fa-folder-open"><p className="py-6 text-center text-sm text-slate-500">{t('att.archive.empty')}</p></Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((a) => {
            const isField = !!a.wo_id;
            const photos = a.files.filter(isPhotoRow).length;
            const latest = a.files.reduce((m, f) => (f.created_at > m ? f.created_at : m), a.files[0]?.created_at ?? '');
            return (
              <button key={a.key} type="button" onClick={() => setOpen(a.key)} className="card group flex flex-col gap-3 p-5 text-left transition hover:border-socadel-blue/40">
                <span className="flex items-start gap-3">
                  <span className="flex h-11 w-11 flex-none items-center justify-center rounded-xl bg-blue-50 text-socadel-blue transition group-hover:bg-socadel-blue group-hover:text-white"><i className={`fa-solid ${isField ? 'fa-screwdriver-wrench' : 'fa-file-circle-plus'}`} aria-hidden="true" /></span>
                  <span className="min-w-0">
                    <span className="block break-words font-semibold text-socadel-navy">{titleOf(a)}</span>
                    <span className="mt-0.5 block text-xs text-slate-500">{isField ? t('arch2.fieldWorkSub') : t('arch2.registrationSub')}</span>
                  </span>
                </span>
                <span className="flex flex-wrap gap-2 text-xs">
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">{a.files.length} {t('arch2.files')}</span>
                  <span className="rounded-full bg-blue-50 px-2.5 py-1 text-socadel-blue">{photos} {t('arch2.photos')}</span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-600">{a.files.length - photos} {t('arch2.docs')}</span>
                </span>
                <span className="mt-auto flex items-center justify-between text-xs text-slate-500">
                  <span>{latest ? fmtDate(latest) : t('att.archive.none')}</span>
                  <span className="font-semibold text-socadel-blue">{t('att.archive.openHint')} <i className="fa-solid fa-arrow-right" aria-hidden="true" /></span>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}
