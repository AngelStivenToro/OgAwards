"use client";

import { motion } from "motion/react";
import type { CategoryWithNominees } from "@/lib/gala-db";
import { computeScores, playableCategories, useVotes, votersOf } from "@/lib/gala-live";
import { MediaThumb } from "./media-view";

/** Recuento final: el ganador de cada categoría. */
export function FinalResults({
  categories,
  compact = false,
}: {
  categories: CategoryWithNominees[];
  compact?: boolean;
}) {
  const playable = playableCategories(categories);
  const votes = useVotes(playable.map((c) => c.id));

  return (
    <section className={`mx-auto flex w-[95%] max-w-[1600px] flex-col gap-8 ${compact ? "py-4" : "py-10"}`}>
      {!compact && (
        <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="text-center">
          <p className="text-sm uppercase tracking-[0.4em] text-gold-bright">OG Awards 2026</p>
          <h1 className="mt-2 text-6xl font-black tracking-tight text-gold-gradient">Los ganadores</h1>
        </motion.div>
      )}

      <ul className={`grid gap-4 ${compact ? "" : "sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"}`}>
        {playable.map((cat, i) => {
          const voters = votersOf(votes, cat.id).size;
          const winners = voters
            ? computeScores(
                cat.nominees,
                votes.filter((v) => v.category_id === cat.id)
              ).filter((s) => s.place === 1)
            : [];
          return (
            <motion.li
              key={cat.id}
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: compact ? 0 : i * 0.08 }}
              className="flex flex-col overflow-hidden rounded-2xl border border-gold/20 bg-surface/85"
            >
              {!compact && winners[0] && winners[0].nominee.media.length > 0 && (
                <MediaThumb media={winners[0].nominee.media} className="aspect-video w-full" />
              )}
              <div className="flex flex-col gap-1 p-4">
                <p className="text-xs uppercase tracking-wider text-text-tertiary">
                  {cat.emoji} {cat.title}
                </p>
                {winners.length ? (
                  winners.map((w) => (
                    <p key={w.nominee.id} className="text-lg font-bold leading-snug text-gold-gradient">
                      🏆 {w.nominee.title}
                    </p>
                  ))
                ) : (
                  <p className="text-sm text-text-muted">Sin votos</p>
                )}
                {winners[0] && (
                  <p className="font-mono text-xs text-text-tertiary">
                    {winners[0].points} pts · {voters} {voters === 1 ? "votante" : "votantes"}
                  </p>
                )}
              </div>
            </motion.li>
          );
        })}
      </ul>
    </section>
  );
}
