-- 275, sb3_runpages-w4p 2.rp1 s25, M2b: kept and leftover TEST records per object, contract section 5, revision 24
-- (the hub's answers in sb_dataruns3-h4q-m78: Q50, Q57).
--   0. A guard: switchboard_record_kept_test_records is still 259's body, and the queue (270), consume (270), retry
--      (273) and outcome (272) bodies section 3 relies on are unchanged (prosrc md5, CRLF read as LF). If any differs,
--      nothing runs.
--   1. switchboard_record_kept_test_records: the run's kept_test_records is {sandbox, objects: [{object, count}]}, in
--      clean-up order (trigger-made children first, then set-up layers last first); the old {count, sandbox} is
--      refused, with no legacy branch. Each object is the request's operation.object or a rehearsal.test_records
--      object (case ignored; the request's own spelling is stored). One set per object:
--      {run_id, run_tag, object, count, sandbox, position, left_after_stop, recorded_at, deleted_by}, position from 0
--      in clean-up order. Q50: a pre-check without keep_test_records is recorded only when it stopped at the rehearsal
--      (ok true, pass false, failed_check rehearsal), its sets left_after_stop true.
--   2. switchboard_kept_by_object(jsonb, text), new: the sets not yet deleted, merged by object across runs, children
--      first across all of them (an object after every object some run cleaned up before it; then its name, case
--      ignored): [{object, count}]. A set recorded before M2b (no object, no position) counts as the given object.
--   3. switchboard_run_requests_kept_counts, new, a trigger before insert, and before a change of request that changes
--      counts.by_object: a delete page's counts.by_object must be
--      switchboard_kept_by_object of its pre-check's sets, exactly; no other page has counts.by_object. It fires inside
--      switchboard_queue_run_request's insert, after the queue's own checks, so the queue, consume and retry bodies are
--      unchanged: they already sum counts and compare the run ids one entry per set, and a run's sets are written
--      once, together, so an unchanged list of run ids and an unchanged total mean unchanged sets, by object too.
--      test_run_ids therefore keeps one entry per set (a run id repeats once per object), as the queue takes it.
--   4. The column comments.
-- A delete is still all or nothing: switchboard_record_run_outcome (272) marks every set of test_run_ids on a pass.
-- Grants are restated; anon gets nothing. Ends with a smoke check (undone) and the conformance check.
-- Test: supabase/tests/sb3_runpages-w4p/9_kept_sets_test.sql, with --test, after this is applied.

-- ============================================================================
-- 0. Guard: the live body is 259's.
-- ============================================================================
do $$
declare
  -- Measured at s26 (read-only, 11:41): md5(replace(prosrc, E'\r\n', E'\n')) of each live body. The first is replaced here; the
  -- other four are not, but section 3 relies on them (the queue's checks before the insert, consume and retry
  -- comparing the total and run ids, the outcome marking every set of test_run_ids), so a change to any stops this.
  v_want constant text[][] := array[
    ['public.switchboard_record_kept_test_records(uuid)', '4caec3c31b2d3e390037753ebd0634c0', '259'],
    ['public.switchboard_queue_run_request(jsonb)', '499496162574d0f9a2db62ab3988693d', '270'],
    ['public.switchboard_consume_run_link(text, text, jsonb, integer, text)', '82265fb4c389819504bd34a9b9c4706a', '270'],
    ['public.switchboard_retry_run(text, text, jsonb, integer)', '756aa2969634539299fc1622e8d9345c', '273'],
    ['public.switchboard_record_run_outcome(uuid, jsonb)', 'a63a720050b5cc9d96abe4224057b06c', '272']];
  v_md5 text;
begin
  for i in 1 .. array_length(v_want, 1) loop
    select md5(replace(prosrc, E'\r\n', E'\n')) into v_md5 from pg_proc where oid = to_regprocedure(v_want[i][1]);
    if v_md5 is distinct from v_want[i][2] then
      raise exception '% is not %''s body (md5 %); nothing was changed.', v_want[i][1], v_want[i][3], coalesce(v_md5, 'none: not found');
    end if;
  end loop;
  if to_regprocedure('public.switchboard_kept_by_object(jsonb, text)') is not null
     or to_regprocedure('public.switchboard_run_requests_kept_counts()') is not null then
    raise exception 'switchboard_kept_by_object or switchboard_run_requests_kept_counts exists already; nothing was changed.';
  end if;
end;
$$;

-- ============================================================================
-- 1. switchboard_record_kept_test_records: per object, and Q50.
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
  -- The objects the request's TEST records can be of: operation.object first, then rehearsal.test_records' objects.
  v_names := array_remove(array[v_row.request->'operation'->>'object']
               || coalesce((select array_agg(t->>'object' order by n)
                              from jsonb_array_elements(case when jsonb_typeof(v_row.request->'rehearsal'->'test_records') = 'array'
                                                             then v_row.request->'rehearsal'->'test_records' else '[]'::jsonb end) with ordinality x(t, n)
                             where jsonb_typeof(t) = 'object' and jsonb_typeof(t->'object') = 'string'), '{}'::text[]), null);
  select o->>'object' into v_bad
    from jsonb_array_elements(v_kept->'objects') with ordinality x(o, n)
   where not exists (select 1 from unnest(v_names) m where lower(m) = lower(o->>'object'))
   order by n limit 1;
  if v_bad is not null then
    raise exception 'switchboard_record_kept_test_records: % is not the request''s operation object or a rehearsal.test_records object; the TEST records are of those only. Nothing is recorded.', v_bad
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
  'Switchboard 3 (s35, O18; 2.rp1 M2b, contract 5 revision 24, Q50, Q57): record the TEST records a finished pre-check run kept or left in its rehearsal sandbox, from that run''s own switchboard_runs row only: result {ok: true, pass: true, or pass: false with failed_check "rehearsal", kept_test_records: {sandbox, objects: [{object, count}]}}, objects 1 to 10 in clean-up order (children first), each once, each the request''s operation.object or a rehearsal.test_records object, count 1 to 999,999,999, sandbox the request''s rehearsal org. Appends one set per object {run_id, run_tag, object, count, sandbox, position, left_after_stop, recorded_at, deleted_by: null} to the request''s kept_test_records, once per run (a repeat returns already true). Without keep_test_records only a stop at the rehearsal is recorded, left_after_stop true (Q50). Refused for ok false or any other FAIL, the old {count, sandbox} or any other shape, another object or sandbox, a run that is not the link''s pre-check or rerun on a base-page precheck request, a plain simulation, and a pretend/real mismatch. Unlike switchboard_record_run_evidence it records on a voided link, an older version and a run finished before a correction: the records are in the sandbox either way. Returns {recorded, already, request_id, kept}, kept the TEST records not yet deleted. Service role only: called by switchboard-runner, before the evidence, after a pre-check''s result.';
revoke all on function public.switchboard_record_kept_test_records(uuid) from public, anon, authenticated;
grant execute on function public.switchboard_record_kept_test_records(uuid) to service_role;

-- ============================================================================
-- 2. switchboard_kept_by_object: the open sets, merged by object, children first.
-- ============================================================================
create function public.switchboard_kept_by_object(p_kept jsonb, p_object text)
returns jsonb
language plpgsql
immutable
set search_path = public, pg_temp
as $$
declare
  v_open jsonb;
  v_done text[] := '{}';
  v_next text;
  v_out  jsonb := '[]'::jsonb;
begin
  -- The open sets: {run, object, pos, count}; pos only when a whole number, else null (no order from it).
  select coalesce(jsonb_agg(jsonb_build_object(
           'run', e->>'run_id', 'object', coalesce(e->>'object', p_object),
           'pos', case when jsonb_typeof(e->'position') = 'number' and (e->>'position') ~ '^-?[0-9]{1,9}$'
                       then (e->>'position')::integer end,
           'count', (e->>'count')::bigint)), '[]'::jsonb)
    into v_open
    from jsonb_array_elements(case when jsonb_typeof(p_kept) = 'array' then p_kept else '[]'::jsonb end) e
   where jsonb_typeof(e) = 'object' and (e->>'deleted_by') is null and coalesce(e->>'object', p_object) is not null;
  -- Children first across runs: an object comes after every object some run cleans up before it. Among the objects
  -- free to go next, the name decides, case ignored, then as written; collate "C" is JavaScript's order
  -- (runContract.js keptByObject). Two runs in opposite orders leave none free: then the name decides alone.
  loop
    select s.object into v_next
      from (select distinct x->>'object' as object from jsonb_array_elements(v_open) x) s
     where not (s.object = any (v_done))
     order by exists (select 1 from jsonb_array_elements(v_open) a, jsonb_array_elements(v_open) b
                       where b->>'object' = s.object and a->>'object' <> s.object and not ((a->>'object') = any (v_done))
                         and a->>'run' = b->>'run' and (a->>'pos')::integer < (b->>'pos')::integer),
              lower(s.object) collate "C", s.object collate "C"
     limit 1;
    exit when v_next is null;
    v_done := v_done || v_next;
    v_out := v_out || jsonb_build_array(jsonb_build_object('object', v_next, 'count',
               (select sum((x->>'count')::bigint) from jsonb_array_elements(v_open) x where x->>'object' = v_next)));
  end loop;
  return v_out;
end;
$$;
comment on function public.switchboard_kept_by_object(jsonb, text) is
  '2.rp1 M2b (contract 5 revision 24, Q57): a pre-check''s kept_test_records not yet deleted, merged by object across runs, children first across all of them, as [{object, count}]: an object comes after every object some run cleaned up before it (lower position in the same run); among those free to go next, by name, case ignored, then as written ("C" order); when runs disagree, by name alone. A set recorded before M2b (no object, no position) counts as p_object, the pre-check''s operation.object, with no order from it. What a delete page''s counts.by_object must be (switchboard_run_requests_kept_counts), and runContract.js keptByObject.';
revoke all on function public.switchboard_kept_by_object(jsonb, text) from public, anon;
grant execute on function public.switchboard_kept_by_object(jsonb, text) to authenticated, service_role;

-- ============================================================================
-- 3. The delete page's counts.by_object, checked at insert.
-- ============================================================================
create function public.switchboard_run_requests_kept_counts()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_by   jsonb := case when jsonb_typeof(new.request->'counts') = 'object' then new.request->'counts'->'by_object' end;
  v_pre  public.switchboard_run_requests;
  v_want jsonb;
  v_who  text := case when tg_op = 'INSERT' then 'switchboard_queue_run_request' else 'switchboard_run_requests' end;
  v_end  text := case when tg_op = 'INSERT' then 'No link was issued.' else 'Nothing was changed.' end;
begin
  -- A change of request (a correction) is checked only when it changes counts.by_object.
  if tg_op = 'UPDATE' and (case when jsonb_typeof(old.request->'counts') = 'object' then old.request->'counts'->'by_object' end)
                          is not distinct from v_by then
    return new;
  end if;
  if new.base_page is distinct from 'delete_test_data' then
    if v_by is not null then
      raise exception '%: leave counts.by_object out: only a delete page counts the kept TEST records by object. %', v_who, v_end
        using errcode = '23514';
    end if;
    return new;
  end if;
  if not coalesce(case when jsonb_typeof(v_by) = 'array'
                       then jsonb_array_length(v_by) between 1 and 10
                            and not exists (select 1 from jsonb_array_elements(v_by) o
                                             where not coalesce(case when jsonb_typeof(o) = 'object'
                                                                     then (o - array['object', 'count']) = '{}'::jsonb
                                                                          and jsonb_typeof(o->'object') = 'string' and coalesce(btrim(o->>'object'), '') <> ''
                                                                          and jsonb_typeof(o->'count') = 'number' and (o->'count')::text ~ '^[1-9][0-9]{0,8}$'
                                                                     else false end, false))
                            and (select count(distinct lower(o->>'object')) from jsonb_array_elements(v_by) o) = jsonb_array_length(v_by)
                       else false end, false) then
    raise exception '%: add counts.by_object: [{object, count}], 1 to 10 objects, each once, children first, each count a whole number from 1 to 999,999,999, the TEST records the pre-check kept by object. %', v_who, v_end
      using errcode = '23514';
  end if;
  -- The queue has found and locked the pre-check (test_data_of, same user) before this insert.
  select * into v_pre from public.switchboard_run_requests
   where id = (new.request->'test_data_of'->>'request_id')::uuid and user_id = new.user_id;
  v_want := public.switchboard_kept_by_object(v_pre.kept_test_records, v_pre.request->'operation'->>'object');
  if v_by is distinct from v_want then
    raise exception '%: counts.by_object (%) is not the TEST records the pre-check kept and has not deleted, by object, children first (%). %', v_who, v_by, v_want, v_end
      using errcode = '23514';
  end if;
  return new;
end;
$$;
comment on function public.switchboard_run_requests_kept_counts() is
  '2.rp1 M2b (contract 5 revision 24, Q57): before insert, or update of request when counts.by_object changes, on switchboard_run_requests. A delete page''s request.counts.by_object must be exactly switchboard_kept_by_object of its pre-check''s kept_test_records ([{object, count}], children first); any other page has no counts.by_object. switchboard_queue_run_request checks the total, sandbox and run ids first; consume and retry compare those, which fixes the sets and so their counts by object.';
-- A trigger function needs no execute grant to fire; it gets none beyond the owner's.
revoke all on function public.switchboard_run_requests_kept_counts() from public, anon, authenticated;
create trigger switchboard_run_requests_kept_counts
  before insert or update of request on public.switchboard_run_requests
  for each row execute function public.switchboard_run_requests_kept_counts();

-- ============================================================================
-- 4. The column comments.
-- ============================================================================
comment on column public.switchboard_run_requests.kept_test_records is
  'O18 (s35), Q50 and Q57 (2.rp1 M2b): on a pre-check, one set per object per run that kept or left TEST records: {run_id, run_tag, object, count, sandbox, position, left_after_stop, recorded_at, deleted_by}, position from 0 in clean-up order (children first), left_after_stop true when a pre-check without keep_test_records stopped at the rehearsal; deleted_by the delete page request''s id once its write passed, else null. Sets recorded before M2b have no object, position or left_after_stop. Written only by switchboard_record_kept_test_records and switchboard_record_run_outcome; the run''s own result is pruned after 30 days, so this is the durable record.';
comment on column public.switchboard_run_requests.test_run_ids is
  'O24 (s35): on a delete_test_data request, the run ids of the pre-check''s kept sets it deletes, one entry per set (a run with several objects repeats), taken by switchboard_queue_run_request when it was queued (never from the chat); the outcome marks exactly those deleted, all or nothing.';

-- ============================================================================
-- Smoke check (undone): the merge, and the grants.
-- ============================================================================
do $$
begin
  begin
    if public.switchboard_kept_by_object($j$[
         {"run_id": "a", "object": "Account", "count": 1, "position": 1, "deleted_by": null},
         {"run_id": "a", "object": "Gift__c", "count": 2, "position": 0, "deleted_by": null},
         {"run_id": "b", "object": "Gift__c", "count": 3, "position": 0, "deleted_by": null},
         {"run_id": "c", "object": "Gift__c", "count": 9, "position": 0, "deleted_by": "x"},
         {"run_id": "d", "count": 4, "deleted_by": null}]$j$::jsonb, 'Opportunity')
       is distinct from '[{"object": "Gift__c", "count": 5}, {"object": "Account", "count": 1}, {"object": "Opportunity", "count": 4}]'::jsonb then
      raise exception 'smoke check: the sets were not merged by object, children first';
    end if;
    -- A parent alone at position 0 in a later run still comes after the child an earlier run cleaned up first.
    if public.switchboard_kept_by_object($j$[
         {"run_id": "a", "object": "Gift__c", "count": 2, "position": 0, "deleted_by": null},
         {"run_id": "a", "object": "Account", "count": 1, "position": 1, "deleted_by": null},
         {"run_id": "b", "object": "Account", "count": 1, "position": 0, "deleted_by": null}]$j$::jsonb, 'Gift__c')
       is distinct from '[{"object": "Gift__c", "count": 2}, {"object": "Account", "count": 2}]'::jsonb then
      raise exception 'smoke check: a parent alone in a later run came before its child';
    end if;
    if public.switchboard_kept_by_object(null, 'Gift__c') is distinct from '[]'::jsonb then
      raise exception 'smoke check: no sets is not an empty list';
    end if;
    if has_function_privilege('anon', 'public.switchboard_kept_by_object(jsonb, text)', 'execute')
       or has_function_privilege('anon', 'public.switchboard_record_kept_test_records(uuid)', 'execute')
       or has_function_privilege('authenticated', 'public.switchboard_record_kept_test_records(uuid)', 'execute')
       or not has_function_privilege('service_role', 'public.switchboard_record_kept_test_records(uuid)', 'execute')
       or has_function_privilege('anon', 'public.switchboard_run_requests_kept_counts()', 'execute') then
      raise exception 'smoke check: a grant is wrong';
    end if;
    if not exists (select 1 from pg_trigger where tgname = 'switchboard_run_requests_kept_counts'
                                               and tgrelid = 'public.switchboard_run_requests'::regclass and not tgisinternal) then
      raise exception 'smoke check: the trigger is missing';
    end if;
    raise exception 'kept_sets_smoke_undo';
  exception when others then
    if sqlerrm <> 'kept_sets_smoke_undo' then raise; end if;
  end;
  raise notice 'kept_sets smoke check passed; everything undone.';
end;
$$;

-- ============================================================================
-- Result: must say CONFORMANT. Then run supabase/tests/sb3_runpages-w4p/9_kept_sets_test.sql with --test.
-- ============================================================================
select public.platform_check_conformance() as conformance;
