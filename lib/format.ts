// قالب‌بندی اعداد فارسی و تاریخ
export const faNum = (n: number) => new Intl.NumberFormat('fa-IR').format(Math.round(n));

export const toman = (n: number) => `${faNum(n)} تومان`;

const AVATAR_PALETTE = ['#0ea5e9', '#8b5cf6', '#f97316', '#10b981', '#ec4899', '#6366f1', '#f59e0b', '#14b8a6'];

export function avatarColor(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return AVATAR_PALETTE[h % AVATAR_PALETTE.length];
}

export function faDate(iso: string): string {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat('fa-IR', { year: 'numeric', month: 'long', day: 'numeric' }).format(new Date(iso));
  } catch {
    return iso;
  }
}

// تبدیل ارقام فارسی/عربی به لاتین برای ورودی‌ها
export function normalizeDigits(s: string): string {
  const fa = '۰۱۲۳۴۵۶۷۸۹';
  const ar = '٠١٢٣٤٥٦٧٨٩';
  return s.replace(/[۰-۹٠-٩]/g, (d) => {
    const i = fa.indexOf(d);
    if (i >= 0) return String(i);
    return String(ar.indexOf(d));
  });
}
