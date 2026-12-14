-- BNI Meeting — RPC สำหรับจอง / ยกเลิก / แก้ไข / รูป + Storage

-- ---------------------------------------------------------------- จองห้อง
create or replace function public.book_reservation(
  p_room_id smallint, p_date date, p_start time, p_end time,
  p_name text, p_department text, p_related text[], p_topic text, p_details text
) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_id bigint;
  v_now timestamp := private.now_th();
  v_admin boolean := private.is_admin();
  v_name text := btrim(coalesce(p_name, ''));
  v_details text := nullif(btrim(coalesce(p_details, '')), '');
  v_related text[];
begin
  perform private.check_rate_limit('book', 30, interval '1 minute');
  perform private.check_slot(p_start, p_end);

  if not exists (select 1 from public.room where id = p_room_id and active) then
    raise exception 'กรุณาเลือกห้องประชุม';
  end if;
  if p_date is null then raise exception 'กรุณาเลือกวันที่'; end if;
  -- ช่วงเวลาที่จบไปแล้วจองไม่ได้ (ช่วง 30 นาทีที่กำลังเดินอยู่ยังจองได้) — แอดมินจองย้อนหลังได้
  if not v_admin and p_date + p_start + interval '30 minutes' <= v_now then
    raise exception 'เวลาที่เลือกผ่านไปแล้ว กรุณาเลือกเวลาอื่น';
  end if;
  if v_name = '' then raise exception 'กรุณากรอกชื่อผู้จอง'; end if;
  if length(v_name) > 100 then raise exception 'ชื่อผู้จองยาวเกินไป'; end if;
  if not exists (select 1 from public.department where name = p_department and active) then
    raise exception 'กรุณาเลือกแผนก';
  end if;
  if not exists (select 1 from public.topic where name = p_topic and active) then
    raise exception 'กรุณาเลือกหัวข้อการประชุม';
  end if;
  if p_topic = 'อื่นๆ' and v_details is null then
    raise exception 'กรุณาระบุรายละเอียดหัวข้อการประชุม';
  end if;
  if length(coalesce(v_details, '')) > 500 then raise exception 'รายละเอียดยาวเกินไป (ไม่เกิน 500 ตัวอักษร)'; end if;

  select coalesce(array_agg(d.name order by d.sort_order), '{}') into v_related
  from public.department d where d.name = any(coalesce(p_related, '{}'));

  begin
    insert into public.reservation (room_id, meeting_date, start_time, end_time, booker_name,
                                    department, related_depts, topic, details, source)
    values (p_room_id, p_date, p_start, p_end, v_name, p_department, v_related, p_topic, v_details, 'web')
    returning id into v_id;
  exception when exclusion_violation then
    raise exception 'เวลาที่เลือกมีการจองแล้ว กรุณาเลือกเวลาอื่น';
  end;

  insert into public.audit_log (actor, action, reservation_id, detail)
  values (private.actor(), 'book', v_id, jsonb_build_object('room_id', p_room_id, 'date', p_date, 'start', p_start, 'end', p_end));
  return v_id;
end $$;

-- ---------------------------------------------------------------- จองด่วน (จอหน้าห้อง)
create or replace function public.quick_book(p_room_id smallint, p_minutes int) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_now timestamp := private.now_th();
  v_start time;
  v_end time;
  v_id bigint;
begin
  perform private.check_rate_limit('book', 30, interval '1 minute');
  if p_minutes not in (30, 60, 90) then raise exception 'ระยะเวลาไม่ถูกต้อง'; end if;
  if not exists (select 1 from public.room where id = p_room_id and active) then
    raise exception 'ไม่พบห้องประชุม';
  end if;
  -- เริ่มที่ช่วง 30 นาทีปัจจุบัน
  v_start := make_time(extract(hour from v_now)::int, (extract(minute from v_now)::int / 30) * 30, 0);
  if v_start < time '08:00' or v_start >= time '17:00' then
    raise exception 'อยู่นอกเวลาทำการ (08:00–17:00 น.)';
  end if;
  v_end := least(v_start + make_interval(mins => p_minutes), time '17:00');
  if v_end <= v_start then v_end := time '17:00'; end if;

  begin
    insert into public.reservation (room_id, meeting_date, start_time, end_time, booker_name, topic, source)
    values (p_room_id, v_now::date, v_start, v_end, 'จองด่วน (หน้าห้อง)', null, 'quick')
    returning id into v_id;
  exception when exclusion_violation then
    raise exception 'ช่วงเวลานี้มีการจองแล้ว';
  end;

  insert into public.audit_log (actor, action, reservation_id, detail)
  values (private.actor(), 'book', v_id, jsonb_build_object('quick', p_minutes));
  return v_id;
end $$;

