import { Link } from 'react-router';
import { useAuth } from '../lib/auth';

const MENU = [
  { to: '/book', ico: '📅', title: 'จองห้องประชุม', sub: 'กรอกฟอร์มเพื่อจองห้อง', color: 'bg-navy text-white' },
  { to: '/dashboard', ico: '📊', title: 'Dashboard', sub: 'ดูภาพรวมการจองทุกห้อง', color: 'bg-white text-navy' },
  { to: '/calendar', ico: '📆', title: 'ปฏิทินการจอง', sub: 'ดูภาพรวมทั้งเดือน', color: 'bg-white text-navy' },
  { to: '/gallery', ico: '📷', title: 'ภาพการประชุม', sub: 'ย้อนดู/เพิ่มภาพการประชุม', color: 'bg-white text-navy' },
];

export default function Home() {
  const { isAdmin, email } = useAuth();
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="card w-full max-w-md text-center">
        <img src="/logo.png" alt="BNI" className="mx-auto h-20" />
        <h1 className="mt-3 text-2xl font-semibold text-navy">ระบบจองห้องประชุม BNI</h1>
        <p className="mb-5 text-slate-500">เลือกเมนูที่ต้องการ</p>
        <div className="space-y-3">
          {MENU.map((m) => (
            <Link
              key={m.to}
              to={m.to}
              className={`flex items-center gap-4 rounded-2xl px-5 py-4 text-left shadow-sm ring-1 ring-slate-200 transition hover:-translate-y-0.5 hover:shadow-md ${m.color}`}
            >
              <span className="text-3xl">{m.ico}</span>
              <span>
                <span className="block text-lg font-semibold">{m.title}</span>
                <span className="block text-sm opacity-75">{m.sub}</span>
              </span>
            </Link>
          ))}
        </div>
        <p className="mt-5 text-xs text-slate-400">บุ๊กมาร์กหน้านี้ไว้ เพื่อเข้าถึงทุกเมนูจากลิงก์เดียว</p>
        <Link to="/admin" className="mt-2 inline-block text-xs text-slate-400 underline hover:text-navy">
          {isAdmin ? `ผู้ดูแลระบบ: ${email}` : 'สำหรับผู้ดูแลระบบ'}
        </Link>
      </div>
    </div>
  );
}
