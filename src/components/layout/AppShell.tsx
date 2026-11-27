import { Link } from "@tanstack/react-router";
import { Bot, FlaskRound, LayoutDashboard, Menu, PlugZap } from "lucide-react";
import { useState, type ReactNode } from "react";
import { MODULES } from "@/lib/analyses/registry";
import { cn } from "@/lib/utils";

const navItem = "flex items-center gap-3 rounded-md px-3 py-2 text-sm text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground";
const active = { className: "bg-sidebar-accent text-sidebar-accent-foreground font-medium" };

function Nav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav className="flex flex-1 flex-col gap-6 overflow-y-auto px-3 py-4" onClick={onNavigate}>
      <div className="flex flex-col gap-1">
        <Link to="/" className={navItem} activeProps={active} activeOptions={{ exact: true }}>
          <LayoutDashboard className="size-4 shrink-0" /> Overview
        </Link>
        <Link to="/assistant" className={navItem} activeProps={active}>
          <Bot className="size-4 shrink-0" /> AI Assistant
        </Link>
      </div>
      <div className="flex flex-col gap-1">
        <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-sidebar-foreground/50">Analyses</p>
        {MODULES.map((m) => (
          <Link key={m.id} to="/analyses/$moduleId" params={{ moduleId: m.id }} className={navItem} activeProps={active}>
            <m.icon className="size-4 shrink-0" />
            <span className="min-w-0 flex-1 truncate">{m.shortName}</span>
            {m.status === "planned" && <span className="rounded bg-sidebar-border px-1.5 py-0.5 text-[10px] text-sidebar-foreground/70">Soon</span>}
          </Link>
        ))}
      </div>
      <div className="mt-auto flex flex-col gap-1">
        <Link to="/settings/ai" className={navItem} activeProps={active}>
          <PlugZap className="size-4 shrink-0" /> Model connection
        </Link>
      </div>
    </nav>
  );
}

function Brand() {
  return (
    <Link to="/" className="flex items-center gap-2.5 px-6 py-5">
      <span className="grid size-8 place-items-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground">
        <FlaskRound className="size-4" />
      </span>
      <span className="leading-tight">
        <span className="block font-semibold text-sidebar-accent-foreground">PharmaLab</span>
        <span className="block text-[11px] text-sidebar-foreground/60">Formulation data platform</span>
      </span>
    </Link>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen bg-background lg:grid lg:grid-cols-[256px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-screen flex-col bg-sidebar lg:flex">
        <Brand />
        <Nav />
      </aside>
      <header className="sticky top-0 z-30 flex items-center justify-between bg-sidebar px-4 py-2 lg:hidden">
        <Brand />
        <button aria-label="Open menu" onClick={() => setOpen((o) => !o)} className="rounded-md p-2 text-sidebar-foreground hover:bg-sidebar-accent">
          <Menu className="size-5" />
        </button>
      </header>
      {open && (
        <div className={cn("fixed inset-x-0 top-[64px] z-30 flex max-h-[80vh] flex-col bg-sidebar lg:hidden")}>
          <Nav onNavigate={() => setOpen(false)} />
        </div>
      )}
      <div className="flex min-w-0 flex-col">
        <main className="flex-1 px-4 py-6 sm:px-8 sm:py-8">{children}</main>
        <footer className="border-t px-4 py-4 text-xs text-muted-foreground sm:px-8">
          Research prototype for formulation data analysis. Not a validated GMP system — not for batch release, clinical decisions or regulatory submission.
        </footer>
      </div>
    </div>
  );
}
