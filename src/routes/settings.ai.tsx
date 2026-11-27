import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader, Panel, StatusPill } from "@/components/layout/kit";
import { AI_PRESETS, type AiConfig, type AiMode } from "@/lib/ai/config";
import { useAiConfig } from "@/lib/ai/use-ai-config";
import { chat } from "@/lib/ai/client";
import { serverAiStatus } from "@/lib/ai/ai.functions";
import { cn } from "@/lib/utils";

const statusQuery = queryOptions({ queryKey: ["ai-server-status"], queryFn: () => serverAiStatus() });

export const Route = createFileRoute("/settings/ai")({
  loader: ({ context }) => context.queryClient.ensureQueryData(statusQuery),
  head: () => ({
    meta: [
      { title: "Model connection · PharmaLab" },
      { name: "description", content: "Connect a Hugging Face model running locally or on a hosted endpoint." },
      { property: "og:title", content: "Model connection · PharmaLab" },
      { property: "og:description", content: "Connect a Hugging Face model to PharmaLab." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AiSettings,
  errorComponent: () => <p className="p-8 text-sm text-destructive">Could not load model settings.</p>,
  notFoundComponent: () => <p className="p-8 text-sm">Not found.</p>,
});

const MODES: { id: AiMode; title: string; body: string }[] = [
  { id: "off", title: "Off", body: "Deterministic summaries only. Everything else works." },
  { id: "browser", title: "Model on this computer", body: "Your browser talks directly to a model server on your machine. Data never leaves it." },
  { id: "server", title: "Hosted endpoint", body: "The app calls a hosted model (e.g. Hugging Face Inference Endpoint) with a key kept in project secrets." },
];

function AiSettings() {
  const { data: server } = useSuspenseQuery(statusQuery);
  const { cfg, save, ready } = useAiConfig();
  const [draft, setDraft] = useState<AiConfig>(cfg);
  const [test, setTest] = useState<"idle" | "busy" | "ok" | "fail">("idle");
  const [testMsg, setTestMsg] = useState("");
  useEffect(() => { if (ready) setDraft(cfg); }, [ready, cfg]);
  const set = <K extends keyof AiConfig>(k: K, v: AiConfig[K]) => setDraft((d) => ({ ...d, [k]: v }));

  const runTest = async () => {
    setTest("busy");
    try {
      const out = await chat(draft, [{ role: "user", content: "Reply with the single word: ready" }]);
      setTest("ok"); setTestMsg(out.trim().slice(0, 120) || "(empty reply)");
    } catch (e) {
      setTest("fail");
      setTestMsg(draft.mode === "browser"
        ? `${e instanceof Error ? e.message : "Failed"}. Check the server is running and allows requests from this site (CORS).`
        : e instanceof Error ? e.message : "Failed");
    }
  };

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader eyebrow="Settings" title="Model connection" description="Bring any instruction-tuned model from Hugging Face. PharmaLab speaks the standard OpenAI-compatible chat API, so it works with every common way of serving a model." />
      <div className="grid gap-6">
        <Panel title="1 · Where does the model run?">
          <div className="grid gap-3 md:grid-cols-3">
            {MODES.map((m) => (
              <button key={m.id} onClick={() => set("mode", m.id)} className={cn("rounded-lg border p-4 text-left transition-colors", draft.mode === m.id ? "border-primary bg-accent" : "hover:bg-muted")}>
                <p className="text-sm font-semibold">{m.title}</p>
                <p className="mt-1 text-xs text-muted-foreground">{m.body}</p>
              </button>
            ))}
          </div>
        </Panel>

        {draft.mode === "browser" && (
          <Panel title="2 · Pick how you serve it" subtitle="Choose a preset, then adjust the model name">
            <div className="mb-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {AI_PRESETS.map((p) => (
                <button key={p.id} onClick={() => setDraft((d) => ({ ...d, baseUrl: p.baseUrl, model: p.model }))}
                  className={cn("rounded-md border p-3 text-left", draft.baseUrl === p.baseUrl ? "border-primary bg-accent" : "hover:bg-muted")}>
                  <p className="text-sm font-medium">{p.name}</p>
                  <p className="mt-1 font-mono text-[11px] text-muted-foreground">{p.hint}</p>
                </button>
              ))}
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="grid gap-1.5"><Label htmlFor="url">Server address</Label><Input id="url" className="font-mono" value={draft.baseUrl} onChange={(e) => set("baseUrl", e.target.value)} /></div>
              <div className="grid gap-1.5"><Label htmlFor="model">Model name</Label><Input id="model" className="font-mono" value={draft.model} onChange={(e) => set("model", e.target.value)} /></div>
              <div className="grid gap-1.5"><Label htmlFor="key">Access token (optional)</Label><Input id="key" type="password" className="font-mono" value={draft.apiKey} placeholder="Only for hosted servers" onChange={(e) => set("apiKey", e.target.value)} />
                <p className="text-[11px] text-muted-foreground">Stored only in this browser.</p></div>
              <div className="grid gap-1.5"><Label htmlFor="temp">Temperature</Label><Input id="temp" type="number" step="0.1" min="0" max="2" className="font-mono" value={draft.temperature} onChange={(e) => set("temperature", Number(e.target.value))} /></div>
            </div>
          </Panel>
        )}

        {draft.mode === "server" && (
          <Panel title="2 · Hosted endpoint" right={<StatusPill ok={server.configured}>{server.configured ? `Configured · ${server.model}` : "Not configured"}</StatusPill>}>
            <p className="text-sm text-muted-foreground">Add these in project secrets. The key is never sent to the browser.</p>
            <dl className="mt-3 grid gap-2 font-mono text-xs">
              <div><dt className="inline font-semibold">AI_BASE_URL</dt> <dd className="inline text-muted-foreground">— e.g. https://router.huggingface.co/v1 or your Inference Endpoint URL + /v1</dd></div>
              <div><dt className="inline font-semibold">AI_MODEL</dt> <dd className="inline text-muted-foreground">— e.g. Qwen/Qwen2.5-7B-Instruct</dd></div>
              <div><dt className="inline font-semibold">AI_API_KEY</dt> <dd className="inline text-muted-foreground">— your Hugging Face access token</dd></div>
            </dl>
          </Panel>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={() => { save(draft); toast.success("Model connection saved"); }}>Save connection</Button>
          {draft.mode !== "off" && (
            <Button variant="outline" onClick={runTest} disabled={test === "busy"}>
              {test === "busy" && <Loader2 className="size-4 animate-spin" />} Test connection
            </Button>
          )}
          {test === "ok" && <span className="flex items-center gap-1.5 text-sm text-success"><CheckCircle2 className="size-4" /> Connected — replied “{testMsg}”</span>}
          {test === "fail" && <span className="flex items-center gap-1.5 text-sm text-destructive"><XCircle className="size-4" /> {testMsg}</span>}
        </div>

        <Panel title="Quick start with Ollama (free, runs offline)">
          <ol className="list-decimal space-y-2 pl-5 text-sm">
            <li>Install Ollama from ollama.com.</li>
            <li>Download a GGUF model straight from Hugging Face: <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">ollama pull hf.co/Qwen/Qwen2.5-3B-Instruct-GGUF:Q4_K_M</code></li>
            <li>Start it so this site may call it: <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">OLLAMA_ORIGINS=* ollama serve</code></li>
            <li>Choose “Model on this computer”, pick Ollama, paste the same model name, then Save and Test.</li>
          </ol>
          <p className="mt-3 text-xs text-muted-foreground">Small instruction models (3–8B) are enough: the assistant only explains numbers the app already calculated.</p>
        </Panel>
      </div>
    </div>
  );
}
