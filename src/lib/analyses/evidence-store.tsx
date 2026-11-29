import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { ModuleEvidence } from "./types";

interface Ctx {
  evidence: Record<string, ModuleEvidence>;
  publish: (e: ModuleEvidence) => void;
  clear: (moduleId: string) => void;
}
const EvidenceContext = createContext<Ctx | null>(null);

/** Holds the latest verified results of each module for this session. */
export function EvidenceProvider({ children }: { children: ReactNode }) {
  const [evidence, setEvidence] = useState<Record<string, ModuleEvidence>>({});
  const publish = useCallback((e: ModuleEvidence) => {
    setEvidence((prev) => {
      const old = prev[e.moduleId];
      if (old && old.dataset === e.dataset && JSON.stringify(old.inputs) === JSON.stringify(e.inputs) && JSON.stringify(old.items) === JSON.stringify(e.items) && old.flags.join() === e.flags.join()) return prev;
      return { ...prev, [e.moduleId]: e };
    });
  }, []);
  const clear = useCallback((moduleId: string) => setEvidence((prev) => {
    if (!prev[moduleId]) return prev;
    const next = { ...prev }; delete next[moduleId]; return next;
  }), []);
  const value = useMemo(() => ({ evidence, publish, clear }), [evidence, publish, clear]);
  return <EvidenceContext.Provider value={value}>{children}</EvidenceContext.Provider>;
}

export function useEvidence() {
  const ctx = useContext(EvidenceContext);
  if (!ctx) throw new Error("useEvidence must be used inside EvidenceProvider");
  return ctx;
}
