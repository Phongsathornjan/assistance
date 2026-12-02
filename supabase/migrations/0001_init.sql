-- Sindy — Postgres/Supabase schema
-- Runtime สร้าง schema นี้ให้อัตโนมัติจาก src/server/db/postgres.ts เมื่อเชื่อมต่อครั้งแรก
-- ไฟล์นี้เป็น reference สำหรับ apply ด้วยมือ/CI (schema `sindy` แยกจาก public เพื่อไม่ชนกับแอปอื่น)

create extension if not exists "pgcrypto";

create schema if not exists sindy;

create table if not exists sindy.users (
  id uuid primary key default gen_random_uuid(),
  line_user_id text unique,
  email text,
  email_verified_at timestamptz,
  display_name text not null,
  template text not null default 'tutor' check (template in ('tutor')),
  timezone text not null default 'Asia/Bangkok',
  default_price_type text check (default_price_type in ('per_hour', 'per_session', 'package')),
  default_price_amount_satang integer check (default_price_amount_satang >= 0),
  created_at timestamptz not null default now()
);

-- เติมคอลัมน์สำหรับ DB ที่สร้างก่อนมี auth ด้วยอีเมล
alter table sindy.users add column if not exists email text;
alter table sindy.users add column if not exists email_verified_at timestamptz;
create unique index if not exists idx_users_email
  on sindy.users (lower(email))
  where email is not null;

create table if not exists sindy.email_otps (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  purpose text not null check (purpose in ('signup', 'login')),
  display_name text,
  code_hash text not null,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  attempts integer not null default 0 check (attempts >= 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_email_otps_lookup
  on sindy.email_otps (email, purpose, created_at);

create table if not exists sindy.students (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references sindy.users (id) on delete cascade,
  name text not null,
  note text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists sindy.schedule_series (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references sindy.users (id) on delete cascade,
  student_id uuid not null references sindy.students (id),
  title text not null,
  weekday smallint not null check (weekday between 0 and 6),
  start_date date not null,
  end_date date not null,
  start_time time not null,
  end_time time not null,
  price_type text not null check (price_type in ('per_hour', 'package')),
  price_amount_satang integer not null check (price_amount_satang >= 0),
  hours_per_session numeric(6, 2) not null check (hours_per_session > 0),
  occurrence_count integer not null check (occurrence_count > 0),
  price_per_hour_satang integer not null check (price_per_hour_satang >= 0),
  created_at timestamptz not null default now(),
  constraint series_date_range check (start_date <= end_date),
  constraint series_time_range check (end_time > start_time),
  constraint series_package_price check (price_type <> 'package' or price_amount_satang > 0)
);

create table if not exists sindy.schedules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references sindy.users (id) on delete cascade,
  student_id uuid not null references sindy.students (id),
  series_id uuid references sindy.schedule_series (id) on delete cascade,
  title text not null default '',
  start_at timestamptz not null,
  end_at timestamptz not null,
  price_type text not null check (price_type in ('per_hour', 'per_session', 'package')),
  price_amount_satang integer not null check (price_amount_satang >= 0),
  status text not null default 'scheduled' check (status in ('scheduled', 'cancelled')),
  cancelled_at timestamptz,
  cancel_reason text,
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint schedule_time_range check (end_at > start_at)
);

create index if not exists idx_students_user on sindy.students (user_id);
create index if not exists idx_schedules_user_start on sindy.schedules (user_id, start_at);
create index if not exists idx_schedules_series on sindy.schedules (series_id);
create index if not exists idx_series_user on sindy.schedule_series (user_id);

create or replace function sindy.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists schedules_set_updated_at on sindy.schedules;
create trigger schedules_set_updated_at
before update on sindy.schedules
for each row execute function sindy.set_updated_at();

-- RLS: ผู้ใช้เห็นเฉพาะข้อมูลของตัวเอง (ด่านที่สอง complement กับ server-side check)
-- แอปเชื่อมต่อด้วย role `postgres` ผ่าน session pooler จึง bypass RLS;
-- policy นี้กันการเข้าถึงผ่าน Supabase client/anon key
alter table sindy.users enable row level security;
alter table sindy.students enable row level security;
alter table sindy.schedule_series enable row level security;
alter table sindy.schedules enable row level security;
-- OTP เข้าถึงจาก server เท่านั้น: เปิด RLS โดยไม่สร้าง policy ให้ anon/auth
alter table sindy.email_otps enable row level security;

drop policy if exists "users self" on sindy.users;
create policy "users self" on sindy.users
  for all using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "students owner" on sindy.students;
create policy "students owner" on sindy.students
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "series owner" on sindy.schedule_series;
create policy "series owner" on sindy.schedule_series
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "schedules owner" on sindy.schedules;
create policy "schedules owner" on sindy.schedules
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
