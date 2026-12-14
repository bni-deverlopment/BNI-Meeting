// การอ่านข้อมูล + ตัวช่วยเรื่องเวลา/การแสดงผล
import { supabase, must, rpc } from './supabase';

export const OPEN_MIN = 8 * 60; // 08:00
export const CLOSE_MIN = 17 * 60; // 17:00
export const STEP = 30;

export const WEEKDAYS = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
export const TH_MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
export const ROOM_COLORS = [
  ['#e8eefb', '#2b4a7f'], ['#e1f4f2', '#0e7c86'], ['#fdf0e2', '#b45309'],
  ['#fbe9ef', '#b11c4a'], ['#eae6fb', '#5b3fb0'], ['#e7f6ec', '#1b7a3e'],
];

const pad = (n) => String(n).padStart(2, '0');
export const toMin = (t) => {
  const [h, m] = String(t || '0:0').split(':');
  return parseInt(h, 10) * 60 + parseInt(m, 10);
};
export const fromMin = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
export const hm = (t) => (t ? String(t).slice(0, 5) : '');
export const dateStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayStr = () => dateStr(new Date());
export const nowMin = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};
export function addDays(ds, n) {
  const [y, m, d] = ds.split('-').map(Number);
  return dateStr(new Date(y, m - 1, d + n));
}
export function thaiDate(ds, withWeekday = true) {
  const [y, m, d] = ds.split('-').map(Number);
  const wd = new Date(y, m - 1, d).getDay();
  return `${withWeekday ? `วัน${WEEKDAYS[wd]}ที่ ` : ''}${d} ${TH_MONTHS[m - 1]} ${y + 543}`;
}
export const ddmmyyyy = (ds) => (ds ? ds.split('-').reverse().join('/') : '');

// ชื่อหัวข้อที่ใช้แสดง (เลือก "อื่นๆ" → ใช้รายละเอียดที่พิมพ์เอง)
export function topicText(b) {
  if (!b) return 'การประชุม';
  const topic = (b.topic || '').trim();
  const details = (b.details || '').trim();
  if (topic === 'อื่นๆ') return details || 'อื่นๆ';
  if (topic && details) return `${topic} – ${details}`;
  return topic || details || 'การประชุม';
}

// ---------------------------------------------------------------- master (cache)
let masterCache = null;
export async function loadMaster() {
  if (masterCache) return masterCache;
  const [rooms, departments, topics] = await Promise.all([
    must(supabase.from('room').select('*').eq('active', true).order('sort_order')),
    must(supabase.from('department').select('*').eq('active', true).order('sort_order')),
    must(supabase.from('topic').select('*').eq('active', true).order('sort_order')),
  ]);
  const abbr = Object.fromEntries(departments.map((d) => [d.name, d.abbr]));
  masterCache = { rooms, departments, topics, abbr };
  return masterCache;
}
export const deptAbbr = (master, dept) => (dept ? master?.abbr[dept] || dept : '');

// ---------------------------------------------------------------- การจอง
const RES_COLS = '*, photo(count)';
const withCount = (rows) => rows.map((r) => ({ ...r, photoCount: r.photo?.[0]?.count || 0 }));

export async function loadDay(date) {
  const rows = await must(
    supabase.from('reservation').select(RES_COLS).eq('meeting_date', date).order('start_time'),
  );
  return withCount(rows);
}

export async function loadRange(from, to) {
  const rows = await must(
    supabase
      .from('reservation')
      .select(RES_COLS)
      .gte('meeting_date', from)
      .lte('meeting_date', to)
      .order('meeting_date')
      .order('start_time'),
  );
  return withCount(rows);
}

// ช่องเวลาเริ่ม 08:00–16:30 พร้อมสถานะ available / booked / past
export function startSlots(bookings, date) {
  const isToday = date === todayStr();
  const now = nowMin();
  const slots = [];
  for (let m = OPEN_MIN; m < CLOSE_MIN; m += STEP) {
    let status = 'available';
    if (date < todayStr() || (isToday && m + STEP <= now)) status = 'past';
    else if (bookings.some((b) => toMin(b.start_time) <= m && m < toMin(b.end_time))) status = 'booked';
    slots.push({ time: fromMin(m), status });
  }
  return slots;
}

// เวลาสิ้นสุดที่เลือกได้ = ถึงการจองถัดไป หรือ 17:00
export function endSlots(bookings, start) {
  const s = toMin(start);
  const nextStart = Math.min(
    CLOSE_MIN,
    ...bookings.map((b) => toMin(b.start_time)).filter((m) => m > s),
  );
  const out = [];
  for (let m = s + STEP; m <= nextStart; m += STEP) out.push(fromMin(m));
  return out;
}

// ---------------------------------------------------------------- รูป
const BUCKET = 'meeting-photos';
export function photoUrl(p, size = 800) {
  if (p.storage_path) return supabase.storage.from(BUCKET).getPublicUrl(p.storage_path).data.publicUrl;
  return `https://drive.google.com/thumbnail?id=${p.legacy_drive_id}&sz=w${size}`;
}

export async function loadPhotos(reservationId) {
  return must(supabase.from('photo').select('*').eq('reservation_id', reservationId).order('created_at'));
}

function compressImage(file, maxDim = 1600, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      let { width: w, height: h } = img;
      if (w > h && w > maxDim) {
        h = Math.round((h * maxDim) / w);
        w = maxDim;
      } else if (h > maxDim) {
        w = Math.round((w * maxDim) / h);
        h = maxDim;
      }
      const cv = document.createElement('canvas');
      cv.width = w;
      cv.height = h;
      cv.getContext('2d').drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      cv.toBlob((b) => (b ? resolve(b) : reject(new Error('แปลงรูปไม่สำเร็จ'))), 'image/jpeg', quality);
    };
    img.onerror = () => reject(new Error('อ่านไฟล์รูปไม่ได้'));
    img.src = url;
  });
}

export async function uploadPhoto(reservationId, file) {
  const blob = await compressImage(file);
  const path = `${reservationId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: 'image/jpeg' });
  if (error) throw new Error(error.message);
  await rpc('add_photo', { p_reservation_id: reservationId, p_path: path });
}

export async function deletePhoto(photo) {
  const path = await rpc('delete_photo', { p_id: photo.id });
  if (path) await supabase.storage.from(BUCKET).remove([path]);
}

export async function loadGallery() {
  const rows = await must(
    supabase
      .from('photo')
      .select('*, reservation:reservation_id(*)')
      .order('created_at', { ascending: false })
      .limit(2000),
  );
  const groups = new Map();
  for (const p of rows) {
    if (!p.reservation) continue; // การจองถูกยกเลิก
    const g = groups.get(p.reservation_id) || { reservation: p.reservation, photos: [] };
    g.photos.push(p);
    groups.set(p.reservation_id, g);
  }
  return [...groups.values()].sort((a, b) => {
    const ka = a.reservation.meeting_date + a.reservation.start_time;
    const kb = b.reservation.meeting_date + b.reservation.start_time;
    return ka < kb ? 1 : -1;
  });
}
