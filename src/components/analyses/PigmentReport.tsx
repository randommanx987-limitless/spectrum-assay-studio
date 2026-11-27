import { useEffect, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from "recharts";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Metric, Panel, fmt } from "@/components/layout/kit";
import { parsePigments, pigmentReport } from "@/lib/calc/datasets";
import { useEvidence } from "@/lib/analyses/evidence-store";
import type { ModuleEvidence } from "@/lib/analyses/types";
import asset from "@/assets/datasets/hplc_analysis.csv.asset.json";
import { Loading, ReportBar, axis, tooltipStyle, useDataset } from "./report-kit";

const COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

export default function PigmentReport() {
  const ds = useDataset(asset.url, "hplc_analysis.csv");
  const { publish } = useEvidence();
  const [ev, setEv] = useState<ModuleEvidence | null>(null);
  const res = useMemo(() => {
    if (!ds.rows) return null;
    try { return { r: pigmentReport(parsePigments(ds.rows)), error: null }; }
    catch (e) { return { r: null, error: e instanceof Error ? e.message : "Calculation failed" }; }
  }, [ds.rows]);
  useEffect(() => {
    const r = res?.r; if (!r) return;
    const chl = r.stats[0]!;
    const e: ModuleEvidence = {
      moduleId: "hplc-dataset", title: "HPLC pigment dataset", dataset: ds.source, updatedAt: new Date().toISOString(),
      items: [
        { id: "P1", label: "Samples", value: r.n }, { id: "P2", label: "Stations", value: r.stationCount },
        { id: "P3", label: "Mean total chlorophyll a", value: +chl.mean.toFixed(3), unit: "mg/m³" },
        { id: "P4", label: "Max total chlorophyll a", value: +chl.max.toFixed(3), unit: "mg/m³" },
        { id: "P5", label: "Correlation chl a vs total accessory pigments", value: +r.chlVsTacc.toFixed(3) },
        ...r.stats.slice(1).map((s, i) => ({ id: `P${6 + i}`, label: `Mean ${s.label}`, value: +s.mean.toFixed(4), unit: "mg/m³" })),
        ...r.dominance.map(([k, v], i) => ({ id: `P${20 + i}`, label: `Samples dominated by ${k} marker`, value: v })),
      ],
      flags: r.stats.filter((s) => s.missing).map((s) => `${s.label}: ${s.missing} missing values (-8888) excluded`),
    };
    setEv(e); publish(e);
  }, [res, ds.source, publish]);

  return (
    <div className="flex flex-col gap-6">
      <ReportBar fileName={ds.name} source={ds.source} columns="Hpl_id, Station, Depth, Date, Tot_Chl_a, Fuco, Perid, Zea, Hex_fuco, But_fuco, Allo, Tot_Chl_b, Tacc" onImport={ds.importText} evidence={ev} />
      {!res ? <Loading error={ds.error} /> : res.error || !res.r ? <Loading error={res.error} /> : (() => { const r = res.r; const chl = r.stats[0]!; return (<>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Metric label="Samples / stations" value={`${r.n} / ${r.stationCount}`} hint={`Depth ${fmt(r.depthRange[0], 0)}–${fmt(r.depthRange[1], 1)} m`} />
          <Metric label="Mean chlorophyll a" value={fmt(chl.mean, 3)} unit="mg/m³" hint={`SD ${fmt(chl.sd, 3)}`} />
          <Metric label="Chl a range" value={`${fmt(chl.min, 2)}–${fmt(chl.max, 2)}`} unit="mg/m³" />
          <Metric label="Chl a vs accessory" value={fmt(r.chlVsTacc, 3)} hint="Pearson r" tone={r.chlVsTacc > 0.9 ? "good" : "warn"} />
        </div>
        <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <Panel title="Chlorophyll a by station" subtitle="Top 15 stations, mean of samples">
            <div className="h-72"><ResponsiveContainer><BarChart data={r.stations.slice(0, 15)} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis dataKey="station" {...axis} /><YAxis {...axis} />
              <Tooltip {...tooltipStyle} formatter={(v: number) => v.toFixed(3)} />
              <Bar name="Chl a (mg/m³)" dataKey="meanChlA" fill="var(--chart-1)" radius={[3, 3, 0, 0]} isAnimationActive={false} />
            </BarChart></ResponsiveContainer></div>
          </Panel>
          <Panel title="Dominant phytoplankton group" subtitle="Highest diagnostic pigment per sample">
            <div className="h-72"><ResponsiveContainer><PieChart>
              <Pie data={r.dominance.map(([name, value]) => ({ name, value }))} dataKey="value" nameKey="name" innerRadius={50} outerRadius={90} isAnimationActive={false}>
                {r.dominance.map(([k], i) => <Cell key={k} fill={COLORS[i % COLORS.length]} />)}
              </Pie><Tooltip {...tooltipStyle} /><Legend wrapperStyle={{ fontSize: 11 }} />
            </PieChart></ResponsiveContainer></div>
          </Panel>
        </div>
        <Panel title="Pigment statistics" subtitle="mg/m³ · missing values (-8888) excluded">
          <Table>
            <TableHeader><TableRow><TableHead>Pigment</TableHead><TableHead>Indicates</TableHead><TableHead className="text-right">n</TableHead><TableHead className="text-right">Mean</TableHead><TableHead className="text-right">SD</TableHead><TableHead className="text-right">Min</TableHead><TableHead className="text-right">Max</TableHead></TableRow></TableHeader>
            <TableBody>{r.stats.map((s) => (
              <TableRow key={s.key} className="text-sm"><TableCell>{s.label}</TableCell><TableCell className="text-muted-foreground">{s.marker}</TableCell>
                {[s.n, s.mean, s.sd, s.min, s.max].map((v, i) => <TableCell key={i} className="text-right font-mono tabular">{i ? fmt(v, 3) : v}</TableCell>)}</TableRow>
            ))}</TableBody>
          </Table>
        </Panel>
      </>); })()}
    </div>
  );
}
