/**
 * Tipos de las tablas de Supabase (ver supabase/migrations).
 * Mantener sincronizado con las migraciones, o regenerar con:
 *   npx supabase gen types typescript --project-id <id> > lib/database.types.ts
 */

export type GalaPhaseDb = "lobby" | "presentando" | "votando" | "revelado" | "recuento";
export type CategoryTag = "MOMENTO" | "CHISTE" | "EVENTO" | "PERSONAJE";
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
  key_label: "A" | "B" | "C" | "D";
  shape: NomineeShapeDb;
  title: string;
  protagonist: string;
  context: string;
  media_id: string | null;
  created_at: string;
}

export interface VoteRow {
  id: number;
  category_id: string;
  nominee_id: string;
  player_id: string;
  created_at: string;
}

export interface NomineeVoteCount {
  category_id: string;
  nominee_id: string;
  votes: number;
}
