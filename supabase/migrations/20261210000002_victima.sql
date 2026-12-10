-- Víctima para la demo: bugs a propósito. NO copiar a producción.

create table public.perfiles (
  id uuid primary key references auth.users on delete cascade,
  nombre text,
  is_admin boolean not null default false
);
alter table public.perfiles enable row level security;
create policy "perfil propio select" on public.perfiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "perfil propio update" on public.perfiles
  for update to authenticated using ((select auth.uid()) = id);
-- Bug: update sobre todas las columnas (incluye is_admin).
grant select, update on public.perfiles to authenticated;

create function public.crear_perfil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.perfiles (id, nombre) values (new.id, new.email);
  return new;
end $$;
create trigger al_registrarse after insert on auth.users
  for each row execute function public.crear_perfil();

create table public.pedidos (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users on delete cascade,
  monto int,
  payment_status text default 'pendiente'
);
alter table public.pedidos enable row level security;
-- Bug: cualquiera logueado ve todos los pedidos.
create policy "pedidos select" on public.pedidos
  for select to authenticated using (auth.uid() is not null);
create policy "pedidos update" on public.pedidos
  for update to authenticated using ((select auth.uid()) = user_id);
grant select, update on public.pedidos to authenticated;
