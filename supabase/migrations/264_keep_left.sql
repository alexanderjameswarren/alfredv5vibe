-- 264 (numbered at s44 by claims.cmd number-migration), sb3_pages-h6v s44: what an earlier run left stays left
-- (spec 17.20's open item; 17.24).
-- Schema change: one function replaced; no table, column or data change.
-- The replaced body is the live one (md5 of prosrc 3cbfa448476e77021fe3a7692fe7fc6a, 263's, checked against live on
-- 2026-11-30, s44), changed only for: when a resend's run replaces a logic data operation's outcome, what the earlier
-- run left (its class, its Id file), read as still_left reads it (less what removal pages confirmed gone), is kept on
-- the new outcome: the class as class_kept (the earlier one, or one saying an earlier run left it), the file as
-- id_file left, the run's own report kept as id_file_reported, and left_kept_from_run naming the earlier run. What
-- the new run left itself counts as before, so a resend may still record that it left more. Queue, consume and retry
-- read what is left from the stored outcome, so they need no change.
-- Everything else in the function, its grants and its earlier comment are unchanged; its comment gains a "264:"
-- sentence once.
-- Ends with a smoke check (undone) and the conformance check.
-- Test: supabase/tests/sb3_pages-h6v/15_keep_left_test.sql, with --test, after this is applied.

-- ============================================================================
-- 1. switchboard_record_run_outcome: 263's, keeping what an earlier run left.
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
  -- 263: the removal page's remove, checked in steps; already_gone.
  v_rm_ok   boolean;
  v_removed jsonb;
  v_gone    jsonb;
  v_file_gone boolean;
  v_file_name text;
  v_idf_ok  boolean;
  -- 264: what an earlier run of this link left, kept when a resend replaces its outcome.
  v_new     jsonb;
  v_prev_cls boolean;
  v_prev_file boolean;
  v_prev_kept jsonb;
  v_prev_from text;
  v_carried boolean := false;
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
    -- 263 (the hub and data runs): remove {removed, already_gone, test_count, id_file}. removed is what this run removed
    -- from production; already_gone (optional, so the runner before s43b still works) is what find_kept_class found
    -- already gone; each a list of names, at most 50, checked alike, never both naming one thing. The checks run in
    -- steps, each its own statement, so a list is read as one only after its type is known.
    v_rm_ok := jsonb_typeof(p_outcome->'remove') = 'object';
    if coalesce(v_rm_ok, false) then
      v_rm_ok := ((p_outcome->'remove') - array['removed', 'already_gone', 'test_count', 'id_file']) = '{}'::jsonb
                 and ((p_outcome->'remove') ?& array['removed', 'test_count', 'id_file'])
                 and jsonb_typeof(p_outcome->'remove'->'removed') = 'array'
                 and jsonb_typeof(coalesce(p_outcome->'remove'->'already_gone', '[]'::jsonb)) = 'array'
                 and jsonb_typeof(p_outcome->'remove'->'test_count') = 'number'
                 and (p_outcome->'remove'->'test_count')::text ~ '^[0-9]{1,9}$'
                 and (p_outcome->'remove'->>'id_file') in ('deleted', 'left', 'none');
    end if;
    if coalesce(v_rm_ok, false) then
      v_removed := p_outcome->'remove'->'removed';
      v_gone := coalesce(p_outcome->'remove'->'already_gone', '[]'::jsonb);
      v_rm_ok := jsonb_array_length(v_removed) <= 50 and jsonb_array_length(v_gone) <= 50
                 and not exists (select 1 from jsonb_array_elements(v_removed || v_gone) x
                                  where jsonb_typeof(x) <> 'string' or btrim(x #>> '{}') = '' or length(x #>> '{}') > 120);
    end if;
    if not coalesce(v_rm_ok, false) then
      raise exception 'switchboard_record_run_outcome: a removal page''s outcome has remove {removed (the names removed, at most 50), already_gone (optional: the names found already gone, at most 50), test_count (a whole number), id_file (deleted, left or none)}. Nothing was recorded.'
        using errcode = '22023';
    end if;
    if exists (select 1 from jsonb_array_elements_text(v_removed) a join jsonb_array_elements_text(v_gone) b on a = b) then
      raise exception 'switchboard_record_run_outcome: a name is in remove.removed or in remove.already_gone, never both. Nothing was recorded.' using errcode = '22023';
    end if;
    -- The Id file: deleted or left only when this run tried to delete it; none, with its name in already_gone, when it
    -- was found already gone; none on a page with no Id file to delete, which finds no file gone. Its name is the logic
    -- run's, dataop-ids:<Class>:<run key> (cold review): any other Id file name is refused, so what is left, which
    -- matches the prefix, can close only this file.
    v_file_name := 'dataop-ids:' || coalesce(v_row.request->'operation'->'class'->>'name', '?') || ':' || coalesce(v_row.request->'removal_of'->>'run_tag', '?');
    if exists (select 1 from jsonb_array_elements_text(v_removed || v_gone) x where x like 'dataop-ids:%' and x <> v_file_name) then
      raise exception 'switchboard_record_run_outcome: the Id file is named %, the logic run''s; remove names no other Id file. Nothing was recorded.', v_file_name
        using errcode = '22023';
    end if;
    v_file_gone := v_gone ? v_file_name;
    if v_file_gone then
      v_idf_ok := 'delete_id_file' = any(v_steps) and (p_outcome->'remove'->>'id_file') = 'none';
    elsif 'delete_id_file' = any(v_steps) then
      v_idf_ok := (p_outcome->'remove'->>'id_file') in ('deleted', 'left');
    else
      v_idf_ok := (p_outcome->'remove'->>'id_file') = 'none';
    end if;
    if not coalesce(v_idf_ok, false) then
      raise exception 'switchboard_record_run_outcome: remove.id_file is deleted or left on a removal page that deletes the Id file (none when the file was found already gone, its name in already_gone), and none on one that has none to delete. Nothing was recorded.'
        using errcode = '22023';
    end if;
    if not ('remove_class' = any(v_steps))
       and exists (select 1 from jsonb_array_elements_text(v_removed || v_gone) x where x not like 'dataop-ids:%') then
      raise exception 'switchboard_record_run_outcome: with only the Id file left, remove.removed (and remove.already_gone) names only the Id file. Nothing was recorded.' using errcode = '22023';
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
  -- 264 (17.20's open item): a resend's outcome replaces the earlier one, but never what that earlier run left. On a
  -- logic data operation whose earlier outcome (another run of this link) still left the class or the Id file, read
  -- the same way as below (less what removal pages confirmed gone), the new outcome keeps it: the class as class_kept
  -- (the earlier one, or one saying so), the file as id_file left with the run's own report kept as id_file_reported.
  -- What the new run left itself counts as before, so a resend may still record that it left more.
  v_new := p_outcome;
  -- Cold review: these keys are the database's own, never a run's.
  if v_logic and (p_outcome ?| array['left_kept_from_run', 'id_file_reported']) then
    raise exception 'switchboard_record_run_outcome: left_kept_from_run and id_file_reported are kept by the database, never sent by a run. Nothing was recorded.' using errcode = '22023';
  end if;
  if v_logic and v_row.outcome_run_id is not null then
    select d.outcome_run_id is not null
           and (coalesce(jsonb_typeof(d.outcome->'class_kept') = 'object', false)
                or (coalesce((d.request->'temp_code'->'delete_after') = 'false'::jsonb, false) and coalesce((d.outcome ? 'job'), false)))
           and not exists (select 1 from public.switchboard_run_requests x
                            where x.user_id = d.user_id and x.base_page = 'remove_temp_code'
                              and (x.request->'removal_of'->>'request_id') = d.id::text
                              and ((jsonb_typeof(x.outcome->'remove'->'removed') = 'array' and ((x.outcome->'remove'->'removed') ? (d.request->'operation'->'class'->>'name')))
                                   or (jsonb_typeof(x.outcome->'remove'->'already_gone') = 'array' and ((x.outcome->'remove'->'already_gone') ? (d.request->'operation'->'class'->>'name'))))),
           d.outcome_run_id is not null and coalesce((d.outcome->>'id_file') = 'left', false)
           and not exists (select 1 from public.switchboard_run_requests x
                            where x.user_id = d.user_id and x.base_page = 'remove_temp_code'
                              and (x.request->'removal_of'->>'request_id') = d.id::text
                              and ((x.outcome->'remove'->>'id_file') = 'deleted'
                                   or exists (select 1 from jsonb_array_elements_text(case when jsonb_typeof(x.outcome->'remove'->'already_gone') = 'array' then x.outcome->'remove'->'already_gone' else '[]'::jsonb end) g
                                               where g like 'dataop-ids:%'))),
           case when jsonb_typeof(d.outcome->'class_kept') = 'object' then d.outcome->'class_kept' end,
           -- Cold review: on a chain of resends, the run that first left it.
           coalesce(d.outcome->>'left_kept_from_run', v_row.outcome_run_id::text)
      into v_prev_cls, v_prev_file, v_prev_kept, v_prev_from
      from public.switchboard_run_requests d where d.id = v_row.id;
    if coalesce(v_prev_cls, false)
       and not coalesce(jsonb_typeof(p_outcome->'class_kept') = 'object', false)
       and not (coalesce((v_row.request->'temp_code'->'delete_after') = 'false'::jsonb, false) and (p_outcome ? 'job')) then
      v_new := v_new || jsonb_build_object('class_kept', coalesce(v_prev_kept,
                 jsonb_build_object('name', v_row.request->'operation'->'class'->>'name',
                                    'why', 'an earlier run of this data operation left it in production')));
      v_carried := true;
    end if;
    if coalesce(v_prev_file, false) and (p_outcome->>'id_file') is distinct from 'left' then
      v_new := v_new || jsonb_build_object('id_file', 'left', 'id_file_reported', coalesce(p_outcome->'id_file', 'null'::jsonb));
      v_carried := true;
    end if;
    if v_carried then
      v_new := v_new || jsonb_build_object('left_kept_from_run', v_prev_from);
    end if;
  end if;
  update public.switchboard_run_requests
     set outcome = v_new, outcome_run_id = p_run_id, outcome_recorded_at = now(), updated_at = now()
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
                              and ((jsonb_typeof(x.outcome->'remove'->'removed') = 'array' and ((x.outcome->'remove'->'removed') ? (d.request->'operation'->'class'->>'name')))
                                   -- 263: or found already gone by an earlier removal page.
                                   or (jsonb_typeof(x.outcome->'remove'->'already_gone') = 'array' and ((x.outcome->'remove'->'already_gone') ? (d.request->'operation'->'class'->>'name'))))),
           d.outcome_run_id is not null and coalesce((d.outcome->>'id_file') = 'left', false)
           and not exists (select 1 from public.switchboard_run_requests x
                            where x.user_id = d.user_id and x.base_page = 'remove_temp_code'
                              and (x.request->'removal_of'->>'request_id') = d.id::text
                              and ((x.outcome->'remove'->>'id_file') = 'deleted'
                                   -- 263: or the Id file found already gone (its name in already_gone).
                                   or exists (select 1 from jsonb_array_elements_text(case when jsonb_typeof(x.outcome->'remove'->'already_gone') = 'array' then x.outcome->'remove'->'already_gone' else '[]'::jsonb end) g
                                               where g like 'dataop-ids:%')))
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
                              and ((jsonb_typeof(x.outcome->'remove'->'removed') = 'array' and ((x.outcome->'remove'->'removed') ? (d.request->'operation'->'class'->>'name')))
                                   -- 263: or found already gone by an earlier removal page.
                                   or (jsonb_typeof(x.outcome->'remove'->'already_gone') = 'array' and ((x.outcome->'remove'->'already_gone') ? (d.request->'operation'->'class'->>'name'))))),
           d.outcome_run_id is not null and coalesce((d.outcome->>'id_file') = 'left', false)
           and not exists (select 1 from public.switchboard_run_requests x
                            where x.user_id = d.user_id and x.base_page = 'remove_temp_code'
                              and (x.request->'removal_of'->>'request_id') = d.id::text
                              and ((x.outcome->'remove'->>'id_file') = 'deleted'
                                   -- 263: or the Id file found already gone (its name in already_gone).
                                   or exists (select 1 from jsonb_array_elements_text(case when jsonb_typeof(x.outcome->'remove'->'already_gone') = 'array' then x.outcome->'remove'->'already_gone' else '[]'::jsonb end) g
                                               where g like 'dataop-ids:%')))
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
-- 2. The function's comment: 264 adds one sentence, once.
-- ============================================================================
do $$
declare
  v_old text := coalesce(obj_description('public.switchboard_record_run_outcome(uuid, jsonb)'::regprocedure, 'pg_proc'), '');
begin
  if position('264:' in v_old) = 0 then
    execute format('comment on function public.switchboard_record_run_outcome(uuid, jsonb) is %L',
      btrim(v_old || ' 264: a resend''s outcome on a logic data operation keeps what the earlier run left (class_kept, id_file left, left_kept_from_run) until a removal page confirms it gone.'));
  end if;
end;
$$;

-- ============================================================================
-- 3. Smoke check: reaches the changed lines, then undoes everything.
-- ============================================================================
-- As 263's: it runs as Alex (auth.uid() from the JWT claims), in a smoke-264 project: one logic data operation whose
-- first run stopped and left its class and Id file; a resend that stopped before upload_ids reports none, and what
-- the first run left stays left; a removal page finds it all gone, and a later resend keeps nothing. Runs are made by
-- hand, all on the one link. Everything is undone by raising a sentinel caught by name.
do $$
declare
  c_alex   constant uuid := '26f0707f-b586-4a3e-841c-8c313d6ab1e5';
  c_ready  constant jsonb := '{"answer": "running", "panel": true, "helper": true}';
  c_prod   constant jsonb := '{"alias": "smoke-prod", "org_type": "production", "role": "target"}';
  c_sb     constant jsonb := '{"alias": "smoke-sb", "org_type": "sandbox", "role": "rehearsal"}';
  c_commit constant text := '4f9c2ab71d03e5c8';
  c_file   constant text := 'dataop-ids:SmokeFixBatch:smoke-264-a-s1-ab12';
  c_pre_steps constant jsonb := '[{"code": "count_filter"}, {"code": "login_can_change"}, {"code": "list_automation"}, {"code": "save_backup"}, {"code": "confirm_sandbox_code"}, {"code": "run_sandbox_tests"}, {"code": "create_test"}, {"code": "rehearse_operation"}, {"code": "check_predicted"}, {"code": "check_search_count"}, {"code": "rehearse_remove"}, {"code": "delete_test"}]';
  c_op_steps  constant jsonb := '[{"code": "still_match_backup"}, {"code": "login_can_write"}, {"code": "automation_unchanged"}, {"code": "validate_class"}, {"code": "deploy_class"}, {"code": "confirm_reviewed_code"}, {"code": "type_count"}, {"code": "upload_ids"}, {"code": "write"}, {"code": "read_back"}, {"code": "remove_class"}, {"code": "delete_id_file"}, {"code": "save_results"}]';
  c_full   constant jsonb := '[{"code": "find_kept_class"}, {"code": "validate_removal"}, {"code": "type_count"}, {"code": "remove_class"}, {"code": "delete_id_file"}, {"code": "confirm_gone"}, {"code": "save_results"}]';
  v_ev     jsonb;
  v_cls    jsonb;
  v_lp     jsonb;
  v_p      jsonb;
  v_tok    text;
  v_pre    uuid;
  v_dop    uuid;
  v_rev    uuid;
  v_rm     uuid;
  v_act    uuid;
  v_ract   uuid;
  v_run1   uuid;
  v_run    uuid;
  v_out    jsonb;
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
    v_cls := jsonb_build_object('name', 'SmokeFixBatch', 'test_class', 'SmokeFixBatchTest', 'commit', c_commit, 'input', 'ids',
                                'files', '["force-app/main/default/classes/SmokeFixBatch.cls"]'::jsonb);
    v_lp := jsonb_build_object(
      'page', 'precheck', 'project_code', 'smoke-264-a', 'run_tag', 'smoke-264-a-s1-ab12', 'headline', 'SMOKE: 264', 'simulation', false,
      'problem', '{"label": "P1", "sentence": "A smoke check."}'::jsonb, 'side_effects', 'None, a smoke check.',
      'orgs', jsonb_build_array(c_prod, c_sb),
      'operation', jsonb_build_object('kind', 'logic', 'object', 'Gift__c', 'object_label', 'Gift', 'fields', '["Stage__c"]'::jsonb, 'class', v_cls),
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
    update public.switchboard_actions set picked_up_at = now(), status = 'failed' where id = v_act;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'smoke check', '{"ok": false}', now(), now()) returning id into v_run1;
    perform public.switchboard_record_run_outcome(v_run1, '{"changed": 400, "job": {"batches_done": 2, "batches": 7, "errors": 1}, "input": "ids", "id_file": "left", "class_kept": {"name": "SmokeFixBatch", "why": "the batch job stopped"}}'::jsonb);

    -- A resend that stopped before upload_ids reports no file and no class: what the first run left stays.
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'smoke check', '{"ok": true, "pass": false}', now(), now()) returning id into v_run;
    perform public.switchboard_record_run_outcome(v_run, '{"changed": 0, "input": "ids", "id_file": "none"}'::jsonb);
    v_out := (select outcome from public.switchboard_run_requests where id = v_dop);
    if (v_out->'still_left') is distinct from '{"class": true, "id_file": true}'::jsonb
       or (v_out->>'id_file') is distinct from 'left' or (v_out->>'id_file_reported') is distinct from 'none'
       or (v_out->'class_kept'->>'name') is distinct from 'SmokeFixBatch' or (v_out->>'left_kept_from_run') is distinct from v_run1::text then
      raise exception 'smoke check: outcome, a resend keeps what the earlier run left (got %)', v_out;
    end if;
    v_calls := v_calls + 1;

    -- A removal page finds it all gone; then a later resend keeps nothing.
    v_rm := (public.switchboard_queue_run_request(jsonb_build_object(
      'page', 'remove_temp_code', 'project_code', 'smoke-264-a', 'run_tag', 'smoke-264-a-s6-ef78', 'headline', 'SMOKE: 264 REMOVAL', 'simulation', false,
      'problem', '{"label": "P1", "sentence": "A smoke check."}'::jsonb, 'side_effects', 'None, a smoke check.',
      'orgs', jsonb_build_array(c_prod),
      'operation', jsonb_build_object('kind', 'remove_class', 'object', 'Gift__c', 'object_label', 'Gift', 'class', v_cls - 'input'::text),
      'removal_of', jsonb_build_object('request_id', v_dop, 'run_tag', 'smoke-264-a-s1-ab12'),
      'temp_code', '{"removal_test": "SmokeOtherTest"}'::jsonb, 'steps', c_full))->>'request_id')::uuid;
    v_tok := substring(public.switchboard_issue_run_link(v_rm)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tok);
    v_ract := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, null)->>'action_id')::uuid;
    update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_ract;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_ract, 'real', 'smoke check', '{"ok": true, "pass": true}', now(), now()) returning id into v_run;
    perform public.switchboard_record_run_outcome(v_run, jsonb_build_object('remove', jsonb_build_object('removed', '[]'::jsonb,
              'already_gone', jsonb_build_array('SmokeFixBatch', 'SmokeFixBatchTest', c_file), 'test_count', 0, 'id_file', 'none')));
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'smoke check', '{"ok": true, "pass": false}', now(), now()) returning id into v_run;
    perform public.switchboard_record_run_outcome(v_run, '{"changed": 0, "input": "ids", "id_file": "none"}'::jsonb);
    v_out := (select outcome from public.switchboard_run_requests where id = v_dop);
    if (v_out->'still_left') is distinct from '{"class": false, "id_file": false}'::jsonb or (v_out ? 'left_kept_from_run') or (v_out->>'id_file') is distinct from 'none' then
      raise exception 'smoke check: outcome, a resend after the removal keeps nothing (got %)', v_out;
    end if;
    v_calls := v_calls + 1;

    raise exception 'keep_left_smoke_undo';
  exception when others then
    if sqlerrm <> 'keep_left_smoke_undo' then raise; end if;
  end;
  raise notice '264 smoke check: % calls as expected; everything undone.', v_calls;
end;
$$;

-- ============================================================================
-- 4. Result: must say CONFORMANT. Then run supabase/tests/sb3_pages-h6v/15_keep_left_test.sql with --test.
-- ============================================================================
select public.platform_check_conformance() as conformance;
