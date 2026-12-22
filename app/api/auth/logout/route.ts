import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { destroySession } from '@/lib/store';
import { SESSION_COOKIE } from '@/lib/session';

export async function POST(req: NextRequest) {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await destroySession(token);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, '', { path: '/', maxAge: 0 });
  return res;
}
