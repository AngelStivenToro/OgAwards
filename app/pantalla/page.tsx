"use client";

import Link from "next/link";
import { GalaHeader } from "@/components/gala-header";
import { useAwards } from "@/components/awards-provider";
import {
  PHASE_LABELS,
  SHAPE_STYLES,
  VOTING_DURATION_SECONDS,
} from "@/lib/awards-data";

export default function PantallaPage() {
  const {
    roomCode,
    phase,
    currentCategory,
    currentCategoryIndex,
    categories,
    timerSeconds,
    participants,
    setPhase,
    selectCategory,
    nextCategory,
    prevCategory,
    simulateFriendVotes,
    resetGala,
  } = useAwards();

  const totalVotes = currentCategory.nominees.reduce(
    (sum, n) => sum + n.votes,
    0
  );
  const maxVotes = Math.max(...currentCategory.nominees.map((n) => n.votes), 0);
  const onlineFriends = participants.filter((p) => p.isOnline);
  const timerPercent = Math.max(
    0,
    Math.min(100, (timerSeconds / VOTING_DURATION_SECONDS) * 100)
  );
  const isLastCategory = currentCategoryIndex >= categories.length - 1;

  return (
    <div className="flex min-h-screen flex-col">
      <GalaHeader compact />

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6">
        {/* Top Host Control & Broadcast Bar */}
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold/25 bg-surface/90 px-4 py-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-gold/10 px-3 py-1 font-mono text-xs font-bold text-gold-bright">
              <span className="h-2 w-2 rounded-full bg-gold-bright animate-pulse" />
              SALA {roomCode}
            </span>
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
              Fase:{" "}
              <span className="text-gold-bright">{PHASE_LABELS[phase]}</span>
            </span>
            <span className="hidden items-center gap-1.5 text-xs text-muted sm:inline-flex">
              {onlineFriends.length} conectados
            </span>
          </div>

          {/* Host Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-background p-1">
              {categories.map((cat, idx) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => selectCategory(idx)}
                  className={`rounded-lg px-2.5 py-1 font-mono text-xs font-bold transition-colors ${
                    idx === currentCategoryIndex
                      ? "bg-gold-metallic text-black"
                      : "text-zinc-400 hover:text-gold-bright"
                  }`}
                  title={cat.title}
                >
                  #{cat.number}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setPhase("lobby")}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                phase === "lobby"
                  ? "border-gold bg-gold/20 text-gold-bright"
                  : "border-white/10 bg-background text-zinc-300 hover:border-gold/40"
              }`}
            >
              Lobby
            </button>
            <button
              type="button"
              onClick={() => setPhase("presentando")}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                phase === "presentando"
                  ? "border-gold bg-gold/20 text-gold-bright"
                  : "border-white/10 bg-background text-zinc-300 hover:border-gold/40"
              }`}
            >
              Presentar
            </button>
            <button
              type="button"
              onClick={() => setPhase("votando")}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                phase === "votando"
                  ? "border-gold bg-gold/20 text-gold-bright"
                  : "border-white/10 bg-background text-zinc-300 hover:border-gold/40"
              }`}
            >
              Abrir Votación
            </button>
            <button
              type="button"
              onClick={() => setPhase("revelado")}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                phase === "revelado"
                  ? "border-gold bg-gold/20 text-gold-bright"
                  : "border-white/10 bg-background text-zinc-300 hover:border-gold/40"
              }`}
            >
              Revelar
            </button>
            <button
              type="button"
              onClick={resetGala}
              className="rounded-xl border border-white/10 bg-background px-3 py-1.5 text-xs font-medium text-zinc-400 hover:border-rose-400/40 hover:text-rose-300"
            >
              Reiniciar
            </button>
          </div>
        </section>

        {/* Main Big-Screen Stage */}
        {phase === "lobby" && (
          <section className="relative flex flex-1 flex-col items-center justify-center overflow-hidden rounded-3xl border border-gold/25 bg-surface px-6 py-12 text-center gold-glow-strong">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,212,71,0.12),transparent_65%)]" />

            <div className="relative z-10 max-w-3xl space-y-6">
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl border border-gold/45 bg-gold/15 text-gold-bright animate-pulse-gold">
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-[0.25em] text-gold-bright">
                  Bienvenidos a la Ceremonia
                </p>
                <h1 className="text-4xl font-black tracking-tight sm:text-6xl">
                  <span className="text-gold-gradient">OG AWARDS 2026</span>
                </h1>
                <p className="text-base text-zinc-300 sm:text-lg">
                  Saquen sus celulares, ingresen a{" "}
                  <span className="font-mono font-bold text-gold-bright">
                    /login
                  </span>{" "}
                  con el código de sala y prepárense para votar.
                </p>
              </div>

              <div className="mx-auto inline-flex flex-col items-center rounded-2xl border border-gold/35 bg-background/90 px-8 py-4 gold-glow">
                <span className="text-[11px] font-semibold uppercase tracking-widest text-muted">
                  Código de Sala
                </span>
                <span className="mt-1 font-mono text-4xl font-black tracking-[0.2em] text-gold-bright sm:text-5xl">
                  {roomCode}
                </span>
              </div>

              {/* Joined friends grid */}
              <div className="pt-2">
                <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted">
                  Amigos Conectados ({onlineFriends.length})
                </p>
                <div className="flex flex-wrap justify-center gap-2.5">
                  {onlineFriends.map((friend) => (
                    <div
                      key={friend.id}
                      className="flex items-center gap-2 rounded-full border border-gold/25 bg-surface-elevated px-4 py-2 text-sm font-medium text-foreground shadow-sm"
                    >
                      <span className="text-lg">{friend.avatar}</span>
                      <span>{friend.name}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4">
                <button
                  type="button"
                  onClick={() => setPhase("presentando")}
                  className="bg-gold-metallic inline-flex items-center gap-2 rounded-full px-8 py-4 text-base font-extrabold tracking-wide shadow-xl transition-transform hover:scale-105 active:scale-95"
                >
                  <span>Iniciar Gala — Categoría #1</span>
                </button>
              </div>
            </div>
          </section>
        )}

        {(phase === "presentando" ||
          phase === "votando" ||
          phase === "revelado") && (
          <section className="flex flex-1 flex-col justify-between gap-6 rounded-3xl border border-gold/25 bg-surface p-6 sm:p-8 gold-glow">
            {/* Timer progress bar when voting */}
            {phase === "votando" && (
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="relative h-full rounded-full bg-gradient-to-r from-amber-500 via-gold-bright to-yellow-200 transition-all duration-700 shimmer-bar"
                  style={{ width: `${timerPercent}%` }}
                />
              </div>
            )}

            {/* Category Stage Header */}
            <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-5 md:flex-row md:items-center">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-gold/40 bg-gold/15 px-3 py-1 font-mono text-xs font-bold text-gold-bright">
                    CATEGORÍA {currentCategory.number} DE {categories.length}
                  </span>
                  <span className="rounded-full border border-white/10 bg-background px-3 py-1 font-mono text-xs font-semibold text-zinc-300">
                    {currentCategory.tag}
                  </span>
                </div>
                <h1 className="flex items-center gap-3 text-3xl font-black tracking-tight sm:text-4xl lg:text-5xl">
                  <span aria-hidden="true">{currentCategory.emoji}</span>
                  <span className="text-gold-gradient">
                    {currentCategory.title}
                  </span>
                </h1>
                <p className="text-sm text-zinc-300 sm:text-base">
                  {currentCategory.subtitle}
                </p>
              </div>

              {/* Right live HUD: Timer or Winner badge */}
              <div className="flex items-center gap-3 self-start md:self-center">
                {phase === "votando" && (
                  <div
                    className={`flex items-center gap-2.5 rounded-2xl border px-5 py-3 font-mono ${
                      timerSeconds <= 5
                        ? "border-rose-400/60 bg-rose-500/15 text-rose-300 animate-pulse"
                        : "border-gold/50 bg-gold/15 text-gold-bright gold-glow"
                    }`}
                  >
                    <span className="text-3xl font-black tabular-nums">
                      {timerSeconds}s
                    </span>
                  </div>
                )}

                <div className="rounded-2xl border border-white/10 bg-background px-5 py-3 text-right">
                  <p className="text-[11px] uppercase tracking-wider text-muted">
                    Votos Totales
                  </p>
                  <p className="font-mono text-2xl font-black text-gold-bright">
                    {totalVotes}
                  </p>
                </div>
              </div>
            </div>

            {/* 2x2 Nominees Grid */}
            <div className="grid gap-4 md:grid-cols-2">
              {currentCategory.nominees.map((nominee) => {
                const shapeStyle = SHAPE_STYLES[nominee.shape];
                const percentage =
                  totalVotes > 0
                    ? Math.round((nominee.votes / totalVotes) * 100)
                    : 0;
                const isWinner =
                  phase === "revelado" &&
                  nominee.votes === maxVotes &&
                  maxVotes > 0;

                return (
                  <div
                    key={nominee.id}
                    className={`relative overflow-hidden rounded-2xl border p-5 transition-all ${
                      isWinner
                        ? "border-gold-bright bg-surface-elevated gold-glow-strong scale-[1.01]"
                        : phase === "revelado"
                          ? "border-white/10 bg-background/70 opacity-75"
                          : "border-white/10 bg-background/85"
                    }`}
                  >
                    <div
                      className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${shapeStyle.cardTint}`}
                    />

                    <div className="relative z-10 flex h-full flex-col justify-between gap-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3.5">
                          <div
                            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border ${shapeStyle.badgeBg}`}
                          >
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-bold text-gold-bright">
                                OPCIÓN {nominee.keyLabel}
                              </span>
                              <span className="text-xs text-muted">•</span>
                              <span className="text-xs font-semibold text-zinc-300">
                                {nominee.protagonist}
                              </span>
                            </div>
                            <h2 className="mt-1 text-lg font-bold leading-snug text-foreground sm:text-xl">
                              {nominee.title}
                            </h2>
                          </div>
                        </div>

                        {isWinner && (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-gold-metallic px-3 py-1 text-xs font-black uppercase tracking-wider">
                            Ganador
                          </span>
                        )}
                      </div>

                      <p className="text-sm text-muted">{nominee.context}</p>

                      {phase === "revelado" && (
                        <div className="space-y-1.5 pt-1">
                          <div className="flex items-center justify-between font-mono text-xs">
                            <span className="font-semibold text-zinc-300">
                              {nominee.votes}{" "}
                              {nominee.votes === 1 ? "voto" : "votos"}
                            </span>
                            <span className="font-bold text-gold-bright">
                              {percentage}%
                            </span>
                          </div>
                          <div className="h-3 w-full overflow-hidden rounded-full bg-white/10">
                            <div
                              className={`h-full rounded-full bg-gradient-to-r ${shapeStyle.barColor} transition-all duration-700`}
                              style={{ width: `${percentage}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Stage Footer Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={prevCategory}
                  disabled={currentCategoryIndex === 0}
                  className="rounded-xl border border-white/10 bg-background px-4 py-2 text-xs font-semibold text-zinc-300 transition-colors hover:border-gold/40 disabled:opacity-40"
                >
                  Anterior
                </button>
                {phase === "votando" && (
                  <button
                    type="button"
                    onClick={simulateFriendVotes}
                    className="rounded-xl border border-gold/30 bg-gold/10 px-4 py-2 text-xs font-semibold text-gold-bright hover:bg-gold/20"
                  >
                    + Simular voto amigo
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {phase === "presentando" && (
                  <button
                    type="button"
                    onClick={() => setPhase("votando")}
                    className="bg-gold-metallic inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-extrabold shadow-lg transition-transform hover:scale-[1.02]"
                  >
                    <span>Abrir Votación en Celulares (25s)</span>
                  </button>
                )}

                {phase === "votando" && (
                  <button
                    type="button"
                    onClick={() => setPhase("revelado")}
                    className="bg-gold-metallic inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-extrabold shadow-lg"
                  >
                    <span>Cerrar y Revelar Ganador</span>
                  </button>
                )}

                {phase === "revelado" && (
                  <button
                    type="button"
                    onClick={nextCategory}
                    className="bg-gold-metallic inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-extrabold shadow-lg"
                  >
                    <span>
                      {isLastCategory
                        ? "Ir al Recuento Final"
                        : `Siguiente: Categoría #${currentCategoryIndex + 2}`}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </section>
        )}

        {phase === "recuento" && (
          <section className="flex flex-1 flex-col items-center justify-center gap-6 rounded-3xl border border-gold/35 bg-surface px-6 py-14 text-center gold-glow-strong">
            <div className="flex h-20 w-20 items-center justify-center rounded-3xl border border-gold/50 bg-gold/15 text-gold-bright animate-pulse-gold">
            </div>
            <div className="max-w-xl space-y-2">
              <p className="text-xs font-bold uppercase tracking-[0.25em] text-gold-bright">
                ¡Votaciones Finalizadas!
              </p>
              <h2 className="text-3xl font-black sm:text-5xl">
                El <span className="text-gold-gradient">Recuento Final</span>{" "}
                está listo
              </h2>
              <p className="text-sm text-zinc-300 sm:text-base">
                Mira el podio dorado con los momentos, chistes y amigos más
                premiados de la noche.
              </p>
            </div>
            <Link
              href="/recuento"
              className="bg-gold-metallic inline-flex items-center gap-2 rounded-full px-8 py-4 text-base font-extrabold shadow-xl"
            >
              <span>Mostrar Podio y Recuento Final</span>
            </Link>
          </section>
        )}
      </main>
    </div>
  );
}
