/** Minimal CSV/TSV reader for instrument exports (header row required). */
export function parseTable(text: string): Record<string, string>[] {
  const lines = text.replace(/\r/g, "").split("\n").filter((l) => l.trim());
  if (lines.length < 2) return [];
  const first = lines[0]!;
  const sep = first.includes("\t") ? "\t" : first.split(";").length > first.split(",").length ? ";" : ",";
  const head = first.split(sep).map((h) => h.trim().toLowerCase().replace(/\s+/g, "_"));
  return lines.slice(1).map((l) => {
    const cells = l.split(sep);
    const row: Record<string, string> = {};
    head.forEach((h, i) => (row[h] = (cells[i] ?? "").trim().replace(/^"|"$/g, "")));
    return row;
  });
}

export const num = (v: string | undefined): number => {
  if (!v?.trim()) return NaN;
  const n = Number(v.trim().replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
};
