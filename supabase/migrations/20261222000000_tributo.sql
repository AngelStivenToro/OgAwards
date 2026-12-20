-- OG AWARDS · Fase de tributo en memoria de Gañán
--
--  · Nueva fase "tributo": va después de la sala de espera y antes de la
--    primera categoría. La TV y los celulares muestran un homenaje.
--  · El admin puede cambiar el nombre, el mensaje y la foto del homenaje.
--
-- Idempotente: se puede correr varias veces.

alter type public.gala_phase add value if not exists 'tributo' after 'lobby';

alter table public.rooms
  add column if not exists tribute_name text not null default 'Gañán';

alter table public.rooms
  add column if not exists tribute_message text not null
  default 'Gracias por cada risa, cada farra y cada historia. Esta gala también es tuya. Siempre serás parte de los OG.';

alter table public.rooms
  add column if not exists tribute_media_id uuid
  references public.media (id) on delete set null;

-- Que la API reconozca las columnas nuevas de inmediato
notify pgrst, 'reload schema';
