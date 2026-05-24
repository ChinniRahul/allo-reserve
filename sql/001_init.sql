create extension if not exists "pgcrypto";

create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  sku text not null unique,
  name text not null,
  description text not null default '',
  price_cents integer not null check (price_cents >= 0),
  created_at timestamptz not null default now()
);

create table if not exists warehouses (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  city text not null,
  created_at timestamptz not null default now()
);

create table if not exists stock_levels (
  product_id uuid not null references products(id) on delete cascade,
  warehouse_id uuid not null references warehouses(id) on delete cascade,
  total_units integer not null check (total_units >= 0),
  reserved_units integer not null default 0 check (reserved_units >= 0),
  updated_at timestamptz not null default now(),
  primary key (product_id, warehouse_id),
  check (reserved_units <= total_units)
);

create type reservation_status as enum ('pending', 'confirmed', 'released');

create table if not exists reservations (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id),
  warehouse_id uuid not null references warehouses(id),
  quantity integer not null check (quantity > 0),
  status reservation_status not null default 'pending',
  expires_at timestamptz not null,
  confirmed_at timestamptz,
  released_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists reservations_pending_expiry_idx
  on reservations (expires_at)
  where status = 'pending';

create table if not exists idempotency_keys (
  key text not null,
  method text not null,
  path text not null,
  request_hash text not null,
  status_code integer,
  response_body jsonb,
  created_at timestamptz not null default now(),
  primary key (key, method, path)
);

create or replace function touch_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists touch_stock_levels_updated_at on stock_levels;
create trigger touch_stock_levels_updated_at
before update on stock_levels
for each row execute function touch_updated_at();

drop trigger if exists touch_reservations_updated_at on reservations;
create trigger touch_reservations_updated_at
before update on reservations
for each row execute function touch_updated_at();
