"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { PlayerAvatar } from "@/components/lobby/player-avatar";
import { SHAPE_STYLES } from "@/lib/awards-data";
import { type CategoryWithNominees, submitTop3 } from "@/lib/gala-db";
import {
  type LiveRoom,
  computeScores,
  useCountdown,
  useGalaData,
  useRoom,
  useVotes,
  votersOf,
} from "@/lib/gala-live";
import type { LobbyPlayer } from "@/lib/lobby";
import { isSupabaseConfigured } from "@/lib/supabase";
import { FinalResults } from "./final-results";
import { MediaThumb } from "./media-view";
import { Tribute } from "./tribute";

const MEDALS = ["🥇", "🥈", "🥉"];

/** Lo que ve el jugador en su celular después de entrar a la sala. */
export function PlayerStage({
  room,
  player,
  onLeave,
}: {
  room: string;
  player: LobbyPlayer;
  onLeave: () => void;
}) {
  if (!isSupabaseConfigured) return <Waiting player={player} onLeave={onLeave} />;
  return <LivePlayerStage room={room} player={player} onLeave={onLeave} />;
}

function LivePlayerStage({ room, player, onLeave }: { room: string; player: LobbyPlayer; onLeave: () => void }) {
  const { room: live } = useRoom(room);
  const categories = useGalaData(room);
  const category = categories?.find((c) => c.id === live?.current_category_id) ?? null;

  if (!live || !categories) return <Waiting player={player} onLeave={onLeave} />;

  if (live.phase === "tributo") return <Tribute live={live} variant="phone" />;

  if (live.phase === "recuento") {
    return (
      <div className="w-full max-w-md">
        <h2 className="mb-2 text-center text-3xl font-black text-gold-gradient">¡Los ganadores!</h2>
        <FinalResults categories={categories} compact />
      </div>
    );
  }
  if (live.phase === "lobby" || !category) return <Waiting player={player} onLeave={onLeave} />;

  return <CategoryView key={category.id} live={live} category={category} player={player} />;
}

function Waiting({ player, onLeave }: { player: LobbyPlayer; onLeave: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: "spring", stiffness: 260, damping: 22 }}
      className="flex w-full max-w-sm flex-col items-center gap-6 text-center"
    >
      <div className="relative">
        {[0, 1].map((i) => (
          <motion.span
            key={i}
            aria-hidden
            className="absolute inset-0 rounded-full border border-gold/60"
            animate={{ scale: [1, 1.8], opacity: [0.6, 0] }}
            transition={{ duration: 2.2, repeat: Infinity, delay: i * 1.1, ease: "easeOut" }}
          />
        ))}
        <div className="rounded-full bg-linear-to-br from-gold-bright via-gold to-gold-deep p-1">
          <div className="rounded-full bg-background p-1">
            <PlayerAvatar name={player.name} src={player.avatar} className="h-32 w-32 text-4xl" />
          </div>
        </div>
      </div>
      <div>
        <p className="text-xs uppercase tracking-[0.3em] text-text-tertiary">¡Estás dentro!</p>
        <h1 className="mt-2 text-3xl font-bold text-gold-gradient">{player.name}</h1>
        <p className="mt-3 text-sm text-text-tertiary">
          Mira la pantalla principal. Cuando abran la votación, aquí podrás elegir tu Top 3.
        </p>
      </div>
      <button
        type="button"
        onClick={onLeave}
        className="rounded-full border border-white/10 px-5 py-2.5 text-sm text-text-secondary transition-colors hover:border-white/25 hover:text-foreground"
      >
        Salir de la sala
      </button>
    </motion.div>
  );
}

function CategoryView({ live, category, player }: { live: LiveRoom; category: CategoryWithNominees; player: LobbyPlayer }) {
  const votes = useVotes([category.id]);
  const mine = votes
    .filter((v) => v.player_id === player.id)
    .sort((a, b) => a.rank - b.rank)
    .map((v) => v.nominee_id);

  return (
    <div className="flex w-full max-w-md flex-col gap-5">
      <div className="text-center">
        <span className="text-5xl">{category.emoji}</span>
        <h1 className="mt-2 text-2xl font-black leading-tight text-gold-gradient">{category.title}</h1>
      </div>

      {/* Mismo componente en ambas fases: lo que el jugador elija mientras
          se presentan los nominados se conserva al abrir la votación. */}
      {(live.phase === "presentando" || live.phase === "votando") && (
        <VotePanel key="vote" live={live} category={category} player={player} submitted={mine} />
      )}

      {live.phase === "revelado" && <MyResult category={category} votes={votes} mine={mine} />}
    </div>
  );
}

