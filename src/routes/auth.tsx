import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/lib/auth/session";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/layout/kit";
export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [{ title: "Sign in · PharmaLab" }, { name: "description", content: "Sign in to your private laboratory batch records." }, { property: "og:title", content: "Sign in · PharmaLab" }, { property: "og:description", content: "Private batch records and sample testing." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: AuthPage,
});
function AuthPage() {
  const { user, ready } = useSession(), navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup" | "reset" | "password">("signin");
  const [email, setEmail] = useState(""), [password, setPassword] = useState(""), [busy, setBusy] = useState(false), [message, setMessage] = useState("");
  useEffect(() => { if (window.location.hash.includes("type=recovery")) setMode("password"); }, []);
  useEffect(() => { if (ready && user && mode !== "password" && !window.location.hash.includes("type=recovery")) void navigate({ to: "/batches", replace: true }); }, [ready, user, mode, navigate]);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMessage("");
    try {
      if (mode === "password") { const { error } = await supabase.auth.updateUser({ password }); if (error) throw error; setMode("signin"); setMessage("Password updated."); }
      else if (mode === "reset") { const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/auth` }); if (error) throw error; setMessage("Check your email for a password-reset link."); }
      else if (mode === "signup") { const { error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: `${window.location.origin}/auth` } }); if (error) throw error; setMessage("Check your email to confirm your account."); }
      else { const { error } = await supabase.auth.signInWithPassword({ email, password }); if (error) throw error; await navigate({ to: "/batches" }); }
    } catch (e) { setMessage(e instanceof Error ? e.message : "Could not sign in."); }
    finally { setBusy(false); }
  }
  async function social(provider: "google" | "lovable") {
    setBusy(true); setMessage("");
    try { const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: `${window.location.origin}/auth` }); if (result.error) throw result.error; if (!result.redirected) await navigate({ to: "/batches" }); }
    catch (e) { setMessage(e instanceof Error ? e.message : "Sign-in failed."); } finally { setBusy(false); }
  }
  return <div className="mx-auto max-w-md py-10"><PageHeader eyebrow="Private workspace" title={mode === "signup" ? "Create account" : mode === "reset" ? "Reset password" : mode === "password" ? "New password" : "Sign in"} description="Batch records, manufacturer requests and measured standards." />
    <form onSubmit={submit} className="space-y-4">{mode !== "password" && <div className="space-y-2"><Label htmlFor="email">Email</Label><Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>}{mode !== "reset" && <div className="space-y-2"><Label htmlFor="password">Password</Label><Input id="password" type="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required /></div>}<Button type="submit" disabled={busy} className="w-full">{busy ? "Please wait…" : mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : mode === "password" ? "Save password" : "Send reset link"}</Button></form>
    {message && <p role="status" className="my-4 text-sm text-muted-foreground">{message}</p>}
    {(mode === "signin" || mode === "signup") && <div className="mt-6 space-y-3"><Button variant="outline" onClick={() => social("google")} disabled={busy} className="w-full"><svg aria-hidden="true" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>Continue with Google</Button><Button variant="outline" className="w-full" disabled={busy} onClick={() => social("lovable")}><LovableMark />Continue with Lovable</Button></div>}
    <div className="mt-4 flex flex-wrap justify-between gap-2"><Button variant="link" onClick={() => { setMode(mode === "signup" ? "signin" : "signup"); setMessage(""); }}>{mode === "signup" ? "Already have an account?" : "Create an account"}</Button><Button variant="link" onClick={() => { setMode(mode === "reset" ? "signin" : "reset"); setMessage(""); }}>{mode === "reset" ? "Back to sign in" : "Forgot password?"}</Button></div>
  </div>;
}
