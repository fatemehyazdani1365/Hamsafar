'use client';

import Link from 'next/link';
import Navbar from '@/components/Navbar';
import ChatWidget from '@/components/ChatWidget';
import { CalcIcon, MapPinIcon, SparkIcon, UsersIcon, WalletIcon, RouteIcon } from '@/components/icons';

export default function Home() {
  return (
    <>
      <Navbar />
      <main className="container">
        {/* ===== Hero ===== */}
        <section className="hero">
          <div>
            <span className="hero-badge">
              <SparkIcon className="sh" />
              با دستیار هوش مصنوعی
            </span>
            <h1>
              حساب سفر رو <span className="grad-text">به همسفر بسپار</span>، برو زندگی کن
            </h1>
            <p className="lead">
              هزینه‌های سفر گروهی رو ثبت کن، سهم هر نفر خودکار و دقیق حساب می‌شه و آخر سفر
              می‌دونی هر نفر به چه کسی چقدر بده — بدون حساب‌کتاب سر میز، بدون مغایرت، بدون دعوا.
            </p>
            <div className="hero-cta">
              <Link href="/login" className="btn btn-primary">
                شروع سفر جدید
              </Link>
            </div>
          </div>

          {/* hero mockup — only the live-map card; the debt example card was removed */}
          <div className="hero-visual">
            <div className="mock-card">
              <div className="mock-map">
                <svg className="route" viewBox="0 0 500 190" preserveAspectRatio="none">
                  <path className="route-dash" d="M 30 130 C 120 40, 220 60, 300 120 S 420 170, 470 40" />
                  <circle cx="30" cy="130" r="7" fill="#34d399" />
                  <circle cx="470" cy="40" r="7" fill="#fb7185" />
                  <circle className="car-dot" r="9" fill="#2dd4bf" />
                </svg>
                <div className="map-badge">
                  <span className="pulse-dot" />
                  مپ زنده مسیر — فعال شد
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ===== Features ===== */}
        <section className="section" id="features">
          <div className="section-head">
            <h2>همه‌چیزِ حساب سفر، یک‌جا</h2>
            <p>از ثبت هزینه تا تسویه نهایی؛ و قابلیت‌هایی که راهشون رو دارن.</p>
          </div>
          <div className="features-grid">
            <div className="feature-card">
              <div className="feature-icon">
                <CalcIcon />
              </div>
              <h3>محاسبه خودکار سهم</h3>
              <p>
                هر هزینه‌ای که ثبت می‌شه، سهم هر نفر لحظه‌ای حساب می‌شه؛ آخر سفر لیست دقیق
                «کی به کی چقدر بده» رو می‌بینی.
              </p>
            </div>
            <div className="feature-card">
              <div className="feature-icon">
                <WalletIcon />
              </div>
              <h3>دسته‌بندی هوشمند هزینه</h3>
              <p>خوراک، سوخت، اقامت، بلیط، سوغات و تفریح — گزارش شفاف از جای خرج رفتن پول.</p>
            </div>
            <div className="feature-card">
              <div className="feature-icon">
                <MapPinIcon />
              </div>
              <h3>
                مپ زنده همسفرها
              </h3>
              <p>
                هر کسی که با ماشین راهه، موقعیتش روی نقشه برای همه گروه زنده نمایش داده می‌شه و
                مسیر مشترک مشخص می‌شه.
              </p>
            </div>
            <div className="feature-card">
              <div className="feature-icon">
                <SparkIcon className="sh" />
              </div>
              <h3>دستیار هوشمند سفر</h3>
              <p>با دستیار هوشمند چت کن: «تا الان هر نفر چقدر خرج کرده؟» یا «برای سفر بعدی چی پیشنهاد می‌دی؟»</p>
            </div>
          </div>
        </section>

        {/* ===== Steps ===== */}
        <section className="section">
          <div className="section-head">
            <h2>سه قدم ساده</h2>
            <p>کار با همسفر از ساخت گروه سفر تا تسویه نهایی، کمتر از یک دقیقه طول می‌کشه.</p>
          </div>
          <div className="steps">
            <div className="step-card">
              <div className="step-num">۱</div>
              <h3>سفر بساز، دوستات رو دعوت کن</h3>
              <p>سفر جدید با مبدأ و مقصد بساز و اعضای گروه رو با شماره موبایل اضافه کن.</p>
            </div>
            <div className="step-card">
              <div className="step-num">۲</div>
              <h3>هزینه‌ها رو در حین سفر ثبت کن</h3>
              <p>هر کسی که خرج کرد، هزینه رو با مبلغ و شریک‌ها ثبت می‌کنه — لازم نیست همه‌جا باشی.</p>
            </div>
            <div className="step-card">
              <div className="step-num">۳</div>
              <h3>تسویه هوشمند نهایی</h3>
              <p>سیستم کمترین تعداد انتقال لازم برای تسویه رو پیشنهاد می‌ده: کی، به کی، چقدر.</p>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="container footer-inner">
          <span>همسفر — تقسیم هوشمند هزینه‌های سفر گروهی</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <RouteIcon className="r" />
            ساخته‌شده برای سفرهای بی‌دردسر
          </span>
        </div>
      </footer>

      <ChatWidget />
    </>
  );
}
