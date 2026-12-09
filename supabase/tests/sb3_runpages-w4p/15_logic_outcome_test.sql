-- sb3_runpages-w4p 2.rp2 s34: h6v tests 13 (supabase/tests/sb3_pages-h6v/13_logic_fixes_test.sql, migration 262),
-- 14 (14_already_gone_test.sql, migration 263) and 15 (15_keep_left_test.sql, migration 264) rewritten on today's
-- contract: test 14's 7b logic base (selected_by ids or soql, operation.writes, operation.class with input, batch_size,
-- the list-shaped rehearsal, 270's logic steps, a reviewed code review with commit_full and the helper's diff), each
-- logic data operation approved by a passed Deploy and count and then Start. The live bodies: queue, consume,
-- check_results_gone and deploy_count_deployed 270, outcome and refresh_still_left 272, retry and issue_run_link 273,
-- preview 276, shape_problem 277. Acting as Alex (auth.uid() from
-- the JWT claims). Runs and pickups are made by hand; nothing is picked up by a helper. Twenty-one logic data
-- operations, one project each (w4p-15-13a ... w4p-15-x). Each section names the h6v test and check it came from.
-- Covers:
--   h6v 13 item 1 (id_file none on ids input), item 2 (the job's counts, on 272's message, plus (new) {id, started_at}
--     refusals), search input, item 3 (report_refused on a logic run and alone on four other pages);
--   h6v 14 (remove.already_gone): each removal page outcome, its refusals, still_left on both rows, and queue, consume
--     and retry once what is left changed;
--   h6v 15 (a resend keeps what an earlier run left): cases a, b, c, d, e and g;
--   (new, 272 and 270) a passed Check results counts as gone: Check results before any outcome is refused; a job of
--     {id, started_at} alone is kept; a failed one refreshes nothing, a passed one closes both, a third is refused, a
--     removal page is refused, and a resend carries nothing;
--   grants and conformance.
-- Dropped: h6v's comment checks (comment_says_262, comments_say_263, comment_says_264), since 270 to 272 rewrote those
-- comments; h6v 13's job_whole_nothing_left, replaced by job_whole_carries_earlier_class, since 264 carries the earlier
-- run's class_kept onto a resend (h6v 13 ran before 264); h6v 13's 60,000-record search counts, now 3, since the
-- 50,000-record rule went at 270 and Deploy and count must count total_count; the filter selection, replaced by 270's
-- ids or soql. Approvals now go through Deploy and count (270's Start gate), which h6v's did not. h6v's setup checks
-- (setup_seven_approved, setup_seven, setup_six) are one check, setup_all_started, over the one shared setup.
-- Everything is undone. Not a migration: queue with --test.
-- Result: one row, with all_passed, passed, total, failed and checks.
-- supabase/tests/sb3_runpages-w4p/15_logic_outcome_test.sql

do $$
declare
  c_alex   constant uuid := '26f0707f-b586-4a3e-841c-8c313d6ab1e5';
  c_ready  constant jsonb := '{"answer": "running", "panel": true, "helper": true}';
  c_prod   constant jsonb := '{"alias": "test-w4p-prod", "org_type": "production", "role": "target"}';
  c_sb     constant jsonb := '{"alias": "test-w4p-sb", "org_type": "sandbox", "role": "rehearsal"}';
  c_commit constant text := '4f9c2ab71d03e5c8';
  c_cfull  constant text := '4f9c2ab71d03e5c8' || repeat('0', 24);
  c_diff   constant jsonb := '{"files": []}';
  c_reh    constant jsonb := $j${"test_records": [{"object": "Gift__c", "soql": "SELECT Id, Name FROM Gift__c WHERE Name LIKE 'TEST-%'"}],
                              "expect": {"key_field": "Name", "pick": ["TEST-1"], "skip": ["TEST-2"]}}$j$;
  c_ids    constant jsonb := '{"kind": "ids", "text": "3 ids", "ids": ["a0B000000000001", "a0B000000000002", "a0B000000000003"]}';
  c_soql   constant jsonb := $j${"kind": "soql", "text": "Pledged gifts.", "where": "Stage__c = 'Pledged'"}$j$;
  c_writes constant jsonb := '[{"object": "Gift__c", "operation": "update", "fields": ["Stage__c", "Closed_Reason__c"]}]';
  c_pre_steps constant jsonb := '[{"code": "count_filter"}, {"code": "login_can_change"}, {"code": "list_automation"}, {"code": "save_backup"}, {"code": "confirm_sandbox_code"}, {"code": "run_sandbox_tests"}, {"code": "create_test"}, {"code": "rehearse_operation"}, {"code": "check_predicted"}, {"code": "rehearse_remove"}, {"code": "delete_test"}]';
  c_spre_steps constant jsonb := '[{"code": "count_filter"}, {"code": "login_can_change"}, {"code": "list_automation"}, {"code": "save_backup"}, {"code": "confirm_sandbox_code"}, {"code": "run_sandbox_tests"}, {"code": "create_test"}, {"code": "rehearse_operation"}, {"code": "check_predicted"}, {"code": "check_search_count"}, {"code": "rehearse_remove"}, {"code": "delete_test"}]';
  c_ids_steps constant jsonb := '[{"code": "still_match_backup"}, {"code": "login_can_write"}, {"code": "automation_unchanged"}, {"code": "validate_class"}, {"code": "deploy_class"}, {"code": "confirm_reviewed_code"}, {"code": "count_ids"}, {"code": "type_count"}, {"code": "upload_ids"}, {"code": "write"}, {"code": "read_back"}, {"code": "remove_class"}, {"code": "delete_id_file"}, {"code": "save_results"}]';
  c_search_steps constant jsonb := '[{"code": "still_match_backup"}, {"code": "login_can_write"}, {"code": "automation_unchanged"}, {"code": "validate_class"}, {"code": "deploy_class"}, {"code": "confirm_reviewed_code"}, {"code": "count_search"}, {"code": "type_count"}, {"code": "write"}, {"code": "read_back"}, {"code": "remove_class"}, {"code": "save_results"}]';
  c_full   constant jsonb := '[{"code": "find_kept_class"}, {"code": "validate_removal"}, {"code": "type_count"}, {"code": "remove_class"}, {"code": "delete_id_file"}, {"code": "confirm_gone"}, {"code": "save_results"}]';
  c_cls_only constant jsonb := '[{"code": "find_kept_class"}, {"code": "validate_removal"}, {"code": "type_count"}, {"code": "remove_class"}, {"code": "confirm_gone"}, {"code": "save_results"}]';
  c_file   constant jsonb := '[{"code": "find_kept_class"}, {"code": "type_count"}, {"code": "delete_id_file"}, {"code": "confirm_gone"}, {"code": "save_results"}]';
  c_dc_pass constant jsonb := '{"ok": true, "pass": true, "deploy_count": {"count": 3, "deployed": true, "checks": [{"check": "on_github", "pass": true}, {"check": "class", "pass": true}, {"check": "meta_xml", "pass": true}]}}';
  c_keep_tc constant jsonb := '{"delete_after": false, "from": "request", "reason": "Rerun next month.", "removal_test": "TestOtherTest"}';
  c_kept   constant jsonb := '{"name": "TestFixBatch", "why": "the batch job stopped"}';
  c_refkept constant jsonb := '{"name": "TestFixBatch", "why": "the runner refused this run''s report, so what it left is unknown; confirm in production"}';
  c_none   constant jsonb := '{"changed": 0, "input": "ids", "id_file": "none"}';
  -- The data operations: h6v 13's a, s (search), r, p, u, d, m; h6v 14's o, g, c, f, p, k, r; h6v 15's a to g (c keeps
  -- its class by the setting); x for Check results.
  c_setups constant jsonb := '[{"c": "13a"}, {"c": "13s", "search": true}, {"c": "13r"}, {"c": "13p"}, {"c": "13u"}, {"c": "13d"}, {"c": "13m"},
    {"c": "14o"}, {"c": "14g"}, {"c": "14c"}, {"c": "14f"}, {"c": "14p"}, {"c": "14k"}, {"c": "14r"},
    {"c": "15a"}, {"c": "15b"}, {"c": "15c", "keep": true}, {"c": "15d"}, {"c": "15e"}, {"c": "15g"}, {"c": "x"}]';
  -- h6v 14's cases: the removal page's remove (@FILE@ is its Id file's name; null for the refusals case), and what is
  -- left after it on both rows.
  c_cases14 constant jsonb := '[
    {"c": "14o", "remove": {"removed": ["TestFixBatch", "TestFixBatchTest"], "test_count": 3, "id_file": "deleted"}, "left": {"class": false, "id_file": false}},
    {"c": "14g", "remove": {"removed": [], "already_gone": ["TestFixBatch", "TestFixBatchTest", "@FILE@"], "test_count": 0, "id_file": "none"}, "left": {"class": false, "id_file": false}},
    {"c": "14c", "remove": {"removed": [], "already_gone": ["TestFixBatch", "TestFixBatchTest"], "test_count": 0, "id_file": "deleted"}, "left": {"class": false, "id_file": false}},
    {"c": "14f", "remove": {"removed": ["TestFixBatch", "TestFixBatchTest"], "already_gone": ["@FILE@"], "test_count": 3, "id_file": "none"}, "left": {"class": false, "id_file": false}},
    {"c": "14p", "remove": {"removed": [], "already_gone": ["TestFixBatch", "TestFixBatchTest"], "test_count": 0, "id_file": "left"}, "left": {"class": false, "id_file": true}},
    {"c": "14k", "remove": {"removed": [], "already_gone": ["TestFixBatch", "TestFixBatchTest"], "test_count": 0, "id_file": "none"}, "left": {"class": false, "id_file": false}},
    {"c": "14r", "remove": null, "left": {"class": true, "id_file": true}}]';
  -- h6v 15's cases: the first run's result and outcome.
  c_cases15 constant jsonb := '[
    {"c": "15a", "result": {"ok": false}, "first": {"changed": 400, "job": {"batches_done": 2, "batches": 7, "errors": 1}, "input": "ids", "id_file": "left", "class_kept": {"name": "TestFixBatch", "why": "the batch job stopped"}}},
    {"c": "15b", "result": {"ok": true, "pass": true}, "first": {"changed": 3, "job": {"batches_done": 1, "batches": 1, "errors": 0}, "input": "ids", "id_file": "left"}},
    {"c": "15c", "result": {"ok": true, "pass": true}, "first": {"changed": 3, "job": {"batches_done": 1, "batches": 1, "errors": 0}, "input": "ids", "id_file": "deleted"}},
    {"c": "15d", "result": {"ok": true, "pass": true}, "first": {"changed": 3, "job": {"batches_done": 1, "batches": 1, "errors": 0}, "input": "ids", "id_file": "deleted"}},
    {"c": "15e", "result": {"ok": false}, "first": {"changed": 100, "job": {"batches_done": 1, "batches": 7, "errors": 1}, "input": "ids", "id_file": "deleted", "class_kept": {"name": "TestFixBatch", "why": "the batch job stopped"}}},
    {"c": "15g", "result": {"ok": false}, "first": {"changed": 400, "job": {"batches_done": 2, "batches": 7, "errors": 1}, "input": "ids", "id_file": "left", "class_kept": {"name": "TestFixBatch", "why": "the batch job stopped"}}}]';
  v_checks jsonb := '{}'::jsonb;
  v_result jsonb;
  v_msg    text;
  v_state  text;
  v_ev     jsonb;
  v_cls    jsonb;
  v_lp     jsonb;
  v_req    jsonb;
  v_rmv    jsonb;
  v_cfg    jsonb;
  v_ref    jsonb;
  v_out    jsonb;
  v_p      jsonb;
  v_p2     jsonb;
  v_ids    jsonb := '{}'::jsonb;
  v_c      text;
  v_page   text;
  v_fname  text;
  v_tok    text;
  v_tok2   text;
  v_pre    uuid;
  v_dop    uuid;
  v_rev    uuid;
  v_act    uuid;
  v_dc     uuid;
  v_rm1    uuid;
  v_rm2    uuid;
  v_run    uuid;
  v_run1   uuid;
  v_case   record;
