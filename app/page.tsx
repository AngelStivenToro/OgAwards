"use client";

import { useSyncExternalStore } from "react";
import { GalaHeader } from "@/components/gala-header";
import { JoinForm } from "@/components/lobby/join-form";
import TvSection from "./TvSection";

/** true si la URL trae ?join (llegó escaneando el QR). */
function useIsJoinLink() {
  return useSyncExternalStore(
    () => () => {},
    () => new URLSearchParams(window.location.search).has("join"),
    () => false
  );
}

export default function HomePage() {
  const isJoin = useIsJoinLink();

  return (
    <div className="flex min-h-screen flex-col">
      <GalaHeader />
      <main className="flex flex-col">
        {isJoin ? (
          <JoinForm />
        ) : (
          <>
            <section className="block md:hidden">
              <JoinForm />
            </section>
            <section className="hidden md:block">
              <TvSection />
            </section>
          </>
        )}
      </main>
    </div>
  );
}
