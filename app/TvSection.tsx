"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "motion/react";
import { QRCodeSVG } from "qrcode.react";
import { PlayerAvatar } from "@/components/lobby/player-avatar";
import { DEFAULT_ROOM_CODE } from "@/lib/awards-data";
import { isSupabaseConfigured, type LobbyPlayer } from "@/lib/lobby";
import { playJoin, playLeave, unlockAudio } from "@/lib/sounds";
import { BASE_PATH } from "@/lib/supabase";

type Toast = { key: number; kind: "join" | "leave"; player: LobbyPlayer };

const SOUND_KEY = "og-lobby-sound";

const LAN_HOST = process.env.NEXT_PUBLIC_LAN_HOST ?? "";
const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];

/**
 * URL actual + ?join=1 (solo en el cliente, sin desajustes de hidratación).
 * Si la TV abrió la app en "localhost", el QR usa la IP de la red local:
 * "localhost" en el celular apuntaría al propio celular.
 */
function joinUrlFor(loc: Location) {
  const url = new URL(loc.href);
  if (LOCAL_HOSTS.includes(url.hostname) && LAN_HOST) url.hostname = LAN_HOST;
  url.pathname = `${BASE_PATH}/`;
  url.search = "?join=1";
  url.hash = "";
  return url.toString();
}

function useJoinUrl() {
  return useSyncExternalStore(
    () => () => {},
    () => joinUrlFor(window.location),
    () => ""
  );
}

