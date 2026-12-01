import { useState } from 'react';
import { ApiError, del } from '../lib/api';
import { MiniSpinner } from './MiniSpinner';
import { useI18n } from '../i18n';
import { Modal, Notice } from './ui';

/** Confirms archiving (incident or work order). Requires a reason, as in the trash. */
export default function ArchiveDialog({ path, kind, onDone, onClose }: { path: string; kind: 'incident' | 'workOrder'; onDone: () => void; onClose: () => void }) {
  const { t } = useI18n();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function go(e: React.FormEvent) {
    e.preventDefault();
    if (reason.trim().length < 5) { setErr(t('del.reasonHint')); return; }
    setBusy(true); setErr('');
    try {
      await del(path, { reason: reason.trim() });
      onDone();
    } catch (x) {
      setErr(x instanceof ApiError && x.status === 403 ? t('c.forbidden') : t('c.error'));
    } finally { setBusy(false); }
  }

  return (
    <Modal title={t(kind === 'incident' ? 'arch.incident' : 'arch.workOrder')} onClose={onClose}>
      <form onSubmit={go} className="space-y-4">
        <Notice tone="amber" icon="fa-box-archive">{t(kind === 'incident' ? 'arch.text' : 'arch.textWo')}</Notice>
        <div>
          <label className="label">{t('arch.reason')}</label>
          <textarea rows={3} className="input" value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
        </div>
        {err && <p className="text-sm text-red-600">{err}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}><i className="fa-solid fa-xmark" aria-hidden="true" />{t('c.cancel')}</button>
          <button className="btn-primary !bg-socadel-red hover:!bg-red-700" disabled={busy}>{busy && <MiniSpinner />}<i className="fa-solid fa-box-archive" />{t('arch.confirm')}</button>
        </div>
      </form>
    </Modal>
  );
}
