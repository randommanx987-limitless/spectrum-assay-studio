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
