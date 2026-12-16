// เข้าสู่ระบบผู้ดูแลด้วยรหัส PIN 6 หลัก (แบบระบบเดิม)
import { Link } from 'react-router';
import { useState } from 'react';
import { Spinner, useToast } from '../components/ui';
import { useAuth } from '../lib/auth';

export default function Admin() {
  const { loading, session, isAdmin, signInPin, signOut } = useAuth();
  const [toast, showToast] = useToast();
  if (loading) return <Spinner />;

  // ยังไม่ได้ล็อกอินเป็นแอดมิน → หน้าใส่รหัส PIN (แบบระบบเดิม)
  if (!session || !isAdmin) return <PinLogin onSubmit={signInPin} wrongAccount={session && !isAdmin} onSignOut={signOut} />;

  return (
    <div className="lg-shell">
      <div className="lg-card">
        <img className="lg-logo" src="/logo.png" alt="BNI" />
        <h1 className="lg-title">ระบบจองห้องประชุม BNI</h1>
        <p className="lg-subtitle">เมนูผู้ดูแล (แอดมิน)</p>

        <Link to="/dashboard" className="main-btn btn-dash">
          <span className="ico">📊</span>
          <span className="txt">Dashboard (ยกเลิกได้)<small>จัดการ/แก้ไข/ยกเลิกการจอง • ลากย้ายห้องได้</small></span>
        </Link>
        <Link to="/calendar" className="main-btn btn-cal">
          <span className="ico">📆</span>
          <span className="txt">ปฏิทินการจอง<small>ดูภาพรวมทั้งเดือน</small></span>
        </Link>
        <Link to="/book" className="main-btn btn-book">
          <span className="ico">📅</span>
          <span className="txt">จองห้องประชุม<small>แอดมินจองย้อนหลังได้</small></span>
        </Link>
        <Link to="/display" className="main-btn btn-display">
          <span className="ico">🖥️</span>
          <span className="txt">จอหน้าห้อง<small>ลิงก์สำหรับแท็บเล็ตหน้าห้องประชุม</small></span>
        </Link>

        <button
          className="logout-btn"
          onClick={async () => {
            await signOut();
            showToast('ออกจากระบบแล้ว');
          }}
        >
          🔓 ออกจากระบบแอดมิน
        </button>
        <p className="lg-hint">
          หน้านี้สำหรับผู้ดูแลระบบ (แอดมิน) เท่านั้น
          <br />
          <Link to="/">← กลับหน้าหลัก</Link>
        </p>
      </div>
      {toast}
    </div>
  );
}

function PinLogin({ onSubmit, wrongAccount, onSignOut }) {
  const [pin, setPin] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!/^\d{6}$/.test(pin)) return setMsg('กรุณาใส่รหัส 6 หลัก');
    setBusy(true);
    setMsg('กำลังตรวจสอบ...');
    try {
      await onSubmit(pin);
      setMsg('');
    } catch (err) {
      setMsg(err.message);
      setPin('');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-overlay">
      <form className="login-card" onSubmit={submit}>
        <img className="lg-logo" src="/logo.png" alt="BNI" />
        <h2>เข้าสู่ระบบผู้ดูแล</h2>
        <p>กรุณาใส่รหัสผู้ดูแลเพื่อเข้าเมนูแอดมิน</p>
        <input
          type="password"
          inputMode="numeric"
          autoComplete="off"
          maxLength={6}
          placeholder="รหัสผู้ดูแล 6 หลัก"
          autoFocus
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
        />
        <button type="submit" disabled={busy}>เข้าสู่ระบบ</button>
        <div className="login-err">{msg}</div>
        {wrongAccount && (
          <div className="login-err">
            บัญชีที่ล็อกอินอยู่ไม่ใช่แอดมิน{' '}
            <a href="#" onClick={(e) => { e.preventDefault(); onSignOut(); }}>ออกจากระบบ</a>
          </div>
        )}
        <Link className="login-back" to="/">← กลับหน้าหลัก</Link>
      </form>
    </div>
  );
}
