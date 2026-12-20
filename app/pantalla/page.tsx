"use client";

import { GalaStage } from "@/components/gala/tv-stage";
import { GalaHeader } from "@/components/gala-header";

/** Pantalla para la TV / proyector: sigue sola lo que haga el admin. */
export default function PantallaPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <GalaHeader compact />
      <main className="flex flex-1 flex-col">
        <GalaStage />
      </main>
    </div>
  );
}
