import { useEffect, useState } from 'react';
import { Modal } from './ui';
import { useI18n } from '../i18n';
import { ApiError, fetchBlob } from '../lib/api';
import { downloadFile, openFile, isPhotoRow } from '../lib/files';

/** What went wrong, from the server's answer: a missing file, no permission, or no connection. */
export function reasonOf(e: unknown): string {
  if (e instanceof ApiError && (e.status === 404 || e.status === 410)) return 'missing';
  if (e instanceof ApiError && e.status === 403) return 'forbidden';
  if (!(e instanceof ApiError)) return 'connection'; // the browser could not reach the server
  return 'failed';
}
const MESSAGES: Record<string, string> = { missing: 'att.preview.missing', forbidden: 'c.forbidden', connection: 'att.preview.connection', failed: 'att.preview.failed' };

export interface PreviewFile { id: number; original_name: string; mime_type: string | null; category: string; incident_number?: string; folder?: string }

/** Opens a file over the current page: a picture or a PDF is shown here; other files are downloaded. */
export default function FilePreview({ file, onClose }: { file: PreviewFile; onClose: () => void }) {
  const { t } = useI18n();
  const [url, setUrl] = useState<string | null>(null);
  const [err, setErr] = useState<string>('');
  const isImage = isPhotoRow(file) || (file.mime_type ?? '').startsWith('image/');
  const isPdf = (file.mime_type ?? '') === 'application/pdf' || file.original_name.toLowerCase().endsWith('.pdf');
  // browsers cannot show these pictures (TIFF, HEIC): the file is offered for download instead
  const browserCannotShow = /\.(tif|tiff|heic|heif)$/i.test(file.original_name) || /(tiff|heic|heif)/i.test(file.mime_type ?? '');
  const [imgFailed, setImgFailed] = useState(false);
  const previewable = (isImage && !browserCannotShow) || isPdf;

  // Loads the file once for this file. A result that arrives after the preview closed is ignored.
  useEffect(() => {
    if (!previewable) return;
    let cancelled = false;
    let made: string | null = null;
    fetchBlob(`/attachments/${file.id}/view`)
      .then((b) => { if (cancelled) return; made = URL.createObjectURL(b); setUrl(made); })
      .catch((e) => { if (!cancelled) setErr(reasonOf(e)); });
    return () => { cancelled = true; if (made) URL.revokeObjectURL(made); };
  }, [file.id, previewable]);

  return (
    <Modal title={file.original_name} onClose={onClose} wide>
      <div className="space-y-4">
        {(file.incident_number || file.folder) && (
          <p className="text-sm text-slate-600">{[file.incident_number, file.folder].filter(Boolean).join(' · ')}</p>
        )}
        <div className="flex min-h-[40vh] items-center justify-center rounded-xl bg-slate-50 p-3">
          {!previewable && <p className="text-sm text-slate-600">{t('att.viewer.noPreview')}</p>}
          {previewable && !url && !err && <p className="text-sm text-slate-500">{t('c.loading')}</p>}
          {err && <p className="text-sm text-red-600">{t(MESSAGES[err] ?? 'att.preview.failed')}</p>}
          {isImage && browserCannotShow && <p className="text-sm text-slate-600">{t('att.preview.unsupported')}</p>}
          {url && isImage && !browserCannotShow && !imgFailed && <img src={url} alt={file.original_name} onError={() => setImgFailed(true)} className="max-h-[65vh] max-w-full rounded-lg object-contain" />}
          {url && isImage && !browserCannotShow && imgFailed && <p className="text-sm text-slate-600">{t('att.preview.unsupported')}</p>}
          {url && isPdf && !isImage && <iframe src={url} title={file.original_name} className="h-[65vh] w-full rounded-lg border border-slate-200 bg-white" />}
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="button" className="btn-outline" onClick={async () => { if (!(await openFile(file))) setErr('connection'); }}>
            <i className="fa-solid fa-up-right-from-square" aria-hidden="true" />{t('att.openTab')}
          </button>
          <button type="button" className="btn-primary" onClick={async () => { if (!(await downloadFile(file))) setErr('connection'); }}>
            <i className="fa-solid fa-download" aria-hidden="true" />{t('att.download')}
          </button>
          <button type="button" className="btn-ghost" onClick={onClose}><i className="fa-solid fa-arrow-left" aria-hidden="true" />{t('att.back')}</button>
        </div>
      </div>
    </Modal>
  );
}
