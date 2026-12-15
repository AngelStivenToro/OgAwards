"use client";

import { type ChangeEvent, type FormEvent, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { PlayerAvatar } from "@/components/lobby/player-avatar";
import { DEFAULT_ROOM_CODE } from "@/lib/awards-data";
import {
  joinLobby,
  loadSavedPlayer,
  registerPlayer,
  savePlayer,
  type LobbyPlayer,
} from "@/lib/lobby";

export function JoinForm({ room = DEFAULT_ROOM_CODE }: { room?: string }) {
  const [player, setPlayer] = useState<LobbyPlayer | null>(null);
  const [name, setName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Si ya se registró antes (recarga), vuelve a entrar automáticamente
  useEffect(() => {
    const saved = loadSavedPlayer();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved) setPlayer(saved);
  }, []);

  // Mantiene la presencia en la sala mientras esta pantalla esté abierta
  useEffect(() => {
    if (!player) return;
    return joinLobby(room, player);
  }, [player, room]);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!f.type.startsWith("image/")) {
      setError("El archivo debe ser una imagen.");
      return;
    }
    setError(null);
    setFile(f);
    setPreview(URL.createObjectURL(f));
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const clean = name.trim();
    if (clean.length < 2) {
      setError("Escribe tu nombre (mínimo 2 caracteres).");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const p = await registerPlayer(room, clean.slice(0, 24), file);
      savePlayer(p);
      setPlayer(p);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo salió mal, intenta de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  const leave = () => {
    savePlayer(null);
    setPlayer(null);
  };

  return (
    <div className="flex min-h-[calc(100dvh-5rem)] items-center justify-center px-5 py-10">
      <AnimatePresence mode="wait">
        {player ? (
          <motion.div
            key="joined"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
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
                Mira la pantalla principal. Mantén esta página abierta mientras empieza la gala.
              </p>
            </div>
            <button
              type="button"
              onClick={leave}
              className="rounded-full border border-white/10 px-5 py-2.5 text-sm text-text-secondary transition-colors hover:border-white/25 hover:text-foreground"
            >
              Salir de la sala
            </button>
          </motion.div>
        ) : (
          <motion.form
            key="form"
            onSubmit={onSubmit}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ type: "spring", stiffness: 260, damping: 24 }}
            className="flex w-full max-w-sm flex-col gap-7 rounded-[2rem] border border-white/6 bg-surface/80 p-7 shadow-2xl backdrop-blur-xl"
          >
            <div className="text-center">
              <p className="text-xs uppercase tracking-[0.3em] text-text-tertiary">Sala {room}</p>
              <h1 className="mt-2 text-3xl font-black tracking-tight text-gold-gradient">Únete a la gala</h1>
            </div>

            <label className="group relative mx-auto cursor-pointer">
              <input type="file" accept="image/*" onChange={onFile} className="sr-only" />
              <motion.div
                whileTap={{ scale: 0.95 }}
                className="relative flex h-32 w-32 items-center justify-center overflow-hidden rounded-full border-2 border-dashed border-gold/40 bg-gold/5 transition-colors group-hover:border-gold/70"
              >
                {preview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={preview} alt="Tu foto" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex flex-col items-center gap-1 text-gold/80">
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
                      <circle cx="12" cy="13" r="3" />
                    </svg>
                    <span className="text-xs">Tu foto</span>
                  </div>
                )}
              </motion.div>
              <span className="absolute -bottom-1 -right-1 flex h-9 w-9 items-center justify-center rounded-full bg-gold-metallic text-lg font-bold shadow-lg">
                +
              </span>
            </label>

            <div className="flex flex-col gap-2">
              <label htmlFor="player-name" className="text-xs font-medium uppercase tracking-wider text-text-tertiary">
                Tu nombre
              </label>
              <input
                id="player-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={24}
                autoComplete="nickname"
                placeholder="¿Cómo te conocen?"
                className="rounded-2xl border border-white/10 bg-surface-secondary px-4 py-3.5 text-base text-foreground outline-none transition-colors placeholder:text-text-muted focus:border-gold/60"
              />
            </div>

            <AnimatePresence>
              {error && (
                <motion.p
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="text-center text-sm text-red-400"
                >
                  {error}
                </motion.p>
              )}
            </AnimatePresence>

            <motion.button
              type="submit"
              disabled={loading}
              whileTap={{ scale: 0.97 }}
              className="bg-gold-metallic flex h-13 items-center justify-center rounded-2xl text-base font-bold tracking-wide disabled:opacity-60"
            >
              {loading ? (
                <motion.span
                  className="h-5 w-5 rounded-full border-2 border-black/30 border-t-black"
                  animate={{ rotate: 360 }}
                  transition={{ duration: 0.8, repeat: Infinity, ease: "linear" }}
                />
              ) : (
                "Entrar"
              )}
            </motion.button>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}
