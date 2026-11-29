import { useEffect, useMemo, useState } from "react";
import { CartesianGrid, ComposedChart, Line, ResponsiveContainer, Scatter, Tooltip, XAxis, YAxis } from "recharts";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ImportButton, Metric, fmt } from "@/components/layout/kit";
import { num, parseTable } from "@/lib/csv";
import { uvAssay, type UvParams } from "@/lib/calc/lab";
import { useEvidence } from "@/lib/analyses/evidence-store";

export default function UvAssayCalculator() {
  const [csv, setCsv] = useState("");
  const [p, setP] = useState<UvParams>({ dilution: 10, nominalUgMl: 100, wavelengthNm: 254 });
  const [source, setSource] = useState<"manual measurements" | "imported file">("manual measurements");
  const { publish, clear } = useEvidence();
  const result = useMemo(() => {
    if (!csv.trim()) return null;
    try {
      const rows = parseTable(csv);
      const standards = rows.filter((r) => r["role"] === "standard").map((r) => ({ concentration: num(r["conc_ug_ml"]), absorbance: num(r["absorbance"]) }));
      const samples = rows.filter((r) => r["role"] === "sample").map((r) => ({ id: r["id"] ?? "", absorbance: num(r["absorbance"]) }));
      return { data: uvAssay(standards, samples, p), standards, samples, error: null };
    } catch (e) { return { data: null, standards: [], samples: [], error: e instanceof Error ? e.message : "Invalid data" }; }
  }, [csv, p]);
  useEffect(() => {
    const r = result?.data;
    if (!r) { clear("uv-vis"); return; }
    publish({ moduleId: "uv-vis", title: "UV–Vis assay", dataset: source, updatedAt: new Date().toISOString(),
      inputs: { parameters: p, standards: result.standards, measurements: result.samples },
      items: [
        { id: "UV1", label: "Calibration R²", value: +r.calibration.r2.toFixed(6) },
        { id: "UV2", label: "Calibration slope", value: +r.calibration.slope.toFixed(6), unit: "AU/(µg/mL)" },
        { id: "UV3", label: "Mean assay", value: +r.meanAssay.toFixed(3), unit: "% nominal" },
        { id: "UV4", label: "Measurement RSD", value: +r.rsd.toFixed(3), unit: "%" },
        { id: "UV5", label: "LOD (residual SD)", value: +r.lod.toFixed(5), unit: "µg/mL" },
        { id: "UV6", label: "LOQ (residual SD)", value: +r.loq.toFixed(5), unit: "µg/mL" },
        { id: "UV7", label: "Wavelength", value: p.wavelengthNm, unit: "nm" },
      ], flags: r.results.filter((s) => s.outsideRange).map((s) => `${s.id}: outside calibration range`),
    });
  }, [result, p, source, publish, clear]);
  const r = result?.data;
  return <div className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">UV–Vis calibration & assay</h2><ImportButton label="Import UV assay" onText={(text) => { setCsv(text); setSource("imported file"); }} /></div>
    <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="space-y-2"><Label htmlFor="uv-data">Calibration standards & sample measurements</Label><Textarea id="uv-data" className="min-h-48 font-mono text-xs" value={csv} onChange={(e) => { setCsv(e.target.value); setSource("manual measurements"); }} placeholder={'role,id,conc_ug_ml,absorbance\nstandard,STD-1,5,0.25\nstandard,STD-2,10,0.50\nstandard,STD-3,20,1.00\nsample,INJ-1,,0.50'} /><p className="text-xs text-muted-foreground">Concentration: µg/mL · absorbance: AU · sample rows are measurements of one sample preparation.</p></div>
      <div className="grid content-start gap-4 sm:grid-cols-3 lg:grid-cols-1">
        {([{ key: "wavelengthNm", label: "Wavelength (nm)" }, { key: "dilution", label: "Sample dilution factor" }, { key: "nominalUgMl", label: "Nominal concentration before dilution (µg/mL)" }] as const).map((f) => <div className="space-y-2" key={f.key}><Label htmlFor={f.key}>{f.label}</Label><Input id={f.key} type="number" step="any" value={Number.isFinite(p[f.key]) ? p[f.key] : ""} onChange={(e) => setP({ ...p, [f.key]: num(e.target.value) })} /></div>)}
      </div>
    </div>
    {result?.error && <p role="alert" className="text-sm text-destructive">{result.error}</p>}
    {r && <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><Metric label="Calibration R²" value={fmt(r.calibration.r2, 6)} /><Metric label="Mean assay" value={fmt(r.meanAssay, 3)} unit="% nominal" /><Metric label="Measurement RSD" value={fmt(r.rsd, 3)} unit="%" /><Metric label="LOD / LOQ" value={`${fmt(r.lod, 4)} / ${fmt(r.loq, 4)}`} unit="µg/mL" /></div>
      <div className="h-64"><ResponsiveContainer><ComposedChart data={result.standards.map((s) => ({ ...s, fit: r.calibration.slope * s.concentration + r.calibration.intercept }))}><CartesianGrid stroke="var(--border)" strokeDasharray="3 3" /><XAxis type="number" dataKey="concentration" unit=" µg/mL" /><YAxis /><Tooltip /><Line dataKey="fit" stroke="var(--chart-1)" dot={false} isAnimationActive={false} /><Scatter dataKey="absorbance" fill="var(--chart-2)" isAnimationActive={false} /></ComposedChart></ResponsiveContainer></div>
      <Table><TableHeader><TableRow><TableHead>Measurement</TableHead><TableHead>Absorbance</TableHead><TableHead>Diluted (µg/mL)</TableHead><TableHead>Original (µg/mL)</TableHead><TableHead>Assay (% nominal)</TableHead><TableHead>Flag</TableHead></TableRow></TableHeader><TableBody>{r.results.map((s, i) => <TableRow key={i}><TableCell>{s.id}</TableCell><TableCell>{fmt(s.absorbance, 4)}</TableCell><TableCell>{fmt(s.measured, 3)}</TableCell><TableCell>{fmt(s.original, 3)}</TableCell><TableCell>{fmt(s.assayPct, 3)}</TableCell><TableCell className="text-warning-foreground">{s.outsideRange ? "Outside range" : "—"}</TableCell></TableRow>)}</TableBody></Table>
      <p className="text-xs text-muted-foreground">Linear absorbance calibration; assay = original concentration / nominal × 100. LOD/LOQ use residual SD (provisional). RSD only represents repeatability when measurements are replicates.</p>
    </>}
  </div>;
}
