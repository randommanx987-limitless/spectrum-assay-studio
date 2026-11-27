import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, Loader2, Send, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader, Panel, StatusPill } from "@/components/layout/kit";
import { useEvidence } from "@/lib/analyses/evidence-store";
import { useAiConfig } from "@/lib/ai/use-ai-config";
import { chat } from "@/lib/ai/client";
import { SYSTEM_PROMPT, buildEvidencePacket, checkGrounding, fallbackSummary } from "@/lib/ai/guardrails";

export const Route = createFileRoute("/assistant")({
  head: () => ({
    meta: [
      { title: "AI Assistant · PharmaLab" },
      { name: "description", content: "Ask your own model to interpret verified laboratory results, with grounding checks." },
      { property: "og:title", content: "AI Assistant · PharmaLab" },
      { property: "og:description", content: "Grounded interpretation of verified results." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Assistant,
});

interface Turn { q: string; a: string; source: "model" | "fallback"; issues: string[] }

const SUGGESTIONS = ["Summarise the dissolution comparison.", "Is the f2 result valid? Why?", "How precise is the HPLC assay?"];

function Assistant() {
  const { evidence } = useEvidence();
  const { cfg } = useAiConfig();
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const all = Object.values(evidence);
  const packet = buildEvidencePacket(all);

  const ask = async (question: string) => {
    if (!question.trim()) return;
    setBusy(true); setQ("");
    let turn: Turn;
    if (cfg.mode === "off" || !all.length) {
      turn = { q: question, a: fallbackSummary(all), source: "fallback", issues: cfg.mode === "off" ? ["AI is off — showing the verified summary."] : [] };
    } else {
      try {
        const messages = [
          { role: "system" as const, content: SYSTEM_PROMPT },
          { role: "user" as const, content: `Evidence packet:\n${JSON.stringify(packet)}\n\nQuestion: ${question}` },
        ];
        let a = await chat(cfg, messages);
        let g = checkGrounding(a, packet);
        if (!g.ok) {
          a = await chat(cfg, [...messages, { role: "assistant", content: a }, { role: "user", content: `Your answer used numbers not in the evidence (${g.unknownNumbers.join(", ")}) or forbidden claims. Rewrite using only evidence values, citing IDs.` }]);
          g = checkGrounding(a, packet);
        }
        turn = g.ok ? { q: question, a, source: "model", issues: [] }
          : { q: question, a: fallbackSummary(all), source: "fallback", issues: [`Model answer rejected: ${[...g.unknownNumbers.map((n) => `unverified number ${n}`), ...g.forbidden.map(() => "forbidden claim")].join(", ")}`] };
      } catch (e) {
        turn = { q: question, a: fallbackSummary(all), source: "fallback", issues: [`Model unavailable: ${e instanceof Error ? e.message : "error"}`] };
      }
    }
    setTurns((t) => [...t, turn]); setBusy(false);
  };

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader eyebrow="Interpretation" title="AI Assistant" description="The model explains results the app already calculated. Answers with numbers that aren't in your results are rejected automatically."
        actions={<StatusPill ok={cfg.mode === "off" ? "warn" : true}>{cfg.mode === "off" ? "AI off" : cfg.mode === "browser" ? `Local · ${cfg.model}` : "Hosted endpoint"}</StatusPill>} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-4">
          {turns.length === 0 && (
            <Panel>
              <p className="text-sm text-muted-foreground">Try one of these:</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {SUGGESTIONS.map((s) => <button key={s} onClick={() => ask(s)} className="rounded-full border px-3 py-1.5 text-sm hover:bg-muted">{s}</button>)}
              </div>
              {cfg.mode === "off" && <p className="mt-4 text-xs text-muted-foreground">No model connected. <Link to="/settings/ai" className="text-primary underline">Connect one</Link> for written interpretations.</p>}
            </Panel>
          )}
          {turns.map((t, i) => (
            <div key={i} className="flex flex-col gap-2">
              <p className="self-end rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground">{t.q}</p>
              <div className="rounded-lg border bg-card p-4 shadow-card">
                <p className="mb-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                  {t.source === "model" ? <><ShieldCheck className="size-3.5 text-success" /> Model answer · grounding check passed</> : <><AlertTriangle className="size-3.5 text-warning-foreground" /> Verified summary</>}
                </p>
                <p className="whitespace-pre-wrap text-sm leading-relaxed">{t.a}</p>
                {t.issues.map((x) => <p key={x} className="mt-2 text-xs text-muted-foreground">{x}</p>)}
              </div>
            </div>
          ))}
          <form onSubmit={(e) => { e.preventDefault(); void ask(q); }} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 rounded-lg border bg-card p-2 shadow-card">
            <Textarea value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask about your results…" className="min-h-11 resize-none border-0 shadow-none focus-visible:ring-0"
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void ask(q); } }} />
            <Button type="submit" size="icon" disabled={busy} aria-label="Send">{busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}</Button>
          </form>
        </div>
        <Panel title="Evidence the model can see" subtitle={`${packet.evidence.length} verified values`}>
          {all.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing yet. Open <Link to="/analyses/$moduleId" params={{ moduleId: "hplc" }} className="text-primary underline">HPLC</Link> or <Link to="/analyses/$moduleId" params={{ moduleId: "dissolution" }} className="text-primary underline">Dissolution</Link> to generate results.</p>
          ) : (
            <ul className="space-y-1.5 text-xs">
              {packet.evidence.map((e) => (
                <li key={e.id} className="grid grid-cols-[2.5rem_minmax(0,1fr)_auto] gap-2">
                  <span className="font-mono text-primary">{e.id}</span><span className="truncate text-muted-foreground">{e.label}</span>
                  <span className="font-mono">{String(e.value ?? "—")}{e.unit ? ` ${e.unit}` : ""}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
