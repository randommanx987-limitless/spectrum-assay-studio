import { useEffect, useMemo, useState } from "react";
import { CartesianGrid, ErrorBar, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ImportButton, Metric, Panel, StatusPill, fmt } from "@/components/layout/kit";
import {
  correctAll, dissolutionEfficiency, f2Similarity, kineticFits, meanDissolutionTime, stageS1, timeToPct,
  type DissParams, type Vessels,
} from "@/lib/calc/dissolution";
import { num, parseTable } from "@/lib/csv";
import { demoVessels } from "@/lib/demo-data";
import { useEvidence } from "@/lib/analyses/evidence-store";

interface Batch { name: string; vessels: Vessels }
const DEMO: Batch[] = [
  { name: "Reference", vessels: demoVessels(14, 1.1, 7) },
  { name: "Test F2", vessels: demoVessels(17, 1.05, 11) },
];

export default function DissolutionModule() {
  const { publish } = useEvidence();
  const [batches, setBatches] = useState<Batch[]>(DEMO);
  const [source, setSource] = useState<"synthetic demo" | "imported file">("synthetic demo");
  const [p, setP] = useState<DissParams>({ volumeMl: 900, sampleMl: 5, labelClaimMg: 100, replacement: "replaced" });
  const [q, setQ] = useState(80);

  const res = useMemo(() => {
    try {
      const rows = batches.map((b) => {
        const prof = correctAll(b.vessels, p);
        const last = prof.units.map((u) => u[u.length - 1] ?? 0);
        return {
          name: b.name, prof,
          de: dissolutionEfficiency(prof.timeMin, prof.meanPct),
          mdt: meanDissolutionTime(prof.timeMin, prof.meanPct),
          t50: timeToPct(prof.timeMin, prof.meanPct, 50),
          t80: timeToPct(prof.timeMin, prof.meanPct, 80),
          fits: kineticFits(prof.timeMin, prof.meanPct),
          s1: stageS1(last, q),
        };
      });
      const f2 = rows.length >= 2 ? f2Similarity(rows[0]!.prof, rows[1]!.prof) : null;
      return { rows, f2, error: null };
    } catch (e) {
      return { rows: [], f2: null, error: e instanceof Error ? e.message : "Calculation failed" };
    }
  }, [batches, p, q]);

  useEffect(() => {
    if (!res.rows.length) return;
    const items = res.rows.flatMap((r, i) => [
      { id: `D${i * 5 + 1}`, label: `${r.name} DE`, value: Number(r.de.toFixed(1)), unit: "%" },
      { id: `D${i * 5 + 2}`, label: `${r.name} MDT`, value: Number(r.mdt.toFixed(1)), unit: "min" },
      { id: `D${i * 5 + 3}`, label: `${r.name} t80`, value: r.t80 == null ? null : Number(r.t80.toFixed(1)), unit: "min" },
      { id: `D${i * 5 + 4}`, label: `${r.name} best kinetic model`, value: r.fits[0] ? `${r.fits[0].model} (R² ${r.fits[0].r2.toFixed(3)})` : null },
      { id: `D${i * 5 + 5}`, label: `${r.name} USP S1 at Q=${q}%`, value: r.s1.pass ? "pass" : "fail" },
    ]);
    if (res.f2) {
      items.push({ id: "F1", label: "f2 similarity", value: res.f2.f2 == null ? null : Number(res.f2.f2.toFixed(1)) } as (typeof items)[number]);
      items.push({ id: "F2", label: "f2 valid", value: res.f2.valid ? "yes" : "no" } as (typeof items)[number]);
    }
    publish({ moduleId: "dissolution", title: "Dissolution", dataset: source, updatedAt: new Date().toISOString(), items, flags: res.f2?.gates ?? [] });
  }, [res, source, q, publish]);

  const onImport = (text: string, name: string) => {
    const rows = parseTable(text);
    const map = new Map<string, Vessels>();
    for (const r of rows) {
      const b = r["batch"] || "Batch", v = r["vessel"] || "V1", t = num(r["time_min"]), c = num(r["conc_ug_ml"]);
      if (!Number.isFinite(t) || !Number.isFinite(c)) continue;
      const vs = map.get(b) ?? {};
      (vs[v] ??= []).push({ timeMin: t, concUgMl: c });
      map.set(b, vs);
    }
    if (!map.size) { toast.error("File needs columns batch, vessel, time_min, conc_ug_ml."); return; }
    setBatches([...map.entries()].slice(0, 2).map(([n, vessels]) => ({ name: n, vessels })));
    setSource("imported file");
    toast.success(`Imported ${map.size} batch(es) from ${name}`);
  };

  const chart = res.rows[0]?.prof.timeMin.map((t, i) => {
    const o: Record<string, number> = { t };
    res.rows.forEach((r, k) => { o[`m${k}`] = Number((r.prof.meanPct[i] ?? 0).toFixed(2)); o[`s${k}`] = Number((r.prof.sdPct[i] ?? 0).toFixed(2)); });
    return o;
  }) ?? [];
  const colors = ["var(--chart-1)", "var(--chart-2)"];

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <p className="text-sm text-muted-foreground">Dataset: <StatusPill ok={source === "imported file" ? true : "warn"}>{source}</StatusPill></p>
        <ImportButton onText={onImport} label="Import dissolution export" />
      </div>
      {res.error && <p className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{res.error}</p>}
      {res.f2 && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Metric label="f2 similarity" value={fmt(res.f2.f2, 1)} tone={!res.f2.valid ? "warn" : (res.f2.f2 ?? 0) >= 50 ? "good" : "bad"} hint={res.f2.valid ? "Similar when ≥ 50" : "Not valid — see gates"} />
          {res.rows.slice(0, 2).map((r) => <Metric key={r.name} label={`${r.name} · DE`} value={fmt(r.de, 1)} unit="%" hint={`MDT ${fmt(r.mdt, 1)} min`} />)}
          <Metric label="Time points used" value={String(res.f2.timesUsed.length)} hint={res.f2.timesUsed.join(", ") + " min"} />
        </div>
      )}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel title="Release profiles" subtitle="Mean ± SD, sampling-corrected">
          <div className="h-80">
            <ResponsiveContainer>
              <LineChart data={chart} margin={{ top: 8, right: 16, bottom: 16, left: 0 }}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
                <XAxis dataKey="t" type="number" domain={[0, "dataMax"]} unit=" min" tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
                <YAxis domain={[0, 110]} unit="%" tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
                <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                {res.rows.map((r, k) => (
                  <Line key={r.name} name={r.name} dataKey={`m${k}`} stroke={colors[k]} strokeWidth={2} isAnimationActive={false}>
                    <ErrorBar dataKey={`s${k}`} stroke={colors[k]} width={4} />
                  </Line>
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Panel>
        <Panel title="Test conditions">
          <div className="grid grid-cols-2 gap-3">
            {([["volumeMl", "Medium volume (mL)"], ["sampleMl", "Sample volume (mL)"], ["labelClaimMg", "Label claim (mg)"]] as const).map(([k, l]) => (
              <div key={k} className="grid gap-1.5">
                <Label htmlFor={k} className="text-xs">{l}</Label>
                <Input id={k} type="number" step="any" className="font-mono" value={p[k]} onChange={(e) => setP((o) => ({ ...o, [k]: Number(e.target.value) }))} />
              </div>
            ))}
            <div className="grid gap-1.5">
              <Label htmlFor="q" className="text-xs">Q value (%)</Label>
              <Input id="q" type="number" className="font-mono" value={q} onChange={(e) => setQ(Number(e.target.value))} />
            </div>
            <div className="col-span-2 grid gap-1.5">
              <Label className="text-xs">Medium replacement</Label>
              <Select value={p.replacement} onValueChange={(v) => setP((o) => ({ ...o, replacement: v as DissParams["replacement"] }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="replaced">Replaced with fresh medium</SelectItem>
                  <SelectItem value="not_replaced">Not replaced (volume decreases)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          {res.f2 && res.f2.gates.length > 0 && (
            <div className="mt-4 rounded-md bg-warning/15 p-3 text-xs text-warning-foreground">
              <p className="mb-1 font-semibold">f2 gates not met</p>
              <ul className="list-disc pl-4">{res.f2.gates.map((g) => <li key={g}>{g}</li>)}</ul>
            </div>
          )}
        </Panel>
      </div>
      <Panel title="Profile summary">
        <Table>
          <TableHeader><TableRow><TableHead>Batch</TableHead><TableHead className="text-right">Units</TableHead><TableHead className="text-right">DE (%)</TableHead><TableHead className="text-right">MDT (min)</TableHead><TableHead className="text-right">t50 (min)</TableHead><TableHead className="text-right">t80 (min)</TableHead><TableHead>USP S1 (Q={q}%)</TableHead></TableRow></TableHeader>
          <TableBody>
            {res.rows.map((r) => (
              <TableRow key={r.name} className="font-mono text-sm tabular">
                <TableCell className="font-sans font-medium">{r.name}</TableCell>
                <TableCell className="text-right">{r.prof.units.length}</TableCell>
                <TableCell className="text-right">{fmt(r.de, 1)}</TableCell>
                <TableCell className="text-right">{fmt(r.mdt, 1)}</TableCell>
                <TableCell className="text-right">{fmt(r.t50, 1)}</TableCell>
                <TableCell className="text-right">{fmt(r.t80, 1)}</TableCell>
                <TableCell className="font-sans"><StatusPill ok={r.s1.pass}>{r.s1.pass ? "Pass" : `Fail (min ${fmt(r.s1.min, 1)}%)`}</StatusPill></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Panel>
      <Panel title="Release kinetics" subtitle="Linearised fits on the mean profile, ranked by R²">
        <div className="grid gap-6 lg:grid-cols-2">
          {res.rows.map((r) => (
            <div key={r.name} className="min-w-0">
              <p className="mb-2 text-sm font-medium">{r.name}</p>
              <Table>
                <TableHeader><TableRow><TableHead>Model</TableHead><TableHead className="text-right">k</TableHead><TableHead className="text-right">n</TableHead><TableHead className="text-right">R²</TableHead></TableRow></TableHeader>
                <TableBody>
                  {r.fits.map((f, i) => (
                    <TableRow key={f.model} className="font-mono text-sm tabular">
                      <TableCell className="font-sans"><span title={f.equation}>{f.model}</span>{i === 0 && <span className="ml-2 text-[10px] font-semibold uppercase text-primary">best</span>}</TableCell>
                      <TableCell className="text-right">{fmt(f.k, 4)}</TableCell>
                      <TableCell className="text-right">{f.n != null ? fmt(f.n, 3) : "—"}</TableCell>
                      <TableCell className="text-right">{fmt(f.r2, 4)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
