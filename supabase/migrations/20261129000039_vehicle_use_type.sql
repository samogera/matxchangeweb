-- Cars, motorbikes and other vehicles used for company errands: tracked for fuel, maintenance and papers, never sent on load trips.
alter type vehicle_kind add value if not exists 'car';
alter type vehicle_kind add value if not exists 'motorbike';
alter table vehicles add column if not exists use_type text not null default 'cargo' check (use_type in ('cargo', 'company'));
