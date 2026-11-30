-- sb3_pages-h6v s44: migration 264 (spec 17.24), switchboard_record_run_outcome keeps what an earlier run left. Acting
-- as Alex (auth.uid() from the JWT claims). Six logic data operations (projects h6v-264-a, b, c, d, e, g) are queued
-- and approved through the functions; their runs are made by hand, each later one a resend's run on the same link.
-- Covers:
--   a: the first run left the class and the Id file; a resend that stopped before upload_ids reports none: both stay
--      left (id_file left, id_file_reported none, class_kept carried, left_kept_from_run); a removal page that finds
--      them gone closes both; a later resend keeps nothing;
--   b: only the Id file left; the resend keeps the file and adds no class; a file-only removal page closes it;
--   c: the class kept by the setting (delete_after false); a resend with no job keeps it as class_kept saying an
--      earlier run left it; a class-only removal page closes it;
--   d: nothing left; a resend that left the class and the file records them (it may leave more), nothing carried;
--   e: the class left; a resend that left the file itself keeps its own id_file and carries the class;
--   g: a removal page removed the class and left the file; a resend keeps only the file;
--   the comment, grants and conformance.
-- Everything is undone. Run after the migration with --test.
-- Result: one row, with all_passed, failed and checks.
-- supabase/tests/sb3_pages-h6v/15_keep_left_test.sql

