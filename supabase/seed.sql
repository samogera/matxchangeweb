-- Global material catalogue (super admin can extend it from /admin)
insert into material_categories(code, name) values
  ('PLASTIC', 'Plastics'), ('PAPER', 'Paper & cardboard'), ('METAL', 'Metals'),
  ('GLASS', 'Glass'), ('EWASTE', 'E-waste'), ('ORGANIC', 'Organics')
on conflict (code) do nothing;

insert into materials(category_id, code, name, epr_eligible)
select c.id, v.code, v.name, v.epr
  from (values
    ('PLASTIC', 'PET',   'PET bottles (clear)',          true),
    ('PLASTIC', 'PETC',  'PET bottles (coloured)',       true),
    ('PLASTIC', 'HDPE',  'HDPE (jerricans, containers)', true),
    ('PLASTIC', 'PP',    'PP (crates, chairs, caps)',    true),
    ('PLASTIC', 'LDPE',  'LDPE film',                    true),
    ('PAPER',   'CARD',  'Cardboard (OCC)',              true),
    ('PAPER',   'WHITE', 'White office paper',           true),
    ('PAPER',   'TETRA', 'Tetra Pak cartons',            true),
    ('METAL',   'ALU',   'Aluminium cans',               true),
    ('METAL',   'SCRAP', 'Steel scrap',                  false),
    ('METAL',   'COPPER','Copper',                       false),
    ('GLASS',   'GLASS', 'Glass bottles',                true),
    ('EWASTE',  'EWASTE','Mixed e-waste',                true),
    ('ORGANIC', 'ORG',   'Organic waste',                false)
  ) as v(cat, code, name, epr)
  join material_categories c on c.code = v.cat
on conflict (code) do nothing;
