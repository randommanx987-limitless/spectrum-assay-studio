import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Download, Save, FlaskConical, ArrowLeft, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, StatusPill, fmt } from "@/components/layout/kit";
import { batchQuery } from "@/lib/batches/queries";
import { saveResult } from "@/lib/batches/batches.functions";
import { evidenceSchema, resultInput, localTimestamp } from "@/lib/batches/schema";
import { useEvidence } from "@/lib/analyses/evidence-store";
import { MODULES } from "@/lib/analyses/registry";
export const Route = createFileRoute("/_authenticated/batches_/$batchId")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(batchQuery(params.batchId)),
  head: ({ loaderData }) => {
    const title = `${loaderData?.batch.batch_code ?? "Batch"} · PharmaLab`;
    return { meta: [{ title }, { name: "description", content: "Batch sample identifiers, receipt time and saved laboratory calculations." }, { property: "og:title", content: title }, { property: "og:description", content: "Sample testing record and calculated results." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] };
  },
  component: BatchDetail,
  errorComponent: ({ error }) => <p role="alert" className="text-destructive">{error instanceof Error ? error.message : "Could not load batch."}</p>,
  notFoundComponent: () => <p>Batch not found.</p>,
});
function BatchDetail() {
  const { batchId } = Route.useParams();
  const { data: { batch, results } } = useSuspenseQuery(batchQuery(batchId));
  const { evidence } = useEvidence(), qc = useQueryClient(), fn = useServerFn(saveResult);
  const available = Object.values(evidence).filter((e) => evidenceSchema.safeParse(e).success);
  const [technique, setTechnique] = useState(""), [sample, setSample] = useState(batch.sample_ids[0] ?? ""), [method, setMethod] = useState(""), [analyst, setAnalyst] = useState(""), [tested, setTested] = useState(localTimestamp()), [validation, setValidation] = useState("");
  const selected = available.find((e) => e.moduleId === technique);
  const mutation = useMutation({ mutationFn: fn, onSuccess: async () => {
    await Promise.all([qc.invalidateQueries({ queryKey: ["batch", batchId] }), qc.invalidateQueries({ queryKey: ["comparison"] })]);
    setValidation("Test saved. The result is a fixed snapshot.");
  } });
  function download() {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ batch, results }, null, 2)], { type: "application/json" }));
    const a = document.createElement("a"); a.href = url; a.download = `${batch.batch_code.replace(/[^a-z0-9_-]/gi, "_")}-report.json`; a.click(); URL.revokeObjectURL(url);
  }
  return <div className="mx-auto max-w-6xl space-y-8">
    <Button asChild variant="link" className="px-0 print:hidden"><Link to="/batches" search={{ page: 0 }}><ArrowLeft />Batch records</Link></Button>
    <PageHeader eyebrow={batch.kind === "standard" ? "Measured reference standard" : "Manufacturer request"} title={batch.batch_code} actions={<><Button variant="outline" onClick={download}><Download />Export record</Button><Button variant="outline" onClick={() => window.print()}><Printer />Print / PDF</Button></>} />
    <dl className="grid gap-5 border-y py-5 sm:grid-cols-2 lg:grid-cols-4">{[["Product", batch.product], ["Manufacturer / supplier", batch.manufacturer], ["Request ID", batch.request_code], ["Received", new Date(batch.received_at).toLocaleString()], ["Samples", batch.sample_ids.join(", ")], ["Record created", new Date(batch.created_at).toLocaleString()]].map(([k, v]) => <div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd className="mt-1 break-words text-sm font-medium">{v}</dd></div>)}</dl>
    {batch.notes && <p className="text-sm text-muted-foreground">{batch.notes}</p>}
    <section className="space-y-5 print:hidden"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Record a test</h2><div className="flex flex-wrap gap-2">{MODULES.map((m) => <Button key={m.id} variant="outline" size="sm" asChild><Link to="/analyses/$moduleId" params={{ moduleId: m.id }}><m.icon />{m.shortName}</Link></Button>)}</div></div>
      <form className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" onSubmit={(e) => {
        e.preventDefault(); setValidation("");
        try {
          const data = resultInput.parse({ batch_id: batchId, sample_id: sample, method_code: method, analyst, tested_at: new Date(tested).toISOString(), evidence: selected });
          mutation.mutate({ data });
        } catch (e) { setValidation(e instanceof Error ? e.message : "Choose a calculated test and complete all fields."); }
      }}>
        <div className="space-y-2"><Label htmlFor="test-evidence">Calculated test</Label><Select value={technique} onValueChange={setTechnique}><SelectTrigger id="test-evidence"><SelectValue placeholder="Select calculated measurements" /></SelectTrigger><SelectContent>{available.map((e) => <SelectItem key={e.moduleId} value={e.moduleId}>{e.title}</SelectItem>)}</SelectContent></Select></div>
        <div className="space-y-2"><Label htmlFor="test-sample">Sample ID</Label><Select value={sample} onValueChange={setSample}><SelectTrigger id="test-sample"><SelectValue /></SelectTrigger><SelectContent>{batch.sample_ids.map((s) => <SelectItem value={s} key={s}>{s}</SelectItem>)}</SelectContent></Select></div>
        <div className="space-y-2"><Label htmlFor="method-code">Method ID / version</Label><Input id="method-code" value={method} onChange={(e) => setMethod(e.target.value)} required placeholder="UV-ASSAY-v1" /></div>
        <div className="space-y-2"><Label htmlFor="analyst">Analyst</Label><Input id="analyst" value={analyst} onChange={(e) => setAnalyst(e.target.value)} required /></div>
        <div className="space-y-2"><Label htmlFor="tested-at">Testing date & time</Label><Input id="tested-at" type="datetime-local" value={tested} onChange={(e) => setTested(e.target.value)} required /></div>
        <div className="flex items-end"><Button type="submit" disabled={!selected || mutation.isPending}><Save />{mutation.isPending ? "Saving…" : "Save test snapshot"}</Button></div>
      </form>
      {!available.length && <p className="text-sm text-muted-foreground">No measured calculations available. Synthetic demos and research datasets cannot be saved as manufacturer sample tests.</p>}
      {selected && <p className="text-sm text-muted-foreground">{selected.title} · {selected.dataset} · calculated {new Date(selected.updatedAt).toLocaleString()} · {selected.items.length} results</p>}
      {(validation || mutation.error) && <p role="status" className={mutation.error ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>{mutation.error?.message || validation}</p>}
    </section>
    <section className="space-y-4"><h2 className="text-lg font-semibold">Saved tests <span className="text-muted-foreground">({results.length})</span></h2>
      {!results.length && <div className="border-y py-8 text-sm text-muted-foreground"><FlaskConical className="mb-2 size-5" />No test results recorded.</div>}
      {results.map((r) => {
        const e = evidenceSchema.safeParse(r.evidence);
        return <details key={r.id} className="border-b py-4" open><summary className="cursor-pointer text-sm font-medium">{r.technique.toUpperCase()} · {r.sample_id} · {r.method_code} <span className="ml-2 font-normal text-muted-foreground">{new Date(r.tested_at).toLocaleString()} · {r.analyst}</span></summary>
          <p className="my-3 break-all font-mono text-xs text-muted-foreground">Test ID: {r.id} · saved {new Date(r.created_at).toLocaleString()}</p>
          {e.success && <><StatusPill ok>{e.data.dataset}</StatusPill><Table><TableHeader><TableRow><TableHead>Result</TableHead><TableHead>Value</TableHead><TableHead>Unit</TableHead></TableRow></TableHeader><TableBody>{e.data.items.map((i) => <TableRow key={i.id}><TableCell>{i.label}</TableCell><TableCell className="font-mono">{typeof i.value === "number" ? fmt(i.value, 4) : String(i.value ?? "—")}</TableCell><TableCell>{i.unit}</TableCell></TableRow>)}</TableBody></Table>{e.data.flags.length > 0 && <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-warning-foreground">{e.data.flags.map((f) => <li key={f}>{f}</li>)}</ul>}</>}
        </details>;
      })}
      {results.length === 200 && <p className="text-sm text-warning-foreground">Showing the latest 200 tests for this record.</p>}
    </section>
  </div>;
}
