import type { AiConfig } from "./config";
import { serverChat } from "./ai.functions";

export interface ChatMessage { role: "system" | "user" | "assistant"; content: string }

/** Sends a chat to the configured model. Browser mode talks straight to the user's local server. */
export async function chat(cfg: AiConfig, messages: ChatMessage[]): Promise<string> {
  if (cfg.mode === "off") throw new Error("AI is turned off");
  if (cfg.mode === "server") {
    const r = await serverChat({ data: { messages, temperature: cfg.temperature } });
    if (!r.ok) throw new Error(r.error);
    return r.content;
  }
  const res = await fetch(`${cfg.baseUrl.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}` } : {}) },
    body: JSON.stringify({ model: cfg.model, messages, temperature: cfg.temperature, max_tokens: 800, stream: false }),
  });
  if (!res.ok) throw new Error(`Model server answered ${res.status}`);
  const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return json.choices?.[0]?.message?.content ?? "";
}
