-- Moralashes — esquema de prueba (Supabase / Postgres)
-- Ejecutar en Supabase → SQL Editor. No incluye datos reales.
-- Este archivo es idempotente: se puede volver a correr sin errores
-- de "already exists" (las políticas y constraints se recrean).

-- Perfiles: una fila por cuenta registrada (auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nombre text not null,
  telefono text,
  email text,
  created_at timestamptz not null default now()
);

-- Citas
create table if not exists public.citas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  servicio text not null check (servicio in ('Uñas', 'Keratina', 'Rizado de pestañas')),
  fecha date not null,
  hora time not null,
  notas text,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'confirmada', 'cancelada')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Solo viernes (5), sábado (6) y domingo (0), de 10:00 a 18:00,
-- y solo fechas a partir de hoy.
-- extract(dow) en Postgres: 0=domingo, 5=viernes, 6=sábado
do $$ begin
  alter table public.citas add constraint citas_dia_valido
    check (extract(dow from fecha) in (0, 5, 6));
exception when duplicate_object then null;
end $$;
do $$ begin
  alter table public.citas add constraint citas_hora_valida
    check (hora >= '10:00' and hora <= '18:00');
exception when duplicate_object then null;
end $$;
do $$ begin
  alter table public.citas add constraint citas_fecha_futura
    check (fecha >= current_date);
exception when duplicate_object then null;
end $$;

-- Un hueco (fecha + hora) solo se puede reservar una vez, sea quien sea.
-- Las citas canceladas liberan el hueco.
drop index if exists citas_usuario_fecha_hora_unica;
create unique index if not exists citas_fecha_hora_unica
  on public.citas (fecha, hora)
  where estado <> 'cancelada';
create index if not exists citas_fecha_hora_idx on public.citas (fecha, hora);

-- updated_at se actualiza solo en cada cambio.
create or replace function public.actualizar_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;
drop trigger if exists citas_updated_at on public.citas;
create trigger citas_updated_at
  before update on public.citas
  for each row execute function public.actualizar_updated_at();

alter table public.profiles enable row level security;
alter table public.citas enable row level security;

-- Sin estos permisos, PostgREST devuelve "permission denied" aunque
-- existan las políticas RLS. Solo usuarios con sesión (authenticated).
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.citas to authenticated;

-- Clienta: ve y crea solo sus citas y su perfil
drop policy if exists "perfil propio" on public.profiles;
create policy "perfil propio" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "citas propias lectura" on public.citas;
create policy "citas propias lectura" on public.citas
  for select using (auth.uid() = user_id);
drop policy if exists "citas propias crear" on public.citas;
create policy "citas propias crear" on public.citas
  for insert with check (auth.uid() = user_id);
drop policy if exists "citas propias cancelar" on public.citas;
create policy "citas propias cancelar" on public.citas
  for update using (auth.uid() = user_id)
  with check (auth.uid() = user_id and estado = 'cancelada');

-- Administración: solo la cuenta oliverosimer92@gmail.com ve y gestiona
-- todas las citas y ve todos los perfiles. Se controla con políticas RLS
-- por correo en el JWT, no con la service_role key en el navegador.
-- Cuando se tenga el correo de la novia, añadirlo con IN ('...', '...').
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
