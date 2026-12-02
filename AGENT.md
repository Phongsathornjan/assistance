# AGENT.md — Sindy

> คู่มือสำหรับ AI agent และนักพัฒนา: **อ่านไฟล์นี้ก่อนแก้โค้ดทุกครั้ง**
>
> เอกสารที่เกี่ยวข้อง:
>
> - [`requirement.md`](./requirement.md) — ความต้องการผลิตภัณฑ์ (Product Requirements)
> - `docs/openapi.yaml` — API contract (Swagger/OpenAPI) — จะสร้างเมื่อเริ่ม scaffold API
>
> สถานะ repo ณ วันที่เขียน: **implemented MVP เว็บแล้ว** (Next.js + Supabase Postgres ผ่าน session pooler, fallback SQLite สำหรับ test/local)
> Auth ฝั่งเว็บใช้ **อีเมล + OTP** (สมัคร/เข้าสู่ระบบ); LINE Chat ยังไม่ทำในเวอร์ชันนี้
> (ผู้ใช้แจ้งว่า "LINE chat ยังไม่ต้อง") — endpoint LINE ถูกยกเลิกชั่วคราวและบันทึกไว้ใน TBD

---

## 0. กฎเหล็ก (MUST)

### กฎข้อ 1 — อัปเดตเอกสารทุกครั้งที่แก้โค้ดหรือเปลี่ยน logic หลัก

ทุกครั้งที่มีการแก้โค้ด หรือเปลี่ยน logic หลัก ต้องอัปเดต **ทั้ง 2 ไฟล์นี้ใน change เดียวกัน**:

1. `AGENT.md` — สถาปัตยกรรม, กฎ, โครงสร้าง, คำสั่ง, พฤติกรรมที่เปลี่ยน
2. Swagger (`docs/openapi.yaml` + Swagger UI) — endpoint, request/response, error, ตัวอย่าง

ถ้าเปลี่ยนพฤติกรรมที่ผู้ใช้เห็น (feature, validation, การคำนวณเงิน, การ cancel) ต้องอัปเดต `requirement.md` ด้วย

**ความหมายของ "logic หลัก":**

- การคำนวณรายได้ / ราคา / ชั่วโมง / การปัดเศษ
- การสร้าง series และ occurrence
- การ cancel / uncancel / delete
- กติกา overlap, prefill, validation
- สิทธิ์ตาม template และ feature flags
- data model, migration, API contract
- environment variables, คำสั่งรัน, โครงสร้างโฟลเดอร์

**ตารางว่าเปลี่ยนอะไร ต้องอัปเดตอะไร:**

| สิ่งที่เปลี่ยน | AGENT.md | Swagger | requirement.md |
| --- | :---: | :---: | :---: |
| เพิ่ม/แก้ endpoint | ✅ | ✅ | ถ้ามีผลกับผู้ใช้ |
| เปลี่ยน request/response/error | ✅ | ✅ | ถ้ามีผลกับผู้ใช้ |
| เปลี่ยนสูตรเงิน/รายได้ | ✅ | — | ✅ |
| เปลี่ยนกติกา cancel / series | ✅ | — | ✅ |
| เพิ่ม template / feature flag | ✅ | ✅ | ✅ |
| เพิ่ม env var / คำสั่ง / dependency | ✅ | — | — |
| refactor ล้วน ๆ ไม่เปลี่ยนพฤติกรรม | ถ้าโครงสร้างเปลี่ยน | — | — |

> **ห้ามปิดงาน** ถ้าเอกสารยังไม่ตรงกับโค้ด

---

### กฎข้อ 2 — เขียนและรัน unit test ทุกครั้งที่เพิ่ม function/module ใหม่

- ทุก function/module ใหม่ ต้องมี unit test ใน change เดียวกัน
- ต้องรัน `pnpm test` ทุกครั้ง และต้องผ่านก่อนถือว่างานเสร็จ
- ถ้ารัน test ไม่ได้ (เช่น ยังไม่ scaffold) ต้องรายงานเหตุผลชัดเจน **ห้ามบอกว่าเสร็จ**
- Module ที่เกี่ยวกับเงิน/รายได้/series ต้องมี coverage ≥ 90%
- Bug fix ต้องมี regression test ที่ fail ก่อนแก้ และผ่านหลังแก้
- ห้ามใช้ test ที่ต้องต่อ network/DB จริงเป็น unit test (ใช้ integration test แยก)

---

### กฎข้อ 3 — requirement.md คือความจริงของผลิตภัณฑ์

- ถ้าโค้ดกับ `requirement.md` ไม่ตรงกัน ให้หยุดและถามก่อนตัดสินใจ
- ห้ามเปลี่ยน behavior ที่ผู้ใช้เห็นโดยไม่อัปเดต `requirement.md`
- Acceptance Criteria ใน `requirement.md` ต้องมี test รองรับเมื่อ implement แล้ว

---

## 1. ภาพรวมโปรเจ็ค

**Sindy** คือผู้ช่วยส่วนตัว (Personal Assistant) สำหรับอาชีพอิสระ ช่วยจัดการตารางงานและรายได้ ผ่าน 2 ช่องทาง:

1. **Web / Webview (LIFF)** — ใช้งานผ่านเบราว์เซอร์หรือ LINE
2. **LINE Chat** — พิมพ์คำสั่งในแชท แล้วระบบตีความและเรียก service เดียวกัน

ระบบออกแบบให้รองรับ **หลายอาชีพผ่าน Template** โดยแต่ละ template มีเมนู หน้าเว็บ และ feature flags ไม่เหมือนกัน

**Template ที่รองรับตอนนี้:** `tutor` (ครูสอนพิเศษ) เท่านั้น
**Template ในอนาคต:** ต้องเพิ่มได้โดยไม่แก้ logic ของ tutor

### เป้าหมาย MVP

- Tutor ลง/ดู/แก้/ยกเลิกตารางสอนได้ทั้ง Web และ LINE
- ลงตารางแบบ class (series) ได้ และคำนวณราคาเหมาเป็นต่อชั่วโมงถูกต้อง
- ตารางที่ cancel ไม่ถูกนำมาคำนวณรายได้
- ข้อมูลของผู้ใช้แยกจากกันอย่างเด็ดขาด

---

## 2. Tech Stack

