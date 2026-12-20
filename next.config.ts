import { networkInterfaces } from "node:os";
import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

// En GitHub Pages el sitio vive en https://<usuario>.github.io/<repo>/
// El workflow de deploy define NEXT_PUBLIC_BASE_PATH=/<repo>.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

/** IPs de esta computadora en la red local (Wi-Fi / cable), ej. 192.168.1.20 */
function lanAddresses() {
  return Object.values(networkInterfaces())
    .flat()
    .filter((n) => n && n.family === "IPv4" && !n.internal)
    .map((n) => n!.address)
    .sort((a, b) => Number(b.startsWith("192.168.")) - Number(a.startsWith("192.168.")));
}

export default function config(phase: string): NextConfig {
  const isDev = phase === PHASE_DEVELOPMENT_SERVER;
  const lan = isDev ? lanAddresses() : [];

  return {
    // Exportación estática: GitHub Pages solo sirve HTML/CSS/JS.
    // La base de datos, las imágenes y el tiempo real los maneja Supabase.
    output: "export",
    trailingSlash: true,
    basePath,
    images: { unoptimized: true },
    // En desarrollo, deja que los celulares de la misma red abran la app
    // (por defecto Next bloquea sus peticiones y la página no carga bien).
    allowedDevOrigins: lan,
    env: {
      // Acepta los nombres de variables que da el panel de Supabase
      // (SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY). Solo valores públicos:
      // la llave secreta NUNCA debe llegar al navegador.
      NEXT_PUBLIC_SUPABASE_URL:
        process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || "",
      NEXT_PUBLIC_SUPABASE_ANON_KEY:
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
        process.env.SUPABASE_PUBLISHABLE_KEY ||
        process.env.SUPABASE_ANON_KEY ||
        "",
      // El QR de la pantalla usa esta IP en vez de "localhost" (solo en dev).
      NEXT_PUBLIC_LAN_HOST: process.env.NEXT_PUBLIC_LAN_HOST || lan[0] || "",
    },
    experimental: {
      agentFeedback: true,
      turbopackPluginRuntimeStrategy: "workerThreads",
    },
    // cacheComponents y partialPrefetching no son compatibles con output: "export"
    turbopack: {
      rules: {
        "*.css": {
          loaders: ["@tailwindcss/turbopack"],
          as: "*.css",
        },
      },
    },
  };
}
