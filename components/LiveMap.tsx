'use client';

import { useEffect, useRef, useState } from 'react';
import 'leaflet/dist/leaflet.css';
import { avatarColor, faNum } from '@/lib/format';

export interface LocEntry {
  memberId: string;
  name: string;
  phone: string;
  point: { lat: number; lng: number; accuracy?: number; ts: string };
}

interface Props {
  tripId: string;
  myPhone?: string;
}

// فاصله زمانی به فارسی
function ago(iso: string): string {
  const s = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${faNum(s)} ثانیه پیش`;
  if (s < 3600) return `${faNum(Math.floor(s / 60))} دقیقه پیش`;
  return `${faNum(Math.floor(s / 3600))} ساعت پیش`;
}

export default function LiveMap({ tripId, myPhone }: Props) {
  const mapEl = useRef<HTMLDivElement>(null);
  const LRef = useRef<any>(null);
  const mapRef = useRef<any>(null);
  const markersRef = useRef<Record<string, any>>({});
  const fittedRef = useRef(false);

  const [locations, setLocations] = useState<LocEntry[]>([]);
  const [sharing, setSharing] = useState<boolean | null>(null); // null = درخواست مجوز
  const [shareError, setShareError] = useState('');

  // ===== دریافت موقعیت اعضا (هر ۵ ثانیه) =====
  useEffect(() => {
    let stop = false;
    const poll = () =>
      fetch(`/api/trips/${tripId}/location`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (!stop && d?.locations) setLocations(d.locations);
        })
        .catch(() => {});
    poll();
    const t = setInterval(poll, 5000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [tripId]);

  // ===== ارسال موقعیت خودم =====
  useEffect(() => {
    if (!('geolocation' in navigator)) {
      setSharing(false);
      setShareError('مرورگر شما موقعیت‌یابی را پشتیبانی نمی‌کند');
      return;
    }
    let lastSent = 0;
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        const now = Date.now();
        if (now - lastSent < 10000) return; // حداکثر هر ۱۰ ثانیه
        lastSent = now;
        setSharing(true);
        setShareError('');
        fetch(`/api/trips/${tripId}/location`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
          }),
        }).catch(() => {});
      },
      (err) => {
        setSharing(false);
        setShareError(
          err.code === err.PERMISSION_DENIED
            ? 'دسترسی به موقعیت رد شد — از تنظیمات مرورگر اجازه بده'
            : 'موقعیت در دسترس نیست'
        );
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [tripId]);

  // ===== ساخت نقشه =====
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = (await import('leaflet')).default;
      if (cancelled || !mapEl.current || mapRef.current) return;
      LRef.current = L;
      const map = L.map(mapEl.current, {
        center: [35.7, 51.4], // تهران
        zoom: 6,
        zoomControl: true,
        attributionControl: true,
      });
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);
      mapRef.current = map;
      // اصلاح اندازه بعد از مونت شدن
      setTimeout(() => map.invalidateSize(), 200);
    })();
    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markersRef.current = {};
      }
    };
  }, []);

  // ===== به‌روزرسانی نشانگرها =====
  useEffect(() => {
    const L = LRef.current;
    const map = mapRef.current;
    if (!L || !map) return;

    const seen = new Set<string>();
    for (const loc of locations) {
      seen.add(loc.memberId);
      const color = avatarColor(loc.memberId);
      const isMe = myPhone && loc.phone === myPhone;
      const displayName = isMe ? `${loc.name} (تو)` : loc.name;
      const html = `
        <div class="live-marker" style="--mk:${color}">
          <div class="live-marker-dot"></div>
          <div class="live-marker-label">${displayName}</div>
        </div>`;
      let marker = markersRef.current[loc.memberId];
      if (!marker) {
        marker = L.marker([loc.point.lat, loc.point.lng], {
          icon: L.divIcon({
            className: 'live-marker-wrap',
            html,
            iconSize: [0, 0],
          }),
          title: loc.name,
        }).addTo(map);
        markersRef.current[loc.memberId] = marker;
      } else {
        marker.setLatLng([loc.point.lat, loc.point.lng]);
        const el = marker.getElement()?.querySelector('.live-marker-label');
        if (el) el.textContent = isMe ? `${loc.name} (تو)` : loc.name;
      }
    }
    // حذف نشانگرهای قدیمی
    for (const [id, marker] of Object.entries(markersRef.current)) {
      if (!seen.has(id)) {
        marker.remove();
        delete markersRef.current[id];
      }
    }
    // نمایش همه روی نقشه (فقط بار اول)
    if (!fittedRef.current && locations.length > 0) {
      fittedRef.current = true;
      map.fitBounds(
        locations.map((l) => [l.point.lat, l.point.lng] as [number, number]),
        { padding: [60, 60] }
      );
    }
  }, [locations, myPhone]);

  const meCount = locations.length;

  return (
    <div className="livemap">
      <div className="livemap-head">
        <div className="livemap-status">
          <span className={`live-dot ${sharing ? 'on' : 'off'}`} />
          {sharing === null
            ? 'در حال دریافت مجوز موقعیت…'
            : sharing
              ? 'موقعیت تو با اعضای گروه به اشتراک گذاشته می‌شود'
              : 'اشتراک‌گذاری موقعیت غیرفعال است'}
          {sharing === false && shareError && <span className="live-err"> — {shareError}</span>}
        </div>
        <div className="livemap-chips">
          {locations.map((l) => (
            <span className="live-chip" key={l.memberId} style={{ '--ch': avatarColor(l.memberId) } as React.CSSProperties}>
              <i className="live-chip-i">{l.name.charAt(0)}</i>
              {myPhone && l.phone === myPhone ? `${l.name} (تو)` : l.name}
              <small>{ago(l.point.ts)}</small>
            </span>
          ))}
          {meCount === 0 && <span className="live-chip-none">هنوز کسی موقعیت نفرستاده</span>}
        </div>
      </div>
      <div className="livemap-box" ref={mapEl} dir="ltr" />
    </div>
  );
}
