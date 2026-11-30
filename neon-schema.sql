-- ============================================================
-- Factory Sales & Inventory System — Neon/PostgreSQL Schema
-- Run this in the Neon SQL Editor for your project
-- ============================================================

-- ============================================================
-- PRODUCTS
-- ============================================================
create table products (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  standard_price numeric(12,2),
  low_stock_threshold integer,
  sort_order integer,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);

-- Auto-assign sort_order for new products (places them at end of list)
create or replace function assign_product_sort_order()
returns trigger as $$
begin
  if new.sort_order is null then
    select coalesce(max(sort_order), 0) + 10 into new.sort_order from products;
  end if;
  return new;
end;
$$ language plpgsql;

create trigger trg_product_sort_order
before insert on products
for each row execute function assign_product_sort_order();

-- ============================================================
-- LOTS
-- ============================================================
create table lots (
  id uuid primary key default gen_random_uuid(),
  lot_number text not null unique,
  product_id uuid not null references products(id),
  date_received date not null,
  boxes_received integer not null check (boxes_received > 0),
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);

-- ============================================================
-- CUSTOMERS
-- ============================================================
create table customers (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);

-- ============================================================
-- PAYMENT CHANNELS
-- ============================================================
create table payment_channels (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);

-- ============================================================
-- ORDERS
-- ============================================================
create table orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  order_date date not null,
  customer_id uuid not null references customers(id),
  is_paid boolean not null default false,
  payment_channel_id uuid references payment_channels(id),
  bill_company boolean not null default false,
  bill_cash boolean not null default false,
  note text,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  created_by text
);

-- ============================================================
-- ORDER LINES
-- ============================================================
create table order_lines (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  lot_id uuid not null references lots(id),
  quantity integer not null check (quantity > 0),
  unit_price numeric(12,2) not null,
  is_price_adjusted boolean not null default false,
  created_at timestamptz not null default now()
);

-- ============================================================
-- STOCK ADJUSTMENTS
-- ============================================================
create table stock_adjustments (
  id uuid primary key default gen_random_uuid(),
  lot_id uuid not null references lots(id),
  quantity integer not null,
  reason text not null,
  note text,
  created_by text,
  created_at timestamptz not null default now()
);

-- ============================================================
-- CHANGE HISTORY
-- ============================================================
create table change_history (
  id uuid primary key default gen_random_uuid(),
  user_id text,
  user_email text,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  entity_label text,
  before_data jsonb,
  after_data jsonb,
  extra jsonb,
  created_at timestamptz not null default now()
);

-- ============================================================
-- VIEWS: lot remaining boxes
-- ============================================================
create or replace view lot_remaining as
select
  l.id as lot_id,
  l.lot_number,
  l.product_id,
  l.date_received,
  l.boxes_received,
  l.deleted_at,
  coalesce(sum(ol.quantity), 0) as boxes_sold,
  coalesce(sum(sa.quantity), 0) as adjustment_total,
  l.boxes_received
    - coalesce(sum(ol.quantity), 0)
    + coalesce(sum(sa.quantity), 0) as remaining_boxes
from lots l
left join order_lines ol on ol.lot_id = l.id
  and ol.order_id in (select id from orders where deleted_at is null)
left join stock_adjustments sa on sa.lot_id = l.id
group by l.id;

-- ============================================================
-- VIEWS: product stock totals
-- ============================================================
create or replace view product_stock as
select
  p.id as product_id,
  p.name,
  p.standard_price,
  p.low_stock_threshold,
  p.sort_order,
  coalesce(sum(lr.remaining_boxes), 0) as total_remaining
from products p
left join lot_remaining lr on lr.product_id = p.id and lr.deleted_at is null
where p.deleted_at is null
group by p.id, p.name, p.standard_price, p.low_stock_threshold, p.sort_order;

-- ============================================================
-- SEED DATA — products
-- ============================================================
insert into products (name, standard_price) values
  ('นิล 25-30', 630),
  ('นิล 25-30 (S)', 580),
  ('นิล 40-60', 750),
  ('นิล 60-80', 800),
  ('นิล 80-100', 850),
  ('นิล 40-60 (SP)', 780),
  ('นิลแล่ มารีน่า', 750),
  ('ทับทิม 100-120', 1100),
  ('ทับทิม 100-200', 1100),
  ('ทับทิม 120-150', 1150),
  ('ทับทิม 150-200', 1150),
  ('นิล 200-400', 1150),
  ('บุษรา 20-30', 670),
  ('บาซา 200-400', 800),
  ('กระพงขาว 15-20', 2000),
  ('กระพงขาว 200-300', 2000),
  ('กระพงขาว 300-500', 2000),
  ('นิลหั่นชิ้น', null);

-- ============================================================
-- SEED DATA — payment channels
-- ============================================================
insert into payment_channels (name) values
  ('เงินสด'),
  ('กสิกร พิชชาพร'),
  ('กสิกร ภาวิณี'),
  ('SCBเอกสมุทร'),
  ('กรุงศรี ภาวิณี'),
  ('กรุงเทพ'),
  ('อื่นๆ');
