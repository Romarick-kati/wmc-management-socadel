import { useEffect, useMemo, useState } from 'react';
import { ApiError, api, post } from '../lib/api';
import { MiniSpinner } from './MiniSpinner';
import type { FieldDef, StepDef } from '../lib/steps';
import type { WfEvent } from '../lib/types';
import { useI18n } from '../i18n';
import type { AppConfig } from '../lib/types';
import { Badge, Notice } from './ui';
import { useAuth } from '../lib/auth';
import { listFor } from '../lib/lists';
import { translateServerMessage } from '../lib/serverMessages';
import ChoiceField from './ChoiceField';

type Option = { value: string; label: string };
import { storedToLocalInput, localInputToIso } from '../lib/time';
const toLocal = (v: unknown) => (typeof v === 'string' ? storedToLocalInput(v) : '');

interface Props {
  step: StepDef;
  endpoint: string;                       // e.g. /incidents/3/steps/qualify
  events: WfEvent[];                      // events of this step key (any order)
  missing?: string[];                     // required previous steps not yet recorded
  dynamicOptions?: Record<string, Option[]>; // raw labels (not translated)
  disabledReason?: string;
  defaultOpen?: boolean;
  /** Checklist items required by Settings (step 20). */
  checklist?: AppConfig['checklist'];
  onDone: () => void;
  /** Values shown before the first save (e.g. coordinates already known). */
  initial?: Record<string, unknown>;
  /** A value calculated outside the form (e.g. the arrival time), written into one field when n changes. */
  fillField?: { name: string; value: string; n: number };
  /** Outcome of the step when it is a decision (e.g. the WMC validation). */
  outcome?: { label: string; tone: 'emerald' | 'amber' | 'red' };
  /** Content shown above the fields (e.g. an inline team creation or a location button). */
  above?: React.ReactNode;
}

