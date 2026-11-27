import { num } from "@/lib/csv";
import { linearRegression, mean, sd } from "./stats";

type Row = Record<string, string>;
/** Instrument/archive missing-value sentinels (-8888, -9999) and blanks become NaN. */
export const val = (s: string | undefined): number => {
  const n = num(s);
  return Number.isFinite(n) && n > -8000 ? n : NaN;
};
const finite = (xs: number[]) => xs.filter(Number.isFinite);
export function downsample<T>(xs: T[], max = 400): T[] {
  if (xs.length <= max) return xs;
  const step = xs.length / max;
  return Array.from({ length: max }, (_, i) => xs[Math.floor(i * step)]!);
}
export function pearson(x: number[], y: number[]): number {
  const p = x.map((v, i) => [v, y[i] ?? NaN] as const).filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b));
  if (p.length < 3) return NaN;
  const mx = mean(p.map((q) => q[0])), my = mean(p.map((q) => q[1]));
  let sxy = 0, sxx = 0, syy = 0;
  for (const [a, b] of p) { sxy += (a - mx) * (b - my); sxx += (a - mx) ** 2; syy += (b - my) ** 2; }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : NaN;
}

/* ---------------- Thermal (TGA with simultaneous heat flow) ---------------- */
export interface ThermalPoint { timeMin: number; tempC: number; weightMg: number; weightPct: number; heatFlow: number; dtg: number }
export function parseThermal(rows: Row[]): ThermalPoint[] {
  const pts = rows.map((r) => ({
    timeMin: val(r["time"]), tempC: val(r["temperature"]), weightMg: val(r["weight_mg"]),
    weightPct: val(r["weight_pcnt"]), heatFlow: val(r["heat_flow"]), dtg: NaN,
  })).filter((p) => Number.isFinite(p.tempC) && Number.isFinite(p.weightPct));
  // DTG = −d(weight %)/dT over a centred window, in %/°C
  const k = Math.max(2, Math.round(pts.length / 500));
  for (let i = k; i < pts.length - k; i++) {
    const a = pts[i - k]!, b = pts[i + k]!;
    const dT = b.tempC - a.tempC;
    if (dT > 0.2) pts[i]!.dtg = -(b.weightPct - a.weightPct) / dT;
  }
  return pts;
}
export interface ThermalReport {
  n: number; tempRange: [number, number]; initialMg: number; finalMg: number; residuePct: number; totalLossPct: number;
  t5: number | null; t10: number | null; t50: number | null; dtgPeakC: number | null; dtgPeak: number | null;
  hfMax: { tempC: number; value: number } | null; hfMin: { tempC: number; value: number } | null;
}
export function thermalReport(pts: ThermalPoint[]): ThermalReport {
  if (pts.length < 10) throw new Error("Need at least 10 thermal data points");
  const first = pts[0]!, last = pts[pts.length - 1]!;
  const at = (loss: number) => pts.find((p) => p.weightPct <= first.weightPct - loss)?.tempC ?? null;
  let dtgPeak: ThermalPoint | null = null, hfMax: ThermalPoint | null = null, hfMin: ThermalPoint | null = null;
  for (const p of pts) {
    if (Number.isFinite(p.dtg) && (!dtgPeak || p.dtg > dtgPeak.dtg)) dtgPeak = p;
    if (Number.isFinite(p.heatFlow) && p.tempC > first.tempC + 20) {
      if (!hfMax || p.heatFlow > hfMax.heatFlow) hfMax = p;
      if (!hfMin || p.heatFlow < hfMin.heatFlow) hfMin = p;
    }
  }
  const temps = pts.map((p) => p.tempC);
  return {
    n: pts.length, tempRange: [Math.min(...temps), Math.max(...temps)],
    initialMg: first.weightMg, finalMg: last.weightMg, residuePct: last.weightPct, totalLossPct: first.weightPct - last.weightPct,
    t5: at(5), t10: at(10), t50: at(50),
    dtgPeakC: dtgPeak?.tempC ?? null, dtgPeak: dtgPeak?.dtg ?? null,
    hfMax: hfMax ? { tempC: hfMax.tempC, value: hfMax.heatFlow } : null,
    hfMin: hfMin ? { tempC: hfMin.tempC, value: hfMin.heatFlow } : null,
  };
}

