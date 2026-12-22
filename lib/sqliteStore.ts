// ===== SQLite store (node:sqlite) — fallback local storage when DATABASE_URL is not set =====
// تولید محلی (بدون دیتابیس دائم): فایل DB در DATA_DIR قرار می‌گیرد.
// روی سرور آنلاین، DATABASE_URL (Neon) تنظیم می‌شود و lib/pgStore استفاده می‌شود.
import { DatabaseSync } from 'node:sqlite';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type { StoreData, Trip, User, Member, Expense, GeoPoint } from './types';

const DATA_DIR = process.env.DATA_DIR || path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'dang.db');
const LEGACY_FILE = path.join(DATA_DIR, 'store.json');

export const uid = () => crypto.randomUUID();

let db: DatabaseSync | null = null;
function getDB(): DatabaseSync {
  if (db) return db;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  db = new DatabaseSync(DB_FILE);
  db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  phone      TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token      TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS trips (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  from_city  TEXT NOT NULL,
  to_city    TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date   TEXT NOT NULL,
  owner_id   TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS members (
  id            TEXT PRIMARY KEY,
  trip_id       TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  phone         TEXT NOT NULL,
  last_location TEXT
);

CREATE TABLE IF NOT EXISTS expenses (
  id              TEXT PRIMARY KEY,
  trip_id         TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  description     TEXT NOT NULL,
  amount          REAL NOT NULL,
  payer_id        TEXT NOT NULL,
  participant_ids TEXT NOT NULL,
  category        TEXT NOT NULL,
  shares          TEXT,
  created_at      TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_members_trip  ON members(trip_id);
CREATE INDEX IF NOT EXISTS idx_members_phone ON members(phone);
CREATE INDEX IF NOT EXISTS idx_expenses_trip ON expenses(trip_id);
`);
  return db;
}

// ===== migrate legacy store.json (if any) into the DB, once =====
function migrateLegacyJson() {
  try {
    if (!fs.existsSync(LEGACY_FILE)) return;
    const raw = fs.readFileSync(LEGACY_FILE, 'utf8');
    if (!raw.trim()) return;
    const data = JSON.parse(raw) as StoreData;
    const d = getDB();
    d.exec('BEGIN IMMEDIATE');
    try {
      for (const u of data.users || []) {
        d.prepare(
          'INSERT OR IGNORE INTO users (id, name, phone, created_at) VALUES (?, ?, ?, ?)'
        ).run(u.id, u.name, u.phone, u.createdAt);
      }
      for (const [token, userId] of Object.entries(data.sessions || {})) {
        d.prepare(
          'INSERT OR IGNORE INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)'
        ).run(token, userId, new Date().toISOString());
      }
      for (const t of data.trips || []) {
        d.prepare(
          `INSERT OR IGNORE INTO trips (id, name, from_city, to_city, start_date, end_date, owner_id, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(t.id, t.name, t.from, t.to, t.startDate, t.endDate, t.ownerId, t.createdAt);
        for (const m of t.members || []) {
          d.prepare(
            'INSERT OR IGNORE INTO members (id, trip_id, name, phone, last_location) VALUES (?, ?, ?, ?, ?)'
          ).run(m.id, t.id, m.name, m.phone, m.lastLocation ? JSON.stringify(m.lastLocation) : null);
        }
        for (const e of t.expenses || []) {
          d.prepare(
            `INSERT OR IGNORE INTO expenses (id, trip_id, description, amount, payer_id, participant_ids, category, shares, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
          ).run(
            e.id, t.id, e.description, e.amount, e.payerId,
            JSON.stringify(e.participantIds), e.category,
            e.shares ? JSON.stringify(e.shares) : null, e.createdAt
          );
        }
      }
      d.exec('COMMIT');
      // یک‌بار اجرا شود؛ فایل قدیمی را کنار می‌گذاریم
      fs.renameSync(LEGACY_FILE, LEGACY_FILE + '.imported');
    } catch (e) {
      d.exec('ROLLBACK');
      throw e;
    }
  } catch {
    // اگر مهاجرت ممکن نشد، سایت با DB خالی بالا می‌آید
  }
}

// ===== row mappers =====
interface TripRow {
  id: string; name: string; from_city: string; to_city: string;
  start_date: string; end_date: string; owner_id: string; created_at: string;
}
interface MemberRow {
  id: string; trip_id: string; name: string; phone: string; last_location: string | null;
}
interface ExpenseRow {
  id: string; trip_id: string; description: string; amount: number; payer_id: string;
  participant_ids: string; category: string; shares: string | null; created_at: string;
}

function mapMember(r: MemberRow): Member {
  return {
    id: r.id,
    name: r.name,
    phone: r.phone,
    lastLocation: r.last_location ? (JSON.parse(r.last_location) as GeoPoint) : undefined,
  };
}

function mapExpense(r: ExpenseRow): Expense {
  return {
    id: r.id,
    description: r.description,
    amount: Number(r.amount),
    payerId: r.payer_id,
    participantIds: JSON.parse(r.participant_ids) as string[],
    category: r.category,
    shares: r.shares ? (JSON.parse(r.shares) as Record<string, number>) : undefined,
    createdAt: r.created_at,
  };
}

function mapTrip(r: TripRow): Trip {
  const d = getDB();
  const members = (d.prepare('SELECT * FROM members WHERE trip_id = ?').all(r.id) as unknown as MemberRow[]).map(mapMember);
  const expenses = (d.prepare('SELECT * FROM expenses WHERE trip_id = ?').all(r.id) as unknown as ExpenseRow[]).map(mapExpense);
  return {
    id: r.id,
    name: r.name,
    from: r.from_city,
    to: r.to_city,
    startDate: r.start_date,
    endDate: r.end_date,
    ownerId: r.owner_id,
    members,
    expenses,
    createdAt: r.created_at,
  };
}

// ===== users & sessions (async signatures — identical to lib/pgStore) =====
export async function findUserByPhone(phone: string): Promise<User | undefined> {
  const d = getDB();
  migrateLegacyJson();
  const r = d.prepare('SELECT * FROM users WHERE phone = ?').get(phone) as
    | { id: string; name: string; phone: string; created_at: string }
    | undefined;
  if (!r) return undefined;
  return { id: r.id, name: r.name, phone: r.phone, createdAt: r.created_at };
}

export async function createUser(name: string, phone: string): Promise<User> {
  const d = getDB();
  const user: User = { id: uid(), name, phone, createdAt: new Date().toISOString() };
  d.prepare('INSERT INTO users (id, name, phone, created_at) VALUES (?, ?, ?, ?)')
    .run(user.id, user.name, user.phone, user.createdAt);
  return user;
}

export async function createSession(userId: string): Promise<string> {
  const d = getDB();
  const token = crypto.randomBytes(24).toString('hex');
  d.prepare('INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)')
    .run(token, userId, new Date().toISOString());
  return token;
}

export async function userFromSession(token: string): Promise<User | undefined> {
  const d = getDB();
  const r = d.prepare(
    'SELECT u.id, u.name, u.phone, u.created_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?'
  ).get(token) as { id: string; name: string; phone: string; created_at: string } | undefined;
  if (!r) return undefined;
  return { id: r.id, name: r.name, phone: r.phone, createdAt: r.created_at };
}

export async function destroySession(token: string): Promise<void> {
  getDB().prepare('DELETE FROM sessions WHERE token = ?').run(token);
}

// ===== trips =====
export async function listTripsForPhone(phone: string): Promise<Trip[]> {
  const d = getDB();
  const rows = d.prepare(
    `SELECT t.* FROM trips t
     WHERE EXISTS (SELECT 1 FROM members m WHERE m.trip_id = t.id AND m.phone = ?)
     ORDER BY t.created_at DESC`
  ).all(phone) as unknown as TripRow[];
  return rows.map(mapTrip);
}

export async function getTrip(tripId: string): Promise<Trip | undefined> {
  const r = getDB().prepare('SELECT * FROM trips WHERE id = ?').get(tripId) as TripRow | undefined;
  return r ? mapTrip(r) : undefined;
}

export async function createTrip(input: {
  name: string;
  from: string;
  to: string;
  startDate: string;
  endDate: string;
  owner: User;
}): Promise<Trip> {
  const d = getDB();
  const tripId = uid();
  const ownerMember: Member = { id: uid(), name: input.owner.name, phone: input.owner.phone };
  d.exec('BEGIN IMMEDIATE');
  try {
    d.prepare(
      `INSERT INTO trips (id, name, from_city, to_city, start_date, end_date, owner_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(tripId, input.name, input.from, input.to, input.startDate, input.endDate, input.owner.id, new Date().toISOString());
    d.prepare('INSERT INTO members (id, trip_id, name, phone) VALUES (?, ?, ?, ?)')
      .run(ownerMember.id, tripId, ownerMember.name, ownerMember.phone);
    d.exec('COMMIT');
  } catch (e) {
    d.exec('ROLLBACK');
    throw e;
  }
  return (await getTrip(tripId)) as Trip;
}

export async function addMember(tripId: string, name: string, phone: string): Promise<Member | null> {
  const d = getDB();
  const trip = await getTrip(tripId);
  if (!trip) return null;
  const member: Member = { id: uid(), name, phone };
  d.prepare('INSERT INTO members (id, trip_id, name, phone) VALUES (?, ?, ?, ?)')
    .run(member.id, tripId, name, phone);
  return member;
}

// ===== expenses =====
export async function addExpense(
  tripId: string,
  input: {
    description: string;
    amount: number;
    payerId: string;
    participantIds: string[];
    category: string;
    shares?: Record<string, number>;
  }
): Promise<boolean> {
  const d = getDB();
  const trip = await getTrip(tripId);
  if (!trip) return false;
  d.prepare(
    `INSERT INTO expenses (id, trip_id, description, amount, payer_id, participant_ids, category, shares, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    uid(), tripId, input.description, input.amount, input.payerId,
    JSON.stringify(input.participantIds), input.category,
    input.shares ? JSON.stringify(input.shares) : null,
    new Date().toISOString()
  );
  return true;
}

export async function deleteExpense(tripId: string, expenseId: string): Promise<boolean> {
  const res = getDB().prepare('DELETE FROM expenses WHERE trip_id = ? AND id = ?').run(tripId, expenseId);
  return Number(res.changes) > 0;
}

// ===== live location =====
export async function reportLocation(tripId: string, phone: string, point: GeoPoint): Promise<boolean> {
  const res = getDB().prepare(
    'UPDATE members SET last_location = ? WHERE trip_id = ? AND phone = ?'
  ).run(JSON.stringify(point), tripId, phone);
  return Number(res.changes) > 0;
}

export async function listLocations(tripId: string): Promise<{ memberId: string; name: string; phone: string; point: GeoPoint }[]> {
  const rows = getDB().prepare(
    'SELECT id, name, phone, last_location FROM members WHERE trip_id = ? AND last_location IS NOT NULL'
  ).all(tripId) as unknown as { id: string; name: string; phone: string; last_location: string }[];
  return rows.map((r) => ({
    memberId: r.id,
    name: r.name,
    phone: r.phone,
    point: JSON.parse(r.last_location) as GeoPoint,
  }));
}
