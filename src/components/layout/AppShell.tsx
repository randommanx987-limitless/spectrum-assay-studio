import { Link, useRouterState } from "@tanstack/react-router";
import { Bot, FlaskRound, LayoutDashboard, Menu, PlugZap, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { MODULES } from "@/lib/analyses/registry";

const navItem = "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground";
const active = { className: "bg-sidebar-accent text-sidebar-accent-foreground font-medium" };

function Nav({ onNavigate }: { onNavigate: () => void }) {
  return (
    <nav className="flex flex-1 flex-col gap-6 overflow-y-auto px-3 py-4" onClick={onNavigate}>
      <div className="flex flex-col gap-1">
        <Link to="/" className={navItem} activeProps={active} activeOptions={{ exact: true }}><LayoutDashboard className="size-4 shrink-0" /> Overview</Link>
        <Link to="/assistant" className={navItem} activeProps={active}><Bot className="size-4 shrink-0" /> AI Assistant</Link>
      </div>
      <div className="flex flex-col gap-1">
        <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-sidebar-foreground/50">Tests</p>
        {MODULES.map((m) => (
          <Link key={m.id} to="/analyses/$moduleId" params={{ moduleId: m.id }} className={navItem} activeProps={active}>
            <m.icon className="size-4 shrink-0" />
            <span className="min-w-0 flex-1 truncate">{m.name}</span>
          </Link>
        ))}
      </div>
      <div className="mt-auto flex flex-col gap-1 border-t border-sidebar-border pt-4">
        <Link to="/settings/ai" className={navItem} activeProps={active}><PlugZap className="size-4 shrink-0" /> Model connection</Link>
      </div>
    </nav>
  );
}

function Brand({ dark }: { dark?: boolean }) {
  return (
    <Link to="/" className="flex min-w-0 items-center gap-2.5">
      <span className="grid size-8 shrink-0 place-items-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground"><FlaskRound className="size-4" /></span>
      <span className="min-w-0 leading-tight">
        <span className={dark ? "block font-semibold text-sidebar-accent-foreground" : "block font-semibold"}>PharmaLab</span>
        <span className={dark ? "block truncate text-[11px] text-sidebar-foreground/60" : "block truncate text-[11px] text-muted-foreground"}>Formulation data platform</span>
      </span>
    </Link>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const path = useRouterState({ select: (s) => s.location.pathname });
  useEffect(() => setOpen(false), [path]);
  const current = MODULES.find((m) => path === `/analyses/${m.id}`);
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-30 border-b bg-card/90 backdrop-blur print:hidden">
        <div className="flex h-14 items-center gap-3 px-3 sm:px-5">
          <button aria-label="Open menu" onClick={() => setOpen(true)} className="grid size-9 shrink-0 place-items-center rounded-md border bg-card text-foreground transition-colors hover:bg-muted">
            <Menu className="size-5" />
          </button>
          <Brand />
          {current && <span className="hidden min-w-0 truncate border-l pl-3 text-sm text-muted-foreground sm:block">{current.name}</span>}
        </div>
      </header>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="flex w-72 flex-col gap-0 border-sidebar-border bg-sidebar p-0 text-sidebar-foreground [&>button:last-child]:hidden">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <div className="flex items-center justify-between gap-2 px-4 py-4">
            <Brand dark />
            <button aria-label="Close menu" onClick={() => setOpen(false)} className="rounded-md p-1.5 text-sidebar-foreground/70 hover:bg-sidebar-accent"><X className="size-4" /></button>
          </div>
          <Nav onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
      <main className="flex-1 px-4 py-6 sm:px-8 sm:py-8">{children}</main>
      <footer className="border-t px-4 py-4 text-xs text-muted-foreground sm:px-8 print:hidden">
        Research prototype for formulation data analysis. Not a validated GMP system — not for batch release, clinical decisions or regulatory submission.
      </footer>
    </div>
  );
}
