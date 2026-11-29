-- Cars, motorbikes and other vehicles used for company errands: tracked for fuel, maintenance and papers, never sent on load trips.
alter type vehicle_kind add value if not exists 'car';
alter type vehicle_kind add value if not exists 'motorbike';
alter table vehicles add column if not exists use_type text not null default 'cargo' check (use_type in ('cargo', 'company'));
alter table vehicles drop constraint if exists vehicles_capacity_kg_check;
alter table vehicles add constraint vehicles_capacity_kg_check check (capacity_kg >= 0 and (use_type = 'company' or capacity_kg > 0));
