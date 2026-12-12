import { useEffect, useMemo, useState } from 'react';
import { ApiError, api } from '../lib/api';
import type { SettingRow } from '../lib/types';
import { useI18n } from '../i18n';
import { useAuth } from '../lib/auth';
import { Badge, Card, Notice, PageHeader, Spinner } from '../components/ui';
import { post } from '../lib/api';

const STATUS_TONE = { confirmed: 'green', provisional: 'amber', unresolved: 'red' } as const;

// ---- text <-> value converters for the structured rules
type Draft = string | boolean | number | Record<string, unknown>;
function toDraft(row: SettingRow): Draft {
  const v = row.value as unknown;
  switch (row.key) {
    case 'priority.matrix': return Object.entries((v as Record<string, string>) ?? {}).map(([k, p]) => `${k}=${p}`).join('\n');
    case 'intervention.transitions': return Object.entries((v as Record<string, string[]>) ?? {}).map(([k, t]) => `${k}>${t.join(',')}`).join('\n');
    case 'validation.checklist': return ((v as { id: string; fr: string; en: string; required: boolean }[]) ?? []).map((c) => `${c.id} | ${c.fr} | ${c.en} | ${c.required ? 'yes' : 'no'}`).join('\n');
    case 'notifications.rules': return Object.entries((v as Record<string, string[]>) ?? {}).map(([e, r]) => `${e}: ${r.join(',')}`).join('\n');
    case 'modules.enabled':
    case 'permissions.matrix': return (v as Record<string, unknown>) ?? {};
    default:
      if (row.type === 'list') return ((v as string[]) ?? []).join('\n');
      if (row.type === 'bool') return Boolean(v);
      if (row.type === 'int') return Number(v);
      if (row.type === 'text') return String(v ?? '');
      return '';
  }
}
function fromDraft(key: string, type: string, d: Draft): unknown {
  const lines = (_: string) => String(d).split('\n').map((x) => x.trim()).filter(Boolean);
  switch (key) {
    case 'priority.matrix': return Object.fromEntries(lines(String(d)).map((l) => { const [k, p] = l.split('='); return [k.trim(), (p ?? '').trim()]; }));
    case 'intervention.transitions': return Object.fromEntries(lines(String(d)).map((l) => { const [k, t] = l.split('>'); return [k.trim(), (t ?? '').split(',').map((x) => x.trim()).filter(Boolean)]; }));
    case 'validation.checklist': return lines(String(d)).map((l) => { const [id, fr, en, req] = l.split('|').map((x) => x.trim()); return { id, fr, en, required: /^(yes|oui|true|1)$/i.test(req ?? '') }; });
    case 'notifications.rules': return Object.fromEntries(lines(String(d)).map((l) => { const i = l.indexOf(':'); return [l.slice(0, i).trim(), l.slice(i + 1).split(',').map((x) => x.trim()).filter(Boolean)]; }));
    case 'modules.enabled':
    case 'permissions.matrix': return d;
  }
  if (type === 'list') return lines(String(d));
  if (type === 'int') return Number(d);
  return d;
}

