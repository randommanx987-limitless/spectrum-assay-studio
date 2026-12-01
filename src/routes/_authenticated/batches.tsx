import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Plus, ArrowRight, ClipboardList, Scale } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PageHeader, StatusPill } from "@/components/layout/kit";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import NewBatchForm from "@/components/batches/NewBatchForm";
import { batchesQuery } from "@/lib/batches/queries";
export const Route = createFileRoute("/_authenticated/batches")({
  validateSearch: (s: Record<string, unknown>) => ({ page: Math.max(0, Math.floor(Number(s["page"]) || 0)) }),
  loaderDeps: ({ search }) => ({ page: search.page }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(batchesQuery(deps.page)),
  head: () => ({ meta: [{ title: "Batch records · PharmaLab" }, { name: "description", content: "Track manufacturer testing requests, batch IDs, samples and test records." }, { property: "og:title", content: "Batch records · PharmaLab" }, { property: "og:description", content: "Private sample tracking and manufacturer test requests." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Batches,
  errorComponent: ({ error }) => <p role="alert" className="text-destructive">{error instanceof Error ? error.message : "Could not load batches."}</p>,
  notFoundComponent: () => <p>Batch records not found.</p>,
});
function Batches() {
  const { page } = Route.useSearch(), navigate = Route.useNavigate();
  const { data } = useSuspenseQuery(batchesQuery(page));
  const [open, setOpen] = useState(false);
  return <div className="mx-auto max-w-6xl"><PageHeader eyebrow="Sample reception" title="Batch records" actions={<><Button variant="outline" asChild><Link to="/comparison"><Scale />Compare</Link></Button><Button onClick={() => setOpen(true)}><Plus />New record</Button></>} />
    {data.rows.length ? <Table><TableHeader><TableRow><TableHead>Batch / standard ID</TableHead><TableHead>Product</TableHead><TableHead>Manufacturer</TableHead><TableHead>Request</TableHead><TableHead>Received</TableHead><TableHead>Samples</TableHead><TableHead /></TableRow></TableHeader><TableBody>{data.rows.map((b) => <TableRow key={b.id}><TableCell><Link to="/batches/$batchId" params={{ batchId: b.id }} className="font-medium text-primary hover:underline">{b.batch_code}</Link><div className="mt-1"><StatusPill ok={b.kind === "standard" ? "warn" : true}>{b.kind === "standard" ? "Standard" : "Batch"}</StatusPill></div></TableCell><TableCell>{b.product}</TableCell><TableCell>{b.manufacturer}</TableCell><TableCell className="font-mono text-xs">{b.request_code}</TableCell><TableCell className="text-xs">{new Date(b.received_at).toLocaleString()}</TableCell><TableCell>{b.sample_ids.join(", ")}</TableCell><TableCell><Button asChild variant="ghost" size="icon"><Link to="/batches/$batchId" params={{ batchId: b.id }} aria-label={`Open ${b.batch_code}`}><ArrowRight /></Link></Button></TableCell></TableRow>)}</TableBody></Table> : <div className="border-y py-14 text-center"><ClipboardList className="mx-auto mb-4 size-8 text-muted-foreground" /><h2 className="font-semibold">No records yet</h2><Button variant="link" onClick={() => setOpen(true)}>Create a batch or measured standard</Button></div>}
    <div className="mt-6 flex items-center justify-between gap-4"><p className="text-sm text-muted-foreground">{data.count} records</p><div className="flex gap-2"><Button variant="outline" disabled={!page} onClick={() => navigate({ search: { page: page - 1 } })}>Previous</Button><Button variant="outline" disabled={(page + 1) * 30 >= data.count} onClick={() => navigate({ search: { page: page + 1 } })}>Next</Button></div></div>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl"><DialogHeader><DialogTitle>New batch / standard record</DialogTitle></DialogHeader><NewBatchForm onCreated={(id) => { setOpen(false); void navigate({ to: "/batches/$batchId", params: { batchId: id } }); }} /></DialogContent></Dialog>
  </div>;
}
