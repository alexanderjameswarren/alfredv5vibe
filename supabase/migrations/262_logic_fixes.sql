-- 262 (numbered at s42 by claims.cmd number-migration), sb3_pages-h6v s42: two follow-ups to 261 in
-- switchboard_record_run_outcome (spec 17.18's and 17.19's notes, and 17.20).
-- Schema change: one function replaced; no table, column or data change.
-- The replaced body is the live one (md5 of prosrc 66bb54fc8005c04299148c827eeecd2e, 261's, checked against live on
-- 2026-11-30, s42), changed only for:
--   1. A logic data operation's id_file: "none" is taken on ids input when the run stopped before upload_ids (the run
--      row says ok true and pass false, and the outcome has no job), so still_left reads no Id file. A run with a job,
--      a failed run (ok false) and a run that passed still never report none on ids input; search input takes none only.
--   2. A logic run's job: each count is checked as a whole number before any cast, in its own statement, so a fraction
--      or a string gets 261's own message ("a logic run's job is exactly …", 22023), never Postgres's cast error.
-- Everything else in the function, its grants and its earlier comment are unchanged. The {report_refused: why}
-- outcome the runner sends on a refused report (s41d) needs no change: test 13 shows 261's checks take it.
-- Ends with a smoke check of both items (undone) and the conformance check.
-- Test: supabase/tests/sb3_pages-h6v/13_logic_fixes_test.sql, with --test, after this is applied.

-- ============================================================================
-- 1. switchboard_record_run_outcome: 261's, with the two follow-ups above.
-- ============================================================================
create or replace function public.switchboard_record_run_outcome(p_run_id uuid, p_outcome jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  -- s31 (item e): Salesforce's job states, and none for a small run with no job (the data runs thread's answer).
  c_jobs   constant text[] := array['Queued', 'Preparing', 'Processing', 'Holding', 'InProgress', 'Completed', 'Failed', 'Aborted', 'none'];
  v_run    public.switchboard_runs;
  v_action public.switchboard_actions;
  v_link   public.switchboard_run_links;
  v_row    public.switchboard_run_requests;
  -- 261: the logic kind and the removal page.
  v_logic  boolean;
  v_input  text;
  v_steps  text[];
  v_rm_id  uuid;
  v_left_cls boolean;
  v_left_file boolean;
  -- 262: the job check in steps, and the Id file states a logic run may report.
  v_job_ok  boolean;
  v_id_files text[];
