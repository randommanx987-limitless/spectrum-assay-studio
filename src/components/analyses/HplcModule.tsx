import { useEffect, useMemo, useState } from "react";
import { CartesianGrid, ComposedChart, Line, ResponsiveContainer, Scatter, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ImportButton, Metric, Panel, StatusPill, fmt } from "@/components/layout/kit";
import { hplcAssay, hplcCalibration, replicateSummary, type AssayParams, type Standard } from "@/lib/calc/hplc";
import { num, parseTable } from "@/lib/csv";
import { DEMO_SAMPLE_AREAS, DEMO_STANDARDS } from "@/lib/demo-data";
import { useEvidence } from "@/lib/analyses/evidence-store";

const FIELDS: { key: keyof AssayParams; label: string; unit: string }[] = [
  { key: "labelClaimMg", label: "Label claim", unit: "mg" },
  { key: "avgWeightMg", label: "Average tablet weight", unit: "mg" },
  { key: "weightTakenMg", label: "Powder weight taken", unit: "mg" },
  { key: "stockVolumeMl", label: "Stock volume", unit: "mL" },
  { key: "dilutionFactor", label: "Further dilution factor", unit: "×" },
  { key: "potencyFactor", label: "Potency factor", unit: "" },
];

export default function HplcModule() {
  const { publish } = useEvidence();
  const [standards, setStandards] = useState<Standard[]>(DEMO_STANDARDS);
  const [areas, setAreas] = useState<number[]>(DEMO_SAMPLE_AREAS);
  const [source, setSource] = useState<"synthetic demo" | "imported file">("synthetic demo");
  const [params, setParams] = useState<AssayParams>({ labelClaimMg: 100, avgWeightMg: 250, weightTakenMg: 250, stockVolumeMl: 100, dilutionFactor: 20, potencyFactor: 1 });

  const result = useMemo(() => {
    try {
      const cal = hplcCalibration(standards);
      const assays = areas.map((a) => hplcAssay(a, cal, params));
      return { cal, assays, rep: replicateSummary(assays.map((x) => x.pctLabelClaim)), error: null };
    } catch (e) {
      return { cal: null, assays: [], rep: null, error: e instanceof Error ? e.message : "Calculation failed" };
    }
  }, [standards, areas, params]);

  useEffect(() => {
    const { cal, rep, assays } = result;
    if (!cal || !rep) return;
    publish({
      moduleId: "hplc", title: "HPLC assay", dataset: source, updatedAt: new Date().toISOString(),
      items: [
        { id: "H1", label: "Calibration R²", value: Number(cal.r2.toFixed(5)) },
        { id: "H2", label: "Slope", value: Number(cal.slope.toFixed(2)), unit: "area per µg/mL" },
        { id: "H3", label: "LOQ", value: Number(cal.loqUgMl.toFixed(3)), unit: "µg/mL" },
        { id: "H4", label: "Mean assay", value: Number(rep.mean.toFixed(2)), unit: "% label claim" },
        { id: "H5", label: "Assay RSD", value: Number(rep.rsdPct.toFixed(2)), unit: "%" },
        { id: "H6", label: "Injections", value: rep.n },
      ],
      flags: [...new Set(assays.flatMap((a) => a.flags))].concat(cal.r2 < 0.999 ? ["Calibration R² below 0.999"] : []),
    });
  }, [result, source, publish]);

  const onImport = (text: string, name: string) => {
    const rows = parseTable(text);
    const stds = rows.filter((r) => r["role"]?.toLowerCase().startsWith("std") || r["role"]?.toLowerCase() === "standard")
      .map((r, i) => ({ id: r["id"] || `STD-${i + 1}`, concUgMl: num(r["conc_ug_ml"]), area: num(r["area"]) }))
      .filter((s) => Number.isFinite(s.concUgMl) && Number.isFinite(s.area));
    const samples = rows.filter((r) => r["role"]?.toLowerCase() === "sample").map((r) => num(r["area"])).filter(Number.isFinite);
    if (stds.length < 2 || !samples.length) { toast.error("File needs columns role, id, conc_ug_ml, area with at least 2 standards and 1 sample."); return; }
    setStandards(stds); setAreas(samples); setSource("imported file");
    toast.success(`Imported ${stds.length} standards and ${samples.length} samples from ${name}`);
  };

  const { cal, assays, rep } = result;
  const chartData = [...standards].sort((a, b) => a.concUgMl - b.concUgMl).map((s) => ({ x: s.concUgMl, area: s.area, fit: cal ? cal.slope * s.concUgMl + cal.intercept : null }));

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <p className="text-sm text-muted-foreground">Dataset: <StatusPill ok={source === "imported file" ? true : "warn"}>{source}</StatusPill></p>
        <ImportButton onText={onImport} label="Import HPLC export" />
      </div>
      {result.error && <p className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{result.error}</p>}
      {cal && rep && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Metric label="Calibration R²" value={fmt(cal.r2, 5)} tone={cal.r2 >= 0.999 ? "good" : "warn"} hint="Target ≥ 0.999" />
          <Metric label="LOD / LOQ" value={`${fmt(cal.lodUgMl, 2)} / ${fmt(cal.loqUgMl, 2)}`} unit="µg/mL" />
          <Metric label="Mean assay" value={fmt(rep.mean, 2)} unit="% LC" tone={rep.mean >= 95 && rep.mean <= 105 ? "good" : "bad"} hint="Typical limit 95–105%" />
          <Metric label="Replicate RSD" value={fmt(rep.rsdPct, 2)} unit="%" tone={rep.rsdPct <= 2 ? "good" : "bad"} hint="Typical limit ≤ 2%" />
        </div>
      )}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel title="Calibration curve" subtitle={cal ? `Area = ${fmt(cal.slope, 1)} · C ${cal.intercept >= 0 ? "+" : "−"} ${fmt(Math.abs(cal.intercept), 0)}` : undefined}>
          <div className="h-72">
            <ResponsiveContainer>
              <ComposedChart data={chartData} margin={{ top: 8, right: 16, bottom: 16, left: 8 }}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
                <XAxis type="number" dataKey="x" name="Concentration" unit=" µg/mL" tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
                <YAxis type="number" tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" tickFormatter={(v: number) => `${(v / 1e6).toFixed(1)}M`} />
                <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                <Line name="Fit" dataKey="fit" stroke="var(--chart-1)" dot={false} strokeWidth={2} isAnimationActive={false} />
                <Scatter name="Standards" dataKey="area" fill="var(--chart-2)" isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </Panel>
        <Panel title="Sample preparation" subtitle="Used for every injection">
          <div className="grid grid-cols-2 gap-3">
            {FIELDS.map((f) => (
              <div key={f.key} className="grid gap-1.5">
                <Label htmlFor={f.key} className="text-xs">{f.label}{f.unit && <span className="text-muted-foreground"> ({f.unit})</span>}</Label>
                <Input id={f.key} type="number" step="any" value={params[f.key]} className="font-mono"
                  onChange={(e) => setParams((p) => ({ ...p, [f.key]: Number(e.target.value) }))} />
              </div>
            ))}
          </div>
        </Panel>
      </div>
      <Panel title="Assay results" subtitle="Back-calculated from the calibration">
        <Table>
          <TableHeader><TableRow><TableHead>Injection</TableHead><TableHead className="text-right">Area</TableHead><TableHead className="text-right">Conc. (µg/mL)</TableHead><TableHead className="text-right">Amount (mg)</TableHead><TableHead className="text-right">% Label claim</TableHead><TableHead>Flags</TableHead></TableRow></TableHeader>
          <TableBody>
            {assays.map((a, i) => (
              <TableRow key={i} className="font-mono text-sm tabular">
                <TableCell className="font-sans">Sample {i + 1}</TableCell>
                <TableCell className="text-right">{areas[i]?.toLocaleString()}</TableCell>
                <TableCell className="text-right">{fmt(a.concUgMl, 3)}</TableCell>
                <TableCell className="text-right">{fmt(a.amountMg, 2)}</TableCell>
                <TableCell className="text-right font-medium">{fmt(a.pctLabelClaim, 2)}</TableCell>
                <TableCell className="font-sans text-xs">{a.flags.length ? <StatusPill ok={false}>{a.flags.join(", ")}</StatusPill> : <span className="text-muted-foreground">—</span>}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Panel>
    </div>
  );
}
