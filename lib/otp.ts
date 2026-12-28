// کدهای تأیید موقت (دمو) — بدون حافظه‌ی سرور
// کد به‌صورت امضادار (HMAC) از روی شماره موبایل و بازه‌ی زمانی ساخته می‌شود؛
// بنابراین در محیط‌های چند-نمونه‌ای/سرورلس هم همیشه درست کار می‌کند و با
// ری‌استارت شدن سرور هم از بین نمی‌رود. هر کد ۱۰ دقیقه معتبر است و بازه‌ی
// قبلی هم پذیرفته می‌شود (برای تحمل مرز بازه‌ها).
import crypto from 'crypto';

const SECRET = process.env.OTP_SECRET || 'hamsafar-demo-otp-secret-v1';
const WINDOW_MS = 10 * 60 * 1000; // ۱۰ دقیقه

function codeFor(phone: string, win: number): string {
  const h = crypto.createHmac('sha256', SECRET).update(`${phone}:${win}`).digest('hex');
  const n = Number.parseInt(h.slice(0, 12), 16);
  return String(10000 + (n % 90000)); // کد عددی ۵ رقمی
}

export function issueOtp(phone: string): string {
  return codeFor(phone, Math.floor(Date.now() / WINDOW_MS));
}

export function verifyOtp(phone: string, code: string): boolean {
  const win = Math.floor(Date.now() / WINDOW_MS);
  const c = String(code).trim();
  return codeFor(phone, win) === c || codeFor(phone, win - 1) === c;
}
