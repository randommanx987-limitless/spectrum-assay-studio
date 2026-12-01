import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { ArrowLeftRight, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, fmt } from "@/components/layout/kit";
import { comparisonQuery } from "@/lib/batches/queries";
import { evidenceSchema } from "@/lib/batches/schema";
import { compareResults } from "@/lib/calc/lab";
export const Route = createFileRoute("/_authenticated/comparison")({
  validateSearch: (s: Record<string, unknown>) => ({ mode: s["mode"] === "standard" ? "standard" : "batch", a: typeof s["a"] === "string" ? s["a"] : "", b: typeof s["b"] === "string" ? s["b"] : "", page: Math.max(0, Math.floor(Number(s["page"]) || 0)) }),
  loaderDeps: ({ search }) => ({ page: search.page }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(comparisonQuery(deps.page)),
  head: () => ({ meta: [{ title: "Batch comparison · PharmaLab" }, { name: "description", content: "Compare calculated sample results between batches or with a measured reference standard." }, { property: "og:title", content: "Batch comparison · PharmaLab" }, { property: "og:description", content: "Descriptive batch and measured-standard comparisons." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Comparison,
  errorComponent: ({ error }) => <p role="alert" className="text-destructive">{error instanceof Error ? error.message : "Comparison could not load."}</p>,
  notFoundComponent: () => <p>Comparison not found.</p>,
});
function Comparison() {
  const search = Route.useSearch(), navigate = Route.useNavigate();
  const { data } = useSuspenseQuery(comparisonQuery(search.page));
  const a = data.rows.find((r) => r.id === search.a), b = data.rows.find((r) => r.id === search.b);
  const comparison = useMemo(() => {
    if (!a || !b) return null;
    if (a.batch_id === b.batch_id) return { rows: [], error: "Choose tests from different batch records." };
    const ea = evidenceSchema.safeParse(a.evidence), eb = evidenceSchema.safeParse(b.evidence);
    if (!ea.success || !eb.success) return { rows: [], error: "These records do not contain measured test results." };
    return compareResults({ id: a.id, product: a.lab_batches.product, technique: a.technique, method: a.method_code, evidence: ea.data }, { id: b.id, product: b.lab_batches.product, technique: b.technique, method: b.method_code, evidence: eb.data });
  }, [a, b]);
  const label = (r: typeof data.rows[number]) => `${r.lab_batches.batch_code} · ${r.sample_id} · ${r.technique.toUpperCase()} · ${r.method_code} · ${new Date(r.tested_at).toLocaleString()}`;
  function exportCsv() {
    if (!comparison || !a || !b) return;
    const quote = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = [["Metric", "Unit", label(a), label(b), "A - B", "Relative difference %"], ...comparison.rows.map((r) => [r.label, r.unit, r.a, r.b, r.difference, r.relativePct])];
    const url = URL.createObjectURL(new Blob([lines.map((r) => r.map(quote).join(",")).join("\n")], { type: "text/csv" })); const link = document.createElement("a"); link.href = url; link.download = "batch-comparison.csv"; link.click(); URL.revokeObjectURL(url);
  }
  return <div className="mx-auto max-w-6xl space-y-6"><PageHeader eyebrow="Descriptive comparison" title="Compare batches" actions={<Button variant="outline" disabled={!comparison?.rows.length} onClick={exportCsv}><Download />Export comparison</Button>} />
    <Tabs value={search.mode} onValueChange={(mode) => navigate({ search: { ...search, mode, b: "" } })}><TabsList><TabsTrigger value="batch">Batch vs batch</TabsTrigger><TabsTrigger value="standard">Batch vs standard</TabsTrigger></TabsList></Tabs>
    <div className="grid items-end gap-4 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]"><div className="min-w-0 space-y-2"><Label htmlFor="compare-a">Batch A / saved test</Label><Select value={search.a} onValueChange={(a) => navigate({ search: { ...search, a } })}><SelectTrigger id="compare-a" className="[&>span]:truncate"><SelectValue placeholder="Choose batch test" /></SelectTrigger><SelectContent>{data.rows.filter((r) => r.lab_batches.kind === "batch").map((r) => <SelectItem key={r.id} value={r.id}>{label(r)}</SelectItem>)}</SelectContent></Select></div><ArrowLeftRight className="hidden size-5 text-muted-foreground md:block" /><div className="min-w-0 space-y-2"><Label htmlFor="compare-b">{search.mode === "standard" ? "Measured standard / saved test" : "Batch B / saved test"}</Label><Select value={search.b} onValueChange={(b) => navigate({ search: { ...search, b } })}><SelectTrigger id="compare-b" className="[&>span]:truncate"><SelectValue placeholder={search.mode === "standard" ? "Choose a measured standard" : "Choose another batch test"} /></SelectTrigger><SelectContent>{data.rows.filter((r) => r.lab_batches.kind === (search.mode === "standard" ? "standard" : "batch") && r.batch_id !== a?.batch_id).map((r) => <SelectItem key={r.id} value={r.id}>{label(r)}</SelectItem>)}</SelectContent></Select></div></div>
    <p className="text-xs text-muted-foreground">Same product, technique, method/version and metric units required. A standard is a measured reference lot, not an official acceptance limit.</p>
    {comparison?.error && <p role="alert" className="text-sm text-warning-foreground">{comparison.error}</p>}
    {comparison && !comparison.error && a && b && <><div className="grid gap-4 border-y py-5 sm:grid-cols-2"><div><h2 className="font-semibold">A · {a.lab_batches.batch_code}</h2><p className="text-sm text-muted-foreground">{a.lab_batches.product} · {a.sample_id} · {a.analyst}</p></div><div><h2 className="font-semibold">B · {b.lab_batches.batch_code}</h2><p className="text-sm text-muted-foreground">{b.lab_batches.product} · {b.sample_id} · {b.analyst}</p></div></div><Table><TableHeader><TableRow><TableHead>Metric</TableHead><TableHead>Unit</TableHead><TableHead className="text-right">A</TableHead><TableHead className="text-right">B</TableHead><TableHead className="text-right">A − B</TableHead><TableHead className="text-right">Relative %</TableHead></TableRow></TableHeader><TableBody>{comparison.rows.map((r) => <TableRow key={`${r.label}${r.unit}`}><TableCell>{r.label}</TableCell><TableCell>{r.unit}</TableCell><TableCell className="text-right font-mono">{fmt(r.a, 4)}</TableCell><TableCell className="text-right font-mono">{fmt(r.b, 4)}</TableCell><TableCell className="text-right font-mono">{fmt(r.difference, 4)}</TableCell><TableCell className="text-right font-mono">{fmt(r.relativePct, 3)}</TableCell></TableRow>)}</TableBody></Table><p className="text-xs text-muted-foreground">Relative % = (A − B) / |B| × 100; undefined for B = 0. Differences do not establish bioequivalence or authorize release.</p></>}
    {!data.rows.length && <div className="border-y py-10 text-center text-sm text-muted-foreground">No saved tests available for comparison.</div>}
    <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-muted-foreground">{data.count} saved tests · page {search.page + 1} · up to 100 per page</p><div className="flex gap-2"><Button variant="outline" disabled={search.page === 0} onClick={() => navigate({ search: { ...search, page: search.page - 1, a: "", b: "" } })}>Previous</Button><Button variant="outline" disabled={(search.page + 1) * 100 >= data.count} onClick={() => navigate({ search: { ...search, page: search.page + 1, a: "", b: "" } })}>Next</Button></div></div>
  </div>;
}
