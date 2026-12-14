-- Permisos explícitos para el rol "authenticated". Los proyectos nuevos de Supabase pueden
-- no exponer automáticamente las tablas creadas por SQL; sin esto la app no puede leer
-- los perfiles y responde "Tu usuario no tiene acceso". La seguridad por filas sigue aplicando.
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function public.is_member(), public.is_admin() to authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;

-- Crea el perfil de los usuarios que ya existan sin uno.
insert into public.profiles (id, full_name, role)
select u.id, coalesce(u.raw_user_meta_data ->> 'full_name', split_part(u.email, '@', 1)), 'equipo'
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id);

-- Si nadie es administrador, el usuario más antiguo lo es.
update public.profiles set role = 'admin'
where id = (select u.id from auth.users u join public.profiles p on p.id = u.id order by u.created_at limit 1)
  and not exists (select 1 from public.profiles where role = 'admin');

-- Revisión: debe mostrar tu correo con rol admin.
select u.email, p.role from auth.users u left join public.profiles p on p.id = u.id order by u.created_at;
