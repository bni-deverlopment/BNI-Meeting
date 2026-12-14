// ฟอร์มจองห้องประชุม (ไม่ต้องล็อกอิน)
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { DateField, ErrorBox, PageHeader, Spinner } from '../components/ui';
import { endSlots, loadDay, loadMaster, startSlots, thaiDate, todayStr } from '../lib/data';
import { notifyLine, rpc } from '../lib/supabase';

const EMPTY = { room: '', date: '', start: '', end: '', name: '', department: '', related: [], topic: '', details: '' };

export default function Book() {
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

  return (
    <div className="mx-auto max-w-3xl p-4 sm:p-6">
      <PageHeader title="ระบบจองห้องประชุม BNI" sub="กรอกข้อมูลเพื่อจองห้องประชุม" />

      {done && (
        <div className="mb-4 rounded-2xl bg-emerald-50 p-4 text-emerald-800 ring-1 ring-emerald-200">
          <div className="font-semibold">✅ จองห้องประชุมสำเร็จ</div>
          <div className="text-sm">
            {done.room} · {thaiDate(done.date)} · {done.start}–{done.end} น.
          </div>
          <div className="mt-2 flex gap-3 text-sm">
            <Link to={`/dashboard?date=${done.date}`} className="underline">ดูใน Dashboard</Link>
            <button className="underline" onClick={() => setDone(null)}>จองเพิ่ม</button>
          </div>
        </div>
      )}

      <form onSubmit={submit} className="card grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label">เลือกห้องประชุม <span className="text-red-500">*</span></label>
          <select className="input" required value={form.room} onChange={(e) => setForm({ ...form, room: e.target.value, start: '', end: '' })}>
            <option value="">-- กรุณาเลือกห้อง --</option>
            {master.rooms.map((r) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="label">วันที่ต้องการจอง <span className="text-red-500">*</span></label>
          <DateField value={form.date} min={todayStr()} onChange={(v) => setForm({ ...form, date: v, start: '', end: '' })} />
        </div>

        <div>
          <label className="label">เวลาเริ่มจอง <span className="text-red-500">*</span></label>
          <select
            className="input"
            required
            disabled={!dayBookings}
            value={form.start}
            onChange={(e) => setForm({ ...form, start: e.target.value, end: '' })}
          >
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

        <div>
          <label className="label">เวลาสิ้นสุด <span className="text-red-500">*</span></label>
          <select className="input" required disabled={!form.start} value={form.end} onChange={(e) => set('end', e.target.value)}>
            <option value="">{form.start ? '-- เลือกเวลาสิ้นสุด --' : '-- กรุณาเลือกเวลาเริ่มก่อน --'}</option>
            {ends.map((t) => (
              <option key={t} value={t}>{t} น.</option>
            ))}
          </select>
        </div>

        <div>
          <label className="label">ชื่อผู้จอง <span className="text-red-500">*</span></label>
          <input className="input" required maxLength={100} placeholder="กรอกชื่อ-นามสกุล" value={form.name} onChange={(e) => set('name', e.target.value)} />
        </div>

        <div>
          <label className="label">แผนก <span className="text-red-500">*</span></label>
          <select className="input" required value={form.department} onChange={(e) => set('department', e.target.value)}>
            <option value="">-- กรุณาเลือกแผนก --</option>
            {master.departments.map((d) => (
              <option key={d.name} value={d.name}>{d.name}</option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2">
          <label className="label">
            แผนกที่เกี่ยวข้อง <span className="font-normal text-slate-400">(เลือกได้มากกว่า 1 หรือเว้นว่างได้)</span>
          </label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {master.departments.map((d) => {
              const on = form.related.includes(d.name);
              return (
                <label
                  key={d.name}
                  className={`flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm ring-1 transition ${
                    on ? 'bg-navy/10 ring-navy text-navy' : 'ring-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="checkbox"
                    className="accent-navy"
                    checked={on}
                    onChange={() => set('related', on ? form.related.filter((x) => x !== d.name) : [...form.related, d.name])}
                  />
                  {d.name}
                </label>
              );
            })}
          </div>
        </div>

        <div>
          <label className="label">หัวข้อการประชุม <span className="text-red-500">*</span></label>
          <select className="input" required value={form.topic} onChange={(e) => set('topic', e.target.value)}>
            <option value="">-- กรุณาเลือกหัวข้อ --</option>
            {master.topics.map((t) => (
              <option key={t.name} value={t.name}>
                {t.name === 'อื่นๆ' ? 'อื่นๆ (ระบุในช่องด้านล่าง)' : t.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="label">
            รายละเอียดหัวข้อการประชุม {form.topic === 'อื่นๆ' && <span className="text-red-500">*</span>}
          </label>
          <input
            className="input"
            maxLength={500}
            required={form.topic === 'อื่นๆ'}
            placeholder={form.topic === 'อื่นๆ' ? 'โปรดระบุหัวข้อการประชุม' : 'ระบุรายละเอียด/วาระการประชุม (ถ้ามี)'}
            value={form.details}
            onChange={(e) => set('details', e.target.value)}
          />
        </div>

        <div className="sm:col-span-2">
          <ErrorBox>{error}</ErrorBox>
          <button type="submit" className="btn-primary mt-2 w-full py-3 text-lg" disabled={saving}>
            {saving ? 'กำลังบันทึก...' : 'บันทึกการจอง'}
          </button>
        </div>
      </form>
    </div>
  );
}
