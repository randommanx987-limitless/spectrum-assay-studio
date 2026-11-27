/**
 * AI connection settings. Any server that speaks the OpenAI-compatible
 * /v1/chat/completions API works: Ollama, LM Studio, llama.cpp, vLLM, TGI,
 * or Hugging Face Inference Endpoints / Providers.
 */
export type AiMode = "off" | "browser" | "server";

export interface AiConfig {
  mode: AiMode;
  baseUrl: string;
  model: string;
  apiKey: string; // browser mode only; stays in this browser
  temperature: number;
}

export const DEFAULT_AI_CONFIG: AiConfig = {
  mode: "off",
  baseUrl: "http://localhost:11434/v1",
  model: "qwen2.5:3b-instruct",
  apiKey: "",
  temperature: 0.1,
};

export interface AiPreset { id: string; name: string; baseUrl: string; model: string; hint: string; needsKey: boolean }

export const AI_PRESETS: AiPreset[] = [
  { id: "ollama", name: "Ollama", baseUrl: "http://localhost:11434/v1", model: "hf.co/Qwen/Qwen2.5-3B-Instruct-GGUF:Q4_K_M", needsKey: false,
    hint: "ollama pull hf.co/<user>/<repo>-GGUF  ·  start with OLLAMA_ORIGINS=* ollama serve" },
  { id: "lmstudio", name: "LM Studio", baseUrl: "http://localhost:1234/v1", model: "qwen2.5-3b-instruct", needsKey: false,
    hint: "Download the model in LM Studio → Developer → Start Server (enable CORS)" },
  { id: "llamacpp", name: "llama.cpp server", baseUrl: "http://localhost:8081/v1", model: "local", needsKey: false,
    hint: "llama-server -hf <user>/<repo>-GGUF --port 8081" },
  { id: "vllm", name: "vLLM / TGI", baseUrl: "http://localhost:8000/v1", model: "Qwen/Qwen2.5-3B-Instruct", needsKey: false,
    hint: "vllm serve <user>/<repo> --port 8000" },
  { id: "hf", name: "Hugging Face (hosted)", baseUrl: "https://router.huggingface.co/v1", model: "Qwen/Qwen2.5-7B-Instruct", needsKey: true,
    hint: "Uses your Hugging Face access token (huggingface.co/settings/tokens)" },
];

const KEY = "pharmalab.ai.config";

export function loadAiConfig(): AiConfig {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...DEFAULT_AI_CONFIG, ...(JSON.parse(raw) as Partial<AiConfig>) } : DEFAULT_AI_CONFIG;
  } catch {
    return DEFAULT_AI_CONFIG;
  }
}

export function saveAiConfig(c: AiConfig) {
  localStorage.setItem(KEY, JSON.stringify(c));
}
