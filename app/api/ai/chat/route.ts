import { NextRequest, NextResponse } from 'next/server';
import ZAI from 'z-ai-web-dev-sdk';
import { currentUser } from '@/lib/session';
import { getTrip } from '@/lib/store';
import { computeBalances, computeTransfers } from '@/lib/settle';

export async function POST(req: NextRequest) {
  try {
    const user = await currentUser();
    if (!user) return NextResponse.json({ error: 'ابتدا وارد شوید' }, { status: 401 });

    const { message, tripId, history } = await req.json();
    if (!message?.trim()) {
      return NextResponse.json({ error: 'پیام خالی است' }, { status: 400 });
    }

    // ساخت زمینه سفر برای دستیار
    let context = 'کاربر هنوز سفری انتخاب نکرده است.';
    if (tripId) {
      const trip = await getTrip(tripId);
      if (trip && trip.members.some((m) => m.phone === user.phone)) {
        const balances = computeBalances(trip.members, trip.expenses);
        const transfers = computeTransfers(balances);
        const total = trip.expenses.reduce((s, e) => s + e.amount, 0);
        const expenseLines = trip.expenses
          .map((e) => {
            const payer = trip.members.find((m) => m.id === e.payerId)?.name || 'ناشناس';
            return `- ${e.description} | ${e.amount} تومان | پرداخت‌کننده: ${payer}`;
          })
          .join('\n');
        const balanceLines = balances
          .map((b) => `${b.name}: پرداخته ${b.paid} / سهم ${b.share} / تراز خالص ${b.net}`)
          .join('\n');
        const transferLines = transfers.length
          ? transfers.map((t) => `${t.fromName} به ${t.toName}: ${t.amount} تومان`).join('\n')
          : 'هیچ تسویه‌ای لازم نیست، همه برابرند.';
        context = `سفر «${trip.name}» از ${trip.from} به ${trip.to}.
اعضا: ${trip.members.map((m) => m.name).join('، ')}.
مجموع هزینه‌ها: ${total} تومان.
هزینه‌ها:
${expenseLines || 'هنوز هزینه‌ای ثبت نشده.'}
تراز هر نفر (مثبت یعنی باید دریافت کند، منفی یعنی باید بدهد):
${balanceLines}
پیشنهاد تسویه:
${transferLines}`;
      }
    }

    const systemPrompt = `تو «دستیار همسفر» هستی، دستیار هوشمند وبسایت «همسفر» برای تقسیم هزینه‌های سفر گروهی.
همیشه فارسی، صمیمی و کوتاه جواب بده. مبالغ به تومان هستند و در متن از اعداد فارسی استفاده کن.
اگر سؤال درباره هزینه‌ها یا بدهی‌ها باشد، از داده‌های واقعی زیر استفاده کن و دقیق حساب کن؛ اعداد را گرد نکن مگر لازم باشد.
اگر سؤال درباره سفر، جاده، مقصد یا برنامه باشد، کمک‌های کاربردی بده.
داده‌های سفر فعلی:
${context}`;

    const safeHistory = Array.isArray(history)
      ? history.slice(-8).filter((m: any) => m && typeof m.content === 'string' && m.content.length < 2000)
      : [];

    const zai = await ZAI.create();
    const completion = await zai.chat.completions.create({
      messages: [
        { role: 'assistant', content: systemPrompt },
        ...safeHistory.map((m: any) => ({ role: m.role === 'user' ? ('user' as const) : ('assistant' as const), content: m.content })),
        { role: 'user', content: message },
      ],
      thinking: { type: 'disabled' },
    });

    const reply = completion.choices[0]?.message?.content;
    if (!reply || !reply.trim()) {
      return NextResponse.json({ error: 'پاسخی دریافت نشد، دوباره تلاش کنید' }, { status: 502 });
    }
    return NextResponse.json({ reply });
  } catch (e: any) {
    const msg = String(e?.message || '');
    if (msg.includes('Configuration file not found')) {
      // نسخه آنلاین: کلید سرویس هوش مصنوعی همراه سایت ارسال نمی‌شود
      return NextResponse.json({
        reply: 'دستیار هوشمند در نسخه آنلاین موقتاً در دسترس نیست، ولی ثبت هزینه‌ها، اعضا و تسویه‌ها کاملاً کار می‌کنند. 🙏',
      });
    }
    console.error('ai chat error', e);
    return NextResponse.json({ error: 'خطای دستیار هوشمند' }, { status: 500 });
  }
}
