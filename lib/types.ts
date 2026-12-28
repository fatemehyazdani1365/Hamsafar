// ===== data types =====
export interface User {
  id: string;
  name: string;
  phone: string;
  createdAt: string;
}

export interface GeoPoint {
  lat: number;
  lng: number;
  accuracy?: number;
  ts: string; // ISO timestamp
}

export interface Member {
  id: string;
  name: string;
  phone: string;
  lastLocation?: GeoPoint;
}

export interface Expense {
  id: string;
  description: string;
  amount: number;
  payerId: string;
  participantIds: string[];
  category: string;
  createdAt: string;
  // تقسیم نامساوی: سهم هر عضو (تومان)؛ اگر نباشد تقسیم برابر است
  shares?: Record<string, number>;
  // تصویر رسید هزینه (data URL)
  receipt?: string;
}

// ===== هماهنگی سفر: هشدارها (توقف / کمک) =====
export type AlertKind = 'stop' | 'help';

export interface TripAlert {
  id: string;
  tripId: string;
  memberId: string;
  memberName: string;
  kind: AlertKind;
  text?: string;
  createdAt: string;
}

// ===== نقطه ملاقات و مقصد روی نقشه =====
export interface TripPin {
  tripId: string;
  kind: 'meetpoint' | 'destination';
  lat: number;
  lng: number;
  note?: string;
  setBy?: string;   // member id
  setByName?: string;
  updatedAt: string;
}

export interface Trip {
  id: string;
  name: string;
  from: string;
  to: string;
  startDate: string;
  endDate: string;
  ownerId: string;
  members: Member[];
  expenses: Expense[];
  createdAt: string;
}

export interface StoreData {
  users: User[];
  trips: Trip[];
  sessions: Record<string, string>; // token -> userId
}

export const CATEGORIES: Record<string, { label: string; color: string }> = {
  food: { label: 'خوراک', color: '#fb923c' },
  fuel: { label: 'سوخت و ماشین', color: '#38bdf8' },
  hotel: { label: 'اقامت', color: '#a78bfa' },
  ticket: { label: 'بلیط و جاده', color: '#34d399' },
  gift: { label: 'سوغات', color: '#f472b6' },
  fun: { label: 'تفریح', color: '#fbbf24' },
  other: { label: 'سایر', color: '#94a3b8' },
};
