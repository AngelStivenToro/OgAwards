/**
 * Tipos de las tablas de Supabase (ver supabase/migrations).
 * Mantener sincronizado con las migraciones, o regenerar con:
 *   npx supabase gen types typescript --project-id <id> > lib/database.types.ts
 */

export type GalaPhaseDb = "lobby" | "tributo" | "presentando" | "votando" | "revelado" | "recuento";
/** Etiqueta libre (máx. 24 caracteres). Ej: "MOMENTO", "CHISTE", "MÚSICA". */
export type CategoryTag = string;
export type NomineeShapeDb = "triangle" | "diamond" | "circle" | "square";
export type MediaKind = "image" | "audio" | "song" | "video";

export interface RoomRow {
  code: string;
  name: string;
  phase: GalaPhaseDb;
  current_category_id: string | null;
  voting_seconds: number;
  phase_started_at: string;
  created_at: string;
}

export interface PlayerRow {
  id: string;
  room: string;
  name: string;
  avatar_url: string | null;
  created_at: string;
}

export interface MediaRow {
  id: string;
  room: string;
  kind: MediaKind;
  title: string;
  artist: string | null;
  storage_path: string;
  mime_type: string;
  size_bytes: number | null;
  duration_seconds: number | null;
  width: number | null;
  height: number | null;
  created_at: string;
}

export interface CategoryRow {
  id: string;
  room: string;
  position: number;
  tag: CategoryTag;
  title: string;
  subtitle: string;
  emoji: string;
  cover_media_id: string | null;
  intro_media_id: string | null;
  created_at: string;
}

export interface NomineeRow {
  id: string;
  category_id: string;
  /** Letra de la opción: "A" a "Z". */
  key_label: string;
  shape: NomineeShapeDb;
  title: string;
  protagonist: string;
  context: string;
  created_at: string;
}

export interface VoteRow {
  id: number;
  category_id: string;
  nominee_id: string;
  player_id: string;
  /** Puesto en el Top 3 del jugador: 1 = favorito. */
  rank: 1 | 2 | 3;
  /** Calculado en la BD: 1.º = 3, 2.º = 2, 3.º = 1. */
  points: 3 | 2 | 1;
  created_at: string;
}

/** Archivo multimedia asociado a una nominación (varios por nominación). */
export interface NomineeMediaRow {
  nominee_id: string;
  media_id: string;
  position: number;
  caption: string | null;
  created_at: string;
}

/** Vista nominee_results: puntaje ponderado del Top 3. */
export interface NomineeResult {
  category_id: string;
  nominee_id: string;
  points: number;
  mentions: number;
  first_places: number;
  second_places: number;
  third_places: number;
}