/* ---------------- UV–Vis spectrophotometric pK2 ---------------- */
export interface Pk2Point { tempC: number; salinity: number; targetSp: number; pK2: number; pK2Model: number; residual: number }
export function parsePk2(rows: Row[]): Pk2Point[] {
  return rows.map((r) => ({
    tempC: val(r["temperature"]), salinity: val(r["sp"]), targetSp: val(r["target_sp"]),
    pK2: val(r["pk2_experimental"]), pK2Model: val(r["pk2_with_parameterization"]), residual: val(r["pk2_residuals"]),
  })).filter((p) => Number.isFinite(p.tempC) && Number.isFinite(p.pK2));
}
export interface Pk2Group { targetSp: number; n: number; slope: number; intercept: number; r2: number }
/** pK2 = a + b·(1000/T[K]) per salinity group; residual stats of the published parameterization. */
export function pk2Report(pts: Pk2Point[]) {
  if (pts.length < 3) throw new Error("Need at least 3 pK2 points");
  const res = finite(pts.map((p) => p.residual));
  const x = pts.map((p) => 1000 / (p.tempC + 273.15));
  const overall = linearRegression(x, pts.map((p) => p.pK2));
  const groups: Pk2Group[] = [...new Set(pts.map((p) => p.targetSp))].sort((a, b) => a - b).flatMap((sp) => {
    const g = pts.filter((p) => p.targetSp === sp);
    if (g.length < 3) return [];
    try {
      const r = linearRegression(g.map((p) => 1000 / (p.tempC + 273.15)), g.map((p) => p.pK2));
      return [{ targetSp: sp, n: g.length, slope: r.slope, intercept: r.intercept, r2: r.r2 }];
    } catch { return []; }
  });
  return {
    n: pts.length, tempRange: [Math.min(...pts.map((p) => p.tempC)), Math.max(...pts.map((p) => p.tempC))] as [number, number],
    salinityRange: [Math.min(...pts.map((p) => p.salinity)), Math.max(...pts.map((p) => p.salinity))] as [number, number],
    pK2Range: [Math.min(...pts.map((p) => p.pK2)), Math.max(...pts.map((p) => p.pK2))] as [number, number],
    rmse: Math.sqrt(mean(res.map((r) => r * r))), meanResidual: mean(res), maxAbsResidual: Math.max(...res.map(Math.abs)),
    overall, groups,
  };
}

/* ---------------- Carbonate dissolution rate vs aragonite saturation ---------------- */
export interface DissRatePoint { organism: string; species: string; tempC: number; aragSat: number; rate: number }
export function parseDissRates(rows: Row[]): DissRatePoint[] {
  return rows.map((r) => ({
    organism: r["organism_type"] ?? "", species: r["scientific_name"] ?? "",
    tempC: val(r["temp"]), aragSat: val(r["arag_sat"]), rate: val(r["diss_rate"]),
  })).filter((p) => p.organism && Number.isFinite(p.aragSat) && Number.isFinite(p.rate));
}
export interface DissRateGroup { organism: string; species: string; tempC: number; n: number; meanRate: number; sdRate: number; slope: number | null; r2: number | null }
export function dissRateReport(pts: DissRatePoint[]) {
  if (!pts.length) throw new Error("No dissolution-rate rows");
  const keys = [...new Set(pts.map((p) => `${p.organism}|${p.tempC}`))];
  const groups: DissRateGroup[] = keys.map((k) => {
    const g = pts.filter((p) => `${p.organism}|${p.tempC}` === k);
    let slope: number | null = null, r2: number | null = null;
    try { if (g.length >= 3) { const r = linearRegression(g.map((p) => p.aragSat), g.map((p) => p.rate)); slope = r.slope; r2 = r.r2; } } catch { /* zero variance */ }
    return { organism: g[0]!.organism, species: g[0]!.species, tempC: g[0]!.tempC, n: g.length, meanRate: mean(g.map((p) => p.rate)), sdRate: sd(g.map((p) => p.rate)), slope, r2 };
  }).sort((a, b) => a.organism.localeCompare(b.organism) || a.tempC - b.tempC);
  const under = pts.filter((p) => p.aragSat < 1).map((p) => p.rate);
  const over = pts.filter((p) => p.aragSat >= 1).map((p) => p.rate);
  return {
    n: pts.length, organisms: new Set(pts.map((p) => p.organism)).size, temps: [...new Set(pts.map((p) => p.tempC))].sort((a, b) => a - b),
    meanUnder: mean(under), nUnder: under.length, meanOver: mean(over), nOver: over.length,
    rateVsArag: pearson(pts.map((p) => p.aragSat), pts.map((p) => p.rate)), groups,
  };
}

