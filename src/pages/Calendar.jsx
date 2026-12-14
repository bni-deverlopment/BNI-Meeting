// ปฏิทินการจองรายเดือน
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ErrorBox, Modal, PageHeader, Spinner } from '../components/ui';
import PhotoModal from '../components/PhotoModal';
import {
  deptAbbr, hm, loadMaster, loadRange, ROOM_COLORS, TH_MONTHS, thaiDate, todayStr, topicText, WEEKDAYS,
} from '../lib/data';

const pad = (n) => String(n).padStart(2, '0');
// ชื่อวันแบบย่อสำหรับจอมือถือ
const WEEKDAYS_SHORT = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];

export default function Calendar() {
  const [params, setParams] = useSearchParams();
  const ym = params.get('m') || todayStr().slice(0, 7);
  const [y, m] = ym.split('-').map(Number);
  const setYm = (v) => setParams(v === todayStr().slice(0, 7) ? {} : { m: v }, { replace: true });
  const shift = (d) => {
    const dt = new Date(y, m - 1 + d, 1);
    setYm(`${dt.getFullYear()}-${pad(dt.getMonth() + 1)}`);
  };

  const [master, setMaster] = useState(null);
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [day, setDay] = useState(null);
  const [photoOf, setPhotoOf] = useState(null);

  const daysInMonth = new Date(y, m, 0).getDate();
  const load = () =>
    Promise.all([loadMaster(), loadRange(`${ym}-01`, `${ym}-${pad(daysInMonth)}`)])
      .then(([mm, r]) => {
        setMaster(mm);
        setRows(r);
      })
      .catch((e) => setError(e.message));

  useEffect(() => {
    setRows(null);
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ym]);

  if (!master || !rows) return error ? <div className="p-6"><ErrorBox>{error}</ErrorBox></div> : <Spinner text="กำลังโหลดปฏิทิน..." />;

  const color = (roomId) => ROOM_COLORS[master.rooms.findIndex((r) => r.id === roomId) % ROOM_COLORS.length] || ['#eee', '#999'];
  const roomName = (id) => master.rooms.find((r) => r.id === id)?.name || '';
  const byDay = {};
  rows.forEach((r) => (byDay[r.meeting_date] ||= []).push(r));
  const startDow = new Date(y, m - 1, 1).getDay();
  const today = todayStr();
  const dayList = day ? byDay[day] || [] : [];

  return (
    <div className="p-4 sm:p-6">
      <PageHeader
        title="ปฏิทินการจองห้องประชุม"
        sub={<>รวม <b>{rows.length}</b> การจองในเดือนนี้</>}
        right={
          <>
            <Link to="/dashboard" className="btn-secondary text-sm">📊 Dashboard</Link>
            <div className="flex items-center gap-1">
              <button className="btn-secondary px-3" onClick={() => shift(-1)}>‹</button>
              <span className="min-w-36 text-center font-semibold text-navy">{TH_MONTHS[m - 1]} {y + 543}</span>
              <button className="btn-secondary px-3" onClick={() => shift(1)}>›</button>
              <button className="btn-primary text-sm" onClick={() => setYm(today.slice(0, 7))}>เดือนนี้</button>
            </div>
          </>
        }
      />

      <div className="mb-3 flex flex-wrap gap-3 text-sm">
        {master.rooms.map((r) => (
          <span key={r.id} className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full" style={{ background: color(r.id)[1] }} /> {r.name}
          </span>
        ))}
      </div>

      <div>
        <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
          <div className="grid grid-cols-7 bg-navy text-center text-sm text-white">
            {WEEKDAYS.map((w, i) => (
              <div key={w} className={`py-2 ${i === 0 || i === 6 ? 'text-red-200' : ''}`}>
                <span className="sm:hidden">{WEEKDAYS_SHORT[i]}</span>
                <span className="hidden sm:inline">{w}</span>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {Array.from({ length: startDow }, (_, i) => <div key={`x${i}`} className="min-h-16 border-t border-r border-slate-100 bg-slate-50 sm:min-h-28" />)}
            {Array.from({ length: daysInMonth }, (_, i) => {
              const d = i + 1;
              const ds = `${ym}-${pad(d)}`;
              const dow = new Date(y, m - 1, d).getDay();
              const list = byDay[ds] || [];
              return (
                <div
                  key={ds}
                  onClick={() => list.length && setDay(ds)}
                  className={`min-h-16 min-w-0 border-t border-r border-slate-100 p-1 sm:min-h-28 sm:p-1.5 ${list.length ? 'cursor-pointer hover:bg-slate-50' : ''} ${
                    dow === 0 || dow === 6 ? 'bg-slate-50/70' : ''
                  }`}
                >
                  <div className={`mb-1 inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-sm ${ds === today ? 'bg-bni-red font-semibold text-white' : 'text-slate-500'}`}>
                    {d}
                  </div>
                  {/* มือถือ: จุดสีห้อง + จำนวน · จอใหญ่: แถบรายการ */}
                  {list.length > 0 && (
                    <div className="sm:hidden">
                      <div className="flex flex-wrap gap-0.5">
                        {list.slice(0, 6).map((b) => (
                          <span key={b.id} className="h-2 w-2 rounded-full" style={{ background: color(b.room_id)[1] }} />
                        ))}
                      </div>
                      <div className="mt-0.5 text-[10px] leading-tight text-slate-500">{list.length} รายการ</div>
                    </div>
                  )}
                  <div className="hidden sm:block">
                  {list.slice(0, 3).map((b) => {
                    const c = color(b.room_id);
                    return (
                      <div key={b.id} className="mb-0.5 truncate rounded px-1.5 py-0.5 text-xs" style={{ background: c[0], color: c[1], borderLeft: `3px solid ${c[1]}` }}>
                        {hm(b.start_time)} {topicText(b)}
                      </div>
                    );
                  })}
                  {list.length > 3 && <div className="text-xs text-slate-500">+{list.length - 3} รายการ</div>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <Modal open={!!day} onClose={() => setDay(null)} title={day ? thaiDate(day) : ''}>
        <div className="space-y-2">
          {dayList.map((b) => {
            const c = color(b.room_id);
            const abbr = deptAbbr(master, b.department);
            const related = (b.related_depts || []).map((d) => master.abbr[d]).filter(Boolean);
            return (
              <div key={b.id} className="rounded-xl p-3" style={{ background: c[0], borderLeft: `4px solid ${c[1]}` }}>
                <div className="font-semibold" style={{ color: c[1] }}>{hm(b.start_time)} - {hm(b.end_time)} น. · {roomName(b.room_id)}</div>
                <div>{topicText(b)}</div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-sm text-slate-600">
                  {abbr && <span className="dept-tag">{abbr}</span>} ผู้จอง: {b.booker_name}
                </div>
                {related.length > 0 && <div className="mt-1 text-xs text-slate-500">ผู้เกี่ยวข้อง: {related.join(', ')}</div>}
                <button className="mt-2 rounded-lg bg-white/70 px-3 py-1 text-sm hover:bg-white" onClick={() => setPhotoOf(b)}>
                  📷 บันทึกภาพการประชุม{b.photoCount ? ` (${b.photoCount})` : ''}
                </button>
              </div>
            );
          })}
        </div>
      </Modal>
      <PhotoModal
        reservation={photoOf}
        onClose={() => {
          setPhotoOf(null);
          load();
        }}
      />
    </div>
  );
}
