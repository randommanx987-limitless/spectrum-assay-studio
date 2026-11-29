import { z } from "zod";
import type { Tables } from "@/integrations/supabase/types";

const text = z.string().trim().min(1).max(200);
export const batchInput = z.object({
  batch_code: text, kind: z.enum(["batch", "standard"]), manufacturer: text, product: text,
  request_code: text, received_at: z.string().datetime({ offset: true }),
  sample_ids: z.array(text).min(1).max(100), notes: z.string().max(5000),
}).refine((b) => new Set(b.sample_ids).size === b.sample_ids.length, "Sample IDs must be unique.");
export const evidenceSchema = z.object({
  moduleId: z.enum(["hplc", "dissolution", "uv-vis", "dsc"]), title: text,
  updatedAt: z.string().datetime({ offset: true }), dataset: z.enum(["imported file", "manual measurements"]),
  items: z.array(z.object({ id: text, label: text, value: z.union([z.number().finite(), z.string().max(2000), z.boolean(), z.null()]), unit: z.string().max(100).optional() })).min(1).max(200),
  flags: z.array(z.string().max(1000)).max(100), inputs: z.record(z.string(), z.unknown()).optional(),
});
export const resultInput = z.object({ batch_id: z.string().uuid(), sample_id: text, method_code: text, analyst: text,
  tested_at: z.string().datetime({ offset: true }), evidence: evidenceSchema });
export type BatchRow = Tables<"lab_batches">;
export type ResultRow = Tables<"lab_results">;
export const localTimestamp = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};