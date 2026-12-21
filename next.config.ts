import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'standalone',
  allowedDevOrigins: ['*'],
  async headers() {
    return [
      {
        // HTML و API همیشه تازه دریافت شوند؛ کش سالانه‌ی لبه باعث می‌شد
        // بعد از هر دیپلوی، HTML قدیمی به chunkهای حذف‌شده اشاره کند و
        // جاوااسکریپت (و همه‌ی دکمه‌ها) از کار بیفتد.
        source: '/((?!_next|__zcode|favicon.ico|logo.png).*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'no-cache, must-revalidate',
          },
        ],
      },
      {
        source: '/(.*)',
        headers: [
          {
            key: 'Access-Control-Allow-Origin',
            value: '*',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
