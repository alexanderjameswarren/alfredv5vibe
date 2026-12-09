-- 274, sb3_runpages-w4p 2.rp1 s21b, M2a: the rehearsal block, contract section 5, revision 22
-- (the hub's answers in sb_dataruns3-h4q-m72).
--   0. A guard: switchboard_run_request_shape_problem is still 273's body (prosrc md5, CRLF read as LF, measured live
--      at s22: action f9985067, run 5286313b). If it differs, nothing runs.
--   1. switchboard_run_request_shape_problem: 273's body, whole, with section 5 in revision 22's rules, in the order and
--      words of runContract.js rehearsalShapeProblems (it lists every problem; this returns the first):
--        a. rehearsal is {setup?, test_records, expect}, nothing else;
--        b. setup, when there: 1 to 10 steps, each {insert: {object, file, sha256}}, file a bare file name (no slash,
--           backslash or ..), sha256 64 lower-case hex;
--        c. set-up is refused on a logic run, and together with keep_test_records;
--        d. test_records is a list [{object, soql}], one entry per object (case ignored), no other keys; a single
--           string is refused, with no legacy branch;
--        e. each soql is a SELECT that includes Id, FROM that entry's object (brackets, i.e. subqueries, dropped and
--           white space made one space first, as runContract.js testRecordsSelect does); the first entry that isn't;
--        f. an entry for operation.object and for every set-up step's object (the set-up's count once it is whole);
--        g. operation.object's entry's SELECT includes expect.key_field (the other entries need not);
--        h. expect as before; then Q58: each key value once across pick and skip together (compared as text, a
--           number with its trailing zeros dropped, as JavaScript's String() writes it; a number JavaScript writes
--           with an exponent, 1e-7 or 1e21, compares as its digits here and may differ from runContract.js).
--      Manifests (manifest.setup {layers}) are runContract's alone, as before: the database doesn't read them.
-- Grants are restated; anon gets nothing. Ends with a smoke check (undone) and the conformance check.
-- Test: supabase/tests/sb3_runpages-w4p/8_rehearsal_shape_test.sql, with --test, after this is applied.

-- ============================================================================
-- 0. Guard: the live body is 273's.
-- ============================================================================
do $$
declare
  -- Measured at s22: md5(replace(prosrc, E'\r\n', E'\n')) of the live
  -- public.switchboard_run_request_shape_problem(jsonb), 273's body.
  v_want constant text[][] := array[
    ['public.switchboard_run_request_shape_problem(jsonb)', '9bd183a818ad8a5de70a7668c03c2812', '273']];
  v_md5 text;
begin
  for i in 1 .. array_length(v_want, 1) loop
    select md5(replace(prosrc, E'\r\n', E'\n')) into v_md5 from pg_proc where oid = to_regprocedure(v_want[i][1]);
    if v_md5 is distinct from v_want[i][2] then
      raise exception '% is not %''s body (md5 %); nothing was changed.', v_want[i][1], v_want[i][3], coalesce(v_md5, 'none: not found');
    end if;
  end loop;
end;
$$;

-- ============================================================================
-- 1. switchboard_run_request_shape_problem: 273's, with section 5 in revision 22's rules.
-- ============================================================================
create or replace function public.switchboard_run_request_shape_problem(p jsonb)
returns text
language plpgsql
immutable
set search_path = public, pg_temp
as $$
declare
  c_api   constant text := '^[A-Za-z][A-Za-z0-9_]{0,79}$';
  c_sha   constant text := '^[0-9a-f]{64}$';
  c_id    constant text := '^[a-zA-Z0-9]{15}([a-zA-Z0-9]{3})?$';
  c_write constant text[] := array['precheck', 'dataop', 'correction'];
  v_page  text;
  v_op    jsonb;
  v_kind  text;
  v_logic boolean;
  v_s     jsonb;
  v_sk    text;
  v_v     jsonb;
  v_x     jsonb;
  v_h     jsonb;
  v_num   numeric;
  v_codes text[];
  v_own   text;
  v_k     text;
  v_i     bigint;
  -- Section 5 (revision 22): the test_records entries, each read as runContract.js testRecordsSelect reads it.
  v_t       jsonb;
  v_e       jsonb;
  v_n       bigint;
  v_q       text;
  v_prev    text;
  v_l       text;
  v_pos     integer;
  v_obj     text;
  v_fields  text[];
  v_bad     bigint;
  v_bad_obj text;
  v_own_obj text;
  v_own_f   text[];
  v_key     text;
