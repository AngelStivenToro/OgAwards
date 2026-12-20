"use client";

import { AnimatePresence, motion } from "motion/react";
import TvSection from "@/app/TvSection";
import { PlayerAvatar } from "@/components/lobby/player-avatar";
import { DEFAULT_ROOM_CODE, PHASE_LABELS, SHAPE_STYLES } from "@/lib/awards-data";
import type { CategoryWithNominees, NomineeWithMedia } from "@/lib/gala-db";
import {
  type LiveRoom,
  type NomineeScore,
  computeScores,
  playableCategories,
  useCountdown,
  useGalaData,
  usePlayers,
  useRoom,
  useVotes,
  votersOf,
} from "@/lib/gala-live";
import { type LobbyPlayer, isSupabaseConfigured, useLobbyPlayers } from "@/lib/lobby";
import { FinalResults } from "./final-results";
import { MediaStage, MediaThumb } from "./media-view";
import { Tribute } from "./tribute";

/** Pantalla principal (TV): cambia sola según lo que haga el admin. */
export function GalaStage({ room = DEFAULT_ROOM_CODE }: { room?: string }) {
  const lobbyPlayers = useLobbyPlayers(room);

  if (!isSupabaseConfigured) return <TvSection room={room} players={lobbyPlayers} />;
  return <LiveStage room={room} lobbyPlayers={lobbyPlayers} />;
}

function LiveStage({ room, lobbyPlayers }: { room: string; lobbyPlayers: LobbyPlayer[] }) {
  const { room: live } = useRoom(room);
  const categories = useGalaData(room);

  const category = categories?.find((c) => c.id === live?.current_category_id) ?? null;

  if (!live || !categories) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <span className="h-10 w-10 animate-spin rounded-full border-2 border-gold/30 border-t-gold" />
      </div>
    );
  }
  if (live.phase === "tributo") return <Tribute live={live} />;
  if (live.phase === "recuento") return <FinalResults categories={categories} />;
  if (live.phase === "lobby" || !category) return <TvSection room={room} players={lobbyPlayers} />;

  return (
    <CategoryStage
      key={category.id}
      live={live}
      category={category}
      categories={categories}
      lobbyPlayers={lobbyPlayers}
    />
  );
}

