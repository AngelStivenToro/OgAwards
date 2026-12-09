"use client";

import Link from "next/link";
import { GalaHeader } from "@/components/gala-header";
import { useAwards } from "@/components/awards-provider";
import { SHAPE_STYLES } from "@/lib/awards-data";

export default function RecuentoPage() {
  const { categories, participants, resetGala } = useAwards();

  const totalNightVotes = categories.reduce(
    (sum, cat) => sum + cat.nominees.reduce((cSum, n) => cSum + n.votes, 0),
    0
  );

  // Top nominees overall across all categories for the Grand Podium
  const allNomineesRanked = categories
    .flatMap((cat) =>
      cat.nominees.map((nom) => ({
        ...nom,
        categoryTitle: cat.title,
        categoryEmoji: cat.emoji,
        categoryTag: cat.tag,
      }))
    )
    .sort((a, b) => b.votes - a.votes);

  const firstPlace = allNomineesRanked[0];
  const secondPlace = allNomineesRanked[1];
  const thirdPlace = allNomineesRanked[2];

  // Visual podium order: 2nd (left), 1st (center), 3rd (right)
  const podiumSlots = [
    { rank: 2, item: secondPlace, heightClass: "md:mt-8", medal: "🥈" },
    { rank: 1, item: firstPlace, heightClass: "md:mt-0", medal: "🥇" },
    { rank: 3, item: thirdPlace, heightClass: "md:mt-12", medal: "🥉" },
  ].filter((slot) => Boolean(slot.item));

  return (
    <div className="flex min-h-screen flex-col">
      <GalaHeader />

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-10 px-4 py-8 sm:px-6 sm:py-10">
        {/* Finale Hero & Night Metrics */}
        <section className="relative overflow-hidden rounded-3xl border border-gold/30 bg-surface p-6 text-center sm:p-10 gold-glow-strong">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,216,77,0.16),transparent_60%)]" />

          <div className="relative z-10 mx-auto max-w-3xl space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-gold/15 px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-gold-bright">
              <span>Recuento Oficial de la Gala</span>
            </div>

            <h1 className="text-4xl font-black tracking-tight sm:text-5xl lg:text-6xl">
              Podio y{" "}
              <span className="text-gold-gradient">Ganadores Finales</span>
            </h1>

            <p className="text-sm text-zinc-300 sm:text-base">
              Resumen definitivo de los momentos más votados, chistes
              inmortales y leyendas coronadas por el grupo.
            </p>

            <div className="mx-auto grid max-w-2xl grid-cols-3 gap-3 pt-4">
              <div className="rounded-2xl border border-gold/20 bg-background/80 p-3.5">
                <p className="flex items-center justify-center gap-1.5 text-[11px] uppercase tracking-wider text-muted">
                  <span>Votos</span>
                </p>
                <p className="mt-1 font-mono text-2xl font-black text-gold-bright sm:text-3xl">
                  {totalNightVotes}
                </p>
              </div>
              <div className="rounded-2xl border border-gold/20 bg-background/80 p-3.5">
                <p className="flex items-center justify-center gap-1.5 text-[11px] uppercase tracking-wider text-muted">
                  <span>Premios</span>
                </p>
                <p className="mt-1 font-mono text-2xl font-black text-foreground sm:text-3xl">
                  {categories.length}
                </p>
              </div>
              <div className="rounded-2xl border border-gold/20 bg-background/80 p-3.5">
                <p className="flex items-center justify-center gap-1.5 text-[11px] uppercase tracking-wider text-muted">
                  <span>Amigos</span>
                </p>
                <p className="mt-1 font-mono text-2xl font-black text-foreground sm:text-3xl">
                  {participants.length}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Top 3 Grand Podium */}
        <section className="space-y-5">
          <div className="text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-gold-bright">
              Lo Más Votado de la Noche
            </p>
            <h2 className="mt-1 text-2xl font-extrabold sm:text-3xl">
              Podio Dorado Top 3
            </h2>
          </div>

          <div className="grid gap-4 md:grid-cols-3 md:items-start">
            {podiumSlots.map(({ rank, item, heightClass, medal }) => {
              const isFirst = rank === 1;
              return (
                <div
                  key={item.id}
                  className={`${heightClass} relative flex flex-col justify-between rounded-3xl border p-6 transition-transform ${
                    isFirst
                      ? "border-gold-bright bg-surface-elevated gold-glow-strong"
                      : "border-white/15 bg-surface"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 rounded-full border border-gold/30 bg-gold/10 px-3 py-1 font-mono text-xs font-bold text-gold-bright">
                        <span>{medal}</span>
                        <span>PUESTO #{rank}</span>
                      </span>
                    </div>

                    <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-muted">
                      {item.categoryEmoji} {item.categoryTitle}
                    </p>
                    <h3 className="mt-1 text-xl font-black leading-snug text-foreground">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm font-semibold text-gold-bright">
                      {item.protagonist}
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                      {item.context}
                    </p>
                  </div>

                  <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4">
                    <span className="text-xs text-muted">Total de votos</span>
                    <span className="font-mono text-xl font-black text-gold-bright">
                      {item.votes}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Category-by-Category Breakdown */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-gold-bright">
                Desglose Oficial
              </p>
              <h2 className="mt-1 text-2xl font-extrabold">
                Ganadores por Categoría
              </h2>
            </div>
            <p className="text-xs text-muted">
              Resultados calculados con los votos actuales de la sala
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {categories.map((cat) => {
              const catTotal = cat.nominees.reduce((s, n) => s + n.votes, 0);
              const sorted = [...cat.nominees].sort(
                (a, b) => b.votes - a.votes
              );
              const winner = sorted[0];

              return (
                <div
                  key={cat.id}
                  className="rounded-3xl border border-gold/20 bg-surface p-6 gold-glow"
                >
                  <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4">
                    <div className="flex items-center gap-3">
                      <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-gold/30 bg-gold/10 text-xl">
                        {cat.emoji}
                      </span>
                      <div>
                        <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-gold-bright">
                          Categoría #{cat.number} • {cat.tag}
                        </span>
                        <h3 className="text-lg font-bold text-foreground">
                          {cat.title}
                        </h3>
                      </div>
                    </div>
                    <span className="rounded-full bg-background px-3 py-1 font-mono text-xs text-zinc-300">
                      {catTotal} votos
                    </span>
                  </div>

                  {/* Winner Spotlight */}
                  {winner && (
                    <div className="mt-4 rounded-2xl border border-gold/40 bg-gold/10 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-gold-bright">
                          Ganador
                        </span>
                        <span className="font-mono text-xs font-bold text-gold-bright">
                          {catTotal > 0
                            ? `${Math.round((winner.votes / catTotal) * 100)}%`
                            : "0%"}
                        </span>
                      </div>
                      <p className="mt-1.5 text-base font-extrabold text-foreground">
                        {winner.title}
                      </p>
                      <p className="mt-0.5 text-xs font-semibold text-gold-bright">
                        {winner.protagonist}
                      </p>
                    </div>
                  )}

                  {/* Full Nominee Bars */}
                  <div className="mt-4 space-y-2.5">
                    {sorted.map((nom) => {
                      const pct =
                        catTotal > 0
                          ? Math.round((nom.votes / catTotal) * 100)
                          : 0;
                      const st = SHAPE_STYLES[nom.shape];
                      return (
                        <div key={nom.id} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="truncate pr-3 font-medium text-zinc-300">
                              <strong className="text-gold-bright">
                                {nom.keyLabel}.
                              </strong>{" "}
                              {nom.protagonist} — {nom.title}
                            </span>
                            <span className="shrink-0 font-mono font-semibold text-zinc-200">
                              {nom.votes} ({pct}%)
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                            <div
                              className={`h-full rounded-full bg-gradient-to-r ${st.barColor}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Bottom Actions */}
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-surface p-5">
          <div>
            <p className="text-sm font-bold text-foreground">
              ¿Quieren jugar otra ronda o probar desde cero?
            </p>
            <p className="text-xs text-muted">
              Puedes reiniciar los votos de demostración o volver a la pantalla
              principal.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={resetGala}
              className="rounded-full border border-white/15 bg-background px-5 py-2.5 text-xs font-semibold text-zinc-300 transition-colors hover:border-rose-400/50 hover:text-rose-300"
            >
              Reiniciar Gala Demo
            </button>
            <Link
              href="/pantalla"
              className="bg-gold-metallic inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-extrabold"
            >
              <span>Volver a Pantalla TV</span>
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
