"use client";

import { GalaHeader } from "@/components/gala-header";
import { JoinForm } from "@/components/lobby/join-form";

/** Para los celulares: registrarse y votar el Top 3 de cada categoría. */
export default function VotarPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <GalaHeader compact />
      <main className="flex flex-1 flex-col">
        <JoinForm />
      </main>
    </div>
  );
}
