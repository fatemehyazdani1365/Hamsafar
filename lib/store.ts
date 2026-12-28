// ===== store dispatcher =====
// اگر DATABASE_URL تنظیم شده باشد (سرور آنلاین)، دیتابیس دائم Neon استفاده می‌شود؛
// وگرنه ذخیره‌سازی محلی SQLite (lib/sqliteStore) برای اجرای لوکال.
import crypto from 'crypto';
import * as pgStore from './pgStore';
import * as sqliteStore from './sqliteStore';
import type { User, Member, Trip, GeoPoint, TripAlert, AlertKind, TripPin } from './types';

export const uid = () => crypto.randomUUID();

const USE_PG = !!process.env.DATABASE_URL;

export async function findUserByPhone(phone: string): Promise<User | undefined> {
  return USE_PG ? pgStore.findUserByPhone(phone) : sqliteStore.findUserByPhone(phone);
}

export async function createUser(name: string, phone: string): Promise<User> {
  return USE_PG ? pgStore.createUser(name, phone) : sqliteStore.createUser(name, phone);
}

export async function createSession(userId: string): Promise<string> {
  return USE_PG ? pgStore.createSession(userId) : sqliteStore.createSession(userId);
}

export async function userFromSession(token: string): Promise<User | undefined> {
  return USE_PG ? pgStore.userFromSession(token) : sqliteStore.userFromSession(token);
}

export async function destroySession(token: string): Promise<void> {
  return USE_PG ? pgStore.destroySession(token) : sqliteStore.destroySession(token);
}

export async function listTripsForPhone(phone: string): Promise<Trip[]> {
  return USE_PG ? pgStore.listTripsForPhone(phone) : sqliteStore.listTripsForPhone(phone);
}

export async function getTrip(tripId: string): Promise<Trip | undefined> {
  return USE_PG ? pgStore.getTrip(tripId) : sqliteStore.getTrip(tripId);
}

export async function createTrip(input: {
  name: string;
  from: string;
  to: string;
  startDate: string;
  endDate: string;
  owner: User;
}): Promise<Trip> {
  return USE_PG ? pgStore.createTrip(input) : sqliteStore.createTrip(input);
}

export async function addMember(tripId: string, name: string, phone: string): Promise<Member | null> {
  return USE_PG ? pgStore.addMember(tripId, name, phone) : sqliteStore.addMember(tripId, name, phone);
}

export async function addExpense(
  tripId: string,
  input: {
    description: string;
    amount: number;
    payerId: string;
    participantIds: string[];
    category: string;
    shares?: Record<string, number>;
    receipt?: string;
  }
): Promise<boolean> {
  return USE_PG ? pgStore.addExpense(tripId, input) : sqliteStore.addExpense(tripId, input);
}

export async function deleteExpense(tripId: string, expenseId: string): Promise<boolean> {
  return USE_PG ? pgStore.deleteExpense(tripId, expenseId) : sqliteStore.deleteExpense(tripId, expenseId);
}

export async function reportLocation(tripId: string, phone: string, point: GeoPoint): Promise<boolean> {
  return USE_PG ? pgStore.reportLocation(tripId, phone, point) : sqliteStore.reportLocation(tripId, phone, point);
}

export async function listLocations(tripId: string): Promise<{ memberId: string; name: string; phone: string; point: GeoPoint }[]> {
  return USE_PG ? pgStore.listLocations(tripId) : sqliteStore.listLocations(tripId);
}

// ===== هشدارهای هماهنگی =====
export async function addAlert(tripId: string, memberId: string, kind: AlertKind, text?: string): Promise<TripAlert | null> {
  return USE_PG ? pgStore.addAlert(tripId, memberId, kind, text) : sqliteStore.addAlert(tripId, memberId, kind, text);
}

export async function listAlerts(tripId: string, limit = 30): Promise<TripAlert[]> {
  return USE_PG ? pgStore.listAlerts(tripId, limit) : sqliteStore.listAlerts(tripId, limit);
}

export async function clearAlerts(tripId: string): Promise<boolean> {
  return USE_PG ? pgStore.clearAlerts(tripId) : sqliteStore.clearAlerts(tripId);
}

// ===== نقطه ملاقات / مقصد =====
export async function setPin(
  tripId: string,
  kind: TripPin['kind'],
  lat: number,
  lng: number,
  meta?: { note?: string; setBy?: string; setByName?: string }
): Promise<TripPin> {
  return USE_PG ? pgStore.setPin(tripId, kind, lat, lng, meta) : sqliteStore.setPin(tripId, kind, lat, lng, meta);
}

export async function getPin(tripId: string, kind: TripPin['kind']): Promise<TripPin | undefined> {
  return USE_PG ? pgStore.getPin(tripId, kind) : sqliteStore.getPin(tripId, kind);
}

export async function removePin(tripId: string, kind: TripPin['kind']): Promise<boolean> {
  return USE_PG ? pgStore.removePin(tripId, kind) : sqliteStore.removePin(tripId, kind);
}

// ===== کش ژئوکدینگ =====
export async function getGeoCache(query: string): Promise<{ lat: number; lng: number } | undefined> {
  return USE_PG ? pgStore.getGeoCache(query) : sqliteStore.getGeoCache(query);
}

export async function putGeoCache(query: string, lat: number, lng: number): Promise<void> {
  return USE_PG ? pgStore.putGeoCache(query, lat, lng) : sqliteStore.putGeoCache(query, lat, lng);
}
