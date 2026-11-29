import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { batchInput, resultInput } from "./schema";
import type { Json } from "@/integrations/supabase/types";
import { z } from "zod";

export const listBatches = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ page: z.number().int().min(0) }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: rows, error, count } = await context.supabase.from("lab_batches").select("*", { count: "exact" })
      .order("created_at", { ascending: false }).range(data.page * 30, data.page * 30 + 29);
    if (error) throw new Error(error.message);
    return { rows: rows ?? [], count: count ?? 0 };
  });
export const createBatch = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => batchInput.parse(input))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase.from("lab_batches").insert({ ...data, user_id: context.userId }).select().single();
    if (error) throw new Error(error.code === "23505" ? "That batch or standard ID already exists." : error.message);
    return row;
  });
export const getBatch = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: batch, error } = await context.supabase.from("lab_batches").select("*").eq("id", data.id).single();
    if (error || !batch) throw new Error("Batch not found or access denied.");
    const { data: results, error: re } = await context.supabase.from("lab_results").select("*").eq("batch_id", data.id).order("tested_at", { ascending: false }).limit(200);
    if (re) throw new Error(re.message);
    return { batch, results: results ?? [] };
  });
export const saveResult = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => resultInput.parse(input))
  .handler(async ({ data, context }) => {
    const { data: batch, error: be } = await context.supabase.from("lab_batches").select("sample_ids, received_at").eq("id", data.batch_id).single();
    if (be || !batch || !batch.sample_ids.includes(data.sample_id)) throw new Error("The sample must belong to this batch.");
    if (new Date(data.tested_at) < new Date(batch.received_at)) throw new Error("Testing time cannot be before receipt time.");
    if (JSON.stringify(data.evidence).length > 2000000) throw new Error("Test data is too large to save.");
    const { evidence, ...rest } = data;
    const { data: row, error } = await context.supabase.from("lab_results").insert({ ...rest, user_id: context.userId,
      technique: evidence.moduleId, evidence: JSON.parse(JSON.stringify(evidence)) as Json }).select().single();
    if (error) throw new Error(error.message);
    return row;
  });
export const comparisonRecords = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ page: z.number().int().min(0) }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: rows, error, count } = await context.supabase.from("lab_results")
      .select("*, lab_batches!inner(batch_code, kind, product, manufacturer)", { count: "exact" })
      .order("created_at", { ascending: false }).range(data.page * 100, data.page * 100 + 99);
    if (error) throw new Error(error.message);
    return { rows: rows ?? [], count: count ?? 0 };
  });