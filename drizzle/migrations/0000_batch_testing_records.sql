CREATE TABLE public.lab_batches (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL DEFAULT auth.uid(),
 batch_code text NOT NULL CHECK (length(trim(batch_code)) > 0),
 kind text NOT NULL CHECK (kind IN ('batch','standard')),
 manufacturer text NOT NULL CHECK (length(trim(manufacturer)) > 0),
 product text NOT NULL CHECK (length(trim(product)) > 0),
 request_code text NOT NULL,
 received_at timestamptz NOT NULL,
 sample_ids text[] NOT NULL CHECK (cardinality(sample_ids) > 0),
 notes text NOT NULL DEFAULT '',
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE (user_id, batch_code)
);
GRANT SELECT, INSERT, UPDATE ON public.lab_batches TO authenticated;
GRANT ALL ON public.lab_batches TO service_role;
ALTER TABLE public.lab_batches ENABLE ROW LEVEL SECURITY;
CREATE POLICY batches_select ON public.lab_batches FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY batches_insert ON public.lab_batches FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY batches_update ON public.lab_batches FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE INDEX lab_batches_owner_time ON public.lab_batches(user_id, created_at DESC);
CREATE TABLE public.lab_results (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL DEFAULT auth.uid(),
 batch_id uuid NOT NULL REFERENCES public.lab_batches(id),
 sample_id text NOT NULL,
 technique text NOT NULL CHECK (technique IN ('hplc','dissolution','uv-vis','dsc')),
 method_code text NOT NULL CHECK (length(trim(method_code)) > 0),
 analyst text NOT NULL CHECK (length(trim(analyst)) > 0),
 tested_at timestamptz NOT NULL,
 evidence jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.lab_results TO authenticated;
GRANT ALL ON public.lab_results TO service_role;
ALTER TABLE public.lab_results ENABLE ROW LEVEL SECURITY;
CREATE POLICY results_select ON public.lab_results FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY results_insert ON public.lab_results FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()) AND EXISTS (SELECT 1 FROM public.lab_batches b WHERE b.id = batch_id AND b.user_id = (select auth.uid()) AND sample_id = ANY(b.sample_ids)));
CREATE INDEX lab_results_owner_time ON public.lab_results(user_id, created_at DESC);
CREATE INDEX lab_results_batch ON public.lab_results(batch_id);