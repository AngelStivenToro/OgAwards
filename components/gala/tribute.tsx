"use client";

import { useEffect, useState } from "react";
import { motion } from "motion/react";
import type { MediaRow } from "@/lib/database.types";
import type { LiveRoom } from "@/lib/gala-live";
import { mediaUrl } from "@/lib/media";
import { supabase } from "@/lib/supabase";

/** URL de la foto del homenaje (o null si no hay). */
function useTributePhoto(mediaId: string | null) {
  const [photo, setPhoto] = useState<{ id: string; url: string } | null>(null);
  useEffect(() => {
    if (!mediaId || !supabase) return;
    let active = true;
    void supabase
      .from("media")
      .select("storage_path")
      .eq("id", mediaId)
      .maybeSingle<Pick<MediaRow, "storage_path">>()
      .then(({ data }) => {
        if (active && data) setPhoto({ id: mediaId, url: mediaUrl(data) });
      });
    return () => {
      active = false;
    };
  }, [mediaId]);
  return photo && photo.id === mediaId ? photo.url : null;
}

/** Llama de vela animada. */
function Candle({ delay = 0, className = "" }: { delay?: number; className?: string }) {
  return (
    <div className={`flex flex-col items-center ${className}`} aria-hidden>
      <div className="relative h-12 w-6">
        <motion.span
          className="absolute inset-x-0 bottom-0 mx-auto block h-10 w-4 rounded-[50%_50%_45%_45%/65%_65%_35%_35%] bg-linear-to-t from-amber-500 via-amber-300 to-yellow-50 blur-[0.5px]"
          animate={{ scaleY: [1, 1.12, 0.94, 1.06, 1], scaleX: [1, 0.92, 1.05, 0.96, 1], rotate: [0, 2, -2, 1, 0] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut", delay }}
          style={{ transformOrigin: "50% 100%" }}
        />
        <motion.span
          className="absolute -inset-6 rounded-full bg-amber-300/25 blur-xl"
          animate={{ opacity: [0.5, 0.9, 0.6, 0.8, 0.5] }}
          transition={{ duration: 2.4, repeat: Infinity, delay }}
        />
      </div>
      <div className="h-16 w-7 rounded-t-sm bg-linear-to-b from-zinc-100 to-zinc-300 shadow-[inset_-4px_0_8px_rgba(0,0,0,0.15)]" />
    </div>
  );
}

/** Homenaje en memoria (fase "tributo"). */
export function Tribute({ live, variant = "tv" }: { live: LiveRoom; variant?: "tv" | "phone" }) {
  const photo = useTributePhoto(live.tribute_media_id);
  const tv = variant === "tv";

  return (
    <motion.section
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 2.2, ease: "easeOut" }}
      className={`relative flex w-full flex-col items-center justify-center overflow-hidden text-center ${
        tv ? "min-h-[calc(100dvh-6rem)] px-6 py-10" : "max-w-sm gap-0 py-4"
      }`}
    >
      {/* Luz tenue de fondo */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(255,200,120,0.10),transparent_65%)]" />

      <motion.p
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.8, duration: 1.4 }}
        className={`relative uppercase tracking-[0.5em] text-amber-100/70 ${tv ? "text-lg" : "text-xs"}`}
      >
        En memoria de
      </motion.p>

      <motion.div
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 1.2, duration: 1.8, ease: "easeOut" }}
        className={`relative ${tv ? "my-8" : "my-5"}`}
      >
        <div className="absolute -inset-4 rounded-full bg-amber-200/10 blur-2xl" />
        <div className="relative rounded-full bg-linear-to-br from-amber-100 via-gold to-gold-deep p-[3px]">
          <div className="rounded-full bg-background p-1.5">
            {photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={photo}
                alt={live.tribute_name}
                className={`rounded-full object-cover ${tv ? "h-72 w-72 xl:h-96 xl:w-96" : "h-40 w-40"}`}
              />
            ) : (
              <div
                className={`flex items-center justify-center rounded-full bg-surface-secondary ${
                  tv ? "h-72 w-72 text-9xl xl:h-96 xl:w-96" : "h-40 w-40 text-6xl"
                }`}
              >
                🕊️
              </div>
            )}
          </div>
        </div>
      </motion.div>

      <motion.h1
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 2, duration: 1.6 }}
        className={`relative font-black tracking-tight text-gold-gradient ${tv ? "text-7xl xl:text-9xl" : "text-5xl"}`}
      >
        {live.tribute_name}
      </motion.h1>

      {live.tribute_message && (
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 3, duration: 2 }}
          className={`relative max-w-3xl text-balance leading-relaxed text-text-secondary ${
            tv ? "mt-8 text-2xl xl:text-3xl" : "mt-4 text-base"
          }`}
        >
          {live.tribute_message}
        </motion.p>
      )}

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 3.8, duration: 2 }}
        className={`relative flex items-end ${tv ? "mt-12 gap-10" : "mt-6 gap-6 scale-75"}`}
      >
        <Candle delay={0} />
        <Candle delay={0.7} className="-translate-y-3" />
        <Candle delay={1.3} />
      </motion.div>

      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 4.6, duration: 2 }}
        className={`relative uppercase tracking-[0.4em] text-amber-100/50 ${tv ? "mt-10 text-base" : "mt-4 text-[11px]"}`}
      >
        Siempre OG · 🤍
      </motion.p>
    </motion.section>
  );
}