function CategoryStage({
  live,
  category,
  categories,
  lobbyPlayers,
}: {
  live: LiveRoom;
  category: CategoryWithNominees;
  categories: CategoryWithNominees[];
  lobbyPlayers: LobbyPlayer[];
}) {
  const votes = useVotes([category.id]);
  const { players } = usePlayers(live.code);
  const voters = votersOf(votes, category.id);
  const playable = playableCategories(categories);
  const number = playable.findIndex((c) => c.id === category.id) + 1;
  const spotlight = category.nominees.find((n) => n.id === live.spotlight_nominee_id) ?? null;
  const remaining = useCountdown(live.phase_started_at, live.voting_seconds, live.phase === "votando");

  return (
    <section className="relative mx-auto flex min-h-[calc(100dvh-6rem)] w-[95%] max-w-[1600px] flex-col gap-6 py-6">
      {/* Encabezado de la categoría */}
      <motion.header
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative flex flex-col items-center gap-3 text-center"
      >
        <motion.span
          initial={{ scale: 0.4, rotate: -12 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 220, damping: 14 }}
          className="text-7xl drop-shadow-[0_10px_40px_rgba(245,197,66,0.45)] xl:text-8xl"
        >
          {category.emoji}
        </motion.span>
        <p className="rounded-full border border-gold/30 bg-gold/10 px-4 py-1 font-mono text-xs uppercase tracking-[0.3em] text-gold-bright sm:text-sm">
          Categoría {number} de {playable.length} · {PHASE_LABELS[live.phase]}
        </p>
        <h1 className="max-w-5xl text-balance text-5xl font-black leading-[1.05] tracking-tight text-gold-gradient lg:text-7xl xl:text-8xl">
          {category.title}
        </h1>
        {category.subtitle && <p className="max-w-3xl text-balance text-xl text-text-secondary">{category.subtitle}</p>}

        {live.phase === "votando" && (
          <div className="mt-2 flex items-center gap-4 xl:absolute xl:right-0 xl:top-1/2 xl:mt-0 xl:-translate-y-1/2">
            <VoterCount voted={voters.size} online={Math.max(lobbyPlayers.length, voters.size)} />
            <Countdown remaining={remaining} total={live.voting_seconds} />
          </div>
        )}
      </motion.header>

      <div className="mx-auto h-px w-2/3 bg-linear-to-r from-transparent via-gold/50 to-transparent" />

      <div className="min-h-0 flex-1">
        <AnimatePresence mode="wait">
          {live.phase === "revelado" ? (
            <motion.div key="results" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <Results scores={computeScores(category.nominees, votes)} totalVoters={voters.size} />
            </motion.div>
          ) : spotlight && live.phase === "presentando" ? (
            <motion.div
              key={`spot-${spotlight.id}`}
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              className="h-full"
            >
              <Spotlight nominee={spotlight} />
            </motion.div>
          ) : (
            <motion.div key="grid" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <NomineeGrid nominees={category.nominees} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {live.phase === "votando" && voters.size > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-2">
          <span className="mr-2 text-xs uppercase tracking-wider text-text-tertiary">Ya votaron</span>
          <AnimatePresence>
            {players
              .filter((p) => voters.has(p.id))
              .map((p) => (
                <motion.span
                  key={p.id}
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  title={p.name}
                  className="rounded-full ring-2 ring-emerald-400/70"
                >
                  <PlayerAvatar name={p.name} src={p.avatar_url} className="h-10 w-10 text-xs" />
                </motion.span>
              ))}
          </AnimatePresence>
        </div>
      )}
    </section>
  );
}

/** Columnas y tamaños según cuántos nominados haya: pocos = enormes. */
function gridLayout(count: number) {
  if (count <= 2) return { cols: "md:grid-cols-2", title: "text-4xl xl:text-6xl", badge: "h-20 w-20 text-4xl", body: "text-xl" };
  if (count === 3) return { cols: "md:grid-cols-3", title: "text-3xl xl:text-5xl", badge: "h-20 w-20 text-4xl", body: "text-xl" };
  if (count === 4) return { cols: "md:grid-cols-2 xl:grid-cols-4", title: "text-3xl xl:text-4xl", badge: "h-16 w-16 text-3xl", body: "text-lg" };
  if (count <= 6) return { cols: "md:grid-cols-3", title: "text-2xl xl:text-4xl", badge: "h-16 w-16 text-3xl", body: "text-lg" };
  if (count <= 8) return { cols: "md:grid-cols-3 xl:grid-cols-4", title: "text-2xl xl:text-3xl", badge: "h-14 w-14 text-2xl", body: "text-base" };
  return { cols: "md:grid-cols-4 xl:grid-cols-5", title: "text-xl xl:text-2xl", badge: "h-12 w-12 text-xl", body: "text-sm" };
}

function NomineeGrid({ nominees }: { nominees: NomineeWithMedia[] }) {
  const layout = gridLayout(nominees.length);
  return (
    <ul className={`grid auto-rows-fr grid-cols-1 gap-5 sm:grid-cols-2 xl:gap-6 ${layout.cols}`}>
      {nominees.map((n, i) => {
        const style = SHAPE_STYLES[n.shape];
        const hasMedia = n.media.length > 0;
        return (
          <motion.li
            key={n.id}
            initial={{ opacity: 0, y: 40, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ delay: i * 0.08, type: "spring", stiffness: 220, damping: 22 }}
            className="relative flex flex-col items-center overflow-hidden rounded-[1.75rem] border border-white/10 bg-linear-to-b from-surface-elevated/90 to-surface/80 text-center shadow-[0_24px_60px_-28px_rgba(0,0,0,0.9)] backdrop-blur-xl"
          >
            {/* Color de la opción: brillo de fondo + franja superior */}
            <div className={`pointer-events-none absolute inset-0 bg-linear-to-b ${style.cardTint}`} />
            <div className={`absolute inset-x-0 top-0 z-10 h-1.5 bg-linear-to-r ${style.barColor}`} />

            {hasMedia && <MediaThumb media={n.media} className="aspect-video w-full" />}

            <span className={`relative z-10 rounded-2xl bg-background shadow-xl ${hasMedia ? "-mt-9" : "mt-8"}`}>
              <span
                className={`flex items-center justify-center rounded-2xl border-2 font-mono font-black ${layout.badge} ${style.badgeBg}`}
              >
                {n.key_label}
              </span>
            </span>

            <div className="relative flex flex-1 flex-col items-center justify-center gap-2 px-5 pb-7 pt-4">
              <p className={`text-balance font-black leading-[1.1] tracking-tight text-foreground ${layout.title}`}>
                {n.title}
              </p>
              {n.protagonist && <p className={`font-semibold text-gold-bright ${layout.body}`}>{n.protagonist}</p>}
              {n.context && (
                <p className={`line-clamp-3 text-balance text-text-tertiary ${layout.body}`}>{n.context}</p>
              )}
            </div>
          </motion.li>
        );
      })}
    </ul>
  );
}

function Spotlight({ nominee }: { nominee: NomineeWithMedia }) {
  const style = SHAPE_STYLES[nominee.shape];
  const hasMedia = nominee.media.length > 0;
  return (
    <div className={`grid h-full gap-8 ${hasMedia ? "lg:grid-cols-[1fr_1.6fr]" : ""}`}>
      <div className={`flex flex-col justify-center gap-5 ${hasMedia ? "" : "min-h-[55vh] items-center text-center"}`}>
        <span
          className={`flex h-20 w-20 items-center justify-center rounded-3xl border font-mono text-4xl font-black ${style.badgeBg}`}
        >
          {nominee.key_label}
        </span>
        <h2 className={`text-balance font-black leading-[1.05] tracking-tight text-foreground ${hasMedia ? "text-5xl lg:text-6xl" : "text-6xl lg:text-8xl"}`}>{nominee.title}</h2>
        {nominee.protagonist && <p className="text-2xl font-semibold text-gold-bright">{nominee.protagonist}</p>}
        {nominee.context && <p className="max-w-3xl text-balance text-2xl text-text-secondary">{nominee.context}</p>}
      </div>
      {hasMedia && (
        <div className="h-[65vh]">
          <MediaStage key={nominee.id} media={nominee.media} autoPlay />
        </div>
      )}
    </div>
  );
}

function Countdown({ remaining, total }: { remaining: number | null; total: number }) {
  const value = remaining ?? total;
  const pct = Math.max(0, Math.min(1, value / total));
  const urgent = value <= 5;
  const r = 44;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative h-28 w-28">
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="8" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke={urgent ? "#fb7185" : "#f5c542"}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          className="transition-[stroke-dashoffset] duration-300"
        />
      </svg>
      <span
        className={`absolute inset-0 flex items-center justify-center font-mono text-4xl font-black tabular-nums ${
          urgent ? "animate-pulse text-rose-300" : "text-foreground"
        }`}
      >
        {value === 0 ? "⏰" : value}
      </span>
    </div>
  );
}

