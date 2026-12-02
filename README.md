# Sindy — ผู้ช่วยจัดการตารางสอนและรายได้

เว็บแอปสำหรับครูสอนพิเศษ (template `tutor`) ที่ออกแบบ mobile-first
เน้นกรอกเร็ว ดูข้อมูลง่าย และคำนวณรายได้ถูกต้องเป็นสตางค์

> เอกสารบังคับอ่านก่อนแก้โค้ด: [`AGENT.md`](./AGENT.md) · ความต้องการผลิตภัณฑ์: [`requirement.md`](./requirement.md)
> API contract: [`docs/openapi.yaml`](./docs/openapi.yaml)

## ฟีเจอร์ที่ทำแล้ว

- **ลงตารางเดี่ยว** — เลือกนักเรียน วันที่ เวลา ราคา (ต่อชั่วโมง/ต่อครั้ง) พร้อม prefill ราคาล่าสุด
- **คลาสต่อเนื่อง (series)** — เลือกวันในสัปดาห์ + ช่วงวันที่ ระบบสร้าง occurrence ทั้งหมด
  - ราคาเหมา (package) กระจายเศษให้ยอดรวมเท่าราคาเหมาเป๊ะ
  - cancel ครั้งเดียวไม่ reprice ครั้งอื่น
- **ดูตาราง** — รายวัน / สัปดาห์ / เดือน, กรองนักเรียน, สรุปชั่วโมง/รายได้
- **Cancel / Uncancel / Delete** — cancel เป็น soft state, uncancel ตรวจ overlap ใหม่, delete มี confirmation
- **รายได้** — สรุปตามช่วง/รายวัน/รายนักเรียน (ตัด cancelled ออกทุกยอด)
- **นักเรียน** — เพิ่ม/แก้/ลบ พร้อมสถิติ
- **ตั้งค่า** — ชื่อ, ราคาเริ่มต้น, logout
- **สมัคร/เข้าสู่ระบบด้วยอีเมล + OTP** — ยืนยันอีเมล 6 หลักก่อนสร้างบัญชี (LINE ยังไม่ทำ)
- **API + Swagger UI** — ที่ `/api/docs`

## เทคโนโลยี

- Next.js 16 (App Router) + React 19 + TypeScript
- Tailwind CSS 4
- PostgreSQL ผ่าน `pg` + `DB_URL` (Supabase **session pooler**); ถ้าไม่ตั้ง `DB_URL` จะ fallback เป็น SQLite local ผ่าน `node:sqlite`
- Zod 4, Vitest 3
- OpenAPI 3.1 + Swagger UI
- Schema: Supabase Postgres schema `sindy` (สร้างอัตโนมัติเมื่อเชื่อมต่อครั้งแรก) + RLS ใน `supabase/migrations/0001_init.sql`

## เริ่มใช้งาน

ต้องใช้ **Node.js 22.5+** (แนะนำ 24) และ **pnpm**

```bash
pnpm install
pnpm dev
```

เปิด http://localhost:3000 → สมัครด้วยอีเมล (หรือเข้าสู่ระบบด้วยอีเมล)
ระบบจะส่งรหัส OTP 6 หลักไปยังอีเมล; ในโหมด dev ถ้ายังไม่ตั้งค่า `RESEND_API_KEY`
รหัสจะแสดงใน terminal ที่รัน `pnpm dev`

ข้อมูลเก็บใน Supabase Postgres เมื่อตั้ง `DB_URL` (session pooler) — schema `sindy`
ถูกสร้างอัตโนมัติเมื่อมีการเชื่อมต่อครั้งแรก ถ้าไม่ตั้ง `DB_URL` จะ fallback ไป SQLite
ที่ `.data/sindy.db` (สร้างอัตโนมัติ, อยู่ใน `.gitignore`)

> โปรไฟล์ที่สร้างด้วยโหมดเดิม (ก่อนมีอีเมล) จะไม่มีอีเมลและเข้าสู่ระบบด้วยอีเมลไม่ได้
> ถ้าเป็นข้อมูลทดสอบสามารถลบ `.data/sindy.db` แล้วเริ่มใหม่ได้

### คำสั่ง

