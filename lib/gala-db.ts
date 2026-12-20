"use client";

/**
 * Acceso a la base de datos de la gala: categorías, nominaciones, multimedia
 * por nominación y votación Top 3 (1.º = 3 pts, 2.º = 2 pts, 3.º = 1 pt).
 *
 * Crear, editar y borrar requiere sesión de anfitrión (usuario autenticado en
 * Supabase). Leer y votar lo puede hacer cualquier invitado.
 */

import type { Session } from "@supabase/supabase-js";
import type {
  CategoryRow,
  MediaKind,
  MediaRow,
  NomineeMediaRow,
  NomineeResult,
  NomineeRow,
  NomineeShapeDb,
} from "@/lib/database.types";
import { uploadMedia } from "@/lib/media";
import { supabase } from "@/lib/supabase";

function db() {
  if (!supabase) throw new Error("Supabase no está configurado");
  return supabase;
}

function check<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

const SHAPES: NomineeShapeDb[] = ["triangle", "diamond", "circle", "square"];
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

/* ------------------------------------------------------------------ */
/* Sesión del admin                                                    */
/* ------------------------------------------------------------------ */

export async function signInAdmin(email: string, password: string) {
  const { error } = await db().auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message);
}

/**
 * Crea la cuenta. Devuelve false si Supabase pide confirmar el correo antes
 * de poder entrar (depende de la configuración del proyecto).
 */
export async function signUpAdmin(email: string, password: string): Promise<boolean> {
  const { data, error } = await db().auth.signUp({ email, password });
  if (error) throw new Error(error.message);
  return data.session !== null;
}

/** Escucha la sesión (null = sin sesión). Devuelve la función para dejar de escuchar. */
export function onAdminSession(cb: (session: Session | null) => void): () => void {
  const client = db();
  void client.auth.getSession().then(({ data }) => cb(data.session));
  const { data } = client.auth.onAuthStateChange((_event, session) => cb(session));
  return () => data.subscription.unsubscribe();
}

export async function signOutAdmin() {
  await db().auth.signOut();
}

export async function isAdmin(): Promise<boolean> {
  return check(await db().rpc("is_admin")) === true;
}

/** ¿Ya existe algún admin? Si no, el primero que lo reclame queda como admin. */
export async function hasAdmin(): Promise<boolean> {
  return check(await db().rpc("has_admin")) === true;
}

export async function claimFirstAdmin(): Promise<boolean> {
  return check(await db().rpc("claim_first_admin")) === true;
}

/* ------------------------------------------------------------------ */
/* Lectura: categorías con sus nominaciones y archivos                 */
/* ------------------------------------------------------------------ */

export type NomineeWithMedia = NomineeRow & {
  media: (MediaRow & Pick<NomineeMediaRow, "position" | "caption">)[];
};

export type CategoryWithNominees = CategoryRow & {
  nominees: NomineeWithMedia[];
};

type NomineeQueryRow = NomineeRow & {
  nominee_media: (Pick<NomineeMediaRow, "position" | "caption"> & { media: MediaRow })[];
};

export async function fetchGala(room: string): Promise<CategoryWithNominees[]> {
  const rows = check(
    await db()
      .from("categories")
      .select("*, nominees(*, nominee_media(position, caption, media(*)))")
      .eq("room", room)
      .order("position")
      .returns<(CategoryRow & { nominees: NomineeQueryRow[] })[]>()
  );

  return rows.map((cat) => ({
    ...cat,
    nominees: [...cat.nominees]
      .sort((a, b) => a.key_label.localeCompare(b.key_label))
      .map(({ nominee_media, ...nom }) => ({
        ...nom,
        media: [...nominee_media]
          .sort((a, b) => a.position - b.position)
          .map(({ media, position, caption }) => ({ ...media, position, caption })),
      })),
  }));
}

/* ------------------------------------------------------------------ */
/* Categorías (anfitrión)                                              */
/* ------------------------------------------------------------------ */

export interface CategoryInput {
  title: string;
  subtitle?: string;
  tag?: string;
  emoji?: string;
  cover_media_id?: string | null;
  intro_media_id?: string | null;
}

/** Crea una categoría al final de la lista de la sala. */
export async function createCategory(room: string, input: CategoryInput): Promise<CategoryRow> {
  const last = check(
    await db()
      .from("categories")
      .select("position")
      .eq("room", room)
      .order("position", { ascending: false })
      .limit(1)
      .returns<{ position: number }[]>()
  );
  const position = (last[0]?.position ?? 0) + 1;

  return check(
    await db()
      .from("categories")
      .insert({ room, position, ...input })
      .select()
      .single<CategoryRow>()
  );
}

export async function updateCategory(id: string, patch: Partial<CategoryInput>) {
  return check(
    await db().from("categories").update(patch).eq("id", id).select().single<CategoryRow>()
  );
}

/** Borra la categoría junto con sus nominaciones y votos. */
export async function deleteCategory(id: string) {
  check(await db().from("categories").delete().eq("id", id));
}

