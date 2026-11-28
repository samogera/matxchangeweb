-- Regulators (NEMA, county environment officers): platform-wide read access to reports and the network map.
alter type app_role add value if not exists 'regulator';
