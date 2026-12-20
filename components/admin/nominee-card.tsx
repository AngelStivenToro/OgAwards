"use client";

import { type ChangeEvent, useState } from "react";
import type { MediaKind } from "@/lib/database.types";
import { type NomineeWithMedia, deleteNominee, updateNominee, uploadNomineeMedia } from "@/lib/gala-db";
import { deleteMedia, mediaUrl } from "@/lib/media";
import { SHAPE_STYLES } from "@/lib/awards-data";
import { Button, ErrorText, Input, Textarea, errorMessage } from "./ui";

const KIND_LABEL: Record<MediaKind, string> = {
  image: "Imagen",
  video: "Video",
  song: "Canción",
  audio: "Audio",
};

const MAX_BYTES = 50 * 1024 * 1024;

function kindFromFile(file: File): MediaKind | null {
  if (file.type.startsWith("image/")) return "image";
  if (file.type.startsWith("video/")) return "video";
  if (file.type.startsWith("audio/")) return "song";
  return null;
}

export function NomineeCard({
  room,
  nominee,
  onChange,
}: {
  room: string;
  nominee: NomineeWithMedia;
  onChange: () => Promise<void>;
}) {
  const [form, setForm] = useState({
    title: nominee.title,
    protagonist: nominee.protagonist,
    context: nominee.context,
  });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const dirty =
    form.title !== nominee.title || form.protagonist !== nominee.protagonist || form.context !== nominee.context;

  const run = async (label: string, fn: () => Promise<unknown>) => {
    setBusy(label);
    setError(null);
    try {
      await fn();
      await onChange();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const onFiles = (e: ChangeEvent<HTMLInputElement>) => {
    const files = [...(e.target.files ?? [])];
    e.target.value = "";
    if (!files.length) return;
    void run("upload", async () => {
      for (const file of files) {
        const kind = kindFromFile(file);
        if (!kind) throw new Error(`"${file.name}" no es imagen, audio ni video`);
        if (file.size > MAX_BYTES) throw new Error(`"${file.name}" pesa más de 50 MB`);
        const title = file.name.replace(/\.[^.]+$/, "");
        await uploadNomineeMedia(room, nominee.id, file, kind, title);
      }
    });
  };

  const style = SHAPE_STYLES[nominee.shape];

  return (
    <article className="flex flex-col gap-3 rounded-2xl border border-white/6 bg-surface/70 p-4">
      <div className="flex items-start gap-3">
        <span
          className={`mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border font-mono text-sm font-bold ${style.badgeBg}`}
        >
          {nominee.key_label}
        </span>
        <div className="flex flex-1 flex-col gap-2">
          <Input
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="font-semibold"
            aria-label="Título"
          />
          <Input
            value={form.protagonist}
            onChange={(e) => setForm({ ...form, protagonist: e.target.value })}
            placeholder="Protagonista (opcional)"
          />
          <Textarea
            value={form.context}
            onChange={(e) => setForm({ ...form, context: e.target.value })}
            placeholder="Contexto o descripción (opcional)"
          />
        </div>
      </div>

      {nominee.media.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {nominee.media.map((m) => (
            <figure key={m.id} className="group relative overflow-hidden rounded-xl border border-white/8 bg-black/40">
              {m.kind === "image" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={mediaUrl(m)} alt={m.title} className="aspect-video w-full object-cover" />
              ) : m.kind === "video" ? (
                <video src={mediaUrl(m)} controls preload="metadata" className="aspect-video w-full object-cover" />
              ) : (
                <div className="flex aspect-video flex-col justify-end gap-1 p-2">
                  <span className="text-2xl">🎵</span>
                  <audio src={mediaUrl(m)} controls preload="none" className="h-8 w-full" />
                </div>
              )}
              <figcaption className="flex items-center justify-between gap-1 px-2 py-1 text-[11px] text-text-tertiary">
                <span className="truncate" title={m.title}>
                  {KIND_LABEL[m.kind]} · {m.title}
                </span>
                <button
                  type="button"
                  title="Quitar archivo"
                  disabled={busy !== null}
                  onClick={() => {
                    if (confirm(`¿Quitar "${m.title}"?`)) void run("media", () => deleteMedia(m));
                  }}
                  className="shrink-0 rounded px-1 text-red-400 hover:bg-red-500/15"
                >
                  ✕
                </button>
              </figcaption>
            </figure>
          ))}
        </div>
      )}

      <ErrorText>{error}</ErrorText>

      <div className="flex flex-wrap items-center gap-2">
        <label
          className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border border-gold/30 px-3 py-2 text-sm text-gold-bright transition-colors hover:bg-gold/10 ${
            busy ? "pointer-events-none opacity-50" : ""
          }`}
        >
          <input type="file" multiple accept="image/*,audio/*,video/*" onChange={onFiles} className="sr-only" />
          {busy === "upload" ? "Subiendo…" : "+ Imagen / música / video"}
        </label>
        <div className="ml-auto flex gap-2">
          <Button
            variant="danger"
            disabled={busy !== null}
            onClick={() => {
              if (confirm(`¿Borrar la nominación "${nominee.title}"?`)) void run("delete", () => deleteNominee(nominee.id));
            }}
          >
            Borrar
          </Button>
          <Button
            disabled={!dirty || !form.title.trim()}
            busy={busy === "save"}
            onClick={() => void run("save", () => updateNominee(nominee.id, { ...form, title: form.title.trim() }))}
          >
            Guardar
          </Button>
        </div>
      </div>
    </article>
  );
}
