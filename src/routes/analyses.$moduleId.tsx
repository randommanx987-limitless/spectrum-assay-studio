import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { MODULES, getModule } from "@/lib/analyses/registry";
import { PageHeader, Panel } from "@/components/layout/kit";

export const Route = createFileRoute("/analyses/$moduleId")({
  loader: ({ params }) => {
    const m = getModule(params.moduleId);
    if (!m) throw notFound();
    return { id: m.id, name: m.name, description: m.description };
  },
  head: ({ loaderData }) => {
    const title = loaderData ? `${loaderData.name} · PharmaLab` : "Analysis · PharmaLab";
    const description = loaderData?.description ?? "Analysis module";
    return {
      meta: [
        { title }, { name: "description", content: description },
        { property: "og:title", content: title }, { property: "og:description", content: description },
        { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
        ...(loaderData ? [] : [{ name: "robots", content: "noindex" }]),
      ],
    };
  },
  component: ModulePage,
  notFoundComponent: () => (
    <div className="mx-auto max-w-xl py-20 text-center">
      <h1 className="text-xl font-semibold">Analysis not found</h1>
      <Link to="/" className="mt-4 inline-block text-sm text-primary underline">Back to overview</Link>
    </div>
  ),
  errorComponent: ({ error }) => <p className="p-8 text-sm text-destructive">{error instanceof Error ? error.message : "Something went wrong"}</p>,
});

function ModulePage() {
  const { moduleId } = Route.useParams();
  const m = MODULES.find((x) => x.id === moduleId);
  if (!m) return null;
  const Body = m.component;
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader eyebrow={m.category} title={m.name} description={m.description} />
      {Body ? <Body /> : (
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="Planned inputs"><ul className="list-disc space-y-1 pl-5 text-sm">{m.inputs.map((i) => <li key={i} className="font-mono text-xs">{i}</li>)}</ul></Panel>
          <Panel title="Planned outputs"><ul className="list-disc space-y-1 pl-5 text-sm">{m.outputs.map((i) => <li key={i}>{i}</li>)}</ul></Panel>
          <Panel title="Status" className="lg:col-span-2">
            <p className="text-sm text-muted-foreground">This module is registered and has its place in navigation and the AI assistant. Its calculations and screens are next on the roadmap.</p>
          </Panel>
        </div>
      )}
    </div>
  );
}
