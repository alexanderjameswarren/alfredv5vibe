-- sb3_pages-h6v s42: migration 262 (spec 17.20), switchboard_record_run_outcome only. Acting as Alex (auth.uid() from
-- the JWT claims). Seven logic data operations are queued and approved through the functions (projects h6v-262-a, s,
-- r, p, u, d, m); their runs are made by hand, nothing is picked up by a helper. Covers:
--   item 1 (id_file none on ids input): kept when the run stopped before upload_ids (ok true, pass false, no job), with
--     still_left reading no Id file; refused with a job, on a failed run, on a run that passed, and when the run row
--     has no pass; on search input none still kept and deleted still refused; deleted and left on ids still kept;
--   item 2 (the job's counts): a fraction, a string, a negative, eleven digits, a fractional errors, a null count, done over
--     batches, not an object and an extra key each refused with 261's own message (22023), never a cast error; a whole
--     job kept;
--   item 3 (the runner's {report_refused: why}, s41d): kept on a logic run with class_kept and, on ids input, id_file
--     left (still_left reads both, or the class only on search), and alone on a plain data operation, an undo, a delete
--     page and a removal page (each a logic data operation's row switched to that page);
--   the grants, the comment and conformance.
-- Everything is undone. Run after the migration with --test.
-- Result: one row, with all_passed, failed and checks.
-- supabase/tests/sb3_pages-h6v/13_logic_fixes_test.sql

do $$
declare
  c_alex   constant uuid := '26f0707f-b586-4a3e-841c-8c313d6ab1e5';
  c_ready  constant jsonb := '{"answer": "running", "panel": true, "helper": true}';
  c_prod   constant jsonb := '{"alias": "test-prod", "org_type": "production", "role": "target"}';
  c_sb     constant jsonb := '{"alias": "test-sb", "org_type": "sandbox", "role": "rehearsal"}';
  c_commit constant text := '4f9c2ab71d03e5c8';
  c_pre_steps constant jsonb := '[{"code": "count_filter"}, {"code": "login_can_change"}, {"code": "list_automation"}, {"code": "save_backup"}, {"code": "confirm_sandbox_code"}, {"code": "run_sandbox_tests"}, {"code": "create_test"}, {"code": "rehearse_operation"}, {"code": "check_predicted"}, {"code": "check_search_count"}, {"code": "rehearse_remove"}, {"code": "delete_test"}]';
  c_ids_steps constant jsonb := '[{"code": "still_match_backup"}, {"code": "login_can_write"}, {"code": "automation_unchanged"}, {"code": "validate_class"}, {"code": "deploy_class"}, {"code": "confirm_reviewed_code"}, {"code": "type_count"}, {"code": "upload_ids"}, {"code": "write"}, {"code": "read_back"}, {"code": "remove_class"}, {"code": "delete_id_file"}, {"code": "save_results"}]';
  c_search_steps constant jsonb := '[{"code": "still_match_backup"}, {"code": "login_can_write"}, {"code": "automation_unchanged"}, {"code": "validate_class"}, {"code": "deploy_class"}, {"code": "confirm_reviewed_code"}, {"code": "type_count"}, {"code": "count_search"}, {"code": "write"}, {"code": "read_back"}, {"code": "remove_class"}, {"code": "save_results"}]';
  c_kept   constant jsonb := '{"name": "TestFixBatch", "why": "the runner refused this run''s report, so what it left is unknown; confirm in production"}';
  v_checks jsonb := '{}'::jsonb;
  v_result jsonb;
  v_msg    text;
  v_state  text;
  v_ev     jsonb;
  v_lp     jsonb;
  v_req    jsonb;
  v_p      jsonb;
  v_ids    jsonb := '{}'::jsonb;
  v_tok    text;
  v_case   text;
  v_page   text;
  v_pre    uuid;
  v_dop    uuid;
  v_rev    uuid;
  v_act    uuid;
  v_run    uuid;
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
      'page', 'precheck', 'headline', 'TEST: 262', 'simulation', false,
      'problem', '{"label": "P1", "sentence": "A test."}'::jsonb, 'side_effects', 'None, a test.',
      'orgs', jsonb_build_array(c_prod, c_sb),
      'operation', jsonb_build_object('kind', 'logic', 'object', 'Gift__c', 'object_label', 'Gift', 'fields', '["Stage__c"]'::jsonb,
                                      'class', jsonb_build_object('name', 'TestFixBatch', 'test_class', 'TestFixBatchTest', 'commit', c_commit, 'input', 'ids',
                                                                  'files', '["force-app/main/default/classes/TestFixBatch.cls"]'::jsonb)),
      'selected_by', '{"kind": "filter", "text": "Pledged gifts."}'::jsonb,
      'counts', '{"expected": 3, "total": 3}'::jsonb,
      'temp_code', '{"delete_after": true, "from": "client", "removal_test": "TestOtherTest"}'::jsonb,
      'predicted', '{"test_records": [{"label": "T1", "before": {"Stage__c": "Pledged"}, "after": {"Stage__c": "Received"}}], "counts": {"before": 3, "goal": 3, "knock_on": 0}}'::jsonb,
      'undo', '{"level": "backup_only", "cannot_undo": ["Rollups recalculate twice."]}'::jsonb,
      'steps', c_pre_steps);

    -- ---- 0. seven logic data operations, each queued, linked and approved; s is on search input ----
    foreach v_case in array array['a', 's', 'r', 'p', 'u', 'd', 'm'] loop
      v_req := v_lp || jsonb_build_object('project_code', 'h6v-262-' || v_case, 'run_tag', 'h6v-262-' || v_case || '-s1-ab12');
      if v_case = 's' then
        v_req := jsonb_set(v_req, '{operation,class,input}', '"search"') || '{"counts": {"expected": 60000}}'::jsonb
                 || '{"predicted": {"test_records": [{"label": "T1", "before": {"Stage__c": "Pledged"}, "after": {"Stage__c": "Received"}}], "counts": {"before": 60000, "goal": 60000, "knock_on": 0}}}'::jsonb;
      end if;
      v_pre := (public.switchboard_queue_run_request(v_req)->>'request_id')::uuid;
      update public.switchboard_run_requests set evidence = v_ev where id = v_pre;
      insert into public.switchboard_code_reviews (user_id, request_id, commit, review, status)
      values (c_alex, v_pre, c_commit, '{}'::jsonb, 'reviewed') returning id into v_rev;
      v_dop := (public.switchboard_queue_run_request(v_req || jsonb_build_object('page', 'dataop', 'orgs', jsonb_build_array(c_prod), 'pre_check_request_id', v_pre,
                 'steps', case when v_case = 's' then c_search_steps else c_ids_steps end,
                 'code_review', jsonb_build_object('review_id', v_rev, 'commit', c_commit)))->>'request_id')::uuid;
      v_tok := substring(public.switchboard_issue_run_link(v_dop)->>'url' from '/run/([0-9a-f]{64})$');
      v_p := public.switchboard_run_preview(v_tok);
      v_act := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready,
                 (select total_count from public.switchboard_run_requests where id = v_dop))->>'action_id')::uuid;
      update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_act;
      v_ids := v_ids || jsonb_build_object(v_case, jsonb_build_object('dop', v_dop, 'act', v_act));
    end loop;
    v_checks := v_checks || jsonb_build_object('setup_seven_approved', (select count(*) = 7 from jsonb_each(v_ids) e where (e.value->>'act') is not null));

    -- ---- 1. item 1: id_file none on ids input (a) ----
    v_dop := (v_ids->'a'->>'dop')::uuid;
    v_act := (v_ids->'a'->>'act')::uuid;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'test', '{"ok": true, "pass": false}', now(), now()) returning id into v_run;
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"changed": 0, "input": "ids", "id_file": "none", "class_kept": {"name": "TestFixBatch", "why": "the run stopped at the typed count"}}'::jsonb);
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('none_before_upload_kept', v_msg is null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('none_before_upload_kept_error', v_msg); end if;
    v_checks := v_checks || jsonb_build_object('none_before_upload_still_left_no_file', coalesce((select (outcome->'still_left') = '{"class": true, "id_file": false}'::jsonb and (outcome->>'id_file') = 'none' and outcome_run_id = v_run from public.switchboard_run_requests where id = v_dop), false));
    v_msg := null; v_state := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"job": {"batches_done": 0, "batches": 7, "errors": 0}, "input": "ids", "id_file": "none"}'::jsonb);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    v_checks := v_checks || jsonb_build_object('none_with_job_refused', coalesce(v_state = '22023' and v_msg like '%id_file is deleted or left on ids input%', false));
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'test', '{"ok": false}', now(), now()) returning id into v_run;
    v_msg := null; v_state := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"input": "ids", "id_file": "none"}'::jsonb);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    v_checks := v_checks || jsonb_build_object('none_on_failed_run_refused', coalesce(v_state = '22023' and v_msg like '%id_file is deleted or left on ids input%', false));
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'test', '{"ok": true}', now(), now()) returning id into v_run;
    v_msg := null; v_state := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"input": "ids", "id_file": "none"}'::jsonb);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    v_checks := v_checks || jsonb_build_object('none_without_pass_refused', coalesce(v_state = '22023' and v_msg like '%id_file is deleted or left on ids input%', false));
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'test', '{"ok": true, "pass": true}', now(), now()) returning id into v_run;
    v_msg := null; v_state := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"changed": 3, "input": "ids", "id_file": "none"}'::jsonb);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    v_checks := v_checks || jsonb_build_object('none_on_passed_run_refused', coalesce(v_state = '22023' and v_msg like '%id_file is deleted or left on ids input%', false));
    v_msg := null; v_state := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"changed": 3, "input": "ids", "id_file": "gone"}'::jsonb);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    v_checks := v_checks || jsonb_build_object('other_state_refused', coalesce(v_state = '22023' and v_msg like '%id_file is deleted or left on ids input%', false));
    v_checks := v_checks || jsonb_build_object('refusals_kept_earlier_outcome', coalesce((select (outcome->>'id_file') = 'none' from public.switchboard_run_requests where id = v_dop), false));

    -- ---- 2. item 2: the job's counts (a, the run that passed) ----
    foreach v_case in array array[
      '{"batches_done": 1.5, "batches": 7, "errors": 0}', '{"batches_done": "3", "batches": 7, "errors": 0}',
      '{"batches_done": -1, "batches": 7, "errors": 0}', '{"batches_done": 1, "batches": 10000000000, "errors": 0}',
      '{"batches_done": 1, "batches": 7, "errors": 0.5}', '{"batches_done": null, "batches": 7, "errors": 0}',
      '{"batches_done": 8, "batches": 7, "errors": 0}', '7', '{"batches_done": 1, "batches": 7, "errors": 0, "x": 1}',
      '{"batches_done": 1, "batches": 7}', '{"batches_done": 1.0, "batches": 7, "errors": 0}'] loop
      v_msg := null; v_state := null;
      begin perform public.switchboard_record_run_outcome(v_run, jsonb_build_object('job', v_case::jsonb, 'input', 'ids', 'id_file', 'deleted'));
      exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
      v_checks := v_checks || jsonb_build_object('job_refused_own_message ' || v_case, coalesce(v_state = '22023' and v_msg like '%a logic run''s job is exactly%', false));
    end loop;
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"changed": 3, "job": {"batches_done": 7, "batches": 7, "errors": 0}, "input": "ids", "id_file": "deleted"}'::jsonb);
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('job_whole_kept', v_msg is null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('job_whole_kept_error', v_msg); end if;
    v_checks := v_checks || jsonb_build_object('job_whole_nothing_left', coalesce((select (outcome->'still_left') = '{"class": false, "id_file": false}'::jsonb and outcome_run_id = v_run from public.switchboard_run_requests where id = v_dop), false));
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"changed": 3, "job": {"batches_done": 7, "batches": 7, "errors": 0}, "input": "ids", "id_file": "left"}'::jsonb);
    exception when others then v_msg := sqlerrm; end;
    -- Cold review: this run's outcome is already kept, so the call returns already; it shows left is accepted.
    v_checks := v_checks || jsonb_build_object('ids_left_accepted', v_msg is null);

    -- ---- 3. search input (s): none kept, deleted refused ----
    v_dop := (v_ids->'s'->>'dop')::uuid;
    v_act := (v_ids->'s'->>'act')::uuid;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'test', '{"ok": true, "pass": true}', now(), now()) returning id into v_run;
    v_msg := null; v_state := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"changed": 60000, "job": {"batches_done": 300, "batches": 300, "errors": 0}, "input": "search", "id_file": "deleted"}'::jsonb);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    v_checks := v_checks || jsonb_build_object('search_deleted_refused', coalesce(v_state = '22023' and v_msg like '%and none on search%', false));
    v_msg := null; v_state := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"changed": 60000, "job": {"batches_done": 300, "batches": 300, "errors": 0}, "input": "search", "id_file": "left"}'::jsonb);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    v_checks := v_checks || jsonb_build_object('search_left_refused', coalesce(v_state = '22023' and v_msg like '%and none on search%', false));
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"changed": 60000, "job": {"batches_done": 300, "batches": 300, "errors": 0}, "input": "search", "id_file": "none"}'::jsonb);
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('search_none_kept', v_msg is null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('search_none_kept_error', v_msg); end if;

    -- ---- 4. item 3: the runner's {report_refused: why} ----
    -- On a logic run, ids input (r): the class and the Id file assumed left.
    v_dop := (v_ids->'r'->>'dop')::uuid;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, (v_ids->'r'->>'act')::uuid, 'real', 'refused by the runner: write.job must be exactly …', '{"ok": false}', now(), now()) returning id into v_run;
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, jsonb_build_object('report_refused', 'write.job must be exactly {batches_done, batches, errors}, each a whole number, batches_done no more than batches.',
                                                                                  'class_kept', c_kept, 'id_file', 'left'));
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('refused_logic_ids_kept', v_msg is null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('refused_logic_ids_kept_error', v_msg); end if;
    v_checks := v_checks || jsonb_build_object('refused_logic_ids_both_left', coalesce((select (outcome->'still_left') = '{"class": true, "id_file": true}'::jsonb and (outcome ? 'report_refused') from public.switchboard_run_requests where id = v_dop), false));
    -- On search input (s, a later run of its link): the class only.
    v_dop := (v_ids->'s'->>'dop')::uuid;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, (v_ids->'s'->>'act')::uuid, 'real', 'refused by the runner', '{"ok": false}', now(), now()) returning id into v_run;
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, jsonb_build_object('report_refused', 'pass must be true or false.', 'class_kept', c_kept));
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('refused_logic_search_kept', v_msg is null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('refused_logic_search_kept_error', v_msg); end if;
    v_checks := v_checks || jsonb_build_object('refused_logic_search_class_left', coalesce((select (outcome->'still_left') = '{"class": true, "id_file": false}'::jsonb and outcome_run_id = v_run from public.switchboard_run_requests where id = v_dop), false));
    -- Alone on the other writing pages: each a logic data operation's row switched to that page.
    foreach v_case in array array['p', 'u', 'd', 'm'] loop
      v_page := case v_case when 'p' then 'dataop' when 'u' then 'undo' when 'd' then 'delete_test_data' else 'remove_temp_code' end;
      v_dop := (v_ids->v_case->>'dop')::uuid;
      update public.switchboard_run_requests
         set page = v_page, base_page = v_page,
             request = request || jsonb_build_object('page', v_page, 'operation', '{"kind": "update", "object": "Gift__c", "object_label": "Gift", "field": "Stage__c", "value": "Received"}'::jsonb)
       where id = v_dop;
      insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
      values (c_alex, (v_ids->v_case->>'act')::uuid, 'real', 'refused by the runner', '{"ok": false}', now(), now()) returning id into v_run;
      v_msg := null;
      begin perform public.switchboard_record_run_outcome(v_run, '{"report_refused": "pass must be true or false."}'::jsonb);
      exception when others then v_msg := sqlerrm; end;
      v_checks := v_checks || jsonb_build_object('refused_alone_kept_on_' || v_page, coalesce(v_msg is null and (select (outcome->>'report_refused') = 'pass must be true or false.' and outcome_run_id = v_run
                                                                                                                      from public.switchboard_run_requests where id = v_dop), false));
      if v_msg is not null then v_checks := v_checks || jsonb_build_object('refused_alone_kept_on_' || v_page || '_error', v_msg); end if;
    end loop;

    -- ---- 5. grants, comment and conformance ----
    v_checks := v_checks || jsonb_build_object('grants', coalesce(has_function_privilege('service_role', 'public.switchboard_record_run_outcome(uuid, jsonb)', 'execute')
      and not has_function_privilege('authenticated', 'public.switchboard_record_run_outcome(uuid, jsonb)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_record_run_outcome(uuid, jsonb)', 'execute'), false));
    v_checks := v_checks || jsonb_build_object('comment_says_262', coalesce(position('262:' in coalesce(obj_description('public.switchboard_record_run_outcome(uuid, jsonb)'::regprocedure, 'pg_proc'), '')) > 0
      and position('261:' in coalesce(obj_description('public.switchboard_record_run_outcome(uuid, jsonb)'::regprocedure, 'pg_proc'), '')) > 0, false));
    v_checks := v_checks || jsonb_build_object('conformant', coalesce(public.platform_check_conformance() like 'CONFORMANT%', false));

    v_result := jsonb_build_object(
      'all_passed', not exists (select 1 from jsonb_each(v_checks) where value <> 'true'::jsonb),
      'passed', (select count(*) from jsonb_each(v_checks) where value = 'true'::jsonb),
      'total', (select count(*) from jsonb_each(v_checks)),
      'failed', (select coalesce(jsonb_agg(key), '[]'::jsonb) from jsonb_each(v_checks) where value <> 'true'::jsonb),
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
