// แปลง Google Sheet เดิม (export xlsx) → SQL สำหรับนำเข้า Supabase
// ใช้: node scripts/build-legacy-import.cjs review/legacy.xlsx > review/import.sql
// - ชีต Reservation → reservation (source = 'import') · ข้ามแถวที่ไม่มีห้อง/เวลา
// - ชีต รูปการประชุม → photo (legacy_drive_id) จับคู่ด้วย key "วันที่|ห้อง|เริ่ม|จบ"
// - ชีต ตารางการจอง เป็นข้อมูลซ้ำ ไม่ใช้
// แถวที่เวลาซ้อนกัน (ฐานข้อมูลใหม่ไม่ยอม) จะถูกข้ามและแจ้งใน NOTICE
const ExcelJS = require('exceljs');

const q = (v) => (v == null || v === '' ? 'null' : `'${String(v).replace(/'/g, "''")}'`);
const pad = (n) => String(n).padStart(2, '0');

function cellText(v) {
  if (v == null) return '';
  if (typeof v === 'object' && !(v instanceof Date)) return String(v.text ?? v.result ?? '');
  return String(v);
}
function toDate(v) {
  if (v instanceof Date) return `${v.getUTCFullYear()}-${pad(v.getUTCMonth() + 1)}-${pad(v.getUTCDate())}`;
  const s = cellText(v).trim();
  return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : '';
}
function toTime(v) {
  if (v instanceof Date) return `${pad(v.getUTCHours())}:${pad(v.getUTCMinutes())}`;
  const m = cellText(v).trim().match(/^(\d{1,2}):(\d{2})/);
  return m ? `${pad(m[1])}:${m[2]}` : '';
}

(async () => {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(process.argv[2]);
  const out = [];
  let skipped = 0;
  const resv = [];

  wb.getWorksheet('Reservation').eachRow((row, i) => {
    if (i === 1) return;
    const v = row.values;
    const date = toDate(v[1]);
    const room = cellText(v[2]).trim();
    const start = toTime(v[3]);
    const end = toTime(v[4]);
    if (!date || !room || !start || !end || end <= start) {
      skipped++;
      return;
    }
    const related = cellText(v[7]).split(',').map((s) => s.trim()).filter(Boolean);
    resv.push({ date, room, start, end, name: cellText(v[5]).trim() || '-', dept: cellText(v[6]).trim(), related, topic: cellText(v[8]).trim(), details: cellText(v[9]).trim() });
  });

  out.push('-- สร้างโดย scripts/build-legacy-import.cjs');
  out.push(`-- การจอง ${resv.length} รายการ (ข้ามแถวว่าง/ไม่ครบ ${skipped} แถว)`);
  out.push('do $$ declare n_ok int := 0; n_skip int := 0; begin');
  for (const r of resv) {
    const rel = r.related.length ? `array[${r.related.map(q).join(',')}]::text[]` : `'{}'::text[]`;
    out.push(
      `begin insert into public.reservation (room_id, meeting_date, start_time, end_time, booker_name, department, related_depts, topic, details, source, notified_at) ` +
        `select id, ${q(r.date)}, ${q(r.start)}, ${q(r.end)}, ${q(r.name)}, ${q(r.dept)}, ${rel}, ${q(r.topic)}, ${q(r.details)}, 'import', now() from public.room where name = ${q(r.room)}; n_ok := n_ok + 1; ` +
        `exception when exclusion_violation then n_skip := n_skip + 1; raise notice 'ซ้อน: % % %-%', ${q(r.room)}, ${q(r.date)}, ${q(r.start)}, ${q(r.end)}; end;`,
    );
  }
  out.push("raise notice 'นำเข้าการจอง % รายการ, ข้าม (เวลาซ้อน) % รายการ', n_ok, n_skip; end $$;");

  // รูป
  const photos = [];
  wb.getWorksheet('รูปการประชุม').eachRow((row, i) => {
    if (i === 1) return;
    const v = row.values;
    const [date, room, start, end] = cellText(v[1]).split('|');
    const fileId = cellText(v[2]).trim();
    if (!fileId || !date) return;
    const at = v[4] instanceof Date ? v[4].toISOString() : null;
    photos.push({ date, room, start, end, fileId, at });
  });
  out.push(`-- รูป ${photos.length} รูป (เก็บเป็นลิงก์ Google Drive เดิมไว้ก่อน)`);
  for (const p of photos) {
    out.push(
      `insert into public.photo (reservation_id, legacy_drive_id, uploaded_by, created_at) ` +
        `select r.id, ${q(p.fileId)}, 'import', coalesce(${q(p.at)}::timestamptz, now()) from public.reservation r join public.room m on m.id = r.room_id ` +
        `where r.source = 'import' and r.meeting_date = ${q(p.date)} and m.name = ${q(p.room)} and r.start_time = ${q(p.start)} and r.end_time = ${q(p.end)} limit 1;`,
    );
  }
  console.log(out.join('\n'));
})();
