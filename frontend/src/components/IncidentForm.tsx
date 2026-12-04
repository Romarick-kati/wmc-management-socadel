import { useState } from 'react';
import ChoiceField from './ChoiceField';

const VOLTAGES = ['LV — Low voltage (BT)', 'MV — Medium voltage (HTA)', 'HV — High voltage (HTB)'];
import { ApiError, api, upload } from '../lib/api';
import { MiniSpinner } from './MiniSpinner';
import { useAuth } from '../lib/auth';
import { channelOptions, sourceOptions } from '../lib/steps';
import type { Incident } from '../lib/types';
import { useI18n } from '../i18n';
import CameraCapture from './CameraCapture';

// The reception time defaults to the time on this device, when the form opens.
const nowLocal = () => storedToLocalInput(new Date().toISOString().slice(0, 19).replace('T', ' '));
import { storedToLocalInput, localInputToIso } from '../lib/time';
const toLocal = (v?: string | null) => storedToLocalInput(v);
const TOWNS = ['Douala', 'Yaoundé', 'Buea', 'Limbé', 'other'];

/** One help line under a field, from the translation file (empty when none). */
export function Help({ k }: { k: string }) {
  const { t } = useI18n();
  const v = t(k);
  return v === k ? null : <p className="mt-1 text-xs text-slate-500">{v}</p>;
}

/** Titled group of fields. Defined at module level so the typing focus is never lost. */
function Section({ title, icon, children }: { title: string; icon?: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <legend className="flex items-center gap-2 px-2 text-xs font-bold uppercase tracking-wide text-socadel-navy">
        {icon && <span className="flex h-6 w-6 items-center justify-center rounded-md bg-blue-50 text-socadel-blue"><i className={`fa-solid ${icon}`} /></span>}
        {title}
      </legend>
      {children}
    </fieldset>
  );
}

