import { lazy, Suspense, useRef, useState } from 'react';
import { useT } from '../i18n/LanguageProvider';
import { Button } from './Button';
import { Dialog } from './Dialog';
import type { MapPoint } from './MapView';
import { Loading } from './QueryState';

const MapView = lazy(() => import('./MapView'));

export const TASHKENT: MapPoint = { latitude: 41.2995, longitude: 69.2401 };

export function MapPicker({
  start,
  onPick,
  onClose,
}: {
  start: MapPoint | null;
  onPick: (point: MapPoint) => void;
  onClose: () => void;
}) {
  const t = useT();
  const first = start ?? TASHKENT;
  const [point, setPoint] = useState<MapPoint>(first);
  const confirmRef = useRef<HTMLButtonElement>(null);

  return (
    <Dialog title={t.order.mapTitle} busy={false} onClose={onClose} initialFocus={confirmRef}>
      <p className="m-0 text-sm leading-snug text-muted">{t.order.mapHint}</p>
      <div className="h-[min(56vh,420px)] w-full">
        <Suspense fallback={<Loading />}>
          <MapView start={first} zoom={start ? 17 : 12} label={t.order.mapTitle} onMove={setPoint} />
        </Suspense>
      </div>
      <div className="grid grid-cols-[auto_1fr] gap-3">
        <Button variant="outline" onClick={onClose}>
          {t.order.mapCancel}
        </Button>
        <Button ref={confirmRef} variant="primary" onClick={() => onPick(point)}>
          {t.order.mapConfirm}
        </Button>
      </div>
    </Dialog>
  );
}
