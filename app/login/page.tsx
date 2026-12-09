"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { GalaHeader } from "@/components/gala-header";
import { useAwards } from "@/components/awards-provider";
import {
  AVATAR_OPTIONS,
  DEFAULT_ROOM_CODE,
  type UserRole,
} from "@/lib/awards-data";

export default function LoginPage() {
  const router = useRouter();
  const { login, logout, session, roomCode, hydrated } = useAwards();

  const [role, setRole] = useState<UserRole>("invitado");
  const [name, setName] = useState("");
  const [pin, setPin] = useState(roomCode || DEFAULT_ROOM_CODE);
  const [hostSecret, setHostSecret] = useState("");
  const [avatar, setAvatar] = useState(AVATAR_OPTIONS[0]);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError("Escribe tu apodo o nombre (mínimo 2 caracteres).");
      return;
    }

    if (pin.trim().length < 3) {
      setError("Ingresa el código de la sala (ej. OG-2026).");
      return;
    }

    if (role === "host" && hostSecret.trim().toUpperCase() !== "GOLD") {
      setError("Clave de anfitrión incorrecta. Usa GOLD para la demo.");
      return;
    }

    login({
      name: name.trim(),
      avatar,
      roomCode: pin.trim().toUpperCase(),
      role,
    });

    router.push(role === "host" ? "/pantalla" : "/votar");
  };

  const fillDemoCredentials = (targetRole: UserRole) => {
    setError(null);
    setRole(targetRole);
    setPin(DEFAULT_ROOM_CODE);
    if (targetRole === "host") {
      setName("Host VIP");
      setAvatar("👑");
      setHostSecret("GOLD");
    } else {
      setName("Alex OG");
      setAvatar("🥂");
      setHostSecret("");
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      <GalaHeader compact />

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-8 sm:px-6">
        {hydrated && session && (
          <div className="mb-6 rounded-2xl border border-gold/35 bg-surface-elevated p-4 gold-glow">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-gold/30 bg-gold/10 text-2xl">
                  {session.avatar}
                </span>
                <div>
                  <p className="text-xs uppercase tracking-wider text-gold-bright">
                    Sesión activa ({session.role === "host" ? "Anfitrión" : "Invitado"})
                  </p>
                  <p className="text-base font-bold text-foreground">
                    {session.name} • Sala {session.roomCode}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={logout}
                className="rounded-lg border border-white/10 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:border-gold/40 hover:text-gold-bright"
              >
                Cambiar cuenta
              </button>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                href="/votar"
                className="bg-gold-metallic inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold"
              >
                Ir a Votación
              </Link>
              <Link
                href="/pantalla"
                className="inline-flex items-center gap-1.5 rounded-full border border-gold/30 bg-gold/10 px-4 py-2 text-xs font-semibold text-gold-bright"
              >
                Ir a Pantalla TV
              </Link>
            </div>
          </div>
        )}

        <div className="relative overflow-hidden rounded-3xl border border-gold/25 bg-surface p-6 sm:p-8 gold-glow-strong">
          <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-gold/15 blur-3xl" />

          <div className="relative z-10">
            <div className="inline-flex items-center gap-2 rounded-full border border-gold/30 bg-gold/10 px-3 py-1 text-[11px] font-semibold tracking-wider text-gold-bright">
              <span>INICIO DE SESIÓN • ALFOMBRA DORADA</span>
            </div>

            <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-foreground">
              Entra a la Gala{" "}
              <span className="text-gold-gradient">OG Awards</span>
            </h1>
            <p className="mt-1.5 text-sm text-muted">
              Conecta tu celular como invitado para votar tipo Kahoot, o ingresa
              como anfitrión para controlar la pantalla principal.
            </p>

            {/* Role Toggle */}
            <div className="mt-6 grid grid-cols-2 gap-2 rounded-2xl border border-white/10 bg-background p-1.5">
              <button
                type="button"
                onClick={() => {
                  setRole("invitado");
                  setError(null);
                }}
                className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition-all ${
                  role === "invitado"
                    ? "bg-gold-metallic text-black shadow"
                    : "text-zinc-400 hover:text-foreground"
                }`}
              >
                <span>Invitado</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setRole("host");
                  setError(null);
                }}
                className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition-all ${
                  role === "host"
                    ? "bg-gold-metallic text-black shadow"
                    : "text-zinc-400 hover:text-foreground"
                }`}
              >
                <span>Anfitrión</span>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-6 space-y-5">
              {/* Room Code */}
              <div>
                <label
                  htmlFor="room-pin"
                  className="block text-xs font-semibold uppercase tracking-wider text-zinc-300"
                >
                  Código de Sala
                </label>
                <input
                  id="room-pin"
                  type="text"
                  value={pin}
                  onChange={(e) => setPin(e.target.value.toUpperCase())}
                  placeholder="OG-2026"
                  maxLength={12}
                  className="mt-2 w-full rounded-xl border border-white/10 bg-background px-4 py-3 font-mono text-base font-bold tracking-widest text-gold-bright placeholder:text-zinc-600 focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/25"
                />
              </div>

              {/* Nickname */}
              <div>
                <label
                  htmlFor="nickname"
                  className="block text-xs font-semibold uppercase tracking-wider text-zinc-300"
                >
                  Tu Apodo o Nombre
                </label>
                <input
                  id="nickname"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej: Mateo, La Sofi, El DJ..."
                  maxLength={22}
                  className="mt-2 w-full rounded-xl border border-white/10 bg-background px-4 py-3 text-sm text-foreground placeholder:text-zinc-600 focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/25"
                />
              </div>

              {/* Host Secret */}
              {role === "host" && (
                <div>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="host-secret"
                      className="block text-xs font-semibold uppercase tracking-wider text-zinc-300"
                    >
                      PIN de Anfitrión
                    </label>
                    <span className="font-mono text-[11px] text-gold-bright">
                      Demo: GOLD
                    </span>
                  </div>
                  <input
                    id="host-secret"
                    type="password"
                    value={hostSecret}
                    onChange={(e) => setHostSecret(e.target.value)}
                    placeholder="Ingresa GOLD"
                    className="mt-2 w-full rounded-xl border border-white/10 bg-background px-4 py-3 font-mono text-sm tracking-widest text-foreground placeholder:text-zinc-600 focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/25"
                  />
                </div>
              )}

              {/* Avatar Picker */}
              <div>
                <span className="block text-xs font-semibold uppercase tracking-wider text-zinc-300">
                  Elige tu Insignia
                </span>
                <div className="mt-2 grid grid-cols-5 gap-2">
                  {AVATAR_OPTIONS.map((emoji) => {
                    const selected = avatar === emoji;
                    return (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => setAvatar(emoji)}
                        className={`relative flex h-12 items-center justify-center rounded-xl border text-xl transition-all ${
                          selected
                            ? "border-gold bg-gold/15 scale-105 gold-glow"
                            : "border-white/10 bg-background hover:border-gold/40"
                        }`}
                      >
                        <span>{emoji}</span>
                        {selected && (
                          <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-gold-bright text-black">
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {error && (
                <p className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-300">
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="bg-gold-metallic flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-extrabold tracking-wide shadow-lg transition-transform active:scale-[0.98]"
              >
                <span>
                  {role === "host"
                    ? "Entrar y Abrir Pantalla de Gala"
                    : "Unirme para Votar"}
                </span>
              </button>
            </form>

            {/* Quick demo autofill */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4 text-xs text-muted">
              <span>¿Probando rápido?</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => fillDemoCredentials("invitado")}
                  className="rounded-lg border border-white/10 bg-background px-2.5 py-1 text-zinc-300 hover:border-gold/40 hover:text-gold-bright"
                >
                  Rellenar Invitado
                </button>
                <button
                  type="button"
                  onClick={() => fillDemoCredentials("host")}
                  className="rounded-lg border border-gold/25 bg-gold/10 px-2.5 py-1 text-gold-bright hover:bg-gold/20"
                >
                  Rellenar Anfitrión
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
