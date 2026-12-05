import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useI18n } from '../i18n';
import { post } from '../lib/api';
import { MiniSpinner } from './MiniSpinner';

const dot = (color: string, size = 16) => L.divIcon({
  className: '',
  html: `<span style="display:block;width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:3px solid #fff;box-shadow:0 2px 6px rgba(15,61,102,.45)"></span>`,
  iconSize: [size, size], iconAnchor: [size / 2, size / 2],
});

/** Map of the incident (orange) and, optionally, a team position (blue). Click or drag to set a point. */
export default function PositionMap({ incident, team, onPick, onTeamPick, height = 300 }: {
  incident: [number, number] | null; team?: [number, number] | null;
  onPick?: (lat: number, lng: number) => void; onTeamPick?: (lat: number, lng: number) => void; height?: number;
}) {
  const { t } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const incMarker = useRef<L.Marker | null>(null);
  const teamMarker = useRef<L.Marker | null>(null);
  const line = useRef<L.Polyline | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!ref.current || map.current) return;
    const start: L.LatLngExpression = incident ?? [4.05, 9.70];
    map.current = L.map(ref.current, { zoomControl: true, attributionControl: true }).setView(start, incident ? 15 : 12);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map.current);
    map.current.on('click', (e: L.LeafletMouseEvent) => {
      if (!onPick && !onTeamPick) return;
      if (onTeamPick && (e.originalEvent as MouseEvent).shiftKey) onTeamPick(e.latlng.lat, e.latlng.lng);
      else if (onPick) onPick(e.latlng.lat, e.latlng.lng);
    });
    setReady(true);
    return () => { map.current?.remove(); map.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!map.current || !ready) return;
    if (incident) {
      if (!incMarker.current) {
        incMarker.current = L.marker(incident, { icon: dot('#E8590C', 18), draggable: !!onPick }).addTo(map.current);
        incMarker.current.on('dragend', () => { const p = incMarker.current!.getLatLng(); onPick?.(p.lat, p.lng); });
      } else incMarker.current.setLatLng(incident);
    }
    if (team) {
      if (!teamMarker.current) {
        teamMarker.current = L.marker(team, { icon: dot('#1C74BC', 16), draggable: !!onTeamPick }).addTo(map.current);
        teamMarker.current.on('dragend', () => { const p = teamMarker.current!.getLatLng(); onTeamPick?.(p.lat, p.lng); });
      } else teamMarker.current.setLatLng(team);
    } else if (teamMarker.current) { teamMarker.current.remove(); teamMarker.current = null; }
    // the straight link between the team and the incident, dashed like the workflow chart
    if (incident && team) {
      if (!line.current) line.current = L.polyline([team, incident], { color: '#E8590C', weight: 3, dashArray: '8 8' }).addTo(map.current);
      else line.current.setLatLngs([team, incident]);
      map.current.fitBounds(L.latLngBounds([team, incident]).pad(0.35));
    } else if (line.current) { line.current.remove(); line.current = null; }
  }, [incident?.[0], incident?.[1], team?.[0], team?.[1], ready]);

  return (
    <div>
      <div ref={ref} style={{ height }} className="w-full overflow-hidden rounded-lg border border-slate-200" role="application" aria-label={t('map.label')} />
      {(onPick || onTeamPick) && <p className="mt-2 text-xs text-slate-500">{onTeamPick ? t('map.hintTeam') : t('map.hint')}</p>}
    </div>
  );
}

/** Places the incident by hand on the map and saves the exact position (the place name is only a starting point). */
export function PositionPicker({ incidentId, latitude, longitude, onSaved }: {
  incidentId: number; latitude: number | string | null; longitude: number | string | null; onSaved: () => void;
}) {
  const { t } = useI18n();
  const [pt, setPt] = useState<[number, number] | null>(latitude != null && longitude != null ? [Number(latitude), Number(longitude)] : null);
  // the picker starts from the saved position of the incident

  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [latT, setLatT] = useState(pt ? pt[0].toFixed(7) : '');
  const [lngT, setLngT] = useState(pt ? pt[1].toFixed(7) : '');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!pt) return;
    setBusy(true); setMsg(null);
    try {
      const r = await post<{ inside_cameroon: boolean }>(`/incidents/${incidentId}/position`, { latitude: pt[0], longitude: pt[1] });
      setMsg({ ok: r.inside_cameroon, text: r.inside_cameroon ? t('map.saved') : t('map.outside') });
      onSaved();
    } catch { setMsg({ ok: false, text: t('c.error') }); }
    finally { setBusy(false); }
  };
  return (
    <div className="space-y-3">
      <PositionMap incident={pt} onPick={(la, lo) => { setPt([la, lo]); setLatT(la.toFixed(7)); setLngT(lo.toFixed(7)); }} height={300} />
      {/* the same point can be typed in: both ways stay in step */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label className="label">{t('pos.lat')}</label>
          <input className="input" inputMode="decimal" value={latT} onChange={(e) => { setLatT(e.target.value); const v = Number(e.target.value.replace(',', '.')); const o = Number(lngT.replace(',', '.')); if (e.target.value !== '' && Math.abs(v) <= 90 && lngT !== '' && Math.abs(o) <= 180) { setPt([v, o]); setErr(''); } else if (e.target.value !== '' && Math.abs(v) > 90) setErr(t('pos.invalid')); }} placeholder="4.0500000" />
        </div>
        <div><label className="label">{t('pos.lng')}</label>
          <input className="input" inputMode="decimal" value={lngT} onChange={(e) => { setLngT(e.target.value); const v = Number(e.target.value.replace(',', '.')); const o = Number(latT.replace(',', '.')); if (e.target.value !== '' && Math.abs(v) <= 180 && latT !== '' && Math.abs(o) <= 90) { setPt([o, v]); setErr(''); } else if (e.target.value !== '' && Math.abs(v) > 180) setErr(t('pos.invalid')); }} placeholder="9.7000000" />
        </div>
      </div>
      {err && <p className="text-sm text-red-600">{err}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn-primary" onClick={save} disabled={!pt || busy}>{busy ? <MiniSpinner /> : <i className="fa-solid fa-floppy-disk" aria-hidden="true" />}{t('map.savePosition')}</button>
        {pt && <span className="font-mono text-xs text-slate-500">{pt[0].toFixed(6)}, {pt[1].toFixed(6)}</span>}
        {msg && <span className={`text-sm ${msg.ok ? 'text-emerald-700' : 'text-amber-700'}`}>{msg.text}</span>}
      </div>
    </div>
  );
}
