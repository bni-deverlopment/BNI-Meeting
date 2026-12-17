# เริ่มพัฒนา BNI Meeting ต่อ (สำหรับผู้ดูแลคนใหม่)

ทำตามลำดับ ครั้งแรกใช้เวลาประมาณ 20–30 นาที

## 1. สิทธิ์ที่ต้องมี (ขอจากเจ้าของบัญชี)
> ถ้าเป็นเจ้าของบัญชี GitHub org / Supabase / Cloudflare / LINE อยู่แล้ว ข้ามข้อนี้ได้ — แค่ล็อกอินบัญชีเดิม

| บริการ | ต้องได้สิทธิ์อะไร | ใช้ทำอะไร |
|---|---|---|
| **GitHub** org `bni-deverlopment` | Write ใน repo `BNI-Meeting` (Settings → Collaborators) | push โค้ด = deploy เว็บ |
| **Supabase** | เป็นสมาชิก organization ที่มีโปรเจกต์ **BNI-Meeting** (Organization → Team → Invite) | ฐานข้อมูล, รูป, LINE, PIN แอดมิน |
| **Cloudflare** | บัญชีที่มี Worker `bni-meeting` (บัญชีเดียวกับ ToolLife) | ดูสถานะ deploy / log |
| **LINE Developers** | แอดมินของ channel บอท "BNI Booking" | token / secret ของบอท |

> ไม่ต้องขอไฟล์ `.env` หรือรหัสใดๆ จากใคร — ค่าลับทั้งหมดอยู่ใน Supabase (Edge Functions → Secrets และ Authentication)

## 2. ติดตั้งในเครื่อง
**แนะนำให้ `git clone` จาก GitHub — ไม่ต้องก๊อปโฟลเดอร์จากเครื่องคนอื่น** (โฟลเดอร์ในเครื่องคนอื่นมี node_modules หนักหลายร้อย MB, ไฟล์ข้อมูลเก่าใน `review/` และตั้งค่า git เป็นบัญชีของเจ้าของเครื่องเดิม)

1. **Claude Code** — แอป Claude (Desktop) แท็บ Code (ติดตั้งอันนี้ก่อน)
2. **Git** และ **Node.js LTS** (เวอร์ชัน 22 ขึ้นไป) — ติดตั้งเองด้วย PowerShell 2 บรรทัดนี้ หรือพิมพ์บอก Claude Code ว่า "ช่วยติดตั้ง Git กับ Node.js LTS ให้หน่อย" แล้วกดอนุญาตเมื่อมันขอรันคำสั่ง
   ```powershell
   winget install --id Git.Git -e
   ```
   ```powershell
   winget install --id OpenJS.NodeJS.LTS -e
   ```
   ติดตั้งเสร็จให้ **ปิดแล้วเปิด Claude / PowerShell ใหม่** หนึ่งครั้ง เครื่องถึงจะรู้จักคำสั่ง `git` กับ `npm`
3. **ดึงโค้ด** — สั่งเองตามด้านล่าง หรือบอก Claude Code ว่า "clone https://github.com/bni-deverlopment/BNI-Meeting.git ไว้ที่ Desktop แล้ว npm install ให้" แล้วเปิดโฟลเดอร์นั้นใน Claude Code

```powershell
git clone https://github.com/bni-deverlopment/BNI-Meeting.git
```
```powershell
cd BNI-Meeting
```
```powershell
npm install
```
```powershell
npm run dev
```
เปิด http://localhost:5180 — ถ้าเห็นหน้าหลักและข้อมูลการจอง แปลว่าต่อ Supabase ได้แล้ว
ครั้งแรกที่ `git push` จะมีหน้าต่างให้ล็อกอิน GitHub (ใช้บัญชีที่ได้สิทธิ์ Write)

## 3. เชื่อม Claude Code กับ Supabase
Claude ต้องใช้ Supabase เพื่อแก้ฐานข้อมูล / deploy ฟังก์ชัน
- **แอป Claude Desktop**: Settings → Connectors → เพิ่ม **Supabase** → ล็อกอินด้วยบัญชีที่ได้สิทธิ์ในข้อ 1
- **หรือ CLI** (จำกัดให้เห็นเฉพาะโปรเจกต์นี้):
  ```powershell
  claude mcp add --transport http supabase "https://mcp.supabase.com/mcp?project_ref=mgfbxgdatgxxrqmeyzlw"
  ```
