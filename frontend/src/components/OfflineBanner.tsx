import { useEffect, useState } from 'react';
import { outboxCount } from '../lib/api';
import { useI18n } from '../i18n';

/** Shown only when there is something to tell: no connection, or changes waiting to be sent. */
export default function OfflineBanner() {
  const { t } = useI18n();
  const [online, setOnline] = useState(navigator.onLine);
  const [pending, setPending] = useState(outboxCount());
  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false), ob = () => setPending(outboxCount());
    window.addEventListener('online', on); window.addEventListener('offline', off); window.addEventListener('wmc:outbox', ob);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); window.removeEventListener('wmc:outbox', ob); };
  }, []);
  if (online && pending === 0) return null;
  return (
    <div className="mb-4 flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900" role="status">
      <i className="fa-solid fa-plug-circle-exclamation" aria-hidden="true" />
      <span>{online ? t('offline.sending') : t('offline.offline')}{pending > 0 && <strong className="ml-1">({pending})</strong>}</span>
    </div>
  );
}
