import { useEffect, useState } from 'react';
import { api, ApiError, post } from '../lib/api';
import { useI18n } from '../i18n';
import { storedToLocalInput, localInputToIso } from '../lib/time';
import { MiniSpinner } from './MiniSpinner';
import PositionMap from './PositionMap';

interface Travel { distance_km: number; straight_line_km: number; duration_min: number; method: string; traffic_multiplier: number; depart_local: string; eta_utc: string }

/**
 * Departure step: the team's position on the map, the departure time, and the arrival time at the incident.
 * Traffic is taken into account for the time of departure (settings: traffic windows, Douala time).
 */
export default function TravelPanel({ incidentId, onEta }: { incidentId: number; onEta: (localEta: string) => void }) {
  const { t, fmtDate } = useI18n();
  const [inc, setInc] = useState<[number, number] | null>(null);
  const [team, setTeam] = useState<[number, number] | null>(null);
  const [departAt, setDepartAt] = useState(() => storedToLocalInput(new Date().toISOString().slice(0, 19).replace('T', ' ')));
  const [res, setRes] = useState<Travel | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    api.get<{ incident: { latitude: number | null; longitude: number | null } }>(`/incidents/${incidentId}`)
      .then((r) => { if (r.incident.latitude != null && r.incident.longitude != null) setInc([Number(r.incident.latitude), Number(r.incident.longitude)]); })
      .catch(() => undefined);
  }, [incidentId]);

  const locate = () => {
    navigator.geolocation?.getCurrentPosition((p) => setTeam([p.coords.latitude, p.coords.longitude]), () => setErr(t('map.noGps')), { enableHighAccuracy: true, timeout: 10000 });
  };
  const calculate = async () => {
    if (!team) { setErr(t('map.needTeam')); return; }
    setBusy(true); setErr('');
    try {
      const r = await post<{ data: Travel }>(`/incidents/${incidentId}/travel`, { from_lat: team[0], from_lng: team[1], depart_at: localInputToIso(departAt) });
      setRes(r.data);
    } catch (e) {
      setErr(e instanceof ApiError && e.status === 409 ? t('map.noPosition') : t('c.error'));
    } finally { setBusy(false); }
  };
  const useEta = () => { if (res) onEta(storedToLocalInput(res.eta_utc)); };

  return (
    <div className="space-y-4">
      <PositionMap incident={inc} team={team} onTeamPick={(la, lo) => setTeam([la, lo])} height={280} />
      <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <div>
          <label className="label">{t('map.departAt')}</label>
          <input type="datetime-local" className="input" value={departAt} onChange={(e) => setDepartAt(e.target.value)} />
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-ghost" onClick={locate}><i className="fa-solid fa-location-crosshairs" aria-hidden="true" />{t('map.useGps')}</button>
          <button type="button" className="btn-primary" onClick={calculate} disabled={busy}>{busy ? <MiniSpinner /> : <i className="fa-solid fa-route" aria-hidden="true" />}{t('map.calculate')}</button>
        </div>
      </div>
      {err && <p className="text-sm text-red-600">{err}</p>}
      {res && (
        <div className="grid gap-3 rounded-lg bg-slate-50 p-4 sm:grid-cols-4">
          <div><div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('map.distance')}</div><div className="font-semibold text-socadel-navy">{res.distance_km} km</div></div>
          <div><div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('map.duration')}</div><div className="font-semibold text-socadel-navy">{res.duration_min} min</div></div>
          <div><div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('map.arrival')}</div><div className="font-semibold text-socadel-navy">{fmtDate(res.eta_utc)}</div></div>
          <div><div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('map.traffic')}</div><div className="font-semibold text-socadel-navy">{res.traffic_multiplier < 1 ? t('map.trafficHeavy') : t('map.trafficNormal')}</div></div>
          <p className="sm:col-span-4 text-xs text-slate-500">{res.method === 'road_network' ? t('map.methodRoad') : t('map.methodEstimate')}</p>
          <div className="sm:col-span-4"><button type="button" className="btn-primary" onClick={useEta}><i className="fa-solid fa-circle-check" aria-hidden="true" />{t('map.useEta')}</button></div>
        </div>
      )}
    </div>
  );
}
