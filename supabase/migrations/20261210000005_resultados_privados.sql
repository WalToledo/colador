-- `resultados` deja de ser legible desde el navegador: los resultados viajan por Realtime Broadcast
-- al canal del escaneo (scan:<scan_id>) y en la respuesta del servidor. Solo el servidor (secret) lee y escribe.
drop policy if exists "leer por scan_id" on public.resultados;
revoke all on public.resultados from anon, authenticated;
alter publication supabase_realtime drop table public.resultados;
