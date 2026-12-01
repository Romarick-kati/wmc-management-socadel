import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, ApiError, del, post } from '../lib/api';
import { useI18n } from '../i18n';
import { useAuth } from '../lib/auth';
import { Card, Notice, PageHeader, Spinner } from '../components/ui';

interface Brief { id: number; incident_number: string; status: string; town: string | null; quarter: string | null; location: string | null; received_at: string | null; latitude: number | null; longitude: number | null; deleted_at: string | null }
interface Full extends Brief {
  channel: string | null; source: string | null; occurred_at: string | null; created_at: string | null; priority: string | null;
  reporter_information: string | null; reporter_phone: string | null; description: string | null; related_equipment: string | null;
  deleted_reason: string | null; deleted_at: string | null; deleted_by_name: string | null;
}
interface Detail { incident: Full; duplicate_of: Brief | null; duplicates: Brief[] }

const FIELDS: (keyof Full)[] = ['incident_number', 'status', 'priority', 'channel', 'received_at', 'occurred_at', 'town', 'quarter', 'location', 'reporter_information', 'reporter_phone', 'description', 'related_equipment', 'latitude', 'longitude'];

/** One archived incident: why it was archived, the incidents it duplicates, a side-by-side comparison, and the decision. */
export default function ArchiveDetail() {
  const { id } = useParams();
  const { t, fmtDate } = useI18n();
  const nav = useNavigate();
  const role = useAuth().user?.role ?? '';
  // Permanent deletion: the operator and the administrator.
  const canDelete = ['administrator', 'wmc_operator'].includes(role);
  const [data, setData] = useState<Detail | null>(null);
  const [other, setOther] = useState<Full | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = () => api.get<Detail>(`/trash/incidents/${id}`).then(setData).catch((e) => setMsg({ ok: false, text: e instanceof ApiError && e.status === 404 ? t('arch.notFound') : t('c.error') }));
  useEffect(() => { void load(); setOther(null); }, [id]);

  // the record compared with this one: the incident it duplicates, else the first incident that duplicates it
  const counterpart = useMemo(() => data?.duplicate_of ?? data?.duplicates[0] ?? null, [data]);
  useEffect(() => {
    if (!counterpart) { setOther(null); return; }
    api.get<{ incident: Full }>(`/incidents/${counterpart.id}`).then((r) => setOther(r.incident)).catch(() => setOther(null));
  }, [counterpart?.id]);

  const restore = async () => {
    await post(`/trash/incidents/${id}/restore`).then(() => nav(`/incidents/${id}`)).catch(() => setMsg({ ok: false, text: t('c.error') }));
  };
  const deleteForever = async () => {
    if (!window.confirm(t('arch.confirmDelete'))) return;
    await del(`/trash/incidents/${id}/permanent`).then(() => nav('/trash')).catch(() => setMsg({ ok: false, text: t('c.error') }));
  };

  if (!data) return msg ? <Notice tone="red" icon="fa-circle-exclamation">{msg.text}</Notice> : <Spinner />;
  const inc = data.incident;
  const show = (v: unknown, k?: string) => (v === null || v === undefined || v === '' ? '—' : k === 'received_at' || k === 'occurred_at' ? fmtDate(String(v)) : String(v));

  return (
    <>
      <PageHeader icon="fa-box-archive" title={inc.incident_number} subtitle={`${t('arch.archivedOn')} ${fmtDate(inc.deleted_at)}${inc.deleted_by_name ? ` · ${inc.deleted_by_name}` : ''}`}
        actions={<Link to="/trash" className="btn-ghost"><i className="fa-solid fa-arrow-left" />{t('c.back')}</Link>} />
      {msg && <div className="mb-4"><Notice tone={msg.ok ? 'blue' : 'red'} icon="fa-circle-info">{msg.text}</Notice></div>}

      <Card title={t('arch.reason')} icon="fa-circle-info" className="mb-5">
        <p className="text-sm text-slate-700">{inc.deleted_reason || '—'}</p>
        {data.duplicate_of && (
          <p className="mt-3 text-sm">{t('arch.isDuplicateOf')} <Link className="font-semibold text-socadel-blue hover:underline" to={`/archives/${data.duplicate_of.id}`}>{data.duplicate_of.incident_number}</Link></p>
        )}
        {data.duplicates.length > 0 && (
          <div className="mt-3">
            <div className="mb-2 text-sm font-semibold text-slate-700">{t('arch.duplicatesOfThis')}</div>
            <ul className="divide-y divide-slate-100 rounded-md border border-slate-200">
              {data.duplicates.map((d) => (
                <li key={d.id} className="flex items-center justify-between px-3 py-2 text-sm">
                  <span><span className="font-semibold text-socadel-navy">{d.incident_number}</span> <span className="text-slate-500">{[d.quarter, d.location].filter(Boolean).join(' · ')}</span></span>
                  <Link className="btn-ghost !py-0.5 text-xs" to={d.deleted_at ? `/archives/${d.id}` : `/incidents/${d.id}`}>{t('c.open')}</Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>

      <Card title={t('arch.compare')} icon="fa-code-compare" className="mb-5 [&>div]:!p-0">
        {!counterpart ? (
          <p className="p-5 text-sm text-slate-500">{t('arch.noCounterpart')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-2">{t('arch.field')}</th>
                  <th className="px-4 py-2">{inc.incident_number}</th>
                  <th className="px-4 py-2">{counterpart.incident_number}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 motion-rows">
                {FIELDS.map((k) => {
                  const a = show(inc[k], k as string);
                  const b = other ? show(other[k], k as string) : '…';
                  return (
                    <tr key={k} className={a !== b ? 'bg-amber-50/60' : ''}>
                      <td className="px-4 py-2 text-slate-500">{t(`f.${k}`)}</td>
                      <td className="px-4 py-2">{a}</td>
                      <td className="px-4 py-2">{b}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title={t('arch.decision')} icon="fa-scale-balanced">
        <p className="mb-4 text-sm text-slate-600">{t('arch.decisionHint')}</p>
        <div className="flex flex-wrap gap-3">
          <button className="btn-primary" onClick={restore}><i className="fa-solid fa-rotate-left" />{t('arch.continue')}</button>
          {canDelete && <button className="btn-ghost !text-socadel-red" onClick={deleteForever}><i className="fa-solid fa-trash" />{t('arch.deleteForever')}</button>}
        </div>
      </Card>
    </>
  );
}
