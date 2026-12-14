// เข้าสู่ระบบผู้ดูแล (Google) — แทนรหัส PIN ของระบบเดิม
import { Link } from 'react-router';
import { Spinner } from '../components/ui';
import { useAuth } from '../lib/auth';

export default function Admin() {
  const { loading, session, isAdmin, email, signIn, signOut } = useAuth();
  if (loading) return <Spinner />;

  return (
    <div className="lg-shell">
      <div className="lg-card">
        <img className="lg-logo" src="/logo.png" alt="BNI" />
        <h1 className="lg-title">ระบบจองห้องประชุม BNI</h1>
        <p className="lg-subtitle">เมนูผู้ดูแล (แอดมิน)</p>

        {!session && (
          <>
            <p className="lg-subtitle" style={{ marginTop: -14 }}>เข้าสู่ระบบด้วยบัญชี Google ที่ได้รับสิทธิ์ผู้ดูแล</p>
            <button className="google-btn" onClick={signIn}>
              <span className="g"><GoogleIcon /></span> เข้าสู่ระบบด้วย Google
            </button>
          </>
        )}

        {session && isAdmin && (
          <>
            <div className="lg-note ok">เข้าสู่ระบบแล้ว: {email}</div>
            <Link to="/dashboard" className="main-btn btn-dash">
              <span className="ico">📊</span>
              <span className="txt">Dashboard (ยกเลิกได้)<small>จัดการ/แก้ไข/ยกเลิกการจอง</small></span>
            </Link>
            <Link to="/calendar" className="main-btn btn-cal">
              <span className="ico">📆</span>
              <span className="txt">ปฏิทินการจอง<small>ดูภาพรวมทั้งเดือน</small></span>
            </Link>
            <Link to="/display" className="main-btn btn-display">
              <span className="ico">🖥️</span>
              <span className="txt">จอหน้าห้อง<small>ลิงก์สำหรับแท็บเล็ตหน้าห้องประชุม</small></span>
            </Link>
          </>
        )}

        {session && !isAdmin && (
          <div className="lg-note warn">
            บัญชี {email} ยังไม่ได้รับสิทธิ์ผู้ดูแล
            <br />
            กรุณาติดต่อผู้ดูแลระบบ
          </div>
        )}

        {session && (
          <button className="logout-btn" onClick={signOut}>🔓 ออกจากระบบแอดมิน</button>
        )}
        <p className="lg-hint">
          หน้านี้สำหรับผู้ดูแลระบบ (แอดมิน) เท่านั้น
          <br />
          <Link to="/">← กลับหน้าหลัก</Link>
        </p>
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
