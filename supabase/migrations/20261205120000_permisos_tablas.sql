-- Permisos de acceso a las tablas para la API de Supabase.
-- Producción los tenía por los permisos por defecto de los proyectos viejos; los proyectos
-- nuevos no los dan, y sin ellos la app recibe "permission denied for table ...".
-- El RLS sigue decidiendo QUÉ filas ve cada usuario; esto solo habilita la tabla.
-- Solo usuarios con sesión (authenticated); anon no lo necesita (la app no lee tablas sin login).
-- Convención: cada migración que cree una tabla nueva debe incluir su grant.

grant select, insert, update, delete on table
  public.cuenta,
  public.categoria,
  public.gasto_fijo,
  public.movimiento,
  public.alarma,
  public.perfil,
  public.extracto_tarjeta
to authenticated;

grant all on table
  public.cuenta,
  public.categoria,
  public.gasto_fijo,
  public.movimiento,
  public.alarma,
  public.perfil,
  public.extracto_tarjeta
to service_role;
