'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import ThemeToggle from './ThemeToggle';

interface Me {
  id: string;
  name: string;
  phone: string;
}

export default function Navbar() {
  const [me, setMe] = useState<Me | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    fetch('/api/me')
      .then((r) => r.json())
      .then((d) => setMe(d.user))
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  const logout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = '/';
  };

  return (
    <nav className="navbar">
      <div className="container navbar-inner">
        <Link href="/" className="logo">
          <span className="logo-mark">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 12h4l2-5 4 10 2-5h6" />
            </svg>
          </span>
          همسفر
        </Link>
        <div className="nav-actions">
          <ThemeToggle />
          {loaded && me ? (
            <>
              <Link href="/trips" className="btn btn-sm">
                سفرهای من
              </Link>
              <button className="btn btn-sm btn-ghost" onClick={logout} title={me.name}>
                خروج
              </button>
            </>
          ) : loaded ? (
            <Link href="/login" className="btn btn-primary btn-sm">
              ورود / ثبت‌نام
            </Link>
          ) : null}
        </div>
      </div>
    </nav>
  );
}