do $$
declare
  c_alex   constant uuid := '26f0707f-b586-4a3e-841c-8c313d6ab1e5';
  c_ready  constant jsonb := '{"answer": "running", "panel": true, "helper": true}';
  c_prod   constant jsonb := '{"alias": "test-prod", "org_type": "production", "role": "target"}';
  c_sb     constant jsonb := '{"alias": "test-sb", "org_type": "sandbox", "role": "rehearsal"}';
  c_commit constant text := '4f9c2ab71d03e5c8';
  c_pre_steps constant jsonb := '[{"code": "count_filter"}, {"code": "login_can_change"}, {"code": "list_automation"}, {"code": "save_backup"}, {"code": "confirm_sandbox_code"}, {"code": "run_sandbox_tests"}, {"code": "create_test"}, {"code": "rehearse_operation"}, {"code": "check_predicted"}, {"code": "check_search_count"}, {"code": "rehearse_remove"}, {"code": "delete_test"}]';
  c_ids_steps constant jsonb := '[{"code": "still_match_backup"}, {"code": "login_can_write"}, {"code": "automation_unchanged"}, {"code": "validate_class"}, {"code": "deploy_class"}, {"code": "confirm_reviewed_code"}, {"code": "type_count"}, {"code": "upload_ids"}, {"code": "write"}, {"code": "read_back"}, {"code": "remove_class"}, {"code": "delete_id_file"}, {"code": "save_results"}]';
  c_full   constant jsonb := '[{"code": "find_kept_class"}, {"code": "validate_removal"}, {"code": "type_count"}, {"code": "remove_class"}, {"code": "delete_id_file"}, {"code": "confirm_gone"}, {"code": "save_results"}]';
  c_cls_only constant jsonb := '[{"code": "find_kept_class"}, {"code": "validate_removal"}, {"code": "type_count"}, {"code": "remove_class"}, {"code": "confirm_gone"}, {"code": "save_results"}]';
  c_file   constant jsonb := '[{"code": "find_kept_class"}, {"code": "type_count"}, {"code": "delete_id_file"}, {"code": "confirm_gone"}, {"code": "save_results"}]';
  c_kept   constant jsonb := '{"name": "TestFixBatch", "why": "the batch job stopped"}';
  c_none   constant jsonb := '{"changed": 0, "input": "ids", "id_file": "none"}';
  -- Each case: code, the delete_after setting, the first run's result and outcome.
  c_cases  constant jsonb := '[
    {"c": "a", "keep": false, "result": {"ok": false}, "first": {"changed": 400, "job": {"batches_done": 2, "batches": 7, "errors": 1}, "input": "ids", "id_file": "left", "class_kept": {"name": "TestFixBatch", "why": "the batch job stopped"}}},
    {"c": "b", "keep": false, "result": {"ok": true, "pass": true}, "first": {"changed": 3, "job": {"batches_done": 1, "batches": 1, "errors": 0}, "input": "ids", "id_file": "left"}},
    {"c": "c", "keep": true, "result": {"ok": true, "pass": true}, "first": {"changed": 3, "job": {"batches_done": 1, "batches": 1, "errors": 0}, "input": "ids", "id_file": "deleted"}},
    {"c": "d", "keep": false, "result": {"ok": true, "pass": true}, "first": {"changed": 3, "job": {"batches_done": 1, "batches": 1, "errors": 0}, "input": "ids", "id_file": "deleted"}},
    {"c": "e", "keep": false, "result": {"ok": false}, "first": {"changed": 100, "job": {"batches_done": 1, "batches": 7, "errors": 1}, "input": "ids", "id_file": "deleted", "class_kept": {"name": "TestFixBatch", "why": "the batch job stopped"}}},
    {"c": "g", "keep": false, "result": {"ok": false}, "first": {"changed": 400, "job": {"batches_done": 2, "batches": 7, "errors": 1}, "input": "ids", "id_file": "left", "class_kept": {"name": "TestFixBatch", "why": "the batch job stopped"}}}]';
  v_checks jsonb := '{}'::jsonb;
  v_result jsonb;
  v_msg    text;
  v_ev     jsonb;
  v_cls    jsonb;
  v_lp     jsonb;
  v_req    jsonb;
  v_case   jsonb;
  v_p      jsonb;
  v_ids    jsonb := '{}'::jsonb;
  v_out    jsonb;
  v_c      text;
  v_tok    text;
  v_pre    uuid;
  v_dop    uuid;
  v_rev    uuid;
  v_act    uuid;
  v_ract   uuid;
  v_rm     uuid;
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
    v_cls := jsonb_build_object('name', 'TestFixBatch', 'test_class', 'TestFixBatchTest', 'commit', c_commit, 'input', 'ids',
                                'files', '["force-app/main/default/classes/TestFixBatch.cls"]'::jsonb);
    v_lp := jsonb_build_object(
      'page', 'precheck', 'headline', 'TEST: 264', 'simulation', false,
      'problem', '{"label": "P1", "sentence": "A test."}'::jsonb, 'side_effects', 'None, a test.',
      'orgs', jsonb_build_array(c_prod, c_sb),
      'operation', jsonb_build_object('kind', 'logic', 'object', 'Gift__c', 'object_label', 'Gift', 'fields', '["Stage__c"]'::jsonb, 'class', v_cls),
      'selected_by', '{"kind": "filter", "text": "Pledged gifts."}'::jsonb,
      'counts', '{"expected": 3, "total": 3}'::jsonb,
      'predicted', '{"test_records": [{"label": "T1", "before": {"Stage__c": "Pledged"}, "after": {"Stage__c": "Received"}}], "counts": {"before": 3, "goal": 3, "knock_on": 0}}'::jsonb,
      'undo', '{"level": "backup_only", "cannot_undo": ["Rollups recalculate twice."]}'::jsonb,
      'steps', c_pre_steps);

    -- ---- 0. each case: a logic data operation, approved, its first run's outcome kept ----
    for v_case in select * from jsonb_array_elements(c_cases) loop
      v_c := v_case->>'c';
      v_req := v_lp || jsonb_build_object('project_code', 'h6v-264-' || v_c, 'run_tag', 'h6v-264-' || v_c || '-s1-ab12',
                 'temp_code', jsonb_build_object('delete_after', not ((v_case->'keep') = 'true'::jsonb), 'from', 'client', 'removal_test', 'TestOtherTest'));
      v_pre := (public.switchboard_queue_run_request(v_req)->>'request_id')::uuid;
      update public.switchboard_run_requests set evidence = v_ev where id = v_pre;
      insert into public.switchboard_code_reviews (user_id, request_id, commit, review, status)
      values (c_alex, v_pre, c_commit, '{}'::jsonb, 'reviewed') returning id into v_rev;
      v_dop := (public.switchboard_queue_run_request(v_req || jsonb_build_object('page', 'dataop', 'orgs', jsonb_build_array(c_prod), 'pre_check_request_id', v_pre,
                 'steps', c_ids_steps, 'code_review', jsonb_build_object('review_id', v_rev, 'commit', c_commit)))->>'request_id')::uuid;
      v_tok := substring(public.switchboard_issue_run_link(v_dop)->>'url' from '/run/([0-9a-f]{64})$');
      v_p := public.switchboard_run_preview(v_tok);
      v_act := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, 3)->>'action_id')::uuid;
      update public.switchboard_actions set picked_up_at = now(), status = 'failed' where id = v_act;
      insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
      values (c_alex, v_act, 'real', 'test', v_case->'result', now(), now()) returning id into v_run;
      perform public.switchboard_record_run_outcome(v_run, v_case->'first');
      v_ids := v_ids || jsonb_build_object(v_c, jsonb_build_object('dop', v_dop, 'act', v_act, 'run1', v_run,
                 'rmv', jsonb_build_object(
                   'page', 'remove_temp_code', 'project_code', 'h6v-264-' || v_c, 'run_tag', 'h6v-264-' || v_c || '-s6-ef78', 'headline', 'TEST: 264 REMOVAL', 'simulation', false,
                   'problem', '{"label": "P1", "sentence": "A test."}'::jsonb, 'side_effects', 'None, a test.',
                   'orgs', jsonb_build_array(c_prod),
                   'operation', jsonb_build_object('kind', 'remove_class', 'object', 'Gift__c', 'object_label', 'Gift', 'class', v_cls - 'input'::text),
                   'removal_of', jsonb_build_object('request_id', v_dop, 'run_tag', 'h6v-264-' || v_c || '-s1-ab12'),
                   'temp_code', '{"removal_test": "TestOtherTest"}'::jsonb),
                 'file', 'dataop-ids:TestFixBatch:h6v-264-' || v_c || '-s1-ab12'));
    end loop;
    v_checks := v_checks || jsonb_build_object('setup_six', (select count(*) = 6 from jsonb_each(v_ids)));
    v_checks := v_checks || jsonb_build_object('first_runs_left', coalesce((select (outcome->'still_left') = '{"class": true, "id_file": true}'::jsonb from public.switchboard_run_requests where id = (v_ids->'a'->>'dop')::uuid), false)
      and coalesce((select (outcome->'still_left') = '{"class": false, "id_file": true}'::jsonb from public.switchboard_run_requests where id = (v_ids->'b'->>'dop')::uuid), false)
      and coalesce((select (outcome->'still_left') = '{"class": true, "id_file": false}'::jsonb from public.switchboard_run_requests where id = (v_ids->'c'->>'dop')::uuid), false)
      and coalesce((select (outcome->'still_left') = '{"class": false, "id_file": false}'::jsonb from public.switchboard_run_requests where id = (v_ids->'d'->>'dop')::uuid), false)
      and coalesce((select (outcome->'still_left') = '{"class": true, "id_file": false}'::jsonb from public.switchboard_run_requests where id = (v_ids->'e'->>'dop')::uuid), false)
      and coalesce((select (outcome->'still_left') = '{"class": true, "id_file": true}'::jsonb from public.switchboard_run_requests where id = (v_ids->'g'->>'dop')::uuid), false));

    -- ---- a: a resend that stopped before upload_ids keeps both; a removal page closes them; a later resend keeps nothing ----
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, (v_ids->'a'->>'act')::uuid, 'real', 'test', '{"ok": true, "pass": false}', now(), now()) returning id into v_run;
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, c_none); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('a_resend_kept', v_msg is null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('a_resend_kept_error', v_msg); end if;
    v_out := (select outcome from public.switchboard_run_requests where id = (v_ids->'a'->>'dop')::uuid);
    v_checks := v_checks || jsonb_build_object('a_both_still_left', coalesce((v_out->'still_left') = '{"class": true, "id_file": true}'::jsonb, false));
    v_checks := v_checks || jsonb_build_object('a_file_kept_left', coalesce((v_out->>'id_file') = 'left' and (v_out->>'id_file_reported') = 'none', false));
    v_checks := v_checks || jsonb_build_object('a_class_kept_carried', coalesce((v_out->'class_kept') = c_kept, false));
    v_checks := v_checks || jsonb_build_object('a_names_earlier_run', coalesce((v_out->>'left_kept_from_run') = (v_ids->'a'->>'run1'), false));
    v_checks := v_checks || jsonb_build_object('a_own_report_kept', coalesce((v_out->'changed') = '0'::jsonb
      and (select outcome_run_id from public.switchboard_run_requests where id = (v_ids->'a'->>'dop')::uuid) = v_run, false));
    -- Cold review: a resend that keeps its own class says so in its own words; nothing of the earlier class_kept replaces it.
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, (v_ids->'a'->>'act')::uuid, 'real', 'test', '{"ok": false}', now(), now()) returning id into v_run;
    perform public.switchboard_record_run_outcome(v_run, '{"changed": 0, "class_kept": {"name": "TestFixBatch", "why": "this resend stopped too"}}'::jsonb);
    v_out := (select outcome from public.switchboard_run_requests where id = (v_ids->'a'->>'dop')::uuid);
    v_checks := v_checks || jsonb_build_object('a_own_class_kept_wins', coalesce((v_out->'class_kept'->>'why') = 'this resend stopped too'
      and (v_out->'still_left') = '{"class": true, "id_file": true}'::jsonb, false));
    -- A failed resend that reported no id_file: the file stays left, its own report stored as null.
    v_checks := v_checks || jsonb_build_object('a_no_id_file_reported_null', coalesce((v_out->>'id_file') = 'left' and (v_out->'id_file_reported') = 'null'::jsonb, false));
    -- Two resends in a row still name the run that first left it.
    v_checks := v_checks || jsonb_build_object('a_chain_names_first_run', coalesce((v_out->>'left_kept_from_run') = (v_ids->'a'->>'run1'), false));
    -- The database's own keys are refused from a run.
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, (v_ids->'a'->>'act')::uuid, 'real', 'test', '{"ok": false}', now(), now()) returning id into v_run;
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"changed": 0, "id_file_reported": "none"}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('a_db_keys_refused', coalesce(v_msg like '%kept by the database, never sent by a run%', false));
    v_rm := (public.switchboard_queue_run_request((v_ids->'a'->'rmv') || jsonb_build_object('steps', c_full))->>'request_id')::uuid;
    v_tok := substring(public.switchboard_issue_run_link(v_rm)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tok);
    v_ract := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, null)->>'action_id')::uuid;
    update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_ract;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_ract, 'real', 'test', '{"ok": true, "pass": true}', now(), now()) returning id into v_run;
    perform public.switchboard_record_run_outcome(v_run, jsonb_build_object('remove', jsonb_build_object('removed', '[]'::jsonb,
              'already_gone', jsonb_build_array('TestFixBatch', 'TestFixBatchTest', v_ids->'a'->>'file'), 'test_count', 0, 'id_file', 'none')));
    v_checks := v_checks || jsonb_build_object('a_removal_closes_both', coalesce((select (outcome->'still_left') = '{"class": false, "id_file": false}'::jsonb from public.switchboard_run_requests where id = (v_ids->'a'->>'dop')::uuid), false));
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, (v_ids->'a'->>'act')::uuid, 'real', 'test', '{"ok": true, "pass": false}', now(), now()) returning id into v_run;
    perform public.switchboard_record_run_outcome(v_run, c_none);
    v_out := (select outcome from public.switchboard_run_requests where id = (v_ids->'a'->>'dop')::uuid);
    v_checks := v_checks || jsonb_build_object('a_later_resend_keeps_nothing', coalesce((v_out->'still_left') = '{"class": false, "id_file": false}'::jsonb
                                                                                        and not (v_out ? 'left_kept_from_run') and (v_out->>'id_file') = 'none' and not (v_out ? 'class_kept'), false));

    -- ---- b: only the Id file left ----
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, (v_ids->'b'->>'act')::uuid, 'real', 'test', '{"ok": true, "pass": false}', now(), now()) returning id into v_run;
    perform public.switchboard_record_run_outcome(v_run, c_none);
    v_out := (select outcome from public.switchboard_run_requests where id = (v_ids->'b'->>'dop')::uuid);
    v_checks := v_checks || jsonb_build_object('b_file_still_left', coalesce((v_out->'still_left') = '{"class": false, "id_file": true}'::jsonb and (v_out->>'id_file') = 'left', false));
    v_checks := v_checks || jsonb_build_object('b_no_class_added', coalesce(not (v_out ? 'class_kept'), false));
    v_rm := (public.switchboard_queue_run_request(((v_ids->'b'->'rmv') - 'temp_code') || jsonb_build_object('steps', c_file))->>'request_id')::uuid;
    v_tok := substring(public.switchboard_issue_run_link(v_rm)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tok);
    v_ract := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, null)->>'action_id')::uuid;
    update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_ract;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_ract, 'real', 'test', '{"ok": true, "pass": true}', now(), now()) returning id into v_run;
    perform public.switchboard_record_run_outcome(v_run, jsonb_build_object('remove', jsonb_build_object('removed', jsonb_build_array(v_ids->'b'->>'file'), 'test_count', 0, 'id_file', 'deleted')));
    v_checks := v_checks || jsonb_build_object('b_file_page_closes_it', coalesce((select (outcome->'still_left') = '{"class": false, "id_file": false}'::jsonb from public.switchboard_run_requests where id = (v_ids->'b'->>'dop')::uuid), false));

    -- ---- c: the class kept by the setting ----
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, (v_ids->'c'->>'act')::uuid, 'real', 'test', '{"ok": true, "pass": false}', now(), now()) returning id into v_run;
    perform public.switchboard_record_run_outcome(v_run, c_none);
    v_out := (select outcome from public.switchboard_run_requests where id = (v_ids->'c'->>'dop')::uuid);
    v_checks := v_checks || jsonb_build_object('c_class_still_left', coalesce((v_out->'still_left') = '{"class": true, "id_file": false}'::jsonb, false));
    v_checks := v_checks || jsonb_build_object('c_class_kept_says_earlier_run', coalesce((v_out->'class_kept'->>'name') = 'TestFixBatch' and (v_out->'class_kept'->>'why') like 'an earlier run of this data operation left it%', false));
    v_checks := v_checks || jsonb_build_object('c_file_not_carried', coalesce((v_out->>'id_file') = 'none' and not (v_out ? 'id_file_reported'), false));
    v_rm := (public.switchboard_queue_run_request((v_ids->'c'->'rmv') || jsonb_build_object('steps', c_cls_only))->>'request_id')::uuid;
    v_tok := substring(public.switchboard_issue_run_link(v_rm)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tok);
    v_ract := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, null)->>'action_id')::uuid;
    update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_ract;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_ract, 'real', 'test', '{"ok": true, "pass": true}', now(), now()) returning id into v_run;
    perform public.switchboard_record_run_outcome(v_run, '{"remove": {"removed": ["TestFixBatch", "TestFixBatchTest"], "test_count": 3, "id_file": "none"}}'::jsonb);
    v_checks := v_checks || jsonb_build_object('c_class_page_closes_it', coalesce((select (outcome->'still_left') = '{"class": false, "id_file": false}'::jsonb from public.switchboard_run_requests where id = (v_ids->'c'->>'dop')::uuid), false));

    -- ---- d: nothing left; a resend that left more records it ----
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, (v_ids->'d'->>'act')::uuid, 'real', 'test', '{"ok": false}', now(), now()) returning id into v_run;
    perform public.switchboard_record_run_outcome(v_run, jsonb_build_object('changed', 1, 'job', '{"batches_done": 1, "batches": 7, "errors": 1}'::jsonb, 'input', 'ids', 'id_file', 'left', 'class_kept', c_kept));
    v_out := (select outcome from public.switchboard_run_requests where id = (v_ids->'d'->>'dop')::uuid);
    v_checks := v_checks || jsonb_build_object('d_resend_left_more', coalesce((v_out->'still_left') = '{"class": true, "id_file": true}'::jsonb and not (v_out ? 'left_kept_from_run'), false));

    -- ---- e: the class left; the resend left the file itself ----
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, (v_ids->'e'->>'act')::uuid, 'real', 'test', '{"ok": false}', now(), now()) returning id into v_run;
    perform public.switchboard_record_run_outcome(v_run, '{"changed": 1, "job": {"batches_done": 1, "batches": 7, "errors": 1}, "input": "ids", "id_file": "left"}'::jsonb);
    v_out := (select outcome from public.switchboard_run_requests where id = (v_ids->'e'->>'dop')::uuid);
    v_checks := v_checks || jsonb_build_object('e_both_left', coalesce((v_out->'still_left') = '{"class": true, "id_file": true}'::jsonb, false));
    v_checks := v_checks || jsonb_build_object('e_own_file_kept', coalesce((v_out->>'id_file') = 'left' and not (v_out ? 'id_file_reported'), false));
    v_checks := v_checks || jsonb_build_object('e_class_carried', coalesce((v_out->'class_kept') = c_kept and (v_out->>'left_kept_from_run') = (v_ids->'e'->>'run1'), false));

    -- ---- g: a removal page removed the class and left the file; a resend keeps only the file ----
    v_rm := (public.switchboard_queue_run_request((v_ids->'g'->'rmv') || jsonb_build_object('steps', c_full))->>'request_id')::uuid;
    v_tok := substring(public.switchboard_issue_run_link(v_rm)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tok);
    v_ract := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, null)->>'action_id')::uuid;
    update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_ract;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_ract, 'real', 'test', '{"ok": true, "pass": true}', now(), now()) returning id into v_run;
    perform public.switchboard_record_run_outcome(v_run, '{"remove": {"removed": ["TestFixBatch", "TestFixBatchTest"], "test_count": 3, "id_file": "left"}}'::jsonb);
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, (v_ids->'g'->>'act')::uuid, 'real', 'test', '{"ok": true, "pass": false}', now(), now()) returning id into v_run;
    perform public.switchboard_record_run_outcome(v_run, c_none);
    v_out := (select outcome from public.switchboard_run_requests where id = (v_ids->'g'->>'dop')::uuid);
    v_checks := v_checks || jsonb_build_object('g_only_file_kept', coalesce((v_out->'still_left') = '{"class": false, "id_file": true}'::jsonb
                                                                            and not (v_out ? 'class_kept') and (v_out->>'id_file') = 'left', false));

    -- ---- comment, grants and conformance ----
    v_checks := v_checks || jsonb_build_object('comment_says_264', coalesce(position('264:' in coalesce(obj_description('public.switchboard_record_run_outcome(uuid, jsonb)'::regprocedure, 'pg_proc'), '')) > 0, false));
    v_checks := v_checks || jsonb_build_object('grants', coalesce(has_function_privilege('service_role', 'public.switchboard_record_run_outcome(uuid, jsonb)', 'execute')
      and not has_function_privilege('authenticated', 'public.switchboard_record_run_outcome(uuid, jsonb)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_record_run_outcome(uuid, jsonb)', 'execute'), false));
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
