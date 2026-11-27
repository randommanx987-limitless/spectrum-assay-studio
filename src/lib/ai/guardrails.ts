import type { ModuleEvidence } from "@/lib/analyses/types";

/** The model narrates verified evidence only; it never computes. */
export const SYSTEM_PROMPT = [
  "You are PharmaLab Assistant, interpreting verified pharmaceutical laboratory results.",
  "Rules: never perform arithmetic; never state a number that is not in the evidence packet;",
  "cite evidence IDs like [E3]; if f2 is not valid say so and list the failed gates;",
  "never assign a BCS class, claim bioequivalence, assert IVIVC, make clinical claims or recommend batch release;",
  "say clearly when the data is insufficient. Answer concisely in plain prose.",
].join(" ");

export const FORBIDDEN: RegExp[] = [
  /\bBCS\s+class\s+(is\s+)?[IV]+\b/i,
  /\bbioequivalen(t|ce)\s+(is\s+)?(shown|demonstrated|established|confirmed)/i,
  /\bis\s+bioequivalent\b/i,
  /\bIVIVC\s+(is\s+)?(established|proven|confirmed)\b/i,
  /\bclinically\s+(equivalent|superior)\b/i,
  /\bapproved?\s+for\s+(batch\s+)?release\b/i,
];

export function buildEvidencePacket(all: ModuleEvidence[]) {
  return {
    evidence: all.flatMap((m) =>
      m.items.map((i) => ({ id: i.id, module: m.title, dataset: m.dataset, label: i.label, value: i.value, unit: i.unit })),
    ),
    flags: all.flatMap((m) => m.flags.map((f) => `${m.title}: ${f}`)),
    limits: { ai_may_compute: false, requires_experimental_confirmation: true },
  };
}

const NUMBER = /(?<![\w.])-?\d+(?:[.,]\d+)?/g;

/** Every number in the answer must match an evidence value (to display precision) or a regulatory constant. */
export function checkGrounding(answer: string, packet: ReturnType<typeof buildEvidencePacket>) {
  const allowed: number[] = [50, 85, 60, 12, 10, 20, 100, 5];
  const walk = (v: unknown) => {
    if (typeof v === "number") allowed.push(v);
    else if (typeof v === "string") for (const m of v.match(NUMBER) ?? []) allowed.push(Number(m.replace(",", ".")));
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  walk(packet);
  const cleaned = answer.replace(/\[?E\d+\]?/g, "").replace(/\b[A-Za-z]+[-_]\d+\b/g, "").replace(/\bt\d{2}\b/g, "");
  const unknown: string[] = [];
  for (const m of cleaned.match(NUMBER) ?? []) {
    const n = Number(m.replace(",", "."));
    const dec = (m.split(/[.,]/)[1] ?? "").length;
    const tol = 0.5 * 10 ** -dec + 1e-9;
    if (!allowed.some((a) => Math.abs(a - n) <= tol)) unknown.push(m);
  }
  const forbidden = FORBIDDEN.filter((r) => r.test(answer)).map((r) => r.source);
  return { ok: unknown.length === 0 && forbidden.length === 0, unknownNumbers: [...new Set(unknown)], forbidden };
}

/** Deterministic summary used when AI is off or an answer fails the checks. */
export function fallbackSummary(all: ModuleEvidence[]): string {
  if (!all.length) return "No verified results yet. Open an analysis module and run a calculation first.";
  return all
    .map((m) => `${m.title} (${m.dataset}): ` + m.items.map((i) => `${i.label} ${i.value ?? "n/a"}${i.unit ? " " + i.unit : ""} [${i.id}]`).join("; ") + (m.flags.length ? `. Flags: ${m.flags.join("; ")}.` : "."))
    .join("\n\n");
}
