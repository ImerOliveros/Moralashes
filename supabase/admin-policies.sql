-- Moralashes: políticas de administrador (RLS)
-- Ejecutar en Supabase > SQL Editor > New query > Run.
-- Solo la cuenta oliverosimer92@gmail.com puede ver/gestionar
-- todas las citas y ver todos los perfiles.
-- Sin esto, la sección Administración de la página muestra
-- "No se pudieron cargar las citas / las clientas".

alter table public.profiles add column if not exists email text;

drop policy if exists "admin ve perfiles" on public.profiles;
create policy "admin ve perfiles" on public.profiles
  for select using (auth.jwt() ->> 'email' = 'oliverosimer92@gmail.com');

drop policy if exists "admin ve citas" on public.citas;
create policy "admin ve citas" on public.citas
  for select using (auth.jwt() ->> 'email' = 'oliverosimer92@gmail.com');

drop policy if exists "admin gestiona citas" on public.citas;
create policy "admin gestiona citas" on public.citas
  for update using (auth.jwt() ->> 'email' = 'oliverosimer92@gmail.com')
  with check (auth.jwt() ->> 'email' = 'oliverosimer92@gmail.com');

drop policy if exists "admin borra citas" on public.citas;
create policy "admin borra citas" on public.citas
  for delete using (auth.jwt() ->> 'email' = 'oliverosimer92@gmail.com');
