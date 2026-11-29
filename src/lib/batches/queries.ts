import { queryOptions } from "@tanstack/react-query";
import { listBatches, getBatch, comparisonRecords } from "./batches.functions";
export const batchesQuery = (page = 0) => queryOptions({ queryKey: ["batches", page], queryFn: () => listBatches({ data: { page } }) });
export const batchQuery = (id: string) => queryOptions({ queryKey: ["batch", id], queryFn: () => getBatch({ data: { id } }) });
export const comparisonQuery = (page = 0) => queryOptions({ queryKey: ["comparison", page], queryFn: () => comparisonRecords({ data: { page } }) });