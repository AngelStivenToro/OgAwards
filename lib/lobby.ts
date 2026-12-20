"use client";

import { useEffect, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

export interface LobbyPlayer {
  id: string;
  name: string;
  avatar: string | null;
  joinedAt: number;
}

const PLAYER_STORAGE_KEY = "og-lobby-player-v1";
const HEARTBEAT_MS = 2000;
const STALE_MS = 6500;

const channelName = (room: string) => `lobby:${room}`;

type LocalMessage =
  | { type: "hello" }
  | { type: "here"; player: LobbyPlayer }
  | { type: "leave"; id: string }
  | { type: "kick"; id: string };

/* ------------------------------------------------------------------ */
/* Sesión del jugador (para re-entrar automáticamente al recargar)     */
/* ------------------------------------------------------------------ */

export function loadSavedPlayer(): LobbyPlayer | null {
  try {
    const raw = localStorage.getItem(PLAYER_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as LobbyPlayer) : null;
  } catch {
    return null;
  }
}

export function savePlayer(player: LobbyPlayer | null) {
  try {
    if (player) localStorage.setItem(PLAYER_STORAGE_KEY, JSON.stringify(player));
    else localStorage.removeItem(PLAYER_STORAGE_KEY);
  } catch {
    /* almacenamiento lleno o bloqueado: no es crítico */
  }
}

/* ------------------------------------------------------------------ */
/* Imagen: redimensiona y comprime en el cliente antes de subir        */
/* ------------------------------------------------------------------ */

async function compressImage(file: File, size = 320): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const sx = (bitmap.width - side) / 2;
  const sy = (bitmap.height - side) / 2;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas no disponible");
  ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, size, size);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("No se pudo procesar la imagen"))),
      "image/webp",
      0.82
    )
  );
}

const blobToDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

/** Registra al jugador: sube la foto y guarda el registro en la base de datos. */
export async function registerPlayer(
  room: string,
  name: string,
  file: File | null
): Promise<LobbyPlayer> {
  const id = crypto.randomUUID();
  let avatar: string | null = null;
  const blob = file ? await compressImage(file) : null;

  if (supabase) {
    if (blob) {
      const path = `${room}/${id}-${Date.now()}.webp`;
      const { error } = await supabase.storage
        .from("avatars")
        .upload(path, blob, { contentType: "image/webp" });
      if (error) throw new Error(`No se pudo subir la foto: ${error.message}`);
      avatar = supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
    }
    const { error } = await supabase
      .from("players")
      .insert({ id, room, name, avatar_url: avatar });
    if (error) throw new Error(`No se pudo registrar: ${error.message}`);
  } else if (blob) {
    avatar = await blobToDataUrl(blob);
  }

  return { id, name, avatar, joinedAt: Date.now() };
}

/* ------------------------------------------------------------------ */
/* Canal de la sala: UNO por navegador y sala, compartido entre quien  */
/* entra como jugador, la pantalla TV y el admin (si dos partes abren  */
/* el mismo canal por separado, Realtime cierra uno de los dos).       */
/* ------------------------------------------------------------------ */

type PlayersListener = (players: LobbyPlayer[]) => void;

interface SharedLobby {
  channel: RealtimeChannel;
  refs: number;
  subscribed: boolean;
  ready: Promise<void>;
  tracked: LobbyPlayer | null;
  players: LobbyPlayer[];
  listeners: Set<PlayersListener>;
  kickListeners: Set<(id: string) => void>;
}

const sharedLobbies = new Map<string, SharedLobby>();

const sortPlayers = (list: LobbyPlayer[]) => [...list].sort((a, b) => a.joinedAt - b.joinedAt);

function acquireLobby(room: string): SharedLobby {
  const existing = sharedLobbies.get(room);
  if (existing) {
    existing.refs++;
    return existing;
  }
  if (!supabase) throw new Error("Supabase no está configurado");

  const channel = supabase.channel(channelName(room), {
    config: { presence: { key: crypto.randomUUID() }, broadcast: { self: true } },
  });
  let markReady = () => {};
  const shared: SharedLobby = {
    channel,
    refs: 1,
    subscribed: false,
    ready: new Promise<void>((resolve) => (markReady = resolve)),
    tracked: null,
    players: [],
    listeners: new Set(),
    kickListeners: new Set(),
  };

  channel
    .on("presence", { event: "sync" }, () => {
      const byId = new Map<string, LobbyPlayer>();
      for (const metas of Object.values(channel.presenceState<LobbyPlayer>())) {
        for (const meta of metas) {
          if (meta.id && meta.name) {
            byId.set(meta.id, { id: meta.id, name: meta.name, avatar: meta.avatar, joinedAt: meta.joinedAt });
          }
        }
      }
      shared.players = sortPlayers([...byId.values()]);
      shared.listeners.forEach((l) => l(shared.players));
    })
    .on("broadcast", { event: "kick" }, ({ payload }) => {
      const id = (payload as { id?: string })?.id;
      if (id) shared.kickListeners.forEach((l) => l(id));
    })
    .subscribe((status) => {
      if (status !== "SUBSCRIBED") return;
      shared.subscribed = true;
      markReady();
      // También al reconectar (p. ej. el celular volvió de segundo plano)
      if (shared.tracked) void channel.track(shared.tracked);
    });

  sharedLobbies.set(room, shared);
  return shared;
}

