import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from './supabase';

const ALLOWED_EMAIL = (import.meta.env.VITE_ALLOWED_EMAIL as string | undefined)
  ?.trim()
  .toLowerCase();

function isUserAllowed(user: User | null): boolean {
  if (!user) return false;
  if (!ALLOWED_EMAIL) return true;
  return (user.email ?? '').trim().toLowerCase() === ALLOWED_EMAIL;
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  loading: boolean;
  authRequired: boolean;
  authError: string | null;
  signIn: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [authError, setAuthError] = useState<string | null>(null);

  const applySession = useCallback(async (nextSession: Session | null) => {
    if (nextSession?.user && !isUserAllowed(nextSession.user)) {
      setSession(null);
      setAuthError('Access denied. This account is not authorized for Project: Rebirth.');
      if (supabase) {
        await supabase.auth.signOut();
      }
      return;
    }
    setSession(nextSession);
    if (nextSession?.user) {
      setAuthError(null);
    }
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;

    void supabase.auth.getSession().then(async ({ data, error }) => {
      if (!mounted) return;
      if (error) {
        setAuthError(error.message);
        setSession(null);
      } else {
        await applySession(data.session);
      }
      if (mounted) setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      void applySession(nextSession);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [applySession]);

  const signIn = useCallback(async (email: string, password: string): Promise<string | null> => {
    if (!supabase) return 'Supabase is not configured.';

    const normalizedEmail = email.trim().toLowerCase();
    if (ALLOWED_EMAIL && normalizedEmail !== ALLOWED_EMAIL) {
      const msg = 'Access denied. This account is not authorized for Project: Rebirth.';
      setAuthError(msg);
      return msg;
    }

    setAuthError(null);
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      setAuthError(error.message);
      return error.message;
    }

    if (!isUserAllowed(data.user)) {
      await supabase.auth.signOut();
      const msg = 'Access denied. This account is not authorized for Project: Rebirth.';
      setAuthError(msg);
      return msg;
    }

    setSession(data.session);
    return null;
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
    setAuthError(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        loading,
        authRequired: isSupabaseConfigured,
        authError,
        signIn,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
