'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Navbar from '@/components/Navbar';
import ChatWidget from '@/components/ChatWidget';
import { RouteIcon } from '@/components/icons';
import { toman, faDate } from '@/lib/format';
import type { Trip } from '@/lib/types';

export default function TripsPage() {
  const router = useRouter();
  const [trips, setTrips] = useState<Trip[] | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ name: '', from: '', to: '', startDate: '', endDate: '' });

  // بارگذاری سفرها
  useEffect(() => {
    fetch('/api/trips')
      .then(async (r) => {
        if (r.status === 401) {
          router.push('/login');
          return null;
        }
        return (await r.json()).trips;
      })
      .then((t) => t && setTrips(t))
      .catch(() => setTrips([]));
  }, [router]);

  const createTrip = async () => {
    setError('');
    if (!form.name.trim() || !form.from.trim() || !form.to.trim()) {
      return setError('نام سفر، مبدأ و مقصد لازم است');
    }
    setBusy(true);
    try {
      const res = await fetch('/api/trips', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) return setError(data.error || 'خطایی پیش آمد');
      setShowForm(false);
      router.push(`/trips/${data.trip.id}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Navbar />
      <main className="container">
        <div className="page-head">
          <h1>سفرهای من</h1>
          <button className="btn btn-primary" onClick={() => setShowForm((s) => !s)}>
            {showForm ? 'بستن' : '+ سفر جدید'}
          </button>
        </div>

        {showForm && (
          <div className="card" style={{ marginBottom: 28 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14 }}>
              <div className="field">
                <label>نام سفر</label>
                <input className="input" value={form.name} placeholder="مثلاً سفر شمال" onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="field">
                <label>مبدأ</label>
                <input className="input" value={form.from} placeholder="تهران" onChange={(e) => setForm({ ...form, from: e.target.value })} />
              </div>
              <div className="field">
                <label>مقصد</label>
                <input className="input" value={form.to} placeholder="رشت" onChange={(e) => setForm({ ...form, to: e.target.value })} />
              </div>
              <div className="field">
                <label>تاریخ شروع</label>
                <input className="input" type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
              </div>
              <div className="field">
                <label>تاریخ پایان</label>
                <input className="input" type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
              </div>
            </div>
            {error && <p style={{ color: 'var(--danger)', fontSize: '0.85rem', marginBottom: 12 }}>{error}</p>}
            <button className="btn btn-primary" onClick={createTrip} disabled={busy}>
              {busy ? 'در حال ساخت...' : 'ساخت سفر'}
            </button>
          </div>
        )}

        {trips === null ? (
          <p style={{ color: 'var(--text-2)', padding: '40px 0' }}>در حال بارگذاری...</p>
        ) : trips.length === 0 ? (
          <div className="empty-state">
            <h3 style={{ marginBottom: 8, color: 'var(--text)' }}>هنوز سفری نساختی</h3>
            <p>اولین سفر گروهی‌ات را بساز و سهم را خودکار حساب کن.</p>
          </div>
        ) : (
          <div className="trips-grid">
            {trips.map((t) => {
              const total = t.expenses.reduce((s, e) => s + e.amount, 0);
              return (
                <div key={t.id} className="trip-card" onClick={() => router.push(`/trips/${t.id}`)}>
                  <div className="trip-route">
                    <RouteIcon className="r" />
                    {t.from} ← {t.to}
                  </div>
                  <div className="trip-meta">
                    <span>{t.name}</span>
                    {(t.startDate || t.endDate) && <span>{faDate(t.startDate)}{t.endDate && t.startDate ? ' تا ' : ''}{t.endDate ? faDate(t.endDate) : ''}</span>}
                  </div>
                  <div className="trip-meta" style={{ marginTop: 6 }}>
                    <span>{new Intl.NumberFormat('fa-IR').format(t.members.length)} عضو</span>
                    <span>{new Intl.NumberFormat('fa-IR').format(t.expenses.length)} هزینه</span>
                  </div>
                  <div className="trip-total">
                    <span style={{ color: 'var(--text-2)', fontSize: '0.85rem' }}>مجموع هزینه‌ها</span>
                    <span className="val">{toman(total)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
      <ChatWidget />
    </>
  );
}
