-- sb3_runpages-w4p 7b.1 s13: still_left after Check results and a code review's repo (the still_left_repo migration,
-- supabase/migrations/272_still_left_repo.sql, numbered at s12). Acting as Alex (auth.uid() from the JWT claims).
-- Requests, links, actions and runs are made by hand, as in test 2.
-- Covers:
--   s. switchboard_refresh_still_left: a failed Check results changes nothing; a passed one that removed the class and
--      its test class but left the Id file leaves only the Id file; one that also deleted the Id file leaves nothing;
--      the logic request's removal page follows; refused on a run that isn't Check results (55000) and on no run
--      (P0002);
--   o. switchboard_record_run_outcome: Start's outcome on a logic run whose Check results already passed reads nothing
--      left; the same outcome with no Check results reads the class and the Id file left;
--   r. switchboard_record_code_review: no repo, a blank one or one over 240 characters refused (23514, "add repo"); 240
--      recorded, the repo kept; an old review with no repo is left as it was;
--   the comments, the grants (refresh service role only; anon nothing) and conformance.
-- Everything is undone. Run after the migration is applied, with --test.
-- Result: one row, with all_passed, failed and checks.
-- supabase/tests/sb3_runpages-w4p/6_still_left_repo_test.sql

do $$
declare
  c_alex  constant uuid := '26f0707f-b586-4a3e-841c-8c313d6ab1e5';
  c_full  constant text := '4f9c2ab71d03e5c8a1b2c3d4e5f60718293a4b5c';
  c_req   constant jsonb := $j${"operation": {"kind": "logic", "object": "Gift__c",
    "class": {"name": "GiftFixBatch", "test_class": "GiftFixBatchTest", "input": "ids"}},
    "temp_code": {"delete_after": true}, "headline": "TEST: still left", "pretend": "test"}$j$;
  c_left  constant jsonb := '{"class": true, "id_file": true}';
  c_kept  constant jsonb := '{"name": "GiftFixBatch", "why": "TEST: the batch kept it"}';
  v_checks jsonb := '{}'::jsonb;
  v_result jsonb;
  v_reply  jsonb;
  v_state  text;
  v_msg    text;
  -- s: the logic request, its link, Start's action and run, Check results' action and run, and a removal page.
  v_lg     uuid;
  v_link   uuid;
  v_st_act uuid;
  v_st_run uuid;
  v_ck_act uuid;
  v_ck_run uuid;
  v_rm     uuid;
  -- s12d: the removal page's own link, action and finished run, for its recorded outcome (outcome_whole).
  v_rm_link uuid;
  v_rm_act uuid;
  v_rm_run uuid;
  -- o: two logic requests, one with a passed Check results.
  v_o      uuid;
  v_o_link uuid;
  v_o_act  uuid;
  v_o_run  uuid;
  v_o_ck   uuid;
  v_left   jsonb[] := array[]::jsonb[];
  -- r: a request for reviews, and the old repo-less review.
  v_rq     uuid;
  v_old    uuid;
  v_old_row jsonb;
