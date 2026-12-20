"use client";

import { useSyncExternalStore } from "react";
import { GalaHeader } from "@/components/gala-header";
import { JoinForm } from "@/components/lobby/join-form";
import { GalaStage } from "@/components/gala/tv-stage";

/** true si la URL trae ?join (llegó escaneando el QR). */
function useIsJoinLink() {
  return useSyncExternalStore(
    () => () => {},
    () => new URLSearchParams(window.location.search).has("join"),
    () => false
  );
}

const WIDE = "(min-width: 768px)";

/** Pantalla ancha (TV / PC) o angosta (celular); null antes de hidratar. */
function useIsWide() {
  return useSyncExternalStore<boolean | null>(
    (cb) => {
      const mq = window.matchMedia(WIDE);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(WIDE).matches,
    () => null
  );
}

export default function HomePage() {
  const isJoin = useIsJoinLink();
  const isWide = useIsWide();

  // Solo se monta una de las dos vistas: la TV escondida en un celular
  // cargaría videos y reproduciría canciones de fondo.
  return (
    <div className="flex min-h-screen flex-col">
      <GalaHeader />
      <main className="flex flex-col">
        {isWide === null ? null : isJoin || !isWide ? <JoinForm /> : <GalaStage />}
      </main>
    </div>
  );
}
