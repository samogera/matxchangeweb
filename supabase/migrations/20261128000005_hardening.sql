-- Internal helpers and trigger functions are not part of the API: only the RPCs the app calls stay executable.
revoke execute on function require_role(uuid, app_role[]) from authenticated;
revoke execute on function open_batch_for(uuid, uuid, uuid) from authenticated;
revoke execute on function batch_evidence_hash(uuid) from authenticated;
revoke execute on function current_buy_price(uuid, uuid) from authenticated;
revoke execute on function guard_org_fields() from authenticated;
revoke execute on function handle_new_user() from authenticated;
revoke execute on function sync_batch_weight() from authenticated;
revoke execute on function write_audit() from authenticated;
revoke execute on function block_audit_changes() from authenticated;
revoke execute on function block_line_changes() from authenticated;
revoke execute on function touch_updated_at() from authenticated;

-- pg_net out of the public schema (its functions live in schema "net" either way)
drop extension if exists pg_net;
create extension pg_net with schema extensions;
