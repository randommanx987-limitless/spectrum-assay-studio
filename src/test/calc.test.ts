import { describe, expect, it } from "vitest";
import { hplcAssay, hplcCalibration } from "@/lib/calc/hplc";
import { correctVessel, dissolutionEfficiency, f2Similarity, meanDissolutionTime, type Profile } from "@/lib/calc/dissolution";
import { checkGrounding, buildEvidencePacket } from "@/lib/ai/guardrails";

describe("HPLC", () => {
  it("recovers an exact line and % label claim", () => {
    const cal = hplcCalibration([10, 20, 40].map((c, i) => ({ id: `s${i}`, concUgMl: c, area: 1000 * c + 50 })));
    expect(cal.slope).toBeCloseTo(1000);
    expect(cal.r2).toBeCloseTo(1);
    const a = hplcAssay(20050, cal, { labelClaimMg: 100, avgWeightMg: 200, weightTakenMg: 200, stockVolumeMl: 100, dilutionFactor: 50, potencyFactor: 1 });
    expect(a.concUgMl).toBeCloseTo(20);
    expect(a.pctLabelClaim).toBeCloseTo(100); // 20 µg/mL × 100 mL × 50 = 100 mg
  });
});

describe("Dissolution", () => {
  it("adds back drug removed by earlier samples", () => {
    const r = correctVessel([{ timeMin: 10, concUgMl: 50 }, { timeMin: 20, concUgMl: 100 }], { volumeMl: 900, sampleMl: 10, labelClaimMg: 100, replacement: "replaced" });
    expect(r[0]!.pct).toBeCloseTo(45);
    expect(r[1]!.pct).toBeCloseTo(90.5); // 0.1×900 + 10×0.05
  });
  it("DE of an instant 100% release over the anchor triangle", () => {
    expect(dissolutionEfficiency([10, 20], [100, 100])).toBeCloseTo(75);
    expect(meanDissolutionTime([10, 20], [100, 100])).toBeCloseTo(5);
  });
  it("f2 is 100 for identical profiles and refuses with too few units", () => {
    const p: Profile = { timeMin: [5, 10, 15, 30], meanPct: [30, 50, 70, 90], sdPct: [1, 1, 1, 1], cvPct: [2, 2, 2, 1], units: Array.from({ length: 12 }, () => [30, 50, 70, 90]) };
    expect(f2Similarity(p, p).f2).toBeCloseTo(100);
    expect(f2Similarity(p, p).valid).toBe(true);
    expect(f2Similarity({ ...p, units: p.units.slice(0, 6) }, p).valid).toBe(false);
  });
});

describe("AI grounding", () => {
  const packet = buildEvidencePacket([{ moduleId: "d", title: "Diss", dataset: "synthetic demo", updatedAt: "", items: [{ id: "F1", label: "f2", value: 62.4 }], flags: [] }]);
  it("accepts numbers from the evidence and rejects invented ones", () => {
    expect(checkGrounding("f2 is 62.4 [F1], above 50.", packet).ok).toBe(true);
    expect(checkGrounding("f2 is 71.3.", packet).ok).toBe(false);
    expect(checkGrounding("The batch is approved for release.", packet).ok).toBe(false);
  });
});

import { dissRateReport, parseThermal, pigmentReport, pk2Report, thermalReport, val } from "@/lib/calc/datasets";

describe("Reference datasets", () => {
  it("treats -8888 as missing", () => { expect(val("-8888")).toBeNaN(); expect(val("0.5")).toBe(0.5); });
  it("TGA: temperature at 5% loss and residue", () => {
    const rows = Array.from({ length: 101 }, (_, i) => ({ time: String(i), temperature: String(25 + i * 10), weight_mg: String(10 - i * 0.05), weight_pcnt: String(100 - i * 0.5), heat_flow: "1" }));
    const r = thermalReport(parseThermal(rows));
    expect(r.t5).toBeCloseTo(125); // 5% lost after 10 steps
    expect(r.residuePct).toBeCloseTo(50);
    expect(r.dtgPeak).toBeCloseTo(0.05);
  });
  it("pK2: RMSE of residuals", () => {
    const pts = [1, 2, 3].map((i) => ({ tempC: i * 10, salinity: 35, targetSp: 35, pK2: 9 + i / 10, pK2Model: 9, residual: i === 2 ? 0.02 : -0.02 }));
    expect(pk2Report(pts).rmse).toBeCloseTo(0.02);
  });
  it("Dissolution rates: group mean and slope vs saturation", () => {
    const pts = [0.5, 1, 2].map((a) => ({ organism: "Coral", species: "x", tempC: 10, aragSat: a, rate: 2 * a - 1 }));
    const g = dissRateReport(pts).groups[0]!;
    expect(g.slope).toBeCloseTo(2); expect(g.n).toBe(3);
  });
  it("Pigments: dominant marker per sample ignores missing", () => {
    const s = (fuco: number, zea: number) => ({ id: "a", station: "S", depthM: 0, date: "1", tacc: 1, values: { tot_chl_a: 1, fuco, zea, perid: NaN } });
    const r = pigmentReport([s(0.3, 0.1), s(0.1, 0.4), s(0.5, NaN)]);
    expect(r.dominance).toEqual([["Diatoms", 2], ["Cyanobacteria", 1]]);
  });
});
