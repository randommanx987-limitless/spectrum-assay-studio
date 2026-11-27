import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Bot, Plug } from "lucide-react";
import { MODULES } from "@/lib/analyses/registry";
import { PageHeader, Panel, StatusPill } from "@/components/layout/kit";
import { useEvidence } from "@/lib/analyses/evidence-store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Overview · PharmaLab" },
      { name: "description", content: "Unified workspace for HPLC, dissolution, UV–Vis and DSC/TGA analyses." },
      { property: "og:title", content: "Overview · PharmaLab" },
      { property: "og:description", content: "Unified workspace for pharmaceutical formulation data." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Overview,
});

function Overview() {
  const { evidence } = useEvidence();
  const available = MODULES.filter((m) => m.status === "available");
  
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader eyebrow="Workspace" title="Formulation data, analysed the same way every time"
        description="Import instrument exports, run transparent calculations, compare batches, and ask your own AI model to interpret only verified results." />
      <div className="grid gap-4 md:grid-cols-2">
        {available.map((m) => (
          <Link key={m.id} to="/analyses/$moduleId" params={{ moduleId: m.id }}
            className="group rounded-lg border bg-card p-5 shadow-card transition-colors hover:border-primary/50">
            <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-4">
              <span className="grid size-10 place-items-center rounded-md bg-accent text-accent-foreground"><m.icon className="size-5" /></span>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">{m.category}</p>
                <h2 className="font-semibold">{m.name}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{m.description}</p>
                <div className="mt-3">{evidence[m.id] ? <StatusPill ok>Results ready</StatusPill> : <StatusPill ok="warn">Not run this session</StatusPill>}</div>
              </div>
              <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </div>
          </Link>
        ))}
      </div>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="contents">
          <Link to="/settings/ai" className="rounded-lg border bg-sidebar p-5 text-sidebar-foreground shadow-card hover:bg-sidebar-accent">
            <Plug className="mb-3 size-5 text-sidebar-primary" />
            <p className="font-semibold text-sidebar-accent-foreground">Connect your Hugging Face model</p>
            <p className="mt-1 text-sm text-sidebar-foreground/70">Run it locally with Ollama, LM Studio or llama.cpp, or use a hosted endpoint.</p>
          </Link>
          <Link to="/assistant" className="rounded-lg border bg-card p-5 shadow-card hover:border-primary/50">
            <Bot className="mb-3 size-5 text-primary" />
            <p className="font-semibold">Ask the assistant</p>
            <p className="mt-1 text-sm text-muted-foreground">Answers are checked: every number must come from your verified results.</p>
          </Link>
        </div>
      </div>
    </div>
  );
}
