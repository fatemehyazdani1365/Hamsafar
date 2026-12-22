import { NextRequest, NextResponse } from 'next/server';
import { currentUser } from '@/lib/session';
import { getTrip, addMember } from '@/lib/store';

export async function POST(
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

  try {
    const { name, phone } = await req.json();
    if (!name?.trim() || !phone || phone.trim().length < 10) {
      return NextResponse.json({ error: 'نام و شماره عضو جدید لازم است' }, { status: 400 });
    }
    const member = await addMember(id, name.trim(), phone.trim());
    return NextResponse.json({ ok: true, member });
  } catch {
    return NextResponse.json({ error: 'خطای سرور' }, { status: 500 });
  }
}
