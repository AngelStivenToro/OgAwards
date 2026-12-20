import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/**
 * Cliente de Supabase (solo navegador). Si las variables no están definidas
 * devuelve null y la sala funciona en "modo demo" (BroadcastChannel entre
 * pestañas del mismo navegador), útil para desarrollo local.
 */
export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, {
        // Los invitados no inician sesión; solo el admin (/admin), y su
        // sesión se guarda en el navegador para no pedir clave al recargar.
        auth: { persistSession: true, storageKey: "og-awards-admin" },
        realtime: { params: { eventsPerSecond: 10 } },
      })
    : null;

export const isSupabaseConfigured = supabase !== null;

/** Prefijo para assets de /public cuando se publica bajo un sub-path (GitHub Pages). */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
export const asset = (path: string) => `${BASE_PATH}${path}`;