begin
  begin
    perform set_config('request.jwt.claim.sub', c_alex::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_alex, 'role', 'authenticated')::text, true);

    -- ---- s. switchboard_refresh_still_left ----
    insert into public.switchboard_run_requests (user_id, project_code, page, base_page, simulation, pretend, request, evidence, total_count)
    values (c_alex, 'w4p-s13-sl', 'dataop', 'dataop', true, true, c_req || '{"run_tag": "w4p-s13-sl-s1-ab12"}'::jsonb, '[]'::jsonb, 2)
    returning id into v_lg;
    insert into public.switchboard_run_links (user_id, request_id, request_version, token_hash)
    values (c_alex, v_lg, 1, encode(sha256(convert_to('w4p-s13-sl-token', 'UTF8')), 'hex')) returning id into v_link;
    insert into public.switchboard_actions (user_id, kind, project_code, payload, headline, created_by, created_at)
    values (c_alex, 'sf_run', 'w4p-s13-sl', jsonb_build_object('link_id', v_link::text, 'pretend', true), 'TEST: still left', 'claude', now() - interval '2 hours')
    returning id into v_st_act;
    update public.switchboard_actions set status = 'succeeded', picked_up_at = now() - interval '119 minutes' where id = v_st_act;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_st_act, 'pretend', 'TEST: the batch ran', '{"ok": true, "pass": true}'::jsonb, now() - interval '119 minutes', now() - interval '110 minutes')
    returning id into v_st_run;
    update public.switchboard_run_links set used_at = now() - interval '2 hours', action_id = v_st_act,
      desktop = '{"answer": "running", "panel": true, "helper": true}' where id = v_link;
    update public.switchboard_run_requests
       set outcome = jsonb_build_object('job', jsonb_build_object('id', '7075g00000XyZ12AAB', 'started_at', now() - interval '118 minutes'),
                                        'class_kept', c_kept, 'id_file', 'left', 'still_left', c_left),
           outcome_run_id = v_st_run, outcome_recorded_at = now() - interval '110 minutes'
     where id = v_lg;
    -- Its removal page, with still_left as Start left it. (s12d) Its outcome comes with its run, as outcome_whole
    -- requires: the page's link, action and finished run, then outcome, outcome_run_id and outcome_recorded_at
    -- together. The run failed and removed nothing, so the outcome holds no remove and still_left is all it says.
    insert into public.switchboard_run_requests (user_id, project_code, page, base_page, simulation, pretend, request, evidence)
    values (c_alex, 'w4p-s13-sl-rm', 'remove_temp_code', 'remove_temp_code', true, true,
            jsonb_build_object('removal_of', jsonb_build_object('request_id', v_lg::text, 'run_tag', 'w4p-s13-sl-s1-ab12'), 'pretend', 'test'),
            '[]'::jsonb)
    returning id into v_rm;
    insert into public.switchboard_run_links (user_id, request_id, request_version, token_hash)
    values (c_alex, v_rm, 1, encode(sha256(convert_to('w4p-s13-sl-rm-token', 'UTF8')), 'hex')) returning id into v_rm_link;
    insert into public.switchboard_actions (user_id, kind, project_code, payload, headline, created_by, created_at)
    values (c_alex, 'sf_run', 'w4p-s13-sl-rm', jsonb_build_object('link_id', v_rm_link::text, 'pretend', true), 'TEST: remove what Start left', 'claude', now() - interval '100 minutes')
    returning id into v_rm_act;
    update public.switchboard_actions set status = 'failed', picked_up_at = now() - interval '99 minutes' where id = v_rm_act;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_rm_act, 'pretend', 'TEST: removal failed', '{"ok": false, "pass": false}'::jsonb, now() - interval '99 minutes', now() - interval '95 minutes')
    returning id into v_rm_run;
    update public.switchboard_run_links set used_at = now() - interval '100 minutes', action_id = v_rm_act,
      desktop = '{"answer": "running", "panel": true, "helper": true}' where id = v_rm_link;
    update public.switchboard_run_requests
       set outcome = jsonb_build_object('still_left', c_left), outcome_run_id = v_rm_run, outcome_recorded_at = now() - interval '95 minutes'
     where id = v_rm;
    -- Check results' action and run, failed first.
    insert into public.switchboard_actions (user_id, kind, project_code, payload, headline, created_by, created_at)
    values (c_alex, 'sf_run', 'w4p-s13-sl', jsonb_build_object('link_id', v_link::text, 'phase', 'check_results', 'pretend', true),
            'Check results: TEST: still left', 'claude', now() - interval '30 minutes')
    returning id into v_ck_act;
    update public.switchboard_actions set status = 'failed', picked_up_at = now() - interval '29 minutes' where id = v_ck_act;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_ck_act, 'pretend', 'TEST: results checked', '{"ok": true, "pass": false, "check_results": {"removed": [], "id_file": "left"}}'::jsonb,
            now() - interval '29 minutes', now() - interval '28 minutes')
    returning id into v_ck_run;

    -- s1. A Check results that didn't pass changes nothing.
    v_reply := public.switchboard_refresh_still_left(v_ck_run);
    v_checks := v_checks || jsonb_build_object('s1_failed_check_changes_nothing', coalesce((v_reply->'refreshed') = 'false'::jsonb
      and (v_reply->'still_left') = c_left
      and (select outcome->'still_left' from public.switchboard_run_requests where id = v_lg) = c_left
      and (select outcome->'still_left' from public.switchboard_run_requests where id = v_rm) = c_left, false));
    -- s2. Passed, the class and its test class removed, the Id file left: only the Id file is left, on both rows.
    update public.switchboard_runs
       set result = '{"ok": true, "pass": true, "check_results": {"removed": ["GiftFixBatch", "GiftFixBatchTest"], "id_file": "left"}}'::jsonb
     where id = v_ck_run;
    v_reply := public.switchboard_refresh_still_left(v_ck_run);
    v_checks := v_checks || jsonb_build_object('s2_class_removed_file_left', coalesce((v_reply->'refreshed') = 'true'::jsonb
      and (v_reply->'still_left') = '{"class": false, "id_file": true}'::jsonb
      and (select outcome->'still_left' from public.switchboard_run_requests where id = v_lg) = '{"class": false, "id_file": true}'::jsonb
      and (select outcome->'still_left' from public.switchboard_run_requests where id = v_rm) = '{"class": false, "id_file": true}'::jsonb, false));
    -- s3. Only the class, not its test class: the class still counts as left.
    update public.switchboard_runs
       set result = '{"ok": true, "pass": true, "check_results": {"removed": ["GiftFixBatch"], "id_file": "left"}}'::jsonb
     where id = v_ck_run;
    v_reply := public.switchboard_refresh_still_left(v_ck_run);
    v_checks := v_checks || jsonb_build_object('s3_class_without_its_test_is_left', coalesce((v_reply->'still_left') = c_left, false));
    -- s4. Passed, everything removed and the Id file deleted: nothing left; the rest of the outcome is kept.
    update public.switchboard_runs
       set result = '{"ok": true, "pass": true, "check_results": {"removed": ["GiftFixBatch", "GiftFixBatchTest"], "id_file": "deleted"}}'::jsonb
     where id = v_ck_run;
    v_reply := public.switchboard_refresh_still_left(v_ck_run);
    v_checks := v_checks || jsonb_build_object('s4_nothing_left', coalesce((v_reply->'refreshed') = 'true'::jsonb
      and (v_reply->'still_left') = '{"class": false, "id_file": false}'::jsonb
      and exists (select 1 from public.switchboard_run_requests where id = v_lg
                   and outcome->'still_left' = '{"class": false, "id_file": false}'::jsonb
                   and outcome->'class_kept' = c_kept and outcome->>'id_file' = 'left' and outcome_run_id = v_st_run)
      and (select outcome->'still_left' from public.switchboard_run_requests where id = v_rm) = '{"class": false, "id_file": false}'::jsonb, false));
    -- s5. Again: the same answer (it only recomputes).
    v_checks := v_checks || jsonb_build_object('s5_repeat_is_the_same',
      coalesce((public.switchboard_refresh_still_left(v_ck_run)->'still_left') = '{"class": false, "id_file": false}'::jsonb, false));
    -- s6. Start's run is not a Check results run: refused, nothing changed.
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_refresh_still_left(v_st_run);
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('s6_not_check_results_refused', coalesce(v_state = '55000' and v_msg like '%is not a Check results run%', false));
    if v_msg is null or v_msg not like '%Check results run%' then v_checks := v_checks || jsonb_build_object('s6_got', coalesce(v_msg, 'refreshed')); end if;
    -- s7. No such run.
    v_state := null;
    begin
      perform public.switchboard_refresh_still_left(gen_random_uuid());
    exception when others then v_state := sqlstate;
    end;
    v_checks := v_checks || jsonb_build_object('s7_no_run_p0002', coalesce(v_state = 'P0002', false));

    -- ---- o. switchboard_record_run_outcome counts a passed Check results ----
    -- Two logic requests alike; the first has a passed Check results that removed everything. Start's outcome on each.
    for i in 1 .. 2 loop
      insert into public.switchboard_run_requests (user_id, project_code, page, base_page, simulation, pretend, request, evidence, total_count)
      values (c_alex, 'w4p-s13-o' || i, 'dataop', 'dataop', true, true, c_req || jsonb_build_object('run_tag', 'w4p-s13-o' || i || '-s1-ab12'), '[]'::jsonb, 2)
      returning id into v_o;
      insert into public.switchboard_run_links (user_id, request_id, request_version, token_hash)
      values (c_alex, v_o, 1, encode(sha256(convert_to('w4p-s13-o-token-' || i, 'UTF8')), 'hex')) returning id into v_o_link;
      insert into public.switchboard_actions (user_id, kind, project_code, payload, headline, created_by, created_at)
      values (c_alex, 'sf_run', 'w4p-s13-o' || i, jsonb_build_object('link_id', v_o_link::text, 'pretend', true), 'TEST: outcome', 'claude', now() - interval '2 hours')
      returning id into v_o_act;
      update public.switchboard_actions set status = 'succeeded', picked_up_at = now() - interval '119 minutes' where id = v_o_act;
      insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
      values (c_alex, v_o_act, 'pretend', 'TEST: the batch ran', '{"ok": true, "pass": true}'::jsonb, now() - interval '119 minutes', now() - interval '110 minutes')
      returning id into v_o_run;
      update public.switchboard_run_links set used_at = now() - interval '2 hours', action_id = v_o_act,
        desktop = '{"answer": "running", "panel": true, "helper": true}' where id = v_o_link;
      if i = 1 then
        insert into public.switchboard_actions (user_id, kind, project_code, payload, headline, created_by, created_at)
        values (c_alex, 'sf_run', 'w4p-s13-o1', jsonb_build_object('link_id', v_o_link::text, 'phase', 'check_results', 'pretend', true),
                'Check results: TEST: outcome', 'claude', now() - interval '30 minutes')
        returning id into v_o_ck;
        update public.switchboard_actions set status = 'succeeded', picked_up_at = now() - interval '29 minutes' where id = v_o_ck;
        insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
        values (c_alex, v_o_ck, 'pretend', 'TEST: results checked',
                '{"ok": true, "pass": true, "check_results": {"removed": ["GiftFixBatch", "GiftFixBatchTest"], "id_file": "deleted"}}'::jsonb,
                now() - interval '29 minutes', now() - interval '28 minutes');
      end if;
      perform public.switchboard_record_run_outcome(v_o_run, jsonb_build_object(
        'job', jsonb_build_object('id', '7075g00000XyZ12AAB', 'started_at', to_char(now() - interval '118 minutes', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')),
        'class_kept', c_kept, 'id_file', 'left'));
      v_left := v_left || (select outcome->'still_left' from public.switchboard_run_requests where id = v_o);
    end loop;
    v_checks := v_checks || jsonb_build_object('o1_outcome_after_passed_check_results_nothing_left',
      coalesce(v_left[1] = '{"class": false, "id_file": false}'::jsonb, false));
    v_checks := v_checks || jsonb_build_object('o2_outcome_without_check_results_both_left', coalesce(v_left[2] = c_left, false));
    if not coalesce(v_left[1] = '{"class": false, "id_file": false}'::jsonb and v_left[2] = c_left, false) then
      v_checks := v_checks || jsonb_build_object('o_got', to_jsonb(v_left));
    end if;

    -- ---- r. switchboard_record_code_review requires repo ----
    insert into public.switchboard_run_requests (user_id, project_code, page, base_page, request)
    values (c_alex, 'w4p-s13-r', 'precheck', 'precheck', '{}'::jsonb) returning id into v_rq;
    -- The old row: reviewed, no repo (as one live row is). Its own request, so nothing records over it.
    insert into public.switchboard_code_reviews (user_id, request_id, commit, review, status)
    values (c_alex, v_lg, left(c_full, 12), '{"findings": {"fixed_by_cli": [], "for_you": []}}'::jsonb, 'reviewed')
    returning id into v_old;
    select to_jsonb(c) - 'updated_at' into v_old_row from public.switchboard_code_reviews c where id = v_old;
    -- r1. No repo, a blank one, a number, one over 240: refused in words.
    for v_reply in select x from jsonb_array_elements('[null, "", "   ", 7]'::jsonb || jsonb_build_array(repeat('x', 241))) x loop
      v_state := null; v_msg := null;
      begin
        perform public.switchboard_record_code_review(v_rq, jsonb_build_object('commit', left(c_full, 16), 'commit_full', c_full,
          'findings', '{"fixed_by_cli": [], "for_you": []}'::jsonb) || case when v_reply = 'null'::jsonb then '{}'::jsonb else jsonb_build_object('repo', v_reply) end);
      exception when others then v_state := sqlstate; v_msg := sqlerrm;
      end;
      if not coalesce(v_state = '23514' and v_msg like '%add repo: the client repo''s absolute folder%', false) then
        v_checks := v_checks || jsonb_build_object('r1_got_' || left(v_reply::text, 12), coalesce(v_msg, 'recorded'));
      end if;
    end loop;
    v_checks := v_checks || jsonb_build_object('r1_no_or_bad_repo_refused',
      not exists (select 1 from jsonb_each(v_checks) where key like 'r1_got_%')
      and not exists (select 1 from public.switchboard_code_reviews where request_id = v_rq));
    -- r2. 240 characters is recorded, and the repo is kept on the review.
    v_reply := public.switchboard_record_code_review(v_rq, jsonb_build_object('repo', repeat('x', 240), 'commit', left(c_full, 16), 'commit_full', c_full,
      'findings', '{"fixed_by_cli": [], "for_you": []}'::jsonb));
    v_checks := v_checks || jsonb_build_object('r2_repo_240_recorded', coalesce(exists (select 1 from public.switchboard_code_reviews
      where id = (v_reply->>'review_id')::uuid and review->>'repo' = repeat('x', 240) and commit_full = c_full and status = 'open'), false));
    -- r3. The old repo-less review is left as it was.
    v_checks := v_checks || jsonb_build_object('r3_old_repo_less_row_left_alone', coalesce(
      (select to_jsonb(c) - 'updated_at' from public.switchboard_code_reviews c where id = v_old) = v_old_row, false));

    -- ---- comments, grants, conformance ----
    v_checks := v_checks || jsonb_build_object('comments', coalesce(
      position('7b.1 s13 (item 3)' in coalesce(obj_description('public.switchboard_refresh_still_left(uuid)'::regprocedure, 'pg_proc'), '')) > 0
      and position('7b.1 s13:' in coalesce(obj_description('public.switchboard_record_run_outcome(uuid, jsonb)'::regprocedure, 'pg_proc'), '')) > 0
      and position('s13: repo' in coalesce(obj_description('public.switchboard_record_code_review(uuid, jsonb)'::regprocedure, 'pg_proc'), '')) > 0, false));
    v_checks := v_checks || jsonb_build_object('grants', coalesce(
      has_function_privilege('service_role', 'public.switchboard_refresh_still_left(uuid)', 'execute')
      and not has_function_privilege('authenticated', 'public.switchboard_refresh_still_left(uuid)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_refresh_still_left(uuid)', 'execute')
      and has_function_privilege('service_role', 'public.switchboard_record_run_outcome(uuid, jsonb)', 'execute')
      and not has_function_privilege('authenticated', 'public.switchboard_record_run_outcome(uuid, jsonb)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_record_run_outcome(uuid, jsonb)', 'execute')
      and has_function_privilege('authenticated', 'public.switchboard_record_code_review(uuid, jsonb)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_record_code_review(uuid, jsonb)', 'execute'), false));
    v_checks := v_checks || jsonb_build_object('conformant', coalesce(public.platform_check_conformance() like 'CONFORMANT%', false));

    v_result := jsonb_build_object(
      'all_passed', not exists (select 1 from jsonb_each(v_checks) where value <> 'true'::jsonb),
      'passed', (select count(*) from jsonb_each(v_checks) where value = 'true'::jsonb),
      'total', (select count(*) from jsonb_each(v_checks) where jsonb_typeof(value) = 'boolean'),
      'failed', (select coalesce(jsonb_agg(key), '[]'::jsonb) from jsonb_each(v_checks) where value = 'false'::jsonb),
      'checks', v_checks);
    raise exception 'switchboard_verify_undo';
  exception when others then
    if sqlerrm <> 'switchboard_verify_undo' then
      v_result := jsonb_build_object('all_passed', false, 'error', sqlerrm, 'checks', v_checks);
    end if;
  end;
  perform set_config('switchboard.verify_result', v_result::text, true);
end;
$$;

select current_setting('switchboard.verify_result')::jsonb as result;
