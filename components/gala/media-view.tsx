"use client";

import { useState } from "react";
import type { NomineeWithMedia } from "@/lib/gala-db";
import { mediaUrl } from "@/lib/media";

type Media = NomineeWithMedia["media"][number];

/** Miniatura del primer archivo del nominado (o null si no tiene). */
export function MediaThumb({ media, className = "" }: { media: Media[]; className?: string }) {
  const first = media[0];
  if (!first) return null;
  const extra = media.length > 1 ? media.length - 1 : 0;
  return (
    <div className={`relative overflow-hidden bg-black/50 ${className}`}>
      {first.kind === "image" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={mediaUrl(first)} alt={first.title} className="h-full w-full object-cover" />
      ) : first.kind === "video" ? (
        <>
          <video src={`${mediaUrl(first)}#t=0.5`} muted playsInline preload="metadata" className="h-full w-full object-cover" />
          <span className="absolute inset-0 flex items-center justify-center text-3xl text-white/90 drop-shadow">▶</span>
        </>
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-linear-to-br from-gold/25 to-gold-deep/10 text-3xl">
          🎵
        </div>
      )}
      {extra > 0 && (
        <span className="absolute bottom-1.5 right-1.5 rounded-full bg-black/70 px-2 py-0.5 text-[11px] font-semibold text-white">
          +{extra}
        </span>
      )}
    </div>
  );
}

/** Vista grande: archivo principal + tira para cambiar entre archivos. */
export function MediaStage({ media, autoPlay = false }: { media: Media[]; autoPlay?: boolean }) {
  const [index, setIndex] = useState(0);
  const current = media[Math.min(index, media.length - 1)];
  if (!current) return null;
  const url = mediaUrl(current);

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-3xl border border-white/8 bg-black/60">
        {current.kind === "image" ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={current.id} src={url} alt={current.title} className="max-h-full max-w-full object-contain" />
        ) : current.kind === "video" ? (
          <video key={current.id} src={url} controls autoPlay={autoPlay} playsInline className="max-h-full max-w-full" />
        ) : (
          <div key={current.id} className="flex w-full max-w-xl flex-col items-center gap-5 p-8 text-center">
            <span className="text-7xl">🎵</span>
            <div>
              <p className="text-2xl font-bold text-foreground">{current.title}</p>
              {current.artist && <p className="mt-1 text-text-tertiary">{current.artist}</p>}
            </div>
            <audio src={url} controls autoPlay={autoPlay} className="w-full" />
          </div>
        )}
      </div>
      {media.length > 1 && (
        <div className="flex shrink-0 gap-2 overflow-x-auto pb-1">
          {media.map((m, i) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setIndex(i)}
              className={`h-16 w-24 shrink-0 overflow-hidden rounded-xl border-2 transition-colors ${
                i === index ? "border-gold" : "border-transparent opacity-60 hover:opacity-100"
              }`}
            >
              <MediaThumb media={[m]} className="h-full w-full" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
