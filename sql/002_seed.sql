insert into products (sku, name, description, price_cents)
values
  ('ALLO-TEE-001', 'Everyday Recovery Tee', 'Breathable cotton tee for post-work comfort.', 129900),
  ('ALLO-BTL-002', 'Hydration Steel Bottle', 'Insulated bottle for clinics, travel, and long shifts.', 89900),
  ('ALLO-KIT-003', 'Care Essentials Kit', 'Compact bundle for first-time customers.', 249900)
on conflict (sku) do update
set name = excluded.name,
    description = excluded.description,
    price_cents = excluded.price_cents;

insert into warehouses (code, name, city)
values
  ('BLR', 'Bengaluru Fulfillment', 'Bengaluru'),
  ('MUM', 'Mumbai West Hub', 'Mumbai'),
  ('DEL', 'Delhi North Hub', 'Delhi')
on conflict (code) do update
set name = excluded.name,
    city = excluded.city;

with product_rows as (
  select id, sku from products
),
warehouse_rows as (
  select id, code from warehouses
),
seed(product_sku, warehouse_code, total_units) as (
  values
    ('ALLO-TEE-001', 'BLR', 8),
    ('ALLO-TEE-001', 'MUM', 4),
    ('ALLO-TEE-001', 'DEL', 2),
    ('ALLO-BTL-002', 'BLR', 5),
    ('ALLO-BTL-002', 'MUM', 7),
    ('ALLO-BTL-002', 'DEL', 1),
    ('ALLO-KIT-003', 'BLR', 3),
    ('ALLO-KIT-003', 'MUM', 2),
    ('ALLO-KIT-003', 'DEL', 5)
)
insert into stock_levels (product_id, warehouse_id, total_units, reserved_units)
select p.id, w.id, s.total_units, 0
from seed s
join product_rows p on p.sku = s.product_sku
join warehouse_rows w on w.code = s.warehouse_code
on conflict (product_id, warehouse_id) do update
set total_units = excluded.total_units,
    reserved_units = least(stock_levels.reserved_units, excluded.total_units);
