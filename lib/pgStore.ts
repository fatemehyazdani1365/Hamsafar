// ===== PostgreSQL store (Neon) — permanent production database =====
// وقتی DATABASE_URL تنظیم شده باشد، همه‌ی داده‌ها (کاربران، نشست‌ها، سفرها،
// اعضا، هزینه‌ها و موقعیت‌ها) در دیتابیس دائم Neon ذخیره می‌شوند و دیگر
// با هر بار دیپلوی از بین نمی‌روند.
import postgres from 'postgres';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type { Trip, User, Member, Expense, GeoPoint } from './types';

// prepare:false برای سازگاری با PgBouncer (حالت transaction pooling در Neon)
const sql = postgres(process.env.DATABASE_URL as string, {
  prepare: false,
  max: 3,
  idle_timeout: 30,
  connect_timeout: 10,
  max_lifetime: 60 * 10,
});

export const uid = () => crypto.randomUUID();

// ===== init: create schema once, then migrate local sqlite data if present =====
let ready: Promise<void> | null = null;
function init(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS users (
          id         TEXT PRIMARY KEY,
          name       TEXT NOT NULL,
          phone      TEXT NOT NULL UNIQUE,
          created_at TEXT NOT NULL
        )`;
      await sql`
        CREATE TABLE IF NOT EXISTS sessions (
          token      TEXT PRIMARY KEY,
          user_id    TEXT NOT NULL,
          created_at TEXT NOT NULL
        )`;
      await sql`
        CREATE TABLE IF NOT EXISTS trips (
          id         TEXT PRIMARY KEY,
          name       TEXT NOT NULL,
          from_city  TEXT NOT NULL,
          to_city    TEXT NOT NULL,
          start_date TEXT NOT NULL,
          end_date   TEXT NOT NULL,
          owner_id   TEXT NOT NULL,
          created_at TEXT NOT NULL
        )`;
      await sql`
        CREATE TABLE IF NOT EXISTS members (
          id            TEXT PRIMARY KEY,
          trip_id       TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
          name          TEXT NOT NULL,
          phone         TEXT NOT NULL,
          last_location TEXT
        )`;
      await sql`
        CREATE TABLE IF NOT EXISTS expenses (
          id              TEXT PRIMARY KEY,
          trip_id         TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
          description     TEXT NOT NULL,
          amount          DOUBLE PRECISION NOT NULL,
          payer_id        TEXT NOT NULL,
          participant_ids TEXT NOT NULL,
          category        TEXT NOT NULL,
          shares          TEXT,
          created_at      TEXT NOT NULL
        )`;
      await sql`CREATE INDEX IF NOT EXISTS idx_members_trip  ON members(trip_id)`;
      await sql`CREATE INDEX IF NOT EXISTS idx_members_phone ON members(phone)`;
      await sql`CREATE INDEX IF NOT EXISTS idx_expenses_trip ON expenses(trip_id)`;
      await migrateFromSqlite();
    })().catch((e) => {
      ready = null; // allow retry on next call
      throw e;
    });
  }
  return ready;
}

// یک‌بار: داده‌های محلی SQLite (اگر موجود باشد) به Neon منتقل می‌شود
async function migrateFromSqlite(): Promise<void> {
  let dbFile = '';
  let sdb: any = null;
  try {
    const dataDir = process.env.DATA_DIR || path.join(process.cwd(), 'data');
    dbFile = path.join(dataDir, 'dang.db');
    if (!fs.existsSync(dbFile)) return;
    const { DatabaseSync } = await import('node:sqlite');
    sdb = new DatabaseSync(dbFile, { readOnly: true });

    const users = sdb.prepare('SELECT * FROM users').all() as any[];
    for (const u of users) {
      await sql`INSERT INTO users (id, name, phone, created_at) VALUES (${u.id}, ${u.name}, ${u.phone}, ${u.created_at}) ON CONFLICT (id) DO NOTHING`;
    }
    const sessions = sdb.prepare('SELECT * FROM sessions').all() as any[];
    for (const s of sessions) {
      await sql`INSERT INTO sessions (token, user_id, created_at) VALUES (${s.token}, ${s.user_id}, ${s.created_at}) ON CONFLICT (token) DO NOTHING`;
    }
    const trips = sdb.prepare('SELECT * FROM trips').all() as any[];
    for (const t of trips) {
      await sql`INSERT INTO trips (id, name, from_city, to_city, start_date, end_date, owner_id, created_at)
                VALUES (${t.id}, ${t.name}, ${t.from_city}, ${t.to_city}, ${t.start_date}, ${t.end_date}, ${t.owner_id}, ${t.created_at})
                ON CONFLICT (id) DO NOTHING`;
    }
    const members = sdb.prepare('SELECT * FROM members').all() as any[];
    for (const m of members) {
      await sql`INSERT INTO members (id, trip_id, name, phone, last_location) VALUES (${m.id}, ${m.trip_id}, ${m.name}, ${m.phone}, ${m.last_location ?? null})
                ON CONFLICT (id) DO NOTHING`;
    }
    const expenses = sdb.prepare('SELECT * FROM expenses').all() as any[];
    for (const e of expenses) {
      await sql`INSERT INTO expenses (id, trip_id, description, amount, payer_id, participant_ids, category, shares, created_at)
                VALUES (${e.id}, ${e.trip_id}, ${e.description}, ${Number(e.amount)}, ${e.payer_id}, ${e.participant_ids}, ${e.category}, ${e.shares ?? null}, ${e.created_at})
                ON CONFLICT (id) DO NOTHING`;
    }
    sdb.close();
    sdb = null;
    fs.renameSync(dbFile, dbFile + '.imported');
    console.log('[pgStore] local sqlite data migrated to Neon');
  } catch (e) {
    try { sdb?.close(); } catch { /* noop */ }
    // اگر مهاجرت ممکن نشد، سایت با دیتای موجود در Neon بالا می‌آید
    console.error('[pgStore] sqlite migration skipped:', (e as Error).message);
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

async function mapTrip(r: TripRow): Promise<Trip> {
  const members = (await sql`SELECT * FROM members WHERE trip_id = ${r.id}` as unknown as MemberRow[]).map(mapMember);
  const expenses = (await sql`SELECT * FROM expenses WHERE trip_id = ${r.id}` as unknown as ExpenseRow[]).map(mapExpense);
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

// ===== users & sessions =====
export async function findUserByPhone(phone: string): Promise<User | undefined> {
  await init();
  const rows = await sql`SELECT id, name, phone, created_at FROM users WHERE phone = ${phone}`;
  if (!rows.length) return undefined;
  const r = rows[0] as { id: string; name: string; phone: string; created_at: string };
  return { id: r.id, name: r.name, phone: r.phone, createdAt: r.created_at };
}

export async function createUser(name: string, phone: string): Promise<User> {
  await init();
  const user: User = { id: uid(), name, phone, createdAt: new Date().toISOString() };
  await sql`INSERT INTO users (id, name, phone, created_at) VALUES (${user.id}, ${user.name}, ${user.phone}, ${user.createdAt})`;
  return user;
}

export async function createSession(userId: string): Promise<string> {
  await init();
  const token = crypto.randomBytes(24).toString('hex');
  await sql`INSERT INTO sessions (token, user_id, created_at) VALUES (${token}, ${userId}, ${new Date().toISOString()})`;
  return token;
}

export async function userFromSession(token: string): Promise<User | undefined> {
  await init();
  const rows = await sql`
    SELECT u.id, u.name, u.phone, u.created_at
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token = ${token}`;
  if (!rows.length) return undefined;
  const r = rows[0] as { id: string; name: string; phone: string; created_at: string };
  return { id: r.id, name: r.name, phone: r.phone, createdAt: r.created_at };
}

export async function destroySession(token: string): Promise<void> {
  await init();
  await sql`DELETE FROM sessions WHERE token = ${token}`;
}

// ===== trips =====
export async function listTripsForPhone(phone: string): Promise<Trip[]> {
  await init();
  const rows = await sql`
    SELECT t.* FROM trips t
    WHERE EXISTS (SELECT 1 FROM members m WHERE m.trip_id = t.id AND m.phone = ${phone})
    ORDER BY t.created_at DESC`;
  return Promise.all((rows as unknown as TripRow[]).map(mapTrip));
}

export async function getTrip(tripId: string): Promise<Trip | undefined> {
  await init();
  const rows = await sql`SELECT * FROM trips WHERE id = ${tripId}`;
  if (!rows.length) return undefined;
  return mapTrip(rows[0] as unknown as TripRow);
}

export async function createTrip(input: {
  name: string;
  from: string;
  to: string;
  startDate: string;
  endDate: string;
  owner: User;
}): Promise<Trip> {
  await init();
  const tripId = uid();
  const ownerMember: Member = { id: uid(), name: input.owner.name, phone: input.owner.phone };
  await sql.begin(async (tx) => {
    await tx`INSERT INTO trips (id, name, from_city, to_city, start_date, end_date, owner_id, created_at)
             VALUES (${tripId}, ${input.name}, ${input.from}, ${input.to}, ${input.startDate}, ${input.endDate}, ${input.owner.id}, ${new Date().toISOString()})`;
    await tx`INSERT INTO members (id, trip_id, name, phone) VALUES (${ownerMember.id}, ${tripId}, ${ownerMember.name}, ${ownerMember.phone})`;
  });
  return (await getTrip(tripId)) as Trip;
}

export async function addMember(tripId: string, name: string, phone: string): Promise<Member | null> {
  await init();
  const trip = await getTrip(tripId);
  if (!trip) return null;
  const member: Member = { id: uid(), name, phone };
  await sql`INSERT INTO members (id, trip_id, name, phone) VALUES (${member.id}, ${tripId}, ${name}, ${phone})`;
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
  await init();
  const trip = await getTrip(tripId);
  if (!trip) return false;
  await sql`
    INSERT INTO expenses (id, trip_id, description, amount, payer_id, participant_ids, category, shares, created_at)
    VALUES (${uid()}, ${tripId}, ${input.description}, ${input.amount}, ${input.payerId},
            ${JSON.stringify(input.participantIds)}, ${input.category},
            ${input.shares ? JSON.stringify(input.shares) : null}, ${new Date().toISOString()})`;
  return true;
}

export async function deleteExpense(tripId: string, expenseId: string): Promise<boolean> {
  await init();
  const rows = await sql`DELETE FROM expenses WHERE trip_id = ${tripId} AND id = ${expenseId} RETURNING id`;
  return rows.length > 0;
}

// ===== live location =====
export async function reportLocation(tripId: string, phone: string, point: GeoPoint): Promise<boolean> {
  await init();
  const rows = await sql`
    UPDATE members SET last_location = ${JSON.stringify(point)}
    WHERE trip_id = ${tripId} AND phone = ${phone} RETURNING id`;
  return rows.length > 0;
}

export async function listLocations(tripId: string): Promise<{ memberId: string; name: string; phone: string; point: GeoPoint }[]> {
  await init();
  const rows = (await sql`
    SELECT id, name, phone, last_location FROM members
    WHERE trip_id = ${tripId} AND last_location IS NOT NULL`) as unknown as
    { id: string; name: string; phone: string; last_location: string }[];
  return rows.map((r) => ({
    memberId: r.id,
    name: r.name,
    phone: r.phone,
    point: JSON.parse(r.last_location) as GeoPoint,
  }));
}
