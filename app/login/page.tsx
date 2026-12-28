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

  const validPhone = () => {
    const p = normalizeDigits(phone).replace(/\s/g, '');
    return /^09\d{9}$/.test(p) ? p : '';
  };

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

  const resendCode = async () => {
    setError('');
    const p = validPhone();
    if (!p) {
      setStep('phone');
      return;
    }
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
      setCode('');
    } catch {
      setError('ارتباط برقرار نشد');
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    setError('');
    const p = normalizeDigits(phone).replace(/\s/g, '');
    const c = normalizeDigits(code).replace(/\s/g, '');
    if (c.length < 4) return setError('کد تأیید را کامل وارد کن');
    setBusy(true);
    try {
      const res = await fetch('/api/auth/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: p, code: c }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(
          data.error
            ? `${data.error} — اگر مدتی از دریافت کد گذشته، «ارسال دوباره کد» را بزن.`
            : 'کد اشتباه است'
        );
        return;
      }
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
      <div className="auth-split">
        {/* پنل عکس طبیعت */}
        <div className="auth-photo">
          <img src="/images/login-forest.jpg" alt="جنگل مه‌آلود در نور صبح" />
          <div className="shade" />
          <div className="brand">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 12h4l2-5 4 10 2-5h6" />
            </svg>
            همسفر
          </div>
          <div className="quote">
            <h2>«جاده که بویی، حساب‌وکتابش با ما.»</h2>
            <p>امشب وارد شو، فردا جاده رو عکس کن؛ حساب سفر با ماست.</p>
          </div>
        </div>
        {/* فرم ورود */}
        <div className="auth-form-side">
        <div className="card auth-card">
          {step === 'phone' ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!busy) requestCode();
              }}
            >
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
              <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={busy}>
                {busy ? 'در حال ارسال...' : 'دریافت کد تأیید'}
              </button>
              <div className="demo-hint">
                نسخه دمو: پیامکی ارسال نمی‌شود؛ کد تأیید به‌صورت نمایشی به شما داده می‌شود.
              </div>
            </form>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!busy) verify();
              }}
            >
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
                <p style={{ color: 'var(--danger)', fontSize: '0.85rem', marginBottom: 14, lineHeight: 1.7 }}>{error}</p>
              )}
              <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={busy}>
                {busy ? 'در حال بررسی...' : 'تأیید و ورود'}
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ marginTop: 10, width: '100%' }}
                onClick={resendCode}
                disabled={busy}
              >
                ارسال دوباره کد
              </button>
              <div
                className="demo-hint"
                style={{ cursor: 'pointer' }}
                title="برای درج خودکار، روی کد کلیک کن"
                onClick={() => {
                  if (demoCode) {
                    setCode(demoCode);
                    setError('');
                  }
                }}
              >
                کد تأیید این نسخه دمو (برای درج، کلیک کن):{' '}
                <b style={{ fontSize: '1.05rem', textDecoration: 'underline' }}>{demoCode}</b>
                <br />
                <span style={{ fontSize: '0.75rem', opacity: 0.8 }}>کد تا ۱۰ دقیقه معتبر است.</span>
              </div>
              <button
                type="button"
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
            </form>
          )}
        </div>
        </div>
      </div>
    </>
  );
}
