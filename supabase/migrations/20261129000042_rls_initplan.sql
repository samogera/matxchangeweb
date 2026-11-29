-- Evaluate auth.uid() once per query instead of once per row (Supabase advisor auth_rls_initplan).
do $$
declare p record; q text; w text; s text;
begin
  for p in select schemaname, tablename, policyname, qual, with_check from pg_policies
           where schemaname in ('public','storage')
             and (coalesce(qual,'') ~ 'auth\.uid\(\)' or coalesce(with_check,'') ~ 'auth\.uid\(\)')
             and not (coalesce(qual,'') ~ 'select auth\.uid' or coalesce(with_check,'') ~ 'select auth\.uid')
  loop
    q := regexp_replace(p.qual, 'auth\.uid\(\)', '(select auth.uid())', 'g');
    w := regexp_replace(p.with_check, 'auth\.uid\(\)', '(select auth.uid())', 'g');
    s := format('alter policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
    if q is not null then s := s || format(' using (%s)', q); end if;
    if w is not null then s := s || format(' with check (%s)', w); end if;
    execute s;
  end loop;
end $$;
