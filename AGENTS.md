<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Architecture
- Analytical techniques are plugins: one entry in `src/lib/analyses/registry.ts` (+ a component in `src/components/analyses/`). Navigation, the `/analyses/$moduleId` page and the assistant pick them up — never add a per-technique route. Why: adding UV–Vis/FTIR/DSC must be one-file work.
- Pure calculations live in `src/lib/calc/*.ts` with tests in `src/test/calc.test.ts`; components never compute inline. Why: calculations must be verifiable.
- Modules publish verified results via `useEvidence().publish()`; the AI only sees that evidence packet. Why: the model narrates, never computes.
- AI uses any OpenAI-compatible `/chat/completions` server (Ollama, LM Studio, llama.cpp, vLLM, TGI, HF). Browser mode calls the user's local server directly (deployed servers cannot reach localhost); hosted mode proxies via `serverChat` using secrets AI_BASE_URL / AI_MODEL / AI_API_KEY.
- Every model answer passes `checkGrounding` (numbers must exist in evidence, forbidden regulatory claims blocked) with one repair retry, else the deterministic summary.
- Bundled reference datasets are CDN asset pointers in `src/assets/datasets/`, loaded via `useDataset` in `report-kit.tsx` and replaceable by user import. Why: keep large CSVs out of the bundle.
- Thresholds (f2 gates, LOD/LOQ basis, S1) are provisional and must be human-verified against official texts.
