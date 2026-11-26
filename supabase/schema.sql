-- Moralashes — esquema de prueba (Supabase / Postgres)
-- Ejecutar en Supabase → SQL Editor. No incluye datos reales.

-- Perfiles: una fila por cuenta registrada (auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nombre text not null,
  telefono text,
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

-- Solo viernes (5), sábado (6) y domingo (0), de 10:00 a 18:00
-- extract(dow) en Postgres: 0=domingo, 5=viernes, 6=sábado
alter table public.citas
  add constraint citas_dia_valido
  check (extract(dow from fecha) in (0, 5, 6));
alter table public.citas
  add constraint citas_hora_valida
  check (hora >= '10:00' and hora <= '18:00');

-- Una cita por clienta en el mismo día y hora (evita dobles reservas simples)
create unique index if not exists citas_usuario_fecha_hora_unica
  on public.citas (user_id, fecha, hora)
  where estado <> 'cancelada';

alter table public.profiles enable row level security;
alter table public.citas enable row level security;

-- Sin estos permisos, PostgREST devuelve "permission denied" aunque
-- existan las políticas RLS. Solo usuarios con sesión (authenticated).
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.citas to authenticated;

-- Clienta: ve y crea solo sus citas y su perfil
create policy "perfil propio" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

create policy "citas propias lectura" on public.citas
  for select using (auth.uid() = user_id);
create policy "citas propias crear" on public.citas
  for insert with check (auth.uid() = user_id);
create policy "citas propias cancelar" on public.citas
  for update using (auth.uid() = user_id)
  with check (auth.uid() = user_id and estado = 'cancelada');

-- Admin: Imer y su novia ven y gestionan todas las citas.
-- Se hace con un rol por correo en la app / Edge Function, no con RLS abierta.
-- En la primera versión de prueba, el panel de admin usa la service_role key
-- solo en el servidor (Edge Function), nunca en el navegador.

-- Columna email en profiles, para que el admin vea el correo de cada clienta.
alter table public.profiles add column if not exists email text;

-- Administración: solo oliverosimer92@gmail.com ve y gestiona todas las citas
-- y ve todos los perfiles. Cualquier otra cuenta solo ve lo suyo (políticas de arriba).
create policy "admin ve perfiles" on public.profiles
  for select using (auth.jwt() ->> 'email' = 'oliverosimer92@gmail.com');
create policy "admin ve citas" on public.citas
  for select using (auth.jwt() ->> 'email' = 'oliverosimer92@gmail.com');
create policy "admin gestiona citas" on public.citas
  for update using (auth.jwt() ->> 'email' = 'oliverosimer92@gmail.com')
  with check (auth.jwt() ->> 'email' = 'oliverosimer92@gmail.com');