/** Registration (step 2). The operator enters what was received; the system generates the rest. */
export default function IncidentForm({ incident, onSaved, onCancel }: { incident?: Incident; onSaved: (r: { incident_id?: number; incident_number?: string }) => void; onCancel: () => void }) {
  const { t } = useI18n();
  const { config } = useAuth();
  const [v, setV] = useState({
    received_at: incident ? toLocal(incident.received_at) : nowLocal(),
    occurred_at: incident?.occurred_at ? toLocal(incident.occurred_at) : '',
    channel: incident?.channel ?? '', source: incident?.source ?? '',
    reporter_information: incident?.reporter_information ?? '', reporter_phone: incident?.reporter_phone ?? '',
    town: incident?.town ?? 'Douala', quarter: incident?.quarter ?? '', location: incident?.location ?? '',
    description: incident?.description ?? '', related_equipment: incident?.related_equipment ?? '', voltage_level: incident?.voltage_level ?? '',
  });
  // each file keeps its own category: a camera photo is a photo, a gallery document is a document
  const [files, setFiles] = useState<{ file: File; category: 'incident_photo' | 'document' }[]>([]);
  const [camera, setCamera] = useState(false);
  const [fileCategory, setFileCategory] = useState<'incident_photo' | 'document'>('incident_photo');
  const [uploadMsg, setUploadMsg] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState('');
  const set = (k: string, val: string) => setV((p) => ({ ...p, [k]: val }));
  const photoTypes = config?.attachments.photo_types ?? [];
  const isPhone = v.channel === 'phone';


  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErrors({}); setFail(''); setUploadMsg('');
    const body: Record<string, unknown> = Object.fromEntries(Object.entries(v).filter(([, x]) => x !== ''));
    if (body.received_at) body.received_at = localInputToIso(String(body.received_at));
    if (body.occurred_at) body.occurred_at = localInputToIso(String(body.occurred_at));
    try {
      if (incident) {
        await api.put(`/incidents/${incident.id}`, body);
        onSaved({});
      } else {
        body.client_at = new Date().toISOString();
        const r = await api.post<{ incident_id: number; incident_number: string }>('/incidents', body);
        // photos and documents are sent at the same time (one request per kind)
        const sends = (['incident_photo', 'document'] as const).map(async (cat) => {
          const group = files.filter((x) => x.category === cat);
          if (!group.length) return;
          const form = new FormData();
          form.append('category', cat);
          group.forEach((x) => form.append('files[]', x.file));
          try {
            const up = await upload<{ rejected: { name: string; reason: string }[] }>(`/incidents/${r.incident_id}/attachments`, form);
            if (up.rejected?.length) setUploadMsg(up.rejected.map((x) => `${x.name} : ${t(`att.reason.${x.reason}`)}`).join(' · '));
          } catch { setUploadMsg(t('rec.uploadFailed')); }
        });
        await Promise.all(sends);
        onSaved(r);
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 422) setErrors(err.errors);
      else setFail(err instanceof ApiError && err.status === 0 ? t('login.unreachable') : t('c.error'));
    } finally { setBusy(false); }
  }

  const invalid = (k: string) => errors[k] && <p className="mt-1 text-xs text-red-600">{errors[k] === 'required' ? t('c.required') : t('c.invalid')}</p>;

  return (
    <form onSubmit={submit} className="space-y-5">
      {camera && <CameraCapture onClose={() => setCamera(false)} onCapture={(f) => setFiles((x) => [...x, { file: f, category: 'incident_photo' }])} />}

      <Section title={t('rec.sectionWhen')} icon="fa-clock">
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label">{t('f.received_at')}</label><input type="datetime-local" className="input" value={v.received_at} onChange={(e) => set('received_at', e.target.value)} />{invalid('received_at')}</div>
          <div><label className="label">{t('f.occurred_at')}</label><input type="datetime-local" className="input" value={v.occurred_at} onChange={(e) => set('occurred_at', e.target.value)} /></div>
          <div><label className="label">{t('f.channel')}</label>
            <select className="input" value={v.channel} onChange={(e) => set('channel', e.target.value)}><option value="">{t('c.select')}</option>{channelOptions.map((o) => <option key={o.value} value={o.value}>{t(o.label)}</option>)}</select>{invalid('channel')}</div>
        </div>
      </Section>

      <Section title={t('rec.sectionWho')} icon="fa-user">
        <div className="grid gap-4 sm:grid-cols-3">
          <div><label className="label">{t('f.source')}</label>
            <select className="input" value={v.source} onChange={(e) => set('source', e.target.value)}><option value="">{t('c.select')}</option>{sourceOptions.map((o) => <option key={o.value} value={o.value}>{t(o.label)}</option>)}</select></div>
          <div><label className="label">{t('f.reporter_information')}</label><input className="input" placeholder={t('ex.reporter_information')} value={v.reporter_information} onChange={(e) => set('reporter_information', e.target.value)} /></div>
          <div><label className="label">{t('f.reporter_phone')}{isPhone && <span className="text-red-500"> *</span>}</label>
            <input className="input" maxLength={40} inputMode="tel" placeholder={t('ex.reporter_phone')} value={v.reporter_phone} onChange={(e) => set('reporter_phone', e.target.value)} />
            {isPhone && <p className="mt-1 text-xs text-amber-700">{t('rec.phoneRequired')}</p>}{invalid('reporter_phone')}</div>
        </div>
      </Section>

      <Section title={t('rec.sectionWhere')} icon="fa-location-dot">
        <div className="grid gap-4 sm:grid-cols-3">
          <div><label className="label">{t('f.town')}</label>
            <select className="input" value={v.town} onChange={(e) => set('town', e.target.value)}>{TOWNS.map((tw) => <option key={tw} value={tw}>{t(`town.${tw === 'Yaoundé' ? 'yaounde' : tw === 'Limbé' ? 'limbe' : tw === 'other' ? 'other' : tw.toLowerCase()}`)}</option>)}</select></div>
          <div><label className="label">{t('f.quarter')}</label><input className="input" maxLength={120} placeholder={t('ex.quarter')} value={v.quarter} onChange={(e) => set('quarter', e.target.value)} /></div>
          <div><label className="label">{t('f.location')}</label><input className="input" maxLength={255} placeholder={t('ex.location')} value={v.location} onChange={(e) => set('location', e.target.value)} /></div>
        </div>
      </Section>

      <Section title={t('rec.sectionWhat')} icon="fa-circle-exclamation">
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label">{t('f.related_equipment')}</label><input className="input" placeholder={t('ex.related_equipment')} value={v.related_equipment} onChange={(e) => set('related_equipment', e.target.value)} /></div>

          <div><label className="label">{t('f.voltage_level')}</label><ChoiceField label={t('f.voltage_level')} options={VOLTAGES} value={v.voltage_level} onChange={(x) => setV({ ...v, voltage_level: x })} /></div>
          <div><label className="label">{t('f.description')}</label><textarea rows={3} className="input" placeholder={t('ex.description')} value={v.description} onChange={(e) => set('description', e.target.value)} /></div>
        </div>
      </Section>

      {!incident && (
        <Section title={t('rec.attachments')} icon="fa-paperclip">
          <div className="flex flex-wrap items-center gap-3">
            <select className="input max-w-[12rem]" value={fileCategory} onChange={(e) => setFileCategory(e.target.value as typeof fileCategory)}>
              <option value="incident_photo">{t('att.incident_photo')}</option>
              <option value="document">{t('att.document')}</option>
            </select>
            <button type="button" className="btn-primary" onClick={() => setCamera(true)}><i className="fa-solid fa-camera" />{t('att.takePhoto')}</button>
            <label className="btn-ghost cursor-pointer"><i className="fa-solid fa-image" />{fileCategory === 'incident_photo' ? t('att.fromGallery') : t('att.chooseFiles')}
              <input type="file" multiple accept={fileCategory === 'incident_photo' ? photoTypes.map((x) => `.${x}`).join(',') : undefined} className="hidden" onChange={(e) => { const list = Array.from(e.target.files ?? []); e.target.value = ''; setFiles((f) => [...f, ...list.map((x) => ({ file: x, category: fileCategory }))]); }} /></label>
          </div>
          {files.length > 0 && <ul className="mt-3 space-y-1 text-sm text-slate-700">{files.map((f, i) => <li key={i} className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-1.5"><span className="truncate">{f.file.name}</span><span className="ml-2 shrink-0 text-xs text-slate-500">{f.category === 'incident_photo' ? t('att.incident_photo') : t('att.document')}</span><button type="button" className="text-slate-400 hover:text-red-600" onClick={() => setFiles((x) => x.filter((_, j) => j !== i))} aria-label={t('c.remove')}><i className="fa-solid fa-xmark" /></button></li>)}</ul>}
          <p className="text-xs text-slate-500">{t('att.limits')} : {fileCategory === 'incident_photo' ? photoTypes.join(', ') : t('att.anyType')} · {t('att.maxSize')} {config?.attachments.max_size_mb ?? 10} Mo</p>
        </Section>
      )}

      {fail && <p className="text-sm text-red-600">{fail}</p>}
      {uploadMsg && <p className="text-sm text-amber-700">{uploadMsg}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-ghost" onClick={onCancel}><i className="fa-solid fa-xmark" aria-hidden="true" />{t('c.cancel')}</button>
        <button className="btn-primary" disabled={busy}>{busy && <MiniSpinner />}{incident ? t('c.save') : t('inc.register')}</button>
      </div>
    </form>
  );
}
