-- OG AWARDS · Elimina el esquema de la edición 2025 (users, awards, nominees, votes)
--
-- Sus tablas nominees y votes chocan con las de 2026. Solo borra las tablas si
-- todavía tienen la forma de 2025, así que es seguro volver a correrla.
-- (Copia de los datos tomada antes de borrar: backups/og2025/*.json, fuera de git.)

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'votes' and column_name = 'rankings'
  ) then
    drop table public.votes cascade;
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'nominees' and column_name = 'award_id'
  ) then
    drop table public.nominees cascade;
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'awards' and column_name = 'category'
  ) then
    drop table public.awards cascade;
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'users' and column_name = 'has_voted'
  ) then
    drop table public.users cascade;
  end if;
end $$;
