import { useEffect, useMemo, useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Metric, Panel, fmt } from "@/components/layout/kit";
import { downsample, parseThermal, thermalReport } from "@/lib/calc/datasets";
import { useEvidence } from "@/lib/analyses/evidence-store";
import type { ModuleEvidence } from "@/lib/analyses/types";
import asset from "@/assets/datasets/DSC_v1_tga.csv.asset.json";
import { Loading, ReportBar, axis, tooltipStyle, useDataset } from "./report-kit";

export default function DscModule() {
  const ds = useDataset(asset.url, "DSC_v1_tga.csv");
  const { publish } = useEvidence();
  const [ev, setEv] = useState<ModuleEvidence | null>(null);
  const res = useMemo(() => {
    if (!ds.rows) return null;
    try { const pts = parseThermal(ds.rows); return { pts, r: thermalReport(pts), chart: downsample(pts, 500), error: null }; }
    catch (e) { return { pts: [], r: null, chart: [], error: e instanceof Error ? e.message : "Calculation failed" }; }
  }, [ds.rows]);
  useEffect(() => {
    const r = res?.r; if (!r) return;
    const e: ModuleEvidence = {
      moduleId: "dsc-dataset", title: "Thermal analysis (TGA/DSC)", dataset: ds.source, updatedAt: new Date().toISOString(),
      items: [
        { id: "T1", label: "Temperature range start", value: +r.tempRange[0].toFixed(1), unit: "°C" },
        { id: "T2", label: "Temperature range end", value: +r.tempRange[1].toFixed(1), unit: "°C" },
        { id: "T3", label: "Initial mass", value: +r.initialMg.toFixed(3), unit: "mg" },
        { id: "T4", label: "Total mass loss", value: +r.totalLossPct.toFixed(2), unit: "%" },
        { id: "T5", label: "Residue at end", value: +r.residuePct.toFixed(2), unit: "%" },
        { id: "T6", label: "Temperature at 5% mass loss", value: r.t5 == null ? null : +r.t5.toFixed(1), unit: "°C" },
        { id: "T7", label: "Temperature at 10% mass loss", value: r.t10 == null ? null : +r.t10.toFixed(1), unit: "°C" },
        { id: "T8", label: "Max DTG peak temperature", value: r.dtgPeakC == null ? null : +r.dtgPeakC.toFixed(1), unit: "°C" },
        { id: "T9", label: "Max DTG rate", value: r.dtgPeak == null ? null : +r.dtgPeak.toFixed(4), unit: "%/°C" },
        { id: "T10", label: "Heat-flow minimum temperature", value: r.hfMin ? +r.hfMin.tempC.toFixed(1) : null, unit: "°C" },
      ],
      flags: r.t50 == null ? ["Less than 50% mass lost — T50 not reached"] : [],
    };
    setEv(e); publish(e);
  }, [res, ds.source, publish]);

  return (
    <div className="flex flex-col gap-6">
      <ReportBar fileName={ds.name} source={ds.source} columns="Time, Temperature, Weight_mg, Weight_pcnt, Heat_Flow" onImport={ds.importText} evidence={ev} />
      {!res ? <Loading error={ds.error} /> : res.error || !res.r ? <Loading error={res.error} /> : (() => { const r = res.r; return (<>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Metric label="Total mass loss" value={fmt(r.totalLossPct, 2)} unit="%" hint={`${fmt(r.initialMg, 2)} → ${fmt(r.finalMg, 2)} mg`} />
          <Metric label="T at 5% / 10% loss" value={`${fmt(r.t5, 0)} / ${fmt(r.t10, 0)}`} unit="°C" hint="Onset of decomposition" />
          <Metric label="Max DTG peak" value={fmt(r.dtgPeakC, 1)} unit="°C" hint={`${fmt(r.dtgPeak, 3)} %/°C`} />
          <Metric label="Residue" value={fmt(r.residuePct, 1)} unit="%" hint={`at ${fmt(r.tempRange[1], 0)} °C`} />
        </div>
        <div className="grid gap-6 xl:grid-cols-2">
          <Panel title="Thermogravimetric curve" subtitle="Mass % and derivative (DTG) vs temperature">
            <div className="h-72"><ResponsiveContainer><LineChart data={res.chart} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis type="number" dataKey="tempC" unit=" °C" domain={["dataMin", "dataMax"]} {...axis} tickFormatter={(v: number) => v.toFixed(0)} />
              <YAxis yAxisId="w" domain={["auto", "auto"]} unit="%" {...axis} />
              <YAxis yAxisId="d" orientation="right" {...axis} tickFormatter={(v: number) => v.toFixed(2)} />
              <Tooltip {...tooltipStyle} formatter={(v: number) => v.toFixed(3)} labelFormatter={(l: number) => `${l.toFixed(1)} °C`} />
              <Line yAxisId="w" name="Mass %" dataKey="weightPct" stroke="var(--chart-1)" dot={false} strokeWidth={2} isAnimationActive={false} />
              <Line yAxisId="d" name="DTG %/°C" dataKey="dtg" stroke="var(--chart-2)" dot={false} strokeWidth={1.5} isAnimationActive={false} connectNulls />
            </LineChart></ResponsiveContainer></div>
          </Panel>
          <Panel title="Heat flow" subtitle="Simultaneous DSC signal, as exported by the instrument">
            <div className="h-72"><ResponsiveContainer><LineChart data={res.chart} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis type="number" dataKey="tempC" unit=" °C" domain={["dataMin", "dataMax"]} {...axis} tickFormatter={(v: number) => v.toFixed(0)} />
              <YAxis domain={["auto", "auto"]} {...axis} />
              <Tooltip {...tooltipStyle} formatter={(v: number) => v.toFixed(3)} labelFormatter={(l: number) => `${l.toFixed(1)} °C`} />
              <Line name="Heat flow" dataKey="heatFlow" stroke="var(--chart-3)" dot={false} strokeWidth={2} isAnimationActive={false} />
            </LineChart></ResponsiveContainer></div>
            <p className="mt-3 text-xs text-muted-foreground">Max {fmt(r.hfMax?.value, 2)} at {fmt(r.hfMax?.tempC, 1)} °C · min {fmt(r.hfMin?.value, 2)} at {fmt(r.hfMin?.tempC, 1)} °C (first 20 °C excluded)</p>
          </Panel>
        </div>
        <Panel title="Summary" subtitle={`${r.n.toLocaleString()} data points, ${fmt(r.tempRange[0], 0)}–${fmt(r.tempRange[1], 0)} °C`}>
          <p className="text-sm leading-relaxed">The sample lost <b>{fmt(r.totalLossPct, 2)}%</b> of its mass. 5% loss was reached at <b>{fmt(r.t5, 1)} °C</b>{r.t50 != null ? <>, 50% at <b>{fmt(r.t50, 1)} °C</b></> : <> and 50% loss was not reached</>}. The fastest mass loss occurred at <b>{fmt(r.dtgPeakC, 1)} °C</b>, leaving <b>{fmt(r.residuePct, 1)}%</b> residue.</p>
        </Panel>
      </>); })()}
    </div>
  );
}
