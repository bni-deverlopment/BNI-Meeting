// เข้าสู่ระบบผู้ดูแล (Google) — แทนรหัส PIN ของระบบเดิม
import { Link } from 'react-router';
import { Spinner } from '../components/ui';
import { useAuth } from '../lib/auth';

export default function Admin() {
  const { loading, session, isAdmin, email, signIn, signOut } = useAuth();
  if (loading) return <Spinner />;

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="card w-full max-w-sm text-center">
        <img src="/logo.png" alt="BNI" className="mx-auto h-16" />
        <h1 className="mt-3 text-xl font-semibold text-navy">ผู้ดูแลระบบ</h1>

        {!session && (
          <>
            <p className="mt-1 mb-5 text-sm text-slate-500">เข้าสู่ระบบด้วยบัญชี Google ที่ได้รับสิทธิ์ผู้ดูแล</p>
            <button className="btn-secondary w-full py-3" onClick={signIn}>
              <GoogleIcon /> เข้าสู่ระบบด้วย Google
            </button>
          </>
        )}

        {session && isAdmin && (
          <>
            <p className="mt-1 mb-5 text-sm text-emerald-700">เข้าสู่ระบบแล้ว: {email}</p>
            <div className="space-y-2">
              <Link to="/dashboard" className="btn-primary w-full">📊 Dashboard (จัดการการจอง)</Link>
              <Link to="/calendar" className="btn-secondary w-full">📆 ปฏิทินการจอง</Link>
              <Link to="/display" className="btn-secondary w-full">🖥️ ลิงก์จอหน้าห้อง</Link>
            </div>
          </>
        )}

        {session && !isAdmin && (
          <p className="mt-2 mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
            บัญชี {email} ยังไม่ได้รับสิทธิ์ผู้ดูแล
            <br />
            กรุณาติดต่อผู้ดูแลระบบ
          </p>
        )}

        {session && (
          <button className="mt-4 text-sm text-slate-500 underline" onClick={signOut}>
            🔓 ออกจากระบบ
          </button>
        )}
        <div className="mt-4">
          <Link to="/" className="text-sm text-slate-400 hover:text-navy">← กลับหน้าหลัก</Link>
        </div>
      </div>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
