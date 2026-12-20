"use client";

import { type FormEvent, useCallback, useEffect, useState } from "react";
import {
  type CategoryWithNominees,
  createCategory,
  createNominee,
  deleteCategory,
  fetchGala,
  signOutAdmin,
  updateCategory,
} from "@/lib/gala-db";
import { NomineeCard } from "./nominee-card";
import { Button, ErrorText, Field, Input, errorMessage } from "./ui";

export function AdminDashboard({ room, email }: { room: string; email: string }) {
  const [categories, setCategories] = useState<CategoryWithNominees[] | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const data = await fetchGala(room);
      setCategories(data);
      setSelectedId((id) => (id && data.some((c) => c.id === id) ? id : (data[0]?.id ?? null)));
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [room]);

  useEffect(() => {
    let active = true;
    fetchGala(room)
      .then((data) => {
        if (!active) return;
        setCategories(data);
        setSelectedId(data[0]?.id ?? null);
      })
      .catch((err) => active && setError(errorMessage(err)));
    return () => {
      active = false;
    };
  }, [room]);

  const selected = categories?.find((c) => c.id === selectedId) ?? null;
  const totalNominees = categories?.reduce((s, c) => s + c.nominees.length, 0) ?? 0;

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-text-tertiary">Sala {room} · Admin</p>
          <h1 className="mt-1 text-3xl font-black tracking-tight text-gold-gradient">Categorías y nominaciones</h1>
          {categories && (
            <p className="mt-1 text-sm text-text-tertiary">
              {categories.length} categorías · {totalNominees} nominaciones
            </p>
          )}
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden text-sm text-text-tertiary sm:inline">{email}</span>
          <Button variant="ghost" onClick={() => void signOutAdmin()}>
            Cerrar sesión
          </Button>
        </div>
      </div>

      <ErrorText>{error}</ErrorText>

      {!categories ? (
        <div className="flex justify-center py-24">
          <span className="h-8 w-8 animate-spin rounded-full border-2 border-gold/30 border-t-gold" />
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
          <aside className="flex flex-col gap-3">
            <nav className="flex max-h-[70vh] flex-col gap-1 overflow-y-auto rounded-2xl border border-white/6 bg-surface/70 p-2">
              {categories.length === 0 && (
                <p className="p-3 text-sm text-text-tertiary">Aún no hay categorías.</p>
              )}
              {categories.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedId(c.id)}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                    c.id === selectedId ? "bg-gold/15 text-foreground" : "text-text-secondary hover:bg-white/5"
                  }`}
                >
                  <span className="w-6 text-right font-mono text-xs text-text-muted">{c.position}</span>
                  <span className="text-lg">{c.emoji}</span>
                  <span className="flex-1 truncate text-sm font-medium">{c.title}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] ${
                      c.nominees.length < 3 ? "bg-red-500/15 text-red-300" : "bg-white/8 text-text-tertiary"
                    }`}
                    title={c.nominees.length < 3 ? "Necesita al menos 3 para el Top 3" : undefined}
                  >
                    {c.nominees.length}
                  </span>
                </button>
              ))}
            </nav>
            <NewCategoryForm
              room={room}
              onCreated={async (id) => {
                await reload();
                setSelectedId(id);
              }}
            />
          </aside>

          <section>
            {selected ? (
              <CategoryEditor key={selected.id} room={room} category={selected} onChange={reload} />
            ) : (
              <p className="rounded-2xl border border-dashed border-white/10 p-10 text-center text-text-tertiary">
                Crea una categoría para empezar.
              </p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

function NewCategoryForm({ room, onCreated }: { room: string; onCreated: (id: string) => Promise<void> }) {
  const [title, setTitle] = useState("");
  const [emoji, setEmoji] = useState("🏆");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const cat = await createCategory(room, {
        title: title.trim(),
        emoji: emoji.trim() || "🏆",
        tag: tagFromTitle(title),
      });
      setTitle("");
      await onCreated(cat.id);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3 rounded-2xl border border-white/6 bg-surface/70 p-4">
      <p className="text-sm font-semibold text-foreground">Nueva categoría</p>
      <div className="flex gap-2">
        <Input value={emoji} onChange={(e) => setEmoji(e.target.value)} className="w-14 text-center" aria-label="Emoji" />
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ej: Verso del año" required />
      </div>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" busy={busy}>
        Crear categoría
      </Button>
    </form>
  );
}

/** "Verso del año" → "VERSO" */
function tagFromTitle(title: string) {
  const word = title.trim().split(/\s+/).find((w) => w.length > 2 && !/^(la|el|los|las)$/i.test(w));
  return (word ?? title).toUpperCase().slice(0, 24) || "GENERAL";
}

function CategoryEditor({
  room,
  category,
  onChange,
}: {
  room: string;
  category: CategoryWithNominees;
  onChange: () => Promise<void>;
}) {
  const [form, setForm] = useState({
    title: category.title,
    subtitle: category.subtitle,
    tag: category.tag,
    emoji: category.emoji,
  });
  const [saving, setSaving] = useState(false);
  const [newNominee, setNewNominee] = useState("");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dirty =
    form.title !== category.title ||
    form.subtitle !== category.subtitle ||
    form.tag !== category.tag ||
    form.emoji !== category.emoji;

  const run = async (fn: () => Promise<unknown>, setBusy: (b: boolean) => void) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await onChange();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const save = () => run(() => updateCategory(category.id, { ...form, tag: form.tag.trim().toUpperCase() || "GENERAL" }), setSaving);

  const remove = () => {
    if (!confirm(`¿Borrar "${category.title}" con sus ${category.nominees.length} nominaciones y votos?`)) return;
    void run(() => deleteCategory(category.id), setSaving);
  };

  const addNominee = (e: FormEvent) => {
    e.preventDefault();
    if (!newNominee.trim()) return;
    void run(async () => {
      await createNominee(category.id, { title: newNominee.trim() });
      setNewNominee("");
    }, setAdding);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-white/6 bg-surface/70 p-5">
        <div className="grid gap-4 sm:grid-cols-[80px_1fr_160px]">
          <Field label="Emoji">
            <Input value={form.emoji} onChange={(e) => setForm({ ...form, emoji: e.target.value })} className="text-center text-lg" />
          </Field>
          <Field label="Título">
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </Field>
          <Field label="Etiqueta">
            <Input value={form.tag} maxLength={24} onChange={(e) => setForm({ ...form, tag: e.target.value })} />
          </Field>
        </div>
        <Field label="Descripción (opcional)">
          <Input
            value={form.subtitle}
            placeholder="Se muestra debajo del título en la pantalla"
            onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
          />
        </Field>
        <ErrorText>{error}</ErrorText>
        <div className="flex flex-wrap justify-between gap-2">
          <Button variant="danger" onClick={remove} disabled={saving}>
            Borrar categoría
          </Button>
          <Button onClick={() => void save()} busy={saving} disabled={!dirty}>
            Guardar cambios
          </Button>
        </div>
      </div>

      <div className="flex items-baseline justify-between">
        <h2 className="text-lg font-bold text-foreground">
          Nominaciones <span className="text-text-tertiary">({category.nominees.length})</span>
        </h2>
        {category.nominees.length < 3 && (
          <p className="text-xs text-red-300">Agrega al menos 3 para poder votar el Top 3</p>
        )}
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        {category.nominees.map((n) => (
          <NomineeCard key={n.id} room={room} nominee={n} onChange={onChange} />
        ))}
      </div>

      {category.nominees.length < 26 && (
        <form onSubmit={addNominee} className="flex gap-2 rounded-2xl border border-dashed border-white/15 p-4">
          <Input value={newNominee} onChange={(e) => setNewNominee(e.target.value)} placeholder="Nueva nominación…" />
          <Button type="submit" busy={adding} className="shrink-0">
            Agregar
          </Button>
        </form>
      )}
    </div>
  );
}
