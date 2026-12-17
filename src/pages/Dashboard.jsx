// Dashboard รายวัน: ทุกคนดู/ยกเลิก/เพิ่มรูปได้ · แอดมินแก้เวลา + ลากย้ายห้องได้
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Clock, useToast } from '../components/ui';
import PhotoModal from '../components/PhotoModal';
import { useAuth, useHome } from '../lib/auth';
import {
  addDays, CLOSE_MIN, ddmmyyyy, deptAbbr, fromMin, hm, loadDay, loadMaster, nowMin, OPEN_MIN, STEP, thaiDate, todayStr, toMin, topicText,
} from '../lib/data';
import { notifyLine, rpc } from '../lib/supabase';

export default function Dashboard() {
  const home = useHome();
  const { isAdmin } = useAuth();
  const [params, setParams] = useSearchParams();
  const date = params.get('date') || todayStr();
  const setDate = (d) => setParams(d === todayStr() ? {} : { date: d }, { replace: true });

  const [master, setMaster] = useState(null);
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [updated, setUpdated] = useState(null);
  const [photoOf, setPhotoOf] = useState(null);
  const [editing, setEditing] = useState(null);
  const [dragId, setDragId] = useState(null);
  const [hoverRoom, setHoverRoom] = useState(null);
  const [toast, showToast] = useToast();

  const load = useCallback(async () => {
    try {
      const [m, r] = await Promise.all([loadMaster(), loadDay(date)]);
      setMaster(m);
      setRows(r);
      setUpdated(new Date());
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }, [date]);

  useEffect(() => {
    setRows(null);
    load();
  }, [load]);

  // รีเฟรชอัตโนมัติทุก 30 วินาที เมื่อดูวันนี้
  useEffect(() => {
    if (date !== todayStr()) return undefined;
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [date, load]);

  async function cancel(b) {
    const reason = prompt(
      `ยืนยันยกเลิกการจองนี้?\n\n${roomName(b.room_id)}\n${hm(b.start_time)} – ${hm(b.end_time)} น.\n${topicText(b)}\n\nระบุเหตุผล (ไม่บังคับ) แล้วกด OK`,
      '',
    );
    if (reason === null) return;
    try {
      await rpc('cancel_reservation', { p_id: b.id, p_reason: reason });
      notifyLine(b.id, 'cancel');
      showToast('ยกเลิกการจองแล้ว', 'success');
      load();
    } catch (e) {
      showToast(e.message, 'error');
    }
  }

  async function move(b, roomId, start = hm(b.start_time), end = hm(b.end_time)) {
    try {
      await rpc('update_reservation', { p_id: b.id, p_room_id: roomId, p_start: start, p_end: end });
      notifyLine(b.id, 'update');
      showToast('บันทึกแล้ว', 'success');
      setEditing(null);
      load();
      return null;
    } catch (e) {
      return e.message;
    }
  }

  const roomName = (id) => master?.rooms.find((r) => r.id === id)?.name || '';

  const isToday = date === todayStr();
  const now = nowMin();
  const pad = (n) => String(n).padStart(2, '0');

  return (
    <div className="pg-dash">
      <div className="header">
        <div className="brand">
          <Link to={home.to} className="logo-chip"><img src="/logo.png" alt="BNI" /></Link>
          <div className="title">
            <h1>Dashboard ภาพรวมการจองห้องประชุม</h1>
            <div className="sub">
              <span>{thaiDate(date)}</span>
              {isToday && <Clock className="clock" />}
            </div>
          </div>
        </div>
        <div className="header-right">
          <Link className="home-link" to={home.to}>← {home.label}</Link>
          <Link className="cal-link" to={`/calendar?m=${date.slice(0, 7)}`}>📆 ปฏิทินการจองรายเดือน</Link>
          <div className="date-bar">
            <button title="วันก่อนหน้า" onClick={() => setDate(addDays(date, -1))}>‹</button>
            <DayPicker value={date} onChange={(v) => v && setDate(v)} />
            <button title="วันถัดไป" onClick={() => setDate(addDays(date, 1))}>›</button>
            <button className="today-btn" onClick={() => setDate(todayStr())}>วันนี้</button>
          </div>
        </div>
      </div>

      {!master || !rows ? (
        <div className="loading">{error || 'กำลังโหลดข้อมูล...'}</div>
      ) : (
        <>
          <div className="summary">
            รวมทั้งหมด <b>{rows.length}</b> การจองในวันนี้ • {master.rooms.length} ห้องประชุม
            {isAdmin && ' • โหมดผู้ดูแล: ลากการ์ดเพื่อย้ายห้องได้'}
          </div>

          <div className="grid">
            {master.rooms.map((room) => {
              const list = rows.filter((r) => r.room_id === room.id);
              return (
                <div
                  key={room.id}
                  className={`room-col${hoverRoom === room.id ? ' drop-hover' : ''}`}
                  onDragOver={(e) => {
                    if (dragId) {
                      e.preventDefault();
                      setHoverRoom(room.id);
                    }
                  }}
                  onDragLeave={() => setHoverRoom(null)}
                  onDrop={async (e) => {
                    e.preventDefault();
                    setHoverRoom(null);
                    const b = rows.find((r) => r.id === dragId);
                    setDragId(null);
                    if (!b || b.room_id === room.id) return;
                    if (confirm(`ย้ายการจองนี้?\n\n${topicText(b)}\nจาก: ${roomName(b.room_id)}\nไป: ${room.name}\n(${hm(b.start_time)} - ${hm(b.end_time)} น. เวลาคงเดิม)`)) {
                      const err = await move(b, room.id);
                      if (err) showToast(err, 'error');
                    }
                  }}
                >
                  <div className="room-head">
                    <span className="name">{room.name}</span>
                    <span className={`count${list.length === 0 ? ' zero' : ''}`}>{list.length} รายการ</span>
                  </div>
                  {list.length === 0 && <div className="empty">ไม่มีการจอง</div>}
                  {list.map((b) => {
                    const live = isToday && toMin(b.start_time) <= now && now < toMin(b.end_time);
                    const endedToday = isToday && now >= toMin(b.end_time);
                    const finished = endedToday || date < todayStr();
                    const abbr = deptAbbr(master, b.department);
                    const related = (b.related_depts || []).map((d) => master.abbr[d]).filter(Boolean);
                    const canCancel = !finished || isAdmin;
                    return (
                      <div
                        key={b.id}
                        draggable={isAdmin}
                        onDragStart={() => setDragId(b.id)}
                        onDragEnd={() => setDragId(null)}
                        className={`bk${live ? ' live' : ''}${endedToday ? ' ended' : ''}${dragId === b.id ? ' dragging' : ''}`}
                      >
                        {(isAdmin || canCancel) && (
                          <div className="bk-actions">
                            {isAdmin && <button className="edit-btn" title="แก้ไขห้อง/เวลา" onClick={() => setEditing(b)}>✎</button>}
                            {canCancel && <button className="cancel-btn" title="ยกเลิกการจอง" onClick={() => cancel(b)}>×</button>}
                          </div>
                        )}
                        {live && <div className="live-badge"><span className="pulse" />กำลังประชุม</div>}
                        {endedToday && <div className="ended-badge">จบแล้ว</div>}
                        <div className="time">{hm(b.start_time)} - {hm(b.end_time)} น.</div>
                        <div className="topic">{topicText(b)}</div>
                        <div className="who">
                          {abbr && <span className="dept-tag">{abbr}</span>}
                          {b.booker_name && b.booker_name !== '-' && <>ผู้จอง: {b.booker_name}</>}
                        </div>
                        {related.length > 0 && (
                          <div className="related">
                            <span className="rel-label">ผู้เกี่ยวข้อง:</span>
                            {related.map((x) => <span key={x} className="dept-tag rel">{x}</span>)}
                          </div>
                        )}
                        <button className="photo-btn" onClick={() => setPhotoOf(b)}>
                          📷 บันทึกภาพการประชุม{b.photoCount ? ` (${b.photoCount})` : ''}
                        </button>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </>
      )}

      {updated && (
        <div className="updated">
          อัปเดตล่าสุด {pad(updated.getHours())}:{pad(updated.getMinutes())}:{pad(updated.getSeconds())}
        </div>
      )}

      <PhotoModal
        reservation={photoOf}
        onClose={() => {
          setPhotoOf(null);
          load();
        }}
      />
      {editing && <EditModal b={editing} rooms={master.rooms} onClose={() => setEditing(null)} onSave={move} />}
      {toast}
    </div>
  );
}

// ช่องวันที่ วว/ดด/ปปปป บนแถบหัว (ทับ native date picker)
function DayPicker({ value, onChange }) {
  const ref = useRef(null);
  return (
    <div
      className="dp-wrap"
      onClick={() => {
        try {
          ref.current.showPicker();
        } catch {
          ref.current.focus();
        }
      }}
    >
      <input type="text" className="dp-visible" readOnly value={ddmmyyyy(value)} placeholder="วว/ดด/ปปปป" />
      <span className="dp-ico">📅</span>
      <input ref={ref} type="date" className="dp-native" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

function EditModal({ b, rooms, onClose, onSave }) {
  const [room, setRoom] = useState(b.room_id);
  const [start, setStart] = useState(hm(b.start_time));
  const [end, setEnd] = useState(hm(b.end_time));
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const times = [];
  for (let m = OPEN_MIN; m <= CLOSE_MIN; m += STEP) times.push(fromMin(m));

  async function save() {
    if (toMin(end) <= toMin(start)) return setErr('เวลาจบต้องอยู่หลังเวลาเริ่ม');
    setBusy(true);
    const e = await onSave(b, Number(room), start, end);
    setBusy(false);
    if (e) setErr(e);
  }

  return (
    <div className="edit-overlay show" onMouseDown={(ev) => ev.target === ev.currentTarget && onClose()}>
      <div className="edit-card">
        <h3>แก้ไขการจอง</h3>
        <div className="edit-info">{topicText(b)}</div>
        <div className="edit-field" style={{ marginBottom: 12 }}>
          <label>ห้องประชุม</label>
          <select value={room} onChange={(e) => setRoom(e.target.value)}>
            {rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </div>
        <div className="edit-row">
          <div className="edit-field">
            <label>เวลาเริ่ม</label>
            <select value={start} onChange={(e) => setStart(e.target.value)}>
              {times.slice(0, -1).map((t) => <option key={t} value={t}>{t} น.</option>)}
            </select>
          </div>
          <span className="edit-dash">–</span>
          <div className="edit-field">
            <label>เวลาจบ</label>
            <select value={end} onChange={(e) => setEnd(e.target.value)}>
              {times.slice(1).map((t) => <option key={t} value={t}>{t} น.</option>)}
            </select>
          </div>
        </div>
        <div className="edit-err">{err}</div>
        <div className="edit-actions">
          <button className="edit-cancel" onClick={onClose}>ยกเลิก</button>
          <button className="edit-save" disabled={busy} onClick={save}>{busy ? 'กำลังบันทึก...' : 'บันทึก'}</button>
        </div>
      </div>
    </div>
  );
}
