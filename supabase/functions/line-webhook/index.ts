// LINE webhook — ใช้หา Group ID: เชิญบอทเข้ากลุ่ม หรือพิมพ์ "groupid" ในกลุ่ม → บอทตอบ ID กลับ (reply message ฟรี ไม่กินโควตา)
// secrets: LINE_CHANNEL_SECRET (ตรวจลายเซ็น), LINE_CHANNEL_ACCESS_TOKEN (ตอบกลับ)
// deploy แบบ verify_jwt=false เพราะ LINE เรียกเข้ามาโดยไม่มี JWT — ความปลอดภัยใช้ลายเซ็น x-line-signature แทน

const enc = new TextEncoder();

async function validSignature(body: string, signature: string | null, secret: string) {
  if (!signature) return false;
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(body)));
  const expected = btoa(String.fromCharCode(...mac));
  if (expected.length !== signature.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ signature.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('ok');
  const secret = Deno.env.get('LINE_CHANNEL_SECRET');
  const token = Deno.env.get('LINE_CHANNEL_ACCESS_TOKEN');
  if (!secret || !token) return new Response('not configured', { status: 503 });

  const body = await req.text();
  if (!(await validSignature(body, req.headers.get('x-line-signature'), secret))) {
    return new Response('bad signature', { status: 401 });
  }

  const { events = [] } = JSON.parse(body || '{}');
  for (const ev of events) {
    const src = ev.source || {};
    const text = ev.type === 'message' && ev.message?.type === 'text' ? String(ev.message.text).trim().toLowerCase() : '';
    const asked = ev.type === 'join' || text === 'groupid' || text === 'userid';
    if (!asked || !ev.replyToken) continue;

    const lines =
      src.type === 'group'
        ? ['Group ID ของกลุ่มนี้:', src.groupId]
        : src.type === 'room'
          ? ['Room ID ของห้องแชทนี้:', src.roomId]
          : ['User ID ของคุณ:', src.userId];
    console.log('line-webhook', src.type, src.groupId || src.roomId || src.userId);

    const res = await fetch('https://api.line.me/v2/bot/message/reply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ replyToken: ev.replyToken, messages: [{ type: 'text', text: lines.join('\n') }] }),
    });
    if (!res.ok) console.error('LINE reply failed', res.status, await res.text());
  }
  return new Response('ok');
});
