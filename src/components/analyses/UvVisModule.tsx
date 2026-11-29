import { useEffect, useMemo, useState } from "react";
import { CartesianGrid, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis, Legend } from "recharts";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Metric, Panel, fmt } from "@/components/layout/kit";
import { parsePk2, pk2Report } from "@/lib/calc/datasets";
import { useEvidence } from "@/lib/analyses/evidence-store";
import type { ModuleEvidence } from "@/lib/analyses/types";
import asset from "@/assets/datasets/uv-visible_v1_spectrophotometric_pk2.csv.asset.json";
import { Loading, ReportBar, axis, tooltipStyle, useDataset } from "./report-kit";

const COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

export default function UvVisModule() {
  const ds = useDataset(asset.url, "uv-visible_v1_spectrophotometric_pk2.csv");
  const { publish } = useEvidence();
  const [ev, setEv] = useState<ModuleEvidence | null>(null);
  const res = useMemo(() => {
    if (!ds.rows) return null;
    try { const pts = parsePk2(ds.rows); return { pts, r: pk2Report(pts), error: null }; }
    catch (e) { return { pts: [], r: null, error: e instanceof Error ? e.message : "Calculation failed" }; }
  }, [ds.rows]);
  useEffect(() => {
    const r = res?.r; if (!r) return;
    const e: ModuleEvidence = {
      moduleId: "uv-vis-dataset", title: "UV–Vis spectrophotometric pK2", dataset: ds.source, updatedAt: new Date().toISOString(),
      items: [
        { id: "U1", label: "Measurements", value: r.n },
        { id: "U2", label: "Lowest temperature", value: +r.tempRange[0].toFixed(2), unit: "°C" },
        { id: "U3", label: "Highest temperature", value: +r.tempRange[1].toFixed(2), unit: "°C" },
        { id: "U4", label: "Lowest pK2", value: +r.pK2Range[0].toFixed(4) },
        { id: "U5", label: "Highest pK2", value: +r.pK2Range[1].toFixed(4) },
        { id: "U6", label: "Parameterization RMSE", value: +r.rmse.toFixed(4) },
        { id: "U7", label: "Max |residual|", value: +r.maxAbsResidual.toFixed(4) },
        { id: "U8", label: "pK2 vs 1000/T slope (all)", value: +r.overall.slope.toFixed(4), unit: "K/1000" },
        { id: "U9", label: "pK2 vs 1000/T R² (all)", value: +r.overall.r2.toFixed(4) },
      ],
      flags: r.maxAbsResidual > 0.02 ? ["Some residuals exceed 0.02 pK units"] : [],
    };
    setEv(e); publish(e);
  }, [res, ds.source, publish]);
  const groups = res ? [...new Set(res.pts.map((p) => p.targetSp))].sort((a, b) => a - b) : [];

  return (
    <div className="flex flex-col gap-6">
      <ReportBar fileName={ds.name} source={ds.source} columns="Target_Sp, Sp, Temperature, pK2_experimental, pK2_with_parameterization, pK2_residuals" onImport={ds.importText} evidence={ev} />
      {!res ? <Loading error={ds.error} /> : res.error || !res.r ? <Loading error={res.error} /> : (() => { const r = res.r; return (<>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Metric label="Measurements" value={String(r.n)} hint={`${fmt(r.tempRange[0], 1)}–${fmt(r.tempRange[1], 1)} °C`} />
          <Metric label="pK2 range" value={`${fmt(r.pK2Range[0], 3)}–${fmt(r.pK2Range[1], 3)}`} />
          <Metric label="Model RMSE" value={fmt(r.rmse, 4)} unit="pK" tone={r.rmse <= 0.01 ? "good" : "warn"} hint="Experimental vs parameterization" />
          <Metric label="Salinity range" value={`${fmt(r.salinityRange[0], 1)}–${fmt(r.salinityRange[1], 1)}`} unit="Sp" />
        </div>
        <div className="grid gap-6 xl:grid-cols-2">
          <Panel title="pK2 vs temperature" subtitle="Coloured by target salinity">
            <div className="h-72"><ResponsiveContainer><ScatterChart margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis type="number" dataKey="tempC" name="Temperature" unit=" °C" {...axis} />
              <YAxis type="number" dataKey="pK2" name="pK2" domain={["auto", "auto"]} {...axis} tickFormatter={(v: number) => v.toFixed(2)} />
              <ZAxis range={[36, 36]} /><Tooltip {...tooltipStyle} /><Legend wrapperStyle={{ fontSize: 11 }} />
              {groups.map((g, i) => <Scatter key={g} name={`Sp ${g}`} data={res.pts.filter((p) => p.targetSp === g)} fill={COLORS[i % COLORS.length]} isAnimationActive={false} />)}
            </ScatterChart></ResponsiveContainer></div>
          </Panel>
          <Panel title="Residuals" subtitle="Experimental − parameterization">
            <div className="h-72"><ResponsiveContainer><ScatterChart margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis type="number" dataKey="tempC" name="Temperature" unit=" °C" {...axis} />
              <YAxis type="number" dataKey="residual" name="Residual" {...axis} tickFormatter={(v: number) => v.toFixed(3)} />
              <ZAxis range={[36, 36]} /><Tooltip {...tooltipStyle} />
              <Scatter name="Residual" data={res.pts} fill="var(--chart-2)" isAnimationActive={false} />
            </ScatterChart></ResponsiveContainer></div>
          </Panel>
        </div>
        <Panel title="Temperature dependence by salinity" subtitle="Linear fit pK2 = a + b · (1000 / T[K])">
          <Table>
            <TableHeader><TableRow><TableHead>Target Sp</TableHead><TableHead className="text-right">n</TableHead><TableHead className="text-right">a</TableHead><TableHead className="text-right">b</TableHead><TableHead className="text-right">R²</TableHead></TableRow></TableHeader>
            <TableBody>{r.groups.map((g) => (
              <TableRow key={g.targetSp} className="font-mono text-sm tabular"><TableCell>{g.targetSp}</TableCell><TableCell className="text-right">{g.n}</TableCell><TableCell className="text-right">{fmt(g.intercept, 4)}</TableCell><TableCell className="text-right">{fmt(g.slope, 4)}</TableCell><TableCell className="text-right">{fmt(g.r2, 4)}</TableCell></TableRow>
            ))}</TableBody>
          </Table>
        </Panel>
      </>); })()}
    </div>
  );
}
