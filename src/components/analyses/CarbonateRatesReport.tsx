import { useEffect, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis, Legend } from "recharts";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Metric, Panel, fmt } from "@/components/layout/kit";
import { dissRateReport, parseDissRates } from "@/lib/calc/datasets";
import { useEvidence } from "@/lib/analyses/evidence-store";
import type { ModuleEvidence } from "@/lib/analyses/types";
import asset from "@/assets/datasets/dissolution_test.csv.asset.json";
import { Loading, ReportBar, axis, tooltipStyle, useDataset } from "./report-kit";

export default function CarbonateRatesReport() {
  const ds = useDataset(asset.url, "dissolution_test.csv");
  const { publish } = useEvidence();
  const [ev, setEv] = useState<ModuleEvidence | null>(null);
  const res = useMemo(() => {
    if (!ds.rows) return null;
    try { const pts = parseDissRates(ds.rows); return { pts, r: dissRateReport(pts), error: null }; }
    catch (e) { return { pts: [], r: null, error: e instanceof Error ? e.message : "Calculation failed" }; }
  }, [ds.rows]);
  useEffect(() => {
    const r = res?.r; if (!r) return;
    const e: ModuleEvidence = {
      moduleId: "dissolution-dataset", title: "Dissolution rate dataset", dataset: ds.source, updatedAt: new Date().toISOString(),
      items: [
        { id: "R1", label: "Measurements", value: r.n },
        { id: "R2", label: "Organism groups", value: r.organisms },
        { id: "R3", label: "Mean rate, undersaturated (Ωarag < 1)", value: +r.meanUnder.toFixed(4) },
        { id: "R4", label: "Mean rate, saturated (Ωarag ≥ 1)", value: +r.meanOver.toFixed(4) },
        { id: "R5", label: "Correlation rate vs Ωarag", value: +r.rateVsArag.toFixed(3) },
        ...r.groups.map((g, i) => ({ id: `R${6 + i}`, label: `${g.organism} ${g.tempC} °C mean rate`, value: +g.meanRate.toFixed(4) })),
      ],
      flags: [],
    };
    setEv(e); publish(e);
  }, [res, ds.source, publish]);
  const temps = res?.r?.temps ?? [];
  const bars = res?.r ? [...new Set(res.r.groups.map((g) => g.organism))].map((o) => ({
    organism: o, ...Object.fromEntries(temps.map((t) => [`${t} °C`, res.r!.groups.find((g) => g.organism === o && g.tempC === t)?.meanRate ?? null])),
  })) : [];

  return (
    <div className="flex flex-col gap-6">
      <ReportBar fileName={ds.name} source={ds.source} columns="Organism_type, Scientific_name, Temp, Arag_sat, diss_rate" onImport={ds.importText} evidence={ev} />
      {!res ? <Loading error={ds.error} /> : res.error || !res.r ? <Loading error={res.error} /> : (() => { const r = res.r; return (<>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Metric label="Measurements" value={String(r.n)} hint={`${r.organisms} organisms · ${r.temps.join(" & ")} °C`} />
          <Metric label="Mean rate Ω < 1" value={fmt(r.meanUnder, 3)} hint={`n = ${r.nUnder}`} tone="bad" />
          <Metric label="Mean rate Ω ≥ 1" value={fmt(r.meanOver, 3)} hint={`n = ${r.nOver}`} />
          <Metric label="Correlation with Ω" value={fmt(r.rateVsArag, 3)} hint="Pearson r" />
        </div>
        <div className="grid gap-6 xl:grid-cols-2">
          <Panel title="Rate vs aragonite saturation" subtitle="Negative = net dissolution">
            <div className="h-72"><ResponsiveContainer><ScatterChart margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis type="number" dataKey="aragSat" name="Ωarag" {...axis} />
              <YAxis type="number" dataKey="rate" name="Rate" {...axis} />
              <ZAxis range={[30, 30]} /><Tooltip {...tooltipStyle} /><Legend wrapperStyle={{ fontSize: 11 }} />
              {temps.map((t, i) => <Scatter key={t} name={`${t} °C`} data={res.pts.filter((p) => p.tempC === t)} fill={i ? "var(--chart-2)" : "var(--chart-1)"} isAnimationActive={false} />)}
            </ScatterChart></ResponsiveContainer></div>
          </Panel>
          <Panel title="Mean rate by organism" subtitle="Grouped by temperature">
            <div className="h-72"><ResponsiveContainer><BarChart data={bars} layout="vertical" margin={{ top: 8, right: 8, bottom: 8, left: 8 }}>
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis type="number" {...axis} /><YAxis type="category" dataKey="organism" width={120} {...axis} />
              <Tooltip {...tooltipStyle} /><Legend wrapperStyle={{ fontSize: 11 }} />
              {temps.map((t, i) => <Bar key={t} dataKey={`${t} °C`} fill={i ? "var(--chart-2)" : "var(--chart-1)"} isAnimationActive={false} />)}
            </BarChart></ResponsiveContainer></div>
          </Panel>
        </div>
        <Panel title="Results by organism and temperature" subtitle="Slope = change in rate per unit Ωarag (linear fit)">
          <Table>
            <TableHeader><TableRow><TableHead>Organism</TableHead><TableHead>Species</TableHead><TableHead className="text-right">Temp</TableHead><TableHead className="text-right">n</TableHead><TableHead className="text-right">Mean ± SD</TableHead><TableHead className="text-right">Slope</TableHead><TableHead className="text-right">R²</TableHead></TableRow></TableHeader>
            <TableBody>{r.groups.map((g) => (
              <TableRow key={`${g.organism}${g.tempC}`} className="text-sm"><TableCell>{g.organism}</TableCell><TableCell className="italic text-muted-foreground">{g.species}</TableCell>
                <TableCell className="text-right font-mono tabular">{g.tempC} °C</TableCell><TableCell className="text-right font-mono tabular">{g.n}</TableCell>
                <TableCell className="text-right font-mono tabular">{fmt(g.meanRate, 3)} ± {fmt(g.sdRate, 3)}</TableCell><TableCell className="text-right font-mono tabular">{fmt(g.slope, 3)}</TableCell><TableCell className="text-right font-mono tabular">{fmt(g.r2, 3)}</TableCell></TableRow>
            ))}</TableBody>
          </Table>
        </Panel>
      </>); })()}
    </div>
  );
}
