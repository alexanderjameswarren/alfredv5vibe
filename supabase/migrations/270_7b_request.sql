-- 270 (numbered at s10), sb3_runpages-w4p 7b.1 s6, s7 and s8: the run request contract (docs/7b-run-contract.md,
-- revision 4) in the database: sections 1 to 5, section 7's request fields and section 8's undo rule (s6), with
-- runContract's rules and runContract's words (requestProblems: selectionProblems, valuesProblems, runPartsProblems,
-- writesProblems); section 6's option B and section 7's Check results on the run pages (s7); section 7's three phases
-- (Deploy and count, Start, Check results) and what a passed Check results marks gone (s8).
--
--   0. A guard: each function replaced below is still the body this file was written against (prosrc md5, CRLF read as
--      LF, measured live on 2026-12-04): 268's queue, 267's correct, 263's consume and retry, 260's preview. If any
--      differs, nothing in this file runs.
--   1. switchboard_where_own_clause(text): the SELECT, FROM, LIMIT or ORDER BY a WHERE clause has of its own, outside
--      its quoted strings and brackets (a subquery's are its own), or null: runContract's whereOwnClause.
--   2. switchboard_run_request_shape_problem(jsonb): the first problem with a request's shape, in runContract's words,
--      or null. New items: selected_by kind soql {where} or ids {ids | ids_file {path, sha256, count}} or file; the
--      structured filter and selected_by.sandbox_text refused; operation.values one {fields} or per_row {file, columns,
--      sha256}, operation.field and operation.value refused; batch_size {size 1 to 200, why} on a logic run only;
--      check {mode: read_back} or {mode: separate, query, reason}; rehearsal {setup?, test_records, expect}; a logic
--      run's operation.writes [{object, operation, fields}]; undo_of.request_id on every undo. Each limit is the plan's
--      (progress file, 7b.1 section): no others.
--  2b. switchboard_check_results_gone(uuid, text) (s8): whether a passed Check results removed the class (with its
--      test) or the Id file; the three still-left checks below leave out what it removed.
--  2c. switchboard_deploy_count_deployed(uuid) (s8b, hub m4): a Deploy and count that reported deploy_count.deployed
--      true, with no outcome recorded yet: the class is in production, so the three still-left checks count it as left
--      and a removal page may be queued with no outcome.
--   3. switchboard_queue_run_request: 268's body, whole, with the shape check called, the logic run's filter-only rule,
--      operation.fields and the 50,000 rule removed, the pre-check comparison on values, rehearsal and batch size, a
--      check compared on values, and section 8's two refusals in runContract's words.
--   4. switchboard_correct_run_request: 267's body, whole, with the shape check called on the base page, records_filter
--      rerunning the pre-check in full (count, login, automation, backup, sample, rehearsal), a WHERE change kept out of
--      a records edit, check counted as wording, value and field edits on operation.values.one (values kept as sent,
--      nulls included), a sandbox_filter edit on rehearsal, a logic code edit on batch_size too, and the 50,000 rule
--      removed.
--   5. switchboard_consume_run_link: 263's body, whole, with p_mode check_results (contract 7, the logic run's third
--      request): on a logic data operation whose approved run recorded an outcome with a job, refused while another
--      Check results for the link is live or once one has passed; the desktop and the project lock as for Approve; no
--      expiry, no count. Its sf_run's payload is {link_id, phase: check_results} (and pretend); the link is left as it
--      is. Only a pretend request reaches it: a plain simulation's Approve never records the write's action. The link's
--      newest action, here and in 6 and 7, leaves a Check results action out. s8: Check results needs outcome.job.id
--      ({id, started_at}, which Start records). p_mode deploy_count, the logic run's first request (contract 7): on its
--      unused link, with Approve's gates and no count, one at a time; payload {link_id, phase: deploy_count}, the link
--      left unused. Approve on a logic data operation is Start, only after the newest Deploy and count passed (a plain
--      simulation records none, so it isn't asked). A Deploy and count action is never the link's newest either.
--      The logic pre-check's steps follow its input (no check_search_count on ids), and the data operation's steps run
--      in its three requests' order (3).
--   6. switchboard_retry_run: 263's body, whole, with p_count (option B, contract 6). Dropped and created, since its
--      arguments change (callers: switchboard-run-pages only). A count is taken only after a data operation's approved
--      run finished and recorded outcome.stopped.fresh {count, inside_tolerance} with nothing changed, and it must be
--      that count; being a new write, it passes consume's write gates again (checks in use, code and class commits
--      reviewed). The new sf_run's payload is the last one's with count. With no count, only a run that never started
--      is resent, as before.
--   7. switchboard_run_preview: 260's body, whole, with check_results: the link's newest Check results run (status, times,
--      how it ended, and found, the run's result.check_results when an object; 7b.2 supplies it). s8: deploy_count, the
--      newest Deploy and count run in the same shape (found: result.deploy_count {count, checks}); run.count after a
--      resend at a typed count, so the page says the backup was retaken. s9 (contract 11): the review adds
--      commit_full, base_commit, diff and diff_at (review_c3's columns, read through to_jsonb).
--  s9 (contract 8): in 5, /rerun (p_mode rerun) refuses a logic data operation, a correction of one included.
--  s9 (contract 11, cold review): once review_c3 is applied, queue, correct, consume and retry take a logic run's code
--      review only with its full commit and the desktop helper's diff (a review from before s9 is refused: record it
--      again), and the code_review evidence carries commit_full, the commit the helper deploys.
-- Grants are restated; anon gets nothing. Ends with a smoke check (undone) and the conformance check.
-- Test: supabase/tests/sb3_runpages-w4p/2_request_contract_test.sql, with --test, after this is applied.

-- ============================================================================
-- 0. Guard: the live bodies are the ones this file replaces.
-- ============================================================================
do $$
declare
  v_want constant text[][] := array[
    ['public.switchboard_queue_run_request(jsonb)', 'c7cc2f592341d16ae1cb547a02bc7c0d', '268'],
    ['public.switchboard_correct_run_request(uuid, text, jsonb, jsonb)', 'c6f7c9a9747b5959e3b2a75b8c08778d', '267'],
    ['public.switchboard_consume_run_link(text, text, jsonb, integer, text)', 'dabcaea515da667ceaa37aecf9839ea5', '263'],
    ['public.switchboard_retry_run(text, text, jsonb)', '422733fc0ea4c6e25a79e6fd9b4117a5', '263'],
    ['public.switchboard_run_preview(text)', '72ae369fec71d1b7feb98a6634f08aa0', '260']];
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
-- 1. switchboard_where_own_clause: runContract's whereOwnClause.
-- ============================================================================
create or replace function public.switchboard_where_own_clause(p_where text)
returns text
language plpgsql
immutable
set search_path = public, pg_temp
as $$
declare
  -- One element per character; each character inside a quoted string or brackets, and each quote and bracket, is
  -- blanked, so only the clause's own words are left (runContract's whereTopLevel walk).
  v_c      text[] := string_to_array(coalesce(p_where, ''), null);
  v_depth  integer := 0;
  v_quoted boolean := false;
  v_skip   boolean := false;
  v_ch     text;
  v_m      text;
begin
  for i in 1 .. coalesce(array_length(v_c, 1), 0) loop
    v_ch := v_c[i];
    if v_skip then
      v_skip := false; v_c[i] := ' ';
    elsif v_quoted then
      if v_ch = E'\\' then v_skip := true; elsif v_ch = '''' then v_quoted := false; end if;
      v_c[i] := ' ';
    elsif v_ch = '''' then
      v_quoted := true; v_c[i] := ' ';
    elsif v_ch = '(' then
      v_depth := v_depth + 1; v_c[i] := ' ';
    elsif v_ch = ')' then
      v_depth := greatest(0, v_depth - 1); v_c[i] := ' ';
    elsif v_depth > 0 then
      v_c[i] := ' ';
    end if;
  end loop;
  v_m := substring(array_to_string(v_c, '') from '(?i)(?:^|[^A-Za-z0-9_])(SELECT|FROM|LIMIT|ORDER\s+BY)(?:[^A-Za-z0-9_]|$)');
  return case when v_m is null then null else regexp_replace(upper(v_m), '\s+', ' ', 'g') end;
end;
$$;
revoke all on function public.switchboard_where_own_clause(text) from public, anon;
grant execute on function public.switchboard_where_own_clause(text) to authenticated;
comment on function public.switchboard_where_own_clause(text) is
  '7b.1: the SELECT, FROM, LIMIT or ORDER BY (upper-cased) a WHERE clause has of its own, outside quoted strings and brackets, or null. runContract.js whereOwnClause.';

