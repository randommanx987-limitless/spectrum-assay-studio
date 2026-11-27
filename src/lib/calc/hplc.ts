import { linearRegression, mean, rsdPct, type Regression } from "./stats";

export interface Standard { id: string; concUgMl: number; area: number }
export interface Calibration extends Regression {
  rangeUgMl: [number, number];
  lodUgMl: number;
  loqUgMl: number;
}

/** Calibration from standards. LOD/LOQ per ICH Q2: 3.3σ/S and 10σ/S, σ = residual SD (provisional). */
export function hplcCalibration(stds: Standard[]): Calibration {
  if (stds.length < 2) throw new Error("Need at least two standards");
  const x = stds.map((s) => s.concUgMl);
  const reg = linearRegression(x, stds.map((s) => s.area));
  if (reg.slope === 0) throw new Error("Zero slope");
  return {
    ...reg,
    rangeUgMl: [Math.min(...x), Math.max(...x)],
    lodUgMl: (3.3 * reg.residualSd) / reg.slope,
    loqUgMl: (10 * reg.residualSd) / reg.slope,
  };
}

export interface AssayParams {
  labelClaimMg: number;
  avgWeightMg: number;
  weightTakenMg: number;
  stockVolumeMl: number;
  dilutionFactor: number;
  potencyFactor: number;
}

export interface AssayResult {
  concUgMl: number;
  amountMg: number;
  pctLabelClaim: number;
  flags: string[];
}

/** Back-calculates concentration and % label claim for one injection. */
export function hplcAssay(area: number, cal: Calibration, p: AssayParams): AssayResult {
  if (p.weightTakenMg <= 0 || p.labelClaimMg <= 0 || p.dilutionFactor <= 0)
    throw new Error("Invalid assay parameters");
  const concUgMl = (area - cal.intercept) / cal.slope;
  const amountMg =
    (concUgMl / 1000) * p.stockVolumeMl * p.dilutionFactor * (p.avgWeightMg / p.weightTakenMg) * p.potencyFactor;
  const flags: string[] = [];
  if (concUgMl < cal.rangeUgMl[0] || concUgMl > cal.rangeUgMl[1]) flags.push("Outside calibration range");
  return { concUgMl, amountMg, pctLabelClaim: (100 * amountMg) / p.labelClaimMg, flags };
}

/** Replicate-injection precision summary (system suitability style). */
export function replicateSummary(values: number[]) {
  return { n: values.length, mean: mean(values), rsdPct: rsdPct(values) };
}
