import { useCallback, useEffect, useState } from 'react';
import { api, fetchBlob, saveBlob, upload } from '../lib/api';
import type { Attachment } from '../lib/types';
import { useAuth } from '../lib/auth';
import { del } from '../lib/api';
import { useI18n } from '../i18n';
import CameraCapture from './CameraCapture';
import { Empty, Notice, Spinner } from './ui';
import { kindKey } from '../lib/files';

interface Props {
  /** GET list endpoint, e.g. /incidents/3/attachments */
  listPath: string;
  /** POST endpoint, e.g. /incidents/3/attachments or /work-orders/4/attachments */
  uploadPath: string;
  categories: ('incident_photo' | 'field_photo' | 'document')[];
  onChanged?: () => void;
}

const sizeOf = (b: number) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} Mo` : `${Math.max(1, Math.round(b / 1024))} Ko`);

/** Client-side pre-check: any file type is accepted, except the types that can run code (the server re-checks). */
const BLOCKED = ['php', 'phtml', 'phar', 'asp', 'aspx', 'jsp', 'cgi', 'pl', 'py', 'rb', 'sh', 'bash', 'bat', 'cmd', 'com', 'exe', 'msi', 'scr', 'dll', 'vbs', 'ps1', 'js', 'jse', 'wsf', 'jar', 'app', 'apk', 'html', 'htm', 'svg', 'xhtml', 'xml'];
function precheck(files: File[], _photoExt: string[], _docExt: string[], maxMb: number, _category: string) {
  const bad: { name: string; reason: string }[] = [];
  const ok = files.filter((f) => {
    const ext = f.name.includes('.') ? f.name.split('.').pop()!.toLowerCase() : '';
    if (!ext) { bad.push({ name: f.name, reason: 'no_extension' }); return false; }
    if (BLOCKED.includes(ext)) { bad.push({ name: f.name, reason: 'type_not_allowed' }); return false; }
    if (f.size > maxMb * 1048576 || f.size === 0) { bad.push({ name: f.name, reason: 'size' }); return false; }
    return true;
  });
  return { ok, bad };
}

export default function Attachments({ listPath, uploadPath, categories, onChanged }: Props) {
  const { t, fmtDate } = useI18n();
  const { config } = useAuth();
  const [rows, setRows] = useState<Attachment[] | null>(null);
  const [category, setCategory] = useState(categories[0]);
  const [description, setDescription] = useState('');
  const [camera, setCamera] = useState(false);
  const [drag, setDrag] = useState(false);
  // incident folder: one ZIP with everything attached to the incident
  const folderPath = listPath.match(/^\/incidents\/\d+/) ? `${listPath}/folder` : null;
  const downloadFolder = async () => {
    try { saveBlob(await fetchBlob(folderPath!), `${listPath.split('/')[2]}-folder.zip`); }
    catch { setMsg({ tone: 'red', text: t('c.error') }); }
  };
  const [msg, setMsg] = useState<{ tone: 'blue' | 'red'; text: string; list?: { name: string; reason: string }[] } | null>(null);
  const canDelete = ['administrator', 'wmc_operator', 'wmc_supervisor'].includes(useAuth().user?.role ?? '');

  const remove = async (a: Attachment) => {
    if (!window.confirm(t('att.deleteConfirm'))) return;
    try { await del(`/attachments/${a.id}`); load(); onChanged?.(); } catch { setMsg({ tone: 'red', text: t('c.error') }); }
  };

  const load = useCallback(() => {
    api.get<{ data: Attachment[] }>(listPath).then((r) => setRows(r.data)).catch(() => setRows([]));
  }, [listPath]);
  useEffect(load, [load]);

  const photoExt = config?.attachments.photo_types ?? [];
  const docExt = config?.attachments.document_types ?? [];
  const maxMb = config?.attachments.max_size_mb ?? 10;

  async function sendFiles(list: File[], forced?: string) {
    if (!list.length) return;
    const cat = forced ?? category;
    const { ok, bad } = precheck(list, photoExt, docExt, maxMb, cat);
    if (!ok.length) { setMsg({ tone: 'red', text: `0 ${t('att.keptCount')} · ${bad.length} ${t('att.refusedCount')}`, list: bad.map((b) => ({ ...b, reason: t(`att.reason.${b.reason}`) })) }); return; }
    setMsg(null);
    const form = new FormData();
    form.append('category', cat);
    if (description) form.append('description', description);
    ok.forEach((f) => form.append('files[]', f));
    try {
      const r = await upload<{ saved: { id: number; name: string }[]; rejected: { name: string; reason: string }[] }>(uploadPath, form);
      const rej = [...bad, ...r.rejected];
      setMsg({ tone: rej.length ? 'red' : 'blue', text: `${r.saved.length} ${t('att.keptCount')}${rej.length ? ` · ${rej.length} ${t('att.refusedCount')}` : ''}`, list: rej.map((x) => ({ name: x.name, reason: t(`att.reason.${x.reason}`) })) });
      setDescription('');
      load(); onChanged?.();
    } catch {
      setMsg({ tone: 'red', text: t('c.error') });
    }
  }

  const open = async (a: Attachment, download: boolean) => {
    try {
      const blob = await fetchBlob(`/attachments/${a.id}/${download ? 'download' : 'view'}`);
      if (download) saveBlob(blob, a.original_name);
      else window.open(URL.createObjectURL(blob), '_blank', 'noopener');
    } catch { setMsg({ tone: 'red', text: t('c.error') }); }
  };

  return (
    <div className="space-y-4">
      {folderPath && (
        <div className="mb-3 flex justify-end">
          <button type="button" className="btn-ghost" onClick={downloadFolder}><i className="fa-solid fa-folder-open" aria-hidden="true" />{t('att.folder')}</button>
        </div>
      )}
      <form onSubmit={(e) => e.preventDefault()}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); const list = Array.from(e.dataTransfer.files); if (list.length) sendFiles(list); }}
        className={`attach-zone flex min-h-[200px] flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed p-8 text-center transition-all duration-300 ${drag ? 'border-socadel-blue bg-blue-50 scale-[1.01]' : 'border-slate-300 bg-slate-50/60 hover:border-socadel-blue/60 hover:bg-white'}`}>
        <span className={`flex h-16 w-16 items-center justify-center rounded-full bg-white shadow-sm ring-1 ring-slate-200 transition-transform duration-300 ${drag ? '-translate-y-1' : ''}`}>
          <i className="fa-solid fa-cloud-arrow-up text-2xl text-socadel-blue" aria-hidden="true" />
        </span>
        <div className="text-sm font-semibold text-socadel-navy">{t('att.dropHere')}</div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div><label className="label">{t('att.category')}</label>
            <select className="input" value={category} onChange={(e) => setCategory(e.target.value as typeof category)}>
              {categories.map((c) => <option key={c} value={c}>{t(`att.${c}`)}</option>)}
            </select></div>
          <div className="sm:col-span-2"><label className="label">{t('att.description')}</label>
            <input className="input" maxLength={255} value={description} onChange={(e) => setDescription(e.target.value)} /></div>
          <div className="sm:col-span-3">
            <label className="label">{t('att.file')}</label>
            {(
              <button type="button" className="btn-primary" onClick={() => setCamera(true)}><i className="fa-solid fa-camera" />{t('att.takePhoto')}</button>
            )}
            <label className="btn-ghost cursor-pointer"><i className="fa-solid fa-image" />{category === 'document' ? t('att.chooseFiles') : t('att.fromGallery')}
              <input type="file" multiple accept="*/*" className="hidden" onChange={(e) => { const list = Array.from(e.target.files ?? []); e.target.value = ''; sendFiles(list); }} /></label>
            <p className="mt-1 text-xs text-slate-500">{t('att.limits')} : {(category === 'document' ? docExt : photoExt).join(', ')} · {t('att.maxSize')} {maxMb} Mo</p>
          </div>
        </div>
        {camera && <CameraCapture onClose={() => setCamera(false)} onCapture={(f) => sendFiles([f], 'incident_photo')} />}
      {msg && (
          <div className="mt-3"><Notice tone={msg.tone === 'red' ? 'red' : 'blue'} icon={msg.tone === 'red' ? 'fa-circle-exclamation' : 'fa-circle-check'}>
            <div className="min-w-0 break-words [overflow-wrap:anywhere]">{msg.text}</div>
            {msg.list?.map((x, i) => <div key={i} className="min-w-0 break-words text-xs [overflow-wrap:anywhere]">{x.name} — {x.reason}</div>)}
          </Notice></div>
        )}
      </form>

      {!rows ? <Spinner /> : rows.length === 0 ? <Empty text={t('att.none')} /> : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="border-b border-slate-100 bg-slate-50/60"><tr>
              <th className="th">{t('att.name')}</th><th className="th">{t('att.kind.header')}</th><th className="th">{t('att.size')}</th>
              <th className="th">{t('att.by')}</th><th className="th">{t('f.received_at')}</th><th className="th" />
            </tr></thead>
            <tbody className="divide-y divide-slate-100 motion-rows">
              {rows.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50/70">
                  <td className="td"><div className="flex min-w-[12rem] items-start gap-2 font-medium text-slate-800 [overflow-wrap:anywhere]"><i className={`fa-solid ${a.mime_type?.startsWith('image/') ? 'fa-image text-socadel-blue' : a.mime_type === 'application/pdf' ? 'fa-file-pdf text-red-600' : 'fa-file-lines text-slate-500'}`} aria-hidden="true" />{a.original_name}</div>
                    {a.description && <div className="text-xs text-slate-500">{a.description}</div>}
                    {a.wo_number && <div className="text-xs text-slate-400">{a.wo_number}</div>}</td>
                  <td className="td text-xs">{t(kindKey(a))}</td>
                  <td className="td whitespace-nowrap text-xs text-slate-500">{sizeOf(a.size_bytes)}</td>
                  <td className="td text-xs text-slate-600">{a.uploaded_by_name ?? '—'}</td>
                  <td className="td whitespace-nowrap text-xs text-slate-500">{fmtDate(a.created_at)}</td>
                  <td className="td whitespace-nowrap text-right">
                    <button className="btn-ghost !py-1 ml-1" onClick={() => open(a, true)} title={t('att.download')}><i className="fa-solid fa-download" /></button>
                    {canDelete && <button className="btn-ghost !py-1 ml-1 !text-socadel-red" onClick={() => remove(a)} title={t('att.deleteOne')}><i className="fa-solid fa-trash-can" /></button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
