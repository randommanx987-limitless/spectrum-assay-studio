import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { createBatch } from "@/lib/batches/batches.functions";
import { batchInput, localTimestamp } from "@/lib/batches/schema";
export default function NewBatchForm({ onCreated }: { onCreated: (id: string) => void }) {
  const [form, setForm] = useState({ batch_code: "", manufacturer: "", product: "", request_code: "", received_at: localTimestamp(), sampleText: "", notes: "", kind: "batch" as "batch" | "standard" });
  const [validation, setValidation] = useState("");
  const fn = useServerFn(createBatch), qc = useQueryClient();
  const mutation = useMutation({ mutationFn: fn, onSuccess: async (row) => { await qc.invalidateQueries({ queryKey: ["batches"] }); onCreated(row.id); } });
  const set = (key: keyof typeof form, value: string) => setForm((f) => ({ ...f, [key]: value }));
  return <form className="space-y-5" onSubmit={(e) => {
    e.preventDefault(); setValidation("");
    try {
      const { sampleText, ...rest } = form;
      const data = batchInput.parse({ ...rest, received_at: new Date(form.received_at).toISOString(), sample_ids: sampleText.split(/[\n,]/).map((s) => s.trim()).filter(Boolean) });
      mutation.mutate({ data });
    } catch (e) { setValidation(e instanceof Error ? e.message : "Check the record fields."); }
  }}>
    <div className="space-y-2"><Label htmlFor="record-kind">Record type</Label><Select value={form.kind} onValueChange={(v) => setForm({ ...form, kind: v === "standard" ? "standard" : "batch" })}><SelectTrigger id="record-kind"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="batch">Production batch</SelectItem><SelectItem value="standard">Measured reference standard</SelectItem></SelectContent></Select></div>
    <div className="grid gap-4 sm:grid-cols-2">{([{ key: "batch_code", label: form.kind === "standard" ? "Standard ID / lot" : "Batch ID" }, { key: "manufacturer", label: "Manufacturer / supplier" }, { key: "product", label: "Product / drug name" }, { key: "request_code", label: "Request ID" }, { key: "received_at", label: "Received date & time" }] as const).map((f) => <div key={f.key} className="space-y-2"><Label htmlFor={f.key}>{f.label}</Label><Input id={f.key} value={form[f.key]} type={f.key === "received_at" ? "datetime-local" : "text"} onChange={(e) => set(f.key, e.target.value)} required /></div>)}</div>
    <div className="space-y-2"><Label htmlFor="sample-ids">Sample IDs (comma-separated)</Label><Input id="sample-ids" value={form.sampleText} onChange={(e) => set("sampleText", e.target.value)} placeholder="SAMPLE-001, SAMPLE-002" required /></div>
    <div className="space-y-2"><Label htmlFor="batch-notes">Notes / storage conditions</Label><Textarea id="batch-notes" value={form.notes} onChange={(e) => set("notes", e.target.value)} /></div>
    {(validation || mutation.error) && <p role="alert" className="text-sm text-destructive">{validation || mutation.error?.message}</p>}
    <Button type="submit" disabled={mutation.isPending} className="w-full">{mutation.isPending ? "Saving…" : "Create record"}</Button>
  </form>;
}
