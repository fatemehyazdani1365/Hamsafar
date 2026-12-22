import { NextRequest, NextResponse } from 'next/server';
import { currentUser } from '@/lib/session';
import { getTrip, addExpense, deleteExpense } from '@/lib/store';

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
    const { description, amount, payerId, participantIds, category, shares } = await req.json();
    const amt = Number(amount);
    if (!description?.trim() || !amt || amt <= 0) {
      return NextResponse.json({ error: 'شرح و مبلغ معتبر لازم است' }, { status: 400 });
    }
    if (!payerId || !Array.isArray(participantIds) || participantIds.length === 0) {
      return NextResponse.json({ error: 'پرداخت‌کننده و شریک‌ها را انتخاب کنید' }, { status: 400 });
    }

    // تقسیم نامساوی: سهم‌ها باید عدد نامنفی باشند و جمعشان با مبلغ هزینه برابر شود
    let finalShares: Record<string, number> | undefined;
    if (shares && typeof shares === 'object') {
      const validIds = new Set(participantIds as string[]);
      const entries = Object.entries(shares as Record<string, unknown>)
        .map(([k, v]) => [k, Number(v)] as [string, number])
        .filter(([k, v]) => validIds.has(k) && isFinite(v) && v >= 0);
      if (entries.length !== (participantIds as string[]).length) {
        return NextResponse.json({ error: 'برای همه شریک‌ها سهم وارد کن' }, { status: 400 });
      }
      const sum = entries.reduce((s, [, v]) => s + v, 0);
      if (Math.abs(sum - amt) > 0.01) {
        return NextResponse.json(
          { error: 'جمع سهم‌ها باید دقیقاً برابر مبلغ هزینه باشد' },
          { status: 400 }
        );
      }
      finalShares = Object.fromEntries(entries);
    }

    const ok = await addExpense(id, {
      description: description.trim(),
      amount: Math.round(amt),
      payerId,
      participantIds,
      category: category || 'other',
      shares: finalShares,
    });
    return NextResponse.json({ ok });
  } catch {
    return NextResponse.json({ error: 'خطای سرور' }, { status: 500 });
  }
}

export async function DELETE(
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

  const expenseId = req.nextUrl.searchParams.get('expenseId');
  if (!expenseId) return NextResponse.json({ error: 'شناسه هزینه لازم است' }, { status: 400 });
  const ok = await deleteExpense(id, expenseId);
  return NextResponse.json({ ok });
}
