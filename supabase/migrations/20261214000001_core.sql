-- BNI Meeting — โครงฐานข้อมูลหลัก
-- แนวคิด: พนักงานจอง/ยกเลิกได้โดยไม่ต้องล็อกอิน (เหมือนระบบเดิม) · แอดมินล็อกอินด้วย Google
-- การเขียนข้อมูลทั้งหมดผ่าน RPC (SECURITY DEFINER) เท่านั้น — ตารางเปิดให้อ่านอย่างเดียว

create extension if not exists btree_gist;
create schema if not exists private;

-- ---------------------------------------------------------------- master
create table public.room (
  id         smallint generated always as identity primary key,
  name       text not null unique,          -- ชื่อเดียวกับใน Google Sheet เดิม เช่น 'ห้องประชุม 1'
  sort_order smallint not null default 0,
  active     boolean not null default true
);

create table public.department (
  name       text primary key,              -- 'Sales & Marketing'
  abbr       text not null,                 -- 'MK'
  sort_order smallint not null default 0,
  active     boolean not null default true
);

create table public.topic (
  name       text primary key,              -- 'ประชุมทีม' · 'อื่นๆ' = ต้องระบุรายละเอียด
  sort_order smallint not null default 0,
  active     boolean not null default true
);

-- อีเมลแอดมิน (ล็อกอินด้วย Google แล้วอีเมลตรงกับตารางนี้ = แอดมิน)
create table public.admin_user (
  email      text primary key check (email = lower(email)),
  note       text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- การจอง
create table public.reservation (
  id             bigint generated always as identity primary key,
  room_id        smallint not null references public.room(id),
  meeting_date   date not null,
  start_time     time not null,
  end_time       time not null,
  booker_name    text not null,
  department     text,                       -- ไม่ใส่ FK: ข้อมูลเก่ามีค่าที่ไม่อยู่ในรายการ
  related_depts  text[] not null default '{}',
  topic          text,
  details        text,
  source         text not null default 'web' check (source in ('web','quick','import')),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz,
  cancelled_at   timestamptz,
  cancelled_by   text,                       -- 'public' หรืออีเมลแอดมิน
  cancel_reason  text,
  notified_at        timestamptz,            -- แจ้ง LINE ตอนจองแล้ว
  cancel_notified_at timestamptz,            -- แจ้ง LINE ตอนยกเลิกแล้ว
  slot tsrange generated always as (tsrange(meeting_date + start_time, meeting_date + end_time, '[)')) stored,
  constraint reservation_time_order check (end_time > start_time),
  -- กันจองเวลาซ้อนในห้องเดียวกัน (เฉพาะรายการที่ยังไม่ถูกยกเลิก) — บังคับที่ฐานข้อมูล กดพร้อมกันก็ไม่ชน
  constraint reservation_no_overlap exclude using gist (room_id with =, slot with &&) where (cancelled_at is null)
);
create index reservation_date_idx on public.reservation (meeting_date) where cancelled_at is null;

-- ---------------------------------------------------------------- รูปการประชุม
create table public.photo (
  id              bigint generated always as identity primary key,
  reservation_id  bigint not null references public.reservation(id) on delete cascade,
  storage_path    text unique,               -- ไฟล์ใน bucket meeting-photos
  legacy_drive_id text,                      -- รูปเก่าที่ยังอยู่ใน Google Drive (ระหว่างย้าย)
  uploaded_by     text,
  created_at      timestamptz not null default now(),
  check (storage_path is not null or legacy_drive_id is not null)
);
create index photo_reservation_idx on public.photo (reservation_id);

-- ---------------------------------------------------------------- ประวัติการแก้ไข
create table public.audit_log (
  id         bigint generated always as identity primary key,
  at         timestamptz not null default now(),
  actor      text not null,                  -- 'public' หรืออีเมลแอดมิน
  action     text not null,                  -- book / cancel / update / photo_add / photo_delete
  reservation_id bigint,
  detail     jsonb
);
create index audit_log_action_at_idx on public.audit_log (action, at);

-- ---------------------------------------------------------------- RLS: อ่านได้อย่างเดียว
alter table public.room        enable row level security;
alter table public.department  enable row level security;
alter table public.topic       enable row level security;
alter table public.admin_user  enable row level security;
alter table public.reservation enable row level security;
alter table public.photo       enable row level security;
alter table public.audit_log   enable row level security;

create policy room_read        on public.room        for select to anon, authenticated using (true);
create policy department_read  on public.department  for select to anon, authenticated using (true);
create policy topic_read       on public.topic       for select to anon, authenticated using (true);
create policy reservation_read on public.reservation for select to anon, authenticated using (cancelled_at is null);
create policy photo_read       on public.photo       for select to anon, authenticated using (true);
-- admin_user / audit_log: อ่านได้เฉพาะแอดมิน (นโยบายอยู่ด้านล่างหลังสร้างฟังก์ชัน is_admin)

revoke insert, update, delete on all tables in schema public from anon, authenticated;

-- ---------------------------------------------------------------- helpers
create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.admin_user a
    where a.email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$ select private.is_admin(); $$;

create or replace function private.actor() returns text
language sql stable security definer set search_path = '' as $$
  select case when private.is_admin() then lower(auth.jwt() ->> 'email') else 'public' end;
$$;

-- เวลาปัจจุบันแบบไทย
create or replace function private.now_th() returns timestamp
language sql stable set search_path = '' as $$ select (now() at time zone 'Asia/Bangkok'); $$;

-- จำกัดความถี่แบบรวมทั้งระบบ (ผู้ใช้ไม่ล็อกอินจึงแยกรายคนไม่ได้) — กันสคริปต์ยิงถล่ม
create or replace function private.check_rate_limit(p_action text, p_max int, p_window interval)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.audit_log
      where action = p_action and at > now() - p_window) >= p_max then
    raise exception 'ทำรายการถี่เกินไป กรุณารอสักครู่แล้วลองใหม่' using errcode = 'P0429';
  end if;
end $$;

create policy admin_user_read on public.admin_user for select to authenticated using (private.is_admin());
create policy audit_read      on public.audit_log  for select to authenticated using (private.is_admin());

-- ตรวจเวลา: 08:00–17:00 ทีละ 30 นาที
create or replace function private.check_slot(p_start time, p_end time) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if p_start is null or p_end is null then
    raise exception 'กรุณาเลือกเวลาเริ่มและเวลาสิ้นสุด';
  end if;
  if p_start < time '08:00' or p_end > time '17:00' then
    raise exception 'จองได้ระหว่าง 08:00–17:00 น. เท่านั้น';
  end if;
  if extract(minute from p_start)::int % 30 <> 0 or extract(minute from p_end)::int % 30 <> 0
     or extract(second from p_start) <> 0 or extract(second from p_end) <> 0 then
    raise exception 'เวลาต้องเป็นช่วงละ 30 นาที';
  end if;
  if p_end <= p_start then
    raise exception 'เวลาสิ้นสุดต้องอยู่หลังเวลาเริ่ม';
  end if;
end $$;
