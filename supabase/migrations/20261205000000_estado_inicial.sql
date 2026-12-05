-- Estado inicial de la base (2026-12-05)
-- Reconstruido desde producción (ptbyqjbbopnfiwwukgmc), que se creó a mano desde el panel.
-- En producción esta migración se marca como "ya aplicada" (no se ejecuta).
-- No incluye rls_auto_enable / event trigger ensure_rls: los crea Supabase al elegir
-- "activar RLS automáticamente" al crear el proyecto.

-- ============================================================
-- Tablas
-- ============================================================

create table public.cuenta (
  id              uuid        not null default gen_random_uuid(),
  usuario_id      uuid        not null default auth.uid(),
  nombre          text        not null,
  tipo            text        not null,
  saldo_inicial   bigint      not null default 0,
  moneda          text        not null default 'PYG'::text,
  archivada       boolean     not null default false,
  created_at      timestamptz not null default now(),
  limite_credito  bigint,
  dia_cierre      smallint,
  dia_vencimiento smallint,
  constraint cuenta_pkey primary key (id),
  constraint cuenta_usuario_id_fkey foreign key (usuario_id) references auth.users(id) on delete cascade,
  constraint cuenta_tipo_check check (tipo = any (array['efectivo'::text, 'banco'::text, 'tarjeta'::text, 'ahorro'::text, 'billetera'::text])),
  constraint cuenta_limite_credito_check check (limite_credito > 0),
  constraint cuenta_dia_cierre_check check (dia_cierre >= 1 and dia_cierre <= 31),
  constraint cuenta_dia_vencimiento_check check (dia_vencimiento >= 1 and dia_vencimiento <= 31),
  constraint cuenta_campos_credito_check check (tipo = 'tarjeta'::text or (limite_credito is null and dia_cierre is null and dia_vencimiento is null))
);

create table public.categoria (
  id         uuid        not null default gen_random_uuid(),
  usuario_id uuid        not null default auth.uid(),
  nombre     text        not null,
  tipo       text        not null,
  created_at timestamptz not null default now(),
  constraint categoria_pkey primary key (id),
  constraint categoria_usuario_id_fkey foreign key (usuario_id) references auth.users(id) on delete cascade,
  constraint categoria_tipo_check check (tipo = any (array['gasto'::text, 'ingreso'::text]))
);

create table public.gasto_fijo (
  id              uuid        not null default gen_random_uuid(),
  usuario_id      uuid        not null default auth.uid(),
  cuenta_id       uuid        not null,
  categoria_id    uuid,
  descripcion     text        not null,
  monto           bigint      not null,
  frecuencia      text        not null default 'mensual'::text,
  dia_cobro       integer,
  fecha_inicio    date        not null default current_date,
  tiene_plazo     boolean     not null default false,
  cantidad_cuotas integer,
  activo          boolean     not null default true,
  created_at      timestamptz not null default now(),
  constraint gasto_fijo_pkey primary key (id),
  constraint gasto_fijo_usuario_id_fkey foreign key (usuario_id) references auth.users(id) on delete cascade,
  constraint gasto_fijo_cuenta_id_fkey foreign key (cuenta_id) references public.cuenta(id) on delete cascade,
  constraint gasto_fijo_categoria_id_fkey foreign key (categoria_id) references public.categoria(id) on delete set null,
  constraint gasto_fijo_monto_check check (monto > 0),
  constraint gasto_fijo_frecuencia_check check (frecuencia = any (array['mensual'::text, 'quincenal'::text, 'semanal'::text, 'anual'::text])),
  constraint gasto_fijo_dia_cobro_check check (dia_cobro >= 1 and dia_cobro <= 31),
  constraint gasto_fijo_check check (not tiene_plazo or (cantidad_cuotas is not null and cantidad_cuotas > 0))
);

create table public.movimiento (
  id            uuid        not null default gen_random_uuid(),
  usuario_id    uuid        not null default auth.uid(),
  cuenta_id     uuid        not null,
  categoria_id  uuid,
  gasto_fijo_id uuid,
  tipo          text        not null,
  monto         bigint      not null,
  fecha         date        not null default current_date,
  descripcion   text,
  estado        text        not null default 'pagado'::text,
  grupo_transf  uuid,
  numero_cuota  integer,
  total_cuotas  integer,
  created_at    timestamptz not null default now(),
  constraint movimiento_pkey primary key (id),
  constraint movimiento_usuario_id_fkey foreign key (usuario_id) references auth.users(id) on delete cascade,
  constraint movimiento_cuenta_id_fkey foreign key (cuenta_id) references public.cuenta(id) on delete cascade,
  constraint movimiento_categoria_id_fkey foreign key (categoria_id) references public.categoria(id) on delete set null,
  constraint movimiento_gasto_fijo_id_fkey foreign key (gasto_fijo_id) references public.gasto_fijo(id) on delete set null,
  constraint movimiento_tipo_check check (tipo = any (array['gasto'::text, 'ingreso'::text, 'transferencia_salida'::text, 'transferencia_entrada'::text])),
  constraint movimiento_monto_check check (monto > 0),
  constraint movimiento_estado_check check (estado = any (array['pendiente'::text, 'pagado'::text]))
);