begin
  if p_outcome is null or jsonb_typeof(p_outcome) <> 'object' then
    raise exception 'switchboard_record_run_outcome: the outcome must be a JSON object.' using errcode = '22023';
  end if;
  if octet_length(p_outcome::text) > 65536 then
    raise exception 'switchboard_record_run_outcome: the outcome is over 64 KB (% bytes).', octet_length(p_outcome::text) using errcode = '22023';
  end if;
  select * into v_run from public.switchboard_runs where id = p_run_id;
  if v_run.id is null then
    raise exception 'switchboard_record_run_outcome: no such run (%).', p_run_id using errcode = 'P0002';
  end if;
  -- s26: a pretend run is accepted here; it must be on a pretend request (checked below, once the request is read).
  if v_run.mode not in ('real', 'pretend') then
    raise exception 'switchboard_record_run_outcome: run % is a %, not a real or pretend run.', p_run_id, v_run.mode using errcode = '55000';
  end if;
  if v_run.finished_at is null then
    raise exception 'switchboard_record_run_outcome: run % has not finished.', p_run_id using errcode = '55000';
  end if;
  select * into v_action from public.switchboard_actions where id = v_run.action_id;
  if v_action.id is null or v_action.kind <> 'sf_run' or v_action.user_id <> v_run.user_id then
    raise exception 'switchboard_record_run_outcome: run % is not a run page''s run.', p_run_id using errcode = '55000';
  end if;
  -- The link that approved this action: action_id is set only by Approve on a page that writes or pre-checks, never by a
  -- rerun (rerun_action_id) and moved to the new action by a resend.
  select * into v_link from public.switchboard_run_links
   where id::text = v_action.payload->>'link_id' and user_id = v_run.user_id and action_id = v_run.action_id;
  if v_link.id is null then
    raise exception 'switchboard_record_run_outcome: run % is not the run its link approved (a rerun, or a superseded run). Nothing was recorded.', p_run_id
      using errcode = '55000';
  end if;
  -- Lock in consume's order (the request, then the link), then read the link again: a resend may have moved its action.
  select * into v_row from public.switchboard_run_requests where id = v_link.request_id for update;
  select * into v_link from public.switchboard_run_links where id = v_link.id for update;
  if v_link.action_id is distinct from v_run.action_id then
    raise exception 'switchboard_record_run_outcome: run % is not the run its link approved (a rerun, or a superseded run). Nothing was recorded.', p_run_id
      using errcode = '55000';
  end if;
  if v_run.failure_reason = 'expired_not_picked_up' then
    raise exception 'switchboard_record_run_outcome: run % never started; it has no outcome. Nothing was recorded.', p_run_id using errcode = '55000';
  end if;
  if v_row.base_page not in ('dataop', 'undo', 'check', 'delete_test_data', 'remove_temp_code') then
    raise exception 'switchboard_record_run_outcome: run % is a % run; only a data operation, undo or check has an outcome, and a delete or removal page. Nothing was recorded.', p_run_id, v_row.base_page
      using errcode = '55000';
  end if;
  -- s31 (item e, 16.3): a check's outcome is exactly {check: {job, at_goal, at_backup, neither}}. Checked here, before
  -- the once-per-run return below, so a bad outcome is refused even on a run that already has one. A data operation's
  -- and an undo's stay shape-free. The case guards the key removal, which fails on a scalar.
  if v_row.base_page = 'check'
     and not coalesce(case when jsonb_typeof(p_outcome->'check') = 'object'
                           then (p_outcome - 'check'::text) = '{}'::jsonb
                                and ((p_outcome->'check') - array['job', 'at_goal', 'at_backup', 'neither']) = '{}'::jsonb
                                and ((p_outcome->'check') ?& array['job', 'at_goal', 'at_backup', 'neither'])
                                and jsonb_typeof(p_outcome->'check'->'job') = 'string'
                                and (p_outcome->'check'->>'job') = any(c_jobs)
                                and not exists (select 1 from unnest(array['at_goal', 'at_backup', 'neither']) k
                                                 where jsonb_typeof(p_outcome->'check'->k) is distinct from 'number'
                                                    or (p_outcome->'check'->k)::text !~ '^[0-9]{1,9}$')
                           else false end, false) then
    raise exception 'switchboard_record_run_outcome: a check''s outcome is exactly {"check": {"job", "at_goal", "at_backup", "neither"}}: job one of %, and each count a whole number, 0 or more. Nothing was recorded.', array_to_string(c_jobs, ', ')
      using errcode = '22023';
  end if;
  -- 261 (O36, 17.16 item 7): a logic data operation's outcome keeps job, input, class_kept and id_file, each in its
  -- shape (as the runner checks them first); a removal page's keeps remove {removed, test_count, id_file}, its id_file
  -- following the page's steps. Checked here, before the once-per-run return below, as a check's is. Everything else in
  -- a data operation's outcome stays shape-free. class_kept and id_file are a logic run's only.
  v_logic := v_row.base_page = 'dataop' and (v_row.request->'operation'->>'kind') = 'logic';
  v_input := v_row.request->'operation'->'class'->>'input';
  if not v_logic and v_row.base_page in ('dataop', 'undo', 'delete_test_data', 'remove_temp_code') and (p_outcome ?| array['job', 'class_kept', 'id_file']) then
    raise exception 'switchboard_record_run_outcome: job, class_kept and id_file are a logic run''s only. Nothing was recorded.' using errcode = '22023';
  end if;
  if v_logic then
    -- 262 (17.18's note): the counts are checked in steps, each its own statement, and cast only once they are whole
    -- numbers, so a fraction or a string gets this message, never Postgres's cast error. Not a CASE: with the outcome
    -- planned as a constant, a CASE's cast could still be folded, and fail, before its condition is tested.
    if (p_outcome ? 'job') then
      v_job_ok := jsonb_typeof(p_outcome->'job') = 'object';
      if coalesce(v_job_ok, false) then
        v_job_ok := ((p_outcome->'job') - array['batches_done', 'batches', 'errors']) = '{}'::jsonb
                    and ((p_outcome->'job') ?& array['batches_done', 'batches', 'errors'])
                    and not exists (select 1 from unnest(array['batches_done', 'batches', 'errors']) k
                                     where jsonb_typeof(p_outcome->'job'->k) is distinct from 'number'
                                        or (p_outcome->'job'->k)::text !~ '^[0-9]{1,9}$');
      end if;
      if coalesce(v_job_ok, false) then
        v_job_ok := ((p_outcome->'job'->>'batches_done')::bigint <= (p_outcome->'job'->>'batches')::bigint);
      end if;
    end if;
    if (p_outcome ? 'job') and not coalesce(v_job_ok, false) then
      raise exception 'switchboard_record_run_outcome: a logic run''s job is exactly {batches_done, batches, errors}, each a whole number, batches_done no more than batches. Nothing was recorded.'
        using errcode = '22023';
    end if;
    if (p_outcome ? 'input') and (p_outcome->>'input') is distinct from v_input then
      raise exception 'switchboard_record_run_outcome: input must be the logic run''s class input, %. Nothing was recorded.', coalesce(v_input, 'none') using errcode = '22023';
    end if;
    -- 262 (17.19's note, data runs): an ids-input run that stopped before upload_ids (ok true, pass false, no job)
    -- uploaded no Id file and reports none; still_left then reads no Id file. A run with a job, or a failed run (which may
    -- have died inside upload_ids), never reports none on ids input.
    if (p_outcome ? 'id_file') then
      v_id_files := case when v_input = 'ids' then array['deleted', 'left'] else array['none'] end;
      if v_input = 'ids' and not (p_outcome ? 'job')
         and coalesce((v_run.result->'ok') = 'true'::jsonb, false) and coalesce((v_run.result->'pass') = 'false'::jsonb, false) then
        v_id_files := v_id_files || 'none'::text;
      end if;
      if jsonb_typeof(p_outcome->'id_file') is distinct from 'string' or (p_outcome->>'id_file') <> all (v_id_files) then
        raise exception 'switchboard_record_run_outcome: id_file is deleted or left on ids input (none only when the run stopped before upload_ids: ok true, pass false, no job), and none on search. Nothing was recorded.'
          using errcode = '22023';
      end if;
    end if;
    if (p_outcome ? 'class_kept')
       and not coalesce(case when jsonb_typeof(p_outcome->'class_kept') = 'object'
                             then ((p_outcome->'class_kept') - array['name', 'why']) = '{}'::jsonb
                                  and (p_outcome->'class_kept'->>'name') = (v_row.request->'operation'->'class'->>'name')
                                  and jsonb_typeof(p_outcome->'class_kept'->'why') = 'string'
                                  and btrim(p_outcome->'class_kept'->>'why') <> ''
                                  and length(p_outcome->'class_kept'->>'why') <= 200
                             else false end, false) then
      raise exception 'switchboard_record_run_outcome: class_kept is exactly {name, why}: the logic run''s class, and why it is still in production, at most 200 characters. Nothing was recorded.'
        using errcode = '22023';
    end if;
  end if;
  -- A removal run that succeeded reports remove; a failed one may not (the runner asks it only of a success), and
  -- whatever it sends is checked.
  if v_row.base_page = 'remove_temp_code' and ((v_run.result->'ok') = 'true'::jsonb or (p_outcome ? 'remove')) then
    select array_remove(coalesce(array_agg(s->>'code'), '{}'), null) into v_steps
      from jsonb_array_elements(case when jsonb_typeof(v_row.request->'steps') = 'array' then v_row.request->'steps' else '[]'::jsonb end) s;
    if not coalesce(case when jsonb_typeof(p_outcome->'remove') = 'object'
                         then ((p_outcome->'remove') - array['removed', 'test_count', 'id_file']) = '{}'::jsonb
                              and ((p_outcome->'remove') ?& array['removed', 'test_count', 'id_file'])
                              and jsonb_typeof(p_outcome->'remove'->'removed') = 'array'
                              and jsonb_array_length(p_outcome->'remove'->'removed') <= 50
                              and not exists (select 1 from jsonb_array_elements(p_outcome->'remove'->'removed') x
                                               where jsonb_typeof(x) <> 'string' or btrim(x #>> '{}') = '' or length(x #>> '{}') > 120)
                              and jsonb_typeof(p_outcome->'remove'->'test_count') = 'number'
                              and (p_outcome->'remove'->'test_count')::text ~ '^[0-9]{1,9}$'
                              and (p_outcome->'remove'->>'id_file') in ('deleted', 'left', 'none')
                         else false end, false) then
      raise exception 'switchboard_record_run_outcome: a removal page''s outcome has remove {removed (the names removed, at most 50), test_count (a whole number), id_file (deleted, left or none)}. Nothing was recorded.'
        using errcode = '22023';
    end if;
    if ('delete_id_file' = any(v_steps)) <> ((p_outcome->'remove'->>'id_file') in ('deleted', 'left')) then
      raise exception 'switchboard_record_run_outcome: remove.id_file is deleted or left on a removal page that deletes the Id file, and none on one that has none to delete. Nothing was recorded.'
        using errcode = '22023';
    end if;
    if not ('remove_class' = any(v_steps))
       and exists (select 1 from jsonb_array_elements(p_outcome->'remove'->'removed') x where (x #>> '{}') not like 'dataop-ids:%') then
      raise exception 'switchboard_record_run_outcome: with only the Id file left, remove.removed names only the Id file. Nothing was recorded.' using errcode = '22023';
    end if;
  end if;
  if v_row.simulation and not v_row.pretend then
    raise exception 'switchboard_record_run_outcome: request % is a simulation; it has no outcome. Nothing was recorded.', v_row.id using errcode = '55000';
  end if;
  -- s26: a made-up outcome only on a pretend request, and a pretend request's outcome only from a pretend run.
  if (v_run.mode = 'pretend') <> v_row.pretend then
    raise exception 'switchboard_record_run_outcome: a pretend run''s outcome is kept only on a pretend request, and a pretend request''s only from a pretend run. Nothing was recorded.'
      using errcode = '55000';
  end if;
  if v_row.outcome_run_id = p_run_id then
    return jsonb_build_object('recorded', false, 'already', true, 'request_id', v_row.id);
  end if;
  -- A backstop (part 3 refuses a correction once a write ran, so a request is written once): the first write's outcome
  -- is the durable record of a real change, so another link never replaces it; only a later run of the same link (a
  -- resend) does.
  if v_row.outcome_run_id is not null and not exists (
       select 1 from public.switchboard_runs r join public.switchboard_actions a on a.id = r.action_id
        where r.id = v_row.outcome_run_id and a.payload->>'link_id' = v_link.id::text) then
    raise exception 'switchboard_record_run_outcome: request % already keeps the outcome of run %, approved through another link. Nothing was recorded.',
      v_row.id, v_row.outcome_run_id using errcode = '55000';
  end if;
  update public.switchboard_run_requests
     set outcome = p_outcome, outcome_run_id = p_run_id, outcome_recorded_at = now(), updated_at = now()
   where id = v_row.id;
  -- s35 (O24, 17.7 answer 5): a delete page's run that passed (ok true, pass true: every record found was deleted and
  -- confirmed gone) marks the pre-check's kept sets it was queued for (test_run_ids) deleted, by this request's id. The
  -- pre-check is locked after this request and its link, as consume locks it. A failed run marks nothing.
  if v_row.base_page = 'delete_test_data'
     and (v_run.result->'ok') = 'true'::jsonb and (v_run.result->'pass') = 'true'::jsonb then
    update public.switchboard_run_requests p
       set kept_test_records = (select coalesce(jsonb_agg(case when (t.e->>'run_id')::uuid = any(v_row.test_run_ids) and (t.e->>'deleted_by') is null
                                                               then t.e || jsonb_build_object('deleted_by', v_row.id::text) else t.e end
                                                          order by t.ord), '[]'::jsonb)
                                  from jsonb_array_elements(p.kept_test_records) with ordinality t(e, ord)),
           updated_at = now()
     where p.id = (v_row.request->'test_data_of'->>'request_id')::uuid and p.user_id = v_row.user_id
       and jsonb_typeof(p.kept_test_records) = 'array';
  end if;
  -- 261 (17.16 item 7): what is still left in production, read the same way the removal page's queue reads it, kept on
  -- the outcome as still_left {class, id_file}: on a logic data operation from its own outcome, and on a removal page
  -- for its logic run, this outcome counted. A later removal page is refused once nothing is left.
  if v_logic then
    select d.outcome_run_id is not null
           and (coalesce(jsonb_typeof(d.outcome->'class_kept') = 'object', false)
                or (coalesce((d.request->'temp_code'->'delete_after') = 'false'::jsonb, false) and coalesce((d.outcome ? 'job'), false)))
           and not exists (select 1 from public.switchboard_run_requests x
                            where x.user_id = d.user_id and x.base_page = 'remove_temp_code'
                              and (x.request->'removal_of'->>'request_id') = d.id::text
                              and jsonb_typeof(x.outcome->'remove'->'removed') = 'array'
                              and ((x.outcome->'remove'->'removed') ? (d.request->'operation'->'class'->>'name'))),
           d.outcome_run_id is not null and coalesce((d.outcome->>'id_file') = 'left', false)
           and not exists (select 1 from public.switchboard_run_requests x
                            where x.user_id = d.user_id and x.base_page = 'remove_temp_code'
                              and (x.request->'removal_of'->>'request_id') = d.id::text
                              and (x.outcome->'remove'->>'id_file') = 'deleted')
      into v_left_cls, v_left_file
      from public.switchboard_run_requests d where d.id = v_row.id;
    update public.switchboard_run_requests
       set outcome = outcome || jsonb_build_object('still_left', jsonb_build_object('class', coalesce(v_left_cls, false), 'id_file', coalesce(v_left_file, false)))
     where id = v_row.id;
  end if;
  if v_row.base_page = 'remove_temp_code' then
    v_rm_id := (v_row.request->'removal_of'->>'request_id')::uuid;
    select d.outcome_run_id is not null
           and (coalesce(jsonb_typeof(d.outcome->'class_kept') = 'object', false)
                or (coalesce((d.request->'temp_code'->'delete_after') = 'false'::jsonb, false) and coalesce((d.outcome ? 'job'), false)))
           and not exists (select 1 from public.switchboard_run_requests x
                            where x.user_id = d.user_id and x.base_page = 'remove_temp_code'
                              and (x.request->'removal_of'->>'request_id') = d.id::text
                              and jsonb_typeof(x.outcome->'remove'->'removed') = 'array'
                              and ((x.outcome->'remove'->'removed') ? (d.request->'operation'->'class'->>'name'))),
           d.outcome_run_id is not null and coalesce((d.outcome->>'id_file') = 'left', false)
           and not exists (select 1 from public.switchboard_run_requests x
                            where x.user_id = d.user_id and x.base_page = 'remove_temp_code'
                              and (x.request->'removal_of'->>'request_id') = d.id::text
                              and (x.outcome->'remove'->>'id_file') = 'deleted')
      into v_left_cls, v_left_file
      from public.switchboard_run_requests d where d.id = v_rm_id;
    update public.switchboard_run_requests
       set outcome = outcome || jsonb_build_object('still_left', jsonb_build_object('class', coalesce(v_left_cls, false), 'id_file', coalesce(v_left_file, false)))
     where id = v_row.id;
    -- The logic run's own still_left follows (cold review), so both rows say the same.
    update public.switchboard_run_requests
       set outcome = outcome || jsonb_build_object('still_left', jsonb_build_object('class', coalesce(v_left_cls, false), 'id_file', coalesce(v_left_file, false))),
           updated_at = now()
     where id = v_rm_id and user_id = v_row.user_id and outcome is not null;
  end if;
  return jsonb_build_object('recorded', true, 'already', false, 'request_id', v_row.id);
end;
$$;
revoke all on function public.switchboard_record_run_outcome(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.switchboard_record_run_outcome(uuid, jsonb) to service_role;


-- ============================================================================
-- 2. The function's comment: 262 adds one sentence, once.
-- ============================================================================
do $$
declare
  v_old text := coalesce(obj_description('public.switchboard_record_run_outcome(uuid, jsonb)'::regprocedure, 'pg_proc'), '');
begin
  if position('262:' in v_old) = 0 then
    execute format('comment on function public.switchboard_record_run_outcome(uuid, jsonb) is %L',
      btrim(v_old || ' 262: takes id_file none on an ids-input logic run that stopped before upload_ids (ok true, pass false, no job); refuses a fractional or non-number job count with its own message.'));
  end if;
end;
$$;

-- ============================================================================
-- 3. Smoke check: reaches both changed lines, then undoes everything.
-- ============================================================================
-- As 261's: PL/pgSQL plans an expression only the first time it reaches it, so each call below reaches a line this
-- migration changed. It runs as Alex (auth.uid() from the JWT claims), on one logic data operation in a smoke-262
-- project that it queues and approves itself; the runs are made by hand, all on that one link, so each kept outcome
-- replaces the last. Everything is undone by raising a sentinel caught by name.
do $$
declare
  c_alex   constant uuid := '26f0707f-b586-4a3e-841c-8c313d6ab1e5';
  c_ready  constant jsonb := '{"answer": "running", "panel": true, "helper": true}';
  c_prod   constant jsonb := '{"alias": "smoke-prod", "org_type": "production", "role": "target"}';
  c_sb     constant jsonb := '{"alias": "smoke-sb", "org_type": "sandbox", "role": "rehearsal"}';
  c_commit constant text := '4f9c2ab71d03e5c8';
  c_pre_steps constant jsonb := '[{"code": "count_filter"}, {"code": "login_can_change"}, {"code": "list_automation"}, {"code": "save_backup"}, {"code": "confirm_sandbox_code"}, {"code": "run_sandbox_tests"}, {"code": "create_test"}, {"code": "rehearse_operation"}, {"code": "check_predicted"}, {"code": "check_search_count"}, {"code": "rehearse_remove"}, {"code": "delete_test"}]';
  c_op_steps  constant jsonb := '[{"code": "still_match_backup"}, {"code": "login_can_write"}, {"code": "automation_unchanged"}, {"code": "validate_class"}, {"code": "deploy_class"}, {"code": "confirm_reviewed_code"}, {"code": "type_count"}, {"code": "upload_ids"}, {"code": "write"}, {"code": "read_back"}, {"code": "remove_class"}, {"code": "delete_id_file"}, {"code": "save_results"}]';
  v_ev     jsonb;
  v_lp     jsonb;
  v_p      jsonb;
  v_tok    text;
  v_pre    uuid;
  v_dop    uuid;
  v_rev    uuid;
  v_act    uuid;
  v_run    uuid;
  v_msg    text;
  v_state  text;
  v_left   jsonb;
  v_calls  integer := 0;
begin
  begin
    perform set_config('request.jwt.claim.sub', c_alex::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_alex, 'role', 'authenticated')::text, true);
    v_ev := (select jsonb_agg(jsonb_build_object('check', c.k, 'org', c.o, 'passed_at', now())
                              || (case when c.k = 'rehearsal' then jsonb_build_object('commit', c_commit) else '{}'::jsonb end))
               from (values ('count', 'production'), ('login', 'production'), ('automation', 'production'),
                            ('backup', 'production'), ('sample', 'production'), ('rehearsal', 'sandbox')) c(k, o))
            || jsonb_build_array(jsonb_build_object('check', 'tests', 'org', 'sandbox', 'count', 14, 'commit', c_commit, 'passed_at', now()));
    v_lp := jsonb_build_object(
      'page', 'precheck', 'project_code', 'smoke-262-a', 'run_tag', 'smoke-262-a-s1-ab12', 'headline', 'SMOKE: 262', 'simulation', false,
      'problem', '{"label": "P1", "sentence": "A smoke check."}'::jsonb, 'side_effects', 'None, a smoke check.',
      'orgs', jsonb_build_array(c_prod, c_sb),
      'operation', jsonb_build_object('kind', 'logic', 'object', 'Gift__c', 'object_label', 'Gift', 'fields', '["Stage__c"]'::jsonb,
                                      'class', jsonb_build_object('name', 'SmokeFixBatch', 'test_class', 'SmokeFixBatchTest', 'commit', c_commit, 'input', 'ids',
                                                                  'files', '["force-app/main/default/classes/SmokeFixBatch.cls"]'::jsonb)),
      'selected_by', '{"kind": "filter", "text": "Pledged gifts."}'::jsonb,
      'counts', '{"expected": 3, "total": 3}'::jsonb,
      'temp_code', '{"delete_after": true, "from": "client", "removal_test": "SmokeOtherTest"}'::jsonb,
      'predicted', '{"test_records": [{"label": "T1", "before": {"Stage__c": "Pledged"}, "after": {"Stage__c": "Received"}}], "counts": {"before": 3, "goal": 3, "knock_on": 0}}'::jsonb,
      'undo', '{"level": "backup_only", "cannot_undo": ["Rollups recalculate twice."]}'::jsonb,
      'steps', c_pre_steps);
    v_pre := (public.switchboard_queue_run_request(v_lp)->>'request_id')::uuid;
    update public.switchboard_run_requests set evidence = v_ev where id = v_pre;
    insert into public.switchboard_code_reviews (user_id, request_id, commit, review, status)
    values (c_alex, v_pre, c_commit, '{}'::jsonb, 'reviewed') returning id into v_rev;
    v_dop := (public.switchboard_queue_run_request(v_lp || jsonb_build_object('page', 'dataop', 'orgs', jsonb_build_array(c_prod), 'pre_check_request_id', v_pre,
               'steps', c_op_steps, 'code_review', jsonb_build_object('review_id', v_rev, 'commit', c_commit)))->>'request_id')::uuid;
    v_tok := substring(public.switchboard_issue_run_link(v_dop)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tok);
    v_act := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, 3)->>'action_id')::uuid;
    update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_act;

    -- ---- item 1: id_file none on ids input, only when the run stopped before upload_ids ----
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'smoke check', '{"ok": true, "pass": false}', now(), now()) returning id into v_run;
    perform public.switchboard_record_run_outcome(v_run, '{"changed": 0, "input": "ids", "id_file": "none", "class_kept": {"name": "SmokeFixBatch", "why": "the run stopped at the typed count"}}'::jsonb);
    v_left := (select outcome->'still_left' from public.switchboard_run_requests where id = v_dop);
    if v_left is distinct from '{"class": true, "id_file": false}'::jsonb then
      raise exception 'smoke check: outcome, id_file none before upload_ids is kept with no Id file left (got %)', v_left;
    end if;
    v_calls := v_calls + 1;

    v_msg := null; v_state := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"job": {"batches_done": 1, "batches": 7, "errors": 0}, "input": "ids", "id_file": "none"}'::jsonb);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '22023' or v_msg not like '%id_file is deleted or left on ids input%' then
      raise exception 'smoke check: outcome, id_file none with a job (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;

    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'smoke check', '{"ok": false}', now(), now()) returning id into v_run;
    v_msg := null; v_state := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"input": "ids", "id_file": "none"}'::jsonb);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '22023' or v_msg not like '%id_file is deleted or left on ids input%' then
      raise exception 'smoke check: outcome, id_file none on a failed run (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;

    -- ---- item 2: a job's counts, checked before any cast ----
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'smoke check', '{"ok": true, "pass": true}', now(), now()) returning id into v_run;
    v_msg := null; v_state := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"job": {"batches_done": 1.5, "batches": 7, "errors": 0}, "input": "ids", "id_file": "deleted"}'::jsonb);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '22023' or v_msg not like '%a logic run''s job is exactly%' then
      raise exception 'smoke check: outcome, a fractional job count (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;

    v_msg := null; v_state := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"job": {"batches_done": "3", "batches": 7, "errors": 0}, "input": "ids", "id_file": "deleted"}'::jsonb);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '22023' or v_msg not like '%a logic run''s job is exactly%' then
      raise exception 'smoke check: outcome, a job count as a string (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;

    v_msg := null; v_state := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"job": {"batches_done": 7, "batches": 7, "errors": 0}, "input": "ids", "id_file": "none"}'::jsonb);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '22023' or v_msg not like '%id_file is deleted or left on ids input%' then
      raise exception 'smoke check: outcome, id_file none on a run that passed (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;

    perform public.switchboard_record_run_outcome(v_run, '{"changed": 3, "job": {"batches_done": 7, "batches": 7, "errors": 0}, "input": "ids", "id_file": "deleted"}'::jsonb);
    v_left := (select outcome->'still_left' from public.switchboard_run_requests where id = v_dop);
    if v_left is distinct from '{"class": false, "id_file": false}'::jsonb then
      raise exception 'smoke check: outcome, a whole job is kept and nothing is left (got %)', v_left;
    end if;
    v_calls := v_calls + 1;

    raise exception 'logic_fixes_smoke_undo';
  exception when others then
    if sqlerrm <> 'logic_fixes_smoke_undo' then raise; end if;
  end;
  raise notice '262 smoke check: % calls as expected; everything undone.', v_calls;
end;
$$;

-- ============================================================================
-- 4. Result: must say CONFORMANT. Then run supabase/tests/sb3_pages-h6v/13_logic_fixes_test.sql with --test.
-- ============================================================================
select public.platform_check_conformance() as conformance;