/** Sala de espera de la TV: QR para unirse + quiénes están conectados. */
const TvSection = ({
  room = DEFAULT_ROOM_CODE,
  players,
}: {
  room?: string;
  players: LobbyPlayer[];
}) => {
  const joinUrl = useJoinUrl();
  const [soundOn, setSoundOn] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const prevRef = useRef<Map<string, LobbyPlayer> | null>(null);

  // Detecta entradas/salidas para sonido + aviso
  useEffect(() => {
    const prev = prevRef.current;
    const next = new Map(players.map((p) => [p.id, p]));
    prevRef.current = next;
    if (!prev) return; // primera carga: sin efectos

    const joined = players.filter((p) => !prev.has(p.id));
    const left = [...prev.values()].filter((p) => !next.has(p.id));

    if (joined.length) {
      if (soundOn) playJoin();
      setToast({ key: Date.now(), kind: "join", player: joined[joined.length - 1] });
    } else if (left.length) {
      if (soundOn) playLeave();
      setToast({ key: Date.now(), kind: "leave", player: left[0] });
    }
  }, [players, soundOn]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  // Restaura la preferencia de sonido (requiere un clic para desbloquear audio)
  useEffect(() => {
    if (localStorage.getItem(SOUND_KEY) !== "on") return;
    const unlock = () => {
      void unlockAudio().then(() => setSoundOn(true));
    };
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => window.removeEventListener("pointerdown", unlock);
  }, []);

  const toggleSound = async () => {
    if (soundOn) {
      setSoundOn(false);
      localStorage.setItem(SOUND_KEY, "off");
      return;
    }
    await unlockAudio();
    setSoundOn(true);
    localStorage.setItem(SOUND_KEY, "on");
    playJoin();
  };

  return (
    <section className="relative mx-auto my-8 w-[95%] max-w-7xl overflow-hidden rounded-[2rem] border border-white/6 bg-surface/70 p-10 shadow-2xl backdrop-blur-xl lg:p-14">
      {/* Glow ambiental */}
      <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-gold/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 right-0 h-96 w-96 rounded-full bg-gold-deep/10 blur-3xl" />

      <div className="relative grid grid-cols-[auto_1fr] gap-14">
        {/* ---------- QR ---------- */}
        <div className="flex flex-col items-center gap-6">
          <div className="relative">
            <motion.div
              aria-hidden
              className="absolute -inset-3 rounded-[2rem] border border-gold/40"
              animate={{ opacity: [0.2, 0.7, 0.2], scale: [1, 1.03, 1] }}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
            />
            <div className="relative rounded-3xl bg-white p-5 shadow-[0_20px_60px_-15px_rgba(245,197,66,0.35)]">
              {joinUrl ? (
                <QRCodeSVG
                  value={joinUrl}
                  size={232}
                  level="M"
                  fgColor="#0b0b0b"
                  bgColor="#ffffff"
                />
              ) : (
                <div className="h-[232px] w-[232px] animate-pulse rounded-xl bg-black/5" />
              )}
            </div>
          </div>

          <div className="text-center">
            <p className="text-lg font-semibold text-foreground">Escanea para unirte</p>
            <p className="mt-1 text-sm text-text-tertiary">Sube tu foto y tu nombre</p>
            {joinUrl && (
              <p className="mt-2 max-w-68 break-all font-mono text-[11px] text-text-muted">
                {joinUrl.replace(/^https?:\/\//, "")}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 rounded-full border border-gold/25 bg-gold/5 px-4 py-1.5">
            <span className="text-[11px] uppercase tracking-[0.2em] text-text-tertiary">Sala</span>
            <span className="font-mono text-sm font-semibold text-gold-bright">{room}</span>
          </div>
        </div>

        {/* ---------- Lobby ---------- */}
        <div className="flex min-w-0 flex-col">
          <div className="flex items-start justify-between gap-6">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.3em] text-text-tertiary">
                Sala de espera
              </p>
              <h2 className="mt-2 text-5xl font-black tracking-tight text-gold-gradient">
                OG AWARDS
              </h2>
            </div>

            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={toggleSound}
                title={soundOn ? "Silenciar" : "Activar sonido"}
                className={`flex h-11 items-center gap-2 rounded-full border px-4 text-sm transition-colors ${
                  soundOn
                    ? "border-gold/40 bg-gold/10 text-gold-bright"
                    : "border-white/10 text-text-tertiary hover:border-white/20 hover:text-foreground"
                }`}
              >
                <SoundIcon on={soundOn} />
                {soundOn ? "Sonido" : "Sin sonido"}
              </button>

              <div className="flex flex-col items-end rounded-2xl border border-white/6 bg-surface-secondary/70 px-5 py-2">
                <div className="relative h-10 overflow-hidden">
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.span
                      key={players.length}
                      initial={{ y: 30, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      exit={{ y: -30, opacity: 0 }}
                      transition={{ type: "spring", stiffness: 400, damping: 30 }}
                      className="block font-mono text-4xl font-bold tabular-nums leading-10 text-foreground"
                    >
                      {players.length}
                    </motion.span>
                  </AnimatePresence>
                </div>
                <span className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-text-tertiary">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                  </span>
                  Conectados
                </span>
              </div>
            </div>
          </div>

          <div className="my-8 h-px bg-linear-to-r from-gold/50 via-gold/15 to-transparent" />

          <div className="relative min-h-[300px] flex-1">
            <AnimatePresence>
              {players.length === 0 && (
                <motion.div
                  key="empty"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  className="absolute inset-0 flex flex-col items-center justify-center gap-4 rounded-3xl border border-dashed border-white/10 text-text-tertiary"
                >
                  <div className="flex gap-1.5">
                    {[0, 1, 2].map((i) => (
                      <motion.span
                        key={i}
                        className="h-2.5 w-2.5 rounded-full bg-gold/70"
                        animate={{ y: [0, -8, 0], opacity: [0.4, 1, 0.4] }}
                        transition={{ duration: 1.1, repeat: Infinity, delay: i * 0.15 }}
                      />
                    ))}
                  </div>
                  <p>Esperando a los primeros invitados…</p>
                  {!isSupabaseConfigured && (
                    <p className="max-w-sm text-center text-xs text-text-muted">
                      Modo demo: Supabase no está configurado. Abre{" "}
                      <span className="font-mono text-gold/80">?join=1</span> en otra pestaña para probar.
                    </p>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            <motion.ul layout className="flex flex-wrap content-start gap-x-6 gap-y-8">
              <AnimatePresence mode="popLayout">
                {players.map((p, i) => (
                  <PlayerBubble key={p.id} player={p} index={i} />
                ))}
              </AnimatePresence>
            </motion.ul>
          </div>
        </div>
      </div>

      {/* ---------- Aviso de entrada / salida ---------- */}
      <div className="pointer-events-none absolute inset-x-0 bottom-6 flex justify-center">
        <AnimatePresence mode="wait">
          {toast && (
            <motion.div
              key={toast.key}
              initial={{ y: 40, opacity: 0, scale: 0.9 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 20, opacity: 0, scale: 0.95 }}
              transition={{ type: "spring", stiffness: 380, damping: 28 }}
              className={`flex items-center gap-3 rounded-full border py-1.5 pl-1.5 pr-5 shadow-xl backdrop-blur-xl ${
                toast.kind === "join"
                  ? "border-gold/40 bg-black/70 text-gold-highlight"
                  : "border-white/10 bg-black/60 text-text-secondary"
              }`}
            >
              <PlayerAvatar
                name={toast.player.name}
                src={toast.player.avatar}
                className="h-8 w-8 text-xs"
              />
              <span className="text-sm font-medium">
                {toast.kind === "join"
                  ? `${toast.player.name} se unió a la gala ✨`
                  : `${toast.player.name} salió de la sala`}
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
};

function PlayerBubble({ player, index }: { player: LobbyPlayer; index: number }) {
  return (
    <motion.li
      layout
      initial={{ opacity: 0, scale: 0.3, y: 40, filter: "blur(10px)" }}
      animate={{ opacity: 1, scale: 1, y: 0, filter: "blur(0px)" }}
      exit={{
        opacity: 0,
        scale: 0.4,
        y: -30,
        filter: "blur(8px)",
        transition: { duration: 0.35, ease: "easeIn" },
      }}
      transition={{ type: "spring", stiffness: 260, damping: 18 }}
      className="relative flex w-28 flex-col items-center gap-3"
    >
      <motion.div
        animate={{ y: [0, -5, 0] }}
        transition={{
          duration: 3 + (index % 3) * 0.6,
          repeat: Infinity,
          ease: "easeInOut",
          delay: (index % 5) * 0.3,
        }}
        className="relative"
      >
        {/* Onda dorada al entrar */}
        <motion.span
          aria-hidden
          className="absolute inset-0 rounded-full border-2 border-gold"
          initial={{ scale: 1, opacity: 0.9 }}
          animate={{ scale: 1.9, opacity: 0 }}
          transition={{ duration: 1.1, ease: "easeOut" }}
        />
        <div className="rounded-full bg-linear-to-br from-gold-bright via-gold to-gold-deep p-[3px] shadow-[0_10px_30px_-10px_rgba(245,197,66,0.6)]">
          <div className="rounded-full bg-background p-[3px]">
            <PlayerAvatar name={player.name} src={player.avatar} />
          </div>
        </div>
      </motion.div>
      <p className="w-full truncate text-center text-sm font-medium text-text-secondary">
        {player.name}
      </p>
    </motion.li>
  );
}

function SoundIcon({ on }: { on: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M11 5 6 9H2v6h4l5 4V5z" />
      {on ? (
        <>
          <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
          <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
        </>
      ) : (
        <>
          <line x1="22" y1="9" x2="16" y2="15" />
          <line x1="16" y1="9" x2="22" y2="15" />
        </>
      )}
    </svg>
  );
}

export default TvSection;
