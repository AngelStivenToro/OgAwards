"use client";

import { useEffect, useRef, useState } from "react";
import { PlayerAvatar } from "@/components/lobby/player-avatar";
import { JoinForm } from "@/components/lobby/join-form";
import { PHASE_LABELS } from "@/lib/awards-data";
import type { GalaPhaseDb } from "@/lib/database.types";
import type { CategoryWithNominees } from "@/lib/gala-db";
import {
  type LiveRoom,
  computeScores,
  kickPlayer,
  playableCategories,
  resetCategoryVotes,
  resetGala,
  setStage,
  useCountdown,
  useGalaData,
  usePlayers,
  useRoom,
  useVotes,
  votersOf,
} from "@/lib/gala-live";
import { useLobbyPlayers } from "@/lib/lobby";
import { BASE_PATH } from "@/lib/supabase";
import { TributeEditor } from "./tribute-editor";
import { Button, ErrorText, errorMessage } from "./ui";

const AUTO_REVEAL_KEY = "og-admin-auto-reveal";

export function LiveControl({ room }: { room: string }) {
  const { room: live, error: roomError } = useRoom(room);
  const categories = useGalaData(room);

  if (roomError) return <ErrorText>{roomError}</ErrorText>;
  if (!live || !categories) {
    return (
      <div className="flex justify-center py-24">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-gold/30 border-t-gold" />
      </div>
    );
  }
  return <Control room={room} live={live} categories={categories} />;
}

