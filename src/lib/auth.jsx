// แอดมินล็อกอินด้วย Google · พนักงานทั่วไปไม่ต้องล็อกอิน
import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from './supabase';

const AuthCtx = createContext(null);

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
  const signOut = () => supabase.auth.signOut();

  return (
    <AuthCtx.Provider value={{ session, isAdmin, loading, signIn, signOut, email: session?.user?.email }}>
      {children}
    </AuthCtx.Provider>
  );
}

export const useAuth = () => useContext(AuthCtx);
