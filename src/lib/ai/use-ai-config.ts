import { useCallback, useEffect, useState } from "react";
import { DEFAULT_AI_CONFIG, loadAiConfig, saveAiConfig, type AiConfig } from "./config";

export function useAiConfig() {
  const [cfg, setCfg] = useState<AiConfig>(DEFAULT_AI_CONFIG);
  const [ready, setReady] = useState(false);
  useEffect(() => { setCfg(loadAiConfig()); setReady(true); }, []);
  const save = useCallback((c: AiConfig) => { setCfg(c); saveAiConfig(c); }, []);
  return { cfg, save, ready };
}
