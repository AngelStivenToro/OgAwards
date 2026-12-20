"use client";

import { useState } from "react";
import { AdminDashboard } from "@/components/admin/admin-dashboard";
import { AdminGate } from "@/components/admin/admin-gate";
import { LiveControl } from "@/components/admin/live-control";
import { Button } from "@/components/admin/ui";
import { GalaHeader } from "@/components/gala-header";
import { DEFAULT_ROOM_CODE } from "@/lib/awards-data";
import { signOutAdmin } from "@/lib/gala-db";

type Tab = "live" | "content";

export default function AdminPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <GalaHeader compact />
      <main className="flex flex-1 flex-col">
        <AdminGate>{(email) => <AdminHome room={DEFAULT_ROOM_CODE} email={email} />}</AdminGate>
      </main>
    </div>
  );
}

function AdminHome({ room, email }: { room: string; email: string }) {
  const [tab, setTab] = useState<Tab>("live");
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-text-tertiary">Sala {room} · Admin</p>
          <h1 className="mt-1 text-3xl font-black tracking-tight text-gold-gradient">Panel de la gala</h1>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden text-sm text-text-tertiary sm:inline">{email}</span>
          <Button variant="ghost" onClick={() => void signOutAdmin()}>
            Cerrar sesión
          </Button>
        </div>
      </div>

      <div className="flex gap-1 self-start rounded-2xl border border-white/8 bg-surface/70 p-1">
        {(
          [
            ["live", "🎬 En vivo"],
            ["content", "🗂️ Categorías y nominaciones"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
              tab === id ? "bg-gold-metallic" : "text-text-secondary hover:text-foreground"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "live" ? <LiveControl room={room} /> : <AdminDashboard room={room} />}
    </div>
  );
}
