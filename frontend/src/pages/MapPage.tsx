import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { api, qs } from '../lib/api';
import { useI18n } from '../i18n';
import { Card, PageHeader, Spinner, PriorityBadge } from '../components/ui';
import { INCIDENT_STATUSES, PRIORITIES } from '../lib/steps';

interface GeoPoint { name: string; lat: number; lon: number }
interface MapRow {
  id: number; incident_number: string; status: string; priority: string | null; location: string | null;
  latitude: number; longitude: number; geo_points: GeoPoint[]; geo_status: string | null;
}
interface MapData { with_coordinates: MapRow[]; without_coordinates: MapRow[] }

const PRIO_COLOR: Record<string, string> = { P0: '#C8102E', P1: '#f97316', P2: '#FFCE08', P3: '#0B7A43' };
const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

/** Convex hull of the points (monotone chain): the outline of the area that contains them. */
function hull(points: [number, number][]): [number, number][] {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o: [number, number], a: [number, number], b: [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: [number, number][] = [], upper: [number, number][] = [];
  for (const q of p) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop(); lower.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop(); upper.push(q); }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

export default function MapPage() {
  const { t } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const [data, setData] = useState<MapData | null>(null);
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');

  useEffect(() => {
    api.get<MapData>(`/map/incidents${qs({ status, priority })}`).then(setData).catch(() => setData({ with_coordinates: [], without_coordinates: [] }));
  }, [status, priority]);

  useEffect(() => {
    if (!ref.current || mapRef.current) return;
    mapRef.current = L.map(ref.current).setView([4.05, 9.7], 12);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(mapRef.current);
    layer.current = L.layerGroup().addTo(mapRef.current);
    return () => { mapRef.current?.remove(); mapRef.current = null; };
  }, []);

  useEffect(() => {
    if (!data || !layer.current || !mapRef.current) return;
    layer.current.clearLayers();
    const all: L.LatLngTuple[] = [];
    data.with_coordinates.forEach((r) => {
      const col = PRIO_COLOR[r.priority ?? ''] ?? '#64748b';
      const pts = (r.geo_points?.length ? r.geo_points : [{ name: r.location ?? '', lat: r.latitude, lon: r.longitude }]) as GeoPoint[];
      const hullPts = hull(pts.map((p) => [p.lat, p.lon] as [number, number]));
      if (hullPts.length >= 3) L.polygon(hullPts as L.LatLngTuple[], { color: col, weight: 2, fillColor: col, fillOpacity: 0.18 }).addTo(layer.current!);
      if (hullPts.length === 2) L.polyline(hullPts as L.LatLngTuple[], { color: col, weight: 3, dashArray: '6 6' }).addTo(layer.current!);
      pts.forEach((p) => {
        L.circleMarker([p.lat, p.lon], { radius: 5, color: '#fff', weight: 1.5, fillColor: col, fillOpacity: 1 })
          .bindTooltip(esc(p.name)).addTo(layer.current!);
        all.push([p.lat, p.lon]);
      });
      const main = L.circleMarker([r.latitude, r.longitude], { radius: 9, color: '#0F3D66', weight: 2, fillColor: col, fillOpacity: 1 });
      const pop = document.createElement('div');
      pop.style.minWidth = '210px';
      pop.innerHTML = `<div style="font-weight:700;color:#0F3D66">${esc(r.incident_number)}</div>
        <div style="font-size:12px;margin-top:2px">${esc(r.location)}</div>
        <div style="font-size:12px;margin-top:4px">${esc(t(`p.${r.priority ?? 'P3'}`))} · ${esc(t(`st.${r.status}`))}</div>`;
      const a = document.createElement('a');
      a.href = `/incidents/${Number(r.id)}`; a.textContent = `${t('map.open')} →`;
      a.style.cssText = 'font-size:12px;font-weight:600;color:#1C74BC';
      pop.appendChild(a);
      main.bindPopup(pop).addTo(layer.current!);
      all.push([r.latitude, r.longitude]);
    });
    if (all.length) mapRef.current.fitBounds(L.latLngBounds(all), { padding: [40, 40], maxZoom: 15 });
  }, [data, t]);

  return (
    <>
      <PageHeader icon="fa-map-location-dot" title={t('map.title')} subtitle={t('map.subtitle')} />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div><label className="label">{t('f.status')}</label>
          <select className="input" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">{t('c.all')}</option>{INCIDENT_STATUSES.map((s) => <option key={s} value={s}>{t(`st.${s}`)}</option>)}</select></div>
        <div><label className="label">{t('f.priority')}</label>
          <select className="input" value={priority} onChange={(e) => setPriority(e.target.value)}><option value="">{t('c.all')}</option>{PRIORITIES.map((p) => <option key={p} value={p}>{t(`p.${p}`)}</option>)}</select></div>
        <div className="ml-auto text-sm text-slate-500">{data ? `${data.with_coordinates.length} ${t('map.count')}` : ''}</div>
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2 !p-2">
          <div ref={ref} className="h-[560px] w-full rounded-lg" />
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 px-2 pb-1 text-xs text-slate-600">
            <span className="font-semibold">{t('map.legendPriority')} :</span>
            {PRIORITIES.map((p) => <span key={p} className="flex items-center gap-1"><span className="inline-block h-3 w-3 rounded-full" style={{ background: PRIO_COLOR[p] }} />{t(`p.${p}`)}</span>)}
          </div>
          <p className="px-2 pb-2 text-xs text-slate-500">{t('map.areaNote')}</p>
        </Card>
        <Card title={t('map.noCoords')} icon="fa-location-crosshairs" className="!p-0">
          {!data ? <Spinner /> : (
            <ul className="max-h-[560px] divide-y divide-slate-100 overflow-y-auto">
              {data.without_coordinates.length === 0 && <li className="p-4 text-sm text-slate-400">{t('c.empty')}</li>}
              {data.without_coordinates.map((r) => (
                <li key={r.id} className="flex flex-col gap-1 px-4 py-3 text-sm">
                  <div className="flex items-center justify-between gap-2"><Link to={`/incidents/${r.id}`} className="font-semibold text-socadel-navy hover:underline">{r.incident_number}</Link><PriorityBadge value={r.priority} /></div>
                  <div className="text-slate-600">{r.location || '—'}</div>
                  <div className="text-xs text-slate-500">{r.geo_status ? t(`geo.${r.geo_status}`) : '—'}</div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
