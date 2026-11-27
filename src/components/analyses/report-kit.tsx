import { Download, Printer } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ImportButton, StatusPill } from "@/components/layout/kit";
import { parseTable } from "@/lib/csv";
import type { ModuleEvidence } from "@/lib/analyses/types";

/** Loads a bundled reference CSV, replaceable by a user import. */
export function useDataset(url: string, defaultName: string) {
  const [state, setState] = useState<{ rows: Record<string, string>[]; name: string; source: ModuleEvidence["dataset"] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    fetch(url).then((r) => { if (!r.ok) throw new Error(`Could not load ${defaultName}`); return r.text(); })
      .then((t) => live && setState({ rows: parseTable(t), name: defaultName, source: "reference dataset" }))
      .catch((e: unknown) => live && setError(e instanceof Error ? e.message : "Load failed"));
    return () => { live = false; };
  }, [url, defaultName]);
  const importText = (text: string, name: string) => {
    const rows = parseTable(text);
    if (!rows.length) { toast.error("The file has no data rows."); return; }
    setState({ rows, name, source: "imported file" }); setError(null);
    toast.success(`Loaded ${rows.length} rows from ${name}`);
  };
  return { rows: state?.rows ?? null, name: state?.name ?? defaultName, source: state?.source ?? "reference dataset", error, importText };
}

function toMarkdown(e: ModuleEvidence, fileName: string) {
  const lines = [`# ${e.title} — report`, "", `Dataset: ${fileName} (${e.dataset})`, `Generated: ${new Date(e.updatedAt).toLocaleString()}`, "",
    "| ID | Result | Value | Unit |", "| --- | --- | --- | --- |",
    ...e.items.map((i) => `| ${i.id} | ${i.label} | ${i.value ?? "—"} | ${i.unit ?? ""} |`), ""];
  if (e.flags.length) lines.push("## Flags", ...e.flags.map((f) => `- ${f}`), "");
  lines.push("_Research prototype output. Verify against the raw data before use._");
  return lines.join("\n");
}

export function ReportBar({ fileName, source, columns, onImport, evidence }: { fileName: string; source: ModuleEvidence["dataset"]; columns: string; onImport: (t: string, n: string) => void; evidence: ModuleEvidence | null }) {
  const download = () => {
    if (!evidence) return;
    const blob = new Blob([toMarkdown(evidence, fileName)], { type: "text/markdown" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = `${evidence.moduleId}-report.md`; a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <div className="grid gap-3 rounded-lg border bg-card p-4 shadow-card sm:flex sm:items-center sm:justify-between print:hidden">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{fileName} <StatusPill ok={source === "imported file" ? true : "warn"}>{source}</StatusPill></p>
        <p className="mt-0.5 truncate font-mono text-[11px] text-muted-foreground">Expected columns: {columns}</p>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        <ImportButton onText={onImport} label="Import CSV" />
        <button onClick={download} disabled={!evidence} className="inline-flex items-center gap-2 rounded-md border bg-card px-3 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50"><Download className="size-4" /> Report</button>
        <button onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"><Printer className="size-4" /> Print / PDF</button>
      </div>
    </div>
  );
}

export const Loading = ({ error }: { error: string | null }) =>
  error ? <p className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</p>
    : <p className="py-10 text-center text-sm text-muted-foreground">Loading dataset…</p>;

export const axis = { tick: { fontSize: 11 }, stroke: "var(--muted-foreground)" } as const;
export const tooltipStyle = { contentStyle: { borderRadius: 8, fontSize: 12 } } as const;
