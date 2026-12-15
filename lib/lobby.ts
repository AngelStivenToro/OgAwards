"use client";

import { useEffect, useState } from "react";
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
  | { type: "leave"; id: string };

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
/* Presencia: el celular "entra" a la sala mientras la página esté     */
/* abierta. Al cerrar o salir, desaparece de la pantalla.              */
/* ------------------------------------------------------------------ */

export function joinLobby(room: string, player: LobbyPlayer): () => void {
  if (supabase) {
    const client = supabase;
    const channel = client.channel(channelName(room), {
      config: { presence: { key: player.id } },
    });
    channel.subscribe((status) => {
      if (status === "SUBSCRIBED") void channel.track(player);
    });
    return () => {
      void channel.untrack();
      void client.removeChannel(channel);
    };
  }

  const bc = new BroadcastChannel(channelName(room));
  const announce = () => bc.postMessage({ type: "here", player } satisfies LocalMessage);
  const leave = () => bc.postMessage({ type: "leave", id: player.id } satisfies LocalMessage);
  bc.onmessage = (e: MessageEvent<LocalMessage>) => {
    if (e.data.type === "hello") announce();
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

/** Lista en vivo de personas conectadas a la sala (para la pantalla TV). */
export function useLobbyPlayers(room: string): LobbyPlayer[] {
  const [players, setPlayers] = useState<LobbyPlayer[]>([]);

  useEffect(() => {
    const sortPlayers = (list: LobbyPlayer[]) =>
      [...list].sort((a, b) => a.joinedAt - b.joinedAt);

    if (supabase) {
      const client = supabase;
      const channel = client.channel(channelName(room), {
        config: { presence: { key: `tv-${crypto.randomUUID()}` } },
      });
      channel
        .on("presence", { event: "sync" }, () => {
          const state = channel.presenceState<LobbyPlayer>();
          const byId = new Map<string, LobbyPlayer>();
          for (const metas of Object.values(state)) {
            for (const meta of metas) {
              if (meta.id && meta.name) {
                byId.set(meta.id, {
                  id: meta.id,
                  name: meta.name,
                  avatar: meta.avatar,
                  joinedAt: meta.joinedAt,
                });
              }
            }
          }
          setPlayers(sortPlayers([...byId.values()]));
        })
        .subscribe();
      return () => {
        void client.removeChannel(channel);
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
      } else if (msg.type === "leave") {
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
