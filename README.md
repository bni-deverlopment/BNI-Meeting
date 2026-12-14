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
cp .env.example .env.local   # ใส่ VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY
npm run dev
```

## Deploy (Cloudflare Workers)
Cloudflare Dashboard → Workers & Pages → Create → Import a repository → `BNI-Meeting`
- Build command: `npm run build` · Deploy command: `npx wrangler deploy`
- ชื่อ Worker: `bni-meeting` (ตาม `wrangler.jsonc`)
