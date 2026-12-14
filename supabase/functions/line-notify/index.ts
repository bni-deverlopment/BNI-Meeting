// แจ้งเตือน LINE (Messaging API) เมื่อมีการจอง / ยกเลิก / แก้ไข
// หน้าเว็บเรียกหลังทำรายการสำเร็จ: { id, event: 'book' | 'cancel' | 'update' }
// กันส่งซ้ำ/กันคนยิงเล่น: ส่งได้ครั้งเดียวต่อเหตุการณ์ และเฉพาะรายการที่เพิ่งเกิดภายใน 5 นาที
// ตั้งค่า secrets: LINE_CHANNEL_ACCESS_TOKEN, LINE_TO (User ID หรือ Group ID ปลายทาง)
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const FRESH_MS = 5 * 60 * 1000;

const ddmmyyyy = (ds: string) => ds.split('-').reverse().join('/');
const hm = (t: string) => t.slice(0, 5);
const fresh = (ts: string | null) => !!ts && Date.now() - new Date(ts).getTime() < FRESH_MS;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405);

  const token = Deno.env.get('LINE_CHANNEL_ACCESS_TOKEN');
  const to = Deno.env.get('LINE_TO');
  if (!token || !to) return json({ skipped: 'LINE ยังไม่ได้ตั้งค่า' });

  let body: { id?: number; event?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'bad request' }, 400);
  }
  const id = Number(body.id);
  const event = body.event;
  if (!Number.isInteger(id) || !['book', 'cancel', 'update'].includes(event ?? '')) {
    return json({ error: 'bad request' }, 400);
  }

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: r } = await db.from('reservation').select('*, room:room_id(name)').eq('id', id).maybeSingle();
  if (!r) return json({ skipped: 'not found' });

  // ตรวจว่าเหตุการณ์เกิดจริง + ยังไม่เคยแจ้ง แล้ว "จอง" สิทธิ์ส่งก่อน (กันส่งซ้ำเมื่อเรียกพร้อมกัน)
  let header = '';
  if (event === 'book') {
    if (r.cancelled_at || r.notified_at || !fresh(r.created_at)) return json({ skipped: 'already/old' });
    const { data } = await db.from('reservation').update({ notified_at: new Date().toISOString() })
      .eq('id', id).is('notified_at', null).select('id');
    if (!data?.length) return json({ skipped: 'race' });
    header = 'มีการจองห้องประชุมใหม่';
  } else if (event === 'cancel') {
    if (!r.cancelled_at || r.cancel_notified_at || !fresh(r.cancelled_at)) return json({ skipped: 'already/old' });
    const { data } = await db.from('reservation').update({ cancel_notified_at: new Date().toISOString() })
      .eq('id', id).is('cancel_notified_at', null).select('id');
    if (!data?.length) return json({ skipped: 'race' });
    header = 'ยกเลิกการจองห้องประชุม';
  } else {
    if (r.cancelled_at || !fresh(r.updated_at)) return json({ skipped: 'old' });
    const { data: sent } = await db.from('audit_log').select('id').eq('reservation_id', id)
      .eq('action', 'line_update').gte('at', r.updated_at).limit(1);
    if (sent?.length) return json({ skipped: 'already' });
    await db.from('audit_log').insert({ actor: 'system', action: 'line_update', reservation_id: id });
    header = 'แก้ไขการจองห้องประชุม';
  }

  // รูปแบบข้อความเดียวกับบอท "BNI Booking" ของระบบเดิม
  const lines = [
    header,
    `ห้อง: ${r.room?.name ?? '-'}`,
    `วันที่: ${ddmmyyyy(r.meeting_date)}`,
    `เวลา: ${hm(r.start_time)} - ${hm(r.end_time)} น.`,
    `ผู้จอง: ${r.booker_name}`,
  ];
  if (r.department) lines.push(`แผนก: ${r.department}`);
  if (r.topic) lines.push(`หัวข้อ: ${r.topic}`);
  if (r.details) lines.push(`รายละเอียด: ${r.details}`);
  if (r.related_depts?.length) lines.push(`แผนกที่เกี่ยวข้อง: ${r.related_depts.join(', ')}`);
  if (event === 'cancel' && r.cancel_reason) lines.push(`เหตุผลที่ยกเลิก: ${r.cancel_reason}`);
  lines.push(`ช่องทาง: ${r.source === 'quick' ? 'จองด่วน (หน้าห้อง)' : 'จองออนไลน์'}`);

  const res = await fetch('https://api.line.me/v2/bot/message/push', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ to, messages: [{ type: 'text', text: lines.join('\n') }] }),
  });
  if (!res.ok) {
    console.error('LINE push failed', res.status, await res.text());
    return json({ error: 'LINE ส่งไม่สำเร็จ' }, 502);
  }
  return json({ sent: true });
});
