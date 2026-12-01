import { createPortal } from 'react-dom';
import { type ReactNode, useEffect, useState } from 'react';
import { useI18n } from '../i18n';

const TONE: Record<string, string> = {
  slate: 'bg-slate-100 text-slate-700 ring-slate-200',
  blue: 'bg-blue-50 text-blue-700 ring-blue-200',
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  amber: 'bg-amber-50 text-amber-800 ring-amber-200',
  red: 'bg-red-50 text-red-700 ring-red-200',
  violet: 'bg-violet-50 text-violet-700 ring-violet-200',
};

export function Badge({ tone = 'slate', children }: { tone?: keyof typeof TONE; children: ReactNode }) {
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${TONE[tone]}`}>{children}</span>;
}

const STATUS_TONE: Record<string, keyof typeof TONE> = {
  New: 'green', Assigned: 'violet', InProgress: 'amber', Resolved: 'green', Closed: 'slate', OnHold: 'slate',
  Created: 'blue', Done: 'green', Blocked: 'red', WaitingResource: 'amber', WaitingConsignation: 'amber', WaitingAuthorisation: 'amber',
  Available: 'green', InIntervention: 'amber', Unavailable: 'red', ToProcess: 'blue', Updated: 'green',
};

/** kind = dictionary prefix: st (incident) | wo | iv | av | net */
export function StatusBadge({ kind, value }: { kind: string; value?: string | null }) {
  const { t } = useI18n();
  if (!value) return <span className="text-slate-400">—</span>;
  return <Badge tone={STATUS_TONE[value] ?? 'slate'}>{t(`${kind}.${value}`)}</Badge>;
}

const PRIO: Record<string, string> = {
  P0: 'bg-red-600 text-white', P1: 'bg-orange-500 text-white', P2: 'bg-socadel-yellow text-socadel-navy', P3: 'bg-emerald-600 text-white',
};
export function PriorityBadge({ value }: { value?: string | null }) {
  const { t } = useI18n();
  if (!value) return <span className="text-xs text-slate-400">—</span>;
  return <span className={`inline-flex whitespace-nowrap rounded px-2 py-0.5 text-xs font-bold ${PRIO[value]}`}>{t(`p.${value}`)}</span>;
}

export function PageHeader({ icon, title, subtitle, actions }: { icon: string; title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-socadel-navy text-socadel-yellow"><i className={`fa-solid ${icon}`} /></span>
        <div>
          <h1 className="page-title text-xl font-bold text-socadel-navy">{title}</h1>
          {subtitle && <p className="text-sm text-slate-500">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ title, icon, actions, children, className = '' }: { title?: ReactNode; icon?: string; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card ${className}`}>
      {title && (
        <header className="flex items-center justify-between gap-2 border-b border-slate-100 px-5 py-3">
          <h2 className="flex items-center gap-2 text-sm font-bold text-socadel-navy">
            {icon && <i className={`fa-solid ${icon} text-slate-400`} />}{title}
          </h2>
          {actions}
        </header>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}

export function Empty({ text }: { text?: string }) {
  const { t } = useI18n();
  return <div className="py-8 text-center text-sm text-slate-400"><i className="fa-regular fa-folder-open mb-2 block text-2xl" />{text ?? t('c.empty')}</div>;
}

/** SOCADEL loader: a rotating ring with the brand mark at its centre. Used for every loading state. */
export function Spinner({ label }: { label?: string }) {
  const { t } = useI18n();
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-16" role="status" aria-live="polite">
      <div className="relative h-16 w-16">
        <span className="absolute inset-0 rounded-full border-[5px] border-slate-200" />
        <span className="absolute inset-0 animate-spin rounded-full border-[5px] border-transparent border-t-socadel-blue border-r-socadel-blue" />
        <span className="loader-ring absolute inset-0 rounded-full" />
        <span className="absolute inset-0 flex items-center justify-center text-socadel-blue"><i className="fa-solid fa-bolt animate-pulse text-lg" aria-hidden="true" /></span>
      </div>
      <span className="text-sm font-medium text-slate-500">{label ?? t('c.loading')}</span>
    </div>
  );
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const { t } = useI18n();
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey); };
  }, [onClose]);
  return createPortal(
    <div className="modal-backdrop fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-socadel-navy/50 p-4 sm:p-8" onMouseDown={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div className={`card motion-modal my-auto w-full ${wide ? 'max-w-3xl' : 'max-w-xl'} shadow-xl`} onMouseDown={(e) => e.stopPropagation()}>
        <header className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
          <h2 className="font-bold text-socadel-navy">{title}</h2>
          <button onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label={t('a11y.close')}><i className="fa-solid fa-xmark" aria-hidden="true" /></button>
        </header>
        <div className="p-5">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

/** Counts from zero to the value when the card first appears. */
export function CountUp({ value }: { value: number | string }) {
  const target = typeof value === 'number' ? value : Number(value);
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!Number.isFinite(target)) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || target === 0) { setV(target); return; }
    const start = performance.now(); const dur = 700;
    let raf = 0;
    const tick = (now: number) => {
      const k = Math.min(1, (now - start) / dur);
      setV(Math.round(target * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  if (!Number.isFinite(target)) return <>{value}</>;
  return <>{v}</>;
}

const TONES: Record<string, string> = {
  blue: 'bg-blue-50 text-socadel-blue',
  green: 'bg-emerald-50 text-emerald-600',
  amber: 'bg-amber-50 text-amber-600',
  violet: 'bg-violet-50 text-violet-600',
  red: 'bg-red-50 text-red-600',
};
function useCountUp(target: number | string) {
  const [shown, setShown] = useState<number | string>(typeof target === 'number' ? 0 : target);
  useEffect(() => {
    if (typeof target !== 'number') { setShown(target); return; }
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || target === 0) { setShown(target); return; }
    const start = performance.now(), dur = 700;
    let raf = 0;
    const tick = (now: number) => {
      const k = Math.min(1, (now - start) / dur), eased = 1 - Math.pow(1 - k, 3);
      setShown(Math.round(target * eased));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return shown;
}

export function Kpi({ icon, label, value, tone = 'blue' }: { icon: string; label: string; value: number | string; tone?: keyof typeof TONES }) {
  const shown = useCountUp(value);
  return (
    <div className="card flex items-center gap-4 p-5">
      <span className={`flex h-12 w-12 flex-none items-center justify-center rounded-xl ${TONES[tone]}`}><i className={`fa-solid ${icon} text-lg`} aria-hidden="true" /></span>
      <div>
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</div>
        <div className="mt-1 text-3xl font-semibold tabular-nums text-socadel-navy">{shown}</div>
      </div>
    </div>
  );
}

export function Bars({ rows }: { rows: { label: string; value: number; color?: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.label} className="text-sm">
          <div className="mb-1 flex justify-between"><span className="text-slate-600">{r.label}</span><span className="font-semibold text-slate-800">{r.value}</span></div>
          <div className="h-2 rounded-full bg-slate-100"><div className="motion-bar h-2 rounded-full" style={{ width: `${(r.value / max) * 100}%`, background: r.color ?? '#1C74BC' }} /></div>
        </li>
      ))}
    </ul>
  );
}

export function Notice({ tone = 'amber', icon = 'fa-circle-info', children }: { tone?: 'amber' | 'blue' | 'red'; icon?: string; children: ReactNode }) {
  const c = { amber: 'border-amber-200 bg-amber-50 text-amber-900', blue: 'border-blue-200 bg-blue-50 text-blue-900', red: 'border-red-200 bg-red-50 text-red-800' }[tone];
  return <div className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-sm ${c}`}><i className={`fa-solid ${icon} mt-0.5`} /><div>{children}</div></div>;
}

export function Pager({ page, pages, onChange }: { page: number; pages: number; onChange: (p: number) => void }) {
  const { t } = useI18n();
  if (pages <= 1) return null;
  return (
    <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-4 py-3 text-sm">
      <button className="btn-ghost !py-1" disabled={page <= 1} onClick={() => onChange(page - 1)}><i className="fa-solid fa-chevron-left" />{t('c.prev')}</button>
      <span className="text-slate-500">{t('c.page')} {page} / {pages}</span>
      <button className="btn-ghost !py-1" disabled={page >= pages} onClick={() => onChange(page + 1)}>{t('c.next')}<i className="fa-solid fa-chevron-right" /></button>
    </div>
  );
}
