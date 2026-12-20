"use client";

/**
 * Estado en vivo de la gala (Supabase Realtime): fase, categoría actual,
 * votos y jugadores. Lo usan la TV, los celulares y el panel del admin.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import type { GalaPhaseDb, PlayerRow, RoomRow } from "@/lib/database.types";
import { type CategoryWithNominees, type NomineeWithMedia, fetchGala } from "@/lib/gala-db";
import { kickFromLobby } from "@/lib/lobby";
import { supabase } from "@/lib/supabase";

export type LiveRoom = RoomRow & {
  spotlight_nominee_id: string | null;
  /** Homenaje (fase "tributo") */
  tribute_name: string;
  tribute_message: string;
  tribute_media_id: string | null;
};

export interface VoteLite {
  category_id: string;
  nominee_id: string;
  player_id: string;
  rank: number;
}

export interface NomineeScore {
  nominee: NomineeWithMedia;
  points: number;
  firsts: number;
  seconds: number;
  thirds: number;
  /** Puesto en el resultado (1 = ganador). Empates comparten puesto. */
  place: number;
}

const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function db() {
  if (!supabase) throw new Error("Supabase no está configurado");
  return supabase;
}

/** Respaldo: recarga cada tanto aunque no llegue ningún aviso en vivo. */
const SAFETY_POLL_MS = 4000;

/**
 * Escucha cambios de una o varias tablas y llama a onChange (con un pequeño
 * retardo para agrupar ráfagas). filter (p. ej. "code=eq.OG-2026") aplica a
 * la primera tabla de la lista.
 */
function useTableChanges(
  tables: string[],
  onChange: () => void,
  { filter, poll = false }: { filter?: string; poll?: boolean } = {}
) {
  const tableList = tables.join(",");
  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const fire = () => {
      clearTimeout(timer);
      timer = setTimeout(onChange, 120);
    };

    const names = tableList.split(",").filter(Boolean);
    let channel = client.channel(`db-${names.join("-")}-${crypto.randomUUID()}`);
    names.forEach((table, i) => {
      channel = channel.on(
        "postgres_changes",
        { event: "*", schema: "public", table, ...(filter && i === 0 ? { filter } : {}) },
        fire
      );
    });
    // Al (re)conectar recarga todo: pudo haberse perdido algún cambio
    channel.subscribe((status) => {
      if (status === "SUBSCRIBED") fire();
    });

    // Celulares: al volver de segundo plano o recuperar internet
    const onVisible = () => {
      if (document.visibilityState === "visible") fire();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", fire);
    const pollTimer = poll
      ? setInterval(() => {
          if (document.visibilityState === "visible") onChange();
        }, SAFETY_POLL_MS)
      : undefined;

    return () => {
      clearTimeout(timer);
      clearInterval(pollTimer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", fire);
      void client.removeChannel(channel);
    };
  }, [tableList, filter, poll, onChange]);
}

/* ------------------------------------------------------------------ */
/* Sala (fase, categoría actual, nominado destacado)                   */
/* ------------------------------------------------------------------ */

export function useRoom(room: string) {
  const [data, setData] = useState<LiveRoom | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    void db()
      .from("rooms")
      .select("*")
      .eq("code", room)
      .maybeSingle<LiveRoom>()
      .then(({ data, error }) => {
        if (error) setError(error.message);
        else setData((prev) => (sameJson(prev, data) ? prev : data));
      });
  }, [room]);

  useTableChanges(["rooms"], load, { filter: `code=eq.${room}`, poll: true });
  return { room: data, error, reload: load };
}

/* ------------------------------------------------------------------ */
/* Categorías con nominaciones y archivos                              */
/* ------------------------------------------------------------------ */

export function useGalaData(room: string) {
  const [categories, setCategories] = useState<CategoryWithNominees[] | null>(null);
  const load = useCallback(() => {
    fetchGala(room).then(setCategories, () => {});
  }, [room]);
  useTableChanges(["categories", "nominees", "nominee_media"], load);
  return categories;
}

/** Categorías que se pueden votar (con al menos una nominación), en orden. */
export const playableCategories = (categories: CategoryWithNominees[] | null) =>
  (categories ?? []).filter((c) => c.nominees.length > 0);

/* ------------------------------------------------------------------ */
/* Votos                                                               */
/* ------------------------------------------------------------------ */

