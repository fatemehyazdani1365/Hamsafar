'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Navbar from '@/components/Navbar';
import { normalizeDigits } from '@/lib/format';

export default function LoginPage() {
  const router = useRouter();
  const [step, setStep] = useState<'phone' | 'code'>('phone');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [demoCode, setDemoCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const requestCode = async () => {
    setError('');
    const p = normalizeDigits(phone).replace(/\s/g, '');
    if (!name.trim()) return setError('نامت را وارد کن');
    if (p.length < 10 || !/^09\d{9}$/.test(p))
      return setError('شماره موبایل معتبر وارد کن (مثل ۰۹۱۲...)');
    setBusy(true);
    try {
      const res = await fetch('/api/auth/request-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), phone: p }),
      });
      const data = await res.json();
      if (!res.ok) return setError(data.error || 'خطایی پیش آمد');
      setDemoCode(data.demoCode);
      setStep('code');
    } catch {
      setError('ارتباط برقرار نشد');
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    setError('');
    const p = normalizeDigits(phone).replace(/\s/g, '');
    const c = normalizeDigits(code).trim();
    if (c.length < 4) return setError('کد تأیید را کامل وارد کن');
    setBusy(true);
    try {
      const res = await fetch('/api/auth/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: p, code: c }),
      });
      const data = await res.json();
      if (!res.ok) return setError(data.error || 'کد اشتباه است');
      router.push('/trips');
    } catch {
      setError('ارتباط برقرار نشد');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Navbar />
      <div className="auth-wrap">
        <div className="card auth-card">
          {step === 'phone' ? (
            <>
              <h1>ورود به همسفر</h1>
              <p className="auth-sub">با نام و شماره موبایلت وارد شو؛ در چند ثانیه داخل می‌شی.</p>
              <div className="field">
                <label>نام و نام خانوادگی</label>
                <input
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثلاً علی رضایی"
                />
              </div>
              <div className="field">
                <label>شماره موبایل</label>
                <input
                  className="input"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="۰۹۱۲۳۴۵۶۷۸۹"
                  inputMode="tel"
                  style={{ direction: 'ltr', textAlign: 'left' }}
                />
              </div>
              {error && (
                <p style={{ color: 'var(--danger)', fontSize: '0.85rem', marginBottom: 14 }}>{error}</p>
              )}
              <button className="btn btn-primary" style={{ width: '100%' }} onClick={requestCode} disabled={busy}>
                {busy ? 'در حال ارسال...' : 'دریافت کد تأیید'}
              </button>
              <div className="demo-hint">
                نسخه دمو: پیامکی ارسال نمی‌شود؛ کد تأیید به‌صورت نمایشی به شما داده می‌شود.
              </div>
            </>
          ) : (
            <>
              <h1>کد تأیید را وارد کن</h1>
              <p className="auth-sub">کد ۵ رقمی برای شماره {phone} ارسال شد.</p>
              <div className="field">
                <label>کد تأیید</label>
                <input
                  className="input"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="۵ رقمی"
                  inputMode="numeric"
                  style={{ direction: 'ltr', textAlign: 'center', letterSpacing: 8, fontSize: '1.2rem' }}
                  autoFocus
                />
              </div>
              {error && (
                <p style={{ color: 'var(--danger)', fontSize: '0.85rem', marginBottom: 14 }}>{error}</p>
              )}
              <button className="btn btn-primary" style={{ width: '100%' }} onClick={verify} disabled={busy}>
                {busy ? 'در حال بررسی...' : 'تأیید و ورود'}
              </button>
              <div className="demo-hint">
                کد تأیید این نسخه دمو: <b style={{ fontSize: '1.05rem' }}>{demoCode}</b>
              </div>
              <button
                className="btn btn-ghost btn-sm"
                style={{ marginTop: 14, width: '100%' }}
                onClick={() => {
                  setStep('phone');
                  setCode('');
                  setError('');
                }}
              >
                تغییر شماره
              </button>
            </>
          )}
        </div>
      </div>
    </>
  );
}
