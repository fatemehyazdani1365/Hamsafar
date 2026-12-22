'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Navbar from '@/components/Navbar';
import ChatWidget from '@/components/ChatWidget';
import LiveMap from '@/components/LiveMap';
import { CategoryIcon, TrashIcon, catColor, catLabel, RouteIcon, UsersIcon, MapPinIcon } from '@/components/icons';
import { toman, faNum, faDate, avatarColor, normalizeDigits } from '@/lib/format';
import { computeBalances, computeTransfers } from '@/lib/settle';
import { CATEGORIES, type Trip } from '@/lib/types';

type Tab = 'map' | 'expenses' | 'members' | 'settle';

export default function TripPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const tripId = params.id;

  const [trip, setTrip] = useState<Trip | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [tab, setTab] = useState<Tab>('expenses');

  // فرم هزینه
  const [exp, setExp] = useState({ description: '', amount: '', category: 'food', payerId: '' });
  const [participants, setParticipants] = useState<string[]>([]);
  const [splitMode, setSplitMode] = useState<'equal' | 'unequal'>('equal');
  const [shareValues, setShareValues] = useState<Record<string, string>>({});
  const [expError, setExpError] = useState('');
  const [expBusy, setExpBusy] = useState(false);

  // فرم عضو
  const [mem, setMem] = useState({ name: '', phone: '' });
  const [memError, setMemError] = useState('');

  // شماره خود کاربر (برای مپ زنده)
  const [myPhone, setMyPhone] = useState<string | undefined>(undefined);

  const loadTrip = () =>
    fetch(`/api/trips/${tripId}`)
      .then(async (r) => {
        if (r.status === 404 || r.status === 403) {
          setNotFound(true);
          return null;
        }
        return (await r.json()).trip;
      })
      .then((t) => {
        if (!t) return;
        setTrip(t);
        setParticipants((prev) => (prev.length ? prev : t.members.map((m: { id: string }) => m.id)));
        setExp((e) => ({ ...e, payerId: e.payerId || t.members[0]?.id || '' }));
      })
      .catch(() => setNotFound(true));

  useEffect(() => {
    if (tripId) loadTrip();
    fetch('/api/me')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d?.user?.phone) setMyPhone(d.user.phone); })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tripId]);

  const balances = useMemo(
    () => (trip ? computeBalances(trip.members, trip.expenses) : []),
    [trip]
  );
  const transfers = useMemo(() => computeTransfers(balances), [balances]);

  const total = trip?.expenses.reduce((s, e) => s + e.amount, 0) ?? 0;
  const perPerson = trip && trip.members.length ? Math.round(total / trip.members.length) : 0;

  const parseNum = (s: string) => Number(normalizeDigits(String(s || '')).replace(/[,،\s]/g, '')) || 0;

  // تقسیم مساوی مبلغ بین شریک‌های انتخابی به عنوان نقطه شروع تقسیم نامساوی
  const distributeEqually = () => {
    const amount = parseNum(exp.amount);
    if (!amount || participants.length === 0) return;
    const per = amount / participants.length;
    const vals: Record<string, string> = {};
    participants.forEach((p) => { vals[p] = String(per); });
    setShareValues(vals);
  };

  // جمع سهم‌های واردشده در حالت نامساوی
  const sharesSum = participants.reduce((s, p) => s + parseNum(shareValues[p] ?? ''), 0);
  const amountNum = parseNum(exp.amount);

  const addExpense = async () => {
    setExpError('');
    const amount = Number(normalizeDigits(exp.amount).replace(/[,،\s]/g, ''));
    if (!exp.description.trim()) return setExpError('شرح هزینه را بنویس');
    if (!amount || amount <= 0) return setExpError('مبلغ معتبر وارد کن');
    if (!exp.payerId) return setExpError('پرداخت‌کننده را انتخاب کن');
    if (participants.length === 0) return setExpError('حداقل یک شریک انتخاب کن');

    // در حالت نامساوی، جمع سهم‌ها باید دقیقاً برابر مبلغ باشد
    let shares: Record<string, number> | undefined;
    if (splitMode === 'unequal') {
      shares = {};
      for (const p of participants) shares[p] = parseNum(shareValues[p] ?? '');
      const sum = Object.values(shares).reduce((s, v) => s + v, 0);
      if (Math.abs(sum - amount) > 0.01) {
        return setExpError('جمع سهم‌ها باید دقیقاً برابر مبلغ هزینه باشد');
      }
    }

    setExpBusy(true);
    try {
      const res = await fetch(`/api/trips/${tripId}/expenses`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: exp.description,
          amount,
          payerId: exp.payerId,
          participantIds: participants,
          category: exp.category,
          shares,
        }),
      });
      const data = await res.json();
      if (!res.ok) return setExpError(data.error || 'خطا در ثبت');
      setExp({ ...exp, description: '', amount: '' });
      setShareValues({});
      loadTrip();
    } finally {
      setExpBusy(false);
    }
  };

  const removeExpense = async (expenseId: string) => {
    await fetch(`/api/trips/${tripId}/expenses?expenseId=${expenseId}`, { method: 'DELETE' });
    loadTrip();
  };

  const addMember = async () => {
    setMemError('');
    const p = normalizeDigits(mem.phone).replace(/\s/g, '');
    if (!mem.name.trim()) return setMemError('نام عضو را بنویس');
    if (!/^09\d{9}$/.test(p)) return setMemError('شماره موبایل معتبر وارد کن');
    const res = await fetch(`/api/trips/${tripId}/members`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: mem.name.trim(), phone: p }),
    });
    const data = await res.json();
    if (!res.ok) return setMemError(data.error || 'خطا در افزودن عضو');
    setMem({ name: '', phone: '' });
    loadTrip();
  };

  if (notFound) {
    return (
      <>
        <Navbar />
        <main className="container">
          <div className="empty-state" style={{ marginTop: 60 }}>
            <h3 style={{ color: 'var(--text)' }}>این سفر پیدا نشد یا به آن دسترسی نداری</h3>
            <p>
              <a href="/trips" style={{ color: 'var(--accent)' }}>
                بازگشت به سفرهای من
              </a>
            </p>
          </div>
        </main>
      </>
    );
  }

  if (!trip) {
    return (
      <>
        <Navbar />
        <main className="container">
          <p style={{ color: 'var(--text-2)', padding: '60px 0' }}>در حال بارگذاری سفر...</p>
        </main>
      </>
    );
  }

  const memberById = (id: string) => trip.members.find((m) => m.id === id);

  return (
    <>
      <Navbar />
      <main className="container" style={{ paddingBottom: 40 }}>
        {/* ===== Trip hero ===== */}
        <div className="trip-hero">
          <div className="trip-hero-top">
            <div>
              <h1>{trip.name}</h1>
              <div className="trip-dates" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <RouteIcon className="r" />
                <b style={{ color: 'var(--text)' }}>
                  {trip.from} ← {trip.to}
                </b>
                {(trip.startDate || trip.endDate) && (
                  <span>
                    {faDate(trip.startDate)}
                    {trip.startDate && trip.endDate ? ' تا ' : ''}
                    {trip.endDate ? faDate(trip.endDate) : ''}
                  </span>
                )}
              </div>
            </div>
            <a href="/trips" className="btn btn-sm">
              همه سفرها
            </a>
          </div>
          <div className="stats-row">
            <div className="stat-chip">
              <div className="label">مجموع هزینه‌ها</div>
              <div className="value" style={{ background: 'var(--accent-grad)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>
                {toman(total)}
              </div>
            </div>
            <div className="stat-chip">
              <div className="label">سرمایه هر نفر</div>
              <div className="value">{toman(perPerson)}</div>
            </div>
            <div className="stat-chip">
              <div className="label">تعداد هزینه‌ها</div>
              <div className="value">{faNum(trip.expenses.length)}</div>
            </div>
            <div className="stat-chip">
              <div className="label">اعضای گروه</div>
              <div className="value" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {faNum(trip.members.length)}
                <UsersIcon className="sh" />
              </div>
            </div>
          </div>
        </div>

        {/* ===== Tabs ===== */}
        <div className="tabs">
          <button className={`tab ${tab === 'map' ? 'active' : ''}`} onClick={() => setTab('map')}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <MapPinIcon className="sh" />
              مپ زنده
            </span>
          </button>
          <button className={`tab ${tab === 'expenses' ? 'active' : ''}`} onClick={() => setTab('expenses')}>
            هزینه‌ها
          </button>
          <button className={`tab ${tab === 'members' ? 'active' : ''}`} onClick={() => setTab('members')}>
            اعضا
          </button>
          <button className={`tab ${tab === 'settle' ? 'active' : ''}`} onClick={() => setTab('settle')}>
            سهم و تسویه
          </button>
        </div>

        {/* ===== Live map tab ===== */}
        {tab === 'map' && (
          <div className="card" style={{ padding: 20 }}>
            <LiveMap tripId={tripId} myPhone={myPhone} />
          </div>
        )}

        {/* ===== Expenses tab ===== */}
        {tab === 'expenses' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(300px, 380px) 1fr', gap: 24, alignItems: 'start' }}>
            {/* فرم ثبت هزینه */}
            <div className="card" style={{ position: 'sticky', top: 84 }}>
              <h3 style={{ marginBottom: 18 }}>ثبت هزینه جدید</h3>
              <div className="field">
                <label>شرح هزینه</label>
                <input
                  className="input"
                  value={exp.description}
                  placeholder="مثلاً ناهار رستوران جاده"
                  onChange={(e) => setExp({ ...exp, description: e.target.value })}
                />
              </div>
              <div className="field">
                <label>مبلغ (تومان)</label>
                <input
                  className="input"
                  value={exp.amount}
                  placeholder="مثلاً ۲۵۰۰۰۰"
                  inputMode="numeric"
                  style={{ direction: 'ltr', textAlign: 'left' }}
                  onChange={(e) => setExp({ ...exp, amount: e.target.value })}
                />
              </div>
              <div className="field">
                <label>دسته‌بندی</label>
                <select className="select" value={exp.category} onChange={(e) => setExp({ ...exp, category: e.target.value })}>
                  {Object.entries(CATEGORIES).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>پرداخت‌کننده</label>
                <select className="select" value={exp.payerId} onChange={(e) => setExp({ ...exp, payerId: e.target.value })}>
                  {trip.members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>بین این افراد تقسیم شود</label>
                <div className="people-chips">
                  {trip.members.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      className={`person-chip ${participants.includes(m.id) ? 'on' : ''}`}
                      onClick={() =>
                        setParticipants((prev) =>
                          prev.includes(m.id) ? prev.filter((p) => p !== m.id) : [...prev, m.id]
                        )
                      }
                    >
                      {m.name}
                    </button>
                  ))}
                </div>
              </div>
              {/* روش تقسیم: برابر یا نامساوی */}
              <div className="field">
                <label>روش تقسیم</label>
                <div className="people-chips">
                  <button
                    type="button"
                    className={`person-chip ${splitMode === 'equal' ? 'on' : ''}`}
                    onClick={() => setSplitMode('equal')}
                  >
                    برابر
                  </button>
                  <button
                    type="button"
                    className={`person-chip ${splitMode === 'unequal' ? 'on' : ''}`}
                    onClick={() => {
                      setSplitMode('unequal');
                      if (participants.length && amountNum > 0 && !participants.some((p) => shareValues[p])) {
                        distributeEqually();
                      }
                    }}
                  >
                    نامساوی
                  </button>
                </div>
              </div>

              {splitMode === 'equal' ? (
                participants.length > 0 && amountNum > 0 && (
                  <p className="share-hint">سهم هر نفر: {toman(amountNum / participants.length)}</p>
                )
              ) : (
                <div className="field">
                  <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>سهم هر نفر (تومان)</span>
                    <button type="button" className="mini-link" onClick={distributeEqually}>
                      توزیع مساوی
                    </button>
                  </label>
                  {participants.length === 0 ? (
                    <p className="share-hint">اول شریک‌ها را انتخاب کن</p>
                  ) : (
                    <div className="share-list">
                      {participants.map((pid) => (
                        <div className="share-row" key={pid}>
                          <div className="avatar avatar-sm" style={{ background: avatarColor(pid) }}>
                            {(memberById(pid)?.name || '؟').charAt(0)}
                          </div>
                          <span className="share-name">{memberById(pid)?.name || '؟'}</span>
                          <input
                            className="input"
                            style={{ direction: 'ltr', textAlign: 'left' }}
                            inputMode="numeric"
                            value={shareValues[pid] ?? ''}
                            placeholder="۰"
                            onChange={(e) =>
                              setShareValues((prev) => ({ ...prev, [pid]: e.target.value }))
                            }
                          />
                        </div>
                      ))}
                      {amountNum > 0 && (
                        <p
                          className="share-hint"
                          style={{
                            color: Math.abs(sharesSum - amountNum) <= 0.01 ? 'var(--success)' : 'var(--danger)',
                          }}
                        >
                          جمع سهم‌ها: {toman(sharesSum)} از {toman(amountNum)}
                          {Math.abs(sharesSum - amountNum) > 0.01 && (
                            <> · اختلاف: {toman(Math.round(Math.abs(sharesSum - amountNum)))}</>
                          )}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
              {expError && <p style={{ color: 'var(--danger)', fontSize: '0.85rem', marginBottom: 12 }}>{expError}</p>}
              <button className="btn btn-primary" style={{ width: '100%' }} onClick={addExpense} disabled={expBusy}>
                {expBusy ? 'در حال ثبت...' : 'ثبت هزینه'}
              </button>
            </div>

            {/* لیست هزینه‌ها */}
            <div>
              {trip.expenses.length === 0 ? (
                <div className="empty-state" style={{ padding: '40px 20px' }}>
                  <p>هنوز هزینه‌ای ثبت نشده — اولین هزینه را از فرم کنار اضافه کن.</p>
                </div>
              ) : (
                trip.expenses
                  .slice()
                  .reverse()
                  .map((e) => {
                    const payer = memberById(e.payerId);
                    const share = e.amount / (e.participantIds.length || 1);
                    const isUnequal = !!e.shares && e.participantIds.length > 1;
                    const sharesText = isUnequal
                      ? e.participantIds
                          .map((pid) => `${memberById(pid)?.name || '؟'} ${toman(e.shares?.[pid] ?? 0)}`)
                          .join(' · ')
                      : null;
                    return (
                      <div className="expense-item" key={e.id}>
                        <div className="cat-badge" style={{ background: `${catColor(e.category)}1c`, color: catColor(e.category) }}>
                          <CategoryIcon category={e.category} />
                        </div>
                        <div>
                          <div className="expense-desc">
                            {e.description}
                            {isUnequal && <span className="unequal-tag">تقسیم نامساوی</span>}
                          </div>
                          <div className="expense-sub">
                            {catLabel(e.category)} · پرداخت {payer?.name || 'ناشناس'} ·{' '}
                            {sharesText ?? (
                              <>
                                سهم هر {faNum(e.participantIds.length)} نفر: {toman(share)}
                              </>
                            )}
                          </div>
                        </div>
                        <div className="expense-amount">{toman(e.amount)}</div>
                        <button className="del-btn" onClick={() => removeExpense(e.id)} aria-label="حذف" title="حذف هزینه">
                          <TrashIcon />
                        </button>
                      </div>
                    );
                  })
              )}
            </div>
          </div>
        )}

        {/* ===== Members tab ===== */}
        {tab === 'members' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(300px, 380px) 1fr', gap: 24, alignItems: 'start' }}>
            <div className="card">
              <h3 style={{ marginBottom: 18 }}>افزودن عضو</h3>
              <div className="field">
                <label>نام</label>
                <input className="input" value={mem.name} placeholder="مثلاً سارا احمدی" onChange={(e) => setMem({ ...mem, name: e.target.value })} />
              </div>
              <div className="field">
                <label>شماره موبایل</label>
                <input
                  className="input"
                  value={mem.phone}
                  placeholder="۰۹۱۲۳۴۵۶۷۸۹"
                  inputMode="tel"
                  style={{ direction: 'ltr', textAlign: 'left' }}
                  onChange={(e) => setMem({ ...mem, phone: e.target.value })}
                />
              </div>
              {memError && <p style={{ color: 'var(--danger)', fontSize: '0.85rem', marginBottom: 12 }}>{memError}</p>}
              <button className="btn btn-primary" style={{ width: '100%' }} onClick={addMember}>
                افزودن به سفر
              </button>
              <p style={{ color: 'var(--text-3)', fontSize: '0.78rem', marginTop: 14 }}>
                عضو جدید با این شماره وارد «همسفر» شود تا سفر را ببیند.
              </p>
            </div>
            <div>
              {trip.members.map((m) => (
                <div className="member-row" key={m.id}>
                  <div className="avatar" style={{ background: avatarColor(m.id) }}>
                    {m.name.charAt(0)}
                  </div>
                  <div className="info">
                    <div className="member-name">{m.name}</div>
                    <div className="member-phone">{m.phone}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ===== Settle tab ===== */}
        {tab === 'settle' && (
          <div>
            <h3 style={{ marginBottom: 16 }}>تراز حساب هر نفر</h3>
            <div className="balance-grid">
              {balances.map((b) => (
                <div className="balance-card" key={b.memberId}>
                  <div className="avatar" style={{ background: avatarColor(b.memberId) }}>
                    {b.name.charAt(0)}
                  </div>
                  <div>
                    <div style={{ fontWeight: 600 }}>{b.name}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-2)' }}>
                      پرداخته: {toman(b.paid)} · سهمش: {toman(b.share)}
                    </div>
                  </div>
                  <div
                    className="balance-val"
                    style={{ color: b.net > 0.5 ? 'var(--success)' : b.net < -0.5 ? 'var(--danger)' : 'var(--text-2)' }}
                  >
                    {b.net > 0.5 ? '+' : ''}
                    {faNum(b.net)}
                  </div>
                </div>
              ))}
            </div>

            <h3 style={{ marginBottom: 16 }}>پیشنهاد تسویه (کمترین انتقال)</h3>
            {transfers.length === 0 ? (
              <div className="empty-state" style={{ padding: '34px 20px' }}>
                <p>همه برابرند؛ تسویه‌ای لازم نیست.</p>
              </div>
            ) : (
              <div className="transfer-list">
                {transfers.map((t, i) => (
                  <div className="transfer-item" key={i}>
                    <div className="avatar avatar-sm" style={{ background: avatarColor(t.fromId) }}>
                      {t.fromName.charAt(0)}
                    </div>
                    <b>{t.fromName}</b>
                    <span style={{ color: 'var(--text-2)' }}>باید به</span>
                    <div className="avatar avatar-sm" style={{ background: avatarColor(t.toId) }}>
                      {t.toName.charAt(0)}
                    </div>
                    <b>{t.toName}</b>
                    <span className="transfer-arrow">
                      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M14 5l7 7-7 7M3 12h18" />
                      </svg>
                    </span>
                    <span className="transfer-amount" style={{ color: 'var(--accent)' }}>
                      {toman(t.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      <ChatWidget tripId={tripId} tripName={trip.name} />
    </>
  );
}
