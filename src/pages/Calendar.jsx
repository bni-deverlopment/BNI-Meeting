// ปฏิทินการจองรายเดือน
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useHome } from '../lib/auth';
import PhotoModal from '../components/PhotoModal';
import {
  deptAbbr, hm, loadMaster, loadRange, ROOM_COLORS, TH_MONTHS, thaiDate, todayStr, topicText, WEEKDAYS,
} from '../lib/data';

const pad = (n) => String(n).padStart(2, '0');
// ชื่อวันแบบย่อสำหรับจอมือถือ
const WEEKDAYS_SHORT = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];

export default function Calendar() {
  const home = useHome();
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

  const ready = master && rows;
  const color = (roomId) => ROOM_COLORS[master.rooms.findIndex((r) => r.id === roomId) % ROOM_COLORS.length] || ['#eee', '#999'];
  const roomName = (id) => master.rooms.find((r) => r.id === id)?.name || '';
  const byDay = {};
  (rows || []).forEach((r) => (byDay[r.meeting_date] ||= []).push(r));
  const startDow = new Date(y, m - 1, 1).getDay();
  const today = todayStr();
  const dayList = day ? byDay[day] || [] : [];

  return (
    <div className="pg-cal">
      <div className="header">
        <div className="brand">
          <Link to={home.to} className="logo-chip"><img src="/logo.png" alt="BNI" /></Link>
          <div className="title">
            <h1>ปฏิทินการจองห้องประชุม</h1>
            <div className="sub">{rows ? <>รวม {rows.length} การจองในเดือนนี้</> : '\u00a0'}</div>
          </div>
        </div>
        <div className="cal-right">
          <Link className="home-link" to={home.to}>← {home.label}</Link>
          <Link className="home-link" to="/dashboard">📊 Dashboard</Link>
          <div className="month-bar">
            <button className="arrow" title="เดือนก่อน" onClick={() => shift(-1)}>‹</button>
            <span className="mlabel">{TH_MONTHS[m - 1]} {y + 543}</span>
            <button className="arrow" title="เดือนถัดไป" onClick={() => shift(1)}>›</button>
            <button onClick={() => setYm(today.slice(0, 7))}>เดือนนี้</button>
          </div>
        </div>
      </div>

      {ready && (
        <div className="legend">
          {master.rooms.map((r) => (
            <div key={r.id} className="item">
              <span className="dot" style={{ background: color(r.id)[1] }} />
              {r.name}
            </div>
          ))}
        </div>
      )}

      <div className="cal-wrap">
        <div id="cal">
          {!ready ? (
            <div className="loading" style={{ color: '#6b7280' }}>{error || 'กำลังโหลดปฏิทิน...'}</div>
          ) : (
            <>
              <div className="weekhead">
                {WEEKDAYS.map((w, i) => (
                  <div key={w} className={i === 0 || i === 6 ? 'wend' : ''}>
                    <span className="wd-full">{w}</span>
                    <span className="wd-short">{WEEKDAYS_SHORT[i]}</span>
                  </div>
                ))}
              </div>
              <div className="grid">
                {Array.from({ length: startDow }, (_, i) => <div key={`x${i}`} className="cell other" />)}
                {Array.from({ length: daysInMonth }, (_, i) => {
                  const d = i + 1;
                  const ds = `${ym}-${pad(d)}`;
                  const dow = new Date(y, m - 1, d).getDay();
                  const list = byDay[ds] || [];
                  const cls = ['cell', ds === today && 'today', (dow === 0 || dow === 6) && 'wend', list.length && 'has'].filter(Boolean).join(' ');
                  return (
                    <div key={ds} className={cls} onClick={() => list.length && setDay(ds)}>
                      <div className="daynum">{d}</div>
                      {list.slice(0, 3).map((b) => {
                        const c = color(b.room_id);
                        return (
                          <div key={b.id} className="chip" style={{ background: c[0], borderLeftColor: c[1] }}>
                            {hm(b.start_time)} {topicText(b)}
                          </div>
                        );
                      })}
                      {list.length > 3 && <div className="more">+{list.length - 3} รายการ</div>}
                      {list.length > 0 && (
                        <div className="dots">
                          {list.slice(0, 6).map((b) => <span key={b.id} style={{ background: color(b.room_id)[1] }} />)}
                          <div className="dots-n">{list.length} รายการ</div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>

      {day && (
        <div className="overlay show" onMouseDown={(e) => e.target === e.currentTarget && setDay(null)}>
          <div className="modal">
            <div className="modal-head">
              <h3>{thaiDate(day)}</h3>
              <button onClick={() => setDay(null)}>×</button>
            </div>
            <div className="modal-body">
              {dayList.map((b) => {
                const c = color(b.room_id);
                const abbr = deptAbbr(master, b.department);
                const related = (b.related_depts || []).map((d) => master.abbr[d]).filter(Boolean);
                return (
                  <div key={b.id} className="mbk" style={{ borderLeftColor: c[1] }}>
                    <div className="t">{hm(b.start_time)} - {hm(b.end_time)} น.</div>
                    <div className="r" style={{ color: c[1] }}>{roomName(b.room_id)}</div>
                    <div className="tp">{topicText(b)}</div>
                    {b.booker_name && b.booker_name !== '-' && (
                      <div className="w">
                        {abbr && <span className="dept-tag">{abbr}</span>}ผู้จอง: {b.booker_name}
                      </div>
                    )}
                    {related.length > 0 && (
                      <div className="mrel">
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
          </div>
        </div>
      )}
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