/* ------------------------------------------------------------------ */
/* Nominaciones (anfitrión) · hasta 26 por categoría (A–Z)             */
/* ------------------------------------------------------------------ */

export interface NomineeInput {
  title: string;
  protagonist?: string;
  context?: string;
}

/** Crea una nominación usando la siguiente letra libre (A, B, C...). */
export async function createNominee(categoryId: string, input: NomineeInput): Promise<NomineeRow> {
  const used = check(
    await db()
      .from("nominees")
      .select("key_label")
      .eq("category_id", categoryId)
      .returns<Pick<NomineeRow, "key_label">[]>()
  ).map((n) => n.key_label);

  const index = LETTERS.findIndex((k) => !used.includes(k));
  if (index < 0) throw new Error("Esta categoría ya tiene 26 nominaciones (A–Z)");

  return check(
    await db()
      .from("nominees")
      .insert({
        category_id: categoryId,
        key_label: LETTERS[index],
        shape: SHAPES[index % SHAPES.length],
        ...input,
      })
      .select()
      .single<NomineeRow>()
  );
}

export async function updateNominee(id: string, patch: Partial<NomineeInput>) {
  return check(
    await db().from("nominees").update(patch).eq("id", id).select().single<NomineeRow>()
  );
}

export async function deleteNominee(id: string) {
  check(await db().from("nominees").delete().eq("id", id));
}

/* ------------------------------------------------------------------ */
/* Multimedia de una nominación (anfitrión)                            */
/* ------------------------------------------------------------------ */

/** Asocia un archivo ya subido a la nominación, al final de su lista. */
export async function attachMedia(nomineeId: string, mediaId: string, caption?: string) {
  const last = check(
    await db()
      .from("nominee_media")
      .select("position")
      .eq("nominee_id", nomineeId)
      .order("position", { ascending: false })
      .limit(1)
      .returns<{ position: number }[]>()
  );
  check(
    await db().from("nominee_media").insert({
      nominee_id: nomineeId,
      media_id: mediaId,
      position: (last[0]?.position ?? -1) + 1,
      caption: caption ?? null,
    })
  );
}

/**
 * Sube un archivo (imagen, canción, audio o video) y lo agrega a la nominación.
 * Para música usa kind = "song" y pasa el artista.
 */
export async function uploadNomineeMedia(
  room: string,
  nomineeId: string,
  file: File,
  kind: MediaKind,
  title: string,
  opts: { artist?: string; caption?: string } = {}
): Promise<MediaRow> {
  const media = await uploadMedia(room, file, kind, title, opts.artist);
  await attachMedia(nomineeId, media.id, opts.caption);
  return media;
}

export async function detachMedia(nomineeId: string, mediaId: string) {
  check(
    await db().from("nominee_media").delete().eq("nominee_id", nomineeId).eq("media_id", mediaId)
  );
}

/** Reordena los archivos: mediaIds en el orden en que deben mostrarse. */
export async function reorderMedia(nomineeId: string, mediaIds: string[]) {
  await Promise.all(
    mediaIds.map((mediaId, position) =>
      db()
        .from("nominee_media")
        .update({ position })
        .eq("nominee_id", nomineeId)
        .eq("media_id", mediaId)
        .then(check)
    )
  );
}

/* ------------------------------------------------------------------ */
/* Votación Top 3 (invitados)                                          */
/* ------------------------------------------------------------------ */

export const RANK_POINTS = { 1: 3, 2: 2, 3: 1 } as const;

/**
 * Envía el Top 3 del jugador para la categoría en votación.
 * ranking = [favorito, segundo, tercero]. Si vuelve a votar, reemplaza su Top 3.
 * (Si la categoría tiene menos de 3 nominaciones, se ordenan todas.)
 */
export async function submitTop3(categoryId: string, playerId: string, ranking: string[]) {
  check(
    await db().rpc("submit_top3", {
      p_category_id: categoryId,
      p_player_id: playerId,
      p_nominee_ids: ranking,
    })
  );
}

/** Top 3 que ya envió el jugador en la categoría (ids en orden), o [] si no ha votado. */
export async function fetchMyTop3(categoryId: string, playerId: string): Promise<string[]> {
  const rows = check(
    await db()
      .from("votes")
      .select("nominee_id, rank")
      .eq("category_id", categoryId)
      .eq("player_id", playerId)
      .order("rank")
      .returns<{ nominee_id: string; rank: number }[]>()
  );
  return rows.map((r) => r.nominee_id);
}

/**
 * Resultados ponderados, ordenados de mayor a menor. Desempate:
 * más 1.os puestos, luego más 2.os puestos.
 */
export async function fetchResults(categoryId: string): Promise<NomineeResult[]> {
  const rows = check(
    await db()
      .from("nominee_results")
      .select("*")
      .eq("category_id", categoryId)
      .returns<NomineeResult[]>()
  );
  return rows.sort(
    (a, b) =>
      b.points - a.points ||
      b.first_places - a.first_places ||
      b.second_places - a.second_places
  );
}
