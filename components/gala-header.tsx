"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAwards } from "@/components/awards-provider";

const NAV_ITEMS = [
  { href: "/", label: "Inicio" },
  { href: "/pantalla", label: "Pantalla TV" },
  { href: "/votar", label: "Votar" },
  { href: "/recuento", label: "Recuento" },
];

export function GalaHeader({ compact = false }: { compact?: boolean }) {
  const pathname = usePathname();
  const { session, roomCode, logout, hydrated } = useAwards();

  return (
    <header className="sticky top-0 z-40 border-b border-gold/15 bg-background/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link href="/" className="group flex items-center gap-3 shrink-0">
          <img src="/og-awards/og-logo-main.png" alt="OG AWARDS" className="max-w-20 max-h-20" />
          <div className="leading-tight">
            <div className="flex items-center gap-2">
              <span className="text-base font-bold tracking-wider text-gold-gradient sm:text-lg">
                OG AWARDS
              </span>
              <span className="hidden rounded-full border border-gold/30 bg-gold/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-gold-bright sm:inline-block">
                {roomCode}
              </span>
            </div>
            {!compact && (
              <p className="text-[11px] text-muted">Evento privado OG GANG</p>
            )}
          </div>
        </Link>

        <nav className="hidden items-center gap-1 rounded-full border border-white/10 bg-surface p-1 md:flex">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-medium transition-all ${
                  active
                    ? "bg-gold-metallic text-black font-semibold shadow-sm"
                    : "text-zinc-300 hover:bg-white/5 hover:text-gold-bright"
                }`}
              >
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          {hydrated && session ? (
            <div className="flex items-center gap-2 rounded-full border border-gold/25 bg-surface-elevated py-1 pl-2.5 pr-1.5">
              <span className="text-base" aria-hidden="true">
                {session.avatar}
              </span>
              <div className="hidden text-left leading-none sm:block">
                <p className="text-xs font-semibold text-foreground">
                  {session.name}
                </p>
                <p className="mt-0.5 text-[10px] uppercase tracking-wider text-gold-bright">
                  {session.role === "host" ? "Anfitrión" : "Invitado"}
                </p>
              </div>
              <button
                type="button"
                onClick={logout}
                title="Cerrar sesión"
                className="ml-1 flex h-7 w-7 items-center justify-center rounded-full text-zinc-400 transition-colors hover:bg-white/10 hover:text-gold-bright"
              ></button>
            </div>
          ) : (
            <Link
              href="/login"
              className="bg-gold-metallic rounded-full px-4 py-2 text-xs font-bold tracking-wide transition-transform active:scale-95 sm:text-sm"
            >
              Iniciar Sesión
            </Link>
          )}
        </div>
      </div>

      {/* Mobile navigation strip */}
      <nav className="flex items-center justify-around border-t border-white/5 bg-surface/90 px-2 py-1.5 md:hidden">
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? "bg-gold/15 text-gold-bright border border-gold/30"
                  : "text-zinc-400 hover:text-foreground"
              }`}
            >
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
