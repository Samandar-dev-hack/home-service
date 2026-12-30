import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';

export type MapPoint = { latitude: number; longitude: number };

export default function MapView({
  start,
  zoom,
  label,
  onMove,
}: {
  start: MapPoint;
  zoom: number;
  label: string;
  onMove: (point: MapPoint) => void;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const moveRef = useRef(onMove);
  moveRef.current = onMove;

  useEffect(() => {
    const box = boxRef.current;
    if (!box) {
      return;
    }
    const map = L.map(box, { zoomControl: true, attributionControl: true }).setView(
      [start.latitude, start.longitude],
      zoom,
    );
    map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    }).addTo(map);
    const report = () => {
      const center = map.getCenter();
      moveRef.current({ latitude: center.lat, longitude: center.lng });
    };
    map.on('moveend', report);
    const resize = window.setTimeout(() => map.invalidateSize(), 50);
    return () => {
      window.clearTimeout(resize);
      map.off('moveend', report);
      map.remove();
    };
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden rounded-[18px] border border-line">
      <div ref={boxRef} role="application" aria-label={label} className="h-full w-full" />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 z-[500] -translate-x-1/2 -translate-y-full text-brand drop-shadow-[0_6px_8px_rgba(11,27,63,0.45)]"
      >
        <svg width="40" height="40" viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7z" />
          <circle cx="12" cy="9" r="2.6" fill="white" />
        </svg>
      </span>
    </div>
  );
}