```bash
pnpm dev              # dev server
pnpm build            # production build
pnpm start            # รัน production build
pnpm test             # unit tests
pnpm test:coverage    # coverage (money/series/auth/revenue ≥ 90% lines)
pnpm lint             # ESLint
pnpm typecheck        # tsc --noEmit
```

### Environment variables

คัดลอกจาก `.env.example` ได้ (ไม่บังคับสำหรับ local):

| Variable | ค่าเริ่มต้น | หมายเหตุ |
| --- | --- | --- |
| `DB_URL` | — | Postgres URI ของ Supabase (ใช้ **session pooler** port 5432) — ถ้าไม่ตั้งจะใช้ SQLite |
| `DB_POOL_MAX` | `5` | จำนวน connection สูงสุดใน pool |
| `SINDY_DB_PATH` | `.data/sindy.db` | path ของ SQLite (ใช้เมื่อไม่มี `DB_URL`) |
| `SESSION_SECRET` | dev fallback | **ต้องตั้งใน production** |
| `OTP_SECRET` | ใช้ `SESSION_SECRET` | secret สำหรับ hash รหัส OTP |
| `APP_TIMEZONE` | `Asia/Bangkok` | timezone ของ user ใหม่ |
| `EMAIL_PROVIDER` | `console` | `console` (dev) หรือ `resend` |
| `EMAIL_FROM` | — | ผู้ส่งอีเมล เช่น `Sindy <no-reply@yourdomain.com>` (ต้องเป็นโดเมนที่ verify ใน Resend; โหมดทดสอบใช้ `onboarding@resend.dev` ได้เฉพาะอีเมลเจ้าของบัญชี) |
| `RESEND_API_KEY` | — | ต้องตั้งเมื่อใช้ `EMAIL_PROVIDER=resend` |

## โครงสร้างโดยย่อ

```
src/app/(app)        หน้าเว็บที่ต้อง login
src/app/api          REST route handlers
src/components       UI + ฟอร์ม (client)
src/lib              money, datetime, series math, validation, template registry
src/server/services  business logic ทั้งหมด (web/API เรียกชุดเดียวกัน)
src/server/repos     SQL ผ่าน adapter `Queryable` (Postgres/SQLite) — service ไม่ต้องรู้ dialect
src/server/email     ช่องทางส่งอีเมล OTP (console/resend)
supabase/migrations  Postgres schema + RLS (schema `sindy`)
docs/openapi.yaml    API contract
```

## กติกาสำคัญ

- เงินเป็น **integer สตางค์** เสมอ; แปลงบาทที่ขอบ UI/API
- ตาราง `cancelled` ไม่ถูกนับในรายได้/ชั่วโมงรวมทุกที่
- Overlap ใช้ช่วง `[start, end)` และบล็อกด้วย `409 SCHEDULE_OVERLAP`
- สร้าง/แก้ series เป็น transaction; ถ้า occurrence ใดชนจะไม่บันทึกทั้งชุด
- ทุก query กรอง `user_id` จาก session (ไม่รับจาก body)

## ข้อจำกัดของเวอร์ชันนี้

- **Auth ฝั่งเว็บเป็นอีเมล + OTP**: สมัคร/เข้าสู่ระบบด้วยอีเมลและยืนยันรหัส 6 หลัก
  (หมดอายุ 10 นาที, ขอใหม่ได้หลัง 60 วินาที, ผิดได้ 5 ครั้ง) — ข้อมูลยังแยกตาม `user_id`
  ส่วน production ควรใช้ผู้ให้บริการอีเมลจริง (`EMAIL_PROVIDER=resend`) และเชื่อม LINE/LIFF ภายหลัง
- **LINE Chat ยังไม่ทำ** ตามคำสั่งงาน; endpoint `/api/line/webhook` และ intent parser จะเพิ่มภายหลัง
  โดยเรียก service ชุดเดียวกัน
- ยังไม่มี reminder, ระบบชำระเงิน, ใบเสร็จ (อยู่นอก scope)

## ทดสอบ

```bash
pnpm test
pnpm test:coverage
```

ชุดทดสอบครอบคลุม money, timezone, occurrence/package allocation, revenue (ตัด cancelled),
overlap, cancel/uncancel, prefill, series create/update และ template guard
