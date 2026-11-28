-- New role for truck drivers (separate migration: an enum value must be committed before policies use it)
alter type app_role add value if not exists 'driver';
