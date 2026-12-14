// จอหน้าห้อง (แท็บเล็ต/ทีวีหน้าห้องประชุม) — /display/<id ห้อง>
// แสดงสถานะว่าง/ไม่ว่าง, การประชุมถัดไป, ตารางวันนี้ และปุ่มจองด่วน
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { Clock, Spinner, useToast } from '../components/ui';
import { CLOSE_MIN, deptAbbr, hm, loadDay, loadMaster, nowMin, OPEN_MIN, thaiDate, todayStr, toMin, topicText } from '../lib/data';
import { notifyLine, rpc } from '../lib/supabase';

export default function Display() {
  const { roomId } = useParams();
  const [master, setMaster] = useState(null);
  const [rows, setRows] = useState(null);
  const [busy, setBusy] = useState(false);
  const [toast, showToast] = useToast();
  const [, tick] = useState(0);

  const load = useCallback(async () => {
    try {
      const [m, r] = await Promise.all([loadMaster(), loadDay(todayStr())]);
      setMaster(m);
      setRows(r.filter((x) => String(x.room_id) === roomId));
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
      showToast(`จองด่วน ${min} นาทีสำเร็จ`, 'success');
      load();
    } catch (e) {
      showToast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  const badge = (b) => {
    const a = deptAbbr(master, b.department);
    return a ? <span className="mr-2 rounded-md bg-white/20 px-1.5 text-sm">{a}</span> : null;
  };

  return (
    <div className="grid min-h-screen grid-cols-1 lg:grid-cols-2">
      <div className={`flex flex-col justify-between p-8 text-white lg:p-12 ${busyRoom ? 'bg-red-700' : 'bg-emerald-700'}`}>
        <div>
          <div className="text-4xl font-semibold lg:text-5xl">{room.name}</div>
          <div className="mt-1 text-lg opacity-80">{thaiDate(todayStr())}</div>
        </div>
        <div className="my-10">
          <div className="flex items-center gap-4 text-6xl font-bold lg:text-7xl">
            <span className={`h-6 w-6 rounded-full ${busyRoom ? 'animate-pulse bg-white' : 'bg-white/80'}`} />
            {busyRoom ? 'ไม่ว่าง' : 'ว่าง'}
          </div>
          <div className="mt-3 text-2xl opacity-90">{sub}</div>
          {current && (
            <div className="mt-6 rounded-2xl bg-black/20 p-4 text-xl">
              กำลังประชุม: <b>{hm(current.start_time)} - {hm(current.end_time)} น.</b>
              <div className="mt-1">{badge(current)}{topicText(current)}</div>
            </div>
          )}
        </div>
        {!busyRoom && !afterHours ? (
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-lg">จองด่วน:</span>
            {[30, 60, 90].map((m) => (
              <button key={m} disabled={busy} onClick={() => quick(m)} className="rounded-2xl bg-white/20 px-6 py-4 text-2xl font-semibold hover:bg-white/30 disabled:opacity-50">
                {m} <span className="text-base font-normal">นาที</span>
              </button>
            ))}
          </div>
        ) : (
          <div />
        )}
      </div>

      <div className="flex flex-col bg-slate-50 p-8 lg:p-12">
        <div className="flex items-center justify-between">
          <img src="/logo.png" alt="BNI" className="h-14" />
          <Clock seconds={false} className="text-6xl font-semibold text-navy" />
        </div>
        <div className="mt-8 rounded-2xl bg-navy p-5 text-white">
          <div className="text-sm tracking-widest uppercase opacity-70">Next Meeting</div>
          {next ? (
            <>
              <div className="text-3xl font-semibold">{hm(next.start_time)} - {hm(next.end_time)} น.</div>
              <div className="text-xl">{badge(next)}{topicText(next)}</div>
            </>
          ) : (
            <div className="text-xl opacity-80">ไม่มีการประชุมถัดไปวันนี้</div>
          )}
        </div>
        <h3 className="mt-8 mb-3 text-xl font-semibold text-navy">ตารางการจองวันนี้</h3>
        <div className="flex-1 space-y-2 overflow-auto">
          {rows.length === 0 && <div className="text-slate-400">ยังไม่มีการจองในวันนี้</div>}
          {rows.map((b) => {
            const live = b === current;
            const done = toMin(b.end_time) <= now;
            return (
              <div key={b.id} className={`flex gap-4 rounded-xl p-3 text-lg ${live ? 'bg-red-100 ring-2 ring-red-400' : 'bg-white ring-1 ring-slate-200'} ${done ? 'opacity-50' : ''}`}>
                <span className="w-36 flex-none font-semibold text-navy">{hm(b.start_time)} - {hm(b.end_time)}</span>
                <span>
                  {deptAbbr(master, b.department) && <span className="dept-tag mr-2">{deptAbbr(master, b.department)}</span>}
                  {topicText(b)}
                </span>
              </div>
            );
          })}
        </div>
      </div>
      {toast}
    </div>
  );
}

function RoomPicker() {
  const [rooms, setRooms] = useState(null);
  useEffect(() => {
    loadMaster().then((m) => setRooms(m.rooms));
  }, []);
  if (!rooms) return <Spinner />;
  return (
    <div className="mx-auto max-w-md p-6">
      <div className="card">
        <h1 className="mb-1 text-xl font-semibold text-navy">จอหน้าห้องประชุม</h1>
        <p className="mb-4 text-sm text-slate-500">เปิดลิงก์ของห้องบนแท็บเล็ต/ทีวีหน้าห้อง แล้วเปิดค้างไว้</p>
        <div className="space-y-2">
          {rooms.map((r) => (
            <Link key={r.id} to={`/display/${r.id}`} className="btn-secondary w-full justify-between">
              {r.name} <span className="text-xs text-slate-400">/display/{r.id}</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