function PendingRequests() {
  const { t, fmtDate } = useI18n();
  const [rows, setRows] = useState<{ id: number; full_name: string; user_role: string; step_key: string; created_at: string }[]>([]);
  const load = () => api.get<{ data: typeof rows }>('/access-requests').then((r) => setRows(r.data)).catch(() => setRows([]));
  useEffect(() => { load(); }, []);
  const decide = (id: number, ok: boolean) => post(`/access-requests/${id}/${ok ? 'approve' : 'reject'}`).then(load).catch(() => undefined);
  return (
    <Card title={t('req.pending')} icon="fa-user-clock" className="mb-5">
      {rows.length === 0 ? <p className="text-sm text-slate-400">{t('req.none')}</p> : (
        <ul className="divide-y divide-slate-100">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm">
              <span><strong>{r.full_name}</strong> ({t(`role.${r.user_role}`)}) — {t(`s.${r.step_key}`)} <span className="text-xs text-slate-400">{fmtDate(r.created_at)}</span></span>
              <span className="flex gap-2">
                <button className="btn-primary !py-1" onClick={() => decide(r.id, true)}><i className="fa-solid fa-check" />{t('req.approve')}</button>
                <button className="btn-ghost !py-1" onClick={() => decide(r.id, false)}><i className="fa-solid fa-xmark" />{t('req.reject')}</button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export default function Settings() {
  const { t } = useI18n();
  const { user, reloadConfig } = useAuth();
  const [rows, setRows] = useState<SettingRow[] | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState<string | null>(null);

  const load = () => api.get<{ data: SettingRow[] }>('/settings').then((r) => {
    setRows(r.data);
    setDrafts(Object.fromEntries(r.data.map((x) => [x.key, toDraft(x)])));
  });
  useEffect(() => { if (user?.role === 'administrator') load().catch(() => undefined); }, [user?.role]);
  const groups = useMemo(() => [...new Set((rows ?? []).map((r) => r.group))], [rows]);
  if (user?.role !== 'administrator') return <Notice tone="red">{t('set.adminOnly')}</Notice>;
  if (!rows) return <Spinner />;

  const set = (k: string, v: Draft) => setDrafts((p) => ({ ...p, [k]: v }));
  async function save(r: SettingRow) {
    setErrs((e) => ({ ...e, [r.key]: '' })); setSaved(null);
    try {
      await api.put(`/settings/${r.key}`, { value: fromDraft(r.key, r.type, drafts[r.key]) });
      setSaved(r.key); await load(); await reloadConfig();
    } catch (e) {
      setErrs((x) => ({ ...x, [r.key]: e instanceof ApiError && e.status === 422 ? t('set.invalid') : t('c.error') }));
    }
  }
  function editor(r: SettingRow) {
    const d = drafts[r.key];
    const cls = 'input';
    if (r.key === 'workflow.step_roles') {
      const cur = (d as Record<string, string[]>) ?? {};
      const profiles = ['wmc_operator', 'wmc_supervisor', 'team_leader', 'field_technician', 'network_reference_manager'];
      const toggle = (step: string, role: string) => {
        const list = cur[step] ?? [];
        const next = list.includes(role) ? list.filter((x) => x !== role) : [...list, role];
        set('workflow.step_roles', { ...cur, [step]: next.length ? next : ['wmc_operator'] });
      };
      return (
        <div>
          <p className="mb-3 text-sm text-slate-600">{t('resp.explain')}</p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-slate-200">
                <th className="py-2 pr-4 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">{t('resp.step')}</th>
                {profiles.map((pr) => <th key={pr} className="px-2 py-2 text-center text-xs font-semibold leading-tight text-slate-500">{t(`role.${pr}`)}</th>)}
              </tr></thead>
              <tbody>
                {Object.keys(cur).map((st) => (
                  <tr key={st} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="py-2 pr-4 text-slate-800">{t(`s.${st}`)}</td>
                    {profiles.map((pr) => (
                      <td key={pr} className="px-2 text-center">
                        <input type="checkbox" className="h-4 w-4" checked={(cur[st] ?? []).includes(pr)} onChange={() => toggle(st, pr)} aria-label={`${t(`s.${st}`)} — ${t(`role.${pr}`)}`} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-slate-500">{t('resp.rule')}</p>
        </div>
      );
    }
    if (r.type === 'bool') {
      return (
        <label className="flex cursor-pointer items-center gap-3 text-sm font-medium text-slate-700">
          <input type="checkbox" className="h-5 w-5 rounded border-slate-300" checked={Boolean(d)} onChange={(e) => set(r.key, e.target.checked)} />
          {Boolean(d) ? t('c.yes') : t('c.no')}
        </label>
      );
    }
    if (r.type === 'int') return <input type="number" min={1} max={100} className={`${cls} max-w-[10rem]`} value={String(d)} onChange={(e) => set(r.key, e.target.value)} />;
    const hint = { 'priority.matrix': 'set.hintMatrix', 'intervention.transitions': 'set.hintTransitions', 'validation.checklist': 'set.hintChecklist', 'notifications.rules': 'set.hintNotif' }[r.key] ?? 'set.hintLines';
    return (
      <div>
        <textarea rows={Math.min(8, Math.max(3, String(d).split('\n').length + 1))} className={`${cls} font-mono text-xs`} value={String(d)} onChange={(e) => set(r.key, e.target.value)} />
        <p className="mt-1 text-xs text-slate-500">{t(hint)}</p>
      </div>
    );
  }

  return (
    <>
      <PendingRequests />
      <PageHeader icon="fa-gear" title={t('set.rules')} subtitle={t('set.rulesNote')} />
      <div className="mb-4 flex flex-wrap gap-2 text-xs">
        {(['confirmed', 'provisional', 'unresolved'] as const).map((st) => <Badge key={st} tone={STATUS_TONE[st]}>{t(`set.st.${st}`)}</Badge>)}
      </div>
      <div className="space-y-5">
        {groups.map((g) => (
          <section key={g}>
            <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">{t(`set.group.${g}`)}</h2>
            <div className="space-y-3">
              {rows.filter((r) => r.group === g).map((r) => (
                <Card key={r.key} className="!p-0">
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 px-5 py-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2"><span className="font-semibold text-socadel-navy">{t(`set.k.${r.key}`)}</span>
                        <Badge tone={STATUS_TONE[r.status]}>{t(`set.st.${r.status}`)}</Badge>
                        {r.customised && <Badge tone="blue">{t('set.customised')}</Badge>}</div>
                      <p className="mt-1 max-w-3xl text-xs text-slate-500">{t(`set.s.${r.key}`)}</p>
                    </div>
                  </div>
                  <div className="p-5">
                    {editor(r)}
                    <div className="mt-4 flex items-center gap-3">
                      <button className="btn-primary !py-1.5" onClick={() => save(r)}><i className="fa-solid fa-floppy-disk" /><i className="fa-solid fa-floppy-disk" aria-hidden="true" />{t('c.save')}</button>
                      {saved === r.key && <span className="text-xs text-emerald-700">{t('set.saved')}</span>}
                      {errs[r.key] && <span className="text-xs text-red-600">{errs[r.key]}</span>}
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
