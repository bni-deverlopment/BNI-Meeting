# BNI Meeting Hub

ระบบจองห้องประชุม BNI (React + Vite + Tailwind · Supabase · Cloudflare Workers)

เว็บจริง: https://bni-meeting.bni-industry2.workers.dev

| หน้า | URL |
|---|---|
| หน้าหลัก | `/` |
| จองห้อง | `/book` |
| Dashboard รายวัน | `/dashboard?date=YYYY-MM-DD` |
| ปฏิทินรายเดือน | `/calendar?m=YYYY-MM` |
| ภาพการประชุม | `/gallery` |
| จอหน้าห้อง | `/display/<id ห้อง>` (รายการห้องที่ `/display`) |
| ผู้ดูแลระบบ (Google) | `/admin` |

## พัฒนา
```
npm install
npm run dev        # http://localhost:5180 (ใช้ค่าจาก .env.development ที่อยู่ใน repo แล้ว ไม่ต้องสร้างไฟล์ .env เอง)
```

### ไฟล์ตั้งค่า (.env)
| ไฟล์ | ขึ้น GitHub | ใช้ตอน |
|---|---|---|
| `.env.development` | ✅ | `npm run dev` |
| `.env.production` | ✅ | `npm run build` / Cloudflare |
| `.env.example` | ✅ | ตัวอย่าง |
| `.env.local` | ❌ (ไม่จำเป็น) | ใส่เฉพาะถ้าอยากชี้ไป Supabase อื่นชั่วคราว |

ทั้งหมดมีแค่ URL + **publishable key** ซึ่งออกแบบให้อยู่ในหน้าเว็บได้ (สิทธิ์จริงคุมด้วย RLS/RPC ในฐานข้อมูล)
**ค่าลับจริง** (LINE token/secret, Group ID, PIN แอดมิน) ไม่อยู่ในไฟล์ใดๆ — อยู่ใน Supabase เท่านั้น:
Edge Functions → Secrets (`LINE_CHANNEL_ACCESS_TOKEN`, `LINE_CHANNEL_SECRET`, `LINE_TO`) และ Authentication (PIN)

## Deploy (Cloudflare Workers)
Cloudflare Dashboard → Workers & Pages → Create → Import a repository → `BNI-Meeting`
- Build command: `npm run build` · Deploy command: `npx wrangler deploy`
- ชื่อ Worker: `bni-meeting` (ตาม `wrangler.jsonc`)

## ผู้ดูแลคนใหม่
เริ่มที่ [docs/ONBOARDING.md](docs/ONBOARDING.md) — สิทธิ์ที่ต้องขอ, ติดตั้ง, เชื่อม Claude Code, ข้อความแรกที่ใช้สั่ง Claude