export default function StepForm({ step, endpoint, events, missing = [], dynamicOptions = {}, disabledReason, defaultOpen, onDone, checklist = [], initial, above, fillField, outcome }: Props) {
  const { t, fmtDate, lang } = useI18n();
  const last = useMemo(() => [...events].sort((a, b) => b.id - a.id)[0], [events]);
  const [checked, setChecked] = useState<string[]>(() => (last?.data?.checklist as string[] | undefined) ?? []);
  const locked = missing.length > 0 || !!disabledReason;
  const [open, setOpen] = useState(!!defaultOpen);
  useEffect(() => { if (fillField) setVals((v) => ({ ...v, [fillField.name]: fillField.value })); }, [fillField?.n]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (defaultOpen) setOpen(true); }, [defaultOpen]);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [denied, setDenied] = useState(false);
  const [requested, setRequested] = useState(false);
  const { config, user } = useAuth();
  const who = (config?.step_roles?.[step.key] ?? []) as string[];
  const canAct = who.length === 0 || (!!user && who.includes(user.role));
  const [vals, setVals] = useState<Record<string, unknown>>(() => init(step.fields, last?.data ?? initial));

  function init(fields: FieldDef[], data?: Record<string, unknown>) {
    const v: Record<string, unknown> = {};
    fields.forEach((f) => {
      const x = data?.[f.name];
      v[f.name] = f.type === 'dt' ? toLocal(x) : f.type === 'bool' ? (x === undefined ? (f.req ? '' : false) : x) : (x ?? '');
    });
    return v;
  }

  const exOf = (n: string) => { const k = `ex.${n}`; const v = t(k); return v === k ? undefined : v; };
  const label = (f: FieldDef) => t(f.labelKey ?? `f.${f.name}`);
  const optionsOf = (f: FieldDef): Option[] =>
    dynamicOptions[f.name] ?? (f.options ?? []).map((o) => ({ value: o.value, label: t(o.label) }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErrors({}); setMsg(null);
    const payload: Record<string, unknown> = {};
    shownFields.forEach((f) => {
      const v = vals[f.name];
      if (v === '' || v === undefined) return;
      payload[f.name] = f.type === 'dt' && typeof v === 'string' ? localInputToIso(v) : v;
    });
    if (checklist.length) payload.checklist = checked;
    try {
      const res = await api.post<{ queued?: boolean }>(endpoint, payload);
      setOpen(false);
      // Offline: the change is kept on this device and sent when the connection returns. Say so.
      setMsg({ ok: true, text: res?.queued ? t('offline.queued') : t('c.saved') });
      onDone();
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 422) setErrors(err.errors);
        if (err.status === 403) setDenied(true);
        setMsg({ ok: false, text: err.status === 409 ? (translateServerMessage(err.message, t) || t('c.conflict')) : err.status === 403 ? t('c.forbidden') : err.status === 0 ? t('login.unreachable') : err.status === 422 ? t('c.fillRequired') : t('c.error') });
      } else setMsg({ ok: false, text: t('c.error') });
    } finally {
      setBusy(false);
    }
  }

  const set = (n: string, v: unknown) => setVals((p) => ({ ...p, [n]: v }));
  // a field with a condition is shown and sent only when its condition holds
  const shownFields = step.fields.filter((f) => !f.when || vals[f.when.name] === f.when.equals);
  const err = (f: FieldDef) => errors[f.name] && <p className="mt-1 text-xs text-red-600">{errors[f.name] === 'required' ? t('c.required') : errors[f.name] === 'before_start' ? t('time.endBeforeStart') : errors[f.name] === 'before_previous' ? t('time.beforePrevious') : t('c.invalid')}</p>;

    const tone = outcome ? outcome.tone : last ? 'emerald' : null;
    const ring = tone === 'red' ? 'border-red-200' : tone === 'amber' ? 'border-amber-200' : tone === 'emerald' ? 'border-emerald-200' : 'border-slate-200';
    const disc = tone === 'red' ? 'bg-red-600' : tone === 'amber' ? 'bg-amber-500' : tone === 'emerald' ? 'bg-emerald-600' : '';

  return (
    <div className={`rounded-xl border ${ring} bg-white`}>
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center gap-3 px-4 py-3 text-left">
        <span className={`flex h-8 min-w-8 items-center justify-center rounded-full px-2 text-xs font-bold ${tone ? `${disc} text-white` : locked ? 'bg-slate-200 text-slate-500' : 'bg-socadel-navy text-white'}`}>
          {step.no}
        </span>
        <span className="flex-1">
          <span className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-800">{tone === 'red' ? <i className="fa-solid fa-circle-xmark text-red-600" aria-hidden="true" /> : tone === 'amber' ? <i className="fa-solid fa-rotate-left text-amber-600" aria-hidden="true" /> : last ? <i className="fa-solid fa-circle-check text-emerald-600" aria-hidden="true" /> : null}{t(`s.${step.key}`)}{outcome && <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${outcome.tone === 'red' ? 'bg-red-50 text-red-700' : outcome.tone === 'amber' ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-700'}`}>{outcome.label}</span>}</span>
          {last && <span className="block text-xs text-slate-500">{fmtDate(last.created_at)}{last.user_name ? ` · ${t('c.by')} ${last.user_name}` : ''}{events.length > 1 ? ` · ${events.length} ${t('c.records')}` : ''}</span>}
        </span>
        {locked && !last && <Badge><i className="fa-solid fa-lock mr-1" />{t('c.locked')}</Badge>}
        <i className={`fa-solid fa-chevron-${open ? 'up' : 'down'} text-xs text-slate-400`} />
      </button>

      {open && above && <div className="border-t border-slate-100 px-4 pt-4">{above}</div>}
      {open && !canAct && (
        <div className="border-t border-slate-100 p-4 text-sm text-slate-600"><i className="fa-solid fa-user-check mr-2" />{t('resp.performedBy')} : {who.map((r) => t(`role.${r}`)).join(', ')}</div>
      )}
      {open && canAct && (
        <form onSubmit={submit} className="border-t border-slate-100 p-4">
          {who.length > 0 && (
            <p className="mb-3 text-xs text-slate-500"><i className="fa-solid fa-user-check mr-1" />{t('resp.who')} : {who.map((r) => t(`role.${r}`)).join(', ')}</p>
          )}
          {denied && !requested && (
            <div className="mb-3 flex flex-wrap items-center gap-3 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
              <span>{t('c.forbidden')}</span>
              <button type="button" className="btn-ghost !py-1" onClick={() => post('/access-requests', { step_key: step.key }).then(() => setRequested(true)).catch(() => setRequested(true))}>
                <i className="fa-solid fa-hand" />{t('req.button')}
              </button>
            </div>
          )}
          {requested && <p className="mb-3 text-sm text-emerald-700">{t('req.sent')}</p>}
          {locked ? (
            <div className="space-y-2">
              {msg?.ok && <p className="text-sm text-emerald-700"><i className="fa-solid fa-circle-check mr-2" />{msg.text}</p>}
              <p className="text-sm text-slate-500"><i className="fa-solid fa-lock mr-2" />{disabledReason ?? `${t('c.locked')} : ${missing.map((m) => t(`s.${m}`)).join(', ')}`}</p>
            </div>
          ) : (
            <>
              {step.key === 'priority' && <Notice tone="blue" icon="fa-circle-info">{t('q.priority.note')}</Notice>}
              <div className="grid gap-4 sm:grid-cols-2">
                {shownFields.map((f) => {
                  const wide = f.type === 'area' || f.wide;
                  // no option list configured yet (e.g. assessment levels): free text instead of an empty dropdown
                  if (f.type === 'select' && f.name === 'level' && optionsOf(f).length === 0) {
                    return (
                      <div key={f.name} className={wide ? 'sm:col-span-2' : ''}>
                        <label className="label">{label(f)}</label>
                        <input className="input" placeholder={exOf(f.name)} value={String(vals[f.name] ?? '')} onChange={(e) => set(f.name, e.target.value)} />
                      </div>
                    );
                  }
                  return (
                    <div key={f.name} className={wide ? 'sm:col-span-2' : ''}>
                      {f.type === 'bool' && !f.req ? (
                        <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
                          <input type="checkbox" className="h-4 w-4 rounded border-slate-300 text-socadel-navy" checked={vals[f.name] === true} onChange={(e) => set(f.name, e.target.checked)} />
                          {label(f)}
                        </label>
                      ) : (
                        <>
                          <label className="label">{label(f)}{f.req && <span className="text-red-500"> *</span>}</label>
                          {listFor(step.key, f.name) && <ChoiceField label={label(f)} options={listFor(step.key, f.name)!} value={String(vals[f.name] ?? '')} onChange={(v) => set(f.name, v)} />}
                          {f.type === 'area' && !listFor(step.key, f.name) && <textarea rows={2} className="input" placeholder={exOf(f.name)} value={String(vals[f.name] ?? '')} onChange={(e) => set(f.name, e.target.value)} />}
                          {f.type === 'text' && !listFor(step.key, f.name) && <input className="input" placeholder={exOf(f.name)} value={String(vals[f.name] ?? '')} onChange={(e) => set(f.name, e.target.value)} />}
                          {(f.type === 'int' || f.type === 'float') && <input type="number" step={f.type === 'float' ? 'any' : 1} min={f.type === 'int' ? 0 : undefined} className="input" value={String(vals[f.name] ?? '')} onChange={(e) => set(f.name, e.target.value)} />}
                          {f.type === 'dt' && <input type="datetime-local" className="input" value={String(vals[f.name] ?? '')} min={f.name === 'planned_end' ? String(vals.planned_start ?? '') : f.name === 'actual_end' ? String(vals.actual_start ?? '') : undefined} onChange={(e) => set(f.name, e.target.value)} />}
                          {f.type === 'select' && !listFor(step.key, f.name) && (
                            <select className="input" value={String(vals[f.name] ?? '')} onChange={(e) => set(f.name, e.target.value)}>
                              <option value="">{t('c.select')}</option>
                              {optionsOf(f).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                            </select>
                          )}
                          {f.type === 'bool' && f.req && (
                            <select className="input" value={vals[f.name] === '' ? '' : String(vals[f.name])} onChange={(e) => set(f.name, e.target.value === '' ? '' : e.target.value === 'true')}>
                              <option value="">{t('c.select')}</option>
                              <option value="true">{t('c.yes')}</option>
                              <option value="false">{t('c.no')}</option>
                            </select>
                          )}
                        </>
                      )}
                      {err(f)}
                    </div>
                  );
                })}
              </div>
              {checklist.length > 0 && (
                <fieldset className="mt-4 rounded-lg border border-slate-200 p-3">
                  <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{t('f.checklist')}</legend>
                  {checklist.map((c) => (
                    <label key={c.id} className="flex items-center gap-2 py-1 text-sm">
                      <input type="checkbox" className="h-4 w-4" checked={checked.includes(c.id)}
                        onChange={(e) => setChecked((p) => (e.target.checked ? [...p, c.id] : p.filter((x) => x !== c.id)))} />
                      {lang === 'fr' ? c.fr : c.en}{c.required && <span className="text-red-500"> *</span>}
                    </label>
                  ))}
                </fieldset>
              )}
              <div className="mt-4 flex items-center gap-3">
                <button className="btn-primary" disabled={busy}>{busy ? <MiniSpinner /> : <i className="fa-solid fa-floppy-disk" />}{t('c.save')}</button>
                {msg && <span className={`text-sm ${msg.ok ? 'text-emerald-700' : 'text-red-600'}`}>{msg.text}</span>}
              </div>
            </>
          )}
        </form>
      )}
    </div>
  );
}
