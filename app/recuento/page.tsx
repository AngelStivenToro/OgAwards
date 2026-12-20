"use client";

import { FinalResults } from "@/components/gala/final-results";
import { GalaHeader } from "@/components/gala-header";
import { DEFAULT_ROOM_CODE } from "@/lib/awards-data";
import { useGalaData } from "@/lib/gala-live";

/** Ganadores de todas las categorías (se actualiza en vivo). */
export default function RecuentoPage() {
  const categories = useGalaData(DEFAULT_ROOM_CODE);
  return (
    <div className="flex min-h-screen flex-col">
      <GalaHeader compact />
      <main className="flex flex-1 flex-col">
        {categories ? (
          <FinalResults categories={categories} />
        ) : (
          <div className="flex justify-center py-24">
            <span className="h-10 w-10 animate-spin rounded-full border-2 border-gold/30 border-t-gold" />
          </div>
        )}
      </main>
    </div>
  );
}
