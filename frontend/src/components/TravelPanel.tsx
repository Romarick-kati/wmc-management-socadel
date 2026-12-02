import { useEffect, useRef, useState } from 'react';
import { ApiError, api, post } from '../lib/api';
import { useI18n } from '../i18n';
import { storedToLocalInput, localInputToIso } from '../lib/time';
import { MiniSpinner } from './MiniSpinner';
import PositionMap from './PositionMap';

interface Travel { distance_km: number; straight_line_km: number; duration_min: number; method: string; traffic_multiplier: number; eta_utc: string; team?: string; origin?: string }

/**
 * Departure step. The system calculates the arrival time by itself, from the team's base and the incident's
 * position, with traffic. Placing the team on the map is optional: it is only needed when the base cannot be located.
 */
export default function TravelPanel({ workOrderId, incidentId, onEta }: { workOrderId: number; incidentId: number; onEta: (localEta: string) => void }) {
  const { t, fmtDate } = useI18n();
  const [res, setRes] = useState<Travel | null>(null);
  const [problem, setProblem] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [inc, setInc] = useState<[number, number] | null>(null);
  const [team, setTeam] = useState<[number, number] | null>(null);
  const [departAt, setDepartAt] = useState('');
  const sent = useRef<string>('');

  const apply = (r: Travel) => {
    setRes(r); setProblem('');
    const key = `${r.eta_utc}|${r.duration_min}`;
    if (sent.current !== key) { sent.current = key; onEta(storedToLocalInput(r.eta_utc)); }
  };

  // automatic: as soon as the step is shown
  useEffect(() => {
    let alive = true;
    setBusy(true);
    post<{ data: Travel }>(`/work-orders/${workOrderId}/travel`, {})
      .then((r) => { if (alive) apply(r.data); })
      .catch((e) => {
        if (!alive) return;
        setRes(null);
        setProblem(e instanceof ApiError && e.status === 409 ? (e.message || t('map.noPosition')) : t('c.error'));
      })
      .finally(() => { if (alive) setBusy(false); });
    api.get<{ incident: { latitude: number | null; longitude: number | null } }>(`/incidents/${incidentId}`)
      .then((r) => { if (alive && r.incident.latitude != null && r.incident.longitude != null) setInc([Number(r.incident.latitude), Number(r.incident.longitude)]); })
      .catch(() => undefined);
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workOrderId, incidentId]);

  // optional: the operator corrects the team position, or chooses another departure time
  const recalc = async () => {
    setBusy(true);
    try {
      const body: Record<string, unknown> = { depart_at: localInputToIso(departAt) };
      if (team) {
        body.from_lat = team[0]; body.from_lng = team[1];
        const r = await post<{ data: Travel }>(`/incidents/${incidentId}/travel`, body);
        apply({ ...r.data, origin: 'map (manual)' });
      } else {
        const r = await post<{ data: Travel }>(`/work-orders/${workOrderId}/travel`, body);
        apply(r.data);
      }
    } catch (e) {
      setProblem(e instanceof ApiError ? (e.message || t('c.error')) : t('c.error'));
    } finally { setBusy(false); }
  };

  return (
    <div className="space-y-4">
      {busy && !res && <div className="flex items-center gap-2 text-sm text-slate-500"><MiniSpinner className="!text-socadel-blue" />{t('map.calculating')}</div>}

      {res && (
        <div className="grid gap-3 rounded-xl border border-socadel-blue/25 bg-blue-50/60 p-4 sm:grid-cols-4">
          <div className="sm:col-span-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-socadel-blue">
            <i className="fa-solid fa-wand-magic-sparkles" aria-hidden="true" />{t('map.autoTitle')}
          </div>
          <div><div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('map.arrival')}</div><div className="text-lg font-semibold text-socadel-navy">{fmtDate(res.eta_utc)}</div></div>
          <div><div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('map.duration')}</div><div className="font-semibold text-socadel-navy">{res.duration_min} min</div></div>
          <div><div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('map.distance')}</div><div className="font-semibold text-socadel-navy">{res.distance_km} km</div></div>
          <div><div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('map.traffic')}</div><div className="font-semibold text-socadel-navy">{res.traffic_multiplier < 1 ? t('map.trafficHeavy') : t('map.trafficNormal')}</div></div>
          <p className="sm:col-span-4 text-xs text-slate-500">{res.method === 'road_network' ? t('map.methodRoad') : t('map.methodEstimate')} {res.origin ? `· ${res.origin}` : ''}</p>
        </div>
      )}

      {problem && (
        <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <i className="fa-solid fa-triangle-exclamation mt-0.5" aria-hidden="true" />
          <div>{problem}<div className="mt-1 text-xs text-amber-800">{t('map.optionalHint')}</div></div>
        </div>
      )}

      <details className="rounded-lg border border-slate-200 bg-white p-4" open={!!problem}>
        <summary className="cursor-pointer text-sm font-semibold text-socadel-navy"><i className="fa-solid fa-map-location-dot mr-2" aria-hidden="true" />{t('map.adjust')}</summary>
        <div className="mt-4 space-y-4">
          <PositionMap incident={inc} team={team} onTeamPick={(la, lo) => setTeam([la, lo])} height={260} />
          <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
            <div>
              <label className="label">{t('map.departAt')}</label>
              <input type="datetime-local" className="input" value={departAt} onChange={(e) => setDepartAt(e.target.value)} />
            </div>
            <button type="button" className="btn-primary" onClick={recalc} disabled={busy}>{busy ? <MiniSpinner /> : <i className="fa-solid fa-rotate" aria-hidden="true" />}{t('map.recalculate')}</button>
          </div>
        </div>
      </details>
    </div>
  );
}
