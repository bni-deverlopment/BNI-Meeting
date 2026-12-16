import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!url || !key) {
  throw new Error('ยังไม่ได้ตั้งค่า VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY (ดู .env.example)');
}

export const supabase = createClient(url, key, {
  // เก็บการล็อกอินแอดมินไว้แค่ในแท็บนี้ (ปิดแท็บ = ออกจากระบบ) เหมือนระบบเดิม — ปลอดภัยกับคอมกลางในโรงงาน
  auth: { persistSession: true, autoRefreshToken: true, storage: window.sessionStorage },
});

// แปลง error จาก Supabase ให้เป็นข้อความภาษาไทย
export function errorMessage(error) {
  if (!error) return '';
  if (error.code === 'P0429') return 'ทำรายการถี่เกินไป กรุณารอสักครู่แล้วลองใหม่';
  if (error.code === '42501') return error.message?.match(/[฀-๿]/) ? error.message : 'ไม่มีสิทธิ์ทำรายการนี้';
  if (error.message === 'Failed to fetch') return 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ต';
  return error.message || 'เกิดข้อผิดพลาด';
}

export async function rpc(fn, args) {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(errorMessage(error));
  return data;
}

export async function must(query) {
  const { data, error } = await query;
  if (error) throw new Error(errorMessage(error));
  return data;
}

// แจ้งเตือน LINE (ไม่รอผล — ถ้าส่งไม่สำเร็จไม่กระทบการจอง)
export function notifyLine(id, event) {
  supabase.functions.invoke('line-notify', { body: { id, event } }).catch(() => {});
}
