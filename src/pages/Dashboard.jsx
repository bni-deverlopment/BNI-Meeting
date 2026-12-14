// Dashboard รายวัน: ทุกคนดู/ยกเลิก/เพิ่มรูปได้ · แอดมินแก้เวลา + ลากย้ายห้องได้
import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Clock, DateField, ErrorBox, Modal, PageHeader, Spinner, useToast } from '../components/ui';
import PhotoModal from '../components/PhotoModal';
import { useAuth } from '../lib/auth';
import {
  addDays, CLOSE_MIN, deptAbbr, fromMin, hm, loadDay, loadMaster, nowMin, OPEN_MIN, STEP, thaiDate, todayStr, toMin, topicText,
} from '../lib/data';
import { notifyLine, rpc } from '../lib/supabase';

export default function Dashboard() {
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

  if (!master || !rows) return error ? <div className="p-6"><ErrorBox>{error}</ErrorBox></div> : <Spinner />;

  const isToday = date === todayStr();
  const now = nowMin();
  const pad = (n) => String(n).padStart(2, '0');

  return (
    <div className="p-4 sm:p-6">
      <PageHeader
        title="Dashboard สรุปการจองห้องประชุม"
        sub={
          <>
            {thaiDate(date)} {isToday && <Clock className="ml-2 font-medium text-navy" />}
          </>
        }
        right={
          <>
            <Link to="/calendar" className="btn-secondary text-sm">📆 ปฏิทินรายเดือน</Link>
            <div className="flex items-center gap-1">
              <button className="btn-secondary px-3" onClick={() => setDate(addDays(date, -1))} title="วันก่อนหน้า">‹</button>
              <DateField value={date} onChange={(v) => v && setDate(v)} className="w-40" />
              <button className="btn-secondary px-3" onClick={() => setDate(addDays(date, 1))} title="วันถัดไป">›</button>
              <button className="btn-primary text-sm" onClick={() => setDate(todayStr())}>วันนี้</button>
            </div>
          </>
        }
      />

      <div className="mb-3 text-slate-600">
        รวมทั้งหมด <b>{rows.length}</b> การจองในวันนี้ • {master.rooms.length} ห้องประชุม
        {isAdmin && <span className="ml-2 rounded-md bg-amber-100 px-2 py-0.5 text-xs text-amber-800">โหมดผู้ดูแล: ลากการ์ดเพื่อย้ายห้องได้</span>}
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {master.rooms.map((room) => {
          const list = rows.filter((r) => r.room_id === room.id);
          return (
            <div
              key={room.id}
              className={`rounded-2xl bg-white p-3 shadow-sm ring-1 transition ${hoverRoom === room.id ? 'ring-2 ring-navy' : 'ring-slate-200'}`}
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
              <div className="mb-3 flex items-center justify-between rounded-xl bg-navy px-3 py-2 text-white">
                <span className="font-semibold">{room.name}</span>
                <span className={`rounded-full px-2 text-xs ${list.length ? 'bg-white/20' : 'bg-white/10 opacity-70'}`}>{list.length} รายการ</span>
              </div>
              {list.length === 0 && <div className="py-6 text-center text-sm text-slate-400">ไม่มีการจอง</div>}
              <div className="space-y-2">
                {list.map((b) => {
                  const live = isToday && toMin(b.start_time) <= now && now < toMin(b.end_time);
                  const ended = (isToday && now >= toMin(b.end_time)) || date < todayStr();
                  const abbr = deptAbbr(master, b.department);
                  const related = (b.related_depts || []).map((d) => master.abbr[d]).filter(Boolean);
                  return (
                    <div
                      key={b.id}
                      draggable={isAdmin}
                      onDragStart={() => setDragId(b.id)}
                      onDragEnd={() => setDragId(null)}
                      className={`relative rounded-xl border-l-4 p-3 ring-1 ring-slate-200 ${
                        live ? 'border-emerald-500 bg-emerald-50' : ended ? 'border-slate-300 bg-slate-50 opacity-70' : 'border-navy bg-white'
                      } ${isAdmin ? 'cursor-grab' : ''}`}
                    >
                      <div className="absolute top-2 right-2 flex gap-1">
                        {isAdmin && (
                          <button className="h-7 w-7 rounded-lg text-slate-500 hover:bg-slate-200" title="แก้ไขเวลา" onClick={() => setEditing(b)}>✎</button>
                        )}
                        {(!ended || isAdmin) && (
                          <button className="h-7 w-7 rounded-lg text-red-500 hover:bg-red-100" title="ยกเลิกการจอง" onClick={() => cancel(b)}>×</button>
                        )}
                      </div>
                      {live && (
                        <div className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-2 py-0.5 text-xs text-white">
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" /> กำลังประชุม
                        </div>
                      )}
                      {ended && isToday && <div className="mb-1 text-xs text-slate-500">จบแล้ว</div>}
                      <div className="font-semibold text-navy">{hm(b.start_time)} - {hm(b.end_time)} น.</div>
                      <div className="pr-14 text-slate-800">{topicText(b)}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-sm text-slate-500">
                        {abbr && <span className="dept-tag">{abbr}</span>}
                        {b.booker_name && b.booker_name !== '-' && <>ผู้จอง: {b.booker_name}</>}
                      </div>
                      {related.length > 0 && (
                        <div className="mt-1 flex flex-wrap items-center gap-1 text-xs text-slate-500">
                          ผู้เกี่ยวข้อง: {related.map((a) => <span key={a} className="dept-tag bg-slate-100 text-slate-600">{a}</span>)}
                        </div>
                      )}
                      <button className="mt-2 w-full rounded-lg bg-slate-100 py-1.5 text-sm text-slate-600 hover:bg-slate-200" onClick={() => setPhotoOf(b)}>
                        📷 บันทึกภาพการประชุม{b.photoCount ? ` (${b.photoCount})` : ''}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {updated && (
        <div className="mt-4 text-right text-xs text-slate-400">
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
    <Modal open onClose={onClose} title="แก้ไขการจอง">
      <div className="mb-3 text-sm text-slate-500">{topicText(b)}</div>
      <label className="label">ห้องประชุม</label>
      <select className="input mb-3" value={room} onChange={(e) => setRoom(e.target.value)}>
        {rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
      </select>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">เวลาเริ่ม</label>
          <select className="input" value={start} onChange={(e) => setStart(e.target.value)}>
            {times.slice(0, -1).map((t) => <option key={t} value={t}>{t} น.</option>)}
          </select>
        </div>
        <div>
          <label className="label">เวลาจบ</label>
          <select className="input" value={end} onChange={(e) => setEnd(e.target.value)}>
            {times.slice(1).map((t) => <option key={t} value={t}>{t} น.</option>)}
          </select>
        </div>
      </div>
      <div className="mt-3"><ErrorBox>{err}</ErrorBox></div>
      <div className="mt-4 flex justify-end gap-2">
        <button className="btn-secondary" onClick={onClose}>ยกเลิก</button>
        <button className="btn-primary" disabled={busy} onClick={save}>{busy ? 'กำลังบันทึก...' : 'บันทึก'}</button>
      </div>
    </Modal>
  );
}
