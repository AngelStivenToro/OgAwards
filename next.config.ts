import type { NextConfig } from "next";

// En GitHub Pages el sitio vive en https://<usuario>.github.io/<repo>/
// El workflow de deploy define NEXT_PUBLIC_BASE_PATH=/<repo>.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

const nextConfig: NextConfig = {
  // Exportación estática: GitHub Pages solo sirve HTML/CSS/JS.
  // La base de datos, las imágenes y el tiempo real los maneja Supabase.
  output: "export",
  trailingSlash: true,
  basePath,
  images: { unoptimized: true },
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

export default nextConfig;
