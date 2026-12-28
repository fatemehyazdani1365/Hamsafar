// ===== ژئوکدینگ نام شهر مقصد (Nominatim) با کش دیتابیس =====
// برای محاسبه ETA، مختصات شهر مقصد سفر پیدا می‌شود.
// اگر ژئوکدینگ در دسترس نباشد، UI اجازه می‌دهد مقصد به‌صورت دستی روی نقشه تنظیم شود.
import { getGeoCache, putGeoCache } from './store';

const UA = 'Hamsafar/1.0 (travel expense sharing app; course project)';

export interface DestCoords {
  lat: number;
  lng: number;
}

export async function geocodeCity(cityName: string): Promise<DestCoords | null> {
  const name = cityName.trim();
  if (!name) return null;
  const cached = await getGeoCache(name).catch(() => undefined);
  if (cached) return cached;
  try {
    const q = encodeURIComponent(`${name}, ایران`);
    const res = await fetch(`https://nominatim.openstreetmap.org/search?q=${q}&format=json&limit=1&accept-language=fa`, {
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const arr = (await res.json()) as { lat: string; lon: string }[];
    if (!Array.isArray(arr) || arr.length === 0) return null;
    const lat = Number(arr[0].lat);
    const lng = Number(arr[0].lon);
    if (!isFinite(lat) || !isFinite(lng)) return null;
    await putGeoCache(name, lat, lng).catch(() => {});
    return { lat, lng };
  } catch {
    return null;
  }
}
