import { useEffect } from 'react';
import { MapContainer, Marker, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { CollectionPoint } from '@/lib/types';

const icon = (active: boolean, selected: boolean) => L.divIcon({
  className: '',
  iconSize: [34, 34],
  iconAnchor: [17, 34],
  html: `<div style="width:34px;height:34px;display:flex;align-items:center;justify-content:center;">
    <div style="width:${selected ? 30 : 24}px;height:${selected ? 30 : 24}px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);
      background:${active ? '#17352A' : '#9AA39D'};border:3px solid ${selected ? '#C2EA6A' : '#FFFFFF'};box-shadow:0 2px 8px rgba(23,53,42,.35)"></div></div>`
});

function FitBounds({ points, selected }: { points: CollectionPoint[]; selected?: string | null }) {
  const map = useMap();
  useEffect(() => {
    const sel = points.find((p) => p.id === selected);
    if (sel) { map.flyTo([sel.latitude, sel.longitude], Math.max(map.getZoom(), 17), { duration: 0.6 }); return; }
    if (points.length) map.fitBounds(L.latLngBounds(points.map((p) => [p.latitude, p.longitude] as [number, number])).pad(0.35));
  }, [points, selected, map]);
  return null;
}

export default function PointsMap({ points, selected, onSelect, height = 420, interactive = true }: {
  points: CollectionPoint[]; selected?: string | null; onSelect?: (id: string) => void; height?: number | string; interactive?: boolean;
}) {
  const center: [number, number] = points.length ? [points[0].latitude, points[0].longitude] : [18.4723, -69.9147];
  return (
    <div className="overflow-hidden rounded-card border border-line" style={{ height }}>
      <MapContainer center={center} zoom={17} scrollWheelZoom={interactive} dragging={interactive} zoomControl={interactive}
        style={{ height: '100%', width: '100%' }} attributionControl>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>'
          url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
        />
        {points.map((p) => (
          <Marker key={p.id} position={[p.latitude, p.longitude]} icon={icon(p.status === 'activo', p.id === selected)}
            title={p.name} eventHandlers={{ click: () => onSelect?.(p.id) }} keyboard />
        ))}
        <FitBounds points={points} selected={selected} />
      </MapContainer>
    </div>
  );
}
