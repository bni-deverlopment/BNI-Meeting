// ฟอร์มจองห้องประชุม (ไม่ต้องล็อกอิน)
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useHome } from '../lib/auth';
import { ErrorBox, Spinner } from '../components/ui';
import { ddmmyyyy, endSlots, loadDay, loadMaster, startSlots, thaiDate, todayStr } from '../lib/data';
import { notifyLine, rpc } from '../lib/supabase';

const EMPTY = { room: '', date: '', start: '', end: '', name: '', department: '', related: [], topic: '', details: '' };

export default function Book() {
  const home = useHome();
  const [master, setMaster] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [dayBookings, setDayBookings] = useState(null); // การจองของห้อง+วันที่ที่เลือก
  const [error, setError] = useState('');
  const [done, setDone] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadMaster().then(setMaster).catch((e) => setError(e.message));
  }, []);

  // โหลดการจองของวันที่เลือก (ใช้คำนวณเวลาว่าง)
  const loadSlots = () => {
    if (!form.room || !form.date) return setDayBookings(null);
    setDayBookings(undefined);
    loadDay(form.date)
      .then((rows) => setDayBookings(rows.filter((r) => String(r.room_id) === form.room)))
      .catch((e) => setError(e.message));
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(loadSlots, [form.room, form.date]);

  const starts = useMemo(() => (dayBookings ? startSlots(dayBookings, form.date) : []), [dayBookings, form.date]);
  const ends = useMemo(() => (dayBookings && form.start ? endSlots(dayBookings, form.start) : []), [dayBookings, form.start]);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (form.topic === 'อื่นๆ' && !form.details.trim()) return setError('กรุณาระบุรายละเอียดหัวข้อการประชุม');
    setSaving(true);
    try {
      const id = await rpc('book_reservation', {
        p_room_id: Number(form.room),
        p_date: form.date,
        p_start: form.start,
        p_end: form.end,
        p_name: form.name,
        p_department: form.department,
        p_related: form.related,
        p_topic: form.topic,
        p_details: form.details,
      });
      notifyLine(id, 'book');
      const room = master.rooms.find((r) => String(r.id) === form.room)?.name;
      setDone({ ...form, room });
      setForm(EMPTY);
      setDayBookings(null);
    } catch (err) {
      setError(err.message);
      loadSlots(); // อาจมีคนจองตัดหน้า → โหลดเวลาว่างใหม่
    } finally {
      setSaving(false);
    }
  }

  if (!master) return error ? <div className="p-6"><ErrorBox>{error}</ErrorBox></div> : <Spinner />;

  const availableCount = starts.filter((s) => s.status === 'available').length;
  const req = <span className="req">*</span>;

  return (
    <div className="lg-shell">
      <div className="lg-book">
        <img className="lg-logo" src="/logo.png" alt="BNI Logo" />
        <h1 className="lg-title">ระบบจองห้องประชุม BNI</h1>
        <p className="lg-subtitle">กรอกข้อมูลเพื่อจองห้องประชุม</p>

        <Link className="back-home" to={home.to}>← กลับ{home.label}</Link>

        <form onSubmit={submit} className="lg-form">
          <div className="form-group">
            <label className="fl">เลือกห้องประชุม {req}</label>
            <select required value={form.room} onChange={(e) => setForm({ ...form, room: e.target.value, start: '', end: '' })}>
              <option value="">-- กรุณาเลือกห้อง --</option>
              {master.rooms.map((r) => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="fl">วันที่ต้องการจอง {req}</label>
            <LegacyDate value={form.date} min={todayStr()} onChange={(v) => setForm({ ...form, date: v, start: '', end: '' })} />
          </div>

          <div className="form-group">
            <label className="fl">เวลาเริ่มจอง {req}</label>
            <select required disabled={!dayBookings} value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value, end: '' })}>
              <option value="">
                {dayBookings === null
                  ? '-- กรุณาเลือกห้องและวันที่ก่อน --'
                  : dayBookings === undefined
                    ? '-- กำลังโหลด... --'
                    : availableCount === 0
                      ? '-- ไม่มีเวลาว่างในวันนี้ --'
                      : '-- เลือกเวลาเริ่ม --'}
              </option>
              {starts.map((s) => (
                <option key={s.time} value={s.status === 'available' ? s.time : ''} disabled={s.status !== 'available'}>
                  {s.time} น.{s.status === 'past' ? ' (หมดเวลา)' : s.status === 'booked' ? ' (จองแล้ว)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="fl">เวลาสิ้นสุด {req}</label>
            <select required disabled={!form.start} value={form.end} onChange={(e) => set('end', e.target.value)}>
              <option value="">{form.start ? '-- เลือกเวลาสิ้นสุด --' : '-- กรุณาเลือกเวลาเริ่มก่อน --'}</option>
              {ends.map((t) => (
                <option key={t} value={t}>{t} น.</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="fl">ชื่อผู้จอง {req}</label>
            <input type="text" required maxLength={100} placeholder="กรอกชื่อ-นามสกุล" value={form.name} onChange={(e) => set('name', e.target.value)} />
          </div>

          <div className="form-group">
            <label className="fl">แผนก {req}</label>
            <select required value={form.department} onChange={(e) => set('department', e.target.value)}>
              <option value="">-- กรุณาเลือกแผนก --</option>
              {master.departments.map((d) => (
                <option key={d.name} value={d.name}>{d.name}</option>
              ))}
            </select>
          </div>

          <div className="form-group span-2">
            <label className="fl">
              แผนกที่เกี่ยวข้อง <span className="optional">(เลือกได้มากกว่า 1 หรือเว้นว่างได้)</span>
            </label>
            <div className="checkbox-grid">
              {master.departments.map((d) => {
                const on = form.related.includes(d.name);
                return (
                  <label key={d.name} className="chk">
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={() => set('related', on ? form.related.filter((x) => x !== d.name) : [...form.related, d.name])}
                    />
                    <span>{d.name}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="form-group">
            <label className="fl">หัวข้อการประชุม {req}</label>
            <select required value={form.topic} onChange={(e) => set('topic', e.target.value)}>
              <option value="">-- กรุณาเลือกหัวข้อ --</option>
              {master.topics.map((t) => (
                <option key={t.name} value={t.name}>
                  {t.name === 'อื่นๆ' ? 'อื่นๆ (ระบุในช่องด้านล่าง)' : t.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="fl">รายละเอียดหัวข้อการประชุม {form.topic === 'อื่นๆ' && req}</label>
            <input
              type="text"
              maxLength={500}
              required={form.topic === 'อื่นๆ'}
              placeholder={form.topic === 'อื่นๆ' ? 'โปรดระบุหัวข้อการประชุม' : 'ระบุรายละเอียด/วาระการประชุม (ถ้ามี)'}
              value={form.details}
              onChange={(e) => set('details', e.target.value)}
            />
          </div>

          <button type="submit" className="lg-submit span-2" disabled={saving}>
            {saving ? 'กำลังบันทึก...' : 'บันทึกการจอง'}
          </button>
        </form>

        {saving && (
          <div className="lg-loading">
            <div className="lg-spinner" />
            <p>กำลังประมวลผล...</p>
          </div>
        )}
        {error && <div className="lg-message error">{error}</div>}
        {done && (
          <div className="lg-message success">
            ✅ จองห้องประชุมสำเร็จ — {done.room} · {thaiDate(done.date)} · {done.start}–{done.end} น.
            <br />
            <Link to={`/dashboard?date=${done.date}`}>ดูใน Dashboard</Link> · <button onClick={() => setDone(null)}>ปิด</button>
          </div>
        )}
      </div>
    </div>
  );
}

// ช่องวันที่แบบ วว/ดด/ปปปป ทับ native date picker (เหมือนระบบเดิม)
function LegacyDate({ value, min, onChange }) {
  const ref = useRef(null);
  return (
    <div
      className="date-wrap"
      onClick={() => {
        try {
          ref.current.showPicker();
        } catch {
          ref.current.focus();
        }
      }}
    >
      <input type="text" className="date-visible" readOnly value={ddmmyyyy(value)} placeholder="วว/ดด/ปปปป" />
      <span className="date-ico">📅</span>
      <input ref={ref} type="date" className="date-native" required value={value} min={min} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
