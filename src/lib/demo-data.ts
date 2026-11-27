import type { Standard } from "./calc/hplc";
import type { Vessels } from "./calc/dissolution";

/** Synthetic demonstration data — never experimental results. */
export const DEMO_STANDARDS: Standard[] = [
  { id: "STD-1", concUgMl: 10, area: 254120 },
  { id: "STD-2", concUgMl: 25, area: 637880 },
  { id: "STD-3", concUgMl: 50, area: 1271940 },
  { id: "STD-4", concUgMl: 75, area: 1904310 },
  { id: "STD-5", concUgMl: 100, area: 2543800 },
];

export const DEMO_SAMPLE_AREAS = [1259870, 1263420, 1256110, 1261990, 1258460, 1262730];

export const DISS_TIMES = [5, 10, 15, 20, 30, 45, 60];

function lcg(seed: number) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296) - 0.5;
}

/** 12-vessel Weibull release profile expressed as measured concentration (µg/mL in 900 mL). */
export function demoVessels(scale: number, beta: number, seed: number, n = 12): Vessels {
  const rnd = lcg(seed);
  const out: Vessels = {};
  for (let v = 1; v <= n; v++) {
    const spread = 1 + rnd() * 0.06;
    out[`V${v}`] = DISS_TIMES.map((t) => {
      const pct = 100 * (1 - Math.exp(-((t / scale) ** beta))) * spread + rnd() * 1.2;
      return { timeMin: t, concUgMl: Math.max(0, ((pct / 100) * 100 * 1000) / 900) };
    });
  }
  return out;
}
