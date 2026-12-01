import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import type { User } from "@supabase/supabase-js";
const SessionContext = createContext<{ user: User | null; ready: boolean }>({ user: null, ready: false });
/** One root-mounted subscriber, not one per page. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ user: User | null; ready: boolean }>({ user: null, ready: false });
  const router = useRouter(), qc = useQueryClient();
  useEffect(() => {
    let live = true;
    supabase.auth.getSession().then(({ data }) => { if (live) setState({ user: data.session?.user ?? null, ready: true }); });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!live) return;
      setState({ user: session?.user ?? null, ready: true });
      if (!["SIGNED_IN", "SIGNED_OUT", "USER_UPDATED"].includes(event)) return;
      if (event === "SIGNED_OUT") { void qc.cancelQueries(); qc.clear(); }
      else void qc.invalidateQueries();
      void router.invalidate();
    });
    return () => { live = false; subscription.unsubscribe(); };
  }, [router, qc]);
  return <SessionContext.Provider value={state}>{children}</SessionContext.Provider>;
}
export const useSession = () => useContext(SessionContext);