begin
  begin
    perform set_config('request.jwt.claim.sub', c_alex::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_alex, 'role', 'authenticated')::text, true);
    v_ev := (select jsonb_agg(jsonb_build_object('check', c.k, 'org', c.o, 'passed_at', now())
                              || (case when c.k = 'rehearsal' then jsonb_build_object('commit', c_commit) else '{}'::jsonb end))
               from (values ('count', 'production'), ('login', 'production'), ('automation', 'production'),
                            ('backup', 'production'), ('sample', 'production'), ('rehearsal', 'sandbox')) c(k, o))
            || jsonb_build_array(jsonb_build_object('check', 'tests', 'org', 'sandbox', 'count', 14, 'commit', c_commit, 'passed_at', now()));
    v_cls := jsonb_build_object('name', 'TestFixBatch', 'test_class', 'TestFixBatchTest', 'commit', c_commit, 'input', 'ids',
                                'files', '["force-app/main/default/classes/TestFixBatch.cls", "force-app/main/default/classes/TestFixBatchTest.cls"]'::jsonb);
    v_lp := jsonb_build_object(
      'page', 'precheck', 'headline', 'W4P TEST: LOGIC OUTCOMES', 'simulation', false,
      'problem', '{"label": "P1", "sentence": "A test."}'::jsonb, 'side_effects', 'None, a test.',
      'orgs', jsonb_build_array(c_prod, c_sb),
      'operation', jsonb_build_object('kind', 'logic', 'object', 'Gift__c', 'object_label', 'Gift', 'writes', c_writes, 'class', v_cls),
      'selected_by', c_ids, 'counts', '{"expected": 3, "total": 3}'::jsonb,
      'batch_size', '{"size": 1, "why": "One at a time: the trigger reprocesses each."}'::jsonb,
      'rehearsal', c_reh,
      'temp_code', '{"delete_after": true, "from": "client", "removal_test": "TestOtherTest"}'::jsonb,
      'predicted', '{"test_records": [{"label": "T1", "before": {"Stage__c": "Pledged"}, "after": {"Stage__c": "Received"}}], "counts": {"before": 3, "goal": 3, "knock_on": 0}}'::jsonb,
      'undo', '{"level": "backup_only", "cannot_undo": ["Rollups recalculate twice."]}'::jsonb,
      'steps', c_pre_steps);

    -- ---- 0. each logic data operation: pre-check, reviewed code (commit_full and diff), data operation, link, a passed
    -- Deploy and count, then Start (270's gate). Every action is left finished, so the project is free. ----
    for v_cfg in select * from jsonb_array_elements(c_setups) loop
      v_c := v_cfg->>'c';
      v_req := v_lp || jsonb_build_object('project_code', 'w4p-15-' || v_c, 'run_tag', 'w4p-15-' || v_c || '-s1-ab12');
      if (v_cfg->'search') = 'true'::jsonb then
        v_req := jsonb_set(v_req, '{operation,class,input}', '"search"') || jsonb_build_object('selected_by', c_soql, 'steps', c_spre_steps);
      end if;
      if (v_cfg->'keep') = 'true'::jsonb then
        v_req := v_req || jsonb_build_object('temp_code', c_keep_tc);
      end if;
      v_pre := (public.switchboard_queue_run_request(v_req)->>'request_id')::uuid;
      update public.switchboard_run_requests set evidence = v_ev where id = v_pre;
      insert into public.switchboard_code_reviews (user_id, request_id, commit, commit_full, base_commit, diff, diff_sha256, diff_at, review, status)
      values (c_alex, v_pre, c_commit, c_cfull, repeat('1', 40), c_diff, repeat('a', 64), now(), '{}'::jsonb, 'reviewed') returning id into v_rev;
      v_dop := (public.switchboard_queue_run_request(v_req || jsonb_build_object('page', 'dataop', 'orgs', jsonb_build_array(c_prod), 'pre_check_request_id', v_pre,
                 'steps', case when (v_cfg->'search') = 'true'::jsonb then c_search_steps else c_ids_steps end,
                 'code_review', jsonb_build_object('review_id', v_rev, 'commit', c_commit)))->>'request_id')::uuid;
      v_tok := substring(public.switchboard_issue_run_link(v_dop)->>'url' from '/run/([0-9a-f]{64})$');
      v_p := public.switchboard_run_preview(v_tok);
      v_dc := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, null, 'deploy_count')->>'action_id')::uuid;
      update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_dc;
      insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
      values (c_alex, v_dc, 'real', 'test', c_dc_pass, now(), now());
      v_act := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, 3, 'approve')->>'action_id')::uuid;
      update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_act;
      v_ids := v_ids || jsonb_build_object(v_c, jsonb_build_object('dop', v_dop, 'act', v_act, 'tok', v_tok, 'fp', v_p->>'fingerprint',
                 'file', 'dataop-ids:TestFixBatch:w4p-15-' || v_c || '-s1-ab12',
                 'rmv', jsonb_build_object(
                   'page', 'remove_temp_code', 'project_code', 'w4p-15-' || v_c, 'run_tag', 'w4p-15-' || v_c || '-s6-ef78', 'headline', 'W4P TEST: REMOVAL', 'simulation', false,
                   'problem', '{"label": "P1", "sentence": "A test."}'::jsonb, 'side_effects', 'None, a test.',
                   'orgs', jsonb_build_array(c_prod),
                   'operation', jsonb_build_object('kind', 'remove_class', 'object', 'Gift__c', 'object_label', 'Gift', 'class', v_cls - 'input'::text),
                   'removal_of', jsonb_build_object('request_id', v_dop, 'run_tag', 'w4p-15-' || v_c || '-s1-ab12'),
                   'temp_code', '{"removal_test": "TestOtherTest"}'::jsonb)));
    end loop;
    v_checks := v_checks || jsonb_build_object('setup_all_started', (select count(*) = jsonb_array_length(c_setups) from jsonb_each(v_ids) e where (e.value->>'act') is not null));

    -- ---- 1. h6v 13 item 1: id_file none on ids input (13a) ----
    v_dop := (v_ids->'13a'->>'dop')::uuid;
    v_act := (v_ids->'13a'->>'act')::uuid;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'test', '{"ok": true, "pass": false}', now(), now()) returning id into v_run1;
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run1, '{"changed": 0, "input": "ids", "id_file": "none", "class_kept": {"name": "TestFixBatch", "why": "the run stopped at the typed count"}}'::jsonb);
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('none_before_upload_kept', v_msg is null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('none_before_upload_kept_got', v_msg); end if;
    v_checks := v_checks || jsonb_build_object('none_before_upload_still_left_no_file', coalesce((select (outcome->'still_left') = '{"class": true, "id_file": false}'::jsonb and (outcome->>'id_file') = 'none' and outcome_run_id = v_run1 from public.switchboard_run_requests where id = v_dop), false));
    -- Each refusal on a run with the result it needs: (name, run result, outcome); a null result reuses the last run
    -- (case 1 run 1, case 5 case 4's passed run). The checks run before 272's already-kept return.
    v_run := null;
    for v_case in select * from (values
        ('none_with_job_refused', null::jsonb, '{"job": {"batches_done": 0, "batches": 7, "errors": 0}, "input": "ids", "id_file": "none"}'::jsonb),
        ('none_on_failed_run_refused', '{"ok": false}'::jsonb, '{"input": "ids", "id_file": "none"}'::jsonb),
        ('none_without_pass_refused', '{"ok": true}'::jsonb, '{"input": "ids", "id_file": "none"}'::jsonb),
        ('none_on_passed_run_refused', '{"ok": true, "pass": true}'::jsonb, '{"changed": 3, "input": "ids", "id_file": "none"}'::jsonb),
        ('other_state_refused', null::jsonb, '{"changed": 3, "input": "ids", "id_file": "gone"}'::jsonb)
      ) t(name, res, outc) loop
      if v_case.res is not null then
        insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
        values (c_alex, v_act, 'real', 'test', v_case.res, now(), now()) returning id into v_run;
      else
        v_run := coalesce(v_run, v_run1);
      end if;
      v_msg := null; v_state := null;
      begin perform public.switchboard_record_run_outcome(v_run, v_case.outc); exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
      v_checks := v_checks || jsonb_build_object(v_case.name, coalesce(v_state = '22023' and v_msg like '%id_file is deleted or left on ids input%', false));
      if not coalesce(v_state = '22023' and v_msg like '%id_file is deleted or left on ids input%', false) then v_checks := v_checks || jsonb_build_object(v_case.name || '_got', coalesce(v_msg, 'recorded')); end if;
    end loop;
    v_checks := v_checks || jsonb_build_object('refusals_kept_earlier_outcome', coalesce((select (outcome->>'id_file') = 'none' and outcome_run_id = v_run1 from public.switchboard_run_requests where id = v_dop), false));

    -- ---- 2. h6v 13 item 2: the job's counts (13a, the run that passed), on 272's message ----
    for v_case in select * from (values
        ('job_fraction_refused', '{"batches_done": 1.5, "batches": 7, "errors": 0}'::jsonb),
        ('job_string_refused', '{"batches_done": "3", "batches": 7, "errors": 0}'::jsonb),
        ('job_negative_refused', '{"batches_done": -1, "batches": 7, "errors": 0}'::jsonb),
        ('job_eleven_digits_refused', '{"batches_done": 1, "batches": 10000000000, "errors": 0}'::jsonb),
        ('job_errors_fraction_refused', '{"batches_done": 1, "batches": 7, "errors": 0.5}'::jsonb),
        ('job_null_count_refused', '{"batches_done": null, "batches": 7, "errors": 0}'::jsonb),
        ('job_done_over_refused', '{"batches_done": 8, "batches": 7, "errors": 0}'::jsonb),
        ('job_not_object_refused', '7'::jsonb),
        ('job_extra_key_refused', '{"batches_done": 1, "batches": 7, "errors": 0, "x": 1}'::jsonb),
        ('job_no_errors_refused', '{"batches_done": 1, "batches": 7}'::jsonb),
        ('job_one_point_zero_refused', '{"batches_done": 1.0, "batches": 7, "errors": 0}'::jsonb),
        -- New (272): the job's id and start time come together, the id a string.
        ('job_id_without_start_refused', '{"id": "7071x000000ABCD"}'::jsonb),
        ('job_start_without_id_refused', '{"started_at": "2026-12-09T10:00:00Z"}'::jsonb),
        ('job_id_number_refused', '{"id": 7071, "started_at": "2026-12-09T10:00:00Z"}'::jsonb)
      ) t(name, job) loop
      v_msg := null; v_state := null;
      begin perform public.switchboard_record_run_outcome(v_run, jsonb_build_object('job', v_case.job, 'input', 'ids', 'id_file', 'deleted'));
      exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
      v_checks := v_checks || jsonb_build_object(v_case.name, coalesce(v_state = '22023' and v_msg like '%a logic run''s job is {id, started_at}%', false));
      if not coalesce(v_state = '22023' and v_msg like '%a logic run''s job is {id, started_at}%', false) then v_checks := v_checks || jsonb_build_object(v_case.name || '_got', coalesce(v_msg, 'recorded')); end if;
    end loop;
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"changed": 3, "job": {"batches_done": 7, "batches": 7, "errors": 0}, "input": "ids", "id_file": "deleted"}'::jsonb);
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('job_whole_kept', v_msg is null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('job_whole_kept_got', v_msg); end if;
    -- h6v's job_whole_nothing_left, on today's contract: since 264 this run is a resend of run 1, which left its class,
    -- so the class stays left (carried as class_kept, naming run 1); the Id file was never uploaded.
    v_checks := v_checks || jsonb_build_object('job_whole_carries_earlier_class', coalesce((select (outcome->'still_left') = '{"class": true, "id_file": false}'::jsonb
      and (outcome->>'left_kept_from_run') = v_run1::text and (outcome->'class_kept'->>'why') = 'the run stopped at the typed count' and outcome_run_id = v_run
      from public.switchboard_run_requests where id = v_dop), false));
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"changed": 3, "job": {"batches_done": 7, "batches": 7, "errors": 0}, "input": "ids", "id_file": "left"}'::jsonb);
    exception when others then v_msg := sqlerrm; end;
    -- h6v cold review: this run's outcome is already kept, so the call returns already; it shows left is accepted.
    v_checks := v_checks || jsonb_build_object('ids_left_accepted', v_msg is null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('ids_left_accepted_got', v_msg); end if;

    -- ---- 3. h6v 13 search input (13s): none kept, deleted and left refused ----
    v_dop := (v_ids->'13s'->>'dop')::uuid;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, (v_ids->'13s'->>'act')::uuid, 'real', 'test', '{"ok": true, "pass": true}', now(), now()) returning id into v_run;
    for v_case in select * from (values ('search_deleted_refused', 'deleted'), ('search_left_refused', 'left')) t(name, idf) loop
      v_msg := null; v_state := null;
      begin perform public.switchboard_record_run_outcome(v_run, jsonb_build_object('changed', 3, 'job', '{"batches_done": 3, "batches": 3, "errors": 0}'::jsonb, 'input', 'search', 'id_file', v_case.idf));
      exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
      v_checks := v_checks || jsonb_build_object(v_case.name, coalesce(v_state = '22023' and v_msg like '%and none on search%', false));
      if not coalesce(v_state = '22023' and v_msg like '%and none on search%', false) then v_checks := v_checks || jsonb_build_object(v_case.name || '_got', coalesce(v_msg, 'recorded')); end if;
    end loop;
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"changed": 3, "job": {"batches_done": 3, "batches": 3, "errors": 0}, "input": "search", "id_file": "none"}'::jsonb);
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('search_none_kept', v_msg is null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('search_none_kept_got', v_msg); end if;

    -- ---- 4. h6v 13 item 3: the runner's {report_refused: why} ----
    -- On a logic run, ids input (13r): the class and the Id file assumed left.
    v_dop := (v_ids->'13r'->>'dop')::uuid;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, (v_ids->'13r'->>'act')::uuid, 'real', 'refused by the runner', '{"ok": false}', now(), now()) returning id into v_run;
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, jsonb_build_object('report_refused', 'write.job must be {id, started_at}, {batches_done, batches, errors}, or both.',
                                                                                  'class_kept', c_refkept, 'id_file', 'left'));
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('refused_logic_ids_kept', v_msg is null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('refused_logic_ids_kept_got', v_msg); end if;
    v_checks := v_checks || jsonb_build_object('refused_logic_ids_both_left', coalesce((select (outcome->'still_left') = '{"class": true, "id_file": true}'::jsonb and (outcome ? 'report_refused') from public.switchboard_run_requests where id = v_dop), false));
    -- On search input (13s, a later run of its link): the class only.
    v_dop := (v_ids->'13s'->>'dop')::uuid;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, (v_ids->'13s'->>'act')::uuid, 'real', 'refused by the runner', '{"ok": false}', now(), now()) returning id into v_run;
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, jsonb_build_object('report_refused', 'pass must be true or false.', 'class_kept', c_refkept));
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('refused_logic_search_kept', v_msg is null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('refused_logic_search_kept_got', v_msg); end if;
    v_checks := v_checks || jsonb_build_object('refused_logic_search_class_left', coalesce((select (outcome->'still_left') = '{"class": true, "id_file": false}'::jsonb and outcome_run_id = v_run from public.switchboard_run_requests where id = v_dop), false));
    -- Alone on the other writing pages: each a logic data operation's row switched to that page, its operation a plain update.
    foreach v_c in array array['13p', '13u', '13d', '13m'] loop
      v_page := case v_c when '13p' then 'dataop' when '13u' then 'undo' when '13d' then 'delete_test_data' else 'remove_temp_code' end;
      v_dop := (v_ids->v_c->>'dop')::uuid;
      update public.switchboard_run_requests
         set page = v_page, base_page = v_page,
             request = request || jsonb_build_object('page', v_page, 'operation', '{"kind": "update", "object": "Gift__c", "values": {"one": {"fields": {"Stage__c": "Received"}}}}'::jsonb)
       where id = v_dop;
      insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
      values (c_alex, (v_ids->v_c->>'act')::uuid, 'real', 'refused by the runner', '{"ok": false}', now(), now()) returning id into v_run;
      v_msg := null;
      begin perform public.switchboard_record_run_outcome(v_run, '{"report_refused": "pass must be true or false."}'::jsonb);
      exception when others then v_msg := sqlerrm; end;
      v_checks := v_checks || jsonb_build_object('refused_alone_kept_on_' || v_page, coalesce(v_msg is null and (select (outcome->>'report_refused') = 'pass must be true or false.' and outcome_run_id = v_run
                                                                                                                  from public.switchboard_run_requests where id = v_dop), false));
      if v_msg is not null then v_checks := v_checks || jsonb_build_object('refused_alone_kept_on_' || v_page || '_got', v_msg); end if;
    end loop;

    -- ---- 5. h6v 14: remove.already_gone. Each logic run stopped and left its class and its Id file (14k: its class
    -- only); each gets two removal pages of the steps that fit; the first is approved and its run made by hand. ----
    for v_cfg in select * from jsonb_array_elements(c_cases14) loop
      v_c := v_cfg->>'c';
      v_dop := (v_ids->v_c->>'dop')::uuid;
      v_fname := v_ids->v_c->>'file';
      insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
      values (c_alex, (v_ids->v_c->>'act')::uuid, 'real', 'test', '{"ok": false}', now(), now()) returning id into v_run;
      perform public.switchboard_record_run_outcome(v_run, jsonb_build_object('changed', 400, 'job', '{"batches_done": 2, "batches": 7, "errors": 1}'::jsonb, 'input', 'ids',
                'id_file', case when v_c = '14k' then 'deleted' else 'left' end, 'class_kept', c_kept));
      v_rmv := (v_ids->v_c->'rmv') || jsonb_build_object('steps', case when v_c = '14k' then c_cls_only else c_full end);
      v_rm1 := (public.switchboard_queue_run_request(v_rmv)->>'request_id')::uuid;
      v_rm2 := (public.switchboard_queue_run_request(v_rmv || '{"headline": "W4P TEST: REMOVAL 2"}'::jsonb)->>'request_id')::uuid;
      v_tok2 := substring(public.switchboard_issue_run_link(v_rm2)->>'url' from '/run/([0-9a-f]{64})$');
      v_p2 := public.switchboard_run_preview(v_tok2);
      v_tok := substring(public.switchboard_issue_run_link(v_rm1)->>'url' from '/run/([0-9a-f]{64})$');
      v_p := public.switchboard_run_preview(v_tok);
      v_act := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, null)->>'action_id')::uuid;
      update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_act;
      insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
      values (c_alex, v_act, 'real', 'test', '{"ok": true, "pass": true}', now(), now()) returning id into v_run;
      v_ids := jsonb_set(v_ids, array[v_c], (v_ids->v_c) || jsonb_build_object('rm1', v_rm1, 'rm2', v_rm2, 'run', v_run, 'rtok', v_tok, 'rfp', v_p->>'fingerprint',
                                                                                 'tok2', v_tok2, 'fp2', v_p2->>'fingerprint'));
      if jsonb_typeof(v_cfg->'remove') = 'object' then
        v_msg := null;
        begin perform public.switchboard_record_run_outcome(v_run, jsonb_build_object('remove', replace((v_cfg->'remove')::text, '@FILE@', v_fname)::jsonb));
        exception when others then v_msg := sqlerrm; end;
        v_checks := v_checks || jsonb_build_object('kept_' || v_c, v_msg is null);
        if v_msg is not null then v_checks := v_checks || jsonb_build_object('kept_' || v_c || '_got', v_msg); end if;
      end if;
      v_checks := v_checks || jsonb_build_object('left_' || v_c, coalesce((select (d.outcome->'still_left') = (v_cfg->'left')
                                                                             and (jsonb_typeof(v_cfg->'remove') <> 'object' or (r.outcome->'still_left') = (v_cfg->'left'))
                                                                        from public.switchboard_run_requests d, public.switchboard_run_requests r
                                                                       where d.id = v_dop and r.id = v_rm1), false));
    end loop;
    v_checks := v_checks || jsonb_build_object('old_shape_kept_whole', coalesce((select not ((outcome->'remove') ? 'already_gone') from public.switchboard_run_requests where id = (v_ids->'14o'->>'rm1')::uuid), false));
    v_checks := v_checks || jsonb_build_object('already_gone_kept_whole', coalesce((select (outcome->'remove'->'already_gone') = jsonb_build_array('TestFixBatch', 'TestFixBatchTest', v_ids->'14g'->>'file')
                                                                                   from public.switchboard_run_requests where id = (v_ids->'14g'->>'rm1')::uuid), false));

    -- h6v 14 section 1: the refusals, on 14r's whole page (its run passed; nothing kept yet).
    v_run := (v_ids->'14r'->>'run')::uuid;
    v_fname := v_ids->'14r'->>'file';
    for v_ref in select * from jsonb_array_elements(jsonb_build_array(
        jsonb_build_object('k', 'gone_not_list', 'm', '%a removal page''s outcome has remove%', 'rm', '{"removed": [], "already_gone": "TestFixBatch", "test_count": 0, "id_file": "deleted"}'::jsonb),
        jsonb_build_object('k', 'gone_over_50', 'm', '%a removal page''s outcome has remove%', 'rm', jsonb_build_object('removed', '[]'::jsonb, 'already_gone', (select jsonb_agg('N' || i) from generate_series(1, 51) i), 'test_count', 0, 'id_file', 'deleted')),
        jsonb_build_object('k', 'gone_blank', 'm', '%a removal page''s outcome has remove%', 'rm', '{"removed": [], "already_gone": [" "], "test_count": 0, "id_file": "deleted"}'::jsonb),
        jsonb_build_object('k', 'gone_long', 'm', '%a removal page''s outcome has remove%', 'rm', jsonb_build_object('removed', '[]'::jsonb, 'already_gone', jsonb_build_array(repeat('x', 121)), 'test_count', 0, 'id_file', 'deleted')),
        jsonb_build_object('k', 'gone_not_string', 'm', '%a removal page''s outcome has remove%', 'rm', '{"removed": [], "already_gone": [1], "test_count": 0, "id_file": "deleted"}'::jsonb),
        jsonb_build_object('k', 'extra_key', 'm', '%a removal page''s outcome has remove%', 'rm', '{"removed": [], "already_gone": [], "test_count": 0, "id_file": "deleted", "x": 1}'::jsonb),
        jsonb_build_object('k', 'test_count_fraction', 'm', '%a removal page''s outcome has remove%', 'rm', '{"removed": [], "test_count": 0.5, "id_file": "deleted"}'::jsonb),
        jsonb_build_object('k', 'both_lists', 'm', '%never both%', 'rm', '{"removed": ["TestFixBatch"], "already_gone": ["TestFixBatch"], "test_count": 3, "id_file": "deleted"}'::jsonb),
        jsonb_build_object('k', 'file_gone_deleted', 'm', '%remove.id_file is deleted or left%', 'rm', jsonb_build_object('removed', '[]'::jsonb, 'already_gone', jsonb_build_array(v_fname), 'test_count', 0, 'id_file', 'deleted')),
        jsonb_build_object('k', 'file_gone_left', 'm', '%remove.id_file is deleted or left%', 'rm', jsonb_build_object('removed', '[]'::jsonb, 'already_gone', jsonb_build_array(v_fname), 'test_count', 0, 'id_file', 'left')),
        jsonb_build_object('k', 'other_file_name', 'm', '%the Id file is named dataop-ids:TestFixBatch:w4p-15-14r-s1-ab12%', 'rm', '{"removed": [], "already_gone": ["dataop-ids:TestFixBatch:w4p-15-14x-s1-ab12"], "test_count": 0, "id_file": "none"}'::jsonb),
        jsonb_build_object('k', 'other_file_name_removed', 'm', '%remove names no other Id file%', 'rm', '{"removed": ["dataop-ids:Other:w4p-15-14r-s1-ab12"], "test_count": 0, "id_file": "deleted"}'::jsonb),
        jsonb_build_object('k', 'none_no_file_gone', 'm', '%remove.id_file is deleted or left%', 'rm', '{"removed": ["TestFixBatch"], "already_gone": ["TestFixBatchTest"], "test_count": 3, "id_file": "none"}'::jsonb)
      )) loop
      v_msg := null; v_state := null;
      begin perform public.switchboard_record_run_outcome(v_run, jsonb_build_object('remove', v_ref->'rm'));
      exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
      v_checks := v_checks || jsonb_build_object('refused_' || (v_ref->>'k'), coalesce(v_state = '22023' and v_msg like (v_ref->>'m'), false));
      if not coalesce(v_state = '22023' and v_msg like (v_ref->>'m'), false) then v_checks := v_checks || jsonb_build_object('refused_' || (v_ref->>'k') || '_got', coalesce(v_msg, 'recorded')); end if;
    end loop;
    v_checks := v_checks || jsonb_build_object('refusals_kept_nothing', coalesce((select outcome is null from public.switchboard_run_requests where id = (v_ids->'14r'->>'rm1')::uuid), false));
    -- A class-only page (14k) finds no Id file gone: it had none to delete.
    v_msg := null; v_state := null;
    begin perform public.switchboard_record_run_outcome((v_ids->'14k'->>'run')::uuid, jsonb_build_object('remove', jsonb_build_object('removed', '[]'::jsonb,
                    'already_gone', jsonb_build_array('TestFixBatch', v_ids->'14k'->>'file'), 'test_count', 0, 'id_file', 'none')));
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    v_checks := v_checks || jsonb_build_object('refused_file_gone_on_class_only', coalesce(v_state = '22023' and v_msg like '%remove.id_file is deleted or left%', false));
    if not coalesce(v_state = '22023' and v_msg like '%remove.id_file is deleted or left%', false) then v_checks := v_checks || jsonb_build_object('refused_file_gone_on_class_only_got', coalesce(v_msg, 'recorded')); end if;

    -- h6v 14 section 2: what is left, in queue, consume and retry.
    -- 14g: everything found gone. A new page is refused; the second page and a resend of the first are stale.
    v_msg := null; v_state := null;
    begin perform public.switchboard_queue_run_request(((v_ids->'14g'->'rmv') - 'temp_code') || jsonb_build_object('steps', c_file, 'headline', 'W4P TEST: FILE'));
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    v_checks := v_checks || jsonb_build_object('queue_after_all_gone_refused', coalesce(v_state = '23514' and v_msg like '%left nothing in production%', false));
    if not coalesce(v_state = '23514' and v_msg like '%left nothing in production%', false) then v_checks := v_checks || jsonb_build_object('queue_after_all_gone_got', coalesce(v_msg, 'queued')); end if;
    v_msg := null;
    begin perform public.switchboard_consume_run_link(v_ids->'14g'->>'tok2', v_ids->'14g'->>'fp2', c_ready, null);
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('consume_after_all_gone_refused', coalesce(v_msg like '%changed since this removal page was queued%', false));
    if not coalesce(v_msg like '%changed since this removal page was queued%', false) then v_checks := v_checks || jsonb_build_object('consume_after_all_gone_got', coalesce(v_msg, 'consumed')); end if;
    v_msg := null;
    begin perform public.switchboard_retry_run(v_ids->'14g'->>'rtok', v_ids->'14g'->>'rfp', c_ready);
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('retry_after_all_gone_refused', coalesce(v_msg like '%changed since this removal page was queued%', false));
    if not coalesce(v_msg like '%changed since this removal page was queued%', false) then v_checks := v_checks || jsonb_build_object('retry_after_all_gone_got', coalesce(v_msg, 'resent')); end if;
    -- 14p: the class found gone, the file left. A whole page is refused and a file-only page taken; the second whole
    -- page is stale; the file-only page then finds the file gone too, and nothing is left.
    v_msg := null; v_state := null;
    begin perform public.switchboard_queue_run_request((v_ids->'14p'->'rmv') || jsonb_build_object('steps', c_full, 'headline', 'W4P TEST: WHOLE 3'));
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    v_checks := v_checks || jsonb_build_object('queue_whole_after_class_gone_refused', coalesce(v_state = '23514' and v_msg like '%removes only what the logic run left (only the Id file)%', false));
    if not coalesce(v_state = '23514' and v_msg like '%removes only what the logic run left (only the Id file)%', false) then v_checks := v_checks || jsonb_build_object('queue_whole_after_class_gone_got', coalesce(v_msg, 'queued')); end if;
    v_msg := null;
    begin perform public.switchboard_consume_run_link(v_ids->'14p'->>'tok2', v_ids->'14p'->>'fp2', c_ready, null);
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('consume_whole_after_class_gone_refused', coalesce(v_msg like '%changed since this removal page was queued%', false));
    if not coalesce(v_msg like '%changed since this removal page was queued%', false) then v_checks := v_checks || jsonb_build_object('consume_whole_after_class_gone_got', coalesce(v_msg, 'consumed')); end if;
    v_msg := null; v_rm1 := null;
    begin v_rm1 := (public.switchboard_queue_run_request(((v_ids->'14p'->'rmv') - 'temp_code') || jsonb_build_object('steps', c_file, 'headline', 'W4P TEST: FILE'))->>'request_id')::uuid;
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('queue_file_only_after_class_gone', v_msg is null and v_rm1 is not null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('queue_file_only_after_class_gone_got', v_msg); end if;
    if v_rm1 is not null then
      v_tok := substring(public.switchboard_issue_run_link(v_rm1)->>'url' from '/run/([0-9a-f]{64})$');
      v_p := public.switchboard_run_preview(v_tok);
      v_act := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, null)->>'action_id')::uuid;
      update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_act;
      insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
      values (c_alex, v_act, 'real', 'test', '{"ok": true, "pass": true}', now(), now()) returning id into v_run;
      v_msg := null; v_state := null;
      begin perform public.switchboard_record_run_outcome(v_run, jsonb_build_object('remove', jsonb_build_object('removed', '[]'::jsonb,
                      'already_gone', jsonb_build_array('TestFixBatch', v_ids->'14p'->>'file'), 'test_count', 0, 'id_file', 'none')));
      exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
      v_checks := v_checks || jsonb_build_object('refused_class_on_file_only', coalesce(v_state = '22023' and v_msg like '%names only the Id file%', false));
      if not coalesce(v_state = '22023' and v_msg like '%names only the Id file%', false) then v_checks := v_checks || jsonb_build_object('refused_class_on_file_only_got', coalesce(v_msg, 'recorded')); end if;
      v_msg := null;
      begin perform public.switchboard_record_run_outcome(v_run, jsonb_build_object('remove', jsonb_build_object('removed', '[]'::jsonb,
                      'already_gone', jsonb_build_array(v_ids->'14p'->>'file'), 'test_count', 0, 'id_file', 'none')));
      exception when others then v_msg := sqlerrm; end;
      v_checks := v_checks || jsonb_build_object('kept_file_only_found_gone', v_msg is null);
      if v_msg is not null then v_checks := v_checks || jsonb_build_object('kept_file_only_found_gone_got', v_msg); end if;
      v_checks := v_checks || jsonb_build_object('left_after_file_only_found_gone', coalesce((select (r.outcome->'still_left') = '{"class": false, "id_file": false}'::jsonb
                                                                                                 and (d.outcome->'still_left') = '{"class": false, "id_file": false}'::jsonb
                                                                                            from public.switchboard_run_requests r, public.switchboard_run_requests d
                                                                                           where r.id = v_rm1 and d.id = (v_ids->'14p'->>'dop')::uuid), false));
    end if;

    -- ---- 6. h6v 15: a resend keeps what an earlier run left. Each first run's outcome, then later runs of its link. ----
    for v_cfg in select * from jsonb_array_elements(c_cases15) loop
      v_c := v_cfg->>'c';
      insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
      values (c_alex, (v_ids->v_c->>'act')::uuid, 'real', 'test', v_cfg->'result', now(), now()) returning id into v_run;
      perform public.switchboard_record_run_outcome(v_run, v_cfg->'first');
      v_ids := jsonb_set(v_ids, array[v_c], (v_ids->v_c) || jsonb_build_object('run1', v_run));
    end loop;
    v_checks := v_checks || jsonb_build_object('first_runs_left', coalesce((select (outcome->'still_left') = '{"class": true, "id_file": true}'::jsonb from public.switchboard_run_requests where id = (v_ids->'15a'->>'dop')::uuid), false)
      and coalesce((select (outcome->'still_left') = '{"class": false, "id_file": true}'::jsonb from public.switchboard_run_requests where id = (v_ids->'15b'->>'dop')::uuid), false)
      and coalesce((select (outcome->'still_left') = '{"class": true, "id_file": false}'::jsonb from public.switchboard_run_requests where id = (v_ids->'15c'->>'dop')::uuid), false)
      and coalesce((select (outcome->'still_left') = '{"class": false, "id_file": false}'::jsonb from public.switchboard_run_requests where id = (v_ids->'15d'->>'dop')::uuid), false)
      and coalesce((select (outcome->'still_left') = '{"class": true, "id_file": false}'::jsonb from public.switchboard_run_requests where id = (v_ids->'15e'->>'dop')::uuid), false)
      and coalesce((select (outcome->'still_left') = '{"class": true, "id_file": true}'::jsonb from public.switchboard_run_requests where id = (v_ids->'15g'->>'dop')::uuid), false));

    -- h6v 15 a: a resend that stopped before upload_ids keeps both; a removal page closes them; a later resend keeps nothing.
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, (v_ids->'15a'->>'act')::uuid, 'real', 'test', '{"ok": true, "pass": false}', now(), now()) returning id into v_run;
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, c_none); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('a_resend_kept', v_msg is null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('a_resend_kept_got', v_msg); end if;
    v_out := (select outcome from public.switchboard_run_requests where id = (v_ids->'15a'->>'dop')::uuid);
    v_checks := v_checks || jsonb_build_object('a_both_still_left', coalesce((v_out->'still_left') = '{"class": true, "id_file": true}'::jsonb, false));
    v_checks := v_checks || jsonb_build_object('a_file_kept_left', coalesce((v_out->>'id_file') = 'left' and (v_out->>'id_file_reported') = 'none', false));
    v_checks := v_checks || jsonb_build_object('a_class_kept_carried', coalesce((v_out->'class_kept') = c_kept, false));
    v_checks := v_checks || jsonb_build_object('a_names_earlier_run', coalesce((v_out->>'left_kept_from_run') = (v_ids->'15a'->>'run1'), false));
    v_checks := v_checks || jsonb_build_object('a_own_report_kept', coalesce((v_out->'changed') = '0'::jsonb
      and (select outcome_run_id from public.switchboard_run_requests where id = (v_ids->'15a'->>'dop')::uuid) = v_run, false));
    -- h6v cold review: a resend that keeps its own class says so in its own words; nothing of the earlier class_kept replaces it.
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, (v_ids->'15a'->>'act')::uuid, 'real', 'test', '{"ok": false}', now(), now()) returning id into v_run;
    perform public.switchboard_record_run_outcome(v_run, '{"changed": 0, "class_kept": {"name": "TestFixBatch", "why": "this resend stopped too"}}'::jsonb);
    v_out := (select outcome from public.switchboard_run_requests where id = (v_ids->'15a'->>'dop')::uuid);
    v_checks := v_checks || jsonb_build_object('a_own_class_kept_wins', coalesce((v_out->'class_kept'->>'why') = 'this resend stopped too'
      and (v_out->'still_left') = '{"class": true, "id_file": true}'::jsonb, false));
    -- A failed resend that reported no id_file: the file stays left, its own report stored as null.
    v_checks := v_checks || jsonb_build_object('a_no_id_file_reported_null', coalesce((v_out->>'id_file') = 'left' and (v_out->'id_file_reported') = 'null'::jsonb, false));
    -- Two resends in a row still name the run that first left it.
    v_checks := v_checks || jsonb_build_object('a_chain_names_first_run', coalesce((v_out->>'left_kept_from_run') = (v_ids->'15a'->>'run1'), false));
    -- The database's own keys are refused from a run (both of them).
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, (v_ids->'15a'->>'act')::uuid, 'real', 'test', '{"ok": false}', now(), now()) returning id into v_run;
    for v_case in select * from (values ('a_db_keys_refused', '{"changed": 0, "id_file_reported": "none"}'::jsonb),
                                        ('a_db_from_run_refused', jsonb_build_object('changed', 0, 'left_kept_from_run', v_ids->'15a'->>'run1'))) t(name, outc) loop
      v_msg := null;
      begin perform public.switchboard_record_run_outcome(v_run, v_case.outc); exception when others then v_msg := sqlerrm; end;
      v_checks := v_checks || jsonb_build_object(v_case.name, coalesce(v_msg like '%kept by the database, never sent by a run%', false));
      if not coalesce(v_msg like '%kept by the database, never sent by a run%', false) then v_checks := v_checks || jsonb_build_object(v_case.name || '_got', coalesce(v_msg, 'recorded')); end if;
    end loop;
    v_rm1 := (public.switchboard_queue_run_request((v_ids->'15a'->'rmv') || jsonb_build_object('steps', c_full))->>'request_id')::uuid;
    v_tok := substring(public.switchboard_issue_run_link(v_rm1)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tok);
    v_act := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, null)->>'action_id')::uuid;
    update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_act;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'test', '{"ok": true, "pass": true}', now(), now()) returning id into v_run;
    perform public.switchboard_record_run_outcome(v_run, jsonb_build_object('remove', jsonb_build_object('removed', '[]'::jsonb,
              'already_gone', jsonb_build_array('TestFixBatch', 'TestFixBatchTest', v_ids->'15a'->>'file'), 'test_count', 0, 'id_file', 'none')));
    v_checks := v_checks || jsonb_build_object('a_removal_closes_both', coalesce((select (outcome->'still_left') = '{"class": false, "id_file": false}'::jsonb from public.switchboard_run_requests where id = (v_ids->'15a'->>'dop')::uuid), false));
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, (v_ids->'15a'->>'act')::uuid, 'real', 'test', '{"ok": true, "pass": false}', now(), now()) returning id into v_run;
    perform public.switchboard_record_run_outcome(v_run, c_none);
    v_out := (select outcome from public.switchboard_run_requests where id = (v_ids->'15a'->>'dop')::uuid);
    v_checks := v_checks || jsonb_build_object('a_later_resend_keeps_nothing', coalesce((v_out->'still_left') = '{"class": false, "id_file": false}'::jsonb
                                                                                        and not (v_out ? 'left_kept_from_run') and (v_out->>'id_file') = 'none' and not (v_out ? 'class_kept'), false));

    -- h6v 15 b: only the Id file left.
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, (v_ids->'15b'->>'act')::uuid, 'real', 'test', '{"ok": true, "pass": false}', now(), now()) returning id into v_run;
    perform public.switchboard_record_run_outcome(v_run, c_none);
    v_out := (select outcome from public.switchboard_run_requests where id = (v_ids->'15b'->>'dop')::uuid);
    v_checks := v_checks || jsonb_build_object('b_file_still_left', coalesce((v_out->'still_left') = '{"class": false, "id_file": true}'::jsonb and (v_out->>'id_file') = 'left', false));
    v_checks := v_checks || jsonb_build_object('b_no_class_added', coalesce(not (v_out ? 'class_kept'), false));
    v_rm1 := (public.switchboard_queue_run_request(((v_ids->'15b'->'rmv') - 'temp_code') || jsonb_build_object('steps', c_file))->>'request_id')::uuid;
    v_tok := substring(public.switchboard_issue_run_link(v_rm1)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tok);
    v_act := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, null)->>'action_id')::uuid;
    update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_act;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'test', '{"ok": true, "pass": true}', now(), now()) returning id into v_run;
    perform public.switchboard_record_run_outcome(v_run, jsonb_build_object('remove', jsonb_build_object('removed', jsonb_build_array(v_ids->'15b'->>'file'), 'test_count', 0, 'id_file', 'deleted')));
    v_checks := v_checks || jsonb_build_object('b_file_page_closes_it', coalesce((select (outcome->'still_left') = '{"class": false, "id_file": false}'::jsonb from public.switchboard_run_requests where id = (v_ids->'15b'->>'dop')::uuid), false));

    -- h6v 15 c: the class kept by the setting (delete_after false).
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, (v_ids->'15c'->>'act')::uuid, 'real', 'test', '{"ok": true, "pass": false}', now(), now()) returning id into v_run;
    perform public.switchboard_record_run_outcome(v_run, c_none);
    v_out := (select outcome from public.switchboard_run_requests where id = (v_ids->'15c'->>'dop')::uuid);
    v_checks := v_checks || jsonb_build_object('c_class_still_left', coalesce((v_out->'still_left') = '{"class": true, "id_file": false}'::jsonb, false));
    v_checks := v_checks || jsonb_build_object('c_class_kept_says_earlier_run', coalesce((v_out->'class_kept'->>'name') = 'TestFixBatch' and (v_out->'class_kept'->>'why') like 'an earlier run of this data operation left it%', false));
    v_checks := v_checks || jsonb_build_object('c_file_not_carried', coalesce((v_out->>'id_file') = 'none' and not (v_out ? 'id_file_reported'), false));
    v_rm1 := (public.switchboard_queue_run_request((v_ids->'15c'->'rmv') || jsonb_build_object('steps', c_cls_only))->>'request_id')::uuid;
    v_tok := substring(public.switchboard_issue_run_link(v_rm1)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tok);
    v_act := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, null)->>'action_id')::uuid;
    update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_act;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'test', '{"ok": true, "pass": true}', now(), now()) returning id into v_run;
    perform public.switchboard_record_run_outcome(v_run, '{"remove": {"removed": ["TestFixBatch", "TestFixBatchTest"], "test_count": 3, "id_file": "none"}}'::jsonb);
    v_checks := v_checks || jsonb_build_object('c_class_page_closes_it', coalesce((select (outcome->'still_left') = '{"class": false, "id_file": false}'::jsonb from public.switchboard_run_requests where id = (v_ids->'15c'->>'dop')::uuid), false));

    -- h6v 15 d: nothing left; a resend that left more records it.
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, (v_ids->'15d'->>'act')::uuid, 'real', 'test', '{"ok": false}', now(), now()) returning id into v_run;
    perform public.switchboard_record_run_outcome(v_run, jsonb_build_object('changed', 1, 'job', '{"batches_done": 1, "batches": 7, "errors": 1}'::jsonb, 'input', 'ids', 'id_file', 'left', 'class_kept', c_kept));
    v_out := (select outcome from public.switchboard_run_requests where id = (v_ids->'15d'->>'dop')::uuid);
    v_checks := v_checks || jsonb_build_object('d_resend_left_more', coalesce((v_out->'still_left') = '{"class": true, "id_file": true}'::jsonb and not (v_out ? 'left_kept_from_run'), false));

    -- h6v 15 e: the class left; the resend left the file itself.
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, (v_ids->'15e'->>'act')::uuid, 'real', 'test', '{"ok": false}', now(), now()) returning id into v_run;
    perform public.switchboard_record_run_outcome(v_run, '{"changed": 1, "job": {"batches_done": 1, "batches": 7, "errors": 1}, "input": "ids", "id_file": "left"}'::jsonb);
    v_out := (select outcome from public.switchboard_run_requests where id = (v_ids->'15e'->>'dop')::uuid);
    v_checks := v_checks || jsonb_build_object('e_both_left', coalesce((v_out->'still_left') = '{"class": true, "id_file": true}'::jsonb, false));
    v_checks := v_checks || jsonb_build_object('e_own_file_kept', coalesce((v_out->>'id_file') = 'left' and not (v_out ? 'id_file_reported'), false));
    v_checks := v_checks || jsonb_build_object('e_class_carried', coalesce((v_out->'class_kept') = c_kept and (v_out->>'left_kept_from_run') = (v_ids->'15e'->>'run1'), false));

    -- h6v 15 g: a removal page removed the class and left the file; a resend keeps only the file.
    v_rm1 := (public.switchboard_queue_run_request((v_ids->'15g'->'rmv') || jsonb_build_object('steps', c_full))->>'request_id')::uuid;
    v_tok := substring(public.switchboard_issue_run_link(v_rm1)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tok);
    v_act := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, null)->>'action_id')::uuid;
    update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_act;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'test', '{"ok": true, "pass": true}', now(), now()) returning id into v_run;
    perform public.switchboard_record_run_outcome(v_run, '{"remove": {"removed": ["TestFixBatch", "TestFixBatchTest"], "test_count": 3, "id_file": "left"}}'::jsonb);
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, (v_ids->'15g'->>'act')::uuid, 'real', 'test', '{"ok": true, "pass": false}', now(), now()) returning id into v_run;
    perform public.switchboard_record_run_outcome(v_run, c_none);
    v_out := (select outcome from public.switchboard_run_requests where id = (v_ids->'15g'->>'dop')::uuid);
    v_checks := v_checks || jsonb_build_object('g_only_file_kept', coalesce((v_out->'still_left') = '{"class": false, "id_file": true}'::jsonb
                                                                            and not (v_out ? 'class_kept') and (v_out->>'id_file') = 'left', false));

    -- ---- 7. New (270, 272): a passed Check results counts as gone (x). Start records its job {id, started_at}. ----
    v_dop := (v_ids->'x'->>'dop')::uuid;
    v_tok := v_ids->'x'->>'tok';
    v_msg := null;
    begin perform public.switchboard_consume_run_link(v_tok, v_ids->'x'->>'fp', c_ready, null, 'check_results'); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('ck_before_outcome_refused', coalesce(v_msg like '%has no recorded outcome with its batch job%', false));
    if not coalesce(v_msg like '%has no recorded outcome with its batch job%', false) then v_checks := v_checks || jsonb_build_object('ck_before_outcome_got', coalesce(v_msg, 'consumed')); end if;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, (v_ids->'x'->>'act')::uuid, 'real', 'test', '{"ok": false}', now(), now()) returning id into v_run;
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, jsonb_build_object('job', '{"id": "7071x000000ABCD", "started_at": "2026-12-09T10:00:00Z"}'::jsonb,
                                                                                  'input', 'ids', 'id_file', 'left', 'class_kept', c_kept));
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('ck_job_id_only_kept', coalesce(v_msg is null and (select (outcome->'still_left') = '{"class": true, "id_file": true}'::jsonb
                                                                                                     from public.switchboard_run_requests where id = v_dop), false));
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('ck_job_id_only_kept_got', v_msg); end if;
    -- A Check results that did not pass refreshes nothing.
    v_act := (public.switchboard_consume_run_link(v_tok, v_ids->'x'->>'fp', c_ready, null, 'check_results')->>'action_id')::uuid;
    update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_act;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'test', '{"ok": true, "pass": false, "check_results": {"removed": [], "id_file": "left"}}', now(), now()) returning id into v_run;
    v_out := public.switchboard_refresh_still_left(v_run);
    v_checks := v_checks || jsonb_build_object('ck_failed_not_refreshed', coalesce((v_out->'refreshed') = 'false'::jsonb
      and (select (outcome->'still_left') = '{"class": true, "id_file": true}'::jsonb from public.switchboard_run_requests where id = v_dop), false));
    -- A passed one that removed the class, its test and the Id file closes both.
    v_act := (public.switchboard_consume_run_link(v_tok, v_ids->'x'->>'fp', c_ready, null, 'check_results')->>'action_id')::uuid;
    update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_act;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'test', '{"ok": true, "pass": true, "check_results": {"removed": ["TestFixBatch", "TestFixBatchTest"], "id_file": "deleted"}}', now(), now()) returning id into v_run;
    v_out := public.switchboard_refresh_still_left(v_run);
    v_checks := v_checks || jsonb_build_object('ck_passed_closes_both', coalesce((v_out->'refreshed') = 'true'::jsonb
      and (v_out->'still_left') = '{"class": false, "id_file": false}'::jsonb
      and (select (outcome->'still_left') = '{"class": false, "id_file": false}'::jsonb from public.switchboard_run_requests where id = v_dop), false));
    v_msg := null;
    begin perform public.switchboard_consume_run_link(v_tok, v_ids->'x'->>'fp', c_ready, null, 'check_results'); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('ck_after_pass_refused', coalesce(v_msg like '%already checked, and passed%', false));
    if not coalesce(v_msg like '%already checked, and passed%', false) then v_checks := v_checks || jsonb_build_object('ck_after_pass_got', coalesce(v_msg, 'consumed')); end if;
    v_msg := null; v_state := null;
    begin perform public.switchboard_queue_run_request((v_ids->'x'->'rmv') || jsonb_build_object('steps', c_full)); exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    v_checks := v_checks || jsonb_build_object('ck_removal_page_refused', coalesce(v_state = '23514' and v_msg like '%left nothing in production%', false));
    if not coalesce(v_state = '23514' and v_msg like '%left nothing in production%', false) then v_checks := v_checks || jsonb_build_object('ck_removal_page_got', coalesce(v_msg, 'queued')); end if;
    -- A resend after it carries nothing: the earlier run's class and file count as gone (272's carry, 264's rule, reads 270's check_results_gone).
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, (v_ids->'x'->>'act')::uuid, 'real', 'test', '{"ok": true, "pass": false}', now(), now()) returning id into v_run;
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, c_none); exception when others then v_msg := sqlerrm; end;
    v_out := (select outcome from public.switchboard_run_requests where id = v_dop);
    v_checks := v_checks || jsonb_build_object('ck_resend_carries_nothing', coalesce(v_msg is null and (v_out->'still_left') = '{"class": false, "id_file": false}'::jsonb
      and not (v_out ? 'left_kept_from_run') and not (v_out ? 'id_file_reported') and not (v_out ? 'class_kept'), false));
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('ck_resend_carries_nothing_got', v_msg); end if;

    -- ---- 8. grants and conformance ----
    v_checks := v_checks || jsonb_build_object('grants', coalesce(has_function_privilege('authenticated', 'public.switchboard_queue_run_request(jsonb)', 'execute')
      and has_function_privilege('authenticated', 'public.switchboard_consume_run_link(text, text, jsonb, integer, text)', 'execute')
      and has_function_privilege('authenticated', 'public.switchboard_retry_run(text, text, jsonb, integer)', 'execute')
      and has_function_privilege('service_role', 'public.switchboard_record_run_outcome(uuid, jsonb)', 'execute')
      and not has_function_privilege('authenticated', 'public.switchboard_record_run_outcome(uuid, jsonb)', 'execute')
      and has_function_privilege('service_role', 'public.switchboard_refresh_still_left(uuid)', 'execute')
      and not has_function_privilege('authenticated', 'public.switchboard_refresh_still_left(uuid)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_queue_run_request(jsonb)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_consume_run_link(text, text, jsonb, integer, text)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_retry_run(text, text, jsonb, integer)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_record_run_outcome(uuid, jsonb)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_refresh_still_left(uuid)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_check_results_gone(uuid, text)', 'execute'), false));
    v_checks := v_checks || jsonb_build_object('conformant', coalesce(public.platform_check_conformance() like 'CONFORMANT%', false));

    v_result := jsonb_build_object(
      'all_passed', not exists (select 1 from jsonb_each(v_checks) where jsonb_typeof(value) = 'boolean' and value <> 'true'::jsonb),
      'passed', (select count(*) from jsonb_each(v_checks) where value = 'true'::jsonb),
      'total', (select count(*) from jsonb_each(v_checks) where jsonb_typeof(value) = 'boolean'),
      'failed', (select coalesce(jsonb_agg(key), '[]'::jsonb) from jsonb_each(v_checks) where jsonb_typeof(value) = 'boolean' and value <> 'true'::jsonb),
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
