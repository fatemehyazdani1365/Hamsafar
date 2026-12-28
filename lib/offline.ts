// ===== صف هزینه‌های آفلاین (localStorage) =====
// هزینه‌ها در حالت بی‌اینترنت در حافظه مرورگر ذخیره می‌شوند و
// به‌محض وصل شدن اینترنت (رویداد online یا تلاش دوره‌ای) همگام می‌شوند.

export interface QueuedExpense {
  clientId: string;
  description: string;
  amount: number;
  payerId: string;
  participantIds: string[];
  category: string;
  shares?: Record<string, number>;
  receipt?: string;
  queuedAt: string;
}

const hasLS = () => typeof window !== 'undefined' && !!window.localStorage;

const key = (tripId: string) => `hamsafar_offline_${tripId}`;

export function loadQueue(tripId: string): QueuedExpense[] {
  if (!hasLS()) return [];
  try {
    const raw = window.localStorage.getItem(key(tripId));
    if (!raw) return [];
    const arr = JSON.parse(raw) as QueuedExpense[];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function saveQueue(tripId: string, items: QueuedExpense[]): void {
  if (!hasLS()) return;
  try {
    window.localStorage.setItem(key(tripId), JSON.stringify(items));
  } catch {
    // حافظه پر است — دست‌کم صف خالی نمی‌شود
  }
}

export function enqueue(tripId: string, exp: Omit<QueuedExpense, 'clientId' | 'queuedAt'>): QueuedExpense[] {
  const items = loadQueue(tripId);
  const item: QueuedExpense = {
    ...exp,
    clientId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    queuedAt: new Date().toISOString(),
  };
  items.push(item);
  saveQueue(tripId, items);
  return items;
}

export function removeFromQueue(tripId: string, clientId: string): QueuedExpense[] {
  const items = loadQueue(tripId).filter((q) => q.clientId !== clientId);
  saveQueue(tripId, items);
  return items;
}

export async function flushQueue(tripId: string): Promise<{ sent: number; failed: number; left: QueuedExpense[] }> {
  let items = loadQueue(tripId);
  let sent = 0;
  let failed = 0;
  for (const q of items) {
    try {
      const res = await fetch(`/api/trips/${tripId}/expenses`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: q.description,
          amount: q.amount,
          payerId: q.payerId,
          participantIds: q.participantIds,
          category: q.category,
          shares: q.shares,
          receipt: q.receipt,
        }),
      });
      if (res.ok) {
        items = removeFromQueue(tripId, q.clientId);
        sent++;
      } else if (res.status >= 500) {
        failed++;
        break; // خطای سرور — بعداً دوباره تلاش می‌شود
      } else {
        // خطای اعتبارسنجی (۴xx) — این مورد دیگر معتبر نیست، از صف حذف می‌شود
        items = removeFromQueue(tripId, q.clientId);
      }
    } catch {
      failed++;
      break; // بی‌اینترنت — بعداً دوباره
    }
  }
  return { sent, failed, left: items };
}
