import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '../i18n';

const MAX_SIDE = 1600; // larger photos are reduced before saving

/**
 * Camera: live view, then the photo is shown for review. The user keeps it ("Use this photo"),
 * retakes it, or cancels. Nothing is saved until the photo is kept.
 */
export default function CameraCapture({ onCapture, onClose }: { onCapture: (file: File) => void; onClose: () => void }) {
  const { t } = useI18n();
  const video = useRef<HTMLVideoElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState('');
  const [shot, setShot] = useState<{ blob: Blob; url: string; w: number; h: number } | null>(null);

  useEffect(() => {
    let live: MediaStream | null = null;
    if (!navigator.mediaDevices?.getUserMedia) { setError(t('cam.unavailable')); return; }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
      .then((st) => { live = st; setStream(st); if (video.current) { video.current.srcObject = st; video.current.play().catch(() => undefined); } })
      .catch(() => setError(t('cam.unavailable')));
    return () => { live?.getTracks().forEach((tr) => tr.stop()); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => () => { if (shot) URL.revokeObjectURL(shot.url); }, [shot]);

  const stop = () => stream?.getTracks().forEach((tr) => tr.stop());
  const take = () => {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const k = Math.min(1, MAX_SIDE / Math.max(v.videoWidth, v.videoHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k);
    c.getContext('2d')?.drawImage(v, 0, 0, c.width, c.height);
    c.toBlob((blob) => { if (blob) setShot({ blob, url: URL.createObjectURL(blob), w: c.width, h: c.height }); }, 'image/jpeg', 0.9);
  };
  const keep = () => {
    if (!shot) return;
    onCapture(new File([shot.blob], `photo-${Date.now()}.jpg`, { type: 'image/jpeg' }));
    stop(); onClose();
  };
  const cancel = () => { stop(); onClose(); };

  return createPortal(
    <div className="modal-backdrop fixed inset-0 z-[60] flex items-center justify-center bg-socadel-navy/60 p-4" role="dialog" aria-modal="true" aria-label={t('cam.title')}>
      <div className="modal-panel w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
          <span className="flex items-center gap-2 font-semibold text-socadel-navy"><i className="fa-solid fa-camera text-socadel-blue" aria-hidden="true" />{t('cam.title')}</span>
          <button type="button" onClick={cancel} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label={t('c.close')}><i className="fa-solid fa-xmark" aria-hidden="true" /></button>
        </div>
        <div className="bg-black">
          {error ? <p className="p-10 text-center text-sm text-red-300">{error}</p>
            : shot ? <img src={shot.url} alt="" className="mx-auto max-h-[60vh] w-auto" />
            : <video ref={video} playsInline muted className="mx-auto max-h-[60vh] w-full object-contain" />}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <span className="text-xs text-slate-500">{shot ? `${shot.w} × ${shot.h} px · JPEG` : t('cam.hint')}</span>
          <div className="flex flex-wrap gap-2">
            {shot ? (
              <>
                <button type="button" className="btn-ghost" onClick={() => setShot(null)}><i className="fa-solid fa-rotate-left" aria-hidden="true" />{t('cam.retake')}</button>
                <button type="button" className="btn-primary" onClick={keep}><i className="fa-solid fa-circle-check" aria-hidden="true" />{t('cam.use')}</button>
              </>
            ) : (
              <>
                <button type="button" className="btn-ghost" onClick={cancel}>{t('c.cancel')}</button>
                <button type="button" className="btn-primary" onClick={take} disabled={!!error || !stream}><i className="fa-solid fa-camera" aria-hidden="true" />{t('cam.take')}</button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