begin
  -- A request that isn't an object is each caller's own refusal.
  if jsonb_typeof(p) is distinct from 'object' then
    return null;
  end if;
  v_page  := coalesce(p->>'page', '');
  v_op    := case when jsonb_typeof(p->'operation') = 'object' then p->'operation' else '{}'::jsonb end;
  v_kind  := v_op->>'kind';
  v_logic := coalesce(v_kind = 'logic', false);
  v_s     := case when jsonb_typeof(p->'selected_by') = 'object' then p->'selected_by' else '{}'::jsonb end;
  v_sk    := v_s->>'kind';
  select array_remove(coalesce(array_agg(s->>'code'), '{}'), null) into v_codes
    from jsonb_array_elements(case when jsonb_typeof(p->'steps') = 'array' then p->'steps' else '[]'::jsonb end) s;

  -- ---- Section 1: the selection, on every page that selects (a check, delete page or removal page selects nothing).
  if v_page not in ('check', 'delete_test_data', 'remove_temp_code') then
    if v_sk = 'filter' then
      return 'Fix selected_by.kind: the structured filter is gone; select by soql (selected_by.where), ids or file.';
    end if;
    if v_logic and v_sk = 'file' then
      return 'Fix selected_by.kind: a logic run selects by soql or ids, never a file.';
    end if;
    if v_logic and v_sk = 'ids' and (v_op->'class'->>'input') = 'search' then
      return 'Fix selected_by.kind: with operation.class.input search the class finds its records by its own query, so select by soql.';
    end if;
    if v_sk = 'file' and v_kind in ('delete', 'remove_class') then
      return format('Fix selected_by.kind: a file of rows selects only for an insert, upsert, update (values.per_row) or multi; %s %s picks records that exist, so use soql or ids.',
                    case when v_kind = 'delete' then 'a' else 'an' end, v_kind);
    end if;
    if v_kind in ('update', 'insert', 'upsert', 'delete', 'multi', 'logic')
       and coalesce(v_sk, '') not in ('soql', 'ids')
       and not coalesce(v_sk = 'file' and v_kind in ('insert', 'upsert', 'update', 'multi'), false) then
      return case when v_kind in ('insert', 'upsert', 'update', 'multi') then 'Add selected_by: kind soql, ids or file, and its text.'
                  else 'Add selected_by: kind soql or ids, and its text.' end;
    end if;
    -- An undo selects what its run changed, from the backup: it lists no Ids and has no WHERE of its own.
    if v_page <> 'undo' then
      if v_s ? 'sandbox_text' then
        return 'Leave selected_by.sandbox_text out: the rehearsal finds its TEST records by rehearsal.test_records.';
      end if;
      if coalesce(v_sk, '') <> 'soql' and v_s ? 'where' then
        return 'Leave selected_by.where out: only kind soql has a WHERE clause.';
      end if;
      if coalesce(v_sk, '') <> 'ids' and (v_s ? 'ids' or v_s ? 'ids_file') then
        return 'Leave selected_by.ids and ids_file out: only kind ids lists Ids.';
      end if;
      if v_sk = 'soql' then
        if not coalesce(jsonb_typeof(v_s->'text') = 'string' and (v_s->>'text') ~ '\S', false) then
          return 'Add selected_by.text: why these records, in diagnosis''s words.';
        end if;
        if not coalesce(jsonb_typeof(v_s->'where') = 'string' and (v_s->>'where') ~ '\S', false) then
          return 'Add selected_by.where: diagnosis''s WHERE clause, as text.';
        end if;
        if length(v_s->>'where') > 90000 then
          return format('Fix selected_by.where: at most 90,000 characters (it has %s).', to_char(length(v_s->>'where'), 'FM999,999,999,999'));
        end if;
        v_own := public.switchboard_where_own_clause(v_s->>'where');
        if v_own is not null then
          -- 2.rp1 (contract 1 and 14): every clause word, in runContract's words.
          return format('Fix selected_by.where: no SELECT, FROM, LIMIT, ORDER BY, OFFSET, GROUP BY, HAVING, FOR UPDATE, FOR VIEW, FOR REFERENCE, UPDATE TRACKING, UPDATE VIEWSTAT or WITH of its own (it has %s); only the condition goes here, the code adds the rest.', v_own);
        end if;
      end if;
      if v_sk = 'ids' then
        if (v_s ? 'ids') = (v_s ? 'ids_file') then
          return 'Add selected_by.ids or selected_by.ids_file: the Ids, inline (up to 10,000) or in a file, not both.';
        end if;
        if v_s ? 'ids' then
          if not coalesce(case when jsonb_typeof(v_s->'ids') = 'array' then jsonb_array_length(v_s->'ids') between 1 and 10000 end, false) then
            return 'Fix selected_by.ids: a list of 1 to 10,000 Salesforce Ids; more go in ids_file.';
          end if;
          select min(t.n) - 1 into v_i
            from jsonb_array_elements(v_s->'ids') with ordinality t(x, n)
           where jsonb_typeof(t.x) <> 'string' or (t.x #>> '{}') !~ c_id;
          if v_i is not null then
            return format('Fix selected_by.ids[%s]: a 15 or 18 character Salesforce Id.', v_i);
          end if;
          if (select count(distinct x) from jsonb_array_elements(v_s->'ids') x) <> jsonb_array_length(v_s->'ids') then
            return 'Fix selected_by.ids: an Id is listed twice.';
          end if;
        else
          v_x := v_s->'ids_file';
          v_num := case when jsonb_typeof(v_x) = 'object' and jsonb_typeof(v_x->'count') = 'number' then (v_x->>'count')::numeric end;
          if not coalesce(case when jsonb_typeof(v_x) = 'object'
                               then (v_x - array['path', 'sha256', 'count']) = '{}'::jsonb
                                    and jsonb_typeof(v_x->'path') = 'string' and (v_x->>'path') ~ '\S'
                                    and jsonb_typeof(v_x->'sha256') = 'string' and (v_x->>'sha256') ~ c_sha
                                    and v_num is not null and v_num = trunc(v_num) and v_num >= 1 end, false) then
            return 'Fix selected_by.ids_file: {path, sha256, count}: the file on the PC, its SHA-256 (64 lower-case hex) and its Id count, a whole number of 1 or more.';
          end if;
        end if;
      end if;
    end if;
  end if;

  -- ---- Section 2: an update's values (a check page carries the interrupted operation as it was).
  if v_page <> 'check' then
    if v_op ? 'field' or v_op ? 'value' then
      return 'Leave operation.field and operation.value out: an update''s values are operation.values.';
    end if;
    v_v := v_op->'values';
    if v_kind is distinct from 'update' then
      if v_op ? 'values' then
        return 'Leave operation.values out: only an update has values.';
      end if;
    elsif not (v_op ? 'values') then
      -- An undo puts back from the backup: it names no values.
      if v_page = any(c_write) then
        return 'Add operation.values: one {fields} or per_row {file, columns, sha256}.';
      end if;
    elsif not coalesce(case when jsonb_typeof(v_v) = 'object'
                            then (select count(*) from jsonb_object_keys(v_v)) = 1 and (v_v ?| array['one', 'per_row']) end, false) then
      return 'Fix operation.values: exactly one of one {fields} or per_row {file, columns, sha256}.';
    elsif v_v ? 'one' then
      v_x := v_v->'one';
      if not coalesce(case when jsonb_typeof(v_x) = 'object' and jsonb_typeof(v_x->'fields') = 'object'
                           then (v_x - 'fields'::text) = '{}'::jsonb
                                and (select count(*) from jsonb_each(v_x->'fields')) between 1 and 100
                                and not exists (select 1 from jsonb_each(v_x->'fields') f
                                                 where f.key !~ c_api or jsonb_typeof(f.value) not in ('string', 'number', 'boolean', 'null')) end, false) then
        return 'Fix operation.values.one: {fields: {Field: value}}, 1 to 100 fields, each an API name with text, a number, true, false or null (null blanks it).';
      end if;
      if v_sk = 'file' then
        return 'Fix operation.values: an update selected by a file uses per_row.';
      end if;
    else
      v_x := v_v->'per_row';
      if not coalesce(case when jsonb_typeof(v_x) = 'object' and jsonb_typeof(v_x->'columns') = 'array'
                           then (v_x - array['file', 'columns', 'sha256']) = '{}'::jsonb
                                and jsonb_typeof(v_x->'file') = 'string' and (v_x->>'file') ~ '\S'
                                and jsonb_typeof(v_x->'sha256') = 'string' and (v_x->>'sha256') ~ c_sha
                                and jsonb_array_length(v_x->'columns') between 2 and 100
                                and (v_x->'columns'->0) = '"Id"'::jsonb
                                and not exists (select 1 from jsonb_array_elements(v_x->'columns') c
                                                 where jsonb_typeof(c) <> 'string' or (c #>> '{}') !~ c_api)
                                and (select count(distinct c) from jsonb_array_elements(v_x->'columns') c) = jsonb_array_length(v_x->'columns') end, false) then
        return 'Fix operation.values.per_row: {file, columns, sha256}: the file on the PC, columns Id first then 1 to 99 fields (API names, none twice), and its SHA-256 (64 lower-case hex).';
      end if;
      if v_sk is distinct from 'file' then
        return 'Fix selected_by.kind: values.per_row selects by its file''s Ids, so use kind file.';
      end if;
    end if;
  end if;

  -- ---- Section 3: batch_size, a logic run's only.
  if p ? 'batch_size' and not v_logic then
    return 'Leave batch_size out: only a logic run has a batch size.';
  end if;
  if v_logic and v_page = any(c_write) then
    if not (p ? 'batch_size') then
      return 'Add batch_size: {size, why}, the batch scope 1 to 200 and diagnosis''s reason.';
    end if;
    v_x := p->'batch_size';
    v_num := case when jsonb_typeof(v_x) = 'object' and jsonb_typeof(v_x->'size') = 'number' then (v_x->>'size')::numeric end;
    if not coalesce(case when jsonb_typeof(v_x) = 'object'
                         then (v_x - array['size', 'why']) = '{}'::jsonb
                              and v_num is not null and v_num = trunc(v_num) and v_num between 1 and 200
                              and jsonb_typeof(v_x->'why') = 'string' and (v_x->>'why') ~ '\S' and length(v_x->>'why') <= 300 end, false) then
      return 'Fix batch_size: {size (a whole number 1 to 200), why (1 to 300 characters)}, nothing else.';
    end if;
  end if;

  -- ---- Section 4: check, how success is read, on the pages that write.
  if p ? 'check' then
    if not (v_page = any(c_write)) then
      return 'Leave check out: only a pre-check, a data operation or a correction says how success is checked.';
    end if;
    v_x := p->'check';
    if not coalesce(case when jsonb_typeof(v_x) = 'object'
                         then ((v_x->'mode') = '"read_back"'::jsonb and (v_x - 'mode'::text) = '{}'::jsonb)
                              or ((v_x->'mode') = '"separate"'::jsonb and (v_x - array['mode', 'query', 'reason']) = '{}'::jsonb
                                  and jsonb_typeof(v_x->'query') = 'string' and (v_x->>'query') ~* '^\s*select\s' and length(v_x->>'query') <= 20000
                                  and jsonb_typeof(v_x->'reason') = 'string' and (v_x->>'reason') ~ '\S' and length(v_x->>'reason') <= 300) end, false) then
      return 'Fix check: {mode: read_back}, or {mode: separate, query (a SELECT of at most 20,000 characters), reason (1 to 300 characters)}.';
    end if;
  end if;

  -- ---- Section 5 (revision 22): the rehearsal, needed wherever the rehearsal runs. runContract.js
  -- rehearsalShapeProblems' order and words.
  if p ? 'rehearsal' and not (v_page = any(c_write)) then
    return 'Leave rehearsal out: only a pre-check, a data operation or a correction carries the rehearsal.';
  end if;
  if not (p ? 'rehearsal') then
    if v_page in ('precheck', 'correction') and 'rehearse_operation' = any(v_codes) then
      return 'Add rehearsal: {test_records, expect}, how the rehearsal finds its TEST records and which the selection must pick.';
    end if;
  else
    v_h := p->'rehearsal';
    if not coalesce(case when jsonb_typeof(v_h) = 'object' then (v_h - array['setup', 'test_records', 'expect']) = '{}'::jsonb end, false) then
      return 'Fix rehearsal: {setup?, test_records, expect}, nothing else.';
    end if;
    -- b. The set-up: 1 to 10 inserts, each file a bare file name (in the client repo's data-ops/<project code>/ folder).
    if v_h ? 'setup' then
      v_x := v_h->'setup';
      if not coalesce(case when jsonb_typeof(v_x) = 'array'
                           then jsonb_array_length(v_x) between 1 and 10
                                and not exists (select 1 from jsonb_array_elements(v_x) e
                                                 where not coalesce(case when jsonb_typeof(e) = 'object' and jsonb_typeof(e->'insert') = 'object'
                                                                         then (e - 'insert'::text) = '{}'::jsonb
                                                                              and ((e->'insert') - array['object', 'file', 'sha256']) = '{}'::jsonb
                                                                              and jsonb_typeof(e->'insert'->'object') = 'string' and (e->'insert'->>'object') ~ c_api
                                                                              and jsonb_typeof(e->'insert'->'file') = 'string' and (e->'insert'->>'file') ~ '[^ \t\n\r\f\v]'
                                                                              and strpos(e->'insert'->>'file', '/') = 0
                                                                              and strpos(e->'insert'->>'file', '\') = 0
                                                                              and strpos(e->'insert'->>'file', '..') = 0
                                                                              and jsonb_typeof(e->'insert'->'sha256') = 'string' and (e->'insert'->>'sha256') ~ c_sha end, false)) end, false) then
        return 'Fix rehearsal.setup: 1 to 10 steps, each {insert: {object, file, sha256}}: file a bare file name (no folder), sha256 64 lower-case hex.';
      end if;
      -- c. Refused for now.
      if v_logic then
        return 'Leave rehearsal.setup out of a logic run: set-up is not taken on a logic run yet.';
      end if;
      if p ? 'keep_test_records' then
        return 'Leave rehearsal.setup out, or keep_test_records: set-up and kept TEST records are not taken together yet.';
      end if;
    end if;
    -- d. A list [{object, soql}], one entry per object (case ignored), no object twice.
    v_t := v_h->'test_records';
    if not coalesce(case when jsonb_typeof(v_t) = 'array'
                         then jsonb_array_length(v_t) >= 1
                              and not exists (select 1 from jsonb_array_elements(v_t) x
                                               where not coalesce(case when jsonb_typeof(x) = 'object'
                                                                       then (x - array['object', 'soql']) = '{}'::jsonb
                                                                            and jsonb_typeof(x->'object') = 'string' and (x->>'object') ~ c_api
                                                                            and jsonb_typeof(x->'soql') = 'string' end, false))
                              and (select count(distinct lower(x->>'object')) from jsonb_array_elements(v_t) x) = jsonb_array_length(v_t) end, false) then
      return 'Fix rehearsal.test_records: a list of {object, soql}, one entry per object, no object twice.';
    end if;
    -- e. Each soql: brackets (subqueries) dropped, white space one space, then "select <fields> from <Object>".
    for v_e, v_n in select t.x, t.n - 1 from jsonb_array_elements(v_t) with ordinality t(x, n) order by t.n loop
      v_obj := null;
      v_fields := null;
      v_q := v_e->>'soql';
      loop
        v_prev := v_q;
        v_q := regexp_replace(v_q, '\([^()]*\)', '', 'g');
        exit when v_q = v_prev;
      end loop;
      -- ASCII white space only, as runContract.js SQL_SPACE (a no-break space is not white space in either).
      v_q := btrim(regexp_replace(v_q, '[ \t\n\r\f\v]+', ' ', 'g'));
      v_l := lower(v_q);
      v_pos := strpos(v_l, ' from ');
      if left(v_l, 7) = 'select ' and v_pos >= 8 then
        v_obj := substring(substr(v_q, v_pos + 6) from '^([A-Za-z][A-Za-z0-9_]*)(?: |$)');
        if v_obj is not null then
          v_fields := array(select btrim(f) from unnest(string_to_array(substr(v_l, 8, v_pos - 8), ',')) f);
        end if;
      end if;
      if v_bad is null and (v_obj is null or lower(v_obj) <> lower(v_e->>'object') or not ('id' = any(v_fields))) then
        v_bad := v_n;
        v_bad_obj := v_e->>'object';
      end if;
      if v_own_obj is null and jsonb_typeof(v_op->'object') = 'string' and lower(v_e->>'object') = lower(v_op->>'object') then
        v_own_obj := v_e->>'object';
        v_own_f := v_fields;
      end if;
    end loop;
    if v_bad is not null then
      return format('Fix rehearsal.test_records[%s]: soql must be a SELECT that includes Id, FROM %s.', v_bad, v_bad_obj);
    end if;
    -- f. An entry for the operation's object, then each set-up step's, in order (the set-up is whole by here).
    select u.o into v_k
      from unnest(case when jsonb_typeof(v_op->'object') = 'string' and (v_op->>'object') <> '' then array[v_op->>'object'] else '{}'::text[] end
                  || case when v_h ? 'setup' then array(select s.e->'insert'->>'object' from jsonb_array_elements(v_h->'setup') with ordinality s(e, n) order by s.n)
                          else '{}'::text[] end) with ordinality u(o, i)
     where not (lower(u.o) = any(array(select lower(x->>'object') from jsonb_array_elements(v_t) x)))
     order by u.i limit 1;
    if v_k is not null then
      return format('Add rehearsal.test_records: an entry for %s; the operation''s object and every set-up step''s object need one.', v_k);
    end if;
    -- g. The key field, in the operation object's SELECT only.
    v_key := case when jsonb_typeof(v_h->'expect') = 'object' and jsonb_typeof(v_h->'expect'->'key_field') = 'string' then v_h->'expect'->>'key_field' end;
    if v_own_obj is not null and v_key ~ c_api and not (lower(v_key) = any(v_own_f)) then
      return format('Fix rehearsal.test_records: the %s entry''s SELECT must include the key field %s.', v_own_obj, v_key);
    end if;
    -- h. expect, then Q58.
    v_x := v_h->'expect';
    if not coalesce(case when jsonb_typeof(v_x) = 'object' and jsonb_typeof(v_x->'pick') = 'array' and jsonb_typeof(v_x->'skip') = 'array'
                         then (v_x - array['key_field', 'pick', 'skip']) = '{}'::jsonb
                              and jsonb_typeof(v_x->'key_field') = 'string' and (v_x->>'key_field') ~ c_api
                              and jsonb_array_length(v_x->'pick') + jsonb_array_length(v_x->'skip') >= 1
                              and not exists (select 1 from jsonb_array_elements((v_x->'pick') || (v_x->'skip')) e
                                               where not (jsonb_typeof(e) = 'number' or (jsonb_typeof(e) = 'string' and (e #>> '{}') ~ '\S'))) end, false) then
      return 'Fix rehearsal.expect: {key_field (an API name), pick, skip (lists of values)}, naming at least one TEST record.';
    end if;
    if (select count(distinct case when jsonb_typeof(e) = 'number' then trim_scale((e #>> '{}')::numeric)::text else e #>> '{}' end) <> count(*)
          from jsonb_array_elements((v_x->'pick') || (v_x->'skip')) e) then
      return 'Fix rehearsal.expect: each key value once, across pick and skip together.';
    end if;
  end if;

  -- ---- Section 8: every undo names the data operation it undoes.
  if v_page = 'undo' and not coalesce(jsonb_typeof(p->'undo_of') = 'object' and (p->'undo_of') ? 'request_id', false) then
    return 'Add undo_of.request_id: the data operation request this undoes, a lower-case uuid; every undo names it.';
  end if;

  -- ---- Section 7: a logic run's operation.writes, and nothing else of a write on its operation.
  if v_page <> 'remove_temp_code' then
    if v_logic then
      v_x := v_op->'writes';
      if not coalesce(case when jsonb_typeof(v_x) = 'array' then jsonb_array_length(v_x) between 1 and 20 end, false) then
        return 'Add operation.writes: [{object, operation, fields}], 1 to 20 entries, every object, operation and field the class writes.';
      end if;
      select min(t.n) - 1 into v_i
        from jsonb_array_elements(v_x) with ordinality t(w, n)
       where not coalesce(case when jsonb_typeof(t.w) = 'object'
                               then (t.w - array['object', 'operation', 'fields']) = '{}'::jsonb
                                    and jsonb_typeof(t.w->'object') = 'string' and (t.w->>'object') ~ c_api
                                    and jsonb_typeof(t.w->'operation') = 'string' and (t.w->>'operation') in ('insert', 'update', 'delete')
                                    and case when (t.w->>'operation') = 'delete' then not (t.w ? 'fields')
                                             else coalesce(case when jsonb_typeof(t.w->'fields') = 'array'
                                                                then jsonb_array_length(t.w->'fields') between 1 and 100
                                                                     and not exists (select 1 from jsonb_array_elements(t.w->'fields') f
                                                                                      where jsonb_typeof(f) <> 'string' or (f #>> '{}') !~ c_api)
                                                                     and (select count(distinct f) from jsonb_array_elements(t.w->'fields') f) = jsonb_array_length(t.w->'fields') end, false) end end, false);
      if v_i is not null then
        return format('Fix operation.writes[%s]: {object (an API name), operation insert, update or delete, fields (1 to 100 API names, none twice; none for a delete)}, nothing else.', v_i);
      end if;
      -- The first object and operation named a second time, as runContract reports it.
      select g.k into v_k
        from (select (t.w->>'object') || ' ' || (t.w->>'operation') as k, (array_agg(t.n order by t.n))[2] as second
                from jsonb_array_elements(v_x) with ordinality t(w, n)
               group by 1 having count(*) > 1) g
       order by g.second limit 1;
      if v_k is not null then
        return format('Fix operation.writes: %s is named twice.', v_k);
      end if;
      select string_agg('operation.' || u.k, ', ' order by u.o) into v_k
        from unnest(array['fields', 'file', 'file_sha256', 'external_id', 'steps', 'match_field']) with ordinality u(k, o)
       where v_op ? u.k;
      if v_k is not null then
        return format('Leave %s out of a logic run: the class does the write, on what operation.writes declares.', v_k);
      end if;
    elsif v_op ? 'writes' then
      return 'Leave operation.writes out: only a logic run declares its writes.';
    end if;
  end if;
  return null;
end;
$$;
revoke all on function public.switchboard_run_request_shape_problem(jsonb) from public, anon;
grant execute on function public.switchboard_run_request_shape_problem(jsonb) to authenticated;
comment on function public.switchboard_run_request_shape_problem(jsonb) is
  '7b.1, 2.rp1: the first problem with a run request''s shape (contract 7b sections 1 to 5, 7 and 8; a WHERE with a clause of its own, contract 1 and 14; the rehearsal block in section 5 revision 22: test_records a list of {object, soql}, set-up files bare names, Q58), in runContract.js requestProblems'' words, or null. Called by switchboard_queue_run_request and switchboard_correct_run_request.';

-- ============================================================================
-- Smoke check (undone): revision 22's words on a whole pre-check, and the grants.
-- ============================================================================
do $$
declare
  c_base constant jsonb := $j${"page": "precheck", "operation": {"kind": "delete", "object": "Gift__c"},
    "selected_by": {"kind": "soql", "text": "x", "where": "A__c = 1"},
    "rehearsal": {"test_records": [{"object": "Gift__c", "soql": "SELECT Id, Name FROM Gift__c WHERE Name LIKE 'TEST-%'"}],
                  "expect": {"key_field": "Name", "pick": ["TEST-1"], "skip": ["TEST-2"]}}}$j$;
begin
  begin
    if public.switchboard_run_request_shape_problem(c_base) is not null then
      raise exception 'smoke check: a whole list-shaped rehearsal was refused';
    end if;
    if public.switchboard_run_request_shape_problem(jsonb_set(c_base, '{rehearsal,test_records}', '"SELECT Id, Name FROM Gift__c"'::jsonb))
       is distinct from 'Fix rehearsal.test_records: a list of {object, soql}, one entry per object, no object twice.' then
      raise exception 'smoke check: a single-string test_records was not refused in revision 22''s words';
    end if;
    if public.switchboard_run_request_shape_problem(jsonb_set(c_base, '{rehearsal,expect,skip}', '["TEST-1"]'::jsonb))
       is distinct from 'Fix rehearsal.expect: each key value once, across pick and skip together.' then
      raise exception 'smoke check: Q58 was not refused';
    end if;
    if public.switchboard_run_request_shape_problem(jsonb_set(c_base, '{rehearsal,test_records,0,soql}', '"SELECT Id FROM Gift__c"'::jsonb))
       is distinct from 'Fix rehearsal.test_records: the Gift__c entry''s SELECT must include the key field Name.' then
      raise exception 'smoke check: the key field was not looked for';
    end if;
    if public.switchboard_run_request_shape_problem(jsonb_set(c_base, '{rehearsal,setup}',
         jsonb_build_array(jsonb_build_object('insert', jsonb_build_object('object', 'Gift__c', 'file', 'data/gifts.csv', 'sha256', repeat('ab', 32))))))
       is distinct from 'Fix rehearsal.setup: 1 to 10 steps, each {insert: {object, file, sha256}}: file a bare file name (no folder), sha256 64 lower-case hex.' then
      raise exception 'smoke check: a set-up file in a folder was not refused';
    end if;
    if has_function_privilege('anon', 'public.switchboard_run_request_shape_problem(jsonb)', 'execute')
       or not has_function_privilege('authenticated', 'public.switchboard_run_request_shape_problem(jsonb)', 'execute') then
      raise exception 'smoke check: a grant is wrong';
    end if;
    raise exception 'rehearsal_shape_smoke_undo';
  exception when others then
    if sqlerrm <> 'rehearsal_shape_smoke_undo' then raise; end if;
  end;
  raise notice 'rehearsal_shape smoke check passed; everything undone.';
end;
$$;

-- ============================================================================
-- Result: must say CONFORMANT. Then run supabase/tests/sb3_runpages-w4p/8_rehearsal_shape_test.sql with --test.
-- ============================================================================
select public.platform_check_conformance() as conformance;