function VoterCount({ voted, online }: { voted: number; online: number }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-surface-secondary/70 px-6 py-3 text-right">
      <p className="font-mono text-4xl font-black tabular-nums text-foreground">
        {voted}
        <span className="text-2xl text-text-tertiary">/{online}</span>
      </p>
      <p className="text-[11px] uppercase tracking-wider text-text-tertiary">Votaron</p>
    </div>
  );
}

const PODIUM = [
  { place: 2, height: "h-40", medal: "🥈", delay: 0.6 },
  { place: 1, height: "h-56", medal: "🥇", delay: 1.4 },
  { place: 3, height: "h-28", medal: "🥉", delay: 0 },
];

function Results({ scores, totalVoters }: { scores: NomineeScore[]; totalVoters: number }) {
  if (totalVoters === 0) {
    return <p className="py-24 text-center text-2xl text-text-tertiary">Nadie votó en esta categoría.</p>;
  }
  const max = Math.max(...scores.map((s) => s.points), 1);
  const top = scores.slice(0, 3);
  const winners = scores.filter((s) => s.place === 1);

  return (
    <div className="grid gap-10 xl:grid-cols-[1.3fr_1fr]">
      {/* Podio */}
      <div className="flex flex-col items-center justify-end gap-6">
        <motion.p
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 2, type: "spring" }}
          className="text-center text-sm uppercase tracking-[0.4em] text-gold-bright"
        >
          {winners.length > 1 ? "¡Empate en el primer lugar!" : "Ganador"}
        </motion.p>
        <div className="flex w-full items-end justify-center gap-4">
          {PODIUM.map(({ place, height, medal, delay }) => {
            const s = top[place - 1];
            if (!s) return <div key={place} className="w-1/3" />;
            return (
              <motion.div
                key={s.nominee.id}
                initial={{ opacity: 0, y: 80 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay, type: "spring", stiffness: 160, damping: 18 }}
                className="flex w-1/3 max-w-xs flex-col items-center gap-3"
              >
                {s.nominee.media.length > 0 && (
                  <MediaThumb
                    media={s.nominee.media}
                    className={`aspect-video w-full rounded-2xl ${place === 1 ? "gold-glow-strong" : ""}`}
                  />
                )}
                <p className={`text-center font-bold leading-snug ${place === 1 ? "text-2xl text-gold-gradient" : "text-lg text-foreground"}`}>
                  {s.nominee.title}
                </p>
                <div
                  className={`flex w-full flex-col items-center justify-start gap-1 rounded-t-2xl border border-b-0 pt-4 ${height} ${
                    place === 1 ? "border-gold/60 bg-gold/20" : "border-white/10 bg-white/5"
                  }`}
                >
                  <span className="text-4xl">{medal}</span>
                  <span className="font-mono text-2xl font-black text-foreground">{s.points} pts</span>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Tabla completa */}
      <motion.ul
        initial={{ opacity: 0, x: 30 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 2.2 }}
        className="flex flex-col gap-2.5"
      >
        {scores.map((s) => (
          <li key={s.nominee.id} className="rounded-xl border border-white/8 bg-surface/80 px-4 py-2.5">
            <div className="flex items-center gap-3">
              <span className="w-6 font-mono text-sm font-bold text-text-tertiary">{s.place}.</span>
              <span className="flex-1 truncate font-semibold text-foreground">{s.nominee.title}</span>
              <span className="font-mono text-sm font-bold text-gold-bright">{s.points} pts</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/8">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${(s.points / max) * 100}%` }}
                transition={{ delay: 2.4, duration: 0.9 }}
                className={`h-full rounded-full bg-linear-to-r ${SHAPE_STYLES[s.nominee.shape].barColor}`}
              />
            </div>
            <p className="mt-1 text-[11px] text-text-muted">
              🥇 {s.firsts} · 🥈 {s.seconds} · 🥉 {s.thirds}
            </p>
          </li>
        ))}
      </motion.ul>
    </div>
  );
}