-- ---------------------------------------------------------------- ยกเลิก (ทุกคนยกเลิกได้)
create or replace function public.cancel_reservation(p_id bigint, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  r public.reservation;
begin
  perform private.check_rate_limit('cancel', 30, interval '1 minute');
  select * into r from public.reservation where id = p_id and cancelled_at is null for update;
  if not found then raise exception 'ไม่พบการจองนี้ (อาจถูกยกเลิกไปแล้ว)'; end if;
  if not private.is_admin() and r.meeting_date + r.end_time <= private.now_th() then
    raise exception 'การประชุมนี้จบไปแล้ว ยกเลิกไม่ได้';
  end if;

  update public.reservation
     set cancelled_at = now(), cancelled_by = private.actor(),
         cancel_reason = nullif(left(btrim(coalesce(p_reason, '')), 300), '')
   where id = p_id;

  insert into public.audit_log (actor, action, reservation_id, detail)
  values (private.actor(), 'cancel', p_id, to_jsonb(r) - 'slot');
end $$;

-- ---------------------------------------------------------------- แก้ไขห้อง/เวลา (แอดมิน)
create or replace function public.update_reservation(p_id bigint, p_room_id smallint, p_start time, p_end time)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  r public.reservation;
begin
  if not private.is_admin() then
    raise exception 'เฉพาะผู้ดูแลระบบเท่านั้น' using errcode = '42501';
  end if;
  perform private.check_slot(p_start, p_end);
  select * into r from public.reservation where id = p_id and cancelled_at is null for update;
  if not found then raise exception 'ไม่พบการจองนี้'; end if;
  if not exists (select 1 from public.room where id = p_room_id) then raise exception 'ไม่พบห้องประชุม'; end if;

  begin
    update public.reservation
       set room_id = p_room_id, start_time = p_start, end_time = p_end, updated_at = now()
     where id = p_id;
  exception when exclusion_violation then
    raise exception 'ห้อง/เวลาใหม่ชนกับการจองอื่น';
  end;

  insert into public.audit_log (actor, action, reservation_id, detail)
  values (private.actor(), 'update', p_id, jsonb_build_object(
    'from', jsonb_build_object('room_id', r.room_id, 'start', r.start_time, 'end', r.end_time),
    'to',   jsonb_build_object('room_id', p_room_id, 'start', p_start, 'end', p_end)));
end $$;

-- ---------------------------------------------------------------- รูปการประชุม
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('meeting-photos', 'meeting-photos', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

-- อัปโหลดได้ทุกคน แต่ต้องอยู่ในโฟลเดอร์ <reservation_id>/ ของการจองที่มีอยู่จริง
create policy meeting_photos_insert on storage.objects for insert to anon, authenticated
with check (
  bucket_id = 'meeting-photos'
  and (storage.foldername(name))[1] ~ '^[0-9]+$'
  and exists (select 1 from public.reservation r
              where r.id = ((storage.foldername(name))[1])::bigint and r.cancelled_at is null)
);
-- ลบไฟล์ได้เฉพาะแอดมิน
create policy meeting_photos_delete on storage.objects for delete to authenticated
using (bucket_id = 'meeting-photos' and public.is_admin());

-- ลงทะเบียนรูปหลังอัปโหลดไฟล์เสร็จ
create or replace function public.add_photo(p_reservation_id bigint, p_path text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_id bigint;
begin
  perform private.check_rate_limit('photo_add', 60, interval '1 minute');
  if split_part(p_path, '/', 1) <> p_reservation_id::text then
    raise exception 'ตำแหน่งไฟล์ไม่ถูกต้อง';
  end if;
  if not exists (select 1 from storage.objects where bucket_id = 'meeting-photos' and name = p_path) then
    raise exception 'ไม่พบไฟล์รูปที่อัปโหลด';
  end if;
  insert into public.photo (reservation_id, storage_path, uploaded_by)
  values (p_reservation_id, p_path, private.actor())
  on conflict (storage_path) do nothing
  returning id into v_id;
  insert into public.audit_log (actor, action, reservation_id, detail)
  values (private.actor(), 'photo_add', p_reservation_id, jsonb_build_object('path', p_path));
  return v_id;
end $$;

-- ลบรูป (แอดมิน) — คืน storage_path ให้หน้าเว็บลบไฟล์ต่อ
create or replace function public.delete_photo(p_id bigint) returns text
language plpgsql security definer set search_path = '' as $$
declare p public.photo;
begin
  if not private.is_admin() then
    raise exception 'เฉพาะผู้ดูแลระบบเท่านั้น' using errcode = '42501';
  end if;
  delete from public.photo where id = p_id returning * into p;
  if not found then raise exception 'ไม่พบรูปนี้'; end if;
  insert into public.audit_log (actor, action, reservation_id, detail)
  values (private.actor(), 'photo_delete', p.reservation_id, to_jsonb(p));
  return p.storage_path;
end $$;

-- ---------------------------------------------------------------- สิทธิ์เรียกฟังก์ชัน
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
grant usage on schema private to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.book_reservation(smallint, date, time, time, text, text, text[], text, text) to anon, authenticated;
grant execute on function public.quick_book(smallint, int) to anon, authenticated;
grant execute on function public.cancel_reservation(bigint, text) to anon, authenticated;
grant execute on function public.update_reservation(bigint, smallint, time, time) to authenticated;
grant execute on function public.add_photo(bigint, text) to anon, authenticated;
grant execute on function public.delete_photo(bigint) to authenticated;
-- RLS policy ใช้ private.is_admin()
grant execute on function private.is_admin() to anon, authenticated;
