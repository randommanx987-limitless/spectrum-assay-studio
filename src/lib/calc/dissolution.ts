import { linearRegression, mean, sd, trapz } from "./stats";

export interface DissPoint { timeMin: number; concUgMl: number }
export type Vessels = Record<string, DissPoint[]>;
export type Replacement = "replaced" | "not_replaced";
export interface DissParams { volumeMl: number; sampleMl: number; labelClaimMg: number; replacement: Replacement }

/** Sampling-corrected cumulative % released for one vessel. */
export function correctVessel(points: DissPoint[], p: DissParams): { timeMin: number; pct: number }[] {
  if (p.labelClaimMg <= 0 || p.volumeMl <= 0 || p.sampleMl < 0) throw new Error("Invalid dissolution parameters");
  const pts = [...points].sort((a, b) => a.timeMin - b.timeMin);
  const prev: number[] = [];
  return pts.map((pt, i) => {
    const c = pt.concUgMl / 1000; // mg/mL
    const vol = p.replacement === "not_replaced" ? p.volumeMl - i * p.sampleMl : p.volumeMl;
    if (vol <= 0) throw new Error("Non-positive vessel volume");
    const removed = p.sampleMl * prev.reduce((a, b) => a + b, 0);
    prev.push(c);
    return { timeMin: pt.timeMin, pct: (100 * (c * vol + removed)) / p.labelClaimMg };
  });
}

export interface Profile { timeMin: number[]; meanPct: number[]; sdPct: number[]; cvPct: number[]; units: number[][] }

export function correctAll(vessels: Vessels, p: DissParams): Profile {
  const rows = Object.values(vessels).map((v) => correctVessel(v, p));
  if (!rows.length) throw new Error("No vessels");
  const timeMin = rows[0]!.map((r) => r.timeMin);
  for (const r of rows)
    if (r.length !== timeMin.length || r.some((x, i) => x.timeMin !== timeMin[i]))
      throw new Error("Vessel time grids differ");
  const cols = timeMin.map((_, i) => rows.map((r) => r[i]!.pct));
  const meanPct = cols.map(mean);
  const sdPct = cols.map(sd);
  return { timeMin, meanPct, sdPct, cvPct: sdPct.map((s, i) => (meanPct[i] ? (100 * s) / meanPct[i]! : 0)), units: rows.map((r) => r.map((x) => x.pct)) };
}

const anchor = (t: number[], y: number[]) => (t[0] !== 0 ? [[0, ...t], [0, ...y]] : [t, y]) as [number[], number[]];

/** Dissolution efficiency (%) with origin anchor. */
export function dissolutionEfficiency(t: number[], y: number[]): number {
  const [tt, yy] = anchor(t, y);
  const end = tt[tt.length - 1] ?? 0;
  if (tt.length < 2 || end <= 0) throw new Error("Need at least two points");
  return trapz(tt, yy) / end;
}

/** Mean dissolution time (min), statistical-moment method. */
export function meanDissolutionTime(t: number[], y: number[]): number {
  const [tt, yy] = anchor(t, y);
  let num = 0, den = 0;
  for (let i = 1; i < tt.length; i++) {
    const dm = yy[i]! - yy[i - 1]!;
    num += ((tt[i]! + tt[i - 1]!) / 2) * dm;
    den += dm;
  }
  return den ? num / den : NaN;
}

/** Time to reach a % released by linear interpolation; null when never reached. */
export function timeToPct(t: number[], y: number[], target: number): number | null {
  const [tt, yy] = anchor(t, y);
  for (let i = 1; i < tt.length; i++) {
    const y0 = yy[i - 1]!, y1 = yy[i]!;
    if (y0 <= target && y1 >= target) return y1 === y0 ? tt[i]! : tt[i - 1]! + ((target - y0) * (tt[i]! - tt[i - 1]!)) / (y1 - y0);
  }
  return null;
}

export interface KineticFit { model: string; equation: string; k: number; r2: number; n?: number; points: number }