-- ============================================================================
-- 2. switchboard_run_request_shape_problem: runContract's shape rules, first problem, its words.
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
          return format('Fix selected_by.where: no SELECT, FROM, LIMIT or ORDER BY of its own (it has %s); the code adds them.', v_own);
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

  -- ---- Section 5: the rehearsal, needed wherever the rehearsal runs.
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
    if not coalesce(jsonb_typeof(v_h->'test_records') = 'string' and (v_h->>'test_records') ~* '^\s*select\s', false) then
      return 'Fix rehearsal.test_records: a SELECT that finds every TEST record the rehearsal made.';
    end if;
    v_x := v_h->'expect';
    if not coalesce(case when jsonb_typeof(v_x) = 'object' and jsonb_typeof(v_x->'pick') = 'array' and jsonb_typeof(v_x->'skip') = 'array'
                         then (v_x - array['key_field', 'pick', 'skip']) = '{}'::jsonb
                              and jsonb_typeof(v_x->'key_field') = 'string' and (v_x->>'key_field') ~ c_api
                              and jsonb_array_length(v_x->'pick') + jsonb_array_length(v_x->'skip') >= 1
                              and not exists (select 1 from jsonb_array_elements((v_x->'pick') || (v_x->'skip')) e
                                               where not (jsonb_typeof(e) = 'number' or (jsonb_typeof(e) = 'string' and (e #>> '{}') ~ '\S'))) end, false) then
      return 'Fix rehearsal.expect: {key_field (an API name), pick, skip (lists of values)}, naming at least one TEST record.';
    end if;
    if v_h ? 'setup' then
      v_x := v_h->'setup';
      if not coalesce(case when jsonb_typeof(v_x) = 'array'
                           then jsonb_array_length(v_x) between 1 and 10
                                and not exists (select 1 from jsonb_array_elements(v_x) e
                                                 where not coalesce(case when jsonb_typeof(e) = 'object' and jsonb_typeof(e->'insert') = 'object'
                                                                         then (e - 'insert'::text) = '{}'::jsonb
                                                                              and ((e->'insert') - array['object', 'file', 'sha256']) = '{}'::jsonb
                                                                              and jsonb_typeof(e->'insert'->'object') = 'string' and (e->'insert'->>'object') ~ c_api
                                                                              and jsonb_typeof(e->'insert'->'file') = 'string' and (e->'insert'->>'file') ~ '\S'
                                                                              and jsonb_typeof(e->'insert'->'sha256') = 'string' and (e->'insert'->>'sha256') ~ c_sha end, false)) end, false) then
        return 'Fix rehearsal.setup: 1 to 10 steps, each {insert: {object, file, sha256}} (sha256 64 lower-case hex).';
      end if;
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
  '7b.1: the first problem with a run request''s shape (contract 7b sections 1 to 5, 7 and 8), in runContract.js requestProblems'' words, or null. Called by switchboard_queue_run_request and switchboard_correct_run_request.';

-- ============================================================================
-- 2b. switchboard_check_results_gone: what a passed Check results removed (7b.1 s8, contract 7).
-- ============================================================================
-- True when a Check results run (an sf_run with payload phase check_results, on any link of the logic request) passed
-- and its result.check_results found the item gone: 'class', the class and its test class both in removed; 'id_file',
-- id_file deleted. Anything whose removal failed is not in them, so it still counts as left. runContract's
-- checkResultsGone is the page's same rule. Called by queue, consume and retry (the removal page's still-left check).
create or replace function public.switchboard_check_results_gone(p_request_id uuid, p_item text)
returns boolean
language sql
stable
set search_path = public, pg_temp
as $$
  select exists (
    select 1
      from public.switchboard_run_requests d
      join public.switchboard_run_links l on l.request_id = d.id
      join public.switchboard_actions a on a.user_id = d.user_id and a.kind = 'sf_run'
                                       and a.payload->>'link_id' = l.id::text and a.payload->>'phase' = 'check_results'
      join public.switchboard_runs r on r.action_id = a.id
     where d.id = p_request_id
       and (r.result->'pass') = 'true'::jsonb
       and jsonb_typeof(r.result->'check_results') = 'object'
       and case p_item
             when 'class' then jsonb_typeof(r.result->'check_results'->'removed') = 'array'
                               and (r.result->'check_results'->'removed') ? (d.request->'operation'->'class'->>'name')
                               and (r.result->'check_results'->'removed') ? (d.request->'operation'->'class'->>'test_class')
             when 'id_file' then (r.result->'check_results'->>'id_file') = 'deleted'
             else false
           end);
$$;
revoke all on function public.switchboard_check_results_gone(uuid, text) from public, anon;
grant execute on function public.switchboard_check_results_gone(uuid, text) to authenticated, service_role;
comment on function public.switchboard_check_results_gone(uuid, text) is
  '7b.1 s8 (contract 7): whether a passed Check results run of the logic request removed p_item: class (the class and its test class both in result.check_results.removed) or id_file (result.check_results.id_file deleted). Anything whose removal failed still counts as left.';

-- ============================================================================
-- 2c. switchboard_deploy_count_deployed: a Deploy and count that left the class in production (7b.1 s8b, hub m4).
-- ============================================================================
-- True when the logic request has no recorded outcome (no Start ended yet) and a Deploy and count run (an sf_run with
-- payload phase deploy_count, on any link of the request) reported result.deploy_count.deployed true: the class is in
-- production though nothing recorded an outcome, so a removal page may be queued for it. Any such run, not only the
-- newest: a later one that stopped before its deploy leaves the earlier deploy in place. Once Start records an outcome,
-- the outcome's own rule applies (7b.2 must record class_kept on every Start that stops with the class deployed).
-- runContract's deployCountClassLine is the page's same rule.
create or replace function public.switchboard_deploy_count_deployed(p_request_id uuid)
returns boolean
language sql
stable
set search_path = public, pg_temp
as $$
  select exists (
    select 1
      from public.switchboard_run_requests d
      join public.switchboard_run_links l on l.request_id = d.id
      join public.switchboard_actions a on a.user_id = d.user_id and a.kind = 'sf_run'
                                       and a.payload->>'link_id' = l.id::text and a.payload->>'phase' = 'deploy_count'
      join public.switchboard_runs r on r.action_id = a.id
     where d.id = p_request_id
       and d.outcome_run_id is null
       and (d.request->'operation'->>'kind') = 'logic'
       and (r.result->'deploy_count'->'deployed') = 'true'::jsonb);
$$;
revoke all on function public.switchboard_deploy_count_deployed(uuid) from public, anon;
grant execute on function public.switchboard_deploy_count_deployed(uuid) to authenticated, service_role;
comment on function public.switchboard_deploy_count_deployed(uuid) is
  '7b.1 s8b (hub m4): whether a Deploy and count run of the logic request reported result.deploy_count.deployed true while the request has no recorded outcome: the class is in production, so a removal page may be queued with no outcome.';

-- ============================================================================
-- 3. switchboard_queue_run_request: 268's, with contract 7b's shape (7b.1 s6).
-- ============================================================================
create or replace function public.switchboard_queue_run_request(p_request jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user   uuid := auth.uid();
  v_page   text := p_request->>'page';
  v_code   text := p_request->>'project_code';
  v_sim    boolean;
  v_pretend boolean;
  v_total  jsonb;
  v_id     uuid;
  v_pre_id uuid;
  v_pre    public.switchboard_run_requests;
  v_undone public.switchboard_run_requests;
  v_broke  public.switchboard_run_requests;
  v_why    text[] := '{}';
  v_diff   text[] := '{}';
  v_copied jsonb := '[]'::jsonb;
  v_used   uuid;
  v_op_n   jsonb;
  v_op_p   jsonb;
  v_sel_n  jsonb;
  v_sel_p  jsonb;
  v_cnt_n  jsonb;
  v_cnt_p  jsonb;
  v_moved  integer := 0;
  v_key    text;
  v_codes  text[];
  v_tp     public.switchboard_run_requests;
  v_sum    bigint;
  v_n_open integer;
  v_ids    uuid[];
  v_sbok   boolean;
  v_other  uuid;
  -- 261: the logic kind and the removal page.
  v_kind   text := p_request->'operation'->>'kind';
  v_op     jsonb;
  v_cls    jsonb;
  v_tc     jsonb;
  v_rv     public.switchboard_code_reviews;
  v_cr_ev  jsonb;
  v_rm     public.switchboard_run_requests;
  v_left_cls boolean;
  v_left_file boolean;
  v_want   text[];
  -- 7b.1: runContract's first problem with the request's shape (switchboard_run_request_shape_problem).
  v_shape  text;
begin
  if v_user is null then
    raise exception 'switchboard_queue_run_request: no signed-in user.' using errcode = '28000';
  end if;
  if jsonb_typeof(p_request) is distinct from 'object' then
    raise exception 'switchboard_queue_run_request: the request must be a JSON object. No link was issued.' using errcode = '23514';
  end if;
  if v_page is null or v_page not in ('precheck', 'dataop', 'undo', 'correction', 'check', 'delete_test_data', 'remove_temp_code') then
    raise exception 'switchboard_queue_run_request: add page: one of precheck, dataop, undo, correction, check, delete_test_data, remove_temp_code.' using errcode = '23514';
  end if;
  if v_page = 'correction' then
    raise exception 'switchboard_queue_run_request: a correction is made with switchboard_correct_run_request on the request it corrects.' using errcode = '23514';
  end if;
  if v_code is null or v_code !~ '^[a-z0-9_-]{1,40}$' then
    raise exception 'switchboard_queue_run_request: add project_code.' using errcode = '23514';
  end if;
  if coalesce(btrim(p_request->'problem'->>'label'), '') = '' or coalesce(btrim(p_request->'problem'->>'sentence'), '') = '' then
    raise exception 'switchboard_queue_run_request: add the problem: its label (P1, P1a) and the problem in diagnosis''s words, then queue again. No link was issued.' using errcode = '23514';
  end if;
  if coalesce(btrim(p_request->>'side_effects'), '') = '' then
    raise exception 'switchboard_queue_run_request: add side_effects: the side effects in diagnosis''s words, then queue again. No link was issued.' using errcode = '23514';
  end if;
  if coalesce(btrim(p_request->>'headline'), '') = '' then
    raise exception 'switchboard_queue_run_request: add the headline.' using errcode = '23514';
  end if;
  if jsonb_typeof(p_request->'steps') is distinct from 'array' or jsonb_array_length(p_request->'steps') = 0 then
    raise exception 'switchboard_queue_run_request: add steps: the step codes this run will take.' using errcode = '23514';
  end if;
  if p_request ? 'sample' then
    raise exception 'switchboard_queue_run_request: leave the sample out: the pre-check stores it (switchboard_store_run_sample), never the request.' using errcode = '23514';
  end if;
  -- The chat never supplies evidence: only a pre-check's result does (switchboard_record_run_evidence), or a copy of a
  -- pre-check request's checks made here, from the database.
  if p_request ? 'evidence' then
    raise exception 'switchboard_queue_run_request: leave evidence out: only the pre-check''s result records passed checks; name the pre-check with pre_check_request_id.' using errcode = '23514';
  end if;
  -- 252: nor the steps and phases a correction keeps: only switchboard_correct_run_request sets them, from the row.
  foreach v_key in array array['base_steps', 'base_phases'] loop
    if p_request ? v_key then
      raise exception 'switchboard_queue_run_request: leave % out: only a correction keeps the request''s own steps and phases, from the database. No link was issued.', v_key
        using errcode = '23514';
    end if;
  end loop;
  if p_request ? 'simulation' and jsonb_typeof(p_request->'simulation') is distinct from 'boolean' then
    raise exception 'switchboard_queue_run_request: simulation must be true or false.' using errcode = '23514';
  end if;
  v_sim := coalesce((p_request->>'simulation')::boolean, false);
  -- s26: pretend, a simulation whose run the helper makes up (spec 15.2). Never without simulation. s26b: its shape is
  -- {scenario: "<name>"}, a name only, never a path (the data runs thread's).
  -- The case guards the key removal, which fails on a scalar; coalesce makes a missing scenario a refusal.
  -- s27e: the lookup is parenthesised, since `-` binds tighter than `->`.
  if p_request ? 'pretend'
     and not coalesce(case when jsonb_typeof(p_request->'pretend') = 'object'
                           then ((p_request->'pretend') - 'scenario'::text) = '{}'::jsonb
                                and jsonb_typeof(p_request->'pretend'->'scenario') = 'string'
                                and p_request->'pretend'->>'scenario' ~ '^[a-z0-9_-]{1,40}$'
                           else false end, false) then
    raise exception 'switchboard_queue_run_request: pretend must be {"scenario": "<name>"}, the name 1 to 40 lower-case letters, digits, hyphens or underscores, and nothing else. No link was issued.' using errcode = '23514';
  end if;
  v_pretend := p_request ? 'pretend';
  if v_pretend and not v_sim then
    raise exception 'switchboard_queue_run_request: pretend needs simulation true: a pretend run is a simulation whose data the helper makes up. No link was issued.' using errcode = '23514';
  end if;
  -- s35 (O18, 17.1): keep_test_records, the value true only, on a pre-check with a rehearsal sandbox; its rehearsal
  -- ends with keep_test, never delete_test. keep_test without it is refused on any page. The step codes are read
  -- with ->>, which gives null for a step that is not an object, so a malformed step never errors here.
  -- (cold review) Nulls are removed, so a malformed step can't make the tests below null and skip a refusal.
  select array_remove(coalesce(array_agg(s->>'code'), '{}'), null) into v_codes from jsonb_array_elements(p_request->'steps') s;
  if p_request ? 'keep_test_records' then
    if v_page <> 'precheck' then
      raise exception 'switchboard_queue_run_request: only a pre-check keeps its TEST records (keep_test_records). No link was issued.' using errcode = '23514';
    end if;
    if (p_request->'keep_test_records') is distinct from 'true'::jsonb then
      raise exception 'switchboard_queue_run_request: keep_test_records is true, or left out. No link was issued.' using errcode = '23514';
    end if;
    if not exists (select 1 from jsonb_array_elements(case when jsonb_typeof(p_request->'orgs') = 'array' then p_request->'orgs' else '[]'::jsonb end) o
                    where jsonb_typeof(o) = 'object' and (o->>'role') = 'rehearsal' and (o->>'org_type') = 'sandbox'
                      and coalesce(btrim(o->>'alias'), '') <> ''
                      -- (cold review) Never one of the request's other orgs under another name, as 252's rule for a
                      -- correction: a delete page later trusts this alias as a sandbox.
                      and not exists (select 1 from jsonb_array_elements(p_request->'orgs') q
                                       where q is distinct from o and (q->>'alias') = (o->>'alias'))) then
      raise exception 'switchboard_queue_run_request: keep_test_records needs the rehearsal sandbox (an org with role rehearsal, org_type sandbox): the TEST records are kept there. No link was issued.' using errcode = '23514';
    end if;
    if 'delete_test' = any(v_codes) or not ('keep_test' = any(v_codes)) then
      raise exception 'switchboard_queue_run_request: a pre-check that keeps its TEST records lists keep_test, not delete_test. No link was issued.' using errcode = '23514';
    end if;
  elsif 'keep_test' = any(v_codes) then
    raise exception 'switchboard_queue_run_request: keep_test needs keep_test_records true; otherwise the rehearsal lists delete_test. No link was issued.' using errcode = '23514';
  end if;
  -- 261 (spec 17.16 item 1, O31 to O40): a logic run, a re-run of logic by a temporary batch class, and the removal
  -- page. These back what runContract's requestProblems refuses first. remove_class is the removal page's only.
  if v_kind = 'remove_class' and v_page <> 'remove_temp_code' then
    raise exception 'switchboard_queue_run_request: operation kind remove_class is the removal page''s (page remove_temp_code) only. No link was issued.' using errcode = '23514';
  end if;
  if v_page = 'remove_temp_code' and v_kind is distinct from 'remove_class' then
    raise exception 'switchboard_queue_run_request: a removal page''s operation kind is remove_class, with the class the logic run left. No link was issued.' using errcode = '23514';
  end if;
  if v_kind <> 'logic' or v_kind is null then
    foreach v_key in array array['code_review', 'predicted'] loop
      if p_request ? v_key then
        raise exception 'switchboard_queue_run_request: leave % out: only a logic run has it. No link was issued.', v_key using errcode = '23514';
      end if;
    end loop;
    if p_request ? 'temp_code' and v_page <> 'remove_temp_code' then
      raise exception 'switchboard_queue_run_request: leave temp_code out: only a logic run, or the page that removes what it left, has it. No link was issued.' using errcode = '23514';
    end if;
  end if;
  if v_kind = 'logic' and v_page not in ('precheck', 'dataop', 'check') then
    raise exception 'switchboard_queue_run_request: a logic run has no % page; its undo is backup only, from the backup on your PC. No link was issued.', v_page
      using errcode = '23514';
  end if;
  -- 268 (sb3_runpages-w4p): a run across several objects has no undo page, as runContract's requestProblems says it.
  if v_kind = 'multi' and v_page = 'undo' then
    raise exception 'switchboard_queue_run_request: a run across several objects has no undo page. Its undo is backup only: the Ids of everything created are saved on your PC. No link was issued.'
      using errcode = '23514';
  end if;
  -- 7b.1 (contract 7b, sections 1 to 5, 7 and 8): the request's shape, in runContract's words: the selection (soql,
  -- ids or file; the structured filter is gone), an update's values, batch_size, check, rehearsal, a logic run's
  -- operation.writes, and undo_of.request_id on every undo.
  v_shape := public.switchboard_run_request_shape_problem(p_request);
  if v_shape is not null then
    raise exception 'switchboard_queue_run_request: % No link was issued.', v_shape using errcode = '23514';
  end if;
  if v_kind = 'logic' and v_page in ('precheck', 'dataop') then
    v_op := p_request->'operation';
    v_cls := v_op->'class';
    -- (cold review) its tests, prediction and temporary class setting are its pre-check's, so it names it.
    if v_page = 'dataop' and not (p_request ? 'pre_check_request_id') then
      raise exception 'switchboard_queue_run_request: a logic data operation names its pre-check (pre_check_request_id): its sandbox tests, prediction and temporary class setting are that pre-check''s. No link was issued.'
        using errcode = '23514';
    end if;
    -- 7b.1: its selection (soql or ids), operation.writes and the keys it never has are the shape check's, above.
    if jsonb_typeof(v_cls) is distinct from 'object' then
      raise exception 'switchboard_queue_run_request: add operation.class: {name, test_class, files, commit, input}, the reviewed class that does the write. No link was issued.' using errcode = '23514';
    end if;
    if (v_cls - array['name', 'test_class', 'files', 'commit', 'input']) <> '{}'::jsonb
       or coalesce(v_cls->>'name', '') !~ '^[A-Za-z][A-Za-z0-9_]{0,39}$'
       or coalesce(v_cls->>'test_class', '') !~ '^[A-Za-z][A-Za-z0-9_]{0,39}$'
       or (v_cls->>'test_class') = (v_cls->>'name')
       or jsonb_typeof(v_cls->'files') is distinct from 'array' or jsonb_array_length(v_cls->'files') = 0
       or exists (select 1 from jsonb_array_elements(v_cls->'files') f
                   where jsonb_typeof(f) <> 'string' or (f #>> '{}') !~ '^[A-Za-z0-9_./-]+$'
                      or (f #>> '{}') like '/%' or (f #>> '{}') ~ '(^|/)\.\.(/|$)')
       or jsonb_typeof(v_cls->'commit') is distinct from 'string' or (v_cls->>'commit') !~ '^[0-9a-f]{7,40}$'
       or coalesce(v_cls->>'input', '') not in ('ids', 'search') then
      raise exception 'switchboard_queue_run_request: operation.class is {name, test_class, files, commit, input}: Apex names (the test class not the class), files as repo paths, the reviewed commit hash, input ids or search. No link was issued.' using errcode = '23514';
    end if;
    -- O38, 7b.1: one count; diagnosis chooses class.input (ids or search) at any count.
    if jsonb_typeof(p_request->'counts'->'expected') is distinct from 'number' or (p_request->'counts'->'expected')::text !~ '^[1-9][0-9]{0,8}$' then
      raise exception 'switchboard_queue_run_request: Add counts.expected: the records the selection matches, a whole number of 1 or more. No link was issued.' using errcode = '23514';
    end if;
    if ((p_request->'counts') ? 'total') and (p_request->'counts'->'total') is distinct from (p_request->'counts'->'expected') then
      raise exception 'switchboard_queue_run_request: a logic run has one count, counts.expected; leave counts.total out or make it the same. No link was issued.' using errcode = '23514';
    end if;
    -- O35, O40: what happens to the class after the run, and the production test its removal is validated with.
    v_tc := p_request->'temp_code';
    if jsonb_typeof(v_tc) is distinct from 'object' then
      raise exception 'switchboard_queue_run_request: add temp_code: {delete_after, from, reason?, removal_test}, what happens to the class after the run. No link was issued.' using errcode = '23514';
    end if;
    if (v_tc - array['delete_after', 'from', 'reason', 'removal_test']) <> '{}'::jsonb
       or jsonb_typeof(v_tc->'delete_after') is distinct from 'boolean'
       or coalesce(v_tc->>'from', '') not in ('client', 'request')
       or ((v_tc->>'from') = 'request' and coalesce(btrim(v_tc->>'reason'), '') = '')
       or ((v_tc ? 'reason') and (jsonb_typeof(v_tc->'reason') is distinct from 'string' or btrim(v_tc->>'reason') = '' or length(v_tc->>'reason') > 200))
       or coalesce(v_tc->>'removal_test', '') !~ '^[A-Za-z][A-Za-z0-9_]{0,39}$' then
      raise exception 'switchboard_queue_run_request: temp_code is {delete_after (true or false), from (client or request), reason (needed when from is request, at most 200 characters), removal_test (an Apex test class name)}. No link was issued.' using errcode = '23514';
    end if;
    if (v_tc->>'removal_test') in ((v_cls->>'name'), (v_cls->>'test_class')) then
      raise exception 'switchboard_queue_run_request: temp_code.removal_test must be another production test class, not the class or its own test_class, which the removal deletes. No link was issued.' using errcode = '23514';
    end if;
    -- O34: the prediction the rehearsal and the read-back compare with.
    if jsonb_typeof(p_request->'predicted') is distinct from 'object'
       or jsonb_typeof(p_request->'predicted'->'test_records') is distinct from 'array'
       or jsonb_array_length(p_request->'predicted'->'test_records') = 0
       or jsonb_typeof(p_request->'predicted'->'counts') is distinct from 'object' then
      raise exception 'switchboard_queue_run_request: add predicted: {test_records: [{label, before, after}], counts: {before, goal, knock_on}}. No link was issued.' using errcode = '23514';
    end if;
    -- O37: backup only, with at least one sentence of what the undo can't put back.
    if jsonb_typeof(p_request->'undo') is distinct from 'object'
       or (v_page = 'dataop' and (p_request->'undo'->>'level') is distinct from 'backup_only')
       or ((p_request->'undo') ? 'level' and (p_request->'undo'->>'level') is distinct from 'backup_only')
       or jsonb_typeof(p_request->'undo'->'cannot_undo') is distinct from 'array'
       or jsonb_array_length(p_request->'undo'->'cannot_undo') = 0
       or exists (select 1 from jsonb_array_elements(p_request->'undo'->'cannot_undo') x where jsonb_typeof(x) <> 'string' or btrim(x #>> '{}') = '') then
      raise exception 'switchboard_queue_run_request: a logic run''s undo is {level: backup_only, cannot_undo: [one or more sentences]}: it is undone from the backup on your PC. No link was issued.' using errcode = '23514';
    end if;
    -- O33: the steps, in the agreed order. 7b.1 s8 (contract 7): the pre-check by its input (an Id file's has no
    -- check_search_count); the data operation in its three requests: Deploy and count (the fresh checks, the class,
    -- count_ids or count_search), Start (type_count, upload_ids on ids input, write), Check results (read_back,
    -- remove_class, delete_id_file on ids input, save_results). runContract's logicPrecheckSteps and logicDataopPhases.
    if jsonb_array_length(p_request->'steps') <> cardinality(v_codes)
       or (v_page = 'precheck' and v_codes is distinct from
             (array['count_filter', 'login_can_change', 'list_automation', 'save_backup', 'confirm_sandbox_code',
                    'run_sandbox_tests', 'create_test', 'rehearse_operation', 'check_predicted']
              || (case when (v_cls->>'input') = 'ids' then array[]::text[] else array['check_search_count'] end)
              || array['rehearse_remove', (case when (p_request->'keep_test_records') = 'true'::jsonb then 'keep_test' else 'delete_test' end)]))
       or (v_page = 'dataop' and v_codes is distinct from
             (array['still_match_backup', 'login_can_write', 'automation_unchanged', 'validate_class', 'deploy_class', 'confirm_reviewed_code']
              || (case when (v_cls->>'input') = 'ids' then array['count_ids', 'type_count', 'upload_ids'] else array['count_search', 'type_count'] end)
              || array['write', 'read_back', 'remove_class']
              || (case when (v_cls->>'input') = 'ids' then array['delete_id_file'] else array[]::text[] end)
              || array['save_results'])) then
      raise exception 'switchboard_queue_run_request: a logic run''s % steps are not the agreed ones, in order (runContract''s logicPrecheckSteps, or logicDataopSteps, for its input). No link was issued.', v_page
        using errcode = '23514';
    end if;
    -- O32: the code review of the class's commit; the data operation needs one, reviewed, in its own project.
    if p_request ? 'code' then
      raise exception 'switchboard_queue_run_request: leave code out of a logic run: operation.class.commit and code_review name its code. No link was issued.' using errcode = '23514';
    end if;
    if v_page = 'dataop' or p_request ? 'code_review' then
      if jsonb_typeof(p_request->'code_review') is distinct from 'object' then
        raise exception 'switchboard_queue_run_request: add code_review: {review_id, commit}, the code review of operation.class.commit. No link was issued.' using errcode = '23514';
      end if;
      if ((p_request->'code_review') - array['review_id', 'commit']) <> '{}'::jsonb
         or jsonb_typeof(p_request->'code_review'->'review_id') is distinct from 'string'
         or (p_request->'code_review'->>'review_id') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
         or jsonb_typeof(p_request->'code_review'->'commit') is distinct from 'string' then
        raise exception 'switchboard_queue_run_request: code_review is {review_id (a lower-case uuid), commit}. No link was issued.' using errcode = '23514';
      end if;
      if (p_request->'code_review'->>'commit') is distinct from (v_cls->>'commit') then
        raise exception 'switchboard_queue_run_request: code_review.commit (%) is not operation.class.commit (%); the run deploys only the reviewed commit. No link was issued.',
          p_request->'code_review'->>'commit', v_cls->>'commit' using errcode = '23514';
      end if;
      select * into v_rv from public.switchboard_code_reviews
       where id = (p_request->'code_review'->>'review_id')::uuid and user_id = v_user;
      if not found then
        raise exception 'switchboard_queue_run_request: no such code review (%) for code_review.review_id. No link was issued.', p_request->'code_review'->>'review_id'
          using errcode = 'P0002';
      end if;
      if v_rv.commit <> (v_cls->>'commit') then
        raise exception 'switchboard_queue_run_request: code review % is of commit %, not the class''s %. No link was issued.', v_rv.id, v_rv.commit, v_cls->>'commit'
          using errcode = '23514';
      end if;
      if v_rv.status <> 'reviewed' then
        raise exception 'switchboard_queue_run_request: code review % is %, not reviewed; queue the logic run once Alex has reviewed it. No link was issued.', v_rv.id, v_rv.status
          using errcode = '23514';
      end if;
      -- 7b.1 s9 (section 11): the review must have the full commit and the desktop helper's diff. Read through to_jsonb,
      -- so this file and review_c3 apply in either order (before review_c3 there is no commit_full column).
      if to_jsonb(v_rv) ? 'commit_full'
         and (to_jsonb(v_rv)->>'commit_full' is null or jsonb_typeof(to_jsonb(v_rv)->'diff') is distinct from 'object') then
        raise exception 'switchboard_queue_run_request: code review % has no full commit or no desktop helper''s diff (it was recorded before they were needed); record the review again with commit_full, and queue once Alex has reviewed it with the diff. No link was issued.', v_rv.id
          using errcode = '23514';
      end if;
      if not exists (select 1 from public.switchboard_run_requests r where r.id = v_rv.request_id and r.user_id = v_user and r.project_code = v_code) then
        raise exception 'switchboard_queue_run_request: code review % belongs to another project. No link was issued.', v_rv.id using errcode = '23514';
      end if;
      -- Its evidence, from the review itself, in use from now: the moment the database checked it.
      if v_page = 'dataop' then
        -- 267: the org is the target's org_type, as the run page words it: a sandbox target says sandbox, any other production.
        v_cr_ev := jsonb_build_object('check', 'code_review',
          'org', case when (select t.o->>'org_type' from jsonb_array_elements(case when jsonb_typeof(p_request->'orgs') = 'array' then p_request->'orgs' else '[]'::jsonb end) with ordinality t(o, n)
                             where jsonb_typeof(t.o) = 'object' and t.o->>'role' = 'target' order by t.n limit 1) = 'sandbox' then 'sandbox' else 'production' end,
          'passed_at', now(), 'commit', v_rv.commit, 'review_id', v_rv.id::text)
          -- 7b.1 s9: the full commit, which the helper deploys (the pickup hands it the request row, evidence included).
          || jsonb_strip_nulls(jsonb_build_object('commit_full', to_jsonb(v_rv)->>'commit_full'));
      end if;
    end if;
  end if;

  -- 261 (17.16 item 2): the removal page, remove_temp_code. Its class, commit and removal test are the logic run's;
  -- what it removes is what that run left, and its steps follow that.
  if p_request ? 'removal_of' and v_page <> 'remove_temp_code' then
    raise exception 'switchboard_queue_run_request: only a removal page names the logic run whose temporary code it removes (removal_of). No link was issued.' using errcode = '23514';
  end if;
  if v_page = 'remove_temp_code' then
    if (case when jsonb_typeof(p_request->'orgs') = 'array' then jsonb_array_length(p_request->'orgs') else 0 end) <> 1
       or jsonb_typeof(p_request->'orgs'->0) is distinct from 'object'
       or (p_request->'orgs'->0->>'org_type') is distinct from 'production'
       or (p_request->'orgs'->0->>'role') is distinct from 'target'
       or coalesce(btrim(p_request->'orgs'->0->>'alias'), '') = '' then
      raise exception 'switchboard_queue_run_request: a removal page runs on one production org only: one org, org_type production, role target. No link was issued.' using errcode = '23514';
    end if;
    foreach v_key in array array['selected_by', 'counts', 'undo', 'undo_of', 'test_data_of', 'interrupted', 'pre_check_request_id', 'code_review',
                                 'predicted', 'code', 'keep_test_records'] loop
      if p_request ? v_key then
        raise exception 'switchboard_queue_run_request: leave % out of a removal page: it changes no record. No link was issued.', v_key using errcode = '23514';
      end if;
    end loop;
    v_op := p_request->'operation';
    v_cls := v_op->'class';
    if jsonb_typeof(v_cls) is distinct from 'object' then
      raise exception 'switchboard_queue_run_request: add operation.class: {name, test_class, files, commit}, the class the logic run left. No link was issued.' using errcode = '23514';
    end if;
    if (v_op - array['kind', 'object', 'object_label', 'class']) <> '{}'::jsonb or coalesce(btrim(v_op->>'object_label'), '') = ''
       or (v_cls - array['name', 'test_class', 'files', 'commit']) <> '{}'::jsonb then
      raise exception 'switchboard_queue_run_request: a removal page''s operation is {kind: remove_class, object, object_label, class: {name, test_class, files, commit}}. No link was issued.' using errcode = '23514';
    end if;
    if jsonb_typeof(p_request->'removal_of') is distinct from 'object' then
      raise exception 'switchboard_queue_run_request: add removal_of: {request_id, run_tag}, the logic data operation that left the code, its id a lower-case uuid. No link was issued.' using errcode = '23514';
    end if;
    if ((p_request->'removal_of') - array['request_id', 'run_tag']) <> '{}'::jsonb
       or jsonb_typeof(p_request->'removal_of'->'request_id') is distinct from 'string'
       or (p_request->'removal_of'->>'request_id') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       or jsonb_typeof(p_request->'removal_of'->'run_tag') is distinct from 'string'
       or coalesce(btrim(p_request->'removal_of'->>'run_tag'), '') = '' then
      raise exception 'switchboard_queue_run_request: add removal_of: {request_id, run_tag}, the logic data operation that left the code, its id a lower-case uuid. No link was issued.' using errcode = '23514';
    end if;
    -- Same user: another user's request is not found. Locked, so its outcome isn't recorded while this is checked.
    select * into v_rm from public.switchboard_run_requests
     where id = (p_request->'removal_of'->>'request_id')::uuid and user_id = v_user for update;
    if not found then
      raise exception 'switchboard_queue_run_request: no such logic data operation (%) for removal_of.request_id. No link was issued.', p_request->'removal_of'->>'request_id'
        using errcode = 'P0002';
    end if;
    if v_rm.base_page <> 'dataop' or (v_rm.request->'operation'->>'kind') is distinct from 'logic' then
      raise exception 'switchboard_queue_run_request: request % is not a logic data operation; only a logic run that left its code has a removal page. No link was issued.', v_rm.id
        using errcode = '23514';
    end if;
    if v_rm.project_code <> v_code then
      raise exception 'switchboard_queue_run_request: the logic run is for project %, not %; a removal page removes a logic run''s code in its own project. No link was issued.', v_rm.project_code, v_code
        using errcode = '23514';
    end if;
    if v_rm.simulation <> v_sim or v_rm.pretend <> v_pretend then
      raise exception 'switchboard_queue_run_request: the removal page and its logic run must agree on simulation and pretend. No link was issued.' using errcode = '23514';
    end if;
    if (p_request->'removal_of'->>'run_tag') is distinct from (v_rm.request->>'run_tag') then
      raise exception 'switchboard_queue_run_request: removal_of.run_tag (%) is not the logic run''s run tag (%). No link was issued.', p_request->'removal_of'->>'run_tag', coalesce(v_rm.request->>'run_tag', 'none')
        using errcode = '23514';
    end if;
    if (p_request->'orgs'->0->>'alias') is distinct from (select o->>'alias' from jsonb_array_elements(case when jsonb_typeof(v_rm.request->'orgs') = 'array' then v_rm.request->'orgs' else '[]'::jsonb end) o
                                                        where jsonb_typeof(o) = 'object' and (o->>'role') = 'target' limit 1) then
      raise exception 'switchboard_queue_run_request: the removal page''s org is not the logic run''s target org. No link was issued.' using errcode = '23514';
    end if;
    -- The class, its commit and the removal test are the logic run's, never the chat's.
    if (v_op->'object') is distinct from (v_rm.request->'operation'->'object')
       or v_cls is distinct from ((v_rm.request->'operation'->'class') - 'input'::text) then
      raise exception 'switchboard_queue_run_request: the removal page''s object and class (name, test_class, files, commit) must be the logic run''s own. No link was issued.' using errcode = '23514';
    end if;
    -- 7b.1 s8b (hub m4): or no outcome, when a Deploy and count deployed the class and no outcome is recorded yet.
    if v_rm.outcome_run_id is null and not public.switchboard_deploy_count_deployed(v_rm.id) then
      raise exception 'switchboard_queue_run_request: the logic run has no recorded outcome, so what it left is not known; check what happened first. No link was issued.' using errcode = '23514';
    end if;
    select ((d.outcome_run_id is not null
             and (coalesce(jsonb_typeof(d.outcome->'class_kept') = 'object', false)
                  or (coalesce((d.outcome ? 'job'), false)
                      -- 7b.1 s8 (contract 7): Start leaves the class for its job ({id, started_at}) until Check results.
                      and (coalesce((d.request->'temp_code'->'delete_after') = 'false'::jsonb, false) or jsonb_typeof(d.outcome->'job'->'id') = 'string'))))
             -- 7b.1 s8b (hub m4): a Deploy and count that deployed the class, with no outcome recorded yet.
             or public.switchboard_deploy_count_deployed(d.id))
           -- 7b.1 s8: a passed Check results that removed the class and its test marks it gone.
           and not public.switchboard_check_results_gone(d.id, 'class')
           and not exists (select 1 from public.switchboard_run_requests x
                            where x.user_id = d.user_id and x.base_page = 'remove_temp_code'
                              and (x.request->'removal_of'->>'request_id') = d.id::text
                              and ((jsonb_typeof(x.outcome->'remove'->'removed') = 'array' and ((x.outcome->'remove'->'removed') ? (d.request->'operation'->'class'->>'name')))
                                   -- 263: or found already gone by an earlier removal page.
                                   or (jsonb_typeof(x.outcome->'remove'->'already_gone') = 'array' and ((x.outcome->'remove'->'already_gone') ? (d.request->'operation'->'class'->>'name'))))),
           d.outcome_run_id is not null and coalesce((d.outcome->>'id_file') = 'left', false)
           and not public.switchboard_check_results_gone(d.id, 'id_file')
           and not exists (select 1 from public.switchboard_run_requests x
                            where x.user_id = d.user_id and x.base_page = 'remove_temp_code'
                              and (x.request->'removal_of'->>'request_id') = d.id::text
                              and ((x.outcome->'remove'->>'id_file') = 'deleted'
                                   -- 263: or the Id file found already gone (its name in already_gone).
                                   or exists (select 1 from jsonb_array_elements_text(case when jsonb_typeof(x.outcome->'remove'->'already_gone') = 'array' then x.outcome->'remove'->'already_gone' else '[]'::jsonb end) g
                                               where g like 'dataop-ids:%')))
      into v_left_cls, v_left_file
      from public.switchboard_run_requests d where d.id = (p_request->'removal_of'->>'request_id')::uuid;
    if not coalesce(v_left_cls, false) and not coalesce(v_left_file, false) then
      raise exception 'switchboard_queue_run_request: logic run % left nothing in production (its class and its Id file are gone); there is nothing to remove. No link was issued.', v_rm.id
        using errcode = '23514';
    end if;
    v_want := case when v_left_cls and v_left_file then array['find_kept_class', 'validate_removal', 'type_count', 'remove_class', 'delete_id_file', 'confirm_gone', 'save_results']
                   when v_left_cls then array['find_kept_class', 'validate_removal', 'type_count', 'remove_class', 'confirm_gone', 'save_results']
                   when v_left_file then array['find_kept_class', 'type_count', 'delete_id_file', 'confirm_gone', 'save_results'] end;
    if jsonb_array_length(p_request->'steps') <> cardinality(v_codes) or v_codes is distinct from v_want then
      raise exception 'switchboard_queue_run_request: a removal page removes only what the logic run left (%), so its steps are %, in that order. No link was issued.',
        case when v_left_cls and v_left_file then 'the class, its test class and the Id file' when v_left_cls then 'the class and its test class' else 'only the Id file' end,
        array_to_string(v_want, ', ') using errcode = '23514';
    end if;
    if v_left_cls then
      if jsonb_typeof(p_request->'temp_code') is distinct from 'object'
         or (case when jsonb_typeof(p_request->'temp_code') = 'object' then ((p_request->'temp_code') - 'removal_test'::text) <> '{}'::jsonb else true end)
         or (p_request->'temp_code'->'removal_test') is distinct from (v_rm.request->'temp_code'->'removal_test') then
        raise exception 'switchboard_queue_run_request: temp_code is {removal_test}, the logic run''s own (%). No link was issued.', coalesce(v_rm.request->'temp_code'->>'removal_test', 'none')
          using errcode = '23514';
      end if;
    elsif p_request ? 'temp_code' then
      raise exception 'switchboard_queue_run_request: leave temp_code out: with only the Id file left there is no removal to validate. No link was issued.' using errcode = '23514';
    end if;
    select r.id into v_other
      from public.switchboard_run_requests r
      join public.switchboard_run_links l on l.request_id = r.id
      join public.switchboard_actions a on a.id = l.action_id
     where r.user_id = v_user and r.base_page = 'remove_temp_code'
       and (r.request->'removal_of'->>'request_id') = v_rm.id::text
       and a.status = 'consumed' and (a.picked_up_at is not null or a.created_at >= now() - interval '15 minutes')
     limit 1;
    if v_other is not null then
      raise exception 'switchboard_queue_run_request: another removal page (request %) is removing this logic run''s code now; queue again once it ends. No link was issued.', v_other
        using errcode = '23514';
    end if;
  end if;
  -- s35 (O24): a delete page counts only what the pre-check kept (counts.expected); queue's total reads total first.
  if v_page = 'delete_test_data' and coalesce((p_request->'counts') ? 'total', false) then
    raise exception 'switchboard_queue_run_request: leave counts.total out: a delete page counts only what the pre-check kept (counts.expected). No link was issued.' using errcode = '23514';
  end if;
  v_total := case when v_page = 'undo' then coalesce(p_request->'counts'->'undo_up_to', p_request->'counts'->'expected')
                  else coalesce(p_request->'counts'->'total', p_request->'counts'->'expected') end;
  if v_page in ('dataop', 'undo', 'delete_test_data') and (jsonb_typeof(v_total) is distinct from 'number' or v_total::text !~ '^[0-9]{1,9}$') then
    raise exception 'switchboard_queue_run_request: add counts.total (or expected; undo_up_to on an undo): the count the run writes.' using errcode = '23514';
  end if;
  -- s27 (O5): an undo may name the data operation it undoes, undo_of.request_id: the caller's own data operation
  -- request in the same project, as pre_check_request_id is checked. Without it, undo_of queues as before.
  if jsonb_typeof(p_request->'undo_of') = 'object' and p_request->'undo_of' ? 'request_id' then
    if v_page <> 'undo' then
      raise exception 'switchboard_queue_run_request: Leave undo_of.request_id out: only an undo names the data operation it undoes. No link was issued.' using errcode = '23514';
    end if;
    if jsonb_typeof(p_request->'undo_of'->'request_id') is distinct from 'string'
       or p_request->'undo_of'->>'request_id' !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception 'switchboard_queue_run_request: Fix undo_of.request_id: the data operation request''s id, a lower-case uuid. No link was issued.' using errcode = '23514';
    end if;
    -- Same user: another user's request is not found.
    select * into v_undone from public.switchboard_run_requests
     where id = (p_request->'undo_of'->>'request_id')::uuid and user_id = v_user;
    if not found then
      raise exception 'switchboard_queue_run_request: no such data operation request (%) for undo_of.request_id. No link was issued.', p_request->'undo_of'->>'request_id'
        using errcode = 'P0002';
    end if;
    if v_undone.base_page <> 'dataop' then
      raise exception 'switchboard_queue_run_request: request % is not a data operation (it is a %); undo_of.request_id names the data operation this undoes. No link was issued.', v_undone.id, v_undone.base_page
        using errcode = '23514';
    end if;
    -- 261 (17.16 item 3): a logic run has no undo page; its undo is backup only.
    if (v_undone.request->'operation'->>'kind') = 'logic' then
      raise exception 'switchboard_queue_run_request: request % is a logic run, which has no undo page: its undo is backup only, from the backup on your PC. No link was issued.', v_undone.id
        using errcode = '23514';
    end if;
    -- 268 (sb3_runpages-w4p): nor has a run across several objects, whatever kind the undo itself names.
    if (v_undone.request->'operation'->>'kind') = 'multi' then
      raise exception 'switchboard_queue_run_request: request % is a run across several objects, which has no undo page. Its undo is backup only: the Ids of everything created are saved on your PC. No link was issued.', v_undone.id
        using errcode = '23514';
    end if;
    if v_undone.project_code <> v_code then
      raise exception 'switchboard_queue_run_request: the data operation is for project %, not %; an undo undoes a data operation in its own project. No link was issued.', v_undone.project_code, v_code
        using errcode = '23514';
    end if;
    -- As 15.6a proposed and the data runs thread confirmed: simulation and pretend match, as for a pre-check.
    if v_undone.simulation <> v_sim then
      raise exception 'switchboard_queue_run_request: a simulation and a real request never undo each other; the undo and its data operation must both be simulations, or neither. No link was issued.' using errcode = '23514';
    end if;
    if v_undone.pretend <> v_pretend then
      raise exception 'switchboard_queue_run_request: a pretend request and a plain simulation never undo each other; the undo and its data operation must both have pretend, or neither. No link was issued.' using errcode = '23514';
    end if;
  end if;
  -- s31 (O23): a check page may name the data operation that was interrupted, interrupted.request_id: the caller's own
  -- data operation request in the same project, agreeing on simulation and pretend, as undo_of.request_id is checked;
  -- and the check page's operation is that data operation's (object and kind, and field when it has one: an insert,
  -- delete or undelete has none). Without it, interrupted queues as before.
  if jsonb_typeof(p_request->'interrupted') = 'object' and p_request->'interrupted' ? 'request_id' then
    if v_page <> 'check' then
      raise exception 'switchboard_queue_run_request: only a check names the data operation that was interrupted (interrupted.request_id). No link was issued.' using errcode = '23514';
    end if;
    if jsonb_typeof(p_request->'interrupted'->'request_id') is distinct from 'string'
       or p_request->'interrupted'->>'request_id' !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception 'switchboard_queue_run_request: interrupted.request_id must be the interrupted data operation request''s id (a lower-case uuid). No link was issued.' using errcode = '23514';
    end if;
    -- Same user: another user's request is not found.
    select * into v_broke from public.switchboard_run_requests
     where id = (p_request->'interrupted'->>'request_id')::uuid and user_id = v_user;
    if not found then
      raise exception 'switchboard_queue_run_request: no such data operation request (%) for interrupted.request_id. No link was issued.', p_request->'interrupted'->>'request_id'
        using errcode = 'P0002';
    end if;
    if v_broke.base_page <> 'dataop' then
      raise exception 'switchboard_queue_run_request: request % is not a data operation (it is a %); interrupted.request_id names the data operation that was interrupted. No link was issued.', v_broke.id, v_broke.base_page
        using errcode = '23514';
    end if;
    if v_broke.project_code <> v_code then
      raise exception 'switchboard_queue_run_request: the data operation is for project %, not %; a check looks at a data operation in its own project. No link was issued.', v_broke.project_code, v_code
        using errcode = '23514';
    end if;
    if v_broke.simulation <> v_sim then
      raise exception 'switchboard_queue_run_request: a simulation and a real request never check each other; the check and its data operation must both be simulations, or neither. No link was issued.' using errcode = '23514';
    end if;
    if v_broke.pretend <> v_pretend then
      raise exception 'switchboard_queue_run_request: a pretend request and a plain simulation never check each other; the check and its data operation must both have pretend, or neither. No link was issued.' using errcode = '23514';
    end if;
    if jsonb_typeof(p_request->'operation') is distinct from 'object' then
      raise exception 'switchboard_queue_run_request: add operation: the interrupted data operation''s object and kind, and its field when it has one. No link was issued.' using errcode = '23514';
    end if;
    if (p_request->'operation'->'object') is distinct from (v_broke.request->'operation'->'object') then
      v_diff := v_diff || format('object: the check has %s, the data operation %s',
                                 coalesce(p_request->'operation'->>'object', '(none)'), coalesce(v_broke.request->'operation'->>'object', '(none)'));
    end if;
    if (p_request->'operation'->'kind') is distinct from (v_broke.request->'operation'->'kind') then
      v_diff := v_diff || format('kind: the check has %s, the data operation %s',
                                 coalesce(p_request->'operation'->>'kind', '(none)'), coalesce(v_broke.request->'operation'->>'kind', '(none)'));
    end if;
    if jsonb_typeof(v_broke.request->'operation'->'values') = 'object'
       and (p_request->'operation'->'values') is distinct from (v_broke.request->'operation'->'values') then
      v_diff := v_diff || 'values: the check''s operation.values are not the data operation''s'::text;
    end if;
    if cardinality(v_diff) > 0 then
      raise exception 'switchboard_queue_run_request: the check''s operation is not the interrupted data operation''s (%). No link was issued.', array_to_string(v_diff, '; ')
        using errcode = '23514';
    end if;
  end if;
  -- s35 (O24, 17.2, 17.7): a delete page names the pre-check whose kept TEST records it deletes, test_data_of
  -- {request_id, run_tag}: the caller's own pre-check in the same project, agreeing on simulation and pretend, as
  -- undo_of.request_id is checked. Its count and sandbox are the database's, never the chat's: counts.expected must be
  -- every kept set not yet deleted, summed, and each set's sandbox its one org, a sandbox with role target. The run
  -- ids of those sets are kept in test_run_ids. A second delete page for the same pre-check waits while one runs.
  if p_request ? 'test_data_of' and v_page <> 'delete_test_data' then
    raise exception 'switchboard_queue_run_request: only a delete page names the pre-check whose TEST records it deletes (test_data_of). No link was issued.' using errcode = '23514';
  end if;
  if v_page = 'delete_test_data' then
    if (case when jsonb_typeof(p_request->'orgs') = 'array' then jsonb_array_length(p_request->'orgs') else 0 end) <> 1
       or jsonb_typeof(p_request->'orgs'->0) is distinct from 'object'
       or (p_request->'orgs'->0->>'org_type') is distinct from 'sandbox'
       or (p_request->'orgs'->0->>'role') is distinct from 'target'
       or coalesce(btrim(p_request->'orgs'->0->>'alias'), '') = '' then
      raise exception 'switchboard_queue_run_request: a delete page runs on one sandbox only: one org, org_type sandbox, role target. No link was issued.' using errcode = '23514';
    end if;
    if (p_request->'operation'->>'kind') is distinct from 'delete' then
      raise exception 'switchboard_queue_run_request: a delete page''s operation kind is delete. No link was issued.' using errcode = '23514';
    end if;
    if jsonb_typeof(p_request->'test_data_of') is distinct from 'object'
       or jsonb_typeof(p_request->'test_data_of'->'request_id') is distinct from 'string'
       or (p_request->'test_data_of'->>'request_id') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       or jsonb_typeof(p_request->'test_data_of'->'run_tag') is distinct from 'string'
       or coalesce(btrim(p_request->'test_data_of'->>'run_tag'), '') = '' then
      raise exception 'switchboard_queue_run_request: add test_data_of: {request_id, run_tag}, the pre-check whose kept TEST records this deletes, its id a lower-case uuid. No link was issued.' using errcode = '23514';
    end if;
    -- Same user: another user's request is not found. Locked, so no kept set is added while this one is counted.
    select * into v_tp from public.switchboard_run_requests
     where id = (p_request->'test_data_of'->>'request_id')::uuid and user_id = v_user for update;
    if not found then
      raise exception 'switchboard_queue_run_request: no such pre-check request (%) for test_data_of.request_id. No link was issued.', p_request->'test_data_of'->>'request_id'
        using errcode = 'P0002';
    end if;
    if v_tp.base_page <> 'precheck' then
      raise exception 'switchboard_queue_run_request: request % is not a pre-check (it is a %); test_data_of.request_id names the pre-check whose TEST records this deletes. No link was issued.', v_tp.id, v_tp.base_page
        using errcode = '23514';
    end if;
    if v_tp.project_code <> v_code then
      raise exception 'switchboard_queue_run_request: the pre-check is for project %, not %; a delete page cleans up after a pre-check in its own project. No link was issued.', v_tp.project_code, v_code
        using errcode = '23514';
    end if;
    if v_tp.simulation <> v_sim then
      raise exception 'switchboard_queue_run_request: a simulation and a real request never clean up after each other; the delete page and its pre-check must both be simulations, or neither. No link was issued.' using errcode = '23514';
    end if;
    if v_tp.pretend <> v_pretend then
      raise exception 'switchboard_queue_run_request: a pretend request and a plain simulation never clean up after each other; the delete page and its pre-check must both have pretend, or neither. No link was issued.' using errcode = '23514';
    end if;
    if (p_request->'test_data_of'->>'run_tag') is distinct from (v_tp.request->>'run_tag') then
      raise exception 'switchboard_queue_run_request: test_data_of.run_tag (%) is not the pre-check''s run tag (%). No link was issued.', p_request->'test_data_of'->>'run_tag', coalesce(v_tp.request->>'run_tag', 'none')
        using errcode = '23514';
    end if;
    -- 17.7 (answer 3): every kept set not yet deleted, whatever run tag it was kept under.
    select count(*), coalesce(sum((e->>'count')::bigint), 0)::bigint,
           coalesce(array_agg((e->>'run_id')::uuid order by (e->>'run_id')::uuid), '{}'::uuid[]),
           coalesce(bool_and(coalesce((e->>'sandbox') = (p_request->'orgs'->0->>'alias'), false)), true)
      into v_n_open, v_sum, v_ids, v_sbok
      from jsonb_array_elements(case when jsonb_typeof(v_tp.kept_test_records) = 'array' then v_tp.kept_test_records else '[]'::jsonb end) e
     where (e->>'deleted_by') is null;
    if v_n_open = 0 then
      raise exception 'switchboard_queue_run_request: the pre-check has no kept TEST records left to delete. No link was issued.' using errcode = '23514';
    end if;
    if v_total::text::bigint <> v_sum then
      raise exception 'switchboard_queue_run_request: counts.expected (%) is not the TEST records the pre-check kept and has not deleted (%, in % sets). No link was issued.', v_total, v_sum, v_n_open
        using errcode = '23514';
    end if;
    if not v_sbok then
      raise exception 'switchboard_queue_run_request: the TEST records were kept in another sandbox than this page''s org (%). No link was issued.', p_request->'orgs'->0->>'alias'
        using errcode = '23514';
    end if;
    select r.id into v_other
      from public.switchboard_run_requests r
      join public.switchboard_run_links l on l.request_id = r.id
      join public.switchboard_actions a on a.id = l.action_id
     where r.user_id = v_user and r.base_page = 'delete_test_data'
       and (r.request->'test_data_of'->>'request_id') = v_tp.id::text
       and a.status = 'consumed' and (a.picked_up_at is not null or a.created_at >= now() - interval '15 minutes')
     limit 1;
    if v_other is not null then
      raise exception 'switchboard_queue_run_request: another delete page (request %) is deleting this pre-check''s TEST records now; queue again once it ends. No link was issued.', v_other
        using errcode = '23514';
    end if;
  end if;

  -- s12b: a data operation names the pre-check whose checks passed; its checks in use are copied with their times.
  if p_request ? 'pre_check_request_id' then
    if v_page <> 'dataop' then
      raise exception 'switchboard_queue_run_request: only a data operation names its pre-check (pre_check_request_id). No link was issued.' using errcode = '23514';
    end if;
    if jsonb_typeof(p_request->'pre_check_request_id') is distinct from 'string'
       or p_request->>'pre_check_request_id' !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception 'switchboard_queue_run_request: pre_check_request_id must be the pre-check request''s id (a lower-case uuid). No link was issued.' using errcode = '23514';
    end if;
    v_pre_id := (p_request->>'pre_check_request_id')::uuid;
    -- Same user: another user's request is not found. Locked, so it isn't corrected while its checks are copied.
    select * into v_pre from public.switchboard_run_requests where id = v_pre_id and user_id = v_user for update;
    if not found then
      raise exception 'switchboard_queue_run_request: no such pre-check request (%). No link was issued.', v_pre_id using errcode = 'P0002';
    end if;
    if v_pre.base_page <> 'precheck' or v_pre.page <> 'precheck' then
      raise exception 'switchboard_queue_run_request: request % is not a Pre-check and Rehearsal request on its pre-check page (it is %); name the pre-check whose checks passed. No link was issued.', v_pre_id, v_pre.page
        using errcode = '23514';
    end if;
    if v_pre.project_code <> v_code then
      raise exception 'switchboard_queue_run_request: the pre-check is for project %, not %; checks are copied only within one project. No link was issued.', v_pre.project_code, v_code
        using errcode = '23514';
    end if;
    if v_pre.simulation <> v_sim then
      raise exception 'switchboard_queue_run_request: a simulation and a real request never share checks. No link was issued.' using errcode = '23514';
    end if;
    -- s26: nor a pretend request and a plain simulation (pretend implies simulation, so both are simulations here).
    -- s26b: both have pretend or neither does; the scenario names may differ.
    if v_pre.pretend <> v_pretend then
      raise exception 'switchboard_queue_run_request: a pretend request and a plain simulation never share checks; the pre-check and the data operation must both have pretend, or neither. No link was issued.' using errcode = '23514';
    end if;
    -- What the pre-check checked must be what the write does (the correction table: an edit that reruns a check
    -- changes something the pre-check checked; wording, side effects and what diagnosis allows may differ). Each side
    -- is normalised first: a key set to null is a key left out, and a part that isn't an object (array) is empty.
    v_op_n  := case when jsonb_typeof(p_request->'operation') = 'object' then jsonb_strip_nulls(p_request->'operation') else '{}'::jsonb end;
    v_op_p  := case when jsonb_typeof(v_pre.request->'operation') = 'object' then jsonb_strip_nulls(v_pre.request->'operation') else '{}'::jsonb end;
    v_sel_n := case when jsonb_typeof(p_request->'selected_by') = 'object' then jsonb_strip_nulls(p_request->'selected_by') else '{}'::jsonb end;
    v_sel_p := case when jsonb_typeof(v_pre.request->'selected_by') = 'object' then jsonb_strip_nulls(v_pre.request->'selected_by') else '{}'::jsonb end;
    v_cnt_n := case when jsonb_typeof(p_request->'counts') = 'object' then jsonb_strip_nulls(p_request->'counts') else '{}'::jsonb end;
    v_cnt_p := case when jsonb_typeof(v_pre.request->'counts') = 'object' then jsonb_strip_nulls(v_pre.request->'counts') else '{}'::jsonb end;
    if v_op_n->'object' is distinct from v_op_p->'object' then
      v_why := v_why || 'the object'::text;
    end if;
    if v_op_n->'kind' is distinct from v_op_p->'kind' then
      v_why := v_why || 'the operation'::text;
    end if;
    if (v_sel_n - array['sandbox_text', 'not_rehearsed']) is distinct from (v_sel_p - array['sandbox_text', 'not_rehearsed']) then
      v_why := v_why || 'the selection'::text;
    end if;
    -- The count the write approves is the count the pre-check counted (its total, else its expected), and every other
    -- count it showed (update, create) is the same. 260 (17.13 item 0): a delete's knock-on counts (children,
    -- links_blanked, links_blocking) are what the pre-check reads, and its run reports them as result.reads, so they
    -- may differ.
    if coalesce(v_cnt_p->'total', v_cnt_p->'expected') is null
       or v_total is distinct from coalesce(v_cnt_p->'total', v_cnt_p->'expected')
       or (v_cnt_p ? 'expected' and v_cnt_n->'expected' is distinct from v_cnt_p->'expected')
       or (v_cnt_n - array['total', 'expected', 'skipped', 'undo_up_to', 'children', 'links_blanked', 'links_blocking'])
       is distinct from (v_cnt_p - array['total', 'expected', 'skipped', 'undo_up_to', 'children', 'links_blanked', 'links_blocking']) then
      v_why := v_why || 'the count'::text;
    end if;
    -- 7b.1 (contract 2): an update's values, one or per row (operation.field and operation.value are gone). Compared
    -- as sent, not stripped: a null in values.one.fields blanks a field.
    if (p_request->'operation'->'values') is distinct from (v_pre.request->'operation'->'values') then
      v_why := v_why || 'the values'::text;
    end if;
    if v_op_n->'file' is distinct from v_op_p->'file' then
      v_why := v_why || 'the file'::text;
    end if;
    -- 260 (17.13 item 0): an undelete's days_left drops each day, so the pre-check's estimate may differ from the write's.
    if (v_op_n - array['kind', 'object', 'values', 'file', 'days_left'])
       is distinct from (v_op_p - array['kind', 'object', 'values', 'file', 'days_left']) then
      v_why := v_why || 'the operation''s other details (external id, steps, writes, class)'::text;
    end if;
    -- 7b.1 (contract 5): the rehearsal the pre-check ran (set-up, TEST records and expect) is the data operation's.
    if jsonb_strip_nulls(coalesce(p_request->'rehearsal', 'null'::jsonb)) is distinct from jsonb_strip_nulls(coalesce(v_pre.request->'rehearsal', 'null'::jsonb)) then
      v_why := v_why || 'the rehearsal'::text;
    end if;
    -- 7b.1 (contract 3): a logic run's batch scope is the one its rehearsal ran with.
    if v_kind = 'logic' and jsonb_strip_nulls(coalesce(p_request->'batch_size', 'null'::jsonb)) is distinct from jsonb_strip_nulls(coalesce(v_pre.request->'batch_size', 'null'::jsonb)) then
      v_why := v_why || 'the batch size'::text;
    end if;
    if (case when jsonb_typeof(p_request->'code') = 'object' then p_request->'code'->'commit' end)
       is distinct from (case when jsonb_typeof(v_pre.request->'code') = 'object' then v_pre.request->'code'->'commit' end) then
      v_why := v_why || 'the code'::text;
    end if;
    -- 261 (17.16 item 1): a logic run's prediction and its temporary class setting are what the pre-check checked too.
    if v_kind = 'logic' and (jsonb_strip_nulls(coalesce(p_request->'predicted', 'null'::jsonb)) is distinct from jsonb_strip_nulls(coalesce(v_pre.request->'predicted', 'null'::jsonb))) then
      v_why := v_why || 'the prediction'::text;
    end if;
    if v_kind = 'logic' and (jsonb_strip_nulls(coalesce(p_request->'temp_code', 'null'::jsonb)) is distinct from jsonb_strip_nulls(coalesce(v_pre.request->'temp_code', 'null'::jsonb))) then
      v_why := v_why || 'the temporary class setting'::text;
    end if;
    if (select coalesce(jsonb_agg(o->'alias' order by o->>'alias'), '[]'::jsonb)
          from jsonb_array_elements(case when jsonb_typeof(p_request->'orgs') = 'array' then p_request->'orgs' else '[]'::jsonb end) o
         where jsonb_typeof(o) = 'object' and o->>'role' = 'target')
       is distinct from
       (select coalesce(jsonb_agg(o->'alias' order by o->>'alias'), '[]'::jsonb)
          from jsonb_array_elements(case when jsonb_typeof(v_pre.request->'orgs') = 'array' then v_pre.request->'orgs' else '[]'::jsonb end) o
         where jsonb_typeof(o) = 'object' and o->>'role' = 'target') then
      v_why := v_why || 'the target org'::text;
    end if;
    if cardinality(v_why) > 0 then
      raise exception 'switchboard_queue_run_request: the data operation differs from what its pre-check checked: %. Queue it as the pre-check checked it, or run a new pre-check. No link was issued.', array_to_string(v_why, ', ')
        using errcode = '23514';
    end if;
    -- One pre-check backs one approved write (switchboard_consume_run_link checks it again at the click).
    select r.id into v_used from public.switchboard_run_requests r
     where r.user_id = v_user and r.evidence @> jsonb_build_array(jsonb_build_object('copied_from', v_pre_id::text))
       and exists (select 1 from public.switchboard_run_links l where l.request_id = r.id and l.review_id is null and l.used_at is not null)
     limit 1;
    if v_used is not null then
      raise exception 'switchboard_queue_run_request: this pre-check''s checks already backed an approved data operation (request %); run a new pre-check. No link was issued.', v_used
        using errcode = '23514';
    end if;
    -- The checks in use, each with the time it first passed: nothing resets on the copy.
    select coalesce(jsonb_agg(e || jsonb_build_object('copied_from', v_pre_id::text)), '[]'::jsonb) into v_copied
      from jsonb_array_elements(v_pre.evidence) e
     where e ? 'passed_at' and coalesce((e->>'voided')::boolean, false) = false;
    if jsonb_array_length(v_copied) = 0 then
      raise exception 'switchboard_queue_run_request: the pre-check has no passed checks yet; queue the data operation once its result is in. No link was issued.' using errcode = '23514';
    end if;
    -- s31 (item b, 15.3): the write needs a rehearsal in use. A pre-check that failed at the rehearsal keeps its passed
    -- production checks with its rehearsal voided, so it backs no data operation until a rehearsal passes.
    if not exists (select 1 from jsonb_array_elements(v_copied) e where e->>'check' = 'rehearsal') then
      raise exception 'switchboard_queue_run_request: the pre-check has no rehearsal in use (it failed at the rehearsal, or a correction voided it); queue the data operation once a rehearsal passes. No link was issued.'
        using errcode = '23514';
    end if;
    -- 261 (O39): a logic run's write also needs its sandbox tests, and the code review written below.
    if v_kind = 'logic' and not exists (select 1 from jsonb_array_elements(v_copied) e where e->>'check' = 'tests') then
      raise exception 'switchboard_queue_run_request: the pre-check has no sandbox tests in use (run_sandbox_tests''s tests check); queue the logic run once they pass. No link was issued.'
        using errcode = '23514';
    end if;
  end if;
  -- 261 (O32): a logic data operation's code review goes in as evidence, checked above against the review itself.
  if v_cr_ev is not null then
    v_copied := v_copied || jsonb_build_array(v_cr_ev);
  end if;

  -- s26b: request.pretend stays in the stored request (and so in the fingerprint); the column says whether it is there.
  -- s35: a delete page keeps the run ids it deletes (test_run_ids), taken above from the database.
  insert into public.switchboard_run_requests (user_id, project_code, page, base_page, simulation, pretend, request, evidence, total_count, test_run_ids)
  values (v_user, v_code, v_page, v_page, v_sim, v_pretend,
          p_request - array['id', 'version', 'corrected_at', 'evidence', 'simulation'],
          v_copied,
          case when jsonb_typeof(v_total) = 'number' and v_total::text ~ '^[0-9]{1,9}$' then v_total::text::integer end,
          case when v_page = 'delete_test_data' then v_ids end)
  returning id into v_id;
  -- s12c: the sample moves with the checks (same expires_at), so the write's page shows it and the runner drops it
  -- from the write's own request at its final status. No sample on the pre-check: nothing moves.
  if v_pre_id is not null then
    update public.switchboard_run_samples set request_id = v_id where request_id = v_pre_id;
    get diagnostics v_moved = row_count;
  end if;
  return jsonb_build_object('request_id', v_id, 'version', 1,
                            'copied_checks', jsonb_array_length(v_copied) - case when v_cr_ev is not null then 1 else 0 end,
                            'code_review_recorded', v_cr_ev is not null,
                            'moved_sample', v_moved = 1);
end;
$$;
revoke all on function public.switchboard_queue_run_request(jsonb) from public, anon;
grant execute on function public.switchboard_queue_run_request(jsonb) to authenticated;

-- ============================================================================
-- 4. switchboard_correct_run_request: 267's, with contract 7b's shape (7b.1 s6).
-- ============================================================================
create or replace function public.switchboard_correct_run_request(p_request_id uuid, p_edit_kind text, p_request jsonb, p_changed jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user    uuid := auth.uid();
  v_row     public.switchboard_run_requests;
  v_reruns  text[];
  v_voided  integer := 0;
  v_links   integer := 0;
  v_total   jsonb;
  v_n       jsonb;
  v_o       jsonb;
  v_diff    text[];
  v_base    jsonb;
  v_wrote   uuid;
  v_keep    jsonb;
  v_codes   text[];
  v_cu      jsonb;
  v_cu_o    jsonb;
  -- 261: a logic run's code correction.
  v_logic   boolean;
  v_rv      public.switchboard_code_reviews;
  v_cr_ev   jsonb;
  v_commit  text;
  -- 266: the base page's manifest that a wording edit keeps on a correction page.
  v_bm      jsonb;
  -- 7b.1: runContract's first problem with the corrected request's shape, on its base page.
  v_shape   text;
  -- Words only: what every kind may change (250's wording rule), what the database sets, (252) the base steps and
  -- phases the database keeps, (s26b) pretend, which the database keeps as stored (v_keep below), and (s27b, O2) the
  -- structured allows, which changes as diagnosis_allows does. 266: the module's manifests (request.manifest, a data
  -- operation's rerun_manifest, a correction page's base_manifest), rebuilt by the module for whatever a correction
  -- changes; their shape is the tool's to check (runContract's manifestProblems).
  c_words   constant text[] := array['headline', 'side_effects', 'problem', 'diagnosis_allows', 'allows', 'changed', 'page', 'id', 'version',
                                     'corrected_at', 'simulation', 'pretend', 'base_steps', 'base_phases',
                                     'manifest', 'rerun_manifest', 'base_manifest',
                                     -- 7b.1 (contract 4): how success is checked is feedback only, so wording.
                                     'check'];
  -- What a correction run carries of its own, for a kind that reruns a check: its steps and phases, its run folder and
  -- hashes, what it keeps, its run tag, and the still-valid list.
  c_run     constant text[] := array['steps', 'phases', 'details', 'kept', 'run_tag', 'still_valid'];
  -- Keys the chat never sends: the database's own.
  c_set     constant text[] := array['id', 'version', 'corrected_at', 'evidence', 'simulation', 'pretend', 'base_steps', 'base_phases'];
begin
  if v_user is null then
    raise exception 'switchboard_correct_run_request: no signed-in user.' using errcode = '28000';
  end if;
  select * into v_row from public.switchboard_run_requests where id = p_request_id and user_id = v_user for update;
  if not found then
    raise exception 'switchboard_correct_run_request: no such request.' using errcode = 'P0002';
  end if;
  -- 254 (s17b, Alex's option A): once a write on a data operation or undo has started, or may still start, the request
  -- can't be corrected, whatever the kind; a further change is a new request through diagnosis, with its own pre-check.
  -- Started or may still start: a link's approved action (link.action_id, the write; a rerun never sets it) that was
  -- picked up, has a run other than one marked expired_not_picked_up, or is still consumed within its 15 minutes. A
  -- write that never started (failed as expired_not_picked_up, or consumed, unpicked and past 15 minutes) leaves the
  -- request correctable. Consume locks the request first, so an Approve and a correction never cross; a pickup locks
  -- only its action, so every approved action of the request is locked first and read after any pickup commits.
  -- s35: a delete page writes too. 261: so does a removal page.
  if v_row.base_page in ('dataop', 'undo', 'delete_test_data', 'remove_temp_code') then
    perform 1 from public.switchboard_actions a
     where a.id in (select l.action_id from public.switchboard_run_links l where l.request_id = v_row.id and l.action_id is not null)
       for update;
    select a.id into v_wrote
      from public.switchboard_run_links l
      join public.switchboard_actions a on a.id = l.action_id
     where l.request_id = v_row.id
       and (a.picked_up_at is not null
            or exists (select 1 from public.switchboard_runs r
                        where r.action_id = a.id and r.failure_reason is distinct from 'expired_not_picked_up')
            or (a.status = 'consumed' and a.created_at >= now() - interval '15 minutes'))
     order by a.created_at desc, a.id desc
     limit 1;
    if v_wrote is not null then
      raise exception 'switchboard_correct_run_request: a production write already ran on this request (action %); queue a new request through diagnosis. No link was issued.', v_wrote
        using errcode = '55000';
    end if;
  end if;
  -- The checks each edit runs again (runContract.js EDIT_RERUNS; Alex s7, s8b: a field reruns the backup and sample).
  v_reruns := case p_edit_kind
    when 'wording'        then array[]::text[]
    when 'allows'         then array[]::text[]
    when 'value'          then array['rehearsal']
    when 'file'           then array['rehearsal']
    when 'field'          then array['rehearsal', 'login', 'backup', 'sample']
    when 'records'        then array['count', 'backup', 'sample']
    -- 7b.1 (contract 1): a change to the WHERE reruns the pre-check in full.
    when 'records_filter' then array['count', 'login', 'automation', 'backup', 'sample', 'rehearsal']
    when 'sandbox_filter' then array['rehearsal']
    when 'code'           then array['rehearsal', 'code_review']
  end;
  -- 261 (17.16 item 6): a logic run's edit kinds. Its class sets the fields on what the filter matches, so there is no
  -- value, file or records (Id list) edit, and a field edit changes the class: a code correction. A code correction
  -- reruns the rehearsal, the code review and the sandbox tests (confirm_sandbox_code and run_sandbox_tests ran on the
  -- old commit); its new code review, of the new commit and already reviewed, comes in as evidence.
  v_logic := (v_row.request->'operation'->>'kind') = 'logic';
  if v_logic and p_edit_kind = 'field' then
    raise exception 'switchboard_correct_run_request: a logic run has no field edit; changing the fields changes the class, so it is a code correction (edit kind code), with a new code review. No link was issued.'
      using errcode = '23514';
  end if;
  if v_logic and p_edit_kind in ('value', 'file', 'records') then
    raise exception 'switchboard_correct_run_request: a logic run has no % edit; the class sets the fields, on what its selection matches. No link was issued.', p_edit_kind
      using errcode = '23514';
  end if;
  if v_logic and p_edit_kind = 'code' then
    v_reruns := array['rehearsal', 'code_review', 'tests'];
    v_commit := p_request->'operation'->'class'->>'commit';
    if coalesce(v_commit, '') !~ '^[0-9a-f]{7,40}$' then
      raise exception 'switchboard_correct_run_request: a logic run''s code correction names the new commit as operation.class.commit. No link was issued.' using errcode = '23514';
    end if;
    if jsonb_typeof(p_request->'code_review') is distinct from 'object' then
      raise exception 'switchboard_correct_run_request: a logic run''s code correction names its new code review: code_review {review_id (a lower-case uuid), commit}, the commit operation.class.commit. No link was issued.'
        using errcode = '23514';
    end if;
    if ((p_request->'code_review') - array['review_id', 'commit']) <> '{}'::jsonb
       or jsonb_typeof(p_request->'code_review'->'review_id') is distinct from 'string'
       or (p_request->'code_review'->>'review_id') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       or (p_request->'code_review'->>'commit') is distinct from v_commit then
      raise exception 'switchboard_correct_run_request: a logic run''s code correction names its new code review: code_review {review_id (a lower-case uuid), commit}, the commit operation.class.commit. No link was issued.'
        using errcode = '23514';
    end if;
    select * into v_rv from public.switchboard_code_reviews
     where id = (p_request->'code_review'->>'review_id')::uuid and user_id = v_user;
    if not found then
      raise exception 'switchboard_correct_run_request: no such code review (%) for code_review.review_id. No link was issued.', p_request->'code_review'->>'review_id'
        using errcode = 'P0002';
    end if;
    if v_rv.commit <> v_commit or v_rv.status <> 'reviewed' then
      raise exception 'switchboard_correct_run_request: code review % is of commit % and %; a logic run''s code correction needs a reviewed review of %. No link was issued.', v_rv.id, v_rv.commit, v_rv.status, v_commit
        using errcode = '23514';
    end if;
    -- 7b.1 s9 (section 11): as the queue, the full commit and the helper's diff; either order of the two files.
    if to_jsonb(v_rv) ? 'commit_full'
       and (to_jsonb(v_rv)->>'commit_full' is null or jsonb_typeof(to_jsonb(v_rv)->'diff') is distinct from 'object') then
      raise exception 'switchboard_correct_run_request: code review % has no full commit or no desktop helper''s diff (it was recorded before they were needed); record the review again with commit_full, and correct once Alex has reviewed it with the diff. No link was issued.', v_rv.id
        using errcode = '23514';
    end if;
    if not exists (select 1 from public.switchboard_run_requests r where r.id = v_rv.request_id and r.user_id = v_user and r.project_code = v_row.project_code) then
      raise exception 'switchboard_correct_run_request: code review % belongs to another project. No link was issued.', v_rv.id using errcode = '23514';
    end if;
    -- A data operation's checks come back with it in use; a pre-check's never had one.
    if v_row.base_page = 'dataop' then
      -- 267: the org is the target's org_type, as the run page words it: a sandbox target says sandbox, any other production.
      v_cr_ev := jsonb_build_object('check', 'code_review',
        'org', case when (select t.o->>'org_type' from jsonb_array_elements(case when jsonb_typeof(p_request->'orgs') = 'array' then p_request->'orgs' else '[]'::jsonb end) with ordinality t(o, n)
                           where jsonb_typeof(t.o) = 'object' and t.o->>'role' = 'target' order by t.n limit 1) = 'sandbox' then 'sandbox' else 'production' end,
        'passed_at', now(), 'commit', v_rv.commit, 'review_id', v_rv.id::text)
        || jsonb_strip_nulls(jsonb_build_object('commit_full', to_jsonb(v_rv)->>'commit_full'));
    end if;
  end if;
  -- 261 (cold review): whatever the edit kind, a corrected logic run keeps the queue's rules: a filter only, one count,
  -- the input following it, the class in its shape, temp_code and predicted present, undo backup only with cannot_undo.
  -- A records_filter edit takes selected_by, counts and undo out of the comparison, and a code edit the class's files and
  -- the prediction, so they are checked again here.
  if v_logic then
    -- 7b.1: its selection (soql or ids) and operation.writes are the shape check's, below.
    if jsonb_typeof(p_request->'counts'->'expected') is distinct from 'number' or (p_request->'counts'->'expected')::text !~ '^[1-9][0-9]{0,8}$'
       or (((p_request->'counts') ? 'total') and (p_request->'counts'->'total') is distinct from (p_request->'counts'->'expected')) then
      raise exception 'switchboard_correct_run_request: a logic run has one count, counts.expected, a whole number of 1 or more. No link was issued.' using errcode = '23514';
    end if;
    if jsonb_typeof(p_request->'operation'->'class') is distinct from 'object' then
      raise exception 'switchboard_correct_run_request: a logic run keeps operation.class {name, test_class, files, commit, input}. No link was issued.' using errcode = '23514';
    end if;
    if ((p_request->'operation'->'class') - array['name', 'test_class', 'files', 'commit', 'input']) <> '{}'::jsonb
       or jsonb_typeof(p_request->'operation'->'class'->'files') is distinct from 'array'
       or jsonb_array_length(p_request->'operation'->'class'->'files') = 0
       or exists (select 1 from jsonb_array_elements(p_request->'operation'->'class'->'files') f
                   where jsonb_typeof(f) <> 'string' or (f #>> '{}') !~ '^[A-Za-z0-9_./-]+$'
                      or (f #>> '{}') like '/%' or (f #>> '{}') ~ '(^|/)\.\.(/|$)')
       or coalesce(p_request->'operation'->'class'->>'commit', '') !~ '^[0-9a-f]{7,40}$'
       or coalesce(p_request->'operation'->'class'->>'input', '') not in ('ids', 'search') then
      -- 7b.1: the 50,000 rule is gone; diagnosis chooses class.input.
      raise exception 'switchboard_correct_run_request: a logic run''s class is {name, test_class, files (repo paths), commit, input}, input ids or search. No link was issued.'
        using errcode = '23514';
    end if;
    if jsonb_typeof(p_request->'temp_code') is distinct from 'object'
       or jsonb_typeof(p_request->'predicted') is distinct from 'object'
       or jsonb_typeof(p_request->'predicted'->'test_records') is distinct from 'array'
       or jsonb_array_length(p_request->'predicted'->'test_records') = 0
       or jsonb_typeof(p_request->'predicted'->'counts') is distinct from 'object' then
      raise exception 'switchboard_correct_run_request: a logic run keeps temp_code and predicted {test_records, counts}. No link was issued.' using errcode = '23514';
    end if;
    if jsonb_typeof(p_request->'undo') is distinct from 'object'
       or (p_request->'undo'->>'level') is distinct from 'backup_only'
       or jsonb_typeof(p_request->'undo'->'cannot_undo') is distinct from 'array'
       or jsonb_array_length(p_request->'undo'->'cannot_undo') = 0
       or exists (select 1 from jsonb_array_elements(p_request->'undo'->'cannot_undo') x where jsonb_typeof(x) <> 'string' or btrim(x #>> '{}') = '') then
      raise exception 'switchboard_correct_run_request: a logic run''s undo stays {level: backup_only, cannot_undo: [one or more sentences]}. No link was issued.' using errcode = '23514';
    end if;
  end if;
  -- 261: a removal page is as the logic run left it, taken from that request; only its wording changes, as a delete
  -- page's.
  if v_row.base_page = 'remove_temp_code' and p_edit_kind not in ('wording', 'allows') then
    raise exception 'switchboard_correct_run_request: a removal page changes only its wording, so a % edit is refused; queue a new removal page instead. No link was issued.', p_edit_kind
      using errcode = '23514';
  end if;
  if p_edit_kind in ('object', 'operation') then
    raise exception 'switchboard_correct_run_request: a change to the % needs a new request through diagnosis, not a correction. No link was issued.', p_edit_kind
      using errcode = '23514';
  end if;
  if v_reruns is null then
    raise exception 'switchboard_correct_run_request: unknown edit kind %.', coalesce(p_edit_kind, 'null') using errcode = '23514';
  end if;
  -- s31b (O23): a check page's operation is the interrupted data operation's, checked when the check was queued, and a
  -- check has nothing to rehearse; so a field or value edit, which would move it off that operation, is refused.
  if v_row.base_page = 'check' and p_edit_kind in ('field', 'value') then
    raise exception 'switchboard_correct_run_request: a check page''s operation must stay the interrupted data operation''s, so a % edit is refused; queue a new check instead. No link was issued.', p_edit_kind
      using errcode = '23514';
  end if;
  -- s35 (O24): a delete page's count, sets and sandbox are the database's, taken when it was queued, and it reruns no
  -- check; so only its wording (and what diagnosis allows) changes here. test_data_of never changes: the diff below
  -- refuses it, as every key outside c_words.
  if v_row.base_page = 'delete_test_data' and p_edit_kind not in ('wording', 'allows') then
    raise exception 'switchboard_correct_run_request: a delete page changes only its wording, so a % edit is refused; queue a new delete page instead. No link was issued.', p_edit_kind
      using errcode = '23514';
  end if;
  if jsonb_typeof(p_request) is distinct from 'object' or jsonb_typeof(p_changed) is distinct from 'object'
     or coalesce(btrim(p_changed->>'reason'), '') = ''
     or jsonb_typeof(p_changed->'items') is distinct from 'array' or jsonb_array_length(p_changed->'items') = 0 then
    raise exception 'switchboard_correct_run_request: the corrected request and changed {reason, items} are required.' using errcode = '23514';
  end if;
  -- 7b.1 (contract 7b, sections 1 to 5, 7 and 8): the corrected request's shape on its base page, as the queue checks it.
  v_shape := public.switchboard_run_request_shape_problem(p_request || jsonb_build_object('page', v_row.base_page));
  if v_shape is not null then
    raise exception 'switchboard_correct_run_request: % No link was issued.', v_shape using errcode = '23514';
  end if;
  if p_request ? 'sample' or p_request ? 'evidence' or coalesce(p_request->>'project_code', v_row.project_code) <> v_row.project_code then
    raise exception 'switchboard_correct_run_request: a correction keeps its project code and carries no sample or evidence.' using errcode = '23514';
  end if;
  -- s12c: the pre-check a data operation's checks were copied from never changes (null and left out are the same).
  if (jsonb_strip_nulls(p_request)->'pre_check_request_id') is distinct from (jsonb_strip_nulls(v_row.request)->'pre_check_request_id') then
    raise exception 'switchboard_correct_run_request: a correction never changes pre_check_request_id; a data operation on another pre-check is a new request. No link was issued.'
      using errcode = '23514';
  end if;
  -- Whatever kind is named, the object and the operation never change here: that is a new request through diagnosis.
  if (p_request->'operation'->>'kind') is distinct from (v_row.request->'operation'->>'kind')
     or (p_request->'operation'->>'object') is distinct from (v_row.request->'operation'->>'object') then
    raise exception 'switchboard_correct_run_request: the object or operation changed; that needs a new request through diagnosis, not a correction. No link was issued.'
      using errcode = '23514';
  end if;

  -- s12c: each kind changes only its own row of the table; everything else must be as it was. Both sides normalised
  -- (a key set to null is a key left out), then the kind's own fields are taken out of both.
  v_n := jsonb_strip_nulls(p_request) - c_words;
  v_o := jsonb_strip_nulls(v_row.request) - c_words;
  -- 7b.1 (contract 2): operation.values as sent, nulls kept.
  if jsonb_typeof(p_request->'operation'->'values') = 'object' and jsonb_typeof(v_n->'operation') = 'object' then
    v_n := jsonb_set(v_n, '{operation,values}', p_request->'operation'->'values');
  end if;
  if jsonb_typeof(v_row.request->'operation'->'values') = 'object' and jsonb_typeof(v_o->'operation') = 'object' then
    v_o := jsonb_set(v_o, '{operation,values}', v_row.request->'operation'->'values');
  end if;
  if cardinality(v_reruns) > 0 then
    v_n := v_n - c_run;
    v_o := v_o - c_run;
  end if;
  -- 252: a kind that reruns the rehearsal may add the rehearsal sandbox to a request that has none: exactly one org
  -- {alias, org_type sandbox, role rehearsal}, nothing else. Taken out of the new side, every other org must be as it was.
  if 'rehearsal' = any(v_reruns)
     and jsonb_typeof(v_n->'orgs') = 'array' and jsonb_typeof(v_o->'orgs') = 'array'
     and not exists (select 1 from jsonb_array_elements(v_o->'orgs') o where o->>'role' = 'rehearsal')
     and (select count(*) from jsonb_array_elements(v_n->'orgs') o where o->>'role' = 'rehearsal') = 1
     and exists (select 1 from jsonb_array_elements(v_n->'orgs') o
                  where jsonb_typeof(o) = 'object' and o->>'role' = 'rehearsal' and o->>'org_type' = 'sandbox'
                    and coalesce(btrim(o->>'alias'), '') <> '' and (o - array['alias', 'org_type', 'role']) = '{}'::jsonb
                    -- Never one of the request's own orgs under another role (the target's alias, say).
                    and not exists (select 1 from jsonb_array_elements(v_o->'orgs') p where p->>'alias' = o->>'alias')) then
    v_n := jsonb_set(v_n, '{orgs}',
             (select coalesce(jsonb_agg(t.o order by t.ord), '[]'::jsonb)
                from jsonb_array_elements(v_n->'orgs') with ordinality t(o, ord)
               where t.o->>'role' is distinct from 'rehearsal'));
  end if;
  if p_edit_kind = 'value' then
    -- 7b.1 (contract 2): the values of values.one, never which fields it writes (that is a field edit, which reruns
    -- the backup); a change to values.per_row is a new pre-check.
    if jsonb_typeof(v_n #> '{operation,values,one,fields}') = 'object' then
      v_n := jsonb_set(v_n, '{operation,values,one,fields}',
               (select coalesce(jsonb_agg(k order by k), '[]'::jsonb) from jsonb_object_keys(v_n #> '{operation,values,one,fields}') as f(k)));
    end if;
    if jsonb_typeof(v_o #> '{operation,values,one,fields}') = 'object' then
      v_o := jsonb_set(v_o, '{operation,values,one,fields}',
               (select coalesce(jsonb_agg(k order by k), '[]'::jsonb) from jsonb_object_keys(v_o #> '{operation,values,one,fields}') as f(k)));
    end if;
  elsif p_edit_kind = 'file' then
    v_n := v_n #- '{operation,file}'; v_o := v_o #- '{operation,file}';
  elsif p_edit_kind = 'field' then
    -- The field, and the undo's words that name it.
    v_n := (v_n #- '{operation,values,one}') - 'undo'; v_o := (v_o #- '{operation,values,one}') - 'undo';
  elsif p_edit_kind = 'records' then
    -- The records (selected_by's text, not its kind or its sandbox filter), their counts, a multi-object run's step
    -- counts, and the undo's words that count them. Ids to a filter is records_filter (it reruns the rehearsal).
    -- 7b.1 (contract 1): the WHERE stays: a change to it is records_filter, which reruns the pre-check in full.
    v_n := (v_n - array['counts', 'undo']) #- '{operation,steps}' || jsonb_build_object('selected_by',
             (select coalesce(jsonb_object_agg(key, value), '{}'::jsonb)
                from jsonb_each(case when jsonb_typeof(v_n->'selected_by') = 'object' then v_n->'selected_by' else '{}'::jsonb end)
               where key in ('kind', 'where', 'sandbox_text', 'not_rehearsed')));
    v_o := (v_o - array['counts', 'undo']) #- '{operation,steps}' || jsonb_build_object('selected_by',
             (select coalesce(jsonb_object_agg(key, value), '{}'::jsonb)
                from jsonb_each(case when jsonb_typeof(v_o->'selected_by') = 'object' then v_o->'selected_by' else '{}'::jsonb end)
               where key in ('kind', 'where', 'sandbox_text', 'not_rehearsed')));
  elsif p_edit_kind = 'records_filter' then
    -- The records by filter (all of selected_by, its sandbox filter too: the rehearsal reruns), their counts, step
    -- counts and the undo's words.
    v_n := (v_n - array['counts', 'undo', 'selected_by']) #- '{operation,steps}';
    v_o := (v_o - array['counts', 'undo', 'selected_by']) #- '{operation,steps}';
  elsif p_edit_kind = 'sandbox_filter' then
    -- 7b.1 (contract 5): the rehearsal, its set-up, TEST records and expect.
    v_n := (v_n #- '{selected_by,sandbox_text}' #- '{selected_by,not_rehearsed}') - 'rehearsal';
    v_o := (v_o #- '{selected_by,sandbox_text}' #- '{selected_by,not_rehearsed}') - 'rehearsal';
  elsif p_edit_kind = 'code' then
    v_n := v_n - 'code'; v_o := v_o - 'code';
    -- 261: a logic run's code is its class's commit and files, its code review and its prediction.
    if v_logic then
      -- 7b.1 (contract 3): and its batch size.
      v_n := ((v_n #- '{operation,class,commit}') #- '{operation,class,files}') - array['code_review', 'predicted', 'batch_size'];
      v_o := ((v_o #- '{operation,class,commit}') #- '{operation,class,files}') - array['code_review', 'predicted', 'batch_size'];
    end if;
  end if;
  -- 260 (17.13 item 2): a wording edit may change undo.cannot_undo, the sentences the undo can't put back: wording,
  -- which reruns nothing. Taken out of both sides (an undo that held only cannot_undo then counts as left out; an
  -- undo that was already empty is compared as before); the new value is checked below. Every other key of undo
  -- stays as it was.
  if p_edit_kind = 'wording' then
    if jsonb_typeof(v_n->'undo') = 'object' and (v_n->'undo') ? 'cannot_undo' then
      v_n := v_n #- '{undo,cannot_undo}';
      if (v_n->'undo') = '{}'::jsonb then v_n := v_n - 'undo'; end if;
    end if;
    if jsonb_typeof(v_o->'undo') = 'object' and (v_o->'undo') ? 'cannot_undo' then
      v_o := v_o #- '{undo,cannot_undo}';
      if (v_o->'undo') = '{}'::jsonb then v_o := v_o - 'undo'; end if;
    end if;
  end if;
  -- 252: a records or records_filter correction may change a multi-object run's step counts, never its steps' objects,
  -- kinds or number: each operation.steps entry is compared without its count (251 left operation.steps out whole).
  if p_edit_kind in ('records', 'records_filter') then
    if jsonb_typeof(p_request->'operation'->'steps') = 'array' then
      v_n := jsonb_set(v_n, '{operation,steps}',
               (select coalesce(jsonb_agg(case when jsonb_typeof(t.s) = 'object' then t.s - 'count' else t.s end order by t.ord), '[]'::jsonb)
                  from jsonb_array_elements(jsonb_strip_nulls(p_request)->'operation'->'steps') with ordinality t(s, ord)));
    end if;
    if jsonb_typeof(v_row.request->'operation'->'steps') = 'array' then
      v_o := jsonb_set(v_o, '{operation,steps}',
               (select coalesce(jsonb_agg(case when jsonb_typeof(t.s) = 'object' then t.s - 'count' else t.s end order by t.ord), '[]'::jsonb)
                  from jsonb_array_elements(jsonb_strip_nulls(v_row.request)->'operation'->'steps') with ordinality t(s, ord)));
    end if;
  end if;
  -- Name each field that differs, one level into an object (operation.value, selected_by.text, counts.total).
  select coalesce(array_agg(distinct d.name order by d.name), '{}') into v_diff
    from (select case when jsonb_typeof(v_n->ks.k) = 'object' and jsonb_typeof(v_o->ks.k) = 'object' and ss.s is not null
                      then ks.k || '.' || ss.s else ks.k end as name
            from (select jsonb_object_keys(v_n) as k union select jsonb_object_keys(v_o)) ks
            left join lateral (
              select x.s from (select jsonb_object_keys(case when jsonb_typeof(v_n->ks.k) = 'object' then v_n->ks.k else '{}'::jsonb end) as s
                               union select jsonb_object_keys(case when jsonb_typeof(v_o->ks.k) = 'object' then v_o->ks.k else '{}'::jsonb end)) x
               where (v_n->ks.k->x.s) is distinct from (v_o->ks.k->x.s)) ss on true
           where (v_n->ks.k) is distinct from (v_o->ks.k)) d;
  if cardinality(v_diff) > 0 and cardinality(v_reruns) = 0 then
    raise exception 'switchboard_correct_run_request: a % edit changes only the headline, side effects, problem wording or what diagnosis allows (it changed %); name the edit kind that reruns what changed.', p_edit_kind, array_to_string(v_diff, ', ')
      using errcode = '23514';
  end if;
  if cardinality(v_diff) > 0 then
    raise exception 'switchboard_correct_run_request: a % correction changes only %; it also changed %. Name the edit kind for what changed, or queue a new request through diagnosis. No link was issued.',
      p_edit_kind,
      case p_edit_kind when 'value' then 'the values (operation.values.one)' when 'file' then 'the file' when 'field' then 'the fields of operation.values.one'
                       when 'records' then 'the records and their counts' when 'records_filter' then 'the selection (selected_by) and its counts'
                       when 'sandbox_filter' then 'the rehearsal' when 'code' then 'the code' end,
      array_to_string(v_diff, ', ')
      using errcode = '23514';
  end if;
  if cardinality(v_reruns) = 0 and (p_request->'problem'->>'label') is distinct from (v_row.request->'problem'->>'label') then
    raise exception 'switchboard_correct_run_request: the problem label never changes in a wording edit.' using errcode = '23514';
  end if;
  -- 260: a wording edit that changed undo.cannot_undo: only on the pages that show it (runContract's CU_PAGES), as a
  -- list of one or more non-blank sentences, and never taken out of a delete, which always has some.
  if p_edit_kind = 'wording' then
    v_cu   := case when jsonb_typeof(jsonb_strip_nulls(p_request)->'undo') = 'object' then jsonb_strip_nulls(p_request)->'undo'->'cannot_undo' end;
    v_cu_o := case when jsonb_typeof(jsonb_strip_nulls(v_row.request)->'undo') = 'object' then jsonb_strip_nulls(v_row.request)->'undo'->'cannot_undo' end;
    if v_cu is distinct from v_cu_o then
      if v_row.page not in ('precheck', 'dataop', 'correction') then
        raise exception 'switchboard_correct_run_request: undo.cannot_undo goes only on a pre-check, data operation or correction page; leave it as it was on a % page. No link was issued.', v_row.page
          using errcode = '23514';
      end if;
      if v_cu is null then
        if (v_row.request->'operation'->>'kind') = 'delete' then
          raise exception 'switchboard_correct_run_request: a delete always has something the undo can''t put back, so a wording edit never takes undo.cannot_undo out; change its sentences instead. No link was issued.'
            using errcode = '23514';
        end if;
      elsif jsonb_typeof(v_cu) <> 'array' then
        raise exception 'switchboard_correct_run_request: undo.cannot_undo must be a list of one or more sentences, each non-blank text. No link was issued.' using errcode = '23514';
      elsif jsonb_array_length(v_cu) = 0
            or exists (select 1 from jsonb_array_elements(v_cu) x where jsonb_typeof(x) <> 'string' or btrim(x #>> '{}') = '') then
        raise exception 'switchboard_correct_run_request: undo.cannot_undo must be a list of one or more sentences, each non-blank text. No link was issued.' using errcode = '23514';
      end if;
    end if;
  end if;
  -- s35 (O18, 17.1): the steps are the run's own (c_run), so a correction that reruns the rehearsal could swap
  -- keep_test back to delete_test; the rule is checked again on the corrected steps. keep_test_records itself never
  -- changes here: it is outside c_words and c_run, so the diff above refuses it. ->> gives null for a step that is
  -- not an object.
  select array_remove(coalesce(array_agg(s->>'code'), '{}'), null) into v_codes
    from jsonb_array_elements(case when jsonb_typeof(p_request->'steps') = 'array' then p_request->'steps' else '[]'::jsonb end) s;
  if coalesce((v_row.request->'keep_test_records') = 'true'::jsonb, false) and 'delete_test' = any(v_codes) then
    raise exception 'switchboard_correct_run_request: this pre-check keeps its TEST records, so its rehearsal lists keep_test, not delete_test. No link was issued.'
      using errcode = '23514';
  end if;
  if not coalesce((v_row.request->'keep_test_records') = 'true'::jsonb, false) and 'keep_test' = any(v_codes) then
    raise exception 'switchboard_correct_run_request: keep_test needs keep_test_records true, which this request does not have; its rehearsal lists delete_test. No link was issued.'
      using errcode = '23514';
  end if;
  v_total := case when v_row.page = 'undo' then coalesce(p_request->'counts'->'undo_up_to', p_request->'counts'->'expected')
                  else coalesce(p_request->'counts'->'total', p_request->'counts'->'expected') end;

  -- 252: the request's own steps and phases, kept by the database (never the chat's), so the base page gets them back.
  -- On its correction page already: the first correction's are kept. Otherwise: the request's own, as they are now.
  -- Each key only when present, so nothing inside a step or phase is stripped.
  v_base := case when v_row.page = 'correction'
                 then case when v_row.request ? 'base_steps' then jsonb_build_object('base_steps', v_row.request->'base_steps') else '{}'::jsonb end
                   || case when v_row.request ? 'base_phases' then jsonb_build_object('base_phases', v_row.request->'base_phases') else '{}'::jsonb end
                 else case when v_row.request ? 'steps' then jsonb_build_object('base_steps', v_row.request->'steps') else '{}'::jsonb end
                   || case when v_row.request ? 'phases' then jsonb_build_object('base_phases', v_row.request->'phases') else '{}'::jsonb end end;
  -- s26b: the stored request.pretend, kept as it was (the chat's is dropped by c_set), so the column still matches.
  v_keep := case when v_row.request ? 'pretend' then jsonb_build_object('pretend', v_row.request->'pretend') else '{}'::jsonb end;
  -- 266: a wording edit on a correction page keeps the stored base_manifest (the manifest of the page it returns to)
  -- unless it sends its own: wording changes no step or count. Off a correction page a wording edit's is dropped below.
  v_bm := case when jsonb_typeof(p_request->'base_manifest') is not null and jsonb_typeof(p_request->'base_manifest') <> 'null'
                 then jsonb_build_object('base_manifest', p_request->'base_manifest')
               when v_row.request ? 'base_manifest' then jsonb_build_object('base_manifest', v_row.request->'base_manifest')
               else '{}'::jsonb end;

  if cardinality(v_reruns) = 0 then
    -- Wording or what diagnosis allows: nothing runs again, nothing is voided, no page of its own; the next page carries
    -- the block. The version stays, so a live link stays live; its page must reload, as the fingerprint changed.
    -- 252: the page key stays the row's (a request on its correction page stays one), and kept base steps stay. On a
    -- correction page the correction's own changed block stays (the page shows what it reruns), the wording edit
    -- under changed.wording.
    update public.switchboard_run_requests
       set request = ((p_request - c_set) - 'base_manifest')
                     || jsonb_build_object('page', v_row.page,
                                           'changed', case when v_row.page = 'correction' and jsonb_typeof(v_row.request->'changed') = 'object'
                                                           then (v_row.request->'changed') || jsonb_build_object('wording',
                                                                  p_changed || jsonb_build_object('edit_kind', p_edit_kind, 'from_version', v_row.version))
                                                           else p_changed || jsonb_build_object('edit_kind', p_edit_kind, 'from_version', v_row.version) end)
                     || case when v_row.page = 'correction' then v_base || v_bm else '{}'::jsonb end
                     || v_keep,
           updated_at = now()
     where id = v_row.id;
    return jsonb_build_object('request_id', v_row.id, 'version', v_row.version, 'voided_checks', 0, 'voided_links', 0);
  end if;

  update public.switchboard_run_requests
     set version      = v_row.version + 1,
         corrected_at = now(),
         page         = 'correction',
         request      = (p_request - c_set)
                        || jsonb_build_object('page', 'correction',
                                              'changed', p_changed || jsonb_build_object('edit_kind', p_edit_kind, 'from_version', v_row.version))
                        || v_base
                        || v_keep,
         -- 261: a logic run's code correction brings its new code review in, in use, beside the voided one.
         evidence     = (select coalesce(jsonb_agg(case when e->>'check' = any(v_reruns) then e || '{"voided": true}'::jsonb else e end), '[]'::jsonb)
                           from jsonb_array_elements(v_row.evidence) e)
                        || case when v_cr_ev is not null then jsonb_build_array(v_cr_ev) else '[]'::jsonb end,
         total_count  = case when jsonb_typeof(v_total) = 'number' and v_total::text ~ '^[0-9]{1,9}$' then v_total::text::integer else v_row.total_count end,
         updated_at   = now()
   where id = v_row.id;
  select count(*) into v_voided from jsonb_array_elements(v_row.evidence) e
   where e->>'check' = any(v_reruns) and coalesce((e->>'voided')::boolean, false) = false;

  -- In the same transaction: the request's live links die (part 5).
  update public.switchboard_run_links
     set voided_at = now(), void_reason = 'corrected'
   where request_id = v_row.id and used_at is null and voided_at is null;
  get diagnostics v_links = row_count;
  -- A newer commit supersedes the review (part 5 "Code changed").
  -- 261: a logic run's reviews of any other commit are superseded the same way, its old named review among them.
  if p_edit_kind = 'code' and v_logic then
    update public.switchboard_code_reviews
       set status = 'superseded', superseded_by = v_commit, updated_at = now()
     where user_id = v_user and status <> 'superseded' and commit <> v_commit
       and (request_id = v_row.id or id::text = (v_row.request->'code_review'->>'review_id'));
  end if;
  if p_edit_kind = 'code' and coalesce(p_request->'code'->>'commit', '') ~ '^[0-9a-f]{7,40}$' then
    update public.switchboard_code_reviews
       set status = 'superseded', superseded_by = p_request->'code'->>'commit', updated_at = now()
     where request_id = v_row.id and status <> 'superseded' and commit <> p_request->'code'->>'commit';
  end if;
  return jsonb_build_object('request_id', v_row.id, 'version', v_row.version + 1, 'voided_checks', v_voided, 'voided_links', v_links);
end;
$$;
revoke all on function public.switchboard_correct_run_request(uuid, text, jsonb, jsonb) from public, anon;
grant execute on function public.switchboard_correct_run_request(uuid, text, jsonb, jsonb) to authenticated;

-- ============================================================================
-- 5. switchboard_consume_run_link: 263's, with p_mode check_results (contract 7).
-- ============================================================================
create or replace function public.switchboard_consume_run_link(p_token text, p_fingerprint text, p_desktop jsonb,
                                                               p_count integer default null, p_mode text default 'approve')
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user    uuid := auth.uid();
  v_link    public.switchboard_run_links;
  v_row     public.switchboard_run_requests;
  v_until   timestamptz;
  v_expired boolean;
  v_newest  public.switchboard_actions;
  v_reason  text;
  v_stuck   boolean := false;
  v_action  uuid;
  v_live    uuid;
  v_req     uuid;
  v_future  boolean;
  v_missing text[];
  v_failed  integer;
  v_as_rerun boolean;
  v_other   uuid;
  v_tp      public.switchboard_run_requests;
  v_sum     bigint;
  v_ids     uuid[];
  v_sbok    boolean;
  -- 261: the logic kind and the removal page.
  v_logic   boolean;
  v_commit  text;
  v_rm      public.switchboard_run_requests;
  v_left_cls boolean;
  v_left_file boolean;
  v_want    text[];
  v_codes   text[];
  -- The checks a data operation's write needs, each passed and not voided (the pre-check and rehearsal, spec 3.2 a).
  c_write_checks constant text[] := array['count', 'login', 'automation', 'backup', 'rehearsal'];
begin
  if v_user is null then
    raise exception 'switchboard_consume_run_link: no signed-in user.' using errcode = '28000';
  end if;
  -- 7b.1 (contract 7): check_results asks the desktop to check a finished logic run's results. s8: deploy_count is a
  -- logic data operation's first request (deploy, the code checks, the count); its Approve is the second, Start.
  if p_mode is null or p_mode not in ('approve', 'rerun', 'deploy_count', 'check_results') then
    raise exception 'switchboard_consume_run_link: p_mode is approve, rerun, deploy_count or check_results.' using errcode = '22023';
  end if;
  -- Locks in the same order as switchboard_correct_run_request (the request, then its links), so the two never
  -- deadlock: of two clicks at once, the second waits and then sees the first one's use.
  select request_id into v_req from public.switchboard_run_links
   where token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex') and user_id = v_user;
  if v_req is null then
    raise exception 'switchboard_consume_run_link: no such link.' using errcode = 'P0002';
  end if;
  select * into v_row from public.switchboard_run_requests where id = v_req for update;
  select * into v_link from public.switchboard_run_links
   where token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex') and user_id = v_user
   for update;
  if v_link.voided_at is not null then
    raise exception 'switchboard_consume_run_link: this link was voided (%). Nothing was approved.', v_link.void_reason using errcode = '55000';
  end if;
  if v_link.review_id is not null then
    raise exception 'switchboard_consume_run_link: a code review link approves no run.' using errcode = '55000';
  end if;
  if v_row.version <> v_link.request_version then
    raise exception 'switchboard_consume_run_link: the request was corrected since this link was issued. Nothing was approved.' using errcode = '55000';
  end if;
  if p_fingerprint is distinct from public.switchboard_fingerprint(v_row.request || jsonb_build_object('version', v_row.version)) then
    raise exception 'switchboard_consume_run_link: the page you approved is not the current request; reload it. Nothing was approved.' using errcode = '55000';
  end if;

  -- The checks, against now: 24 hours from the oldest evidence still in use. An undo has none (Alex, s6).
  select min((e->>'passed_at')::timestamptz) + interval '24 hours',
         coalesce(bool_or((e->>'passed_at')::timestamptz > now()), false)
    into v_until, v_future
    from jsonb_array_elements(v_row.evidence) e
   where e ? 'passed_at' and coalesce((e->>'voided')::boolean, false) = false;
  v_expired := v_row.page <> 'undo' and v_until is not null and v_until <= now();
  v_logic := (v_row.request->'operation'->>'kind') = 'logic';
  v_commit := v_row.request->'operation'->'class'->>'commit';
  -- 261 (O32, O39): a logic run's write also needs its sandbox tests and its code review.
  select coalesce(array_agg(c), '{}') into v_missing
    from unnest(c_write_checks || case when v_logic then array['tests', 'code_review'] else array[]::text[] end) c
   where not exists (select 1 from jsonb_array_elements(v_row.evidence) e
                      where e->>'check' = c and e ? 'passed_at' and coalesce((e->>'voided')::boolean, false) = false);

  -- The newest action for this link, and whether it never started (4.5): such a link counts as unused for the rerun
  -- (Alex, s6b). 7b.1: never a Check results or (s8) a Deploy and count action, which run beside the write.
  select * into v_newest from public.switchboard_actions
   where user_id = v_user and kind = 'sf_run' and payload->>'link_id' = v_link.id::text
     and coalesce(payload->>'phase', '') not in ('check_results', 'deploy_count')
   order by created_at desc, id desc limit 1;
  if v_newest.id is not null then
    select r.failure_reason into v_reason from public.switchboard_runs r
     where r.action_id = v_newest.id order by r.started_at desc limit 1;
    v_stuck := coalesce(v_reason = 'expired_not_picked_up', false)
               or (v_newest.status = 'consumed' and v_newest.picked_up_at is null
                   and v_newest.created_at < now() - interval '15 minutes');
  end if;

  -- s12: a correction page's Approve runs its reruns, not the write, so for a write (base page dataop or undo) it is
  -- recorded like a rerun: the link stays unused, and approves the write once the reruns pass and the request is back
  -- on its base page. A pre-check's correction has no write to come: its Approve spends the link, as in 250.
  v_as_rerun := p_mode = 'rerun' or (p_mode = 'approve' and v_row.page = 'correction' and v_row.base_page in ('dataop', 'undo'));

  if v_future then
    raise exception 'switchboard_consume_run_link: a check is dated in the future; the evidence is wrong. Nothing was approved.' using errcode = '55000';
  end if;
  -- 7b.1 s8: Deploy and count passes Approve's gates (an unused link, the checks in date and in use, the reviewed
  -- class), with no count.
  if p_mode in ('approve', 'deploy_count') then
    if v_link.used_at is not null then
      raise exception 'switchboard_consume_run_link: this link has already been used.' using errcode = '55000';
    end if;
    -- 7b.1 s8b (review of hub m4): once a removal page removed this logic run's class (or found it already gone),
    -- neither Start (its class is gone) nor another Deploy and count (the removal would still read as done, so a
    -- redeployed class could never be removed) runs on this request; a new logic request does.
    if v_row.page = 'dataop' and v_logic
       and exists (select 1 from public.switchboard_run_requests x
                    where x.user_id = v_user and x.base_page = 'remove_temp_code'
                      and (x.request->'removal_of'->>'request_id') = v_row.id::text
                      and ((jsonb_typeof(x.outcome->'remove'->'removed') = 'array' and ((x.outcome->'remove'->'removed') ? (v_row.request->'operation'->'class'->>'name')))
                           or (jsonb_typeof(x.outcome->'remove'->'already_gone') = 'array' and ((x.outcome->'remove'->'already_gone') ? (v_row.request->'operation'->'class'->>'name'))))) then
      raise exception 'switchboard_consume_run_link: a removal page already removed this logic run''s class; queue a new logic request. Nothing was approved.' using errcode = '55000';
    end if;
    if p_mode = 'deploy_count' then
      if v_row.page <> 'dataop' or not v_logic then
        raise exception 'switchboard_consume_run_link: Deploy and count is only for a logic data operation. Nothing was approved.' using errcode = '55000';
      end if;
      -- One at a time: a Deploy and count approved and unfinished (picked up, or within its 15 minutes) waits.
      select a.id into v_other from public.switchboard_actions a
       where a.user_id = v_user and a.kind = 'sf_run' and a.payload->>'link_id' = v_link.id::text
         and a.payload->>'phase' = 'deploy_count'
         and a.status = 'consumed' and (a.picked_up_at is not null or a.created_at >= now() - interval '15 minutes')
       limit 1;
      if v_other is not null then
        raise exception 'switchboard_consume_run_link: Deploy and count is already running (action %); a second one waits for it. Nothing was approved.', v_other
          using errcode = '55000';
      end if;
    elsif v_row.page = 'dataop' and v_logic and not (v_row.simulation and not v_row.pretend) then
      -- Start: only once this link's newest Deploy and count passed (contract 7): pass true, each of the three code
      -- checks reported and passed and none failed, and the count it found the request's. A plain simulation records no
      -- run, so it has none to show.
      if not exists (select 1 from public.switchboard_runs r
                      where r.action_id = (select a.id from public.switchboard_actions a
                                            where a.user_id = v_user and a.kind = 'sf_run' and a.payload->>'link_id' = v_link.id::text
                                              and a.payload->>'phase' = 'deploy_count'
                                            order by a.created_at desc, a.id desc limit 1)
                        and (r.result->'pass') = 'true'::jsonb
                        and (r.result->'deploy_count'->'count') = to_jsonb(v_row.total_count)
                        and (select count(distinct c->>'check') from jsonb_array_elements(case when jsonb_typeof(r.result->'deploy_count'->'checks') = 'array'
                                                                                               then r.result->'deploy_count'->'checks' else '[]'::jsonb end) c
                              where c->>'check' in ('on_github', 'class', 'meta_xml') and (c->'pass') = 'true'::jsonb) = 3
                        and not exists (select 1 from jsonb_array_elements(case when jsonb_typeof(r.result->'deploy_count'->'checks') = 'array'
                                                                                 then r.result->'deploy_count'->'checks' else '[]'::jsonb end) c
                                         where (c->'pass') is distinct from 'true'::jsonb)) then
        raise exception 'switchboard_consume_run_link: Start needs a passed Deploy and count first (every code check passed, and the count it found the request''s). Nothing was approved.' using errcode = '55000';
      end if;
    end if;
    -- A request version is approved once, whichever of its links is clicked.
    if exists (select 1 from public.switchboard_run_links
                where request_id = v_row.id and request_version = v_row.version and id <> v_link.id
                  and review_id is null and used_at is not null) then
      raise exception 'switchboard_consume_run_link: this request was already approved through another link.' using errcode = '55000';
    end if;
    if v_expired then
      raise exception 'switchboard_consume_run_link: the checks expired at %; run the pre-check and rehearsal again. Nothing was approved.', v_until
        using errcode = '55000';
    end if;
    -- s12: a correction's reruns, approved and unfinished, wait; a second Approve is refused until they finish.
    if v_as_rerun and v_link.rerun_action_id is not null
       and exists (select 1 from public.switchboard_actions
                    where id = v_link.rerun_action_id and status = 'consumed'
                      and (picked_up_at is not null or created_at >= now() - interval '15 minutes')) then
      raise exception 'switchboard_consume_run_link: the corrected checks were already approved at %; they are still running.', v_link.rerun_at
        using errcode = '55000';
    end if;
    -- A write needs every check its pre-check makes, each passed and in use (a correction page approves its reruns,
    -- not the write; its request returns to its base page once they pass).
    if v_row.page = 'dataop' and (v_until is null or cardinality(v_missing) > 0) then
      raise exception 'switchboard_consume_run_link: not every check has passed (missing %); a data operation needs its pre-check. Nothing was approved.',
        array_to_string(v_missing, ', ') using errcode = '55000';
    end if;
    if v_row.page = 'undo' and v_row.request->'operation'->>'kind' = 'delete'
       and coalesce((v_row.request->'undo_of'->>'deadline')::timestamptz <= now(), true) then
      raise exception 'switchboard_consume_run_link: the undo deadline has passed (%). No undo is offered.', coalesce(v_row.request->'undo_of'->>'deadline_reason', 'no deadline')
        using errcode = '55000';
    end if;
    if p_mode = 'approve' and v_row.page in ('dataop', 'undo', 'delete_test_data') and p_count is distinct from v_row.total_count then
      raise exception 'switchboard_consume_run_link: the count approved (%) is not the request''s count (%). Nothing was approved.', p_count, v_row.total_count
        using errcode = '55000';
    end if;
    -- s35 (O24, 17.2): a delete page approves only while its one org is a sandbox target and the pre-check's kept sets
    -- not yet deleted are exactly the ones it was queued for, their sum its count. The pre-check is locked after this
    -- request and its link, as the outcome locks it; nothing locks a pre-check and then a delete page.
    if v_row.page = 'delete_test_data' then
      if (case when jsonb_typeof(v_row.request->'orgs') = 'array' then jsonb_array_length(v_row.request->'orgs') else 0 end) <> 1
         or (v_row.request->'orgs'->0->>'org_type') is distinct from 'sandbox'
         or (v_row.request->'orgs'->0->>'role') is distinct from 'target' then
        raise exception 'switchboard_consume_run_link: a delete page runs on one sandbox only, and this one names another org. Nothing was approved.' using errcode = '55000';
      end if;
      select * into v_tp from public.switchboard_run_requests
       where id = (v_row.request->'test_data_of'->>'request_id')::uuid and user_id = v_user for update;
      select coalesce(sum((e->>'count')::bigint), 0)::bigint,
             coalesce(array_agg((e->>'run_id')::uuid order by (e->>'run_id')::uuid), '{}'::uuid[]),
             coalesce(bool_and(coalesce((e->>'sandbox') = (v_row.request->'orgs'->0->>'alias'), false)), true)
        into v_sum, v_ids, v_sbok
        from jsonb_array_elements(case when jsonb_typeof(v_tp.kept_test_records) = 'array' then v_tp.kept_test_records else '[]'::jsonb end) e
       where (e->>'deleted_by') is null;
      if v_ids is distinct from (select coalesce(array_agg(x order by x), '{}'::uuid[]) from unnest(v_row.test_run_ids) x)
         or v_sum is distinct from v_row.total_count::bigint then
        raise exception 'switchboard_consume_run_link: the kept TEST records changed since this delete page was queued (% now, % on the page); queue a new delete page. Nothing was approved.', v_sum, v_row.total_count
          using errcode = '55000';
      end if;
      if not v_sbok then
        raise exception 'switchboard_consume_run_link: the TEST records were kept in another sandbox than this page''s org. Nothing was approved.' using errcode = '55000';
      end if;
    end if;
    -- Code: the data operation runs only the commit that was rehearsed and reviewed (part 5 "Code changed").
    -- The rehearsal is proved by its evidence carrying the commit, never by the chat's code.rehearsed_at.
    if v_row.page = 'dataop' and v_row.request ? 'code' then
      if not exists (select 1 from jsonb_array_elements(v_row.evidence) e
                      where e->>'check' = 'rehearsal' and coalesce((e->>'voided')::boolean, false) = false
                        and e->>'commit' = v_row.request->'code'->>'commit')
         or not exists (select 1 from public.switchboard_code_reviews
                         where request_id = v_row.id and status = 'reviewed' and commit = v_row.request->'code'->>'commit') then
        raise exception 'switchboard_consume_run_link: the code at % was not both rehearsed and reviewed. Nothing was approved.', v_row.request->'code'->>'commit'
          using errcode = '55000';
      end if;
    end if;
    -- 261 (17.16 item 5): a logic data operation runs only the reviewed commit of its class: the rehearsal, the tests and
    -- the code review in use are at operation.class.commit, every other check in use that carries a commit is too, and
    -- the review is still reviewed.
    if v_row.page = 'dataop' and v_logic then
      if exists (select 1 from jsonb_array_elements(v_row.evidence) e
                  where coalesce((e->>'voided')::boolean, false) = false and (e ? 'commit') and (e->>'commit') is distinct from v_commit)
         -- (cold review) the rehearsal, the sandbox tests and the code review each in use at that commit, never without one.
         or exists (select 1 from unnest(array['rehearsal', 'tests', 'code_review']) k
                     where not exists (select 1 from jsonb_array_elements(v_row.evidence) e
                                        where (e->>'check') = k and coalesce((e->>'voided')::boolean, false) = false and (e->>'commit') = v_commit))
         or not exists (select 1 from public.switchboard_code_reviews cr
                         where cr.id::text = (v_row.request->'code_review'->>'review_id') and cr.user_id = v_user
                           and cr.status = 'reviewed' and cr.commit = v_commit
                           -- 7b.1 s9: with the full commit and the helper's diff (either order of the two files).
                           and (not (to_jsonb(cr) ? 'commit_full')
                                or (to_jsonb(cr)->>'commit_full' is not null and jsonb_typeof(to_jsonb(cr)->'diff') = 'object'))) then
        raise exception 'switchboard_consume_run_link: the logic run''s class at % was not both rehearsed and reviewed, or its code review is no longer reviewed. Nothing was approved.', v_commit
          using errcode = '55000';
      end if;
    end if;
    -- 261 (17.16 item 2): a removal page approves only while what its logic run left is still what it removes (an
    -- earlier removal page may have run since it was queued), and no other removal page for that run is running. A
    -- backstop under the same project: the project lock below refuses it first.
    if v_row.page = 'remove_temp_code' then
      if (case when jsonb_typeof(v_row.request->'orgs') = 'array' then jsonb_array_length(v_row.request->'orgs') else 0 end) <> 1
         or (v_row.request->'orgs'->0->>'org_type') is distinct from 'production'
         or (v_row.request->'orgs'->0->>'role') is distinct from 'target' then
        raise exception 'switchboard_consume_run_link: a removal page runs on one production org only, and this one names another org. Nothing was approved.' using errcode = '55000';
      end if;
      select * into v_rm from public.switchboard_run_requests
       where id = (v_row.request->'removal_of'->>'request_id')::uuid and user_id = v_user for update;
      select ((d.outcome_run_id is not null
               and (coalesce(jsonb_typeof(d.outcome->'class_kept') = 'object', false)
                    or (coalesce((d.outcome ? 'job'), false)
                      -- 7b.1 s8 (contract 7): Start leaves the class for its job ({id, started_at}) until Check results.
                      and (coalesce((d.request->'temp_code'->'delete_after') = 'false'::jsonb, false) or jsonb_typeof(d.outcome->'job'->'id') = 'string'))))
               -- 7b.1 s8b (hub m4): a Deploy and count that deployed the class, with no outcome recorded yet.
               or public.switchboard_deploy_count_deployed(d.id))
           -- 7b.1 s8: a passed Check results that removed the class and its test marks it gone.
           and not public.switchboard_check_results_gone(d.id, 'class')
             and not exists (select 1 from public.switchboard_run_requests x
                              where x.user_id = d.user_id and x.base_page = 'remove_temp_code'
                                and (x.request->'removal_of'->>'request_id') = d.id::text
                                and ((jsonb_typeof(x.outcome->'remove'->'removed') = 'array' and ((x.outcome->'remove'->'removed') ? (d.request->'operation'->'class'->>'name')))
                                     -- 263: or found already gone by an earlier removal page.
                                     or (jsonb_typeof(x.outcome->'remove'->'already_gone') = 'array' and ((x.outcome->'remove'->'already_gone') ? (d.request->'operation'->'class'->>'name'))))),
             d.outcome_run_id is not null and coalesce((d.outcome->>'id_file') = 'left', false)
           and not public.switchboard_check_results_gone(d.id, 'id_file')
             and not exists (select 1 from public.switchboard_run_requests x
                              where x.user_id = d.user_id and x.base_page = 'remove_temp_code'
                                and (x.request->'removal_of'->>'request_id') = d.id::text
                                and ((x.outcome->'remove'->>'id_file') = 'deleted'
                                     -- 263: or the Id file found already gone (its name in already_gone).
                                     or exists (select 1 from jsonb_array_elements_text(case when jsonb_typeof(x.outcome->'remove'->'already_gone') = 'array' then x.outcome->'remove'->'already_gone' else '[]'::jsonb end) g
                                                 where g like 'dataop-ids:%')))
        into v_left_cls, v_left_file
        from public.switchboard_run_requests d where d.id = (v_row.request->'removal_of'->>'request_id')::uuid;
      v_want := case when v_left_cls and v_left_file then array['find_kept_class', 'validate_removal', 'type_count', 'remove_class', 'delete_id_file', 'confirm_gone', 'save_results']
                     when v_left_cls then array['find_kept_class', 'validate_removal', 'type_count', 'remove_class', 'confirm_gone', 'save_results']
                     when v_left_file then array['find_kept_class', 'type_count', 'delete_id_file', 'confirm_gone', 'save_results'] end;
      select array_remove(coalesce(array_agg(s->>'code'), '{}'), null) into v_codes
        from jsonb_array_elements(case when jsonb_typeof(v_row.request->'steps') = 'array' then v_row.request->'steps' else '[]'::jsonb end) s;
      if v_want is null or v_codes is distinct from v_want then
        raise exception 'switchboard_consume_run_link: what the logic run left in production changed since this removal page was queued; queue a new removal page. Nothing was approved.'
          using errcode = '55000';
      end if;
      select r.id into v_other
        from public.switchboard_run_requests r
        join public.switchboard_run_links l on l.request_id = r.id
        join public.switchboard_actions a on a.id = l.action_id
       where r.user_id = v_user and r.id <> v_row.id and r.base_page = 'remove_temp_code'
         and (r.request->'removal_of'->>'request_id') = (v_row.request->'removal_of'->>'request_id')
         and a.status = 'consumed' and (a.picked_up_at is not null or a.created_at >= now() - interval '15 minutes')
       limit 1;
      if v_other is not null then
        raise exception 'switchboard_consume_run_link: another removal page (request %) is removing this logic run''s code now. Nothing was approved.', v_other
          using errcode = '55000';
      end if;
    end if;
  elsif p_mode = 'check_results' then
    -- 7b.1 (contract 7): Check results, on a logic data operation whose approved run ended with its batch job: this
    -- link approved that run, and the request's recorded outcome is that run's, with a job. It changes no record, so
    -- neither the checks' expiry nor the count applies; it reads the job, the read-back, the class and the Id file.
    if v_row.page <> 'dataop' or not v_logic then
      raise exception 'switchboard_consume_run_link: Check results is only for a logic data operation. Nothing was approved.' using errcode = '55000';
    end if;
    if v_link.used_at is null or v_link.action_id is null then
      raise exception 'switchboard_consume_run_link: this link''s run was never approved, so there are no results to check. Nothing was approved.' using errcode = '55000';
    end if;
    if v_row.outcome_run_id is null
       or not exists (select 1 from public.switchboard_runs r where r.id = v_row.outcome_run_id and r.action_id = v_link.action_id)
       -- 7b.1 s8 (contract 7): the job Start recorded, {id, started_at}; Check results reads it by its Id.
       or jsonb_typeof(v_row.outcome->'job') is distinct from 'object'
       or jsonb_typeof(v_row.outcome->'job'->'id') is distinct from 'string' then
      raise exception 'switchboard_consume_run_link: the logic run has no recorded outcome with its batch job; check results once it has ended. Nothing was approved.' using errcode = '55000';
    end if;
    -- One at a time: a Check results approved and unfinished (picked up, or within its 15 minutes) waits.
    select a.id into v_other from public.switchboard_actions a
     where a.user_id = v_user and a.kind = 'sf_run' and a.payload->>'link_id' = v_link.id::text
       and a.payload->>'phase' = 'check_results'
       and a.status = 'consumed' and (a.picked_up_at is not null or a.created_at >= now() - interval '15 minutes')
     limit 1;
    if v_other is not null then
      raise exception 'switchboard_consume_run_link: Check results is already running (action %); a second one waits for it. Nothing was approved.', v_other
        using errcode = '55000';
    end if;
    -- Once a Check results run has passed, there is nothing left to check.
    if exists (select 1 from public.switchboard_actions a
                 join public.switchboard_runs r on r.action_id = a.id
                where a.user_id = v_user and a.kind = 'sf_run' and a.payload->>'link_id' = v_link.id::text
                  and a.payload->>'phase' = 'check_results'
                  and (r.result->'pass') = 'true'::jsonb) then
      raise exception 'switchboard_consume_run_link: the results were already checked, and passed. Nothing was approved.' using errcode = '55000';
    end if;
  else
    -- s9 (contract 8): /rerun refuses a logic run (the page already does, D10); its checks are rerun by a new pre-check.
    if v_row.base_page = 'dataop' and v_logic then
      raise exception 'switchboard_consume_run_link: a logic run''s checks are not run again by /rerun; ask Claude to queue a new pre-check. Nothing was approved.'
        using errcode = '55000';
    end if;
    if not v_expired then
      raise exception 'switchboard_consume_run_link: the checks have not expired; there is nothing to run again.' using errcode = '55000';
    end if;
    -- A rerun waits while its action is approved and not yet finished: picked up, or within its 15 minutes. One that
    -- finished (passed, failed) or never started leaves the way open for another.
    if v_link.rerun_action_id is not null
       and exists (select 1 from public.switchboard_actions
                    where id = v_link.rerun_action_id and status = 'consumed'
                      and (picked_up_at is not null or created_at >= now() - interval '15 minutes')) then
      raise exception 'switchboard_consume_run_link: the pre-check and rehearsal were already asked for again at %; a second one waits for it.', v_link.rerun_at
        using errcode = '55000';
    end if;
    if v_link.used_at is not null and not v_stuck then
      raise exception 'switchboard_consume_run_link: this link has already been used.' using errcode = '55000';
    end if;
  end if;

  -- The desktop answered at the click (Q9): the panel and the helper both running.
  if jsonb_typeof(p_desktop) is distinct from 'object' or p_desktop->>'answer' is distinct from 'running'
     or p_desktop->'panel' is distinct from 'true'::jsonb or p_desktop->'helper' is distinct from 'true'::jsonb then
    raise exception 'switchboard_consume_run_link: the desktop is not ready (panel and helper running). Nothing was approved.' using errcode = '55000';
  end if;

  -- One path per project (Q10), by a read: no live link of today's kind and no run live for the project. The same
  -- lock as switchboard_issue_link (227), so two approvals (or an approval and an issue) for one project take turns.
  -- Only this link's own stuck action is left out.
  perform pg_advisory_xact_lock(hashtextextended('switchboard_issue_link:' || v_user::text || ':' || v_row.project_code, 0));
  select a.id into v_live from public.switchboard_actions a
   where a.user_id = v_user and a.project_code = v_row.project_code
     and not (v_stuck and a.id = v_newest.id)
     and ((a.link_hash is not null and a.link_used_at is null and a.link_expires_at > now())
          or (a.status = 'consumed'
              and (a.picked_up_at is not null or coalesce(a.link_used_at, a.created_at) >= now() - interval '15 minutes')))
   limit 1;
  if v_live is not null then
    raise exception 'switchboard_consume_run_link: action % is live for %; one at a time per project. Nothing was approved.', v_live, v_row.project_code
      using errcode = '55000';
  end if;

  -- s12b: a pre-check's copied checks (still in use here) back one approved write. Under the project lock above, and
  -- copies stay within one project, so two such approvals take turns. This request itself counts too: a used link of
  -- an earlier version means its write already ran on these checks (a later correction kept them in use).
  if p_mode = 'approve' and not v_as_rerun and v_row.page = 'dataop' then
    select r.id into v_other
      from jsonb_array_elements(v_row.evidence) e, public.switchboard_run_requests r
     where e ? 'copied_from' and coalesce((e->>'voided')::boolean, false) = false
       and r.user_id = v_user
       and r.evidence @> jsonb_build_array(jsonb_build_object('copied_from', e->>'copied_from'))
       and exists (select 1 from public.switchboard_run_links l where l.request_id = r.id and l.review_id is null and l.used_at is not null)
     limit 1;
    if v_other is not null then
      raise exception 'switchboard_consume_run_link: this pre-check''s checks already backed an approved data operation (request %); run a new pre-check. Nothing was approved.', v_other
        using errcode = '55000';
    end if;
  end if;
  -- s35 (O24): a second delete page for the same pre-check waits while another is approved and unfinished. A backstop:
  -- both are in the pre-check's project, so the project lock above refuses it first.
  if p_mode = 'approve' and v_row.page = 'delete_test_data' then
    select r.id into v_other
      from public.switchboard_run_requests r
      join public.switchboard_run_links l on l.request_id = r.id
      join public.switchboard_actions a on a.id = l.action_id
     where r.user_id = v_user and r.id <> v_row.id and r.base_page = 'delete_test_data'
       and (r.request->'test_data_of'->>'request_id') = (v_row.request->'test_data_of'->>'request_id')
       and a.status = 'consumed' and (a.picked_up_at is not null or a.created_at >= now() - interval '15 minutes')
     limit 1;
    if v_other is not null then
      raise exception 'switchboard_consume_run_link: another delete page (request %) is deleting these TEST records now. Nothing was approved.', v_other
        using errcode = '55000';
    end if;
  end if;

  -- s26: a pretend request goes on below, as a real one does: its sf_run carries pretend, and the helper makes its data up.
  if v_row.simulation and not v_row.pretend then
    -- Q7: accepted, the link is spent, but no helper action and no run: the real logs never see a simulation. A
    -- simulation's Approve always spends its link (as 250), a correction's too: no evidence ever comes back for it.
    -- 7b.1: a simulation's Check results (s8: and Deploy and count) changes only the desktop answer.
    update public.switchboard_run_links
       set used_at = case when p_mode = 'approve' then now() else used_at end,
           rerun_at = case when v_as_rerun then now() else rerun_at end,
           desktop = p_desktop
     where id = v_link.id;
    return jsonb_build_object('consumed', true, 'simulated', true, 'link_id', v_link.id, 'mode', p_mode, 'action_id', null,
                              'as_rerun', v_as_rerun);
  end if;

  -- A rerun on a link whose run never started: fail its stale action first (consumed -> failed), as the pickup would.
  -- Only if still consumed and unpicked: a pickup failing it at the same moment leaves one failed run, not two.
  -- s26: a pretend action's expired run is mode pretend.
  if v_as_rerun and v_stuck and v_newest.status = 'consumed' then
    update public.switchboard_actions set status = 'failed'
     where id = v_newest.id and status = 'consumed' and picked_up_at is null;
    get diagnostics v_failed = row_count;
    if v_failed = 1 then
      insert into public.switchboard_runs (user_id, action_id, mode, summary, result, failure_reason, finished_at)
      values (v_user, v_newest.id, case when coalesce(v_newest.payload->'pretend' = 'true'::jsonb, false) then 'pretend' else 'real' end,
              'expired: approved over 15 minutes ago and never picked up, never run',
              jsonb_build_object('ok', false, 'expired', true, 'reason', 'expired_not_picked_up'), 'expired_not_picked_up', now());
    end if;
  end if;

  -- The approval: an sf_run, consumed at insert by the guard (248), carrying only the link id, and (s26) pretend: true
  -- for a pretend request. 7b.1: a Check results action also carries phase check_results; s8: a Deploy and count
  -- action, phase deploy_count.
  insert into public.switchboard_actions (user_id, kind, project_code, payload, headline, created_by)
  values (v_user, 'sf_run', v_row.project_code,
          jsonb_build_object('link_id', v_link.id::text)
            || case when p_mode in ('check_results', 'deploy_count') then jsonb_build_object('phase', p_mode) else '{}'::jsonb end
            || case when v_row.pretend then jsonb_build_object('pretend', true) else '{}'::jsonb end,
          left(case p_mode when 'check_results' then 'Check results: ' when 'deploy_count' then 'Deploy and count: ' else '' end
               || coalesce(nullif(btrim(v_row.request->>'headline'), ''), 'Run page ' || v_row.page), 300), 'claude')
  returning id into v_action;
  if p_mode in ('check_results', 'deploy_count') then
    -- 7b.1: the link stays as it is (used by the write, or s8 unused until Start); only the desktop answer is kept.
    update public.switchboard_run_links set desktop = p_desktop where id = v_link.id;
  else
    -- A rerun on a link whose approval never started makes the link unused again (s6b), so once the rerun passes the
    -- same link approves the data operation. A correction page's Approve (s12) is recorded the same way.
    update public.switchboard_run_links
       set used_at         = case when p_mode = 'approve' and not v_as_rerun then now() when v_stuck then null else used_at end,
           action_id       = case when p_mode = 'approve' and not v_as_rerun then v_action else action_id end,
           rerun_at        = case when v_as_rerun then now() else rerun_at end,
           rerun_action_id = case when v_as_rerun then v_action else rerun_action_id end,
           desktop         = p_desktop
     where id = v_link.id;
  end if;
  -- s26: a pretend run is still a simulation (its lines start SIMULATION); pretend says it has an action.
  return jsonb_build_object('consumed', true, 'simulated', v_row.simulation, 'pretend', v_row.pretend, 'link_id', v_link.id,
                            'mode', p_mode, 'action_id', v_action, 'as_rerun', v_as_rerun);
end;
$$;
revoke all on function public.switchboard_consume_run_link(text, text, jsonb, integer, text) from public, anon;
grant execute on function public.switchboard_consume_run_link(text, text, jsonb, integer, text) to authenticated;

-- ============================================================================
-- 6. switchboard_retry_run: 263's, with p_count (option B, contract 6). Its arguments change, so drop and create.
-- ============================================================================
drop function public.switchboard_retry_run(text, text, jsonb);
create function public.switchboard_retry_run(p_token text, p_fingerprint text, p_desktop jsonb, p_count integer default null)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user    uuid := auth.uid();
  v_link    public.switchboard_run_links;
  v_row     public.switchboard_run_requests;
  v_until   timestamptz;
  v_newest  public.switchboard_actions;
  v_reason  text;
  v_live    uuid;
  v_action  uuid;
  v_req     uuid;
  v_failed  integer;
  v_tp      public.switchboard_run_requests;
  v_sum     bigint;
  v_ids     uuid[];
  v_sbok    boolean;
  v_other   uuid;
  -- 261: the removal page.
  v_rm      public.switchboard_run_requests;
  v_left_cls boolean;
  v_left_file boolean;
  v_want    text[];
  v_codes   text[];
  -- 7b.1 (contract 6, option B): the fresh count a stop before the write reported, when the page may take it, and
  -- consume's write gates, which a resend at a count passes again (it starts a new write).
  v_fresh   integer;
  v_logic   boolean;
  v_commit  text;
  v_missing text[];
  c_write_checks constant text[] := array['count', 'login', 'automation', 'backup', 'rehearsal'];
begin
  if v_user is null then
    raise exception 'switchboard_retry_run: no signed-in user.' using errcode = '28000';
  end if;
  -- The request, then the link, as in consume and correct.
  select request_id into v_req from public.switchboard_run_links
   where token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex') and user_id = v_user;
  if v_req is null then
    raise exception 'switchboard_retry_run: no such link.' using errcode = 'P0002';
  end if;
  select * into v_row from public.switchboard_run_requests where id = v_req for update;
  select * into v_link from public.switchboard_run_links
   where token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex') and user_id = v_user
   for update;
  if v_link.voided_at is not null then
    raise exception 'switchboard_retry_run: this link was voided (%).', v_link.void_reason using errcode = '55000';
  end if;
  if v_row.version <> v_link.request_version
     or p_fingerprint is distinct from public.switchboard_fingerprint(v_row.request || jsonb_build_object('version', v_row.version)) then
    raise exception 'switchboard_retry_run: the request changed since it was approved; nothing was resent.' using errcode = '55000';
  end if;
  select min((e->>'passed_at')::timestamptz) + interval '24 hours' into v_until
    from jsonb_array_elements(v_row.evidence) e
   where e ? 'passed_at' and coalesce((e->>'voided')::boolean, false) = false;
  if v_row.page <> 'undo' and v_until is not null and v_until <= now() then
    raise exception 'switchboard_retry_run: the checks expired at %; run the pre-check and rehearsal again instead.', v_until using errcode = '55000';
  end if;
  -- s35 (O24, 17.2): a resend of a delete page re-checks what consume checked at the Approve: once its run is past
  -- its 15 minutes the project is free, so the pre-check may have run again and kept more, or another page deleted.
  if v_row.page = 'delete_test_data' then
    if (case when jsonb_typeof(v_row.request->'orgs') = 'array' then jsonb_array_length(v_row.request->'orgs') else 0 end) <> 1
       or (v_row.request->'orgs'->0->>'org_type') is distinct from 'sandbox'
       or (v_row.request->'orgs'->0->>'role') is distinct from 'target' then
      raise exception 'switchboard_retry_run: a delete page runs on one sandbox only, and this one names another org. Nothing was resent.' using errcode = '55000';
    end if;
    select * into v_tp from public.switchboard_run_requests
     where id = (v_row.request->'test_data_of'->>'request_id')::uuid and user_id = v_user for update;
    select coalesce(sum((e->>'count')::bigint), 0)::bigint,
           coalesce(array_agg((e->>'run_id')::uuid order by (e->>'run_id')::uuid), '{}'::uuid[]),
           coalesce(bool_and(coalesce((e->>'sandbox') = (v_row.request->'orgs'->0->>'alias'), false)), true)
      into v_sum, v_ids, v_sbok
      from jsonb_array_elements(case when jsonb_typeof(v_tp.kept_test_records) = 'array' then v_tp.kept_test_records else '[]'::jsonb end) e
     where (e->>'deleted_by') is null;
    if v_ids is distinct from (select coalesce(array_agg(x order by x), '{}'::uuid[]) from unnest(v_row.test_run_ids) x)
       or v_sum is distinct from v_row.total_count::bigint then
      raise exception 'switchboard_retry_run: the kept TEST records changed since this delete page was queued (% now, % on the page); queue a new delete page. Nothing was resent.', v_sum, v_row.total_count
        using errcode = '55000';
    end if;
    if not v_sbok then
      raise exception 'switchboard_retry_run: the TEST records were kept in another sandbox than this page''s org. Nothing was resent.' using errcode = '55000';
    end if;
  end if;
  -- 261 (17.16 item 2): a resend of a removal page re-checks what consume checked at the Approve: once its run is past
  -- its 15 minutes the project is free, so another removal page may have run since.
  if v_row.page = 'remove_temp_code' then
    select * into v_rm from public.switchboard_run_requests
     where id = (v_row.request->'removal_of'->>'request_id')::uuid and user_id = v_user for update;
    select ((d.outcome_run_id is not null
             and (coalesce(jsonb_typeof(d.outcome->'class_kept') = 'object', false)
                  or (coalesce((d.outcome ? 'job'), false)
                      -- 7b.1 s8 (contract 7): Start leaves the class for its job ({id, started_at}) until Check results.
                      and (coalesce((d.request->'temp_code'->'delete_after') = 'false'::jsonb, false) or jsonb_typeof(d.outcome->'job'->'id') = 'string'))))
             -- 7b.1 s8b (hub m4): a Deploy and count that deployed the class, with no outcome recorded yet.
             or public.switchboard_deploy_count_deployed(d.id))
           -- 7b.1 s8: a passed Check results that removed the class and its test marks it gone.
           and not public.switchboard_check_results_gone(d.id, 'class')
           and not exists (select 1 from public.switchboard_run_requests x
                            where x.user_id = d.user_id and x.base_page = 'remove_temp_code'
                              and (x.request->'removal_of'->>'request_id') = d.id::text
                              and ((jsonb_typeof(x.outcome->'remove'->'removed') = 'array' and ((x.outcome->'remove'->'removed') ? (d.request->'operation'->'class'->>'name')))
                                   -- 263: or found already gone by an earlier removal page.
                                   or (jsonb_typeof(x.outcome->'remove'->'already_gone') = 'array' and ((x.outcome->'remove'->'already_gone') ? (d.request->'operation'->'class'->>'name'))))),
           d.outcome_run_id is not null and coalesce((d.outcome->>'id_file') = 'left', false)
           and not public.switchboard_check_results_gone(d.id, 'id_file')
           and not exists (select 1 from public.switchboard_run_requests x
                            where x.user_id = d.user_id and x.base_page = 'remove_temp_code'
                              and (x.request->'removal_of'->>'request_id') = d.id::text
                              and ((x.outcome->'remove'->>'id_file') = 'deleted'
                                   -- 263: or the Id file found already gone (its name in already_gone).
                                   or exists (select 1 from jsonb_array_elements_text(case when jsonb_typeof(x.outcome->'remove'->'already_gone') = 'array' then x.outcome->'remove'->'already_gone' else '[]'::jsonb end) g
                                               where g like 'dataop-ids:%')))
      into v_left_cls, v_left_file
      from public.switchboard_run_requests d where d.id = (v_row.request->'removal_of'->>'request_id')::uuid;
    v_want := case when v_left_cls and v_left_file then array['find_kept_class', 'validate_removal', 'type_count', 'remove_class', 'delete_id_file', 'confirm_gone', 'save_results']
                   when v_left_cls then array['find_kept_class', 'validate_removal', 'type_count', 'remove_class', 'confirm_gone', 'save_results']
                   when v_left_file then array['find_kept_class', 'type_count', 'delete_id_file', 'confirm_gone', 'save_results'] end;
    select array_remove(coalesce(array_agg(s->>'code'), '{}'), null) into v_codes
      from jsonb_array_elements(case when jsonb_typeof(v_row.request->'steps') = 'array' then v_row.request->'steps' else '[]'::jsonb end) s;
    if v_want is null or v_codes is distinct from v_want then
      raise exception 'switchboard_retry_run: what the logic run left in production changed since this removal page was queued; queue a new removal page. Nothing was resent.'
        using errcode = '55000';
    end if;
  end if;

  -- 7b.1: never a Check results action (consume's p_mode check_results), which runs beside the write; s8: nor a
  -- Deploy and count action (p_mode deploy_count), which runs before it.
  select * into v_newest from public.switchboard_actions
   where user_id = v_user and kind = 'sf_run' and payload->>'link_id' = v_link.id::text
     and coalesce(payload->>'phase', '') not in ('check_results', 'deploy_count')
   order by created_at desc, id desc limit 1;
  if v_newest.id is null then
    raise exception 'switchboard_retry_run: this link was never approved; there is nothing to resend.' using errcode = '55000';
  end if;
  select r.failure_reason into v_reason from public.switchboard_runs r
   where r.action_id = v_newest.id order by r.started_at desc limit 1;
  -- 7b.1 (contract 6, option B): a data operation whose write the link approved stopped before the write: its run
  -- finished, it is the request's recorded outcome, the outcome reports a fresh count (a whole number, with whether
  -- it is inside the tolerance) and nothing was changed (changed and already_changed each 0 or not given). Then Alex
  -- may resend it at the fresh count he typed.
  if v_row.page = 'dataop' and v_link.action_id = v_newest.id
     and v_row.outcome_run_id is not null
     and exists (select 1 from public.switchboard_runs r
                  where r.id = v_row.outcome_run_id and r.action_id = v_newest.id and r.finished_at is not null)
     and jsonb_typeof(v_row.outcome->'stopped') = 'object'
     and jsonb_typeof(v_row.outcome->'stopped'->'fresh') = 'object'
     and jsonb_typeof(v_row.outcome->'stopped'->'fresh'->'count') = 'number'
     and (v_row.outcome->'stopped'->'fresh'->'count')::text ~ '^[0-9]{1,9}$'
     and jsonb_typeof(v_row.outcome->'stopped'->'fresh'->'inside_tolerance') = 'boolean'
     and coalesce(v_row.outcome->'changed', 'null'::jsonb) in ('null'::jsonb, '0'::jsonb)
     and coalesce(v_row.outcome->'stopped'->'already_changed', 'null'::jsonb) in ('null'::jsonb, '0'::jsonb) then
    v_fresh := (v_row.outcome->'stopped'->'fresh'->'count')::text::integer;
  end if;
  if p_count is not null then
    if v_fresh is null then
      raise exception 'switchboard_retry_run: a count is taken only after a data operation stopped before its write and reported a fresh count. Nothing was resent.'
        using errcode = '55000';
    end if;
    if p_count <> v_fresh then
      raise exception 'switchboard_retry_run: the count typed (%) is not the fresh count (%). Nothing was resent.', p_count, v_fresh
        using errcode = '55000';
    end if;
    -- A resend at a count starts a new write, so it passes consume's write gates again (cold review s7b): every check
    -- in use, the code's commit rehearsed and reviewed, and a logic run's class at its reviewed commit.
    v_logic := (v_row.request->'operation'->>'kind') = 'logic';
    v_commit := v_row.request->'operation'->'class'->>'commit';
    select coalesce(array_agg(c), '{}') into v_missing
      from unnest(c_write_checks || case when v_logic then array['tests', 'code_review'] else array[]::text[] end) c
     where not exists (select 1 from jsonb_array_elements(v_row.evidence) e
                        where e->>'check' = c and e ? 'passed_at' and coalesce((e->>'voided')::boolean, false) = false);
    if v_until is null or cardinality(v_missing) > 0 then
      raise exception 'switchboard_retry_run: not every check is in use (missing %); run the pre-check again. Nothing was resent.',
        array_to_string(v_missing, ', ') using errcode = '55000';
    end if;
    if v_row.request ? 'code'
       and (not exists (select 1 from jsonb_array_elements(v_row.evidence) e
                         where e->>'check' = 'rehearsal' and coalesce((e->>'voided')::boolean, false) = false
                           and e->>'commit' = v_row.request->'code'->>'commit')
            or not exists (select 1 from public.switchboard_code_reviews
                            where request_id = v_row.id and status = 'reviewed' and commit = v_row.request->'code'->>'commit')) then
      raise exception 'switchboard_retry_run: the code at % was not both rehearsed and reviewed. Nothing was resent.', v_row.request->'code'->>'commit'
        using errcode = '55000';
    end if;
    if v_logic
       and (exists (select 1 from jsonb_array_elements(v_row.evidence) e
                     where coalesce((e->>'voided')::boolean, false) = false and (e ? 'commit') and (e->>'commit') is distinct from v_commit)
            or exists (select 1 from unnest(array['rehearsal', 'tests', 'code_review']) k
                        where not exists (select 1 from jsonb_array_elements(v_row.evidence) e
                                           where (e->>'check') = k and coalesce((e->>'voided')::boolean, false) = false and (e->>'commit') = v_commit))
            or not exists (select 1 from public.switchboard_code_reviews cr
                            where cr.id::text = (v_row.request->'code_review'->>'review_id') and cr.user_id = v_user
                              and cr.status = 'reviewed' and cr.commit = v_commit
                              -- 7b.1 s9: with the full commit and the helper's diff (either order of the two files).
                              and (not (to_jsonb(cr) ? 'commit_full')
                                   or (to_jsonb(cr)->>'commit_full' is not null and jsonb_typeof(to_jsonb(cr)->'diff') = 'object')))) then
      raise exception 'switchboard_retry_run: the logic run''s class at % was not both rehearsed and reviewed, or its code review is no longer reviewed. Nothing was resent.', v_commit
        using errcode = '55000';
    end if;
  elsif not (coalesce(v_reason = 'expired_not_picked_up', false)
             or (v_newest.status = 'consumed' and v_newest.picked_up_at is null
                 and v_newest.created_at < now() - interval '15 minutes')) then
    raise exception 'switchboard_retry_run: the last approval (%) is not "not started"; only a run that never started is resent.', v_newest.status
      using errcode = '55000';
  end if;
  if jsonb_typeof(p_desktop) is distinct from 'object' or p_desktop->>'answer' is distinct from 'running'
     or p_desktop->'panel' is distinct from 'true'::jsonb or p_desktop->'helper' is distinct from 'true'::jsonb then
    raise exception 'switchboard_retry_run: the desktop is not ready (panel and helper running). Nothing was resent.' using errcode = '55000';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('switchboard_issue_link:' || v_user::text || ':' || v_row.project_code, 0));
  select a.id into v_live from public.switchboard_actions a
   where a.user_id = v_user and a.project_code = v_row.project_code and a.id <> v_newest.id
     and ((a.link_hash is not null and a.link_used_at is null and a.link_expires_at > now())
          or (a.status = 'consumed'
              and (a.picked_up_at is not null or coalesce(a.link_used_at, a.created_at) >= now() - interval '15 minutes')))
   limit 1;
  if v_live is not null then
    raise exception 'switchboard_retry_run: action % is live for %; one at a time per project. Nothing was resent.', v_live, v_row.project_code
      using errcode = '55000';
  end if;
  -- s35 (O24): nor while another delete page for the same pre-check is approved and unfinished (a backstop, as in consume).
  if v_row.page = 'delete_test_data' then
    select r.id into v_other
      from public.switchboard_run_requests r
      join public.switchboard_run_links l on l.request_id = r.id
      join public.switchboard_actions a on a.id = l.action_id
     where r.user_id = v_user and r.id <> v_row.id and r.base_page = 'delete_test_data'
       and (r.request->'test_data_of'->>'request_id') = (v_row.request->'test_data_of'->>'request_id')
       and a.status = 'consumed' and (a.picked_up_at is not null or a.created_at >= now() - interval '15 minutes')
     limit 1;
    if v_other is not null then
      raise exception 'switchboard_retry_run: another delete page (request %) is deleting these TEST records now. Nothing was resent.', v_other
        using errcode = '55000';
    end if;
  end if;

  -- Agreed with the hub (4.5 point 2): the stale action fails in the same step that creates the resend; only if still
  -- consumed and unpicked, so a pickup failing it at the same moment leaves one failed run. s26: a pretend action's
  -- expired run is mode pretend.
  if v_newest.status = 'consumed' then
    update public.switchboard_actions set status = 'failed'
     where id = v_newest.id and status = 'consumed' and picked_up_at is null;
    get diagnostics v_failed = row_count;
    if v_failed = 1 then
      insert into public.switchboard_runs (user_id, action_id, mode, summary, result, failure_reason, finished_at)
      values (v_user, v_newest.id, case when coalesce(v_newest.payload->'pretend' = 'true'::jsonb, false) then 'pretend' else 'real' end,
              'expired: approved over 15 minutes ago and never picked up, never run',
              jsonb_build_object('ok', false, 'expired', true, 'reason', 'expired_not_picked_up'), 'expired_not_picked_up', now());
    end if;
  end if;
  -- The same run, the same payload and so the same fingerprint, the same link id (4.5 point 3). 7b.1: a resend at a
  -- typed count carries it as payload.count, the count the write's own checks now expect.
  insert into public.switchboard_actions (user_id, kind, project_code, payload, headline, created_by)
  values (v_user, 'sf_run', v_newest.project_code,
          v_newest.payload || case when p_count is not null then jsonb_build_object('count', p_count) else '{}'::jsonb end,
          v_newest.headline, 'claude')
  returning id into v_action;
  update public.switchboard_run_links
     set action_id       = case when v_newest.id = v_link.rerun_action_id then action_id else v_action end,
         rerun_action_id = case when v_newest.id = v_link.rerun_action_id then v_action else rerun_action_id end,
         desktop         = p_desktop
   where id = v_link.id;
  return jsonb_build_object('resent', true, 'link_id', v_link.id, 'action_id', v_action, 'replaces', v_newest.id, 'count', p_count);
end;
$$;
revoke all on function public.switchboard_retry_run(text, text, jsonb, integer) from public, anon;
grant execute on function public.switchboard_retry_run(text, text, jsonb, integer) to authenticated;
comment on function public.switchboard_retry_run(text, text, jsonb, integer) is
  'Switchboard 3: resends a run page''s approved run, with the same link id. With no p_count (4.5), only a run that never started (expired_not_picked_up, or consumed, unpicked and over 15 minutes old): its stale action fails in the same step, and the same payload goes again. 7b.1 (contract 6, option B): with p_count, only a data operation whose approved run finished and recorded outcome.stopped.fresh {count, inside_tolerance} having changed nothing (changed and already_changed 0 or absent), and p_count must be that count; as a new write it passes consume''s write gates again (every check in use, the code''s and a logic class''s commit rehearsed and reviewed); the new sf_run''s payload is the last one''s with count (the helper reads it). Either way: the request unchanged since the page (fingerprint), the checks in date (never for an undo), a delete page''s and a removal page''s state re-checked as at Approve, the desktop ready, one live action per project. A Check results action (payload phase check_results), nor (s8) a Deploy and count action (phase deploy_count), is never the one resent. Returns {resent, link_id, action_id, replaces, count}. Called by switchboard-run-pages with Alex''s JWT.';

-- ============================================================================
-- 7. switchboard_run_preview: 260's, with the link's Check results run (contract 7).
-- ============================================================================
create or replace function public.switchboard_run_preview(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user    uuid := auth.uid();
  v_link    public.switchboard_run_links;
  v_row     public.switchboard_run_requests;
  v_until   timestamptz;
  v_action  public.switchboard_actions;
  v_run     public.switchboard_runs;
  v_sample  public.switchboard_run_samples;
  v_review  public.switchboard_code_reviews;
  v_started boolean;
  v_mine    boolean;
  -- 7b.1 (contract 7): the link's newest Check results action and its run.
  v_ck      public.switchboard_actions;
  v_ck_run  public.switchboard_runs;
  -- 7b.1 s8 (contract 7): and its newest Deploy and count action and its run.
  v_dc      public.switchboard_actions;
  v_dc_run  public.switchboard_runs;
begin
  if v_user is null then
    raise exception 'switchboard_run_preview: no signed-in user.' using errcode = '28000';
  end if;
  select * into v_link from public.switchboard_run_links
   where token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex') and user_id = v_user;
  if not found then
    raise exception 'switchboard_run_preview: no such link.' using errcode = 'P0002';
  end if;
  select * into v_row from public.switchboard_run_requests where id = v_link.request_id;
  select min((e->>'passed_at')::timestamptz) + interval '24 hours' into v_until
    from jsonb_array_elements(v_row.evidence) e
   where e ? 'passed_at' and coalesce((e->>'voided')::boolean, false) = false;

  -- The newest action for this link id: a resend or a rerun keeps the link id, and the newest one is the state.
  -- 7b.1: never a Check results action; that one is check_results below. s8: nor Deploy and count (deploy_count below).
  select * into v_action from public.switchboard_actions
   where user_id = v_user and kind = 'sf_run' and payload->>'link_id' = v_link.id::text
     and coalesce(payload->>'phase', '') not in ('check_results', 'deploy_count')
   order by created_at desc, id desc limit 1;
  if v_action.id is not null then
    select * into v_run from public.switchboard_runs where action_id = v_action.id order by started_at desc limit 1;
  end if;
  -- Not started (4.5): failed as expired_not_picked_up, or still consumed, never picked up, over 15 minutes old.
  v_started := v_action.id is not null
    and not (coalesce(v_run.failure_reason = 'expired_not_picked_up', false)
             or (v_action.status = 'consumed' and v_action.picked_up_at is null and v_action.created_at < now() - interval '15 minutes'));
  select * into v_ck from public.switchboard_actions
   where user_id = v_user and kind = 'sf_run' and payload->>'link_id' = v_link.id::text
     and payload->>'phase' = 'check_results'
   order by created_at desc, id desc limit 1;
  if v_ck.id is not null then
    select * into v_ck_run from public.switchboard_runs where action_id = v_ck.id order by started_at desc limit 1;
  end if;
  select * into v_dc from public.switchboard_actions
   where user_id = v_user and kind = 'sf_run' and payload->>'link_id' = v_link.id::text
     and payload->>'phase' = 'deploy_count'
   order by created_at desc, id desc limit 1;
  if v_dc.id is not null then
    select * into v_dc_run from public.switchboard_runs where action_id = v_dc.id order by started_at desc limit 1;
  end if;

  -- The sample: deleted by this read once past expires_at (part 7).
  select * into v_sample from public.switchboard_run_samples where request_id = v_row.id;
  if v_sample.id is not null and v_sample.expires_at <= now() then
    delete from public.switchboard_run_samples where id = v_sample.id;
    v_sample := null;
  end if;
  if v_link.review_id is not null then
    select * into v_review from public.switchboard_code_reviews where id = v_link.review_id;
  end if;
  -- 254: the outcome is shown only on the link whose approved run recorded it, never on a later link of the request.
  v_mine := v_row.outcome_run_id is not null and exists (
    select 1 from public.switchboard_runs r where r.id = v_row.outcome_run_id and r.action_id = v_link.action_id);

  return jsonb_build_object(
    'link_id', v_link.id,
    -- s35 (O18): a pre-check's kept sets (the column), only when it has some, so no other request's preview changes.
    'request', v_row.request || jsonb_build_object('id', v_row.id, 'page', v_row.page, 'base_page', v_row.base_page, 'version', v_row.version,
                                                   'corrected_at', v_row.corrected_at, 'evidence', v_row.evidence,
                                                   'simulation', v_row.simulation, 'rerun_at', v_link.rerun_at)
               || case when v_row.kept_test_records is not null then jsonb_build_object('kept_test_records', v_row.kept_test_records) else '{}'::jsonb end,
    'fingerprint', public.switchboard_fingerprint(v_row.request || jsonb_build_object('version', v_row.version)),
    -- The count switchboard_consume_run_link checks; the page sends exactly this with Approve.
    'total_count', v_row.total_count,
    -- 254: the write's outcome, once this link's run recorded one.
    'outcome', case when v_mine then v_row.outcome end,
    'outcome_run_id', case when v_mine then v_row.outcome_run_id end,
    'outcome_recorded_at', case when v_mine then v_row.outcome_recorded_at end,
    'link', jsonb_build_object('version', v_link.request_version, 'current', v_link.request_version = v_row.version,
                               'used_at', v_link.used_at, 'rerun_at', v_link.rerun_at,
                               'voided_at', v_link.voided_at, 'void_reason', v_link.void_reason),
    'valid_until', v_until,
    'expired', v_row.page <> 'undo' and v_until is not null and v_until <= now(),
    'run', case when v_action.id is null then null else jsonb_build_object(
             'action_id', v_action.id, 'status', v_action.status, 'consumed_at', v_action.created_at,
             'picked_up_at', v_action.picked_up_at, 'finished_at', v_run.finished_at,
             'failure_reason', v_run.failure_reason, 'not_started', not v_started,
             'rerun', v_action.id = v_link.rerun_action_id,
             -- s21b: how the run ended. Null once switchboard_prune_runs clears result; summary is kept.
             'ok', case when jsonb_typeof(v_run.result->'ok') = 'boolean' then (v_run.result->>'ok')::boolean end,
             'pass', case when jsonb_typeof(v_run.result->'pass') = 'boolean' then (v_run.result->>'pass')::boolean end,
             'summary', left(v_run.summary, 500))
             -- s35 (O18): the run's own kept_test_records, only when its result carries an object.
             || case when jsonb_typeof(v_run.result->'kept_test_records') = 'object'
                     then jsonb_build_object('kept_test_records', v_run.result->'kept_test_records') else '{}'::jsonb end
             -- 260 (17.13 item 1): what a delete's or an undelete's pre-check read, only when its result carries an object.
             || case when jsonb_typeof(v_run.result->'reads') = 'object'
                     then jsonb_build_object('reads', v_run.result->'reads') else '{}'::jsonb end
             -- 7b.1 s8 (contract 6): a resend at a typed count (retry's p_count), so the page says the backup was retaken.
             || case when jsonb_typeof(v_action.payload->'count') = 'number'
                     then jsonb_build_object('count', v_action.payload->'count') else '{}'::jsonb end end,
    -- 7b.1 s8 (contract 7): the newest Deploy and count run, and what it found (the code checks and the count) when its
    -- result carries an object.
    'deploy_count', case when v_dc.id is null then null else jsonb_build_object(
             'action_id', v_dc.id, 'status', v_dc.status, 'consumed_at', v_dc.created_at,
             'picked_up_at', v_dc.picked_up_at, 'finished_at', v_dc_run.finished_at,
             'failure_reason', v_dc_run.failure_reason,
             'not_started', coalesce(v_dc_run.failure_reason = 'expired_not_picked_up', false)
                            or (v_dc.status = 'consumed' and v_dc.picked_up_at is null and v_dc.created_at < now() - interval '15 minutes'),
             'ok', case when jsonb_typeof(v_dc_run.result->'ok') = 'boolean' then (v_dc_run.result->>'ok')::boolean end,
             'pass', case when jsonb_typeof(v_dc_run.result->'pass') = 'boolean' then (v_dc_run.result->>'pass')::boolean end,
             'summary', left(v_dc_run.summary, 500),
             'found', case when jsonb_typeof(v_dc_run.result->'deploy_count') = 'object' then v_dc_run.result->'deploy_count' end) end,
    -- 7b.1 (contract 7): the newest Check results run, and what it found when its result carries an object.
    'check_results', case when v_ck.id is null then null else jsonb_build_object(
             'action_id', v_ck.id, 'status', v_ck.status, 'consumed_at', v_ck.created_at,
             'picked_up_at', v_ck.picked_up_at, 'finished_at', v_ck_run.finished_at,
             'failure_reason', v_ck_run.failure_reason,
             'not_started', coalesce(v_ck_run.failure_reason = 'expired_not_picked_up', false)
                            or (v_ck.status = 'consumed' and v_ck.picked_up_at is null and v_ck.created_at < now() - interval '15 minutes'),
             'ok', case when jsonb_typeof(v_ck_run.result->'ok') = 'boolean' then (v_ck_run.result->>'ok')::boolean end,
             'pass', case when jsonb_typeof(v_ck_run.result->'pass') = 'boolean' then (v_ck_run.result->>'pass')::boolean end,
             'summary', left(v_ck_run.summary, 500),
             'found', case when jsonb_typeof(v_ck_run.result->'check_results') = 'object' then v_ck_run.result->'check_results' end) end,
    'sample', case when v_sample.id is null then null else v_sample.sample end,
    'review', case when v_review.id is null then null else
               v_review.review || jsonb_build_object('id', v_review.id, 'commit', v_review.commit, 'status', v_review.status,
                                                     'superseded_by', v_review.superseded_by, 'acknowledged', v_review.acks)
               -- s9 (contract 11): the full commit and the desktop helper's diff (review_c3's columns), read through
               -- to_jsonb so this body doesn't depend on which file is applied first. Null until the diff arrives.
               || jsonb_build_object('commit_full', to_jsonb(v_review)->'commit_full', 'base_commit', to_jsonb(v_review)->'base_commit',
                                     'diff', to_jsonb(v_review)->'diff', 'diff_at', to_jsonb(v_review)->'diff_at') end);
end;
$$;
revoke all on function public.switchboard_run_preview(text) from public, anon;
grant execute on function public.switchboard_run_preview(text) to authenticated;

-- ============================================================================
-- 8. Comments: a replace keeps each function's comment; this adds one sentence to each, once.
-- ============================================================================
do $$
declare
  v_fn  text;
  v_add text;
  v_old text;
begin
  foreach v_fn in array array['public.switchboard_queue_run_request(jsonb)', 'public.switchboard_correct_run_request(uuid, text, jsonb, jsonb)',
                              'public.switchboard_consume_run_link(text, text, jsonb, integer, text)', 'public.switchboard_run_preview(text)'] loop
    v_add := case
      when v_fn like '%consume%' then '7b.1 (contract 7): p_mode check_results asks for a logic data operation''s Check results (read the job, read back operation.writes, remove the class and its test, delete the Id file): only after its approved run recorded an outcome with a job, never while another is live or once one passed; desktop ready, one live action per project; its sf_run''s payload is {link_id, phase: check_results}, and the link is left as it is; Check results needs outcome.job.id. p_mode deploy_count is the first request (deploy the class, the code checks, the count): on a logic data operation''s unused link, with Approve''s gates but no count, never while another is live; payload {link_id, phase: deploy_count}, the link left unused. On a logic data operation (not a plain simulation) Approve is Start, only once the link''s newest Deploy and count run passed. Neither phase''s action is ever the link''s newest action.'
      when v_fn like '%preview%' then '7b.1 (contract 7): check_results, the link''s newest Check results run {action_id, status, consumed_at, picked_up_at, finished_at, failure_reason, not_started, ok, pass, summary, found (the run''s result.check_results when an object)}, or null; deploy_count, its newest Deploy and count run in the same shape (found: result.deploy_count); run is never either, and carries count after a resend at a typed count.'
      else '7b.1: the request''s shape is contract 7b''s (switchboard_run_request_shape_problem): selection soql, ids or file; operation.values; batch_size; check; rehearsal; operation.writes; undo_of.request_id on every undo. The 50,000 rule is gone.' end;
    v_old := coalesce(obj_description(v_fn::regprocedure, 'pg_proc'), '');
    if position('7b.1' in v_old) = 0 then
      execute format('comment on function %s is %L', v_fn, btrim(v_old || ' ' || v_add));
    end if;
  end loop;
end;
$$;

-- ============================================================================
-- 9. Smoke check: a new shape queues, the old filter and an undo without its request are refused, consume knows
--    deploy_count and check_results, the gone check answers, retry takes a count; then everything undone.
-- ============================================================================
do $$
declare
  c_alex constant uuid := '26f0707f-b586-4a3e-841c-8c313d6ab1e5';
  c_pre  constant jsonb := '{"page": "precheck", "project_code": "smoke-7b", "run_tag": "smoke-7b-s1-ab12", "headline": "SMOKE CHECK: 7b request", "simulation": true,
    "problem": {"label": "P1", "sentence": "A smoke check."}, "side_effects": "None, a smoke check.",
    "orgs": [{"alias": "smoke-7b-prod", "org_type": "production", "role": "target"}, {"alias": "smoke-7b-sb", "org_type": "sandbox", "role": "rehearsal"}],
    "operation": {"kind": "update", "object": "Gift__c", "values": {"one": {"fields": {"EndDate": null}}}},
    "selected_by": {"kind": "soql", "text": "Open gifts.", "where": "Status__c = ''Open'' OR Id IN (SELECT Gift__c FROM Allocation__c)"},
    "counts": {"expected": 3, "total": 3},
    "rehearsal": {"test_records": "SELECT Id FROM Gift__c WHERE Name LIKE ''TEST-%''", "expect": {"key_field": "Name", "pick": ["TEST-1"], "skip": []}},
    "steps": [{"code": "count_filter"}, {"code": "login_can_change"}, {"code": "list_automation"}, {"code": "save_backup"},
              {"code": "create_test"}, {"code": "rehearse_operation"}, {"code": "rehearse_undo"}, {"code": "delete_test"}]}';
  v_msg   text;
  v_calls integer := 0;
begin
  begin
    perform set_config('request.jwt.claim.sub', c_alex::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_alex, 'role', 'authenticated')::text, true);
    -- 9a. A pre-check selected by diagnosis's own WHERE, with values.one and its rehearsal, queues.
    perform public.switchboard_queue_run_request(c_pre);
    v_calls := v_calls + 1;
    -- 9b. The structured filter is refused, in runContract's words.
    v_msg := null;
    begin
      perform public.switchboard_queue_run_request(c_pre || '{"selected_by": {"kind": "filter", "text": "x"}}'::jsonb);
    exception when sqlstate '23514' then v_msg := sqlerrm;
    end;
    if v_msg is distinct from 'switchboard_queue_run_request: Fix selected_by.kind: the structured filter is gone; select by soql (selected_by.where), ids or file. No link was issued.' then
      raise exception 'smoke check: the filter kind was not refused as expected (got %)', coalesce(v_msg, 'queued');
    end if;
    v_calls := v_calls + 1;
    -- 9c. An undo without undo_of.request_id is refused.
    v_msg := null;
    begin
      -- (The parentheses: - binds tighter than ||.)
      perform public.switchboard_queue_run_request((c_pre || '{"page": "undo", "counts": {"undo_up_to": 3}, "undo_of": {"run_tag": "smoke-7b-s1-ab11"}, "steps": [{"code": "write"}]}'::jsonb) - 'rehearsal');
    exception when sqlstate '23514' then v_msg := sqlerrm;
    end;
    if coalesce(v_msg, '') not like '%Add undo_of.request_id: the data operation request this undoes%' then
      raise exception 'smoke check: an undo without its request was not refused (got %)', coalesce(v_msg, 'queued');
    end if;
    v_calls := v_calls + 1;
    -- 9d. Consume names deploy_count and check_results among its modes, and the gone check answers.
    v_msg := null;
    begin
      perform public.switchboard_consume_run_link('smoke-7b-no-token', 'fp', '{}'::jsonb, null, 'check');
    exception when sqlstate '22023' then v_msg := sqlerrm;
    end;
    if public.switchboard_check_results_gone(gen_random_uuid(), 'class') is distinct from false then
      raise exception 'smoke check: switchboard_check_results_gone did not answer false for an unknown request';
    end if;
    if public.switchboard_deploy_count_deployed(gen_random_uuid()) is distinct from false then
      raise exception 'smoke check: switchboard_deploy_count_deployed did not answer false for an unknown request';
    end if;
    if v_msg is distinct from 'switchboard_consume_run_link: p_mode is approve, rerun, deploy_count or check_results.' then
      raise exception 'smoke check: consume did not refuse an unknown mode as expected (got %)', coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;
    -- 9e. Retry takes a count (its four-argument form), and the three-argument form is gone.
    if to_regprocedure('public.switchboard_retry_run(text, text, jsonb, integer)') is null
       or to_regprocedure('public.switchboard_retry_run(text, text, jsonb)') is not null then
      raise exception 'smoke check: switchboard_retry_run is not (text, text, jsonb, integer) alone';
    end if;
    v_msg := null;
    begin
      perform public.switchboard_retry_run('smoke-7b-no-token', 'fp', '{}'::jsonb, 3);
    exception when sqlstate 'P0002' then v_msg := sqlerrm;
    end;
    if v_msg is distinct from 'switchboard_retry_run: no such link.' then
      raise exception 'smoke check: retry with a count did not reach its link lookup (got %)', coalesce(v_msg, 'resent');
    end if;
    v_calls := v_calls + 1;
    raise exception 'request_7b_smoke_undo';
  exception when others then
    if sqlerrm <> 'request_7b_smoke_undo' then raise; end if;
  end;
  raise notice '7b.1 request smoke check: % calls as expected; everything undone.', v_calls;
end;
$$;

-- ============================================================================
-- 10. Result: must say CONFORMANT. Then run supabase/tests/sb3_runpages-w4p/2_request_contract_test.sql with --test.
-- ============================================================================
select public.platform_check_conformance() as conformance;
