"use client";

import { useAwards } from "@/components/awards-provider";
import { GalaHeader } from "@/components/gala-header";

export default function HomePage() {
  const { categories, participants, phase, roomCode, session, hydrated } =
    useAwards();

  const onlineCount = participants.filter((p) => p.isOnline).length;

  return (
    <div className="flex min-h-screen flex-col">
      <GalaHeader />
      <main className="flex flex-col">
        <section className="block md:hidden">Movil</section>
        <section className="hidden md:block">PC</section>
      </main>
    </div>
  );
}
