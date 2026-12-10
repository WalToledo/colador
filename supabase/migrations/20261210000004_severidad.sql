-- Severidad de cada rojo: critico (filtra datos personales), alto, medio. Se decide por nombres de columnas, nunca por valores.
alter table public.resultados add column severidad text check (severidad in ('critico', 'alto', 'medio'));