/** Linearised release-kinetics fits. */
export function kineticFits(t: number[], y: number[]): KineticFit[] {
  const pairs = t.map((ti, i) => [ti, y[i]!] as const).filter(([ti]) => ti > 0);
  const out: KineticFit[] = [];
  const add = (model: string, equation: string, xs: number[], ys: number[], kMap: (s: number, b: number) => number, extra?: (s: number) => Partial<KineticFit>) => {
    if (xs.length < 3) return;
    const r = linearRegression(xs, ys);
    out.push({ model, equation, k: kMap(r.slope, r.intercept), r2: r.r2, points: xs.length, ...extra?.(r.slope) });
  };
  add("Zero order", "Q = k₀·t", pairs.map((p) => p[0]), pairs.map((p) => p[1]), (s) => s);
  const fo = pairs.filter((p) => p[1] < 100);
  add("First order", "ln(100−Q) = ln100 − k₁·t", fo.map((p) => p[0]), fo.map((p) => Math.log(100 - p[1])), (s) => -s);
  add("Higuchi", "Q = k_H·√t", pairs.map((p) => Math.sqrt(p[0])), pairs.map((p) => p[1]), (s) => s);
  const kp = pairs.filter((p) => p[1] > 0 && p[1] <= 60);
  add("Korsmeyer–Peppas", "Q = k·tⁿ (Q ≤ 60%)", kp.map((p) => Math.log10(p[0])), kp.map((p) => Math.log10(p[1])), (_s, b) => 10 ** b, (s) => ({ n: s }));
  add("Hixson–Crowell", "∛100 − ∛(100−Q) = k·t", fo.map((p) => p[0]), fo.map((p) => Math.cbrt(100) - Math.cbrt(100 - p[1])), (s) => s);
  return out.sort((a, b) => b.r2 - a.r2);
}

export interface F2Result { f2: number | null; valid: boolean; gates: string[]; timesUsed: number[] }

/**
 * Similarity factor f2 with provisional regulatory gates:
 * ≥12 units each, same time grid, ≤1 point above 85% in both, CV ≤20% early (≤10 min) and ≤10% later.
 */
export function f2Similarity(ref: Profile, test: Profile, opts = { minUnits: 12, highPct: 85 }): F2Result {
  const gates: string[] = [];
  if (ref.units.length < opts.minUnits || test.units.length < opts.minUnits) gates.push(`Fewer than ${opts.minUnits} units per batch`);
  if (ref.timeMin.join() !== test.timeMin.join()) gates.push("Time points differ between batches");
  const idx: number[] = [];
  let highSeen = false;
  ref.timeMin.forEach((tm, i) => {
    if (tm <= 0 || highSeen) return;
    idx.push(i);
    if ((ref.meanPct[i] ?? 0) > opts.highPct && (test.meanPct[i] ?? 0) > opts.highPct) highSeen = true;
  });
  if (idx.length < 3) gates.push("Fewer than 3 usable time points");
  for (const p of [ref, test])
    idx.forEach((i) => {
      const lim = (p.timeMin[i] ?? 0) <= 10 ? 20 : 10;
      if ((p.cvPct[i] ?? 0) > lim) gates.push(`CV above ${lim}% at ${p.timeMin[i]} min`);
    });
  const timesUsed = idx.map((i) => ref.timeMin[i]!);
  if (idx.length === 0) return { f2: null, valid: false, gates, timesUsed };
  const msd = idx.reduce((a, i) => a + ((ref.meanPct[i] ?? 0) - (test.meanPct[i] ?? 0)) ** 2, 0) / idx.length;
  const f2 = 50 * Math.log10(100 / Math.sqrt(1 + msd));
  return { f2, valid: gates.length === 0, gates: [...new Set(gates)], timesUsed };
}

/** USP <711> stage S1: every unit ≥ Q + 5%. */
export function stageS1(unitValues: number[], qPct: number) {
  const pass = unitValues.length > 0 && unitValues.every((v) => v >= qPct + 5);
  return { pass, min: Math.min(...unitValues), limit: qPct + 5 };
}
