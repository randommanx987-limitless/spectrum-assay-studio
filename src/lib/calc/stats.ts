/** Shared, dependency-free statistics used by every analysis module. */

export const mean = (xs: number[]): number =>
  xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN;

export const sd = (xs: number[]): number => {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1));
};

export const rsdPct = (xs: number[]): number => {
  const m = mean(xs);
  return m ? (100 * sd(xs)) / m : 0;
};

export const trapz = (t: number[], y: number[]): number => {
  let a = 0;
  for (let i = 1; i < t.length; i++) a += ((t[i]! - t[i - 1]!) * (y[i]! + y[i - 1]!)) / 2;
  return a;
};

export interface Regression {
  slope: number;
  intercept: number;
  r2: number;
  n: number;
  residualSd: number;
  residuals: number[];
}

/** Ordinary least squares y = slope * x + intercept. */
export function linearRegression(x: number[], y: number[]): Regression {
  if (x.length !== y.length || x.length < 2) throw new Error("Need at least two paired points");
  const n = x.length;
  const mx = mean(x);
  const my = mean(y);
  let sxx = 0, syy = 0, sxy = 0;
  for (let i = 0; i < n; i++) {
    sxx += (x[i]! - mx) ** 2;
    syy += (y[i]! - my) ** 2;
    sxy += (x[i]! - mx) * (y[i]! - my);
  }
  if (sxx === 0) throw new Error("Zero variance in x");
  const slope = sxy / sxx;
  const intercept = my - slope * mx;
  const residuals = y.map((v, i) => v - (slope * x[i]! + intercept));
  const ssr = residuals.reduce((a, r) => a + r * r, 0);
  const r2 = syy === 0 ? 1 : 1 - ssr / syy;
  const residualSd = n > 2 ? Math.sqrt(ssr / (n - 2)) : 0;
  return { slope, intercept, r2, n, residualSd, residuals };
}

export const round = (v: number, d = 2): number => {
  const f = 10 ** d;
  return Math.round(v * f) / f;
};
