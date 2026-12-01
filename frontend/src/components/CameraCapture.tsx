import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n';

/**
 * Opens the camera of the device (phone or computer webcam) and takes a photo.
 * The photo is returned as a file, ready to be attached.
 */
export default function CameraCapture({ onCapture, onClose }: { onCapture: (file: File) => void; onClose: () => void }) {
  const { t } = useI18n();
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState('');
  const [stream, setStream] = useState<MediaStream | null>(null);

  useEffect(() => {
    let s: MediaStream | null = null;
    if (!navigator.mediaDevices?.getUserMedia) { setError(t('cam.unavailable')); return; }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
      .then((st) => { s = st; setStream(st); if (video.current) { video.current.srcObject = st; void video.current.play(); } })
      .catch(() => setError(t('cam.unavailable')));
    return () => { s?.getTracks().forEach((tr) => tr.stop()); };
  }, [t]);

  const take = () => {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement('canvas');
    c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext('2d')?.drawImage(v, 0, 0);
    c.toBlob((blob) => {
      if (!blob) return;
      onCapture(new File([blob], `photo-${Date.now()}.jpg`, { type: 'image/jpeg' }));
      stream?.getTracks().forEach((tr) => tr.stop());
      onClose();
    }, 'image/jpeg', 0.92);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-lg overflow-hidden rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <span className="text-sm font-semibold text-socadel-navy">{t('cam.title')}</span>
          <button className="text-slate-400 hover:text-slate-700" onClick={() => { stream?.getTracks().forEach((tr) => tr.stop()); onClose(); }} aria-label={t('c.close')}><i className="fa-solid fa-xmark" /></button>
        </div>
        {error ? <p className="p-6 text-sm text-red-600">{error}</p> : (
          <video ref={video} playsInline muted className="aspect-video w-full bg-black object-cover" />
        )}
        <div className="flex justify-end gap-2 border-t border-slate-200 px-4 py-3">
          <button className="btn-ghost" onClick={onClose}><i className="fa-solid fa-xmark" aria-hidden="true" />{t('c.cancel')}</button>
          <button className="btn-primary" onClick={take} disabled={!!error}><i className="fa-solid fa-camera" />{t('cam.take')}</button>
        </div>
      </div>
    </div>
  );
}