function Control({ room, live, categories }: { room: string; live: LiveRoom; categories: CategoryWithNominees[] }) {
  const playable = playableCategories(categories);
  const allVotes = useVotes(playable.map((c) => c.id));
  const { players } = usePlayers(room);
  const online = useLobbyPlayers(room);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [autoReveal, setAutoReveal] = useState(true);

  const index = playable.findIndex((c) => c.id === live.current_category_id);
  const category = index >= 0 ? playable[index] : null;
  const next = playable[index + 1] ?? null;
  const prev = index > 0 ? playable[index - 1] : null;
  /** Hay una categoría en pantalla (no sala de espera ni tributo). */
  const inCategory = live.phase !== "lobby" && live.phase !== "tributo";
  const votes = category ? allVotes.filter((v) => v.category_id === category.id) : [];
  const voters = category ? votersOf(allVotes, category.id) : new Set<string>();
  const remaining = useCountdown(live.phase_started_at, live.voting_seconds, live.phase === "votando");

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAutoReveal(localStorage.getItem(AUTO_REVEAL_KEY) !== "off");
  }, []);

  const go = async (patch: Parameters<typeof setStage>[1]) => {
    setBusy(true);
    setError(null);
    try {
      await setStage(room, patch);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const open = (cat: CategoryWithNominees, phase: GalaPhaseDb = "presentando") =>
    go({ phase, current_category_id: cat.id, spotlight_nominee_id: null });

  // Revela solo cuando se acaba el tiempo (si está activado)
  const revealedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!autoReveal || live.phase !== "votando" || remaining !== 0 || !category) return;
    const key = `${category.id}@${live.phase_started_at}`;
    if (revealedFor.current === key) return;
    revealedFor.current = key;
    void setStage(room, { phase: "revelado" });
  }, [autoReveal, live.phase, live.phase_started_at, remaining, category, room]);

  // Botón principal: el siguiente paso lógico de la gala
  const primary = (() => {
    if (live.phase === "lobby" && !category) {
      return { label: `🕯️ Tributo a ${live.tribute_name}`, run: () => go({ phase: "tributo", spotlight_nominee_id: null }) };
    }
    if (live.phase === "lobby" || live.phase === "tributo" || !category) {
      const first = category ?? playable[0];
      const verb = category ? "Continuar" : "Empezar";
      return first ? { label: `▶ ${verb}: ${first.title}`, run: () => open(first) } : null;
    }
    if (live.phase === "presentando") return { label: "🗳️ Abrir votación", run: () => go({ phase: "votando", spotlight_nominee_id: null }) };
    if (live.phase === "votando") return { label: "🏆 Cerrar y revelar resultados", run: () => go({ phase: "revelado" }) };
    if (live.phase === "revelado") {
      return next
        ? { label: `⏭ Siguiente: ${next.title}`, run: () => open(next) }
        : { label: "🎉 Recuento final", run: () => go({ phase: "recuento" }) };
    }
    return null;
  })();

  const spotlightIndex = category?.nominees.findIndex((n) => n.id === live.spotlight_nominee_id) ?? -1;
  const spot = (i: number) => {
    if (!category) return;
    const n = category.nominees[i];
    void go({ spotlight_nominee_id: n ? n.id : null });
  };

  const onlineIds = new Set(online.map((p) => p.id));

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
      <div className="flex flex-col gap-6">
        {/* Estado actual + botón principal */}
        <section className="flex flex-col gap-5 rounded-2xl border border-gold/25 bg-surface/80 p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.25em] text-gold-bright">{PHASE_LABELS[live.phase]}</p>
              <h2 className="mt-1 text-2xl font-black text-foreground">
                {category && inCategory
                  ? `${category.emoji} ${category.title}`
                  : live.phase === "tributo"
                    ? `🕯️ En memoria de ${live.tribute_name}`
                    : "Sala de espera"}
              </h2>
              {category && inCategory && (
                <p className="text-sm text-text-tertiary">
                  Categoría {index + 1} de {playable.length}
                </p>
              )}
            </div>
            <div className="flex gap-3">
              {live.phase === "votando" && (
                <Stat label="Tiempo" value={remaining === null ? "–" : remaining > 0 ? `${remaining}s` : "⏰"} />
              )}
              {category && inCategory && <Stat label="Votaron" value={`${voters.size}/${Math.max(online.length, voters.size)}`} />}
              <Stat label="Conectados" value={String(online.length)} />
            </div>
          </div>

          <div className="flex gap-2">
            {category && inCategory && (
              <Button
                variant="ghost"
                className="h-14 shrink-0"
                disabled={!prev || busy}
                title={prev ? `Volver a: ${prev.title}` : "Es la primera categoría"}
                onClick={() => prev && void open(prev)}
              >
                ◀ Anterior
              </Button>
            )}
            {primary && (
              <Button onClick={() => void primary.run()} busy={busy} className="h-14 flex-1 text-base">
                {primary.label}
              </Button>
            )}
            {category && inCategory && live.phase !== "revelado" && (
              <Button
                variant="ghost"
                className="h-14 shrink-0"
                disabled={!next || busy}
                title={next ? `Saltar a: ${next.title}` : "Es la última categoría"}
                onClick={() => next && void open(next)}
              >
                Siguiente ▶
              </Button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <PhaseButton current={live.phase} phase="lobby" onClick={() => go({ phase: "lobby", spotlight_nominee_id: null })}>
              Sala de espera
            </PhaseButton>
            <PhaseButton current={live.phase} phase="tributo" onClick={() => go({ phase: "tributo", spotlight_nominee_id: null })}>
              🕯️ Tributo
            </PhaseButton>
            {category && (
              <>
                <PhaseButton current={live.phase} phase="presentando" onClick={() => open(category)}>
                  Presentar
                </PhaseButton>
                <PhaseButton current={live.phase} phase="votando" onClick={() => go({ phase: "votando", spotlight_nominee_id: null })}>
                  Votación
                </PhaseButton>
                <PhaseButton current={live.phase} phase="revelado" onClick={() => go({ phase: "revelado" })}>
                  Resultados
                </PhaseButton>
              </>
            )}
            <PhaseButton current={live.phase} phase="recuento" onClick={() => go({ phase: "recuento" })}>
              Recuento final
            </PhaseButton>
            <a
              href={`${BASE_PATH}/pantalla/`}
              target="_blank"
              rel="noreferrer"
              className="ml-auto rounded-xl border border-white/10 px-3 py-2 text-sm text-text-secondary hover:border-white/25"
            >
              Abrir pantalla TV ↗
            </a>
          </div>

          {/* Presentar nominado por nominado */}
          {category && live.phase === "presentando" && (
            <div className="flex flex-col gap-2 rounded-xl border border-white/8 bg-background/50 p-3">
              <div className="flex items-center justify-between">
                <p className="text-xs uppercase tracking-wider text-text-tertiary">Mostrar en grande en la TV</p>
                <div className="flex gap-1">
                  <Button variant="ghost" className="px-3 py-1.5" disabled={spotlightIndex <= 0} onClick={() => spot(spotlightIndex - 1)}>
                    ◀
                  </Button>
                  <Button
                    variant="ghost"
                    className="px-3 py-1.5"
                    disabled={spotlightIndex >= category.nominees.length - 1}
                    onClick={() => spot(spotlightIndex + 1)}
                  >
                    ▶
                  </Button>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Chip active={spotlightIndex < 0} onClick={() => spot(-1)}>
                  Todos
                </Chip>
                {category.nominees.map((n, i) => (
                  <Chip key={n.id} active={i === spotlightIndex} onClick={() => spot(i)}>
                    {n.key_label}. {n.title}
                    {n.media.length > 0 && " 📎"}
                  </Chip>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-4 text-sm text-text-secondary">
            <label className="flex items-center gap-2">
              Tiempo de votación
              <select
                value={live.voting_seconds}
                onChange={(e) => void go({ voting_seconds: Number(e.target.value) })}
                className="rounded-lg border border-white/10 bg-surface-secondary px-2 py-1"
              >
                {[15, 25, 30, 45, 60, 90, 120, 180, 300].map((s) => (
                  <option key={s} value={s}>
                    {s < 60 ? `${s} s` : `${s / 60} min`}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={autoReveal}
                onChange={(e) => {
                  setAutoReveal(e.target.checked);
                  localStorage.setItem(AUTO_REVEAL_KEY, e.target.checked ? "on" : "off");
                }}
                className="accent-amber-400"
              />
              Revelar resultados al acabarse el tiempo
            </label>
          </div>
          <ErrorText>{error}</ErrorText>
        </section>

        {(live.phase === "lobby" || live.phase === "tributo") && <TributeEditor room={room} live={live} />}

        {/* Resultados en vivo (solo los ve el admin) */}
        {category && inCategory && (
          <section className="rounded-2xl border border-white/6 bg-surface/70 p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-bold text-foreground">Resultados en vivo</h3>
              <Button
                variant="danger"
                className="px-3 py-1.5 text-xs"
                disabled={!votes.length}
                onClick={() => {
                  if (confirm(`¿Borrar los ${voters.size} votos de "${category.title}"?`)) void resetCategoryVotes(category.id);
                }}
              >
                Borrar votos de esta categoría
              </Button>
            </div>
            <ul className="flex flex-col gap-1.5">
              {computeScores(category.nominees, votes).map((s) => (
                <li key={s.nominee.id} className="flex items-center gap-3 text-sm">
                  <span className="w-5 font-mono text-text-muted">{s.place}.</span>
                  <span className="flex-1 truncate text-foreground">{s.nominee.title}</span>
                  <span className="text-xs text-text-muted">
                    🥇{s.firsts} 🥈{s.seconds} 🥉{s.thirds}
                  </span>
                  <span className="w-14 text-right font-mono font-bold text-gold-bright">{s.points} pts</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Todas las categorías */}
        <section className="rounded-2xl border border-white/6 bg-surface/70 p-5">
          <h3 className="mb-3 font-bold text-foreground">Ir a una categoría</h3>
          <ul className="grid gap-1.5 sm:grid-cols-2">
            {playable.map((c, i) => {
              const count = votersOf(allVotes, c.id).size;
              const isCurrent = c.id === category?.id && inCategory;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => void open(c)}
                    className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm transition-colors ${
                      isCurrent ? "bg-gold/15 text-foreground" : "text-text-secondary hover:bg-white/5"
                    }`}
                  >
                    <span className="w-5 font-mono text-xs text-text-muted">{i + 1}</span>
                    <span>{c.emoji}</span>
                    <span className="flex-1 truncate">{c.title}</span>
                    {count > 0 && <span className="text-xs text-emerald-400">✓ {count}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
          {categories.length > playable.length && (
            <p className="mt-3 text-xs text-text-muted">
              Sin nominaciones (no aparecen en la gala):{" "}
              {categories.filter((c) => !c.nominees.length).map((c) => c.title).join(", ")}
            </p>
          )}
          <div className="mt-4 border-t border-white/8 pt-4">
            <Button
              variant="danger"
              onClick={() => {
                if (confirm("¿Reiniciar la gala? Se borran TODOS los votos y se vuelve a la sala de espera.")) {
                  void resetGala(room).catch((err) => setError(errorMessage(err)));
                }
              }}
            >
              Reiniciar gala (borrar todos los votos)
            </Button>
          </div>
        </section>
      </div>

      <aside className="flex flex-col gap-6">
        {/* El admin también vota */}
        <section className="rounded-2xl border border-gold/25 bg-surface/80 p-4">
          <h3 className="mb-3 font-bold text-foreground">Tu voto</h3>
          <JoinForm room={room} embedded />
        </section>

        {/* Jugadores */}
        <section className="rounded-2xl border border-white/6 bg-surface/70 p-4">
          <h3 className="mb-3 font-bold text-foreground">
            Jugadores <span className="text-text-tertiary">({players.length})</span>
          </h3>
          {players.length === 0 && <p className="text-sm text-text-tertiary">Nadie se ha registrado todavía.</p>}
          <ul className="flex flex-col gap-2">
            {players.map((p) => (
              <li key={p.id} className="flex items-center gap-3">
                <span className="relative">
                  <PlayerAvatar name={p.name} src={p.avatar_url} className="h-9 w-9 text-xs" />
                  <span
                    className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-surface ${
                      onlineIds.has(p.id) ? "bg-emerald-400" : "bg-zinc-600"
                    }`}
                    title={onlineIds.has(p.id) ? "Conectado" : "Desconectado"}
                  />
                </span>
                <span className="flex-1 truncate text-sm text-foreground">{p.name}</span>
                {category && voters.has(p.id) && <span className="text-xs text-emerald-400">votó</span>}
                <button
                  type="button"
                  onClick={() => {
                    if (confirm(`¿Expulsar a ${p.name}? Se borran sus votos.`)) {
                      void kickPlayer(room, p.id).catch((err) => setError(errorMessage(err)));
                    }
                  }}
                  className="rounded-lg px-2 py-1 text-xs text-red-400 hover:bg-red-500/10"
                >
                  Expulsar
                </button>
              </li>
            ))}
          </ul>
        </section>
      </aside>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/8 bg-background/60 px-4 py-2 text-right">
      <p className="font-mono text-xl font-black tabular-nums text-foreground">{value}</p>
      <p className="text-[10px] uppercase tracking-wider text-text-tertiary">{label}</p>
    </div>
  );
}

function PhaseButton({
  current,
  phase,
  onClick,
  children,
}: {
  current: GalaPhaseDb;
  phase: GalaPhaseDb;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-xl border px-3 py-2 text-sm font-semibold transition-colors ${
        current === phase ? "border-gold bg-gold/20 text-gold-bright" : "border-white/10 text-text-secondary hover:border-gold/40"
      }`}
    >
      {children}
    </button>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`max-w-full truncate rounded-full border px-3 py-1 text-xs transition-colors ${
        active ? "border-gold bg-gold/20 text-gold-bright" : "border-white/10 text-text-secondary hover:border-white/25"
      }`}
    >
      {children}
    </button>
  );
}

