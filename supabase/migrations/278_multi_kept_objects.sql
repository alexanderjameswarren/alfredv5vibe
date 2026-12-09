-- 278, sb3_runpages-w4p 2.rp1 s30b (numbered at s30c): an insert-only multi's kept TEST records (hub m95, m97,
-- m98). Since revision 25 (277) an insert-only multi carries no rehearsal block and has no operation.object, so its
-- kept TEST records are named by its steps' objects.
--   0. A guard: switchboard_record_kept_test_records is still 275's body (prosrc md5, CRLF read as LF, measured live
--      at s30c by get_sql_read). If it differs, nothing runs.
--   1. switchboard_record_kept_test_records: 275's body, whole, with one change: the objects a kept set may be of are
--      operation.object, then each operation.steps[].object in step order, then rehearsal.test_records' objects (case
--      ignored; the request's own spelling, first match, is stored). The refusal and the comment say so.
-- switchboard_kept_by_object, the trigger switchboard_run_requests_kept_counts and run_preview are unchanged: a
-- multi's sets always carry their object.
-- Grants are restated (service_role only). Ends with a smoke check (undone) and the conformance check.
-- Test: supabase/tests/sb3_runpages-w4p/12_multi_kept_objects_test.sql, with --test, after this is applied.

-- ============================================================================
-- 0. Guard: the live body is 275's.
-- ============================================================================
do $$
declare
  -- Measured at s30c: md5(replace(prosrc, E'\r\n', E'\n')) of the live
  -- public.switchboard_record_kept_test_records(uuid), 275's body.
  v_want constant text[][] := array[
    ['public.switchboard_record_kept_test_records(uuid)', '5ceaa9671e2be94b6907fedd516b011c', '275']];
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
-- 1. switchboard_record_kept_test_records: 275's, with the steps' objects.
-- ============================================================================
create or replace function public.switchboard_record_kept_test_records(p_run_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_run    public.switchboard_runs;
  v_action public.switchboard_actions;
  v_linkid uuid;
  v_link   public.switchboard_run_links;
  v_row    public.switchboard_run_requests;
  v_kept   jsonb;
  v_list   jsonb;
  v_keep   boolean;
  v_stop   boolean;
  v_names  text[];
  v_bad    text;
  v_add    jsonb;
begin
  select * into v_run from public.switchboard_runs where id = p_run_id;
  if not found then
    raise exception 'switchboard_record_kept_test_records: no such run.' using errcode = 'P0002';
  end if;
  select * into v_action from public.switchboard_actions where id = v_run.action_id and user_id = v_run.user_id;
  if v_action.id is null or v_action.kind <> 'sf_run' then
    raise exception 'switchboard_record_kept_test_records: that run is not a run page''s (sf_run) run.' using errcode = '23514';
  end if;
  if v_run.mode not in ('real', 'pretend') or v_run.finished_at is null then
    raise exception 'switchboard_record_kept_test_records: the run has not finished.' using errcode = '55000';
  end if;
  -- 17.7 (answer 1): kept on a pass, and on a FAIL at the rehearsal (item b's failed_check rehearsal); never ok false.
  v_stop := coalesce((v_run.result->'ok') = 'true'::jsonb and (v_run.result->'pass') = 'false'::jsonb
                     and (v_run.result->'failed_check') = '"rehearsal"'::jsonb, false);
  if coalesce((v_run.result->'ok') = 'true'::jsonb, false) is not true
     or not (coalesce((v_run.result->'pass') = 'true'::jsonb, false) or v_stop) then
    raise exception 'switchboard_record_kept_test_records: TEST records are kept only on a pass, or a FAIL at the rehearsal (ok true, pass false, failed_check rehearsal); nothing is recorded.'
      using errcode = '55000';
  end if;
  -- Revision 24: exactly {sandbox, objects}, objects 1 to 10 of exactly {object, count} in clean-up order, each object
  -- once (case ignored), count 1 to 999,999,999. The old {count, sandbox} is refused. The cases guard key removal on
  -- a scalar.
  v_kept := v_run.result->'kept_test_records';
  if not coalesce(case when jsonb_typeof(v_kept) = 'object'
                       then (v_kept - array['sandbox', 'objects']) = '{}'::jsonb
                            and jsonb_typeof(v_kept->'sandbox') = 'string' and coalesce(btrim(v_kept->>'sandbox'), '') <> ''
                            and jsonb_typeof(v_kept->'objects') = 'array'
                            and jsonb_array_length(v_kept->'objects') between 1 and 10
                            and not exists (select 1 from jsonb_array_elements(v_kept->'objects') o
                                             where not coalesce(case when jsonb_typeof(o) = 'object'
                                                                     then (o - array['object', 'count']) = '{}'::jsonb
                                                                          and jsonb_typeof(o->'object') = 'string' and coalesce(btrim(o->>'object'), '') <> ''
                                                                          and jsonb_typeof(o->'count') = 'number' and (o->'count')::text ~ '^[1-9][0-9]{0,8}$'
                                                                     else false end, false))
                            and (select count(distinct lower(o->>'object')) from jsonb_array_elements(v_kept->'objects') o)
                                = jsonb_array_length(v_kept->'objects')
                       else false end, false) then
    raise exception 'switchboard_record_kept_test_records: the run''s kept_test_records is exactly {"sandbox", "objects": [{"object", "count"}]}: the rehearsal sandbox''s alias, and 1 to 10 objects in clean-up order, each named once, count a whole number from 1 to 999,999,999. The old {count, sandbox} is refused. Nothing is recorded.'
      using errcode = '23514';
  end if;

  -- The link and its request, locked request first, as the link functions do.
  v_linkid := (v_action.payload->>'link_id')::uuid;
  select * into v_link from public.switchboard_run_links where id = v_linkid and user_id = v_run.user_id;
  if v_link.id is null then
    raise exception 'switchboard_record_kept_test_records: no link for that run.' using errcode = 'P0002';
  end if;
  select * into v_row from public.switchboard_run_requests where id = v_link.request_id for update;
  select * into v_link from public.switchboard_run_links where id = v_linkid for update;
  if v_row.simulation and not v_row.pretend then
    raise exception 'switchboard_record_kept_test_records: a simulation keeps no TEST records.' using errcode = '55000';
  end if;
  if (v_run.mode = 'pretend') <> v_row.pretend then
    raise exception 'switchboard_record_kept_test_records: a pretend run records only on a pretend request, and a pretend request only from a pretend run; nothing is recorded.' using errcode = '55000';
  end if;
  -- The run must be the link's pre-check, by evidence's rule (its approval on a pre-check page or a pre-check's
  -- correction, or its rerun), on a request whose base page is precheck. Unlike evidence, a voided link, an older
  -- version or a run finished before a correction still records: the records are in the sandbox either way.
  if v_row.base_page <> 'precheck'
     or not (v_action.id = v_link.rerun_action_id
             or (v_action.id = v_link.action_id and v_row.page in ('precheck', 'correction'))) then
    raise exception 'switchboard_record_kept_test_records: that run is not a pre-check''s run or rerun.' using errcode = '55000';
  end if;
  -- Q50: without keep_test_records, only the records a stop at the rehearsal left behind.
  v_keep := coalesce((v_row.request->'keep_test_records') = 'true'::jsonb, false);
  if not v_keep and not v_stop then
    raise exception 'switchboard_record_kept_test_records: the request does not keep its TEST records (keep_test_records), and its run did not stop at the rehearsal; without keep_test_records only what a stop at the rehearsal left is recorded (ok true, pass false, failed_check rehearsal). Nothing is recorded.'
      using errcode = '55000';
  end if;
  if not exists (select 1 from jsonb_array_elements(case when jsonb_typeof(v_row.request->'orgs') = 'array' then v_row.request->'orgs' else '[]'::jsonb end) o
                  where jsonb_typeof(o) = 'object' and (o->>'role') = 'rehearsal' and (o->>'org_type') = 'sandbox'
                    and (o->>'alias') = (v_kept->>'sandbox')) then
    raise exception 'switchboard_record_kept_test_records: the TEST records were kept in %, which is not the request''s rehearsal sandbox. Nothing is recorded.', v_kept->>'sandbox'
      using errcode = '23514';
  end if;
  -- The objects the request's TEST records can be of: operation.object first, then each operation.steps[].object in
  -- step order (an insert-only multi, which has no operation.object and no rehearsal block), then
  -- rehearsal.test_records' objects.
  v_names := array_remove(array[v_row.request->'operation'->>'object']
               || coalesce((select array_agg(s->>'object' order by n)
                              from jsonb_array_elements(case when jsonb_typeof(v_row.request->'operation'->'steps') = 'array'
                                                             then v_row.request->'operation'->'steps' else '[]'::jsonb end) with ordinality x(s, n)
                             where jsonb_typeof(s) = 'object' and jsonb_typeof(s->'object') = 'string'), '{}'::text[])
               || coalesce((select array_agg(t->>'object' order by n)
                              from jsonb_array_elements(case when jsonb_typeof(v_row.request->'rehearsal'->'test_records') = 'array'
                                                             then v_row.request->'rehearsal'->'test_records' else '[]'::jsonb end) with ordinality x(t, n)
                             where jsonb_typeof(t) = 'object' and jsonb_typeof(t->'object') = 'string'), '{}'::text[]), null);
  select o->>'object' into v_bad
    from jsonb_array_elements(v_kept->'objects') with ordinality x(o, n)
   where not exists (select 1 from unnest(v_names) m where lower(m) = lower(o->>'object'))
   order by n limit 1;
  if v_bad is not null then
    raise exception 'switchboard_record_kept_test_records: % is not the request''s operation object, a step''s object or a rehearsal.test_records object; the TEST records are of those only. Nothing is recorded.', v_bad
      using errcode = '23514';
  end if;
  v_list := case when jsonb_typeof(v_row.kept_test_records) = 'array' then v_row.kept_test_records else '[]'::jsonb end;
  if exists (select 1 from jsonb_array_elements(v_list) e where (e->>'run_id') = v_run.id::text) then
    return jsonb_build_object('recorded', false, 'already', true, 'request_id', v_row.id,
                              'kept', (select coalesce(sum((e->>'count')::bigint), 0) from jsonb_array_elements(v_list) e where (e->>'deleted_by') is null));
  end if;
  -- One set per object, in clean-up order (position from 0), the request's own spelling of the object.
  select jsonb_agg(jsonb_build_object(
           'run_id', v_run.id::text, 'run_tag', v_row.request->>'run_tag',
           'object', (select m from unnest(v_names) with ordinality u(m, k) where lower(m) = lower(o->>'object') order by k limit 1),
           'count', o->'count', 'sandbox', v_kept->>'sandbox', 'position', n - 1, 'left_after_stop', not v_keep,
           'recorded_at', now(), 'deleted_by', null) order by n)
    into v_add
    from jsonb_array_elements(v_kept->'objects') with ordinality x(o, n);
  v_list := v_list || v_add;
  update public.switchboard_run_requests set kept_test_records = v_list, updated_at = now() where id = v_row.id;
  return jsonb_build_object('recorded', true, 'already', false, 'request_id', v_row.id,
                            'kept', (select coalesce(sum((e->>'count')::bigint), 0) from jsonb_array_elements(v_list) e where (e->>'deleted_by') is null));
end;
$$;
comment on function public.switchboard_record_kept_test_records(uuid) is
  'Switchboard 3 (s35, O18; 2.rp1 M2b, contract 5 revision 24, Q50, Q57; s30b, an insert-only multi''s steps): record the TEST records a finished pre-check run kept or left in its rehearsal sandbox, from that run''s own switchboard_runs row only: result {ok: true, pass: true, or pass: false with failed_check "rehearsal", kept_test_records: {sandbox, objects: [{object, count}]}}, objects 1 to 10 in clean-up order (children first), each once, each the request''s operation.object, one of its operation.steps[].object or a rehearsal.test_records object, count 1 to 999,999,999, sandbox the request''s rehearsal org. Appends one set per object {run_id, run_tag, object, count, sandbox, position, left_after_stop, recorded_at, deleted_by: null} to the request''s kept_test_records, once per run (a repeat returns already true). Without keep_test_records only a stop at the rehearsal is recorded, left_after_stop true (Q50). Refused for ok false or any other FAIL, the old {count, sandbox} or any other shape, another object or sandbox, a run that is not the link''s pre-check or rerun on a base-page precheck request, a plain simulation, and a pretend/real mismatch. Unlike switchboard_record_run_evidence it records on a voided link, an older version and a run finished before a correction: the records are in the sandbox either way. Returns {recorded, already, request_id, kept}, kept the TEST records not yet deleted. Service role only: called by switchboard-runner, before the evidence, after a pre-check''s result.';
revoke all on function public.switchboard_record_kept_test_records(uuid) from public, anon, authenticated;
grant execute on function public.switchboard_record_kept_test_records(uuid) to service_role;

-- ============================================================================
-- Smoke check (undone): the grants and the comment. The recording itself needs a run, a link and a request: test 12.
-- ============================================================================
do $$
begin
  begin
    if has_function_privilege('anon', 'public.switchboard_record_kept_test_records(uuid)', 'execute')
       or has_function_privilege('authenticated', 'public.switchboard_record_kept_test_records(uuid)', 'execute')
       or not has_function_privilege('service_role', 'public.switchboard_record_kept_test_records(uuid)', 'execute') then
      raise exception 'smoke check: a grant is wrong';
    end if;
    if coalesce(obj_description('public.switchboard_record_kept_test_records(uuid)'::regprocedure, 'pg_proc'), '') not like '%operation.steps[].object%' then
      raise exception 'smoke check: the comment does not name the steps'' objects';
    end if;
    if position('operation''->''steps' in (select prosrc from pg_proc where oid = 'public.switchboard_record_kept_test_records(uuid)'::regprocedure)) = 0 then
      raise exception 'smoke check: the body does not read operation.steps';
    end if;
    raise exception 'multi_kept_objects_smoke_undo';
  exception when others then
    if sqlerrm <> 'multi_kept_objects_smoke_undo' then raise; end if;
  end;
  raise notice 'multi_kept_objects smoke check passed; everything undone.';
end;
$$;

-- ============================================================================
-- Result: must say CONFORMANT. Then run supabase/tests/sb3_runpages-w4p/12_multi_kept_objects_test.sql with --test.
-- ============================================================================
select public.platform_check_conformance() as conformance;