function releaseLobby(room: string) {
  const shared = sharedLobbies.get(room);
  if (!shared || --shared.refs > 0) return;
  sharedLobbies.delete(room);
  void supabase?.removeChannel(shared.channel);
}

/* ------------------------------------------------------------------ */
/* Presencia: el celular "entra" a la sala mientras la página esté     */
/* abierta. Al cerrar o salir, desaparece de la pantalla.              */
/* ------------------------------------------------------------------ */

export function joinLobby(
  room: string,
  player: LobbyPlayer,
  onKicked?: () => void
): () => void {
  if (supabase) {
    const shared = acquireLobby(room);
    shared.tracked = player;
    if (shared.subscribed) void shared.channel.track(player);
    const onKick = (id: string) => {
      if (id === player.id) onKicked?.();
    };
    shared.kickListeners.add(onKick);
    return () => {
      shared.kickListeners.delete(onKick);
      if (shared.tracked?.id === player.id) {
        shared.tracked = null;
        void shared.channel.untrack();
      }
      releaseLobby(room);
    };
  }

  const bc = new BroadcastChannel(channelName(room));
  const announce = () => bc.postMessage({ type: "here", player } satisfies LocalMessage);
  const leave = () => bc.postMessage({ type: "leave", id: player.id } satisfies LocalMessage);
  bc.onmessage = (e: MessageEvent<LocalMessage>) => {
    if (e.data.type === "hello") announce();
    if (e.data.type === "kick" && e.data.id === player.id) onKicked?.();
  };
  announce();
  const timer = setInterval(announce, HEARTBEAT_MS);
  window.addEventListener("pagehide", leave);
  return () => {
    clearInterval(timer);
    window.removeEventListener("pagehide", leave);
    leave();
    bc.close();
  };
}

/** Saca a un jugador de la sala en vivo (su celular vuelve a la pantalla de registro). */
export async function kickFromLobby(room: string, playerId: string) {
  if (supabase) {
    const shared = acquireLobby(room);
    try {
      await shared.ready;
      await shared.channel.send({ type: "broadcast", event: "kick", payload: { id: playerId } });
    } finally {
      releaseLobby(room);
    }
    return;
  }
  const bc = new BroadcastChannel(channelName(room));
  bc.postMessage({ type: "kick", id: playerId } satisfies LocalMessage);
  bc.close();
}

/** Lista en vivo de personas conectadas a la sala (TV y admin). */
export function useLobbyPlayers(room: string): LobbyPlayer[] {
  const [players, setPlayers] = useState<LobbyPlayer[]>([]);

  useEffect(() => {
    if (supabase) {
      const shared = acquireLobby(room);
      const listener: PlayersListener = (list) => setPlayers(list);
      shared.listeners.add(listener);
      queueMicrotask(() => listener(shared.players));
      return () => {
        shared.listeners.delete(listener);
        releaseLobby(room);
      };
    }

    // Modo demo: BroadcastChannel + heartbeat
    const bc = new BroadcastChannel(channelName(room));
    const seen = new Map<string, { player: LobbyPlayer; lastSeen: number }>();
    const publish = () => setPlayers(sortPlayers([...seen.values()].map((s) => s.player)));

    bc.onmessage = (e: MessageEvent<LocalMessage>) => {
      const msg = e.data;
      if (msg.type === "here") {
        const isNew = !seen.has(msg.player.id);
        seen.set(msg.player.id, { player: msg.player, lastSeen: Date.now() });
        if (isNew) publish();
      } else if (msg.type === "leave" || msg.type === "kick") {
        if (seen.delete(msg.id)) publish();
      }
    };
    bc.postMessage({ type: "hello" } satisfies LocalMessage);

    const sweep = setInterval(() => {
      const now = Date.now();
      let changed = false;
      for (const [id, s] of seen) {
        if (now - s.lastSeen > STALE_MS) {
          seen.delete(id);
          changed = true;
        }
      }
      if (changed) publish();
    }, 1000);

    return () => {
      clearInterval(sweep);
      bc.close();
    };
  }, [room]);

  return players;
}

export { isSupabaseConfigured };
