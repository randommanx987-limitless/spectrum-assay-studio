import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const Msg = z.object({ role: z.enum(["system", "user", "assistant"]), content: z.string().max(60000) });

/**
 * Server-side proxy for hosted models. Reads AI_BASE_URL, AI_MODEL and
 * AI_API_KEY from project secrets so the key never reaches the browser.
 */
export const serverChat = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ messages: z.array(Msg).min(1).max(40), temperature: z.number().min(0).max(2) }).parse(d))
  .handler(async ({ data }) => {
    const base = process.env["AI_BASE_URL"];
    const model = process.env["AI_MODEL"];
    const key = process.env["AI_API_KEY"];
    if (!base || !model) return { ok: false as const, error: "Server model is not configured (AI_BASE_URL and AI_MODEL secrets).", content: "" };
    try {
      const res = await fetch(`${base.replace(/\/$/, "")}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(key ? { Authorization: `Bearer ${key}` } : {}) },
        body: JSON.stringify({ model, messages: data.messages, temperature: data.temperature, max_tokens: 800 }),
      });
      if (!res.ok) {
        console.error("AI server error", res.status, await res.text());
        return { ok: false as const, error: `Model server answered ${res.status}.`, content: "" };
      }
      const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
      return { ok: true as const, error: "", content: json.choices?.[0]?.message?.content ?? "", model };
    } catch (e) {
      console.error("AI fetch failed", e);
      return { ok: false as const, error: "Could not reach the model server.", content: "" };
    }
  });

export const serverAiStatus = createServerFn({ method: "GET" }).handler(async () => ({
  configured: Boolean(process.env["AI_BASE_URL"] && process.env["AI_MODEL"]),
  model: process.env["AI_MODEL"] ?? null,
}));
