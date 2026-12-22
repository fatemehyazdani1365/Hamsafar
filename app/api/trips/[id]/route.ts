import { NextRequest, NextResponse } from 'next/server';
import { currentUser } from '@/lib/session';
import { getTrip } from '@/lib/store';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'ابتدا وارد شوید' }, { status: 401 });
  const { id } = await params;
  const trip = await getTrip(id);
  if (!trip) return NextResponse.json({ error: 'سفر یافت نشد' }, { status: 404 });
  const isMember = trip.members.some((m) => m.phone === user.phone);
  if (!isMember) return NextResponse.json({ error: 'به این سفر دسترسی ندارید' }, { status: 403 });
  return NextResponse.json({ trip });
}
