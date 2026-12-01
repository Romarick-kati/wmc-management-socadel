import { useEffect, useState } from 'react';
import { api, qs } from '../lib/api';
import { useI18n } from '../i18n';
import { useAuth } from '../lib/auth';
import { Badge, Card, Empty, Notice, PageHeader, Pager, Spinner } from '../components/ui';

interface TableInfo { name: string; rows: number; columns: string[] }
interface RowsResponse {
  table: string; columns: string[]; rows: Record<string, unknown>[];
  meta: { page: number; per_page: number; total: number; pages: number };
  sort: string; dir: 'asc' | 'desc';
}

const HIDDEN: Record<string, string[]> = { users: ['password_hash', 'api_token_hash', 'token_expires_at'] };

function cell(v: unknown, t: (k: string) => string): string {
  if (v === null || v === undefined) return t('db.null');
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

export default function Database() {
  const { t } = useI18n();
  const isAdmin = useAuth().user?.role === 'administrator';
  const [tables, setTables] = useState<TableInfo[] | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const [rows, setRows] = useState<RowsResponse | null>(null);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<{ col: string; dir: 'asc' | 'desc' }>({ col: 'id', dir: 'desc' });

  useEffect(() => { api.get<{ data: TableInfo[] }>('/db/tables').then((r) => setTables(r.data)).catch(() => setTables([])); }, []);
  useEffect(() => {
    if (!active) return;
    setRows(null);
    api.get<RowsResponse>(`/db/tables/${active}${qs({ q, page, sort: sort.col, dir: sort.dir })}`).then(setRows).catch(() => setRows(null));
  }, [active, q, page, sort]);

  const open = (name: string) => { setActive(name); setQ(''); setPage(1); setSort({ col: 'id', dir: 'desc' }); };
  const toggleSort = (c: string) => setSort((s) => (s.col === c ? { col: c, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { col: c, dir: 'asc' }));

  if (!isAdmin) return <Notice tone="amber" icon="fa-lock">{t('set.adminOnly')}</Notice>;
  if (!tables) return <Spinner />;

  return (
    <>
      <PageHeader icon="fa-database" title={t('db.title')} subtitle={t('db.subtitle')}
        actions={<><Badge tone="amber">{t('db.readonly')}</Badge><Badge tone="violet">{t('db.perm')}</Badge></>} />

      {!active && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {tables.map((tb) => (
            <button key={tb.name} onClick={() => open(tb.name)} className="card p-4 text-left transition hover:border-socadel-blue hover:shadow">
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-semibold text-socadel-navy">{tb.name}</span>
                <span className="text-xl font-bold text-socadel-navy">{tb.rows}</span>
              </div>
              <div className="mt-1 text-xs text-slate-500">{tb.rows} {t('db.rows')} · {tb.columns.length} {t('db.columns')}</div>
              {HIDDEN[tb.name] && <div className="mt-2 text-[11px] text-amber-700"><i className="fa-solid fa-lock mr-1" />{t('db.hidden')}</div>}
            </button>
          ))}
        </div>
      )}

      {active && (
        <Card className="!p-0">
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
            <button className="btn-ghost !py-1" onClick={() => setActive(null)}><i className="fa-solid fa-arrow-left" />{t('db.back')}</button>
            <span className="font-mono text-sm font-semibold text-socadel-navy">{active}</span>
            <input className="input max-w-sm" placeholder={t('db.search')} value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
            {rows && <span className="ml-auto text-xs text-slate-500">{rows.meta.total} {t('db.rows')}</span>}
          </div>
          {HIDDEN[active] && <div className="px-4 pt-3"><Notice tone="amber" icon="fa-lock">{t('db.hidden')}</Notice></div>}
          {!rows ? <Spinner /> : rows.rows.length === 0 ? <Empty text={t('db.noRows')} /> : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="border-b border-slate-100 bg-slate-50"><tr>
                    {rows.columns.map((c) => (
                      <th key={c} className="whitespace-nowrap px-3 py-2 text-left font-semibold text-slate-600">
                        <button className="flex items-center gap-1 font-mono hover:text-socadel-blue" onClick={() => toggleSort(c)} title={t('db.sort')}>
                          {c}{sort.col === c && <i className={`fa-solid fa-caret-${sort.dir === 'asc' ? 'up' : 'down'}`} />}
                        </button>
                      </th>
                    ))}
                  </tr></thead>
                  <tbody className="divide-y divide-slate-100 motion-rows">
                    {rows.rows.map((r, i) => (
                      <tr key={i} className="hover:bg-slate-50">
                        {rows.columns.map((c) => {
                          const v = cell(r[c], t);
                          return <td key={c} className="max-w-xs truncate whitespace-nowrap px-3 py-1.5 text-slate-700" title={v}>{r[c] === null ? <span className="text-slate-400">{v}</span> : v}</td>;
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pager page={rows.meta.page} pages={rows.meta.pages} onChange={setPage} />
            </>
          )}
        </Card>
      )}
    </>
  );
}
