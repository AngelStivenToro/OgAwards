"use client";

import { type ChangeEvent, useState } from "react";
import { type LiveRoom, setStage } from "@/lib/gala-live";
import { uploadMedia } from "@/lib/media";
import { Button, ErrorText, Field, Input, Textarea, errorMessage } from "./ui";

/** Foto, nombre y mensaje del homenaje que sale en la TV y los celulares. */
export function TributeEditor({ room, live }: { room: string; live: LiveRoom }) {
  const [name, setName] = useState(live.tribute_name);
  const [message, setMessage] = useState(live.tribute_message);
  const [busy, setBusy] = useState<"save" | "photo" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const dirty = name !== live.tribute_name || message !== live.tribute_message;

  const run = async (kind: "save" | "photo", fn: () => Promise<unknown>) => {
    setBusy(kind);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const onPhoto = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("La foto debe ser una imagen");
      return;
    }
    void run("photo", async () => {
      const media = await uploadMedia(room, file, "image", `Tributo · ${name}`);
      await setStage(room, { tribute_media_id: media.id });
    });
  };

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-amber-200/20 bg-surface/80 p-5">
      <div>
        <h3 className="font-bold text-foreground">🕯️ Tributo</h3>
        <p className="text-sm text-text-tertiary">
          Se muestra en la TV y en los celulares cuando pasas a la fase de tributo.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
        <div className="flex flex-col gap-3">
          <Field label="Nombre">
            <Input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Mensaje">
            <Textarea rows={3} value={message} maxLength={400} onChange={(e) => setMessage(e.target.value)} />
          </Field>
        </div>
        <label
          className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-amber-200/30 px-6 py-4 text-sm text-amber-100/80 transition-colors hover:bg-amber-200/5 ${
            busy ? "pointer-events-none opacity-50" : ""
          }`}
        >
          <input type="file" accept="image/*" onChange={onPhoto} className="sr-only" />
          <span className="text-3xl">{live.tribute_media_id ? "🖼️" : "📷"}</span>
          {busy === "photo" ? "Subiendo…" : live.tribute_media_id ? "Cambiar foto" : "Subir foto"}
        </label>
      </div>

      <ErrorText>{error}</ErrorText>
      <div className="flex justify-end gap-2">
        {live.tribute_media_id && (
          <Button
            variant="ghost"
            disabled={busy !== null}
            onClick={() => void run("photo", () => setStage(room, { tribute_media_id: null }))}
          >
            Quitar foto
          </Button>
        )}
        <Button
          disabled={!dirty || !name.trim()}
          busy={busy === "save"}
          onClick={() =>
            void run("save", () => setStage(room, { tribute_name: name.trim(), tribute_message: message.trim() }))
          }
        >
          Guardar
        </Button>
      </div>
    </section>
  );
}
