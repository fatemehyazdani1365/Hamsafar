// کدهای تأیید موقت (دمو) — بین دو route مشترک است
export const otpStore = new Map<string, string>();

export function issueOtp(phone: string): string {
  const code = String(Math.floor(10000 + Math.random() * 90000));
  otpStore.set(phone, code);
  setTimeout(() => {
    if (otpStore.get(phone) === code) otpStore.delete(phone);
  }, 120_000);
  return code;
}

export function verifyOtp(phone: string, code: string): boolean {
  const stored = otpStore.get(phone);
  return !!stored && stored === code;
}
