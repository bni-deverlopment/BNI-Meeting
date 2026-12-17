# BNI Meeting — กฎของโปรเจกต์

ระบบจองห้องประชุม บริษัท Bolt & Nut Industry แทน Google Apps Script + Google Sheet เดิม (ช้า)
ใช้ Cloudflare Workers + GitHub + Supabase (แพ็กฟรี) — โครงเดียวกับโปรเจกต์ BNI-ToolLife-Project

## ที่อยู่สำคัญ
- GitHub: bni-deverlopment/BNI-Meeting (branch `main`)
- Supabase project ref: `mgfbxgdatgxxrqmeyzlw` (ap-southeast-1) — แยกจาก ToolLife (`ixyajhndojircvagasep`) ห้ามสลับ
- Cloudflare Worker: `bni-meeting` (static assets จาก `dist/`) — แยกจาก Worker ของ ToolLife
- เว็บจริง: https://bni-meeting.bni-industry2.workers.dev (push `main` แล้ว Cloudflare build + deploy เอง · ต้องเปิด toggle workers.dev ไว้)
- ระบบเดิม: หน้า HTML ใน `OneDrive\Documents\Code` · ข้อมูลเดิม Google Sheet `19N4R10ASZWWYNGAag8JauqGl38AL9zVx7V3K6197_VI`

## กติกาธุรกิจ
- พนักงาน **ไม่ต้องล็อกอิน**: จอง / ยกเลิก (ถ้ายังไม่จบ) / เพิ่มรูป ได้ทุกคน · ชื่อผู้จอง + แผนกกรอกเองทุกครั้ง
- **แอดมิน** = ใส่ PIN 6 หลักที่ `/admin` (แบบระบบเดิม) = รหัสผ่านของบัญชีกลาง `admin@bni-meeting.local` ใน Supabase Auth · สิทธิ์ตรวจจากอีเมลในตาราง `admin_user` · การล็อกอินเก็บใน sessionStorage (ปิดแท็บ = ออก)
  เปลี่ยน PIN: SQL `update auth.users set encrypted_password = extensions.crypt('<PIN ใหม่>', extensions.gen_salt('bf')) where email = 'admin@bni-meeting.local'` — ห้ามเขียน PIN ลงไฟล์/commit
  สิทธิ์แอดมิน → แก้ห้อง/เวลา, ลากย้ายห้อง, ยกเลิกรายการที่จบแล้ว, ลบรูป, จองย้อนหลัง
- 4 ห้อง (ตาราง `room`) · จองได้ 08:00–17:00 ทีละ 30 นาที · ห้ามเวลาซ้อน (exclusion constraint `reservation_no_overlap`)
- หัวข้อ "อื่นๆ" ต้องกรอกรายละเอียด · ยกเลิก = soft delete (`cancelled_at`) ไม่ลบจริง
- จอหน้าห้อง `/display/<room id>` + ปุ่มจองด่วน 30/60/90 นาที (เริ่มช่วง 30 นาทีปัจจุบัน)
- รูปเก็บใน Storage bucket `meeting-photos/<reservation_id>/...` · รูปเก่า 78 รูปย้ายจาก Google Drive แล้ว (17 ธ.ค. 2569) เป็น `<reservation_id>/legacy-<drive id>.jpg` กว้างไม่เกิน 2000 px · ยังเก็บ `photo.legacy_drive_id` ไว้อ้างอิง (หน้าเว็บใช้ `storage_path` ก่อนเสมอ)
- แจ้งเตือน LINE: Edge Function `line-notify` (secrets `LINE_CHANNEL_ACCESS_TOKEN`, `LINE_TO`) — ส่งครั้งเดียวต่อเหตุการณ์ ภายใน 5 นาที
- หา Group ID: Edge Function `line-webhook` (verify_jwt=false, ตรวจ x-line-signature ด้วย secret `LINE_CHANNEL_SECRET`) — บอทตอบ ID เมื่อถูกเชิญเข้ากลุ่ม หรือพิมพ์ `groupid`

## กฎความปลอดภัย
- หน้าเว็บใช้ได้แค่ publishable key (อยู่ใน `.env.development` / `.env.production` ที่ commit แล้ว) · ห้ามใส่ service_role key / token LINE / PIN ในโค้ดหรือ commit — ค่าลับอยู่ใน Supabase Secrets/Auth เท่านั้น
- ตารางเปิดให้ **อ่าน** อย่างเดียว · การเขียนทุกอย่างผ่าน RPC `SECURITY DEFINER` ที่ตรวจสิทธิ์ + `private.check_rate_limit` + บันทึก `audit_log`
- ฟังก์ชันใหม่ต้อง revoke execute จาก anon/public แล้ว grant เฉพาะที่ใช้

## วิธีทำงาน
- Migration: `supabase/migrations/<YYYYMMDDHHMMSS>_<name>.sql` → apply ผ่าน Supabase MCP แล้ว
  `update supabase_migrations.schema_migrations set version='<timestamp>' where name='<name>'`
- ทดสอบ RPC ด้วย DO block + `set local role anon` แล้ว `raise exception 'TEST-RESULT ...'` ให้ rollback
- นำเข้าข้อมูลเก่า: `scripts/build-legacy-import.cjs` (ไฟล์ทำงานอยู่ใน `review/` ไม่ commit)
- ก่อน commit: `npm run build` ต้องผ่าน · commit message ภาษาอังกฤษ · ตอบผู้ใช้เป็นภาษาไทย

## สถานะ (อัปเดต 17 ธ.ค. 2569) — ผู้ดูแลคนใหม่เริ่มที่ `docs/ONBOARDING.md`
- ✅ ขึ้นเว็บจริงแล้ว ครบทุกหน้า หน้าตาเหมือนระบบเดิม (CSS เดิมอยู่ใน `src/styles/legacy.css` + `src/styles/pages/*.css` ครอบด้วย class `.pg-*`)
- ✅ แอดมิน PIN 6 หลัก · LINE แจ้งเตือนทดสอบกับกลุ่มทดสอบผ่านแล้ว
- ⏳ ยังใช้ระบบเดิมคู่กันอยู่ — **งานค้างก่อนเปิดใช้จริง** (ถามผู้ใช้ก่อนทำข้อที่กระทบระบบจริง):
  1. ผู้ดูแลเปลี่ยน PIN ชั่วคราว (PIN เคยอยู่ในแชท) — ผู้ใช้ทำเองใน SQL Editor, Claude ไม่ต้องรู้ค่า
  2. นำเข้าการจองจาก Sheet รอบสุดท้าย (ข้อมูลนำเข้าล่าสุดถึง 14 ธ.ค. 2569) — ระวังรายการซ้ำกับที่จองในระบบใหม่แล้ว
  3. เปลี่ยน secret `LINE_TO` เป็น Group ID กลุ่มจริง + คืนค่า Webhook URL ของบอทถ้าเคยเปลี่ยน
  4. ✅ ย้ายรูปเก่า 78 รูปจาก Google Drive เข้า Storage แล้ว (17 ธ.ค. 2569 · บันทึกใน `audit_log` action `photo_migrate_drive`) — รูป id 62/63 (การจอง #176) ขนาดไฟล์เท่ากัน อาจซ้ำ
  5. (แนะนำ) ปิด "Allow new users to sign up" ใน Supabase Auth
- ไม่ได้ใช้: ล็อกอิน Google (โค้ด `signIn` ใน `src/lib/auth.jsx` ยังอยู่ แต่ไม่มีปุ่ม และยังไม่ได้ตั้ง OAuth)
