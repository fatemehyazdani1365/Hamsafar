import { NextRequest, NextResponse } from 'next/server';
import { currentUser } from '@/lib/session';
import { listTripsForPhone, createTrip } from '@/lib/store';

export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'ابتدا وارد شوید' }, { status: 401 });
  const trips = await listTripsForPhone(user.phone);
  return NextResponse.json({ trips });
}

export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'ابتدا وارد شوید' }, { status: 401 });
  try {
    const body = await req.json();
    const { name, from, to, startDate, endDate } = body;
    if (!name?.trim() || !from?.trim() || !to?.trim()) {
      return NextResponse.json({ error: 'نام سفر، مبدأ و مقصد لازم است' }, { status: 400 });
    }
    const trip = await createTrip({
      name: name.trim(),
      from: from.trim(),
      to: to.trim(),
      startDate: startDate || '',
      endDate: endDate || '',
      owner: user,
    });
    return NextResponse.json({ ok: true, trip });
  } catch {
    return NextResponse.json({ error: 'خطای سرور' }, { status: 500 });
  }
}