/** Votos de una categoría (o de todas las de la sala si categoryIds tiene varias). */
export function useVotes(categoryIds: string[] | null) {
  const [votes, setVotes] = useState<VoteLite[]>([]);
  const key = categoryIds?.join(",") ?? "";

  const load = useCallback(() => {
    const ids = key.split(",").filter(Boolean);
    if (!ids.length) {
      setVotes([]);
      return;
    }
    void db()
      .from("votes")
      .select("category_id, nominee_id, player_id, rank")
      .in("category_id", ids)
      .returns<VoteLite[]>()
      .then(({ data }) => {
        if (data) setVotes((prev) => (sameJson(prev, data) ? prev : data));
      });
  }, [key]);

  useTableChanges(["votes"], load, { poll: true });
  return votes;
}

/** Puntos: 1.º = 3, 2.º = 2, 3.º = 1. Desempate: más 1.os, luego más 2.os. */
export function computeScores(nominees: NomineeWithMedia[], votes: VoteLite[]): NomineeScore[] {
  const scores = nominees.map((nominee) => {
    const mine = votes.filter((v) => v.nominee_id === nominee.id);
    return {
      nominee,
      points: mine.reduce((s, v) => s + (4 - v.rank), 0),
      firsts: mine.filter((v) => v.rank === 1).length,
      seconds: mine.filter((v) => v.rank === 2).length,
      thirds: mine.filter((v) => v.rank === 3).length,
      place: 0,
    };
  });
  scores.sort((a, b) => b.points - a.points || b.firsts - a.firsts || b.seconds - a.seconds);
  scores.forEach((s, i) => {
    const prev = scores[i - 1];
    s.place =
      prev && prev.points === s.points && prev.firsts === s.firsts && prev.seconds === s.seconds
        ? prev.place
        : i + 1;
  });
  return scores;
}

export const votersOf = (votes: VoteLite[], categoryId: string) =>
  new Set(votes.filter((v) => v.category_id === categoryId).map((v) => v.player_id));

/* ------------------------------------------------------------------ */
/* Jugadores registrados (tabla players)                               */
/* ------------------------------------------------------------------ */

export function usePlayers(room: string) {
  const [players, setPlayers] = useState<PlayerRow[]>([]);
  const load = useCallback(() => {
    void db()
      .from("players")
      .select("*")
      .eq("room", room)
      .order("created_at")
      .returns<PlayerRow[]>()
      .then(({ data }) => setPlayers(data ?? []));
  }, [room]);
  useTableChanges(["players"], load);
  return { players, reload: load };
}

/** ¿Sigue registrado este jugador? (false si el admin lo expulsó). */
export async function playerExists(id: string) {
  const { data, error } = await db().from("players").select("id").eq("id", id).maybeSingle();
  if (error) return true; // ante la duda, no lo sacamos
  return data !== null;
}

/* ------------------------------------------------------------------ */
/* Cuenta regresiva sincronizada con la hora del servidor              */
/* ------------------------------------------------------------------ */

let serverOffsetMs: number | null = null;

async function syncServerClock() {
  if (serverOffsetMs !== null || !supabase) return;
  const before = Date.now();
  const { data } = await supabase.rpc("server_now");
  const after = Date.now();
  if (typeof data === "string") serverOffsetMs = new Date(data).getTime() - (before + after) / 2;
}

/** Segundos restantes de la votación (null si no aplica). */
export function useCountdown(startedAt: string | null | undefined, seconds: number | undefined, active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    void syncServerClock();
  }, []);
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [active]);
  return useMemo(() => {
    if (!active || !startedAt || !seconds) return null;
    const end = new Date(startedAt).getTime() + seconds * 1000;
    return Math.max(0, Math.ceil((end - (now + (serverOffsetMs ?? 0))) / 1000));
  }, [active, startedAt, seconds, now]);
}

/* ------------------------------------------------------------------ */
/* Acciones del admin                                                  */
/* ------------------------------------------------------------------ */

function check({ error }: { error: { message: string } | null }) {
  if (error) throw new Error(error.message);
}

export async function setStage(
  room: string,
  patch: Partial<{
    phase: GalaPhaseDb;
    current_category_id: string | null;
    spotlight_nominee_id: string | null;
    voting_seconds: number;
    tribute_name: string;
    tribute_message: string;
    tribute_media_id: string | null;
  }>
) {
  check(await db().from("rooms").update(patch).eq("code", room));
}

export async function resetCategoryVotes(categoryId: string) {
  check(await db().from("votes").delete().eq("category_id", categoryId));
}

export async function resetGala(room: string) {
  check(await db().rpc("reset_gala", { p_room: room }));
}

/** Expulsa: borra su registro (y sus votos) y cierra su sesión en el celular. */
export async function kickPlayer(room: string, playerId: string) {
  check(await db().from("players").delete().eq("id", playerId));
  await kickFromLobby(room, playerId);
}
