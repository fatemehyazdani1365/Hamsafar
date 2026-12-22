import { NextRequest, NextResponse } from 'next/server';
import { currentUser } from '@/lib/session';
import { getTrip, reportLocation, listLocations } from '@/lib/store';

// POST — گزارش موقعیت خود کاربر
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'ابتدا وارد شوید' }, { status: 401 });
  const { id } = await params;
  const trip = await getTrip(id);
  if (!trip) return NextResponse.json({ error: 'سفر یافت نشد' }, { status: 404 });
  if (!trip.members.some((m) => m.phone === user.phone)) {
    return NextResponse.json({ error: 'به این سفر دسترسی ندارید' }, { status: 403 });
  }

  try {
    const { lat, lng, accuracy } = await req.json();
    if (typeof lat !== 'number' || typeof lng !== 'number' || !isFinite(lat) || !isFinite(lng) ||
        lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return NextResponse.json({ error: 'مختصات نامعتبر' }, { status: 400 });
    }
    const point = {
      lat,
      lng,
      accuracy: typeof accuracy === 'number' && accuracy >= 0 ? accuracy : undefined,
      ts: new Date().toISOString(),
    };
    const ok = await reportLocation(id, user.phone, point);
    if (!ok) return NextResponse.json({ error: 'عضو سفر پیدا نشد' }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'خطای سرور' }, { status: 500 });
  }
}

// GET — موقعیت آخر همه اعضا
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'ابتدا وارد شوید' }, { status: 401 });
  const { id } = await params;
  const trip = await getTrip(id);
  if (!trip) return NextResponse.json({ error: 'سفر یافت نشد' }, { status: 404 });
  if (!trip.members.some((m) => m.phone === user.phone)) {
    return NextResponse.json({ error: 'به این سفر دسترسی ندارید' }, { status: 403 });
  }
  const locations = await listLocations(id);
  return NextResponse.json({ locations });
}
