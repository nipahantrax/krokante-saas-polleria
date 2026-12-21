-- =============================================================================
-- KROKANTE CLOUD — Esquema SQL Multi-Tenant listo para Supabase (PostgreSQL)
-- Ejecuta este script en el SQL Editor de tu proyecto Supabase para migrar
-- la capa local de src/utils/tenantStore.ts a base de datos real + Realtime.
-- =============================================================================

create extension if not exists "pgcrypto";

-- 1. Negocios / Tenants (Cada pollería tiene su slug único)
create table if not exists public.tenants (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  slogan text not null default 'Crujiente de verdad, directo a tu mesa.',
  greeting text not null default '¡Hola, Amante del Pollo!',
  logo_url text,
  primary_color text not null default '#d62027',
  whatsapp_local text not null default '76264631',
  country_prefix text not null default '591',
  payment_qr_url text,
  payment_bank_label text not null default 'QR Simple • Banco Unión / BNB',
  is_open boolean not null default true,
  owner_username text not null unique,
  owner_password_hash text not null,
  master_pin text not null default '1234',
  promo_enabled boolean not null default true,
  promo_eyebrow text not null default 'OFERTA EXCLUSIVA',
  promo_title text not null default 'Hasta 30% DCTO',
  promo_subtitle text not null default 'En combos seleccionados',
  promo_discount_pct integer not null default 30 check (promo_discount_pct between 0 and 80),
  promo_cta_label text not null default 'Pedir Ahora',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Categorías por negocio
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  slug text not null,
  label text not null,
  image_url text not null,
  sort_order integer not null default 0,
  unique (tenant_id, slug)
);

-- 3. Productos / Combos dinámicos en Bolivianos (Bs.)
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  category_slug text not null,
  secondary_categories text[] not null default '{}',
  title text not null,
  subtitle text not null,
  price_bs numeric(10, 2) not null check (price_bs >= 0),
  badge_text text,
  badge_tone text check (badge_tone in ('crimson', 'amber')),
  image_url text not null,
  portions text not null default '1 pers.',
  prep_time text not null default '12 min',
  spicy boolean not null default false,
  allow_customization boolean not null default true,
  is_available boolean not null default true,
  is_hidden boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- 4. Comandas / Pedidos en vivo (Cocina KDS)
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  folio text not null,
  customer_name text not null,
  customer_phone text not null default '',
  modality text not null check (modality in ('mesa', 'llevar', 'delivery')),
  table_number integer,
  delivery_address text,
  delivery_lat numeric(9, 6),
  delivery_lng numeric(9, 6),
  payment_method text not null check (payment_method in ('qr', 'efectivo', 'tarjeta')),
  payment_status text not null default 'pendiente' check (payment_status in ('pendiente', 'verificado')),
  order_source text not null default 'online' check (order_source in ('online', 'caja')),
  cash_received_bs numeric(10, 2),
  cash_change_bs numeric(10, 2),
  payment_receipt_url text,
  general_note text,
  items_json jsonb not null,
  subtotal_bs numeric(10, 2) not null,
  discount_bs numeric(10, 2) not null default 0,
  total_bs numeric(10, 2) not null,
  status text not null default 'nuevo' check (status in ('nuevo', 'preparando', 'listo', 'entregado', 'cancelado')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Índices para consultas rápidas por tenant
create index if not exists idx_products_tenant on public.products(tenant_id, sort_order);
create index if not exists idx_orders_tenant_status on public.orders(tenant_id, status, created_at desc);

-- Habilitar Row Level Security (RLS)
alter table public.tenants enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;

-- Políticas iniciales para demo pública (en producción restringir writes por auth.uid())
create policy "Lectura pública de negocios" on public.tenants for select using (true);
create policy "Lectura pública de categorías" on public.categories for select using (true);
create policy "Lectura pública de productos" on public.products for select using (true);
create policy "Crear pedidos públicos" on public.orders for insert with check (true);
create policy "Leer pedidos propios o panel" on public.orders for select using (true);

-- Publicar cambios en tiempo real para el Monitor de Comandas (KDS)
alter publication supabase_realtime add table public.orders;
alter publication supabase_realtime add table public.products;
alter publication supabase_realtime add table public.tenants;

-- Storage buckets sugeridos:
--   • menu-assets (logos, fotos de platos, QR de cobro) — público lectura
--   • payment-receipts (comprobantes QR de clientes) — lectura autenticada cocina