create table public.alarma (
  id            uuid        not null default gen_random_uuid(),
  usuario_id    uuid        not null default auth.uid(),
  movimiento_id uuid        not null,
  dias_antes    integer     not null default 3,
  avisar_el     date        not null,
  enviada       boolean     not null default false,
  created_at    timestamptz not null default now(),
  constraint alarma_pkey primary key (id),
  constraint alarma_usuario_id_fkey foreign key (usuario_id) references auth.users(id) on delete cascade,
  constraint alarma_movimiento_id_fkey foreign key (movimiento_id) references public.movimiento(id) on delete cascade,
  constraint alarma_dias_antes_check check (dias_antes >= 0)
);

create table public.perfil (
  id             uuid        not null,
  nombre_usuario text        not null,
  avatar_url     text,
  created_at     timestamptz not null default now(),
  constraint perfil_pkey primary key (id),
  constraint perfil_id_fkey foreign key (id) references auth.users(id) on delete cascade
);

create table public.extracto_tarjeta (
  id                uuid        not null default gen_random_uuid(),
  usuario_id        uuid        not null default auth.uid(),
  cuenta_id         uuid        not null,
  fecha_cierre      date        not null,
  fecha_vencimiento date        not null,
  monto_total       bigint,
  pago_minimo       bigint,
  created_at        timestamptz not null default now(),
  constraint extracto_tarjeta_pkey primary key (id),
  constraint extracto_tarjeta_usuario_id_fkey foreign key (usuario_id) references auth.users(id) on delete cascade,
  constraint extracto_tarjeta_cuenta_id_fkey foreign key (cuenta_id) references public.cuenta(id) on delete cascade,
  constraint extracto_tarjeta_cuenta_id_fecha_cierre_key unique (cuenta_id, fecha_cierre),
  constraint extracto_tarjeta_check check (fecha_vencimiento > fecha_cierre)
);

-- ============================================================
-- RLS: cada usuario solo ve y modifica sus propias filas
-- ============================================================

alter table public.cuenta           enable row level security;
alter table public.categoria        enable row level security;
alter table public.gasto_fijo       enable row level security;
alter table public.movimiento       enable row level security;
alter table public.alarma           enable row level security;
alter table public.perfil           enable row level security;
alter table public.extracto_tarjeta enable row level security;

create policy "cuenta_dueño" on public.cuenta
  for all using (auth.uid() = usuario_id) with check (auth.uid() = usuario_id);

create policy "categoria_dueño" on public.categoria
  for all using (auth.uid() = usuario_id) with check (auth.uid() = usuario_id);

create policy "gasto_fijo_dueño" on public.gasto_fijo
  for all using (auth.uid() = usuario_id) with check (auth.uid() = usuario_id);

create policy "movimiento_dueño" on public.movimiento
  for all using (auth.uid() = usuario_id) with check (auth.uid() = usuario_id);

create policy "alarma_dueño" on public.alarma
  for all using (auth.uid() = usuario_id) with check (auth.uid() = usuario_id);

create policy "perfil_dueño" on public.perfil
  for all using (auth.uid() = id) with check (auth.uid() = id);

create policy "extracto: ver propios" on public.extracto_tarjeta
  for select using (usuario_id = auth.uid());

create policy "extracto: crear propios" on public.extracto_tarjeta
  for insert with check (
    usuario_id = auth.uid()
    and exists (
      select 1 from public.cuenta c
      where c.id = extracto_tarjeta.cuenta_id and c.usuario_id = auth.uid() and c.tipo = 'tarjeta'::text
    )
  );

create policy "extracto: editar propios" on public.extracto_tarjeta
  for update using (usuario_id = auth.uid())
  with check (
    usuario_id = auth.uid()
    and exists (
      select 1 from public.cuenta c
      where c.id = extracto_tarjeta.cuenta_id and c.usuario_id = auth.uid() and c.tipo = 'tarjeta'::text
    )
  );

create policy "extracto: borrar propios" on public.extracto_tarjeta
  for delete using (usuario_id = auth.uid());

-- ============================================================
-- Storage: bucket privado de avatares, una carpeta por usuario (<uid>/archivo)
-- ============================================================

insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', false)
on conflict (id) do nothing;

create policy "avatar_ver_propio" on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "avatar_subir_propio" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "avatar_actualizar_propio" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "avatar_borrar_propio" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
