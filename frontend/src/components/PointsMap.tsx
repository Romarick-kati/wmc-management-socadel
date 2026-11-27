import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { hull, type GeoPoint } from '../lib/geo';

/** Small map: one marker per place given, and the area that contains them. */
export default function PointsMap({ points, height = 240, color = '#1C74BC' }: { points: GeoPoint[]; height?: number; color?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current || points.length === 0) return;
    const map = L.map(ref.current, { zoomControl: true, attributionControl: false });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);
    const latlngs: L.LatLngTuple[] = points.map((p) => [p.lat, p.lon]);
    const area = hull(points.map((p) => [p.lat, p.lon] as [number, number]));
    if (area.length >= 3) L.polygon(area as L.LatLngTuple[], { color, weight: 2, fillColor: color, fillOpacity: 0.15 }).addTo(map);
    points.forEach((p, i) => {
      L.circleMarker([p.lat, p.lon], { radius: i === 0 ? 8 : 6, color: '#ffffff', weight: 2, fillColor: color, fillOpacity: 1 })
        .bindTooltip(p.name.replace(/[<>&]/g, ''))
        .addTo(map);
    });
    if (latlngs.length === 1) map.setView(latlngs[0], 15); else map.fitBounds(L.latLngBounds(latlngs), { padding: [24, 24], maxZoom: 16 });
    return () => { map.remove(); };
  }, [points, color]);
  if (points.length === 0) return null;
  return <div ref={ref} className="w-full overflow-hidden rounded-lg border border-slate-200" style={{ height }} />;
}
