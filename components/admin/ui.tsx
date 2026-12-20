"use client";

import type { ButtonHTMLAttributes, InputHTMLAttributes, TextareaHTMLAttributes } from "react";

export const inputClass =
  "w-full rounded-xl border border-white/10 bg-surface-secondary px-3.5 py-2.5 text-sm text-foreground outline-none transition-colors placeholder:text-text-muted focus:border-gold/60";

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${inputClass} ${props.className ?? ""}`} />;
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={2} {...props} className={`${inputClass} resize-y ${props.className ?? ""}`} />;
}

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[11px] font-medium uppercase tracking-wider text-text-tertiary">{label}</span>
      {children}
    </label>
  );
}

type Variant = "gold" | "ghost" | "danger";

const variants: Record<Variant, string> = {
  gold: "bg-gold-metallic font-bold",
  ghost: "border border-white/10 text-text-secondary hover:border-white/25 hover:text-foreground",
  danger: "border border-red-500/30 text-red-400 hover:bg-red-500/10",
};

export function Button({
  variant = "gold",
  busy = false,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; busy?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      disabled={props.disabled || busy}
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm transition-all active:scale-[0.97] disabled:opacity-50 ${variants[variant]} ${props.className ?? ""}`}
    >
      {busy ? (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-current/30 border-t-current" />
      ) : (
        props.children
      )}
    </button>
  );
}

export function ErrorText({ children }: { children: React.ReactNode }) {
  if (!children) return null;
  return <p className="text-sm text-red-400">{children}</p>;
}

export const errorMessage = (err: unknown) =>
  err instanceof Error ? err.message : "Algo salió mal, intenta de nuevo.";
