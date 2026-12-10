-- Deja la víctima ROTA otra vez para la demo: vuelve a poner las políticas con bugs
-- y devuelve los permisos de update completos. Correr en el SQL Editor (o: supabase db query --linked -f).

do $$ declare p record; begin
  for p in select policyname, tablename from pg_policies where schemaname = 'public' and tablename in ('perfiles', 'pedidos') loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

create policy "perfil propio select" on public.perfiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "perfil propio update" on public.perfiles
  for update to authenticated using ((select auth.uid()) = id);
-- Bug: update sobre todas las columnas (incluye is_admin).
grant select, update on public.perfiles to authenticated;

-- Bug: cualquiera logueado ve todos los pedidos.
create policy "pedidos select" on public.pedidos
  for select to authenticated using (auth.uid() is not null);
create policy "pedidos update" on public.pedidos
  for update to authenticated using ((select auth.uid()) = user_id);
grant select, update on public.pedidos to authenticated;
