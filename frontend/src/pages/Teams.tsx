import { useCallback, useEffect, useState } from 'react';
import { ApiError, api, del } from '../lib/api';
import type { Team } from '../lib/types';
import { TEAM_AVAILABILITY } from '../lib/steps';
import { useI18n } from '../i18n';
import { useAuth } from '../lib/auth';
import { Card, Empty, Modal, PageHeader, Spinner, StatusBadge } from '../components/ui';

const blank = { name: '', base: '', zone: '', leader_name: '', members: '', availability: 'Available' };

export default function Teams() {
  const { t } = useI18n();
  const [rows, setRows] = useState<Team[] | null>(null);
  const [edit, setEdit] = useState<Team | 'new' | null>(null);
  const [v, setV] = useState(blank);
  const [err, setErr] = useState('');
  const isAdmin = useAuth().user?.role === 'administrator';
  const remove = async (x: Team) => {
    if (!window.confirm(t('del.confirm'))) return;
    try { await del(`/field-teams/${x.id}`); setEdit(null); load(); } catch (e) { setErr(e instanceof ApiError && e.status === 409 ? t('del.inUse') : t('c.error')); }
  };
  const load = useCallback(() => { api.get<{ data: Team[] }>('/field-teams').then((r) => setRows(r.data)).catch(() => setRows([])); }, []);
  useEffect(load, [load]);

  const open = (x: Team | 'new') => {
    setErr(''); setEdit(x);
    setV(x === 'new' ? blank : { name: x.name, base: x.base ?? '', zone: x.zone ?? '', leader_name: x.leader_name ?? '', members: x.members ?? '', availability: x.availability });
  };
  // one request id per form opening: a repeated click or resend returns the same team, never a second one
  const [reqId, setReqId] = useState(() => crypto.randomUUID());
  const [busy, setBusy] = useState(false);
  const [same, setSame] = useState<{ base: string | null; zone: string | null }[]>([]);
  async function send(confirmSame: boolean) {
    setBusy(true); setErr('');
    try {
      if (edit === 'new') await api.post('/field-teams', { ...v, request_id: reqId, confirm_same_name: confirmSame }, { 'X-Request-Id': reqId });
      else await api.put(`/field-teams/${(edit as Team).id}`, v);
      setEdit(null); setSame([]); setReqId(crypto.randomUUID()); load();
    } catch (x) {
      if (x instanceof ApiError && x.status === 409 && x.errors?.name === 'exists') {
        setSame(((x as unknown as { existing?: { base: string | null; zone: string | null }[] }).existing ?? []));
        setErr(t('team.nameExists'));
      }
      else if (x instanceof ApiError && x.status === 422) setErr(t('c.fillRequired'));
      else setErr(t('c.error'));
    } finally { setBusy(false); }
  }
  async function save(e: React.FormEvent) { e.preventDefault(); if (busy) return; await send(false); }

  const set = (k: string, x: string) => setV((p) => ({ ...p, [k]: x }));

  return (
    <>
      <PageHeader icon="fa-people-group" title={t('team.title')} actions={<button className="btn-primary" onClick={() => open('new')}><i className="fa-solid fa-plus" />{t('team.new')}</button>} />
      <Card className="!p-0">
        {!rows ? <Spinner /> : rows.length === 0 ? <Empty /> : (
          <div className="overflow-x-auto"><table className="w-full">
            <thead className="border-b border-slate-100 bg-slate-50/60"><tr>
              <th className="th">{t('f.name')}</th><th className="th">{t('f.base')}</th><th className="th">{t('f.zone')}</th><th className="th">{t('f.team_leader')}</th><th className="th">{t('f.availability')}</th><th className="th">{t('team.woCount')}</th><th className="th" />
            </tr></thead>
            <tbody className="divide-y divide-slate-100 motion-rows">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/70">
                  <td className="td font-semibold text-socadel-navy">{r.name}</td><td className="td">{r.base ?? '—'}</td><td className="td">{r.zone ?? '—'}</td><td className="td">{r.leader_name ?? '—'}</td>
                  <td className="td"><StatusBadge kind="av" value={r.availability} /></td><td className="td">{r.work_orders_count}</td>
                  <td className="td text-right"><button className="btn-ghost !py-1" onClick={() => open(r)} aria-label={t('c.edit')}><i className="fa-solid fa-pen" /></button></td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </Card>
      {edit && (
        <Modal title={edit === 'new' ? t('team.new') : (edit as Team).name} onClose={() => setEdit(null)}>
          <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><label className="label">{t('f.name')}</label><input required className="input" placeholder={t('ex.team_name')} value={v.name} onChange={(e) => set('name', e.target.value)} /></div>
            <div><label className="label">{t('f.base')}</label><input className="input" placeholder={t('ex.base')} value={v.base} onChange={(e) => set('base', e.target.value)} /></div>
            <div><label className="label">{t('f.zone')}</label><input className="input" placeholder={t('ex.zone')} value={v.zone} onChange={(e) => set('zone', e.target.value)} /></div>
            <div><label className="label">{t('f.team_leader')}</label><input className="input" placeholder={t('ex.leader_name')} value={v.leader_name} onChange={(e) => set('leader_name', e.target.value)} /></div>
            <div><label className="label">{t('f.availability')}</label><select className="input" value={v.availability} onChange={(e) => set('availability', e.target.value)}>{TEAM_AVAILABILITY.map((a) => <option key={a} value={a}>{t(`av.${a}`)}</option>)}</select></div>
            <div className="sm:col-span-2"><label className="label">{t('f.members')}</label><textarea rows={3} className="input" placeholder={t('ex.members')} value={v.members} onChange={(e) => set('members', e.target.value)} /></div>
            {err && <p className="text-sm text-red-600 sm:col-span-2">{err}</p>}
      {same.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 sm:col-span-2">
          <div className="font-semibold">{t('team.nameExistsList')}</div>
          <ul className="mt-1 list-disc pl-5">{same.map((x, i) => <li key={i}>{t('team.base')} : {x.base ?? '—'} · {t('team.zone')} : {x.zone ?? '—'}</li>)}</ul>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className="btn-ghost" onClick={() => setSame([])}>{t('team.changeName')}</button>
            <button type="button" className="btn-primary" disabled={busy} onClick={() => send(true)}>{t('team.createAnyway')}</button>
          </div>
        </div>
      )}
            <div className="flex items-center justify-between gap-2 sm:col-span-2">
              {isAdmin && edit !== 'new' ? <button type="button" className="btn-ghost !text-socadel-red" onClick={() => remove(edit as Team)}><i className="fa-solid fa-trash-can" />{t('team.delete')}</button> : <span />}
              <div className="flex gap-2"><button type="button" className="btn-ghost" onClick={() => setEdit(null)}><i className="fa-solid fa-xmark" aria-hidden="true" />{t('c.cancel')}</button><button className="btn-primary"><i className="fa-solid fa-floppy-disk" aria-hidden="true" />{t('c.save')}</button></div>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
