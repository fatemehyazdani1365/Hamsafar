import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'همسفر — تقسیم هزینه سفر گروهی',
  description:
    'هزینه‌های سفر گروهی را ثبت کن، سهم هر نفر را خودکار حساب کن و با دستیار هوشمند سفر را مدیریت کن.',
};

const themeInit = `(function(){try{var t=localStorage.getItem('ds-theme');var cls=t==='light'?'light':'dark';document.documentElement.classList.add(cls);}catch(e){document.documentElement.classList.add('dark');}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
