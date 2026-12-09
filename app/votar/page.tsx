"use client";

import Link from "next/link";
import { GalaHeader } from "@/components/gala-header";
import { useAwards } from "@/components/awards-provider";
import { PHASE_LABELS, SHAPE_STYLES } from "@/lib/awards-data";

export default function VotarPage() {
  const {
    roomCode,
    phase,
    currentCategory,
    currentCategoryIndex,
    categories,
    timerSeconds,
    session,
    userVotes,
    hydrated,
    castVote,
    setPhase,
  } = useAwards();

  const selectedNomineeId = userVotes[currentCategory.id];
  const totalVotes = currentCategory.nominees.reduce(
    (sum, n) => sum + n.votes,
    0
  );
  const maxVotes = Math.max(...currentCategory.nominees.map((n) => n.votes), 0);
  const winningNominee = currentCategory.nominees.find(
    (n) => n.votes === maxVotes
  );

  return (
    <div className="flex min-h-screen flex-col">
      <GalaHeader compact />

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-between gap-5 px-4 py-5">
        {/* Player Top Status */}
        <div className="flex items-center justify-between rounded-2xl border border-gold/25 bg-surface px-4 py-3">
          {hydrated && session ? (
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-gold/30 bg-gold/10 text-lg">
                {session.avatar}
              </span>
              <div>
                <p className="text-sm font-bold text-foreground">
                  {session.name}
                </p>
                <p className="font-mono text-[11px] text-gold-bright">
                  SALA {roomCode}
                </p>
              </div>
            </div>
          ) : (
            <div>
              <p className="text-xs font-semibold text-gold-bright">
                Invitado sin sesión
              </p>
              <Link
                href="/login"
                className="text-xs text-zinc-300 underline decoration-gold/50 hover:text-gold-bright"
              >
                Inicia sesión para guardar tu nombre
              </Link>
            </div>
          )}

          <span className="rounded-full border border-white/10 bg-background px-3 py-1 font-mono text-[11px] font-semibold text-zinc-300">
            #{currentCategoryIndex + 1}/{categories.length}
          </span>
        </div>

        {/* Phase-specific Mobile Controller */}
        <section className="flex flex-1 flex-col justify-center">
          {phase === "lobby" && (
            <div className="rounded-3xl border border-gold/25 bg-surface p-6 text-center gold-glow">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-gold/40 bg-gold/15 text-gold-bright animate-pulse-gold">
              </div>
              <h1 className="mt-4 text-2xl font-extrabold text-foreground">
                ¡Estás en la Gala!
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                Mira la <span className="text-gold-bright font-semibold">Pantalla TV</span>. Cuando el anfitrión inicie la categoría, aquí aparecerán los botones de votación tipo Kahoot.
              </p>
              <div className="mt-6 rounded-2xl border border-white/10 bg-background p-4">
                <p className="text-[11px] uppercase tracking-wider text-muted">
                  Estado actual
                </p>
                <p className="mt-1 text-sm font-bold text-gold-bright">
                  {PHASE_LABELS[phase]}
                </p>
              </div>
            </div>
          )}

          {phase === "presentando" && (
            <div className="space-y-4 rounded-3xl border border-gold/25 bg-surface p-6 text-center gold-glow">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/35 bg-gold/10 px-3 py-1 font-mono text-xs font-bold text-gold-bright">
                CATEGORÍA #{currentCategory.number}
              </span>
              <div className="text-4xl" aria-hidden="true">
                {currentCategory.emoji}
              </div>
              <h1 className="text-2xl font-black tracking-tight text-gold-gradient">
                {currentCategory.title}
              </h1>
              <p className="text-sm text-zinc-300">
                ¡Prepara el pulgar! El anfitrión está presentando a los
                nominados en la pantalla grande.
              </p>
              <div className="grid grid-cols-2 gap-2 pt-2 text-left">
                {currentCategory.nominees.map((nom) => {
                  const st = SHAPE_STYLES[nom.shape];
                  return (
                    <div
                      key={nom.id}
                      className="rounded-xl border border-white/10 bg-background p-3"
                    >
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-md border ${st.badgeBg}`}
                      >
                      </span>
                      <p className="mt-2 line-clamp-2 text-xs font-semibold text-foreground">
                        {nom.protagonist}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {phase === "votando" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 rounded-2xl border border-gold/30 bg-surface px-4 py-3">
                <div className="min-w-0">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-gold-bright">
                    Vota ahora • {currentCategory.tag}
                  </p>
                  <h1 className="truncate text-base font-bold text-foreground">
                    {currentCategory.title}
                  </h1>
                </div>
                <div
                  className={`flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 font-mono text-sm font-black ${
                    timerSeconds <= 5
                      ? "border-rose-400/60 bg-rose-500/15 text-rose-300 animate-pulse"
                      : "border-gold/50 bg-gold/15 text-gold-bright"
                  }`}
                >
                  <span>{timerSeconds}s</span>
                </div>
              </div>

              {/* 4 Big Kahoot-style Mobile Buttons */}
              <div className="grid gap-3">
                {currentCategory.nominees.map((nominee) => {
                  const st = SHAPE_STYLES[nominee.shape];
                  const isSelected = selectedNomineeId === nominee.id;
                  return (
                    <button
                      key={nominee.id}
                      type="button"
                      onClick={() => castVote(currentCategory.id, nominee.id)}
                      className={`group relative flex w-full items-center justify-between gap-3 overflow-hidden rounded-2xl border p-4 text-left transition-all active:scale-[0.98] ${
                        isSelected
                          ? "border-gold-bright bg-surface-elevated gold-glow-strong"
                          : `border-white/10 bg-surface ${st.cardBorder}`
                      }`}
                    >
                      <div
                        className={`pointer-events-none absolute inset-0 bg-gradient-to-r ${st.cardTint}`}
                      />

                      <div className="relative z-10 flex items-center gap-3.5">
                        <div
                          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border ${st.badgeBg}`}
                        >
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-extrabold text-gold-bright">
                              {nominee.keyLabel}
                            </span>
                            <span className="text-xs font-semibold text-zinc-300">
                              {nominee.protagonist}
                            </span>
                          </div>
                          <p className="mt-0.5 text-sm font-bold leading-snug text-foreground">
                            {nominee.title}
                          </p>
                        </div>
                      </div>

                      <div className="relative z-10 shrink-0">
                      </div>
                    </button>
                  );
                })}
              </div>

              {selectedNomineeId && (
                <div className="rounded-xl border border-gold/35 bg-gold/10 px-4 py-2.5 text-center text-xs font-semibold text-gold-bright">
                  ¡Voto registrado! Puedes cambiarlo antes de que termine el
                  tiempo.
                </div>
              )}
            </div>
          )}

          {phase === "revelado" && (
            <div className="space-y-4 rounded-3xl border border-gold/35 bg-surface p-6 text-center gold-glow-strong">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-gold-bright">
                  Ganador de la Categoría
                </p>
                <h1 className="mt-1 text-xl font-black text-foreground">
                  {winningNominee?.title}
                </h1>
                <p className="mt-1 text-sm font-semibold text-gold-bright">
                  {winningNominee?.protagonist} •{" "}
                  {winningNominee && totalVotes > 0
                    ? `${Math.round((winningNominee.votes / totalVotes) * 100)}%`
                    : "0%"}{" "}
                  de los votos
                </p>
              </div>

              {selectedNomineeId ? (
                <div
                  className={`rounded-2xl border p-3.5 text-xs font-semibold ${
                    selectedNomineeId === winningNominee?.id
                      ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-300"
                      : "border-gold/30 bg-gold/10 text-gold-bright"
                  }`}
                >
                  {selectedNomineeId === winningNominee?.id
                    ? "¡Acertaste! Tu voto coincidió con la mayoría."
                    : "Tu voto fue guardado. ¡Prepárate para la siguiente categoría!"}
                </div>
              ) : (
                <div className="rounded-2xl border border-white/10 bg-background p-3.5 text-xs text-muted">
                  No alcanzaste a votar en esta ronda.
                </div>
              )}
            </div>
          )}

          {phase === "recuento" && (
            <div className="space-y-5 rounded-3xl border border-gold/35 bg-surface p-6 text-center gold-glow-strong">
              <div>
                <h1 className="text-2xl font-black text-gold-gradient">
                  ¡Gala Completada!
                </h1>
                <p className="mt-1.5 text-sm text-zinc-300">
                  Todos los votos han sido contados. Revisa el podio final de
                  amigos.
                </p>
              </div>
              <Link
                href="/recuento"
                className="bg-gold-metallic inline-flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-extrabold"
              >
                <span>Ver Recuento Final</span>
              </Link>
            </div>
          )}
        </section>

        {/* Quick Demo Controls for single-device testing */}
        <div className="rounded-2xl border border-white/10 bg-surface/80 p-3">
          <p className="mb-2 text-center text-[10px] font-semibold uppercase tracking-widest text-muted">
            Simulador rápido de fase (para probar en un solo celular)
          </p>
          <div className="grid grid-cols-4 gap-1.5">
            {(
              [
                { id: "lobby", label: "Espera" },
                { id: "presentando", label: "Mostrar" },
                { id: "votando", label: "Votar" },
                { id: "revelado", label: "Ganador" },
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setPhase(btn.id)}
                className={`rounded-lg py-1.5 text-[11px] font-semibold transition-colors ${
                  phase === btn.id
                    ? "bg-gold-metallic text-black"
                    : "bg-background text-zinc-400 hover:text-gold-bright"
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