function VotePanel({
  live,
  category,
  player,
  submitted,
}: {
  live: LiveRoom;
  category: CategoryWithNominees;
  player: LobbyPlayer;
  submitted: string[];
}) {
  const required = Math.min(3, category.nominees.length);
  const [ranking, setRanking] = useState<string[]>([]);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isOpen = live.phase === "votando";
  const remaining = useCountdown(live.phase_started_at, live.voting_seconds, isOpen);

  const hasVoted = submitted.length > 0 && !editing;

  // Avisa con vibración cuando se abre la votación
  useEffect(() => {
    if (isOpen && !hasVoted) navigator.vibrate?.([120, 60, 120]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const toggle = (id: string) => {
    setError(null);
    setRanking((r) => (r.includes(id) ? r.filter((x) => x !== id) : r.length < required ? [...r, id] : r));
  };

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      await submitTop3(category.id, player.id, ranking);
      setEditing(false);
      setRanking([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo enviar tu voto");
    } finally {
      setBusy(false);
    }
  };

  const byId = new Map(category.nominees.map((n) => [n.id, n]));

  return (
    <div className="flex flex-col gap-4">
      <div
        className={`flex items-center justify-between rounded-xl border px-4 py-2 ${
          isOpen ? "border-gold/40 bg-gold/15" : "border-white/10 bg-white/5"
        }`}
      >
        <span className={`text-sm font-semibold ${isOpen ? "text-gold-highlight" : "text-text-secondary"}`}>
          {hasVoted
            ? "✅ Voto enviado"
            : isOpen
              ? `🗳️ ¡Votación abierta! Elige tu Top ${required}`
              : `👀 Mira la pantalla y ve armando tu Top ${required}`}
        </span>
        {remaining !== null && (
          <span className={`font-mono text-lg font-black tabular-nums ${remaining <= 5 ? "text-rose-300" : "text-foreground"}`}>
            {remaining > 0 ? `${remaining}s` : "⏰"}
          </span>
        )}
      </div>

      {hasVoted ? (
        <>
          <ol className="flex flex-col gap-2">
            {submitted.map((id, i) => (
              <li key={id} className="flex items-center gap-3 rounded-xl border border-white/10 bg-surface/80 p-3">
                <span className="text-2xl">{MEDALS[i]}</span>
                <span className="flex-1 font-semibold text-foreground">{byId.get(id)?.title}</span>
                <span className="font-mono text-xs text-text-tertiary">{3 - i} pts</span>
              </li>
            ))}
          </ol>
          <button
            type="button"
            onClick={() => {
              setRanking(submitted);
              setEditing(true);
            }}
            className="rounded-xl border border-white/10 py-2.5 text-sm text-text-secondary hover:border-white/25"
          >
            Cambiar mi voto
          </button>
        </>
      ) : (
        <>
          <ul className="flex flex-col gap-2">
            {category.nominees.map((n) => {
              const pos = ranking.indexOf(n.id);
              const chosen = pos >= 0;
              return (
                <li key={n.id}>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={() => toggle(n.id)}
                    className={`flex w-full items-center gap-3 rounded-2xl border p-2.5 text-left transition-colors ${
                      chosen ? "border-gold bg-gold/15" : "border-white/10 bg-surface/80"
                    }`}
                  >
                    {n.media.length > 0 ? (
                      <MediaThumb media={n.media} className="h-14 w-20 shrink-0 rounded-xl" />
                    ) : (
                      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border font-mono font-bold ${SHAPE_STYLES[n.shape].badgeBg}`}>
                        {n.key_label}
                      </span>
                    )}
                    <span className="flex-1 text-sm font-semibold leading-snug text-foreground">{n.title}</span>
                    <AnimatePresence>
                      {chosen && (
                        <motion.span
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          exit={{ scale: 0 }}
                          className="shrink-0 text-3xl"
                        >
                          {MEDALS[pos]}
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </motion.button>
                </li>
              );
            })}
          </ul>
          {error && <p className="text-center text-sm text-red-400">{error}</p>}
          <div className="sticky bottom-3 flex gap-2">
            {editing && (
              <button
                type="button"
                onClick={() => {
                  setEditing(false);
                  setRanking([]);
                }}
                className="rounded-2xl border border-white/10 bg-background px-4 text-sm text-text-secondary"
              >
                Cancelar
              </button>
            )}
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              disabled={ranking.length !== required || busy || !isOpen}
              onClick={() => void send()}
              className="bg-gold-metallic h-13 flex-1 rounded-2xl text-base font-bold shadow-xl disabled:opacity-50"
            >
              {busy
                ? "Enviando…"
                : ranking.length !== required
                  ? `Elige ${required - ranking.length} más`
                  : isOpen
                    ? "Enviar mi Top 3"
                    : "Listo · espera a que abran la votación"}
            </motion.button>
          </div>
        </>
      )}
    </div>
  );
}

function MyResult({
  category,
  votes,
  mine,
}: {
  category: CategoryWithNominees;
  votes: ReturnType<typeof useVotes>;
  mine: string[];
}) {
  const voters = votersOf(votes, category.id).size;
  const scores = computeScores(category.nominees, votes);
  const winners = voters ? scores.filter((s) => s.place === 1) : [];
  const byId = new Map(category.nominees.map((n) => [n.id, n]));

  return (
    <div className="flex flex-col gap-4">
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 1.5, type: "spring" }}
        className="rounded-2xl border border-gold/50 bg-gold/15 p-5 text-center gold-glow"
      >
        <p className="text-xs uppercase tracking-[0.3em] text-gold-bright">{winners.length > 1 ? "Empate" : "Ganador"}</p>
        {winners.length ? (
          winners.map((w) => (
            <p key={w.nominee.id} className="mt-1 text-2xl font-black text-gold-gradient">
              🏆 {w.nominee.title}
            </p>
          ))
        ) : (
          <p className="mt-1 text-text-tertiary">Nadie votó</p>
        )}
        {winners[0] && <p className="mt-1 font-mono text-sm text-text-tertiary">{winners[0].points} puntos</p>}
      </motion.div>

      {mine.length > 0 && (
        <div>
          <p className="mb-2 text-xs uppercase tracking-wider text-text-tertiary">Tu Top 3</p>
          <ol className="flex flex-col gap-1.5">
            {mine.map((id, i) => (
              <li key={id} className="flex items-center gap-2 text-sm text-text-secondary">
                <span>{MEDALS[i]}</span>
                <span>{byId.get(id)?.title}</span>
                {winners.some((w) => w.nominee.id === id) && <span className="text-gold-bright">✓</span>}
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
