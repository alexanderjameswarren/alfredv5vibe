-- _pending_ (numbered at s12's database step, after the reads migration), sb3_runpages-w4p 7b.1 s13: still_left after
-- Check results (item 3) and a code review's repo required (item 5). Held with the reads: it ships at s12, with the
-- runner, mcp and switchboard-run-pages deploys.
--
--   0. A guard: each function replaced or called below is still the body this file was written against (prosrc md5,
--      CRLF read as LF, measured live on 2026-12-05): 269's record_run_outcome and record_code_review, and 270's
--      check_results_gone. If any differs, nothing in this file runs.
--   1. switchboard_record_run_outcome: 269's, with what a passed Check results removed counted as gone
--      (switchboard_check_results_gone) in its three still_left reads and in 264's carry-forward of what an earlier run
--      left. Before, a class or Id file the batch's finish() removed still read as left until a removal page ran.
--   2. switchboard_refresh_still_left(uuid), new, service role only (the runner, after a Check results run): recomputes
--      the logic request's outcome.still_left, the same way, once a Check results run has finished; its removal pages'
--      still_left follows, as record_run_outcome keeps both. Nothing to refresh (no outcome yet, or the run didn't pass)
--      returns refreshed false and changes nothing.
--   3. switchboard_record_code_review: 269's, now requiring repo, the client repo's absolute folder the desktop helper
--      diffs in (1 to 240 characters, as switchboard_record_code_diff takes it), so the runner's code_diff always has it.
--      Reviews already recorded keep what they have (s13 Q5: the one old row with no repo is left alone).
-- Grants are restated; anon gets nothing. Ends with a smoke check (undone) and the conformance check.
-- Test: supabase/tests/sb3_runpages-w4p/6_still_left_repo_test.sql, with --test, after this is applied.

-- ============================================================================
-- 0. Guard: the live bodies are the ones this file replaces or calls.
-- ============================================================================
do $$
declare
  v_want constant text[][] := array[
    ['public.switchboard_record_run_outcome(uuid, jsonb)', '04c20e7695ce2d2a4f3cc4051a609189', '269'],
    ['public.switchboard_record_code_review(uuid, jsonb)', 'f32ab8c93b1630bd42dbd8344f26c72b', '269'],
    ['public.switchboard_check_results_gone(uuid, text)', '34e7d70142cec3139cf13f7de813df2d', '270']];
  v_md5 text;
begin
  for i in 1 .. array_length(v_want, 1) loop
    select md5(replace(prosrc, E'\r\n', E'\n')) into v_md5 from pg_proc where oid = to_regprocedure(v_want[i][1]);
    if v_md5 is distinct from v_want[i][2] then
      raise exception '% is not %''s body (md5 %); nothing was changed.', v_want[i][1], v_want[i][3], coalesce(v_md5, 'none: not found');
    end if;
  end loop;
  if to_regprocedure('public.switchboard_refresh_still_left(uuid)') is not null then
    raise exception 'public.switchboard_refresh_still_left(uuid) already exists; nothing was changed.';
  end if;
end;
$$;

-- ============================================================================
-- 1. switchboard_record_run_outcome: what a passed Check results removed is gone.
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
  -- s9 (7b.1 section 7): which parts of the job were sent.
  v_job_ids boolean;
  v_job_counts boolean;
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
    -- s9 (7b.1 section 7): Start records the job it started, {id, started_at} (a Salesforce job Id, 15 or 18 characters,
    -- and an ISO time), which Check results reads; the counts {batches_done, batches, errors} may come with it, or alone
    -- as before. Any other key is refused.
    if (p_outcome ? 'job') then
      v_job_ok := jsonb_typeof(p_outcome->'job') = 'object';
      if coalesce(v_job_ok, false) then
        v_job_ids := (p_outcome->'job') ?| array['id', 'started_at'];
        v_job_counts := (p_outcome->'job') ?| array['batches_done', 'batches', 'errors'];
        v_job_ok := ((p_outcome->'job') - array['id', 'started_at', 'batches_done', 'batches', 'errors']) = '{}'::jsonb
                    and (v_job_ids or v_job_counts)
                    and (not v_job_ids or ((p_outcome->'job') ?& array['id', 'started_at']
                                           and jsonb_typeof(p_outcome->'job'->'id') = 'string'
                                           and (p_outcome->'job'->>'id') ~ '^[A-Za-z0-9]{15}([A-Za-z0-9]{3})?$'
                                           and jsonb_typeof(p_outcome->'job'->'started_at') = 'string'
                                           and (p_outcome->'job'->>'started_at') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{1,6})?(Z|[+-][0-9]{2}:[0-9]{2})$'))
                    and (not v_job_counts or ((p_outcome->'job') ?& array['batches_done', 'batches', 'errors']
                                              and not exists (select 1 from unnest(array['batches_done', 'batches', 'errors']) k
                                                               where jsonb_typeof(p_outcome->'job'->k) is distinct from 'number'
                                                                  or (p_outcome->'job'->k)::text !~ '^[0-9]{1,9}$')));
      end if;
      if coalesce(v_job_ok, false) and v_job_counts then
        v_job_ok := ((p_outcome->'job'->>'batches_done')::bigint <= (p_outcome->'job'->>'batches')::bigint);
      end if;
      -- The time is cast only once its form is known; a date that isn't one (2026-02-30) is refused here.
      if coalesce(v_job_ok, false) and v_job_ids then
        begin
          perform (p_outcome->'job'->>'started_at')::timestamptz;
        exception when others then
          v_job_ok := false;
        end;
      end if;
    end if;
    if (p_outcome ? 'job') and not coalesce(v_job_ok, false) then
      raise exception 'switchboard_record_run_outcome: a logic run''s job is {id, started_at} (the Salesforce job Id, 15 or 18 letters and digits, and an ISO time), {batches_done, batches, errors} (each a whole number, batches_done no more than batches), or both. Nothing was recorded.'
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
  -- the same way as below (less what removal pages, and (s13) a passed Check results, confirmed gone), the new outcome
  -- keeps it: the class as class_kept (the earlier one, or one saying so), the file as id_file left with the run's own
  -- report kept as id_file_reported. What the new run left itself counts as before, so a resend may still record that
  -- it left more.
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
                                   or (jsonb_typeof(x.outcome->'remove'->'already_gone') = 'array' and ((x.outcome->'remove'->'already_gone') ? (d.request->'operation'->'class'->>'name')))))
           -- s13 (item 3): or removed by a passed Check results (the batch's finish()).
           and not public.switchboard_check_results_gone(d.id, 'class'),
           d.outcome_run_id is not null and coalesce((d.outcome->>'id_file') = 'left', false)
           and not exists (select 1 from public.switchboard_run_requests x
                            where x.user_id = d.user_id and x.base_page = 'remove_temp_code'
                              and (x.request->'removal_of'->>'request_id') = d.id::text
                              and ((x.outcome->'remove'->>'id_file') = 'deleted'
                                   or exists (select 1 from jsonb_array_elements_text(case when jsonb_typeof(x.outcome->'remove'->'already_gone') = 'array' then x.outcome->'remove'->'already_gone' else '[]'::jsonb end) g
                                               where g like 'dataop-ids:%')))
           and not public.switchboard_check_results_gone(d.id, 'id_file'),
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
  -- for its logic run, this outcome counted. A later removal page is refused once nothing is left. s13 (item 3): what a
  -- passed Check results removed counts as gone, as the queue reads it (270).
  if v_logic then
    select d.outcome_run_id is not null
           and (coalesce(jsonb_typeof(d.outcome->'class_kept') = 'object', false)
                or (coalesce((d.request->'temp_code'->'delete_after') = 'false'::jsonb, false) and coalesce((d.outcome ? 'job'), false)))
           and not exists (select 1 from public.switchboard_run_requests x
                            where x.user_id = d.user_id and x.base_page = 'remove_temp_code'
                              and (x.request->'removal_of'->>'request_id') = d.id::text
                              and ((jsonb_typeof(x.outcome->'remove'->'removed') = 'array' and ((x.outcome->'remove'->'removed') ? (d.request->'operation'->'class'->>'name')))
                                   -- 263: or found already gone by an earlier removal page.
                                   or (jsonb_typeof(x.outcome->'remove'->'already_gone') = 'array' and ((x.outcome->'remove'->'already_gone') ? (d.request->'operation'->'class'->>'name')))))
           and not public.switchboard_check_results_gone(d.id, 'class'),
           d.outcome_run_id is not null and coalesce((d.outcome->>'id_file') = 'left', false)
           and not exists (select 1 from public.switchboard_run_requests x
                            where x.user_id = d.user_id and x.base_page = 'remove_temp_code'
                              and (x.request->'removal_of'->>'request_id') = d.id::text
                              and ((x.outcome->'remove'->>'id_file') = 'deleted'
                                   -- 263: or the Id file found already gone (its name in already_gone).
                                   or exists (select 1 from jsonb_array_elements_text(case when jsonb_typeof(x.outcome->'remove'->'already_gone') = 'array' then x.outcome->'remove'->'already_gone' else '[]'::jsonb end) g
                                               where g like 'dataop-ids:%')))
           and not public.switchboard_check_results_gone(d.id, 'id_file')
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
                                   or (jsonb_typeof(x.outcome->'remove'->'already_gone') = 'array' and ((x.outcome->'remove'->'already_gone') ? (d.request->'operation'->'class'->>'name')))))
           and not public.switchboard_check_results_gone(d.id, 'class'),
           d.outcome_run_id is not null and coalesce((d.outcome->>'id_file') = 'left', false)
           and not exists (select 1 from public.switchboard_run_requests x
                            where x.user_id = d.user_id and x.base_page = 'remove_temp_code'
                              and (x.request->'removal_of'->>'request_id') = d.id::text
                              and ((x.outcome->'remove'->>'id_file') = 'deleted'
                                   -- 263: or the Id file found already gone (its name in already_gone).
                                   or exists (select 1 from jsonb_array_elements_text(case when jsonb_typeof(x.outcome->'remove'->'already_gone') = 'array' then x.outcome->'remove'->'already_gone' else '[]'::jsonb end) g
                                               where g like 'dataop-ids:%')))
           and not public.switchboard_check_results_gone(d.id, 'id_file')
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

