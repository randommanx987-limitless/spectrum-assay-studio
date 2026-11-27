import { Upload } from "lucide-react";
import { useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export function PageHeader({ eyebrow, title, description, actions }: { eyebrow?: string; title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-8 grid gap-4 sm:flex sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-primary">{eyebrow}</p>}
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ title, subtitle, children, className, right }: { title?: string | undefined; subtitle?: string | undefined; children: ReactNode; className?: string; right?: ReactNode }) {
  return (
    <section className={cn("rounded-lg border bg-card shadow-card", className)}>
      {title && (
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b px-5 py-3.5">
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold">{title}</h2>
            {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
          </div>
          {right}
        </div>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}

export function Metric({ label, value, unit, tone = "default", hint }: { label: string; value: string; unit?: string; tone?: "default" | "good" | "bad" | "warn"; hint?: string }) {
  const toneCls = { default: "text-foreground", good: "text-success", bad: "text-destructive", warn: "text-warning-foreground" }[tone];
  return (
    <div className="rounded-lg border bg-card px-4 py-3 shadow-card">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn("mt-1 font-mono text-xl font-medium tabular", toneCls)}>
        {value}
        {unit && <span className="ml-1 text-xs font-normal text-muted-foreground">{unit}</span>}
      </p>
      {hint && <p className="mt-0.5 text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function StatusPill({ ok, children }: { ok: boolean | "warn"; children: ReactNode }) {
  const cls = ok === "warn" ? "bg-warning/20 text-warning-foreground" : ok ? "bg-success/12 text-success" : "bg-destructive/10 text-destructive";
  return <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium", cls)}>{children}</span>;
}

export function ImportButton({ onText, label = "Import file" }: { onText: (text: string, name: string) => void; label?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <input ref={ref} type="file" accept=".csv,.tsv,.txt" className="hidden" onChange={async (e) => {
        const f = e.target.files?.[0];
        if (f) onText(await f.text(), f.name);
        e.target.value = "";
      }} />
      <button onClick={() => ref.current?.click()} className="inline-flex items-center gap-2 rounded-md border bg-card px-3 py-2 text-sm font-medium hover:bg-muted">
        <Upload className="size-4" /> {label}
      </button>
    </>
  );
}

export const fmt = (v: number | null | undefined, d = 2) => (v == null || !Number.isFinite(v) ? "—" : v.toFixed(d));
