import { createContext, useContext, useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ session: s }) => {
      setSession(s);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const updateUsername = async (newUsername) => {
    const { data, error } = await supabase.auth.updateUser({
      data: { username: newUsername.trim() },
    });
    if (error) throw error;
    if (data?.user) {
      setSession((prev) => (prev ? { ...prev, user: data.user } : prev));
    }
    return data;
  };

  const markTourSeen = async () => {
    try {
      localStorage.setItem('has_seen_tour', 'true');
      const { data, error } = await supabase.auth.updateUser({
        data: { has_seen_tour: true },
      });
      if (!error && data?.user) {
        setSession((prev) => (prev ? { ...prev, user: data.user } : prev));
      }
    } catch (err) {
      console.error('Failed to mark tour as seen:', err);
    }
  };

  const value = {
    session,
    user: session?.user ?? null,
    loading,
    signOut: () => supabase.auth.signOut(),
    updateUsername,
    markTourSeen,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}