⚠️ บัญชี Supabase เดียวกันอาจเห็นโปรเจกต์ ToolLife ด้วย — `CLAUDE.md` กำหนดไว้แล้วว่าโปรเจกต์นี้ใช้ ref `mgfbxgdatgxxrqmeyzlw` เท่านั้น

## 4. เปิดโปรเจกต์ใน Claude Code แล้วสั่งงาน
เปิดโฟลเดอร์ `BNI-Meeting` ใน Claude Code — Claude จะอ่าน `CLAUDE.md` เองทุกครั้ง (ที่อยู่ระบบ, กติกา, กฎความปลอดภัย, งานค้าง)

**ข้อความแรกที่แนะนำ (ก๊อปไปวางได้เลย):**
```
ผมเป็นผู้ดูแลคนใหม่ของระบบจองห้องประชุม BNI Meeting ช่วยอ่าน CLAUDE.md, README.md และ docs/ONBOARDING.md
แล้วตรวจให้หน่อยว่าเครื่องผมพร้อมทำงานไหม: npm run build ผ่านไหม, เชื่อม Supabase โปรเจกต์ mgfbxgdatgxxrqmeyzlw ได้ไหม,
git push ได้ไหม (ยังไม่ต้อง push จริง) จากนั้นสรุปสถานะระบบและงานค้างให้ผมเลือกว่าจะทำอะไรก่อน ตอบเป็นภาษาไทย
```

**ตัวอย่างคำสั่งงานต่อ:**
- `ดึงข้อมูลการจองล่าสุดจาก Google Sheet มาใส่ Supabase ใหม่ ก่อนเปิดใช้จริง (ดู scripts/build-legacy-import.cjs)`
- `ย้ายรูปเก่าที่เป็นลิงก์ Google Drive เข้า Supabase Storage`
- `เพิ่มห้องประชุมใหม่ชื่อ ...` / `เพิ่มแผนก ...` / `เพิ่มหัวข้อการประชุม ...`
- `หน้า ... แสดงผลผิดบนมือถือ (แนบรูปจอ) ช่วยแก้`

**ข้อควรระวังเวลาคุยกับ Claude**
- ห้ามแปะ PIN, LINE token, secret ลงในแชท — ใส่เองใน Supabase (Claude จะบอกขั้นตอน)
- push ขึ้น `main` = เว็บจริงเปลี่ยนทันทีใน 1–2 นาที ให้ Claude ทดสอบในเครื่องก่อนเสมอ

## 5. ล็อกอินเว็บต่างๆ
| เว็บ | ลิงก์ | ใช้บัญชี |
|---|---|---|
| ระบบจอง (ผู้ใช้ทั่วไป) | https://bni-meeting.bni-industry2.workers.dev | ไม่ต้องล็อกอิน |
| เมนูแอดมิน | https://bni-meeting.bni-industry2.workers.dev/admin | PIN 6 หลัก (ปิดแท็บ = ออกจากระบบ) |
| Supabase | https://supabase.com/dashboard → โปรเจกต์ BNI-Meeting | บัญชี Supabase ของบริษัท |
| Cloudflare | https://dash.cloudflare.com → Workers & Pages → `bni-meeting` | บัญชี Cloudflare ของบริษัท |
| GitHub | https://github.com/bni-deverlopment/BNI-Meeting | บัญชี GitHub ที่ได้สิทธิ์ |
| LINE Developers | https://developers.line.biz → channel BNI Booking | บัญชี LINE แอดมินบอท |

## 6. งานดูแลที่ทำเองได้โดยไม่ต้องใช้ Claude
- **เปลี่ยน PIN แอดมิน**: Supabase → SQL Editor →
  `update auth.users set encrypted_password = extensions.crypt('<PIN ใหม่ 6 หลัก>', extensions.gen_salt('bf')) where email = 'admin@bni-meeting.local';`
- **เปลี่ยนกลุ่ม LINE ที่รับแจ้งเตือน**: Supabase → Edge Functions → Secrets → แก้ `LINE_TO`
- **ดูว่า deploy สำเร็จไหม**: Cloudflare → `bni-meeting` → Deployments
- **ดู error ของ LINE**: Supabase → Edge Functions → `line-notify` → Logs
