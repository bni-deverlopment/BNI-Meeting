// จอหน้าห้อง (แท็บเล็ต/ทีวีหน้าห้องประชุม) — /display/<id ห้อง>
// แสดงสถานะว่าง/ไม่ว่าง, การประชุมถัดไป, ตารางวันนี้ และปุ่มจองด่วน
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useHome } from '../lib/auth';
import { Clock, Spinner } from '../components/ui';
import { CLOSE_MIN, deptAbbr, hm, loadDay, loadMaster, nowMin, OPEN_MIN, thaiDate, todayStr, toMin, topicText } from '../lib/data';
import { notifyLine, rpc } from '../lib/supabase';

export default function Display() {
  const { roomId } = useParams();
  const [master, setMaster] = useState(null);
  const [rows, setRows] = useState(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');
  const toastTimer = useRef(null);
  const showToast = (msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 3500);
  };
  const [updated, setUpdated] = useState(null);
  const [, tick] = useState(0);

  const load = useCallback(async () => {
    try {
      const [m, r] = await Promise.all([loadMaster(), loadDay(todayStr())]);
      setMaster(m);
      setRows(r.filter((x) => String(x.room_id) === roomId));
      setUpdated(new Date());
    } catch (e) {
      console.error(e);
    }
  }, [roomId]);

  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    const t2 = setInterval(() => tick((n) => n + 1), 15000); // อัปเดตสถานะตามเวลา
    return () => {
      clearInterval(t);
      clearInterval(t2);
    };
  }, [load]);

  // ยังไม่เลือกห้อง → แสดงรายการลิงก์จอหน้าห้อง
  if (!roomId) return <RoomPicker />;
  if (!master || !rows) return <Spinner />;
  const room = master.rooms.find((r) => String(r.id) === roomId);
  if (!room) return <div className="p-10 text-center">ไม่พบห้องประชุมนี้ <Link to="/display" className="underline">เลือกห้อง</Link></div>;

  const now = nowMin();
  const current = rows.find((b) => toMin(b.start_time) <= now && now < toMin(b.end_time));
  const next = rows.find((b) => toMin(b.start_time) > now);
  const afterHours = now >= CLOSE_MIN || now < OPEN_MIN;
  const busyRoom = !!current;
  let sub;
  if (current) sub = `ว่างอีกครั้งเวลา ${hm(current.end_time)} น.`;
  else if (now >= CLOSE_MIN) sub = 'หมดเวลาทำการแล้ว';
  else if (next) sub = `ว่างถึง ${hm(next.start_time)} น.`;
  else sub = 'ว่างตลอดวัน';

  async function quick(min) {
    setBusy(true);
    try {
      const id = await rpc('quick_book', { p_room_id: room.id, p_minutes: min });
      notifyLine(id, 'book');
      showToast(`✅ จองด่วน ${min} นาทีสำเร็จ`);
      load();
    } catch (e) {
      showToast(e.message);
    } finally {
      setBusy(false);
    }
  }

  const badge = (b) => {
    const a = deptAbbr(master, b.department);
    return a ? <span className="dept-tag">{a}</span> : null;
  };
  const pad = (n) => String(n).padStart(2, '0');

  return (
    <div className={`pg-display ${busyRoom ? 'busy' : 'available'}`}>
      <div className="wrap">
        {/* ครึ่งซ้าย: สถานะห้อง */}
        <div className="left">
          <div>
            <div className="room-name">{room.name}</div>
            <div className="date">{thaiDate(todayStr())}</div>
          </div>
          <div className="status-center">
            <div className="headline"><span className="status-dot" />{busyRoom ? 'ไม่ว่าง' : 'ว่าง'}</div>
            <div className="sub">{sub}</div>
            {current && (
              <div className="current-info">
                กำลังประชุม: <b>{hm(current.start_time)} - {hm(current.end_time)} น.</b> &nbsp;•&nbsp; {badge(current)}{topicText(current)}
              </div>
            )}
          </div>
          {!busyRoom && !afterHours && (
            <div className="quick">
              <span className="label">จองด่วน:</span>
              {[30, 60, 90].map((m) => (
                <button key={m} className="qbtn" disabled={busy} onClick={() => quick(m)}>
                  {m}<span className="u">นาที</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* ครึ่งขวา: นาฬิกา + Next Meeting + ตารางวันนี้ */}
        <div className="right">
          <div className="right-top">
            <div className="logo-chip"><img src="/logo.png" alt="BNI" /></div>
            <Clock seconds={false} className="clock" />
          </div>
          <div className="next-card">
            <span className="next-label">Next Meeting</span>
            {next ? (
              <>
                <span className="next-time">{hm(next.start_time)} - {hm(next.end_time)} น.</span>
                <span className="next-topic">{badge(next)}{topicText(next)}</span>
              </>
            ) : (
              <span className="next-none">ไม่มีการประชุมถัดไปวันนี้</span>
            )}
          </div>
          <div className="schedule">
            <h3>ตารางการจองวันนี้</h3>
            <div id="scheduleList">
              {rows.length === 0 && <div className="empty">ยังไม่มีการจองในวันนี้</div>}
              {rows.map((b) => (
                <div key={b.id} className={`slot${b === current ? ' live' : ''}`}>
                  <span className="time">{hm(b.start_time)} - {hm(b.end_time)}</span>
                  <span className="who">{badge(b)}<span className="topic">{topicText(b)}</span></span>
                </div>
              ))}
            </div>
          </div>
          {updated && (
            <div className="updated">
              อัปเดตล่าสุด {pad(updated.getHours())}:{pad(updated.getMinutes())}:{pad(updated.getSeconds())}
            </div>
          )}
        </div>
      </div>
      <div className={`toast${toast ? ' show' : ''}`}>{toast}</div>
    </div>
  );
}

function RoomPicker() {
  const home = useHome();
  const [rooms, setRooms] = useState(null);
  useEffect(() => {
    loadMaster().then((m) => setRooms(m.rooms));
  }, []);
  return (
    <div className="lg-shell">
      <div className="lg-card">
        <img className="lg-logo" src="/logo.png" alt="BNI" />
        <h1 className="lg-title">จอหน้าห้องประชุม</h1>
        <p className="lg-subtitle">เปิดลิงก์ของห้องบนแท็บเล็ต/ทีวีหน้าห้อง แล้วเปิดค้างไว้</p>
        {!rooms ? (
          <div className="lg-loading"><div className="lg-spinner" /></div>
        ) : (
          rooms.map((r) => (
            <Link key={r.id} to={`/display/${r.id}`} className="main-btn btn-display">
              <span className="ico">🖥️</span>
              <span className="txt">{r.name}<small>/display/{r.id}</small></span>
            </Link>
          ))
        )}
        <p className="lg-hint"><Link to={home.to}>← กลับ{home.label}</Link></p>
      </div>
    </div>
  );
}
