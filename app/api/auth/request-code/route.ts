import { NextRequest, NextResponse } from 'next/server';
import { findUserByPhone, createUser } from '@/lib/store';
import { issueOtp } from '@/lib/otp';

export async function POST(req: NextRequest) {
  try {
    const { name, phone } = await req.json();
    if (!phone || typeof phone !== 'string' || phone.trim().length < 10) {
      return NextResponse.json({ error: 'شماره موبایل معتبر وارد کنید' }, { status: 400 });
    }
    let user = await findUserByPhone(phone);
    if (!user) {
      if (!name || !name.trim()) {
        return NextResponse.json({ error: 'نام را وارد کنید' }, { status: 400 });
      }
      user = await createUser(name.trim(), phone.trim());
    }
    const code = issueOtp(phone);
    // نسخه دمو: کد به کلاینت برگردانده می‌شود تا بدون پیامک واقعی جریان کامل طی شود
    return NextResponse.json({ ok: true, demoCode: code });
  } catch {
    return NextResponse.json({ error: 'خطای سرور' }, { status: 500 });
  }
}
