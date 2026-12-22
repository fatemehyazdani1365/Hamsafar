import { NextRequest, NextResponse } from 'next/server';
import { findUserByPhone, createSession } from '@/lib/store';
import { verifyOtp } from '@/lib/otp';
import { SESSION_COOKIE } from '@/lib/session';

export async function POST(req: NextRequest) {
  try {
    const { phone, code } = await req.json();
    if (!phone || !code) {
      return NextResponse.json({ error: 'شماره و کد لازم است' }, { status: 400 });
    }
    if (!verifyOtp(phone, code)) {
      return NextResponse.json({ error: 'کد تأیید اشتباه یا منقضی است' }, { status: 401 });
    }
    const user = await findUserByPhone(phone);
    if (!user) {
      return NextResponse.json({ error: 'کاربر یافت نشد' }, { status: 404 });
    }
    const token = await createSession(user.id);
    const res = NextResponse.json({ ok: true, user: { id: user.id, name: user.name, phone: user.phone } });
    res.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    });
    return res;
  } catch {
    return NextResponse.json({ error: 'خطای سرور' }, { status: 500 });
  }
}
