"use client";

import { type FormEvent, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  claimFirstAdmin,
  hasAdmin,
  isAdmin,
  onAdminSession,
  signInAdmin,
  signOutAdmin,
  signUpAdmin,
} from "@/lib/gala-db";
import { isSupabaseConfigured } from "@/lib/supabase";
import { Button, ErrorText, Field, Input, errorMessage } from "./ui";

type Status =
  | { kind: "loading" }
  | { kind: "signed-out"; adminExists: boolean }
  | { kind: "not-admin"; adminExists: boolean }
  | { kind: "admin" };

/**
 * Muestra el contenido solo al admin. Si nadie es admin todavía, la primera
 * cuenta que se cree (o reclame el rol) queda como admin.
 */
export function AdminGate({ children }: { children: (email: string) => React.ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [status, setStatus] = useState<Status>({ kind: "loading" });
  const [refresh, setRefresh] = useState(0);

  useEffect(() => (isSupabaseConfigured ? onAdminSession(setSession) : undefined), []);

  useEffect(() => {
    if (session === undefined) return;
    let cancelled = false;
    (async () => {
      const adminExists = await hasAdmin();
      let next: Status;
      if (!session) next = { kind: "signed-out", adminExists };
      else if (await isAdmin()) next = { kind: "admin" };
      else if (!adminExists && (await claimFirstAdmin())) next = { kind: "admin" };
      else next = { kind: "not-admin", adminExists };
      if (!cancelled) setStatus(next);
    })().catch(() => {
      if (!cancelled) setStatus({ kind: "signed-out", adminExists: true });
    });
    return () => {
      cancelled = true;
    };
  }, [session, refresh]);

  if (!isSupabaseConfigured) {
    return (
      <Panel title="Supabase no está configurado">
        <p className="text-sm text-text-secondary">
          Crea <code className="text-gold-bright">.env.local</code> con{" "}
          <code className="text-gold-bright">NEXT_PUBLIC_SUPABASE_URL</code> y{" "}
          <code className="text-gold-bright">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> (ver .env.example) y
          reinicia el servidor.
        </p>
      </Panel>
    );
  }

  if (status.kind === "loading") {
    return (
      <div className="flex justify-center py-24">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-gold/30 border-t-gold" />
      </div>
    );
  }

  if (status.kind === "signed-out") {
    return <AuthForm firstAdmin={!status.adminExists} />;
  }

  if (status.kind === "not-admin") {
    return (
      <Panel title="Esta cuenta no es admin">
        <p className="text-sm text-text-secondary">
          Entraste como <b className="text-foreground">{session?.user.email}</b>, pero no tiene permisos
          de administrador. Pídele al admin que te agregue, o entra con otra cuenta.
        </p>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={() => setRefresh((n) => n + 1)}>
            Reintentar
          </Button>
          <Button onClick={() => void signOutAdmin()}>Cerrar sesión</Button>
        </div>
      </Panel>
    );
  }

  return <>{children(session?.user.email ?? "")}</>;
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto mt-16 flex w-full max-w-md flex-col gap-5 rounded-[2rem] border border-white/6 bg-surface/80 p-7 shadow-2xl backdrop-blur-xl">
      <h1 className="text-2xl font-black tracking-tight text-gold-gradient">{title}</h1>
      {children}
    </div>
  );
}

function AuthForm({ firstAdmin }: { firstAdmin: boolean }) {
  const [mode, setMode] = useState<"signin" | "signup">(firstAdmin ? "signup" : "signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (mode === "signin") {
        await signInAdmin(email.trim(), password);
      } else {
        const loggedIn = await signUpAdmin(email.trim(), password);
        if (!loggedIn) {
          setNotice("Cuenta creada. Confirma tu correo con el enlace que te llegó y luego entra aquí.");
          setMode("signin");
        }
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel title={mode === "signin" ? "Panel de admin" : "Crear cuenta de admin"}>
      {firstAdmin && (
        <p className="rounded-xl border border-gold/25 bg-gold/10 p-3 text-sm text-gold-highlight">
          Todavía no hay admin: la primera cuenta que entre quedará como administrador de la gala.
        </p>
      )}
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <Field label="Correo">
          <Input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Contraseña">
          <Input
            type="password"
            required
            minLength={6}
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <ErrorText>{error}</ErrorText>
        {notice && <p className="text-sm text-emerald-400">{notice}</p>}
        <Button type="submit" busy={busy} className="h-11">
          {mode === "signin" ? "Entrar" : "Crear cuenta"}
        </Button>
      </form>
      <button
        type="button"
        onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
        className="text-sm text-text-tertiary hover:text-gold-bright"
      >
        {mode === "signin" ? "¿No tienes cuenta? Créala" : "Ya tengo cuenta: entrar"}
      </button>
    </Panel>
  );
}
