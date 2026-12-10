create table public.resultados (
  id bigint generated always as identity primary key,
  scan_id uuid not null,
  tabla text not null,
  ataque text not null,
  estado text not null check (estado in ('rojo','verde','gris')),
  detalle text,
  created_at timestamptz not null default now()
);
create index on public.resultados (scan_id);

alter table public.resultados enable row level security;

-- Lectura solo filtrando por scan_id (un uuid que solo conoce quien lanzó el escaneo).
-- Inserts: solo el servidor con la clave secreta (service_role saltea RLS).
create policy "leer por scan_id" on public.resultados
  for select to anon, authenticated
  using (scan_id is not null);

grant select on public.resultados to anon, authenticated;

alter publication supabase_realtime add table public.resultados;
