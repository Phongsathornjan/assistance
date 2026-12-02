import { getDb, toIso, toNullableIso } from "@/server/db/schema";
import type { Queryable } from "@/server/db/schema";
import type { OtpPurpose } from "@/types";

interface EmailOtpRow extends Record<string, unknown> {
  id: string;
  email: string;
  purpose: string;
  display_name: string | null;
  code_hash: string;
  expires_at: string;
  consumed_at: string | null;
  attempts: number;
  created_at: string;
}

export interface EmailOtpRecord {
  id: string;
  email: string;
  purpose: OtpPurpose;
  displayName: string | null;
  codeHash: string;
  expiresAt: string;
  consumedAt: string | null;
  attempts: number;
  createdAt: string;
}

function mapEmailOtp(row: EmailOtpRow): EmailOtpRecord {
  return {
    id: row.id,
    email: row.email,
    purpose: row.purpose as OtpPurpose,
    displayName: row.display_name,
    codeHash: row.code_hash,
    expiresAt: toIso(row.expires_at),
    consumedAt: toNullableIso(row.consumed_at),
    attempts: Number(row.attempts),
    createdAt: toIso(row.created_at),
  };
}

export interface CreateEmailOtpInput {
  id: string;
  email: string;
  purpose: OtpPurpose;
  displayName: string | null;
  codeHash: string;
  expiresAt: string;
  createdAt: string;
}

export async function createEmailOtp(
  input: CreateEmailOtpInput,
  db: Queryable = getDb(),
): Promise<EmailOtpRecord> {
  await db.query(
    `INSERT INTO email_otps
       (id, email, purpose, display_name, code_hash, expires_at, consumed_at, attempts, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, NULL, 0, $7)`,
    [
      input.id,
      input.email,
      input.purpose,
      input.displayName,
      input.codeHash,
      input.expiresAt,
      input.createdAt,
    ],
  );
  const otp = await getEmailOtpById(input.id, db);
  if (!otp) throw new Error("สร้าง OTP ไม่สำเร็จ");
  return otp;
}

export async function getEmailOtpById(
  id: string,
  db: Queryable = getDb(),
): Promise<EmailOtpRecord | null> {
  const { rows } = await db.query<EmailOtpRow>(
    "SELECT * FROM email_otps WHERE id = $1",
    [id],
  );
  return rows[0] ? mapEmailOtp(rows[0]) : null;
}

/** รหัสล่าสุดของอีเมลนี้ ไม่ว่าจะถูกใช้ไปแล้วหรือยัง (ใช้เช็ค cooldown/แสดงข้อมูล) */
export async function getLatestEmailOtp(
  email: string,
  purpose: OtpPurpose,
  db: Queryable = getDb(),
): Promise<EmailOtpRecord | null> {
  const { rows } = await db.query<EmailOtpRow>(
    `SELECT * FROM email_otps
     WHERE email = $1 AND purpose = $2
     ORDER BY created_at DESC, id DESC
     LIMIT 1`,
    [email, purpose],
  );
  return rows[0] ? mapEmailOtp(rows[0]) : null;
}

/** รหัสที่ยังไม่ถูกใช้และยังไม่หมดอายุ */
export async function getActiveEmailOtp(
  email: string,
  purpose: OtpPurpose,
  nowIso: string,
  db: Queryable = getDb(),
): Promise<EmailOtpRecord | null> {
  const { rows } = await db.query<EmailOtpRow>(
    `SELECT * FROM email_otps
     WHERE email = $1 AND purpose = $2
       AND consumed_at IS NULL AND expires_at > $3
     ORDER BY created_at DESC, id DESC
     LIMIT 1`,
    [email, purpose, nowIso],
  );
  return rows[0] ? mapEmailOtp(rows[0]) : null;
}

export async function countEmailOtpsSince(
  email: string,
  sinceIso: string,
  db: Queryable = getDb(),
): Promise<number> {
  const { rows } = await db.query<{ count: number }>(
    "SELECT COUNT(*) AS count FROM email_otps WHERE email = $1 AND created_at >= $2",
    [email, sinceIso],
  );
  return Number(rows[0]?.count ?? 0);
}

export async function incrementEmailOtpAttempts(
  id: string,
  db: Queryable = getDb(),
): Promise<number> {
  await db.query(
    "UPDATE email_otps SET attempts = attempts + 1 WHERE id = $1",
    [id],
  );
  return (await getEmailOtpById(id, db))?.attempts ?? 0;
}

export async function consumeEmailOtp(
  id: string,
  consumedAt: string,
  db: Queryable = getDb(),
): Promise<void> {
  await db.query(
    "UPDATE email_otps SET consumed_at = $1 WHERE id = $2 AND consumed_at IS NULL",
    [consumedAt, id],
  );
}

/** ปิดรหัสเก่าทั้งหมดของอีเมลนี้หลังส่งรหัสใหม่สำเร็จ */
export async function consumeOpenEmailOtps(
  email: string,
  purpose: OtpPurpose,
  consumedAt: string,
  exceptId: string,
  db: Queryable = getDb(),
): Promise<void> {
  await db.query(
    `UPDATE email_otps
     SET consumed_at = $1
     WHERE email = $2 AND purpose = $3 AND consumed_at IS NULL AND id <> $4`,
    [consumedAt, email, purpose, exceptId],
  );
}

export async function deleteEmailOtp(
  id: string,
  db: Queryable = getDb(),
): Promise<void> {
  await db.query("DELETE FROM email_otps WHERE id = $1", [id]);
}

export async function deleteEmailOtpsOlderThan(
  beforeIso: string,
  db: Queryable = getDb(),
): Promise<void> {
  await db.query("DELETE FROM email_otps WHERE created_at < $1", [beforeIso]);
}