-- The function's comment gains one sentence, once.
do $$
declare
  v_old text := coalesce(obj_description('public.switchboard_record_run_outcome(uuid, jsonb)'::regprocedure, 'pg_proc'), '');
begin
  if position('7b.1 s13:' in v_old) = 0 then
    execute format('comment on function public.switchboard_record_run_outcome(uuid, jsonb) is %L',
      btrim(v_old || ' 7b.1 s13: still_left counts what a passed Check results removed as gone (switchboard_check_results_gone), as the removal page''s queue does.'));
  end if;
end;
$$;

-- ============================================================================
-- 2. switchboard_refresh_still_left: still_left again, once Check results has run.
-- ============================================================================
-- Check results records no outcome (its findings stay on its own run row, which switchboard_check_results_gone reads),
-- so without this the logic request's still_left stays as Start left it. The runner calls it after a check_results run
-- is finished. Safe to repeat: it only recomputes.
create function public.switchboard_refresh_still_left(p_run_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_run    public.switchboard_runs;
  v_action public.switchboard_actions;
  v_row    public.switchboard_run_requests;
  v_left_cls boolean;
  v_left_file boolean;
  v_left   jsonb;
begin
  select * into v_run from public.switchboard_runs where id = p_run_id;
  if v_run.id is null then
    raise exception 'switchboard_refresh_still_left: no such run (%).', p_run_id using errcode = 'P0002';
  end if;
  if v_run.mode not in ('real', 'pretend') or v_run.finished_at is null then
    raise exception 'switchboard_refresh_still_left: run % is not a finished real or pretend run. Nothing was changed.', p_run_id using errcode = '55000';
  end if;
  select * into v_action from public.switchboard_actions where id = v_run.action_id;
  if v_action.id is null or v_action.kind <> 'sf_run' or v_action.user_id <> v_run.user_id
     or (v_action.payload->>'phase') is distinct from 'check_results' then
    raise exception 'switchboard_refresh_still_left: run % is not a Check results run. Nothing was changed.', p_run_id using errcode = '55000';
  end if;
  select d.* into v_row
    from public.switchboard_run_links l
    join public.switchboard_run_requests d on d.id = l.request_id
   where l.id::text = v_action.payload->>'link_id' and l.user_id = v_run.user_id and d.user_id = v_run.user_id
   for update of d;
  if v_row.id is null or v_row.base_page <> 'dataop' or (v_row.request->'operation'->>'kind') is distinct from 'logic' then
    raise exception 'switchboard_refresh_still_left: run % is not on a logic data operation''s link. Nothing was changed.', p_run_id using errcode = '55000';
  end if;
  -- Nothing to refresh: no outcome yet, or a Check results that didn't pass (it removed nothing the database counts).
  if v_row.outcome_run_id is null or v_row.outcome is null or (v_run.result->'pass') is distinct from 'true'::jsonb then
    return jsonb_build_object('refreshed', false, 'request_id', v_row.id, 'still_left', v_row.outcome->'still_left');
  end if;
  -- The same read as switchboard_record_run_outcome's still_left.
  select d.outcome_run_id is not null
         and (coalesce(jsonb_typeof(d.outcome->'class_kept') = 'object', false)
              or (coalesce((d.request->'temp_code'->'delete_after') = 'false'::jsonb, false) and coalesce((d.outcome ? 'job'), false)))
         and not exists (select 1 from public.switchboard_run_requests x
                          where x.user_id = d.user_id and x.base_page = 'remove_temp_code'
                            and (x.request->'removal_of'->>'request_id') = d.id::text
                            and ((jsonb_typeof(x.outcome->'remove'->'removed') = 'array' and ((x.outcome->'remove'->'removed') ? (d.request->'operation'->'class'->>'name')))
                                 or (jsonb_typeof(x.outcome->'remove'->'already_gone') = 'array' and ((x.outcome->'remove'->'already_gone') ? (d.request->'operation'->'class'->>'name')))))
         and not public.switchboard_check_results_gone(d.id, 'class'),
         d.outcome_run_id is not null and coalesce((d.outcome->>'id_file') = 'left', false)
         and not exists (select 1 from public.switchboard_run_requests x
                          where x.user_id = d.user_id and x.base_page = 'remove_temp_code'
                            and (x.request->'removal_of'->>'request_id') = d.id::text
                            and ((x.outcome->'remove'->>'id_file') = 'deleted'
                                 or exists (select 1 from jsonb_array_elements_text(case when jsonb_typeof(x.outcome->'remove'->'already_gone') = 'array' then x.outcome->'remove'->'already_gone' else '[]'::jsonb end) g
                                             where g like 'dataop-ids:%')))
         and not public.switchboard_check_results_gone(d.id, 'id_file')
    into v_left_cls, v_left_file
    from public.switchboard_run_requests d where d.id = v_row.id;
  v_left := jsonb_build_object('class', coalesce(v_left_cls, false), 'id_file', coalesce(v_left_file, false));
  update public.switchboard_run_requests
     set outcome = outcome || jsonb_build_object('still_left', v_left), updated_at = now()
   where id = v_row.id;
  -- Its removal pages' still_left follows, as record_run_outcome keeps both rows saying the same.
  update public.switchboard_run_requests
     set outcome = outcome || jsonb_build_object('still_left', v_left), updated_at = now()
   where user_id = v_row.user_id and base_page = 'remove_temp_code' and outcome is not null
     and (request->'removal_of'->>'request_id') = v_row.id::text;
  return jsonb_build_object('refreshed', true, 'request_id', v_row.id, 'still_left', v_left);
end;
$$;
revoke all on function public.switchboard_refresh_still_left(uuid) from public, anon, authenticated;
grant execute on function public.switchboard_refresh_still_left(uuid) to service_role;
comment on function public.switchboard_refresh_still_left(uuid) is
  '7b.1 s13 (item 3): after a Check results run (an sf_run with payload phase check_results) has finished, recompute the logic request''s outcome.still_left, counting what a passed Check results removed as gone, and its removal pages'' with it. Returns {refreshed, request_id, still_left}; refreshed false, nothing changed, when the request has no outcome yet or the run didn''t pass. Service role only (switchboard-runner).';

-- ============================================================================
-- 3. switchboard_record_code_review: repo required.
-- ============================================================================
create or replace function public.switchboard_record_code_review(p_request_id uuid, p_review jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user   uuid := auth.uid();
  v_commit text := p_review->>'commit';
  v_full   text := p_review->>'commit_full';
  v_id     uuid;
  v_super  integer;
  v_ok     boolean;
begin
  if v_user is null then
    raise exception 'switchboard_record_code_review: no signed-in user.' using errcode = '28000';
  end if;
  if not exists (select 1 from public.switchboard_run_requests where id = p_request_id and user_id = v_user) then
    raise exception 'switchboard_record_code_review: no such request.' using errcode = 'P0002';
  end if;
  if jsonb_typeof(p_review) is distinct from 'object' or v_commit is null or v_commit !~ '^[0-9a-f]{7,40}$' then
    raise exception 'switchboard_record_code_review: add commit: the request''s class commit hash.' using errcode = '23514';
  end if;
  -- s9 (section 11): the full 40 characters, which the helper's diff and the deploy are taken at.
  if jsonb_typeof(p_review->'commit_full') is distinct from 'string' or v_full !~ '^[0-9a-f]{40}$' or left(v_full, length(v_commit)) <> v_commit then
    raise exception 'switchboard_record_code_review: add commit_full: the reviewed commit, all 40 characters, starting with commit.' using errcode = '23514';
  end if;
  -- s13 (item 5): the repo the desktop helper diffs in, as switchboard_record_code_diff takes it.
  if jsonb_typeof(p_review->'repo') is distinct from 'string' or btrim(p_review->>'repo') = '' or length(p_review->>'repo') > 240 then
    raise exception 'switchboard_record_code_review: add repo: the client repo''s absolute folder the desktop helper diffs in, 1 to 240 characters.' using errcode = '23514';
  end if;
  -- The files' text comes from git at commit_full now (the desktop helper's diff), never from the review.
  if (p_review ?| array['files', 'diff', 'base_commit', 'diff_sha256', 'diff_at'])
     or jsonb_path_exists(p_review, 'lax $.** ? (exists (@.old_text) || exists (@.new_text))') then
    raise exception 'switchboard_record_code_review: leave out files, old_text and new_text: the desktop helper sends the diff at commit_full.' using errcode = '23514';
  end if;
  if jsonb_typeof(p_review->'findings') is distinct from 'object' then
    raise exception 'switchboard_record_code_review: add findings (spec 4.3).' using errcode = '23514';
  end if;
  -- notes and for_you findings point at a line as {path, line}: the line at commit_full, or the old line in a deleted
  -- file. Whether it is a changed line is codeReviewProblems', once the diff is on the page. Checked in steps.
  v_ok := (p_review->'notes') is null or jsonb_typeof(p_review->'notes') = 'array';
  if v_ok then
    v_ok := not exists (
      select 1 from jsonb_array_elements(coalesce(p_review->'notes', '[]'::jsonb)) n
       where jsonb_typeof(n) <> 'object' or jsonb_typeof(n->'path') is distinct from 'string' or btrim(n->>'path') = ''
          or jsonb_typeof(n->'line') is distinct from 'number' or (n->'line')::text !~ '^[1-9][0-9]{0,6}$');
  end if;
  if v_ok and jsonb_typeof(p_review->'findings'->'for_you') = 'array' then
    v_ok := not exists (
      select 1 from jsonb_array_elements(p_review->'findings'->'for_you') f
       where jsonb_typeof(f) = 'object' and (f ? 'path' or f ? 'line')
         and (jsonb_typeof(f->'path') is distinct from 'string' or btrim(f->>'path') = ''
              or jsonb_typeof(f->'line') is distinct from 'number' or (f->'line')::text !~ '^[1-9][0-9]{0,6}$'));
  end if;
  if not v_ok then
    raise exception 'switchboard_record_code_review: each note, and each for_you finding that points at a line, has path and line (a whole number, 1 or more).' using errcode = '23514';
  end if;
  update public.switchboard_code_reviews
     set status = 'superseded', superseded_by = v_commit, updated_at = now()
   where request_id = p_request_id and status <> 'superseded' and commit <> v_commit;
  get diagnostics v_super = row_count;
  insert into public.switchboard_code_reviews (user_id, request_id, commit, commit_full, review)
  values (v_user, p_request_id, v_commit, v_full, p_review - array['acknowledged', 'superseded_by', 'status'])
  returning id into v_id;
  return jsonb_build_object('review_id', v_id, 'commit', v_commit, 'commit_full', v_full, 'superseded', v_super);
end;
$$;
comment on function public.switchboard_record_code_review(uuid, jsonb) is
  'Switchboard 3: record a code review (spec 4.3) of a request''s code at one commit. Older reviews of the request at another commit are marked superseded by it. The finer checks (notes on changed lines, labels) are codeReviewProblems'', run by the queue tool (B3) before this. Returns {review_id, commit, commit_full, superseded}. s9 (7b.1 section 11): commit_full, the full 40 characters, is required; files, old_text and new_text are refused, since the desktop helper sends the diff at commit_full (switchboard_record_code_diff); notes and for_you findings are {path, line}. s13: repo, the client repo''s absolute folder the helper diffs in (1 to 240 characters), is required.';
revoke all on function public.switchboard_record_code_review(uuid, jsonb) from public, anon;
grant execute on function public.switchboard_record_code_review(uuid, jsonb) to authenticated;

-- ============================================================================
-- 4. Smoke check: reaches the new lines, then undoes everything.
-- ============================================================================
-- Runs as Alex (auth.uid() from the JWT claims). A review without repo is refused and one with it recorded; refresh on
-- no run is P0002. Test 6 covers still_left itself. Everything is undone by raising a sentinel caught by name.
do $$
declare
  c_alex   constant uuid := '26f0707f-b586-4a3e-841c-8c313d6ab1e5';
  c_full   constant text := '4f9c2ab71d03e5c8a1b2c3d4e5f60718293a4b5c';
  v_req    uuid;
  v_rev    jsonb;
  v_calls  integer := 0;
  v_err    text;
  v_state  text;
begin
  begin
    perform set_config('request.jwt.claim.sub', c_alex::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_alex, 'role', 'authenticated')::text, true);
    insert into public.switchboard_run_requests (user_id, project_code, page, base_page, request)
    values (c_alex, 'smoke-still-left-repo', 'precheck', 'precheck', '{}'::jsonb) returning id into v_req;
    begin
      perform public.switchboard_record_code_review(v_req, jsonb_build_object('commit', left(c_full, 16), 'commit_full', c_full,
        'findings', '{"fixed_by_cli": [], "for_you": []}'::jsonb));
      v_err := null;
    exception when others then v_err := sqlerrm;
    end;
    if v_err is null or position('add repo' in v_err) = 0 then
      raise exception 'smoke check: record_code_review, no repo is refused (got %)', v_err;
    end if;
    v_calls := v_calls + 1;
    v_rev := public.switchboard_record_code_review(v_req, jsonb_build_object('repo', 'C:\smoke', 'commit', left(c_full, 16), 'commit_full', c_full,
      'findings', '{"fixed_by_cli": [], "for_you": []}'::jsonb));
    if (v_rev->>'review_id') is null then
      raise exception 'smoke check: record_code_review with repo is recorded (got %)', v_rev;
    end if;
    v_calls := v_calls + 1;
    begin
      perform public.switchboard_refresh_still_left(gen_random_uuid());
      v_state := null;
    exception when others then v_state := sqlstate;
    end;
    if v_state is distinct from 'P0002' then
      raise exception 'smoke check: refresh_still_left on no run is P0002 (got %)', v_state;
    end if;
    v_calls := v_calls + 1;
    raise exception 'still_left_repo_smoke_undo';
  exception when others then
    if sqlerrm <> 'still_left_repo_smoke_undo' then raise; end if;
  end;
  raise notice 'still_left_repo smoke check: % checks as expected; everything undone.', v_calls;
end;
$$;

-- ============================================================================
-- 5. Result: must say CONFORMANT. Then run supabase/tests/sb3_runpages-w4p/6_still_left_repo_test.sql with --test.
-- ============================================================================
select public.platform_check_conformance() as conformance;
