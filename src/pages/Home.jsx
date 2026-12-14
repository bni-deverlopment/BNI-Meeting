// หน้าหลัก — หน้าตาเดียวกับระบบเดิม (home.html)
import { Link } from 'react-router';
import { useAuth } from '../lib/auth';

const MENU = [
  { to: '/book', ico: '📅', title: 'จองห้องประชุม', sub: 'กรอกฟอร์มเพื่อจองห้อง', cls: 'btn-book' },
  { to: '/dashboard', ico: '📊', title: 'Dashboard', sub: 'ดูภาพรวมการจองทุกห้อง', cls: 'btn-dash' },
  { to: '/calendar', ico: '📆', title: 'ปฏิทินการจอง', sub: 'ดูภาพรวมทั้งเดือน', cls: 'btn-cal' },
  { to: '/gallery', ico: '📷', title: 'ภาพการประชุม', sub: 'ย้อนดู/เพิ่มภาพการประชุม', cls: 'btn-gallery' },
];

export default function Home() {
  const { isAdmin, email } = useAuth();
  return (
    <div className="lg-shell">
      <div className="lg-card">
        <img className="lg-logo" src="/logo.png" alt="BNI" />
        <h1 className="lg-title">ระบบจองห้องประชุม BNI</h1>
        <p className="lg-subtitle">เลือกเมนูที่ต้องการ</p>
        {MENU.map((m) => (
          <Link key={m.to} to={m.to} className={`main-btn ${m.cls}`}>
            <span className="ico">{m.ico}</span>
            <span className="txt">
              {m.title}
              <small>{m.sub}</small>
            </span>
          </Link>
        ))}
        <p className="lg-hint">
          บุ๊กมาร์กหน้านี้ไว้ เพื่อเข้าถึงทุกเมนูจากลิงก์เดียว
          <br />
          <Link to="/admin">{isAdmin ? `ผู้ดูแลระบบ: ${email}` : 'สำหรับผู้ดูแลระบบ'}</Link>
        </p>
      </div>
    </div>
  );
}
