import { useState } from 'react';
import { ApiError, api } from '../lib/api';
import { MiniSpinner } from './MiniSpinner';
import { useI18n } from '../i18n';
import { LISTS, WO_TYPE_LABELS } from '../lib/lists';
import ChoiceField from './ChoiceField';
import { Notice } from './ui';

/** Step 6 : create a Work Order linked to an incident. */
export default function WorkOrderForm({ incidentId, onCreated, onCancel }: { incidentId: number; onCreated: (id: number) => void; onCancel: () => void }) {
  const { t } = useI18n();
  const [v, setV] = useState({ intervention_type: '', actions: '', skills: '', materials: '', resources: '', authorisations: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [fail, setFail] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: string, x: string) => setV((p) => ({ ...p, [k]: x }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErrors({}); setFail('');
    try {
      const body = Object.fromEntries(Object.entries({ ...v, incident_id: incidentId }).filter(([, x]) => x !== ''));
      const r = await api.post<{ work_order: { id: number } }>('/work-orders', body);
      onCreated(r.work_order.id);
    } catch (err) {
      if (err instanceof ApiError && err.status === 422) setErrors(err.errors);
      else setFail(err instanceof ApiError && err.status === 409 ? t('inc.needOrient') : t('c.error'));
    } finally { setBusy(false); }
  }
  const fields: [string, boolean, boolean][] = [['intervention_type', true, false], ['actions', true, true], ['skills', false, true], ['materials', false, true], ['resources', false, true], ['authorisations', false, true]];

  return (
    <form onSubmit={submit} className="space-y-4">
      <Notice tone="blue">{t('wo.hint')}</Notice>
      {fields.map(([k, req, area]) => (
        <div key={k}>
          <label className="label">{t(`f.${k}`)}{req && <span className="text-red-500"> *</span>}</label>
          {k === 'intervention_type' ? <ChoiceField label={t(`f.${k}`)} options={LISTS['wo.intervention_type']} labels={WO_TYPE_LABELS} value={(v as Record<string, string>)[k]} onChange={(x) => set(k, x)} /> : area ? <textarea rows={2} className="input" placeholder={t(`ex.${k}`)} value={(v as Record<string, string>)[k]} onChange={(e) => set(k, e.target.value)} /> : <input className="input" placeholder={t(`ex.${k}`)} value={(v as Record<string, string>)[k]} onChange={(e) => set(k, e.target.value)} />}
          {errors[k] && <p className="mt-1 text-xs text-red-600">{t('c.required')}</p>}
        </div>
      ))}
      {fail && <p className="text-sm text-red-600">{fail}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-ghost" onClick={onCancel}><i className="fa-solid fa-xmark" aria-hidden="true" />{t('c.cancel')}</button>
        <button className="btn-primary" disabled={busy}>{busy && <MiniSpinner />}{t('wo.create')}</button>
      </div>
    </form>
  );
}