/* ---------------- HPLC phytoplankton pigments ---------------- */
export const PIGMENTS = [
  { key: "tot_chl_a", label: "Total chlorophyll a", marker: "All phytoplankton" },
  { key: "fuco", label: "Fucoxanthin", marker: "Diatoms" },
  { key: "perid", label: "Peridinin", marker: "Dinoflagellates" },
  { key: "zea", label: "Zeaxanthin", marker: "Cyanobacteria" },
  { key: "hex_fuco", label: "19′-Hex-fucoxanthin", marker: "Haptophytes" },
  { key: "but_fuco", label: "19′-But-fucoxanthin", marker: "Pelagophytes" },
  { key: "allo", label: "Alloxanthin", marker: "Cryptophytes" },
  { key: "tot_chl_b", label: "Total chlorophyll b", marker: "Green algae" },
] as const;
export interface PigmentSample { id: string; station: string; depthM: number; date: string; values: Record<string, number>; tacc: number }
export function parsePigments(rows: Row[]): PigmentSample[] {
  return rows.map((r) => ({
    id: r["hpl_id"] ?? "", station: r["station"] ?? "", depthM: val(r["depth"]), date: r["date"] ?? "",
    values: Object.fromEntries(PIGMENTS.map((p) => [p.key, val(r[p.key])])), tacc: val(r["tacc"]),
  })).filter((s) => s.id);
}
export function pigmentReport(samples: PigmentSample[]) {
  if (!samples.length) throw new Error("No pigment samples");
  const stats = PIGMENTS.map((p) => {
    const xs = finite(samples.map((s) => s.values[p.key] ?? NaN));
    return { ...p, n: xs.length, missing: samples.length - xs.length, mean: mean(xs), sd: sd(xs), min: Math.min(...xs), max: Math.max(...xs) };
  });
  const markers = PIGMENTS.slice(1);
  const dominance: Record<string, number> = {};
  for (const s of samples) {
    let best: string | null = null, bv = 0;
    for (const m of markers) { const v = s.values[m.key] ?? NaN; if (Number.isFinite(v) && v > bv) { bv = v; best = m.marker; } }
    if (best) dominance[best] = (dominance[best] ?? 0) + 1;
  }
  const stations = [...new Set(samples.map((s) => s.station))].map((st) => {
    const xs = finite(samples.filter((s) => s.station === st).map((s) => s.values["tot_chl_a"] ?? NaN));
    return { station: st, n: xs.length, meanChlA: mean(xs) };
  }).filter((s) => s.n).sort((a, b) => b.meanChlA - a.meanChlA);
  const depths = finite(samples.map((s) => s.depthM));
  const dates = samples.map((s) => s.date).filter(Boolean).sort();
  return {
    n: samples.length, stationCount: stations.length, depthRange: [Math.min(...depths), Math.max(...depths)] as [number, number],
    dateRange: [dates[0] ?? "", dates[dates.length - 1] ?? ""] as [string, string],
    stats, dominance: Object.entries(dominance).sort((a, b) => b[1] - a[1]), stations,
    chlVsTacc: pearson(samples.map((s) => s.values["tot_chl_a"] ?? NaN), samples.map((s) => s.tacc)),
  };
}
