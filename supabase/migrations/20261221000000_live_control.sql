-- OG AWARDS · Control en vivo de la gala
--
--  · rooms.spotlight_nominee_id: el nominado que la TV muestra en grande
--    (con sus fotos, canciones y videos) mientras se presenta la categoría.
--  · phase_started_at lo pone la base (hora del servidor) cada vez que cambia
--    la fase o la categoría: así la cuenta regresiva es igual en todas partes.
--  · server_now(): hora del servidor, para corregir relojes desfasados.
--  · reset_gala(): borra los votos de la sala y vuelve a la sala de espera.
--
-- Idempotente: se puede correr varias veces.

alter table public.rooms
  add column if not exists spotlight_nominee_id text
  references public.nominees (id) on delete set null;

create or replace function public.rooms_touch_phase()
returns trigger
language plpgsql
as $$
begin
  if new.phase is distinct from old.phase
     or new.current_category_id is distinct from old.current_category_id then
    new.phase_started_at := now();
  end if;
  return new;
end $$;

drop trigger if exists rooms_touch_phase on public.rooms;
create trigger rooms_touch_phase
  before update on public.rooms
  for each row execute function public.rooms_touch_phase();

create or replace function public.server_now()
returns timestamptz
language sql
stable
as $$ select now() $$;

grant execute on function public.server_now() to anon, authenticated;

create or replace function public.reset_gala(p_room text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not is_admin() then
    raise exception 'Solo el admin puede reiniciar la gala';
  end if;
  delete from votes v using categories c
  where c.id = v.category_id and c.room = p_room;
  update rooms
  set phase = 'lobby', current_category_id = null, spotlight_nominee_id = null
  where code = p_room;
end $$;

revoke all on function public.reset_gala(text) from public;
grant execute on function public.reset_gala(text) to authenticated;

-- Que la API reconozca la columna y las funciones nuevas de inmediato
notify pgrst, 'reload schema';
