"use client";

import type { MediaKind, MediaRow } from "@/lib/database.types";
import { supabase } from "@/lib/supabase";

const BUCKET = "media";

/** Lee duración (audio/video) o dimensiones (imagen) en el navegador. */
async function readMetadata(file: File, kind: MediaKind) {
  const url = URL.createObjectURL(file);
  try {
    if (kind === "image") {
      const img = new Image();
      img.src = url;
      await img.decode();
      return { width: img.naturalWidth, height: img.naturalHeight, duration_seconds: null };
    }
    const el = document.createElement(kind === "video" ? "video" : "audio");
    el.preload = "metadata";
    el.src = url;
    await new Promise<void>((resolve) => {
      el.onloadedmetadata = () => resolve();
      el.onerror = () => resolve();
    });
    const duration = Number.isFinite(el.duration) ? Math.round(el.duration * 100) / 100 : null;
    return { width: null, height: null, duration_seconds: duration };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Sube un archivo (imagen, audio, canción o video) al bucket "media" y
 * registra sus metadatos en la tabla `media`. Requiere sesión de anfitrión.
 */
export async function uploadMedia(
  room: string,
  file: File,
  kind: MediaKind,
  title: string,
  artist?: string
): Promise<MediaRow> {
  if (!supabase) throw new Error("Supabase no está configurado");

  const ext = file.name.split(".").pop()?.toLowerCase() || "bin";
  const path = `${room}/${kind}/${crypto.randomUUID()}.${ext}`;
  const meta = await readMetadata(file, kind);

  const { error: upErr } = await supabase.storage
    .from(BUCKET)
    .upload(path, file, { contentType: file.type, cacheControl: "31536000" });
  if (upErr) throw new Error(`No se pudo subir el archivo: ${upErr.message}`);

  const { data, error } = await supabase
    .from("media")
    .insert({
      room,
      kind,
      title,
      artist: artist ?? null,
      storage_path: path,
      mime_type: file.type,
      size_bytes: file.size,
      ...meta,
    })
    .select()
    .single<MediaRow>();

  if (error) {
    await supabase.storage.from(BUCKET).remove([path]);
    throw new Error(`No se pudo registrar el archivo: ${error.message}`);
  }
  return data;
}

/** URL pública de un archivo del bucket "media". */
export function mediaUrl(media: Pick<MediaRow, "storage_path">) {
  return supabase?.storage.from(BUCKET).getPublicUrl(media.storage_path).data.publicUrl ?? "";
}

/** Borra el archivo del bucket y su registro (se quita de toda nominación). */
export async function deleteMedia(media: Pick<MediaRow, "id" | "storage_path">) {
  if (!supabase) throw new Error("Supabase no está configurado");
  const { error } = await supabase.from("media").delete().eq("id", media.id);
  if (error) throw new Error(`No se pudo borrar el archivo: ${error.message}`);
  await supabase.storage.from(BUCKET).remove([media.storage_path]);
}

export async function listMedia(room: string, kind?: MediaKind) {
  if (!supabase) return [];
  let query = supabase.from("media").select("*").eq("room", room).order("created_at");
  if (kind) query = query.eq("kind", kind);
  const { data, error } = await query.returns<MediaRow[]>();
  if (error) throw new Error(error.message);
  return data;
}