| Layer | Technology | หมายเหตุ |
| --- | --- | --- |
| Frontend | Next.js 16 (App Router) + TypeScript | mobile-first, ทดสอบที่ 390px และ 1280px |
| UI | Tailwind CSS 4 | design tokens ใน `src/app/globals.css` |
| Backend | Next.js Route Handlers + Server Actions | route handler เรียก service ชั้นในเท่านั้น |
| Database | PostgreSQL ผ่าน `pg` + `DB_URL` (Supabase session pooler); SQLite ผ่าน `node:sqlite` เป็น fallback/test | schema `sindy` ถูกสร้างอัตโนมัติเมื่อเชื่อมต่อครั้งแรก; ถ้าไม่ตั้ง `DB_URL` จะใช้ `.data/sindy.db`; migration/RLS อยู่ใน `supabase/migrations/` |
| Auth | Email + OTP 6 หลัก + Session cookie (HMAC-SHA256) | สมัคร/เข้าสู่ระบบด้วยอีเมล; OTP hash ด้วย HMAC, หมดอายุ 10 นาที; LINE/LIFF เป็นขั้นถัดไป |
| Security | server-side ownership check ทุก service | ทุก query กรอง `user_id` จาก session |
| LINE | ยังไม่ implement | deferred ตามคำสั่งงาน; จะเรียก service ชุดเดียวกัน |
| Validation | Zod 4 | schema ใช้ร่วม web/API และอนาคต LINE |
| Test | Vitest 3 + coverage-v8 | unit test + in-memory SQLite, ไม่ต่อ network |
| API Docs | OpenAPI 3.1 + Swagger UI | `docs/openapi.yaml`, UI ที่ `/api/docs` |
| Money | integer สตางค์ (satang) | ห้ามใช้ float |

> Package manager: **pnpm** (มี `pnpm-lock.yaml`); ใช้ `pnpm <script>` แทน `npm run`

---

## 3. สถาปัตยกรรม

### 3.1 หลักการสำคัญ (Non-negotiables)

1. **Business logic อยู่ที่เดียว** — Web และ LINE ต้องเรียก service ชุดเดียวกัน ห้ามคำนวณซ้ำใน route handler, component หรือ LINE handler
2. **Template เป็น config** — เมนู/หน้า/feature มาจาก registry เดียว
3. **เงินเป็น integer สตางค์** — แปลงจากบาทที่ผู้ใช้กรอกที่ขอบ UI/API เท่านั้น
4. **เวลาเก็บ UTC** — แสดงผล/ตีความวันที่ตาม timezone ของผู้ใช้ (`Asia/Bangkok` เป็นค่าเริ่มต้น)
5. **User isolation** — ทุก query ต้องกรอง `user_id` และมี RLS เป็นด่านที่สอง
6. **Cancel เป็น soft state** — ไม่ลบประวัติ และต้องตัดออกจากรายได้ทุกที่
7. **Series ตรึงราคาตอนสร้าง** — cancel occurrence หนึ่งต้องไม่เปลี่ยนราคาของ occurrence อื่น
8. **Transaction** — สร้าง series + occurrences ต้อง atomic (all-or-nothing)
9. **Validation ใช้ Zod ร่วมกัน** — web/LINE ใช้ schema เดียวกัน

### 3.2 เส้นทางเรียกใช้งาน

```
Web / LIFF ─────────┐
                    ├─> Route Handlers / Server Actions
LINE Webhook ───────┘            │
                                 ▼
                        Service Layer (business logic)
                                 │
                                 ▼
                        Repository / Supabase client
                                 │
                                 ▼
                        Supabase Postgres (+ RLS)
```

**ห้าม:**

- Route handler เรียก Supabase ตรง ๆ เพื่อคำนวณเงิน
- LINE handler มีสูตรคำนวณของตัวเอง
- Component มี logic ตัดสินใจเรื่อง cancel/ราคา

### 3.3 โครงสร้างโฟลเดอร์เป้าหมาย

```
src/
  app/
    (app)/                     # หน้าที่ต้อง login (มี header + bottom nav)
      dashboard/page.tsx
      schedules/page.tsx
      schedules/new/page.tsx
      schedules/new-series/page.tsx
      schedules/[id]/page.tsx
      schedules/[id]/edit/page.tsx
      series/[id]/page.tsx
      series/[id]/edit/page.tsx
      revenue/page.tsx
      students/page.tsx
      settings/page.tsx
    login/
      page.tsx                 # เข้าสู่ระบบด้วยอีเมล (ขอ OTP)
      actions.ts               # server actions: request/verify OTP, resend, logout
    signup/
      page.tsx                 # สมัครด้วยชื่อ + อีเมล (ขอ OTP)
    verify/
      page.tsx                 # กรอกรหัส OTP
    api/
      docs/route.ts            # Swagger UI
      openapi/route.ts         # เสิร์ฟ docs/openapi.yaml
      me/route.ts
      prefill/route.ts
      revenue/route.ts
      students/route.ts
      students/[id]/route.ts
      schedules/route.ts
      schedules/[id]/route.ts
      schedules/[id]/cancel/route.ts
      schedules/[id]/uncancel/route.ts
      schedule-series/route.ts
      schedule-series/[id]/route.ts
      templates/me/route.ts
    globals.css
    layout.tsx
    page.tsx
  components/
    app-header.tsx, bottom-nav.tsx, icons.tsx, ui.tsx, auth-shell.tsx
    schedule-form.tsx, series-form.tsx
    time-field.tsx             # ช่องเลือกเวลา 24 ชม. (16.00 น.) ใช้ทั้ง schedule/series
    schedule-card.tsx, schedule-actions.tsx, series-actions.tsx
    month-calendar.tsx         # ปฏิทินรายเดือน (grid จันทร์–อาทิตย์) ใช้ที่ dashboard
    student-manager.tsx, settings-form.tsx
  lib/
    templates/registry.ts
    validation/schedule.ts, series.ts, student.ts, auth.ts, parse.ts
    money.ts                  # บาท↔สตางค์, สูตรรายได้
    datetime.ts               # timezone/date/weekday/format ไทย
    series.ts                 # occurrence + package allocation (pure)
    errors.ts                 # AppError + error code→HTTP status
    api-client.ts
  server/
    auth/session.ts           # HMAC cookie, getSessionUser
    auth/page-auth.ts         # requirePageUser (redirect)
    db/schema.ts              # barrel export: getDb + adapter types
    db/client.ts              # เลือก Postgres (DB_URL) หรือ SQLite fallback
    db/postgres.ts            # pg Pool + session pooler + schema `sindy`
    db/sqlite.ts              # SQLite adapter (test/local) + migration
    db/types.ts               # Queryable interface + แปลงค่า date/time
    email/otp-mailer.ts       # ส่ง OTP ผ่าน console (dev) หรือ Resend
    http.ts                   # handleApi/readJson (401/error mapping)
    repositories/
      user-repository.ts
      email-otp-repository.ts
      student-repository.ts
      schedule-repository.ts
      series-repository.ts
    services/
      auth-service.ts
      template-service.ts
      student-service.ts
      schedule-service.ts
      series-service.ts
      revenue-service.ts
      prefill-service.ts
  types/index.ts
  test/helpers.ts
supabase/
  migrations/0001_init.sql     # Postgres schema `sindy` + RLS (ตรงกับ runtime bootstrap)
docs/
  openapi.yaml
```

