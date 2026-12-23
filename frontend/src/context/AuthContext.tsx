import React, { createContext, useContext, useEffect, useState } from "react";
import { Session, User } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  loading: boolean;
  isPreviewMode: boolean;
  enterPreviewMode: () => void;
  signOut: () => Promise<void>;
}

const PREVIEW_STORAGE_KEY = "hirewise_preview_mode";

const AuthContext = createContext<AuthContextValue>({
  session: null,
  user: null,
  loading: true,
  isPreviewMode: false,
  enterPreviewMode: () => {},
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [isPreviewMode, setIsPreviewMode] = useState<boolean>(() => {
    return localStorage.getItem(PREVIEW_STORAGE_KEY) === "true";
  });

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      if (data.session) {
        localStorage.removeItem(PREVIEW_STORAGE_KEY);
        setIsPreviewMode(false);
      }
      setSession(data.session);
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (nextSession) {
        localStorage.removeItem(PREVIEW_STORAGE_KEY);
        setIsPreviewMode(false);
      }
      setSession(nextSession);
      setLoading(false);
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  const enterPreviewMode = () => {
    localStorage.setItem(PREVIEW_STORAGE_KEY, "true");
    setIsPreviewMode(true);
  };

  const signOut = async () => {
    localStorage.removeItem(PREVIEW_STORAGE_KEY);
    setIsPreviewMode(false);
    if (isSupabaseConfigured) {
      await supabase.auth.signOut();
    }
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        loading,
        isPreviewMode: session ? false : isPreviewMode,
        enterPreviewMode,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
