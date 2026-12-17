// แอดมินล็อกอินด้วย PIN 6 หลัก (บัญชีแอดมินกลาง) · พนักงานทั่วไปไม่ต้องล็อกอิน
import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from './supabase';

const AuthCtx = createContext(null);
const ADMIN_PIN_EMAIL = 'admin@bni-meeting.local';

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    async function apply(s) {
      setSession(s);
      if (s) {
        const { data } = await supabase.rpc('is_admin');
        if (alive) setIsAdmin(!!data);
      } else {
        setIsAdmin(false);
      }
      if (alive) setLoading(false);
    }
    supabase.auth.getSession().then(({ data }) => apply(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      // อย่าเรียก supabase ใน callback ตรงๆ (deadlock) — เลื่อนออกไปก่อน
      setTimeout(() => apply(s), 0);
    });
    return () => {
      alive = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const signIn = () =>
    supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/admin` },
    });
  // PIN = รหัสผ่านของบัญชีแอดมินกลาง — Supabase ตรวจฝั่งเซิร์ฟเวอร์ + จำกัดจำนวนครั้ง
  const signInPin = async (pin) => {
    const { error } = await supabase.auth.signInWithPassword({ email: ADMIN_PIN_EMAIL, password: pin });
    if (error) throw new Error(/invalid/i.test(error.message) ? 'รหัสไม่ถูกต้อง กรุณาลองใหม่' : /rate|too many/i.test(error.message) ? 'ลองผิดหลายครั้งเกินไป กรุณารอสักครู่' : error.message);
  };
  const signOut = () => supabase.auth.signOut();

  return (
    <AuthCtx.Provider value={{ session, isAdmin, loading, signIn, signInPin, signOut, email: session?.user?.email }}>
      {children}
    </AuthCtx.Provider>
  );
}

export const useAuth = () => useContext(AuthCtx);

// ปลายทางของปุ่ม "กลับ" — แอดมินที่ล็อกอินอยู่กลับไปเมนูแอดมิน, คนทั่วไปกลับหน้าหลัก
export function useHome() {
  const { isAdmin } = useAuth();
  return isAdmin ? { to: '/admin', label: 'หน้าแอดมิน' } : { to: '/', label: 'หน้าหลัก' };
}
