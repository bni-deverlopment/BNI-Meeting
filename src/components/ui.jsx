import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ddmmyyyy } from '../lib/data';

export function Spinner({ text = 'กำลังโหลดข้อมูล...' }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-slate-500">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-navy" />
      {text}
    </div>
  );
}

export function ErrorBox({ children }) {
  if (!children) return null;
  return <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-red-200">{children}</div>;
}

// แถบหัวหน้าเว็บ: โลโก้ + ชื่อหน้า + ลิงก์กลับ + ปุ่มด้านขวา
export function PageHeader({ title, sub, back = '/', backLabel = '← หน้าหลัก', right }) {
  return (
    <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <Link to="/" className="rounded-xl bg-white p-1.5 shadow-sm ring-1 ring-slate-200">
          <img src="/logo.png" alt="BNI" className="h-10 w-auto" />
        </Link>
        <div>
          <h1 className="text-xl font-semibold text-navy sm:text-2xl">{title}</h1>
          {sub && <div className="text-sm text-slate-500">{sub}</div>}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {back && (
          <Link to={back} className="btn-secondary text-sm">
            {backLabel}
          </Link>
        )}
        {right}
      </div>
    </header>
  );
}

export function Modal({ open, onClose, title, children, wide }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}
    >
      <div className={`max-h-[90vh] w-full overflow-auto rounded-2xl bg-white shadow-xl ${wide ? 'max-w-3xl' : 'max-w-md'}`}>
        <div className="sticky top-0 flex items-center justify-between border-b border-slate-100 bg-white px-5 py-3">
          <h3 className="font-semibold text-navy">{title}</h3>
          <button className="text-2xl leading-none text-slate-400 hover:text-slate-700" onClick={onClose}>
            ×
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

// ข้อความแจ้งเตือนมุมจอ
export function useToast() {
  const [msg, setMsg] = useState(null);
  const timer = useRef(null);
  const show = (text, type = 'info') => {
    setMsg({ text, type });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), 3500);
  };
  const node = msg ? (
    <div
      className={`fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 rounded-xl px-5 py-3 text-white shadow-lg ${
        msg.type === 'error' ? 'bg-red-600' : msg.type === 'success' ? 'bg-emerald-600' : 'bg-slate-800'
      }`}
    >
      {msg.text}
    </div>
  ) : null;
  return [node, show];
}

// ช่องวันที่ แสดงเป็น วว/ดด/ปปปป กดแล้วเปิดปฏิทินของเครื่อง
export function DateField({ value, onChange, min, className = '' }) {
  const ref = useRef(null);
  return (
    <div
      className={`relative cursor-pointer ${className}`}
      onClick={() => {
        try {
          ref.current.showPicker();
        } catch {
          ref.current.focus();
        }
      }}
    >
      <input className="input cursor-pointer pr-10" readOnly value={ddmmyyyy(value)} placeholder="วว/ดด/ปปปป" />
      <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2">📅</span>
      <input
        ref={ref}
        type="date"
        value={value}
        min={min}
        onChange={(e) => onChange(e.target.value)}
        className="pointer-events-none absolute inset-0 opacity-0"
        tabIndex={-1}
      />
    </div>
  );
}

export function Clock({ seconds = true, className = '' }) {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  const p = (n) => String(n).padStart(2, '0');
  return (
    <span className={className}>
      {p(now.getHours())}:{p(now.getMinutes())}
      {seconds && `:${p(now.getSeconds())}`}
    </span>
  );
}