> Postgres: schema `sindy` ถูกสร้างด้วย `CREATE SCHEMA/TABLE/INDEX IF NOT EXISTS` ใน
> `src/server/db/postgres.ts` และถูก apply อัตโนมัติเมื่อมี query แรก — ไม่ต้องรัน migration
> ถ้าไม่มี `DB_URL` จะใช้ SQLite (`CREATE TABLE IF NOT EXISTS`) ที่ `.data/sindy.db` แทน

### 3.4 หน้าเว็บ (implemented)

| Route | หน้าที่ |
| --- | --- |
| `/login` | เข้าสู่ระบบด้วยอีเมล (ขอรหัส OTP 6 หลัก) |
| `/signup` | สมัครบัญชี tutor ด้วยชื่อที่ใช้แสดง + อีเมล (ขอรหัส OTP) |
| `/verify` | กรอกรหัส OTP เพื่อยืนยันอีเมลและเข้าสู่ระบบ |
| `/dashboard` | สรุปคาบวันนี้/รายได้วันนี้/คาบเดือนนี้/รายได้เดือนนี้, คาบถัดไป, **ปฏิทินรายเดือน (แตะวันเพื่อเปิดตารางวันนั้น, เลื่อนดูเดือนก่อน/ถัดไปผ่าน `?month=YYYY-MM`)**, ตารางวันนี้, กราฟรายได้สัปดาห์, ทางลัด |
| `/schedules` | ดูวัน/สัปดาห์/เดือน/**ปฏิทิน**, กรองนักเรียน, สรุป, cancel/uncancel/delete เร็ว |
| `/schedules/new` | ฟอร์มลงตารางเดี่ยว + quick add นักเรียน + prefill ราคา |
| `/schedules/new-series` | ฟอร์มคลาสต่อเนื่อง + preview occurrence/ราคาแบบ live |
| `/schedules/[id]` | รายละเอียด + แก้ไข/ยกเลิก/ลบ |
| `/series/[id]` | สรุปคลาส + occurrence ทั้งหมด + ลบทั้งชุด |
| `/revenue` | สรุปรายได้ตามช่วง, รายวัน, รายนักเรียน |
| `/students` | เพิ่ม/แก้/ลบนักเรียน + สถิติ |
| `/settings` | ชื่อ, ราคาเริ่มต้น (prefill), logout, ลิงก์ Swagger |

**Auth (เว็บ = อีเมล + OTP):**

- `/login` รับอีเมล → ตรวจว่ามีบัญชี → สร้าง OTP 6 หลัก (ใช้ได้ 10 นาที) → ส่งอีเมล
- `/signup` รับชื่อที่ใช้แสดง + อีเมล → สร้าง OTP สำหรับสมัคร → ส่งอีเมล
- `/verify` กรอกรหัส → สำเร็จแล้วตั้ง session cookie และเข้า `/dashboard`
- OTP เก็บเป็น **HMAC-SHA256 hash** (`OTP_SECRET` fallback `SESSION_SECRET`) ไม่เก็บ plaintext
- ขอรหัสใหม่ได้หลัง 60 วินาที, จำกัด 5 ครั้ง/ชั่วโมง/อีเมล, พิมพ์ผิดได้ 5 ครั้งต่อรหัส
- รหัสใหม่จะปิดรหัสเก่าที่ค้างอยู่ของอีเมล+purpose เดียวกัน
- ผู้ให้บริการอีเมล: `console` (dev, พิมพ์รหัสใน terminal) หรือ `resend` (production)
- LINE/LIFF ยังไม่ทำ; เมื่อทำจะ map `line_user_id` และไม่ต้องใช้อีเมล OTP

session cookie `sindy_session` = `base64url(payload).HMAC-SHA256` โดย `payload = { sub: userId, exp }`;
secret มาจาก `SESSION_SECRET` (fallback สำหรับ dev)
`getSessionUser()` อ่าน cookie แล้วโหลด user จาก DB ทุกครั้ง — **ไม่รับ userId จาก body/query**
ทุก service ยังคง ownership check ด้วย `user_id` จาก session เหมือนเดิม

**ข้อควรรู้:** โปรไฟล์ที่สร้างด้วยโหมดเลือกโปรไฟล์เดิมไม่มีอีเมล (`users.email` เป็น NULL)
จึงเข้าสู่ระบบด้วยอีเมลไม่ได้; หากเป็นข้อมูลทดสอบให้ลบ `.data/sindy.db` แล้วเริ่มใหม่


---

## 4. ระบบ Template

### 4.1 หลักการ

- Template กำหนด: `key`, ชื่อที่แสดง, เมนู, routes, feature flags
- เก็บใน registry/config ที่เดียว: `src/lib/templates/registry.ts`
- การเพิ่ม template ใหม่ = เพิ่ม config + หน้า/route ของ template นั้น ไม่แก้ logic ของ tutor
- ทุก API ต้องตรวจว่า user มี template และ feature ที่เปิดใช้ก่อนทำงาน

### 4.2 Feature flags ของ tutor

| Flag | ความหมาย |
| --- | --- |
| `schedule.create` | ลงตารางเดี่ยว |
| `schedule.view` | ดูตาราง |
| `schedule.edit` | แก้ไข/จัดตารางเวลา |
| `schedule.cancel` | ยกเลิกตาราง |
| `schedule.series` | ลงตารางแบบ class |
| `revenue.view` | ดูรายได้ |

### 4.3 รูปแบบ config (ตัวอย่าง)

```ts
export type TemplateKey = "tutor";

export type Feature =
  | "schedule.create"
  | "schedule.view"
  | "schedule.edit"
  | "schedule.cancel"
  | "schedule.series"
  | "revenue.view";

export interface TemplateConfig {
  key: TemplateKey;
  name: string;
  features: Feature[];
  menus: { label: string; href: string; feature: Feature }[];
  routes: string[];
}

export const templates: Record<TemplateKey, TemplateConfig> = {
  tutor: {
    key: "tutor",
    name: "Tutor",
    features: [
      "schedule.create",
      "schedule.view",
      "schedule.edit",
      "schedule.cancel",
      "schedule.series",
      "revenue.view",
    ],
    menus: [
      { label: "ตารางสอน", href: "/schedules", feature: "schedule.view" },
      { label: "รายได้", href: "/revenue", feature: "revenue.view" },
    ],
    routes: ["/schedules", "/revenue"],
  },
};
```

### 4.4 กติกาการตรวจสิทธิ์

- ไม่มี session → `401`
- มี session แต่ template ไม่รองรับ feature → `403`
- เข้าถึงข้อมูลของ user อื่น → `404` (ไม่เปิดเผยว่ามีอยู่) หรือ `403` ตามนโยบายที่เลือก
- UI ต้องซ่อนเมนูที่ไม่มีสิทธิ์ แต่ **API ต้องตรวจซ้ำเสมอ** (ห้ามพึ่ง UI)

---

## 5. Business Logic — Tutor

### 5.1 ประเภทราคา

| `price_type` | ใช้กับ | ความหมาย |
| --- | --- | --- |
| `per_hour` | ตารางเดี่ยว / series | ราคาต่อชั่วโมง |
| `per_session` | ตารางเดี่ยว | ราคาต่อครั้ง (ไม่ขึ้นกับเวลา) |
| `package` | series เท่านั้น | ราคาเหมาทั้ง class |

### 5.2 สูตรรายได้

```
per_hour:
  hours = (end_at - start_at) เป็นชั่วโมง (ทศนิยม)
  revenue = price_per_hour × hours

per_session:
  revenue = price_per_session

package (series):
  revenue ต่อ occurrence = ส่วนแบ่งจากราคาเหมา (ดู 5.3)
  revenue รวมทั้ง series = ราคาเหมา (เมื่อยังไม่ cancel)
```

**กติกาเงิน:**

- เก็บเป็น integer สตางค์ (`price_amount_satang`)
- ปัดเศษด้วย `Math.round` ครั้งเดียวที่จุดคำนวณรายได้
- ห้ามใช้ `parseFloat` กับเงินโดยไม่แปลงเป็นสตางค์
- แสดงผลเป็นบาทที่ UI เท่านั้น

### 5.3 การคำนวณ Series (Class)

**Input:** ชื่อ, วันในสัปดาห์, `start_date`, `end_date`, `start_time`, `end_time`, `price_type`, `price_amount`

**ขั้นตอน:**

1. หา occurrence ทุกวันในสัปดาห์ที่ตรง ตั้งแต่ `start_date` ถึง `end_date` (รวมหัวท้าย)
2. `occurrence_count` = จำนวน occurrence
3. `hours_per_session` = (end_time - start_time) / 60
4. ถ้า `per_hour`:
   - `price_per_hour` = ราคาที่กรอก
   - รายได้ต่อ occurrence = `price_per_hour × hours_per_session`
5. ถ้า `package`:
   - `price_per_hour` (เพื่อแสดงผล) = `price_amount / (occurrence_count × hours_per_session)`
   - **รายได้ต่อ occurrence ต้อง allocate จากราคาเหมาโดยตรง** ไม่ใช่ `price_per_hour × hours` เพราะปัดเศษแล้วยอดรวมอาจไม่เท่าราคาเหมา
   - วิธี allocate: `base = floor(price_amount / occurrence_count)` แล้วกระจายเศษ (`price_amount - base × occurrence_count`) ให้ occurrence แรก ๆ ละ 1 สตางค์
   - ทำให้ผลรวม occurrence ทั้งหมด = `price_amount` เป๊ะ

**ตัวอย่าง:**

> ทุกวันอาทิตย์ 1 พ.ย. – 20 ธ.ค. (8 ครั้ง) เวลา 10:00–12:00 (2 ชม./ครั้ง) เหมา 8,000 บาท
>
> - `occurrence_count` = 8
> - `hours_per_session` = 2
> - `price_per_hour` = 8,000 ÷ (8 × 2) = 500 บาท/ชม.
> - รายได้ต่อ occurrence = 8,000 ÷ 8 = 1,000 บาท
> - รวมทั้ง series = 8,000 บาท

**การเก็บราคาลง DB (implemented):**

- `per_hour`: occurrence เก็บ `price_type=per_hour` และ `price_amount_satang = ราคาต่อชั่วโมง`
  รายได้ต่อครั้งคำนวณจาก `ราคาต่อชั่วโมง × ชั่วโมงจริง` ที่ `revenue-service`
- `package`: occurrence เก็บ `price_type=package` และ `price_amount_satang = ส่วนแบ่งที่ allocate แล้ว`
  รายได้ต่อครั้งคือค่านั้นตรง ๆ (ไม่คูณเวลาซ้ำ) ทำให้ผลรวมเท่าราคาเหมาเป๊ะ
- `schedule_series.price_per_hour_satang` เก็บไว้เพื่อแสดงผลเท่านั้น ไม่ใช้คำนวณรายได้ของ package
- แก้ไข series = regenerate occurrence ทั้งชุด; occurrence ที่ `startAt` เดิมและถูก cancel อยู่
  จะคงสถานะ cancelled ไว้ (ถ้าเวลาเปลี่ยนจะกลับเป็น scheduled)

**Edge cases บังคับ:**

- `start_date` = `end_date` และตรงกับ weekday → 1 occurrence
- ช่วงวันที่ไม่มี weekday ที่เลือกเลย → error `SERIES_NO_OCCURRENCE`
- เวลาไม่เต็มชั่วโมง → คำนวณเป็นทศนิยม (เช่น 1:30 = 1.5)
- ราคาเหมาไม่หารลงตัว → กระจายเศษให้ยอดรวมยังเท่าราคาเหมา
- occurrence ใดทับซ้อนตารางเดิม → reject ทั้ง series (ค่าเริ่มต้น MVP) พร้อมระบุรายการที่ชน

### 5.4 Cancel / Uncancel / Delete

- **Cancel** = เปลี่ยน `status` เป็น `cancelled`, เก็บ `cancelled_at`, `cancel_reason` (ถ้ามี)
- ตาราง `cancelled`:
  - ยังอยู่ในประวัติและการดูตาราง
  - **ไม่ถูกนับในรายได้ทุกที่** (web, LINE, API)
  - ไม่ถูกนับในชั่วโมงรวม
- **Uncancel** = กลับเป็น `scheduled`
  - ต้องตรวจ overlap ใหม่ ถ้าชนตารางที่จองไว้แล้ว → `409` และไม่เปลี่ยนสถานะ
  - รายได้ต้องกลับมาคำนวณใหม่ทันที
- **Delete** = hard delete (ต่างจาก cancel) ต้องมี confirmation ที่ UI
- แก้ไขตารางที่ `cancelled`:
  - ห้ามแก้เวลา/ราคา/ชื่อ/นักเรียน จนกว่าจะ uncancel
  - แก้ได้เฉพาะ note/reason (ถ้าต้องการ)
- การ cancel occurrence หนึ่งของ series ต้องไม่ reprice occurrence อื่น

### 5.5 Prefill ราคา

ลำดับความสำคัญ (implemented ใน `prefill-service.ts`):

1. ราคา/ประเภทราคาที่ใช้ล่าสุดกับเด็กคนนั้น (`schedules.created_at DESC`)
2. ค่า default ของ tutor (`users.default_price_type`, `users.default_price_amount_satang`)
3. ว่างให้กรอกเอง

- ถ้าล่าสุดเป็น occurrence ของ package → แปลงเป็น `per_hour = ยอดต่อครั้ง ÷ ชั่วโมง` เพื่อใช้กับตารางเดี่ยว
- ผู้ใช้แก้ไขค่าที่ prefill ได้ก่อนบันทึก (ฟอร์มมี `priceTouched` กันการเขียนทับ)
- Prefill เป็นเพียงค่าเริ่มต้น **ห้ามบันทึกอัตโนมัติโดยผู้ใช้ไม่ได้ยืนยัน**
- ตั้งค่า default ได้ที่ `/settings` (เก็บใน `users` ตามที่ตัดสินใจใน TBD)

### 5.6 Validation

| กติกา | Error code |
| --- | --- |
| `end_at` ต้องหลัง `start_at` | `INVALID_TIME_RANGE` |
| ราคา ≥ 0 | `INVALID_PRICE` |
| ราคา package ต้อง > 0 | `INVALID_PRICE` |
| `start_date` ≤ `end_date` | `INVALID_DATE_RANGE` |
| series ต้องมี occurrence อย่างน้อย 1 | `SERIES_NO_OCCURRENCE` |
| ห้าม overlap กับตารางที่ไม่ cancelled ของ user เดียวกัน | `SCHEDULE_OVERLAP` |
| ต้องเป็นเจ้าของ student/schedule | `NOT_FOUND` / `FORBIDDEN` |
| template ต้องมี feature | `FEATURE_NOT_ALLOWED` |

### 5.7 Overlap (ค่าเริ่มต้น MVP)

- ตรวจเฉพาะตารางของ user คนเดียวกัน
- ไม่นับตาราง `cancelled`
- ใช้ช่วงเวลาแบบ half-open: `[start, end)` — ตารางที่จบแล้วเริ่มต่อทันทีไม่ถือว่าชน
- ตารางเดี่ยว: ชน → `409 SCHEDULE_OVERLAP`
- Series: ตรวจทุก occurrence ก่อนสร้าง ถ้าชนแม้ 1 ครั้ง → reject ทั้งชุด (transaction) และคืนรายการที่ชน
- ถ้าจะเปลี่ยนเป็น "เตือนแต่บันทึกได้" ต้องอัปเดต requirement + tests + AGENT.md

---

## 6. Data Model (สรุป)

> schema จริงต้องตรงกับ migration และ Swagger — อัปเดตเมื่อเปลี่ยน

| Table | Field สำคัญ | หมายเหตุ |
| --- | --- | --- |
| `users` | `id`, `line_user_id?`, `email?`, `email_verified_at?`, `display_name`, `template`, `timezone`, `default_price_type`, `default_price_amount_satang`, `created_at` | 1 user = 1 template ที่ active (MVP); email unique แบบไม่สนตัวพิมพ์; default price ใช้ prefill |
| `email_otps` | `id`, `email`, `purpose` (`signup`/`login`), `display_name?`, `code_hash`, `expires_at`, `consumed_at?`, `attempts`, `created_at` | เก็บเฉพาะ hash; ใช้ยืนยันอีเมลและเข้าสู่ระบบ; ลบข้อมูลเกิน 7 วันแบบ opportunistic |
| `students` | `id`, `user_id`, `name`, `note`, `created_at` | ชื่อเด็ก/คลาส |
| `schedules` | `id`, `user_id`, `student_id`, `series_id?`, `title`, `start_at`, `end_at`, `price_type`, `price_amount_satang`, `status`, `cancelled_at?`, `cancel_reason?`, `note`, `created_at`, `updated_at` | `status`: `scheduled` / `cancelled` |
| `schedule_series` | `id`, `user_id`, `student_id`, `title`, `weekday`, `start_date`, `end_date`, `start_time`, `end_time`, `price_type`, `price_amount_satang`, `hours_per_session`, `occurrence_count`, `price_per_hour_satang`, `created_at` | ราคาต่อหน่วยถูก fix ตอนสร้าง/แก้ทั้งชุด |
| template config | `src/lib/templates/registry.ts` | ไม่มีตาราง DB ในเวอร์ชันนี้ (config เป็น code) |

**ข้อตกลง:**

- ID เป็น UUID (`crypto.randomUUID()`)
- เงินเก็บเป็น integer สตางค์ ชื่อ field ลงท้าย `_satang` (DB) / `Satang` (TS/API)
- เวลาเก็บ ISO 8601 UTC (`timestamptz`); วันที่ของ series เก็บ `date` (YYYY-MM-DD) และตีความใน timezone ผู้ใช้
- API ใช้ JSON `camelCase`; DB ใช้ `snake_case`; แปลงที่ repository
- ทุกตารางที่มีข้อมูลผู้ใช้มี `user_id`; repository/service ทุกตัวกรอง `user_id` จาก session
- Postgres: ใช้ schema **`sindy`** (ไม่ใช้ `public` เพราะ Supabase project อาจมีตารางของแอปอื่น)
  ทุก connection ตั้ง `search_path = sindy, public`; queries ใน repository ไม่ต้อง prefix schema
- Postgres bootstrap อยู่ใน `src/server/db/postgres.ts` (`POSTGRES_SCHEMA_SQL`) และรันอัตโนมัติ
  ครั้งแรกที่มี query (`CREATE SCHEMA/TABLE/INDEX ... IF NOT EXISTS`)
- SQLite (fallback/test) เปิด `PRAGMA foreign_keys = ON` และ `journal_mode = WAL` (ไฟล์จริง)
  และใช้ adapter เดียวกัน (`Queryable`) โดยแปลง `$n` → `?` ให้อัตโนมัติ
- `migrateSchema()` เติมคอลัมน์ `users.email` / `users.email_verified_at` ให้ DB เดิมแบบ idempotent
  และสร้าง unique index `idx_users_email` (case-insensitive, เฉพาะค่าที่ไม่ NULL)
- Postgres/RLS: ใช้ policy ตาม `supabase/migrations/0001_init.sql`; รันด้วย role `postgres`
  (session pooler) จึง bypass RLS — server-side ownership check ยังเป็นด่านหลัก

---

## 7. API Conventions

### 7.1 หลักการ

- REST + JSON
- ทุก endpoint (ยกเว้น webhook/docs) ต้องมี session ที่ถูกต้อง
- ทุก endpoint ต้องตรวจ template feature
- ทุก response ต้องมี schema ใน Swagger
- Error response รูปแบบเดียว:

```json
{
  "error": {
    "code": "SCHEDULE_OVERLAP",
    "message": "ช่วงเวลานี้ทับซ้อนกับตารางที่มีอยู่",
    "details": { "conflicts": [] }
  }
}
```

### 7.2 HTTP status

| Status | ใช้เมื่อ |
| --- | --- |
| `200` | สำเร็จ (GET/PATCH/POST ที่ไม่สร้างใหม่) |
| `201` | สร้างสำเร็จ |
| `400` | validation ไม่ผ่าน |
| `401` | ไม่ได้ login |
| `403` | ไม่มีสิทธิ์/template ไม่รองรับ |
| `404` | ไม่พบข้อมูล หรือไม่ใช่เจ้าของ |
| `409` | conflict (overlap, สถานะไม่ถูกต้อง) |
| `500` | unexpected error |

### 7.3 รายการ endpoint (ต้องตรงกับ Swagger)

| Method | Path | คำอธิบาย |
| --- | --- | --- |
| GET | `/api/templates/me` | template + feature flags ของ user |
| GET | `/api/me` | โปรไฟล์ + ราคาเริ่มต้น |
| PATCH | `/api/me` | แก้ชื่อ/ราคาเริ่มต้น (prefill) |
| GET | `/api/students` | รายชื่อนักเรียน + สถิติ |
| POST | `/api/students` | เพิ่มนักเรียน |
| PATCH | `/api/students/:id` | แก้ไขนักเรียน |
| DELETE | `/api/students/:id` | ลบนักเรียน (409 ถ้ามีตาราง) |
| POST | `/api/schedules` | สร้างตารางเดี่ยว |
| GET | `/api/schedules?from=&to=&studentId=&status=` | ดูตาราง + summary |
| GET | `/api/schedules/:id` | รายละเอียดตาราง |
| PATCH | `/api/schedules/:id` | แก้ไขตาราง |
| DELETE | `/api/schedules/:id` | ลบตาราง (hard delete) |
| POST | `/api/schedules/:id/cancel` | ยกเลิกตาราง (body: `reason?`) |
| POST | `/api/schedules/:id/uncancel` | ยกเลิกการ cancel |
| GET | `/api/prefill?studentId=` | ราคา prefill + source |
| POST | `/api/schedule-series` | สร้างตารางแบบ class |
| GET | `/api/schedule-series/:id` | ดูรายละเอียด series + occurrences |
| PATCH | `/api/schedule-series/:id` | แก้ไขทั้งชุด |
| DELETE | `/api/schedule-series/:id` | ลบทั้งชุด |
| GET | `/api/revenue?from=&to=&studentId=` | สรุปรายได้ (ไม่นับ cancelled) |
| GET | `/api/docs` | Swagger UI |
| GET | `/api/openapi` | OpenAPI YAML |
| ~~POST~~ | ~~`/api/line/webhook`~~ | **deferred** — LINE Chat ยังไม่ทำในเวอร์ชันนี้ |

> การขอ/ยืนยัน OTP ทำผ่าน **server actions** ของหน้า `/login`, `/signup`, `/verify`
> (ยังไม่มี public auth API) — ถ้าเพิ่ม API ภายหลังต้องอัปเดต Swagger พร้อมกัน

**Response ของ list (implemented):**

- `GET /api/students` → `{ "students": [...] }`
- `GET /api/schedules` → `{ "schedules": [...], "summary": {...} }`
- `GET /api/revenue` → `RevenueSummary` ตรง ๆ
- `POST /api/schedule-series` และ `GET/PATCH` → `{ "series": {...}, "occurrences": [...] }`
- `GET /api/prefill` → `{ "priceType", "priceAmountSatang", "source" }`

### 7.4 Swagger Rules

- Source of truth: `docs/openapi.yaml`
- Swagger UI: `/api/docs` (หรือ route ที่ตกลง)
- ทุก endpoint ต้องมี:
  - summary + description
  - auth requirement
  - path/query/body schema
  - response 200/201, 400, 401, 403, 404, 409 (ตามจริง)
  - ตัวอย่าง request/response
- เปลี่ยน API → อัปเดต `docs/openapi.yaml` ใน PR เดียวกัน
- ถ้า generate types จาก OpenAPI ต้อง regenerate และ commit

---

## 8. LINE Chat

> **สถานะ: ยังไม่ implement ในเวอร์ชันนี้** ตามคำสั่งงาน ("LINE chat ยังไม่ต้อง")
> กติกาด้านล่างคือเป้าหมายเมื่อเปิดใช้งาน — ห้าม implement ใหม่ซ้ำนอก service layer
> เมื่อทำจริงต้องเพิ่ม `/api/line/webhook` (verify `x-line-signature`), intent parser,
> idempotency ด้วย `webhookEventId` และอัปเดต Swagger/AGENT/requirement พร้อมกัน

### 8.1 หลักการ

- รับ event ผ่าน `POST /api/line/webhook`
- **Verify `x-line-signature`** ด้วย raw body + channel secret ทุกครั้ง
- ใช้ `webhookEventId` เพื่อ idempotency (กัน event ซ้ำ)
- ตีความข้อความเป็น intent ที่มี type ชัดเจน แล้วเรียก service เดียวกับ web
- ตอบกลับเป็นข้อความสรุปผล (สำเร็จ/ผิดพลาด/ข้อมูลที่บันทึก)
- ห้าม log ข้อมูลอ่อนไหว/ข้อความเต็มของผู้ใช้

### 8.2 Intent ที่ต้องรองรับ (tutor)

| Intent | ตัวอย่าง |
| --- | --- |
| `schedule.create` | "ลงตารางสอนน้องมิว พรุ่งนี้ 17:00-18:30 ชั่วโมงละ 500" |
| `schedule.view` | "ดูตารางวันนี้ / อาทิตย์นี้" |
| `schedule.cancel` | "ยกเลิกตารางวันศุกร์" |
| `schedule.series` | "ลงคลาสทุกวันอาทิตย์ 1 พ.ย. ถึง 20 ธ.ค. เหมา 8000" |

### 8.3 กติกา

- วันที่/เวลาที่กำกวม → ถามยืนยันก่อนบันทึก
- ตีความวันที่ใน timezone ของ user (`Asia/Bangkok` ค่าเริ่มต้น)
- คำสั่งที่กระทบเงิน/การลบ ต้องสรุปและยืนยัน
- ถ้า service ตอบ error → แปลงเป็นข้อความที่ผู้ใช้เข้าใจ ไม่ leak stack trace
- LINE handler ต้องบาง: parse → validate → call service → format reply

---

## 9. Security & Data Integrity

- เปิด RLS ทุกตารางที่มีข้อมูลผู้ใช้
- Service role key ใช้เฉพาะฝั่ง server ห้ามส่งไป client
- ทุก query/service ต้องตรวจ `user_id` จาก session ไม่ใช่จาก request body
- LINE userId ต้อง map กับ user ใน DB ไม่รับ userId จากผู้ใช้โดยตรง
- ห้าม commit `.env`, secret, token
- สร้าง series ใน transaction เดียว
- ใช้ constraint ใน DB เสริม (price ≥ 0, end > start, status enum)
- Rate limit webhook และ endpoint ที่เขียนข้อมูล (ถ้าทำได้)

---

## 10. Testing

### 10.1 Framework และตำแหน่ง

- Vitest (ค่าเริ่มต้น) + `@vitest/coverage-v8`
- วาง test ข้างไฟล์ (`*.test.ts`) หรือ `tests/unit/` — เลือกแบบเดียวทั้งโปรเจ็ค
- Unit test ต้องไม่ต่อ network/DB จริง — ใช้ in-memory SQLite ผ่าน `makeDb()` (`createDatabase(":memory:")`)
- Integration test (Supabase) แยกและรันเมื่อจำเป็น และต้องลบข้อมูลทดสอบหลังรัน

### 10.2 Test ที่บังคับ

| กลุ่ม | ต้องทดสอบ |
| --- | --- |
| Money | แปลงบาท↔สตางค์, ปัดเศษ, 1.5 ชม. × 500 = 750 |
| Revenue | per_hour, per_session, package, cancelled ไม่ถูกนับ |
| Series | นับ occurrence, weekday, start=end, ไม่มีวันตรง, เศษนาที |
| Package allocation | ผลรวม occurrence = ราคาเหมา, เศษกระจายถูก |
| Cancel/Uncancel | สถานะ, รายได้ลด/เพิ่ม, overlap ตอน uncancel |
| Prefill | ล่าสุดของเด็ก → default → ว่าง |
| Auth/OTP | ส่ง OTP, hash ไม่เก็บ plaintext, หมดอายุ, ใช้ซ้ำไม่ได้, ผิด 5 ครั้ง, rate limit, สร้าง/เข้าสู่ระบบด้วยอีเมล |
| Template guard | feature ไม่มี → 403 |
| LINE intent | คำสั่งไทย, วันที่กำกวม, error handling |

### 10.3 คำสั่ง

```bash
pnpm test                 # ต้องรันทุกครั้งหลังเพิ่ม/แก้ function
pnpm test:coverage        # ตรวจ coverage
pnpm lint
pnpm typecheck
pnpm build
```

> สถานะ 2026-12-02: `pnpm test` ผ่าน 87 tests, coverage 94.65% lines
> (`money.ts`, `series.ts`, `auth-service.ts`, `otp-mailer.ts`, `revenue-service.ts`, `series-service.ts` ≥ 90% lines)
> และ `pnpm lint`, `pnpm typecheck`, `pnpm build` ผ่าน

### 10.4 Coverage

- `src/lib/money.ts`, `src/server/services/auth-service.ts`, `src/server/email/otp-mailer.ts`,
  `src/server/services/revenue-service.ts`, `src/server/services/series-service.ts` ≥ 90%
- Module อื่นตามความเหมาะสม แต่ต้องมี test สำหรับ happy path + error path

---

## 11. Environment Variables (เป้าหมาย)

| Variable | ใช้ที่ | หมายเหตุ |
| --- | --- | --- |
| `DB_URL` | server only | Postgres URI (Supabase **session pooler** port 5432); ถ้าไม่ตั้งจะ fallback SQLite |
| `DB_POOL_MAX` | server only | จำนวน connection สูงสุดของ pg pool (default 5) |
| `SINDY_DB_PATH` | server only | default `.data/sindy.db`; ใช้เมื่อไม่มี `DB_URL` และใช้ `:memory:` ใน test |
| `SESSION_SECRET` | server only | ใช้ HMAC sign session cookie; production ต้องตั้งค่า |
| `OTP_SECRET` | server only | ใช้ hash รหัส OTP; ถ้าไม่ตั้งจะ fallback `SESSION_SECRET` |
| `APP_TIMEZONE` | server | default `Asia/Bangkok`; ใช้ตอนสร้าง user ใหม่ |
| `EMAIL_PROVIDER` | server only | `console` (dev) หรือ `resend`; ค่าเริ่มต้นคือ `console` หรือ `resend` เมื่อมี `RESEND_API_KEY` |
| `EMAIL_FROM` | server only | ผู้ส่งอีเมล เช่น `Sindy <no-reply@yourdomain.com>` (ต้องตั้งเมื่อใช้ resend) |
| `RESEND_API_KEY` | server only | API key ของ Resend; ห้าม expose ฝั่ง client |
| `NEXT_PUBLIC_APP_URL` | client | ใช้สร้าง URL (อนาคต LIFF) |
| `NEXT_PUBLIC_SUPABASE_URL` | client/server | ยังไม่ใช้ (เตรียมไว้) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | client/server | ยังไม่ใช้ (เตรียมไว้) |
| `SUPABASE_SERVICE_ROLE_KEY` | server only | ยังไม่ใช้ (เตรียมไว้) ห้าม expose |
| `LINE_CHANNEL_ACCESS_TOKEN` | server only | ยังไม่ใช้ (deferred) |
| `LINE_CHANNEL_SECRET` | server only | ยังไม่ใช้ (deferred) |
| `NEXT_PUBLIC_LIFF_ID` | client | ยังไม่ใช้ (deferred) |

- เก็บตัวอย่างใน `.env.example` (ห้ามใส่ค่าจริง)
- เพิ่ม env ใหม่ → อัปเดต AGENT.md + `.env.example`
- `.data/`, `.env`, coverage ถูก ignore ใน `.gitignore`

---

## 12. Definition of Done (ทุกงาน)

- [ ] อ่าน `AGENT.md` + `requirement.md` + Swagger ที่เกี่ยวข้องแล้ว
- [ ] ไม่มี business logic ซ้ำนอก service layer
- [ ] มี validation (Zod) และ error code ชัดเจน
- [ ] มี unit test ของ function/module ใหม่
- [ ] รัน `pnpm test` ผ่าน (แนบผลใน PR/รายงาน)
- [ ] รัน lint/typecheck/build ผ่าน (ถ้ามี)
- [ ] อัปเดต Swagger (`docs/openapi.yaml`) ถ้าแตะ API
- [ ] อัปเดต `AGENT.md` ถ้าแตะ logic/โครงสร้าง/คำสั่ง/env
- [ ] อัปเดต `requirement.md` ถ้าเปลี่ยน behavior ที่ผู้ใช้เห็น
- [ ] migration + RLS ครบ (ถ้าแตะ DB)
- [ ] ไม่มี secret/PII ใน log หรือ commit
- [ ] Web และ LINE เรียก service เดียวกัน (ถ้าเป็น feature ที่ใช้ทั้งสองช่องทาง)

---

## 13. ข้อห้าม (Don'ts)

- ❌ ห้ามคำนวณเงินด้วย float
- ❌ ห้ามเขียนสูตรรายได้ซ้ำใน UI, route handler หรือ LINE handler
- ❌ ห้ามลบตารางที่ cancel แล้วโดยไม่มีการยืนยัน
- ❌ ห้ามนับตาราง `cancelled` ในรายได้หรือชั่วโมงรวม
- ❌ ห้าม reprice occurrence อื่นเมื่อ cancel occurrence หนึ่ง
- ❌ ห้ามใช้ `user_id` จาก request body โดยไม่ตรวจ session
- ❌ ห้ามเพิ่ม template ใหม่โดยแก้ `if (template === "tutor")` กระจายในโค้ด
- ❌ ห้าม merge โดยไม่รัน test
- ❌ ห้ามปล่อย Swagger/AGENT.md ล้าสมัย
- ❌ ห้าม commit `.env` หรือ secret

---

## 14. ข้อตกลงที่ตัดสินใจแล้ว (เดิม TBD)

1. **Overlap:** บล็อกเสมอ (409 `SCHEDULE_OVERLAP`), ใช้ half-open `[start, end)`
2. **Uncancel:** ตรวจ overlap ใหม่และบล็อกถ้าชน
3. **แก้ไข series:** แก้ทั้งชุด (regenerate); occurrence ที่ cancel และเวลาเดิมจะคงสถานะ
   — รองรับราย occurrence ผ่าน API ของ schedule เดี่ยว (แก้/ยกเลิก/ลบได้)
4. **ที่เก็บ default ราคา:** field ใน `users` (`default_price_type`, `default_price_amount_satang`) + หน้า `/settings`
5. **การลบ series:** hard delete ทั้งชุดพร้อม occurrences (UI มี confirmation)
6. **สิทธิ์เข้าถึงข้อมูลคนอื่น:** คืน 404 (ไม่เปิดเผยว่ามีอยู่)
7. **LINE Chat:** เลื่อนออกไป; ยังไม่มี endpoint/handler ในเวอร์ชันนี้

> รายการที่เปลี่ยนในอนาคตต้องอัปเดต `requirement.md`, `AGENT.md`, Swagger และ test พร้อมกัน

---

## 15. Change Log

| วันที่ | สิ่งที่เปลี่ยน |
| --- | --- |
| 2026-12-02 | สร้าง AGENT.md: กฎการอัปเดตเอกสาร/Swagger, กฎการรัน unit test, ภาพรวมสถาปัตยกรรม, template, business logic, testing, DoD |
| 2026-12-02 | Implement MVP เว็บ: Next.js 16 + Tailwind 4 + SQLite (`node:sqlite`), session cookie auth, หน้า dashboard/schedules/series/revenue/students/settings, API ตามตาราง 7.3, OpenAPI + Swagger UI, unit tests 58 tests, Postgres/RLS migration สำหรับ production; LINE Chat deferred |
| 2026-12-02 | เปลี่ยนช่องกรอกเวลาในฟอร์ม schedule/series จาก `<input type="time">` เป็น `TimeField` แบบ 24 ชั่วโมง (16.00 น.) แทน AM/PM; เพิ่ม `formatTimeThai` + unit test |
| 2026-12-02 | หน้าแรก: เปลี่ยนการ์ดสรุปเป็น คาบวันนี้ / รายได้วันนี้ / คาบเดือนนี้ / รายได้เดือนนี้ |
| 2026-12-02 | หน้าแรก: เพิ่มปฏิทินรายเดือน (`MonthCalendar`) แสดงจุดมีสอน/ยกเลิกต่อวัน, วันนี้ highlighted, เลื่อนเดือนผ่าน `?month=YYYY-MM`, แตะวันไป `/schedules?view=day&date=`; เพิ่ม `calendarGrid()` + unit test (รวม 60 tests) |
| 2026-12-02 | หน้าตาราง: เพิ่มมุมมอง `view=calendar` (tab "ปฏิทิน") ใช้ `MonthCalendar` ร่วมกับ dashboard, แตะวันไปมุมมองวันเดิม, คงตัวกรองนักเรียน; `MonthCalendar` เพิ่ม prop `showHeader` เพื่อไม่ให้ซ้ำกับตัวเลื่อนเดือนของหน้า |
| 2026-12-02 | Auth เว็บ: เปลี่ยนจากเลือกโปรไฟล์เป็น **อีเมล + OTP** — เพิ่ม `/signup`, `/verify`, `auth-service`, `email_otps` table, hash OTP, rate limit 60s/5 ครั้งต่อชั่วโมง, ผิด 5 ครั้ง, ผู้ส่งอีเมล console/resend; เพิ่ม `users.email`, `users.email_verified_at` + migration; LINE ยัง deferred |
| 2026-12-02 | เปลี่ยน DB runtime เป็น **Supabase Postgres ผ่าน session pooler (`DB_URL`)** — เพิ่ม `pg` pool + `Queryable` adapter (async), repository/service เป็น async ทั้งหมด, schema `sindy` สร้างอัตโนมัติ, type parser ให้ date/time/timestamptz/numeric คืนค่าเป็น string/number เหมือนเดิม; คง SQLite in-memory เป็น test/local fallback (`SINDY_DB_PATH`); อัปเดต `.env.example`, README, migration |
| 2026-12-02 | Resend: อ่าน error body จาก Resend แล้วแสดงสาเหตุที่ตรงจริง (โดเมนผู้ส่งยังไม่ verify / โหมดทดสอบส่งได้เฉพาะอีเมลเจ้าของบัญชี) และ log ข้อความจาก provider; เพิ่ม regression test |
