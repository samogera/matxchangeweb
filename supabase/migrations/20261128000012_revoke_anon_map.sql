-- Map and regulator helpers are for signed-in users only
revoke execute on function is_regulator(), network_map() from public, anon;
grant execute on function is_regulator(), network_map() to authenticated;
