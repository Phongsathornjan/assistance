import { randomUUID } from "node:crypto";
import { getDb, toIso, toNullableIso } from "@/server/db/schema";
import type { Queryable } from "@/server/db/schema";
import type { PriceType, TemplateKey, User } from "@/types";

interface UserRow extends Record<string, unknown> {
  id: string;
  line_user_id: string | null;
  email: string | null;
  email_verified_at: string | null;
  display_name: string;
  template: string;
  timezone: string;
  default_price_type: string | null;
  default_price_amount_satang: number | null;
  created_at: string;
}

function mapUser(row: UserRow): User {
  return {
    id: row.id,
    lineUserId: row.line_user_id,
    email: row.email,
    emailVerifiedAt: toNullableIso(row.email_verified_at),
    displayName: row.display_name,
    template: row.template as TemplateKey,
    timezone: row.timezone,
    defaultPriceType: (row.default_price_type as PriceType | null) ?? null,
    defaultPriceAmountSatang:
      row.default_price_amount_satang === null
        ? null
        : Number(row.default_price_amount_satang),
    createdAt: toIso(row.created_at),
  };
}

export interface CreateUserInput {
  displayName: string;
  template?: TemplateKey;
  timezone?: string;
  lineUserId?: string | null;
  email?: string | null;
  emailVerifiedAt?: string | null;
}

export async function createUser(
  input: CreateUserInput,
  db: Queryable = getDb(),
): Promise<User> {
  const id = randomUUID();
  const now = new Date().toISOString();
  await db.query(
    `INSERT INTO users
       (id, line_user_id, email, email_verified_at, display_name, template, timezone, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      id,
      input.lineUserId ?? null,
      input.email ?? null,
      input.emailVerifiedAt ?? null,
      input.displayName,
      input.template ?? "tutor",
      input.timezone ?? "Asia/Bangkok",
      now,
    ],
  );
  const user = await getUserById(id, db);
  if (!user) throw new Error("สร้างผู้ใช้ไม่สำเร็จ");
  return user;
}

export async function getUserById(
  id: string,
  db: Queryable = getDb(),
): Promise<User | null> {
  const { rows } = await db.query<UserRow>(
    "SELECT * FROM users WHERE id = $1",
    [id],
  );
  return rows[0] ? mapUser(rows[0]) : null;
}

export async function getUserByLineId(
  lineUserId: string,
  db: Queryable = getDb(),
): Promise<User | null> {
  const { rows } = await db.query<UserRow>(
    "SELECT * FROM users WHERE line_user_id = $1",
    [lineUserId],
  );
  return rows[0] ? mapUser(rows[0]) : null;
}

export async function getUserByEmail(
  email: string,
  db: Queryable = getDb(),
): Promise<User | null> {
  const { rows } = await db.query<UserRow>(
    "SELECT * FROM users WHERE lower(email) = lower($1)",
    [email],
  );
  return rows[0] ? mapUser(rows[0]) : null;
}

export async function listUsers(db: Queryable = getDb()): Promise<User[]> {
  const { rows } = await db.query<UserRow>(
    "SELECT * FROM users ORDER BY created_at ASC",
  );
  return rows.map(mapUser);
}

export interface UpdateUserInput {
  displayName?: string;
  defaultPriceType?: PriceType | null;
  defaultPriceAmountSatang?: number | null;
}

export async function updateUser(
  userId: string,
  patch: UpdateUserInput,
  db: Queryable = getDb(),
): Promise<User | null> {
  const current = await getUserById(userId, db);
  if (!current) return null;
  await db.query(
    `UPDATE users
     SET display_name = $1, default_price_type = $2, default_price_amount_satang = $3
     WHERE id = $4`,
    [
      patch.displayName ?? current.displayName,
      patch.defaultPriceType === undefined
        ? current.defaultPriceType
        : patch.defaultPriceType,
      patch.defaultPriceAmountSatang === undefined
        ? current.defaultPriceAmountSatang
        : patch.defaultPriceAmountSatang,
      userId,
    ],
  );
  return getUserById(userId, db);
}
