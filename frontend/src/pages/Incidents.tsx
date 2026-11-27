import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api, qs } from '../lib/api';
import type { Incident, Paged } from '../lib/types';
import { channelOptions, INCIDENT_STATUSES, PRIORITIES } from '../lib/steps';
import { useI18n } from '../i18n';
import { Card, Modal, PageHeader, Pager, Spinner } from '../components/ui';
import IncidentTable from '../components/IncidentTable';
import IncidentForm from '../components/IncidentForm';

export default function Incidents() {
  const { t } = useI18n();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const [res, setRes] = useState<Paged<Incident> | null>(null);
  const [error, setError] = useState(false);
  const [creating, setCreating] = useState(params.get('new') === '1');
  const f = { q: params.get('q') ?? '', status: params.get('status') ?? '', priority: params.get('priority') ?? '', channel: params.get('channel') ?? '', page: Number(params.get('page') ?? 1) };

  const load = useCallback(() => {
    setError(false);
    api.get<Paged<Incident>>(`/incidents${qs({ ...f, per_page: 10 })}`).then(setRes).catch(() => setError(true));
  }, [f.q, f.status, f.priority, f.channel, f.page]);
  useEffect(load, [load]);

  const upd = (k: string, v: string) => {
    const p = new URLSearchParams(params);
    v ? p.set(k, v) : p.delete(k);
    if (k !== 'page') p.delete('page');
    setParams(p);
  };

  return (
    <>
      <PageHeader icon="fa-triangle-exclamation" title={t('inc.title')} actions={<button className="btn-primary" onClick={() => setCreating(true)}><i className="fa-solid fa-plus" />{t('inc.new')}</button>} />
      <Card className="!p-0">
        <div className="flex flex-wrap items-end gap-3 border-b border-slate-100 p-4">
          <div className="min-w-[14rem] flex-1"><label className="label">{t('c.search')}</label><input className="input" value={f.q} onChange={(e) => upd('q', e.target.value)} placeholder={t('top.search')} /></div>
          <div><label className="label">{t('inc.filterStatus')}</label>
            <select className="input" value={f.status} onChange={(e) => upd('status', e.target.value)}><option value="">{t('c.all')}</option>{INCIDENT_STATUSES.map((s) => <option key={s} value={s}>{t(`st.${s}`)}</option>)}</select></div>
          <div><label className="label">{t('inc.filterPriority')}</label>
            <select className="input" value={f.priority} onChange={(e) => upd('priority', e.target.value)}><option value="">{t('c.all')}</option><option value="none">{t('dash.notAssessed')}</option>{PRIORITIES.map((p) => <option key={p} value={p}>{t(`p.${p}`)}</option>)}</select></div>
          <div><label className="label">{t('inc.filterChannel')}</label>
            <select className="input" value={f.channel} onChange={(e) => upd('channel', e.target.value)}><option value="">{t('c.all')}</option>{channelOptions.map((o) => <option key={o.value} value={o.value}>{t(o.label)}</option>)}</select></div>
          <button className="btn-ghost" onClick={() => setParams(new URLSearchParams())}><i className="fa-solid fa-rotate-left" />{t('c.reset')}</button>
        </div>
        {error ? <p className="p-6 text-sm text-red-600">{t('c.error')}</p> : !res ? <Spinner /> : (
          <>
            <IncidentTable rows={res.data} />
            <div className="flex items-center justify-between border-t border-slate-100 px-4 py-2 text-sm text-slate-500">
              <span>{t('inc.showing')} <strong className="text-slate-800">{res.meta.total}</strong></span>
              <Pager page={res.meta.page} pages={res.meta.pages} onChange={(p) => upd('page', String(p))} />
            </div>
          </>
        )}
      </Card>
      {creating && (
        <Modal title={t('inc.new')} wide onClose={() => setCreating(false)}>
          <IncidentForm onCancel={() => setCreating(false)} onSaved={(r) => nav(`/incidents/${r.incident_id}?created=1`)} />
        </Modal>
      )}
    </>
  );
}
