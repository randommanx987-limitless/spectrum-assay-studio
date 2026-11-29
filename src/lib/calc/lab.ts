import { linearRegression, mean, rsdPct } from "./stats";
import type { EvidenceItem, ModuleEvidence } from "@/lib/analyses/types";

export interface UvStandard { concentration: number; absorbance: number }
export interface UvSample { id: string; absorbance: number }
export interface UvParams { dilution: number; nominalUgMl: number; wavelengthNm: number }

export function uvAssay(standards: UvStandard[], samples: UvSample[], p: UvParams) {
  if (standards.length < 3 || !samples.length) throw new Error("At least 3 standards and 1 sample are required.");
  if (standards.some((s) => !Number.isFinite(s.concentration) || s.concentration < 0 || !Number.isFinite(s.absorbance)) || samples.some((s) => !s.id.trim() || !Number.isFinite(s.absorbance))) throw new Error("All concentrations, absorbances and sample IDs must be valid.");
  if (![p.dilution, p.nominalUgMl, p.wavelengthNm].every((v) => Number.isFinite(v) && v > 0)) throw new Error("Dilution, nominal concentration and wavelength must be positive.");
  const calibration = linearRegression(standards.map((s) => s.concentration), standards.map((s) => s.absorbance));
  if (calibration.slope <= 0) throw new Error("Absorbance calibration must have a positive slope.");
  const low = Math.min(...standards.map((s) => s.concentration)), high = Math.max(...standards.map((s) => s.concentration));
  const results = samples.map((s) => {
    const measured = (s.absorbance - calibration.intercept) / calibration.slope;
    const original = measured * p.dilution;
    return { ...s, measured, original, assayPct: 100 * original / p.nominalUgMl, outsideRange: measured < low || measured > high };
  });
  return { calibration, results, meanAssay: mean(results.map((s) => s.assayPct)), rsd: rsdPct(results.map((s) => s.assayPct)),
    lod: 3.3 * calibration.residualSd / calibration.slope, loq: 10 * calibration.residualSd / calibration.slope };
}

export interface DscPoint { temperature: number; heatFlowMw: number }
export interface DscParams { startC: number; endC: number; massMg: number; rateCMin: number; direction: "up" | "down" }
/** Linear endpoint baseline; mW·°C × 60/(°C/min) / mg = J/g. No transition identity is inferred. */
export function dscIntegration(points: DscPoint[], p: DscParams) {
  if (![p.startC, p.endC, p.massMg, p.rateCMin].every(Number.isFinite) || p.endC <= p.startC || p.massMg <= 0 || p.rateCMin <= 0) throw new Error("Choose increasing integration bounds, positive mass and heating rate.");
  if (points.some((s) => !Number.isFinite(s.temperature) || !Number.isFinite(s.heatFlowMw))) throw new Error("Thermal measurements must be finite.");
  const sorted = [...points].sort((a, b) => a.temperature - b.temperature);
  for (let i = 1; i < sorted.length; i++) if (sorted[i]?.temperature === sorted[i - 1]?.temperature) throw new Error("Duplicate temperatures are not supported; use one heating scan.");
  const at = (t: number) => {
    const exact = sorted.find((s) => s.temperature === t); if (exact) return exact;
    for (let i = 1; i < sorted.length; i++) {
      const a = sorted[i - 1], b = sorted[i];
      if (a && b && a.temperature < t && b.temperature > t) return { temperature: t, heatFlowMw: a.heatFlowMw + (b.heatFlowMw - a.heatFlowMw) * (t - a.temperature) / (b.temperature - a.temperature) };
    }
    throw new Error("Integration bounds must lie within the imported temperature range.");
  };
  const a = at(p.startC), b = at(p.endC);
  const window = [a, ...sorted.filter((s) => s.temperature > p.startC && s.temperature < p.endC), b];
  if (window.length < 3) throw new Error("At least 3 points inside the integration window are required.");
  const curve = window.map((s) => {
    const baseline = a.heatFlowMw + (b.heatFlowMw - a.heatFlowMw) * (s.temperature - p.startC) / (p.endC - p.startC);
    return { ...s, baseline, corrected: s.heatFlowMw - baseline };
  });
  let integral = 0;
  for (let i = 1; i < curve.length; i++) {
    const prev = curve[i - 1], next = curve[i];
    if (prev && next) integral += (prev.corrected + next.corrected) * (next.temperature - prev.temperature) / 2;
  }
  const sign = p.direction === "up" ? 1 : -1;
  const first = curve[0];
  if (!first) throw new Error("No peak found.");
  const peak = curve.reduce((best, next) => sign * next.corrected > sign * best.corrected ? next : best, first);
  return { curve, peakC: peak.temperature, peakMw: peak.corrected, signedEnthalpyJg: integral * 60 / (p.rateCMin * p.massMg),
    enthalpyMagnitudeJg: Math.abs(integral * 60 / (p.rateCMin * p.massMg)), n: window.length };
}

export interface ComparableResult { id: string; product: string; technique: string; method: string; evidence: ModuleEvidence }
export interface ComparisonRow { label: string; unit: string; a: number; b: number; difference: number; relativePct: number | null }
/** Descriptive differences, not release limits or equivalence decisions. */
export function compareResults(a: ComparableResult, b: ComparableResult): { rows: ComparisonRow[]; error: string | null } {
  if (a.id === b.id) return { rows: [], error: "Select two different saved tests." };
  if (a.product.trim().toLowerCase() !== b.product.trim().toLowerCase()) return { rows: [], error: "Products must match." };
  if (a.technique !== b.technique || a.method.trim().toLowerCase() !== b.method.trim().toLowerCase()) return { rows: [], error: "Technique and method/version must match." };
  const rows = a.evidence.items.flatMap((x: EvidenceItem) => {
    const y = b.evidence.items.find((i) => i.id === x.id && i.label === x.label && (i.unit ?? "") === (x.unit ?? ""));
    if (typeof x.value !== "number" || !Number.isFinite(x.value) || !y || typeof y.value !== "number" || !Number.isFinite(y.value)) return [];
    return [{ label: x.label, unit: x.unit ?? "", a: x.value, b: y.value, difference: x.value - y.value, relativePct: y.value === 0 ? null : 100 * (x.value - y.value) / Math.abs(y.value) }];
  });
  return { rows, error: rows.length ? null : "No matching numeric metrics and units in these tests." };
}