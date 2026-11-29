import { useEffect, useMemo, useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ImportButton, Metric, fmt } from "@/components/layout/kit";
import { dscIntegration, type DscParams } from "@/lib/calc/lab";
import { downsample } from "@/lib/calc/datasets";
import { num, parseTable } from "@/lib/csv";
import { useEvidence } from "@/lib/analyses/evidence-store";

export default function DscCalculator() {
  const [csv, setCsv] = useState("");
  const [p, setP] = useState<DscParams>({ startC: 100, endC: 180, massMg: 5, rateCMin: 10, direction: "up" });
  const [source, setSource] = useState<"manual measurements" | "imported file">("manual measurements");
  const { publish, clear } = useEvidence();
  const result = useMemo(() => {
    if (!csv.trim()) return null;
    try {
      const points = parseTable(csv).map((s) => ({ temperature: num(s["temperature_c"]), heatFlowMw: num(s["heat_flow_mw"]) }));
      return { data: dscIntegration(points, p), points, error: null };
    } catch (e) { return { data: null, points: [], error: e instanceof Error ? e.message : "Invalid data" }; }
  }, [csv, p]);
  useEffect(() => {
    const r = result?.data;
    if (!r) { clear("dsc"); return; }
    publish({ moduleId: "dsc", title: "DSC peak integration", dataset: source, updatedAt: new Date().toISOString(),
      inputs: { parameters: p, measurements: result.points },
      items: [{ id: "DS1", label: "Peak temperature", value: +r.peakC.toFixed(3), unit: "°C" },
        { id: "DS2", label: "Signed enthalpy", value: +r.signedEnthalpyJg.toFixed(4), unit: "J/g" },
        { id: "DS3", label: "Enthalpy magnitude", value: +r.enthalpyMagnitudeJg.toFixed(4), unit: "J/g" },
        { id: "DS4", label: "Corrected peak heat flow", value: +r.peakMw.toFixed(4), unit: "mW" },
        { id: "DS5", label: "Heating rate", value: p.rateCMin, unit: "°C/min" },
        { id: "DS6", label: "Window start", value: p.startC, unit: "°C" }, { id: "DS7", label: "Window end", value: p.endC, unit: "°C" }],
      flags: ["Linear endpoint baseline; transition identity and onset are not inferred.", "Heat-flow units must be mW; one constant-rate heating scan only."],
    });
  }, [result, p, source, publish, clear]);
  const r = result?.data;
  return <div className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">DSC peak & enthalpy</h2><ImportButton label="Import DSC scan" onText={(t) => { setCsv(t); setSource("imported file"); }} /></div>
    <div className="grid gap-6 lg:grid-cols-2"><div className="space-y-2"><Label htmlFor="dsc-data">Heat-flow scan (mW)</Label><Textarea id="dsc-data" value={csv} onChange={(e) => { setCsv(e.target.value); setSource("manual measurements"); }} className="min-h-48 font-mono text-xs" placeholder={'temperature_c,heat_flow_mw\n100,0\n120,2\n140,4\n160,2\n180,0'} /><p className="text-xs text-muted-foreground">The uploaded TGA reference file has unspecified heat-flow units and is not used for enthalpy.</p></div>
    <div className="grid content-start grid-cols-2 gap-4">{([{ key: "startC", label: "Window start (°C)" }, { key: "endC", label: "Window end (°C)" }, { key: "massMg", label: "Sample mass (mg)" }, { key: "rateCMin", label: "Heating rate (°C/min)" }] as const).map((f) => <div key={f.key} className="space-y-2"><Label htmlFor={f.key}>{f.label}</Label><Input id={f.key} type="number" step="any" value={Number.isFinite(p[f.key]) ? p[f.key] : ""} onChange={(e) => setP({ ...p, [f.key]: num(e.target.value) })} /></div>)}
    <div className="col-span-2 space-y-2"><Label htmlFor="peak-direction">Peak direction</Label><Select value={p.direction} onValueChange={(s) => setP({ ...p, direction: s === "down" ? "down" : "up" })}><SelectTrigger id="peak-direction"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="up">Upward peak</SelectItem><SelectItem value="down">Downward peak</SelectItem></SelectContent></Select></div></div></div>
    {result?.error && <p role="alert" className="text-sm text-destructive">{result.error}</p>}
    {r && <><div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><Metric label="Peak temperature" value={fmt(r.peakC, 3)} unit="°C" /><Metric label="Signed enthalpy" value={fmt(r.signedEnthalpyJg, 4)} unit="J/g" /><Metric label="Enthalpy magnitude" value={fmt(r.enthalpyMagnitudeJg, 4)} unit="J/g" /><Metric label="Corrected peak" value={fmt(r.peakMw, 4)} unit="mW" /></div>
    <div className="h-72"><ResponsiveContainer><LineChart data={downsample(r.curve)}><CartesianGrid stroke="var(--border)" strokeDasharray="3 3" /><XAxis dataKey="temperature" type="number" domain={[p.startC, p.endC]} unit=" °C" /><YAxis unit=" mW" /><Tooltip /><Line dataKey="heatFlowMw" name="Heat flow" stroke="var(--chart-1)" dot={false} isAnimationActive={false} /><Line dataKey="baseline" name="Baseline" stroke="var(--chart-2)" dot={false} strokeDasharray="4 4" isAnimationActive={false} /></LineChart></ResponsiveContainer></div>
    <p className="text-xs text-muted-foreground">Linear endpoint baseline · trapezoidal integration · constant heating rate. Signed enthalpy follows the instrument sign; no melting/decomposition identity is assigned.</p></>}
  </div>;
}
