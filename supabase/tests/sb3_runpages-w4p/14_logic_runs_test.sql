-- sb3_runpages-w4p 2.rp2 s33: h6v tests 12 (supabase/tests/sb3_pages-h6v/12_logic_runs_test.sql, migration 261, spec
-- 17.16) and 18 (supabase/tests/sb3_pages-h6v/18_org_type_label_test.sql, migration 267, spec 17.32) rewritten on
-- today's contract: one 7b logic base (selected_by ids or soql, operation.writes, operation.class with input, batch_size,
-- the list-shaped rehearsal, 270's logicPrecheckSteps and logicDataopSteps, a reviewed code review with commit_full and
-- the helper's diff). The live bodies: queue, correct and consume 270, shape 277, outcome 272, evidence 266, retry 273.
-- Acting as Alex (auth.uid() from the JWT claims). Runs, links, reviews and pickups are made by hand or through the
-- functions; nothing is picked up by a helper. Each section names the h6v item it came from. Covers:
--   h6v 12 item 1 (queue): a logic pre-check (ids and search input) and data operation accepted; the 7b shape refusals
--     that replace h6v's (a file selection, the filter, ids with search input, operation.field, operation.fields, no
--     writes, no batch_size, no rehearsal); the class, the second count, temp_code, the prediction, the undo, the steps,
--     code, code_review (none, another commit, unknown, capitals, open, another project, and (new, 7b section 11) no
--     diff); code_review, predicted, temp_code and removal_of on an update; the code review written as evidence; no
--     tests in use; another prediction, temp_code or class; a check page accepted; an undo page, an undo of a logic run,
--     a delete page and remove_class on a data operation refused;
--   h6v 12 item 2 (the removal page): as h6v, on the 7b logic run;
--   h6v 12 item 5 (consume): the review changed, a rehearsal without a commit and a check at another commit refused
--     (through Deploy and count, which passes the same gate); Start accepted after a passed Deploy and count; the
--     removal page's consume and retry re-checks;
--   h6v 12 item 7 (outcome): 272's job shape ({id, started_at} and/or the counts), input, id_file, class_kept,
--     still_left; the removal page's remove; job and id_file a logic run's only;
--   h6v 12 item 4 (evidence): the tests check, as h6v;
--   h6v 12 item 6 (correct): as h6v, plus (new) a records_filter edit to a file selection refused by the shape check;
--   h6v 18: the code_review entry's label is the target's org type, on the queue and on a code correction;
--   the table checks, grants and conformance.
-- Dropped: the 50,000-record input rule (h6v pre_ids_over_50000, pre_search_at_50000, correct_records_filter_input),
-- gone at 270 (diagnosis chooses class.input), with pre_search_over_50000_accepted replaced by search_pre_accepted at
-- 3 records; the filter-only selection (pre_ids_refused,
-- correct_records_filter_to_ids), replaced by 270's soql or ids; operation.fields' own checks (pre_no_fields,
-- pre_field_twice, correct_code_also_value), replaced by operation.writes; and the comments_say_261/267 checks, since
-- 270 to 272 rewrote those comments.
-- Everything is undone. Not a migration: queue with --test.
-- Result: one row, with all_passed, passed, total, failed and checks.
-- supabase/tests/sb3_runpages-w4p/14_logic_runs_test.sql

do $$
declare
  c_alex   constant uuid := '26f0707f-b586-4a3e-841c-8c313d6ab1e5';
  c_ready  constant jsonb := '{"answer": "running", "panel": true, "helper": true}';
  c_prod   constant jsonb := '{"alias": "test-w4p-prod", "org_type": "production", "role": "target"}';
  c_sb     constant jsonb := '{"alias": "test-w4p-sb", "org_type": "sandbox", "role": "rehearsal"}';
  c_sbt    constant jsonb := '{"alias": "test-w4p-sbt", "org_type": "sandbox", "role": "target"}';
  c_why    constant jsonb := '{"reason": "r", "items": [{"what": "w", "old": "a", "new": "b"}]}';
  c_commit constant text := '4f9c2ab71d03e5c8';
  c_new    constant text := '8b1e07d4c2a95f36';
  c_cfull  constant text := '4f9c2ab71d03e5c8' || repeat('0', 24);
  c_nfull  constant text := '8b1e07d4c2a95f36' || repeat('0', 24);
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
  c_upd_steps constant jsonb := '[{"code": "count_listed"}, {"code": "login_can_change"}, {"code": "list_automation"}, {"code": "save_backup"}, {"code": "create_test"}, {"code": "rehearse_operation"}, {"code": "rehearse_undo"}, {"code": "delete_test"}]';
  c_full   constant jsonb := '[{"code": "find_kept_class"}, {"code": "validate_removal"}, {"code": "type_count"}, {"code": "remove_class"}, {"code": "delete_id_file"}, {"code": "confirm_gone"}, {"code": "save_results"}]';
  c_cls_only constant jsonb := '[{"code": "find_kept_class"}, {"code": "validate_removal"}, {"code": "type_count"}, {"code": "remove_class"}, {"code": "confirm_gone"}, {"code": "save_results"}]';
  c_file   constant jsonb := '[{"code": "find_kept_class"}, {"code": "type_count"}, {"code": "delete_id_file"}, {"code": "confirm_gone"}, {"code": "save_results"}]';
  c_dc_pass constant jsonb := '{"ok": true, "pass": true, "deploy_count": {"count": 3, "deployed": true, "checks": [{"check": "on_github", "pass": true}, {"check": "class", "pass": true}, {"check": "meta_xml", "pass": true}]}}';
  v_checks jsonb := '{}'::jsonb;
  v_result jsonb;
  v_msg    text;
  v_ev     jsonb;
  v_cls    jsonb;
  v_lp     jsonb;
  v_ld     jsonb;
  v_sp     jsonb;
  v_rmv    jsonb;
  v_upd    jsonb;
  v_out    jsonb;
  v_p      jsonb;
  v_tok    text;
  v_tok2   text;
  v_p2     jsonb;
  v_pre    uuid;
  v_pre2   uuid;
  v_pre3   uuid;
  v_spre   uuid;
  v_dop    uuid;
  v_dop2   uuid;
  v_sdop   uuid;
  v_kdop   uuid;
  v_kpre   uuid;
  v_upre   uuid;
  v_other  uuid;
  v_rev    uuid;
  v_rev2   uuid;
  v_rev3   uuid;
  v_rm1    uuid;
  v_rm2    uuid;
  v_rm4    uuid;
  v_rm5    uuid;
  v_act    uuid;
  v_dc     uuid;
  v_run    uuid;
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
      'page', 'precheck', 'project_code', 'w4p-14-a', 'run_tag', 'w4p-14-a-s1-ab12', 'headline', 'W4P TEST: LOGIC RUNS', 'simulation', false,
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
    v_upd := jsonb_build_object('page', 'precheck', 'project_code', 'w4p-14-b', 'run_tag', 'w4p-14-b-s1-ab12', 'headline', 'W4P TEST: LOGIC RUNS UPDATE', 'simulation', false,
      'problem', '{"label": "P1", "sentence": "A test."}'::jsonb, 'side_effects', 'None.', 'orgs', jsonb_build_array(c_prod, c_sb),
      'operation', '{"kind": "update", "object": "Gift__c", "values": {"one": {"fields": {"Campaign__c": "X"}}}}'::jsonb,
      'selected_by', c_ids, 'counts', '{"expected": 3, "total": 3}'::jsonb, 'rehearsal', c_reh, 'steps', c_upd_steps);

    -- ---- 0. h6v 12 section 0: the table checks ----
    v_checks := v_checks || jsonb_build_object('table_page_check_takes_removal', coalesce((select pg_get_constraintdef(oid) like '%remove_temp_code%' from pg_constraint where conname = 'switchboard_run_requests_page_check'), false));
    v_checks := v_checks || jsonb_build_object('table_base_page_check_takes_removal', coalesce((select pg_get_constraintdef(oid) like '%remove_temp_code%' from pg_constraint where conname = 'switchboard_run_requests_base_page_check'), false));

    -- ---- 1. h6v 12 item 1: the logic pre-check ----
    v_msg := null;
    begin v_pre := (public.switchboard_queue_run_request(v_lp)->>'request_id')::uuid; exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('pre_accepted', v_msg is null and v_pre is not null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('pre_accepted_got', v_msg); end if;
    for v_case in select * from (values
        -- 7b shape (277), replacing h6v's filter-only and fields checks.
        ('pre_file_refused', v_lp || '{"selected_by": {"kind": "file", "text": "rows"}}'::jsonb, '%a logic run selects by soql or ids, never a file%'),
        ('pre_filter_refused', v_lp || '{"selected_by": {"kind": "filter", "text": "x"}}'::jsonb, '%the structured filter is gone%'),
        ('pre_ids_with_search_refused', jsonb_set(v_lp, '{operation,class,input}', '"search"'), '%with operation.class.input search the class finds its records by its own query, so select by soql%'),
        ('pre_field_refused', jsonb_set(v_lp, '{operation,field}', '"Stage__c"'), '%Leave operation.field and operation.value out%'),
        ('pre_fields_refused', jsonb_set(v_lp, '{operation,fields}', '["Stage__c"]'), '%Leave operation.fields out of a logic run%'),
        ('pre_no_writes_refused', v_lp #- '{operation,writes}', '%Add operation.writes%'),
        ('pre_no_batch_size_refused', v_lp - 'batch_size', '%Add batch_size%'),
        ('pre_no_rehearsal_refused', v_lp - 'rehearsal', '%Add rehearsal%'),
        -- h6v 12 item 1, as before.
        ('pre_no_class_refused', v_lp #- '{operation,class}', '%add operation.class%'),
        ('pre_class_string_refused', jsonb_set(v_lp, '{operation,class}', '"TestFixBatch"'), '%add operation.class%'),
        ('pre_test_class_is_class_refused', jsonb_set(v_lp, '{operation,class,test_class}', '"TestFixBatch"'), '%operation.class is {name, test_class%'),
        ('pre_bad_path_refused', jsonb_set(v_lp, '{operation,class,files}', '["../secrets.txt"]'), '%operation.class is {name, test_class%'),
        ('pre_bad_commit_refused', jsonb_set(v_lp, '{operation,class,commit}', '"XYZ"'), '%operation.class is {name, test_class%'),
        ('pre_extra_class_key_refused', jsonb_set(v_lp, '{operation,class,run_key}', '"x"'), '%operation.class is {name, test_class%'),
        ('pre_two_counts_refused', v_lp || '{"counts": {"expected": 3, "total": 4}}'::jsonb, '%a logic run has one count%'),
        ('pre_no_temp_code_refused', v_lp - 'temp_code', '%add temp_code%'),
        ('pre_temp_code_request_no_reason_refused', v_lp || '{"temp_code": {"delete_after": false, "from": "request", "removal_test": "TestOtherTest"}}'::jsonb, '%temp_code is {delete_after%'),
        ('pre_temp_code_long_reason_refused', v_lp || jsonb_build_object('temp_code', jsonb_build_object('delete_after', false, 'from', 'request', 'reason', repeat('x', 201), 'removal_test', 'TestOtherTest')), '%temp_code is {delete_after%'),
        ('pre_removal_test_is_test_class_refused', jsonb_set(v_lp, '{temp_code,removal_test}', '"TestFixBatchTest"'), '%must be another production test class%'),
        ('pre_removal_test_is_class_refused', jsonb_set(v_lp, '{temp_code,removal_test}', '"TestFixBatch"'), '%must be another production test class%'),
        ('pre_no_prediction_refused', v_lp - 'predicted', '%add predicted%'),
        ('pre_undo_standard_refused', jsonb_set(v_lp, '{undo,level}', '"standard"'), '%undo is {level: backup_only%'),
        ('pre_no_cannot_undo_refused', v_lp || '{"undo": {"level": "backup_only"}}'::jsonb, '%undo is {level: backup_only%'),
        ('pre_rehearse_undo_refused', v_lp || jsonb_build_object('steps', (c_pre_steps - 10) || '[{"code": "rehearse_undo"}, {"code": "delete_test"}]'::jsonb), '%steps are not the agreed ones%'),
        ('pre_null_step_refused', v_lp || jsonb_build_object('steps', c_pre_steps || '[null]'::jsonb), '%steps are not the agreed ones%'),
        ('pre_ids_with_search_count_refused', v_lp || jsonb_build_object('steps', c_spre_steps), '%steps are not the agreed ones%'),
        ('pre_code_refused', v_lp || '{"code": {"commit": "abc1234"}}'::jsonb, '%leave code out of a logic run%'),
        ('pre_unknown_review_refused', v_lp || jsonb_build_object('code_review', jsonb_build_object('review_id', gen_random_uuid(), 'commit', c_commit)), '%no such code review%'),
        ('pre_review_capitals_refused', v_lp || jsonb_build_object('code_review', jsonb_build_object('review_id', upper(gen_random_uuid()::text), 'commit', c_commit)), '%code_review is {review_id (a lower-case uuid)%'),
        ('undo_page_refused', v_lp || '{"page": "undo", "undo_of": {"run_tag": "x"}}'::jsonb, '%a logic run has no undo page%'),
        ('delete_page_refused', v_lp || '{"page": "delete_test_data"}'::jsonb, '%a logic run has no delete_test_data page%'),
        ('remove_class_on_dataop_refused', v_lp || '{"page": "dataop", "operation": {"kind": "remove_class", "object": "Gift__c"}}'::jsonb, '%remove_class is the removal page%'),
        ('update_code_review_refused', v_upd || '{"code_review": {}}'::jsonb, '%leave code_review out: only a logic run has it%'),
        ('update_predicted_refused', v_upd || '{"predicted": {}}'::jsonb, '%leave predicted out: only a logic run has it%'),
        ('update_temp_code_refused', v_upd || '{"temp_code": {}}'::jsonb, '%leave temp_code out%'),
        ('update_removal_of_refused', v_upd || '{"removal_of": {}}'::jsonb, '%only a removal page names the logic run%')
      ) t(name, req, pat) loop
      v_msg := null;
      begin perform public.switchboard_queue_run_request(v_case.req); exception when others then v_msg := sqlerrm; end;
      v_checks := v_checks || jsonb_build_object(v_case.name, coalesce(v_msg like v_case.pat, false));
      if not coalesce(v_msg like v_case.pat, false) then v_checks := v_checks || jsonb_build_object(v_case.name || '_got', coalesce(v_msg, 'queued')); end if;
    end loop;
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_lp || '{"run_tag": "w4p-14-a-s1-ab15", "temp_code": {"delete_after": false, "from": "request", "reason": "Rerun next month.", "removal_test": "TestOtherTest"}}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('pre_temp_code_request_reason_accepted', v_msg is null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('pre_temp_code_request_reason_accepted_got', v_msg); end if;

    -- ---- 2. h6v 12 item 1: the logic data operation, its code review, the pre-check's tests ----
    insert into public.switchboard_code_reviews (user_id, request_id, commit, commit_full, base_commit, diff, diff_sha256, diff_at, review, status)
    values (c_alex, v_pre, c_commit, c_cfull, repeat('1', 40), c_diff, repeat('a', 64), now(), '{}'::jsonb, 'reviewed') returning id into v_rev;
    v_ld := v_lp || jsonb_build_object('page', 'dataop', 'orgs', jsonb_build_array(c_prod), 'pre_check_request_id', v_pre,
                                       'steps', c_ids_steps, 'code_review', jsonb_build_object('review_id', v_rev, 'commit', c_commit));
    update public.switchboard_run_requests set evidence = (select jsonb_agg(e) from jsonb_array_elements(v_ev) e where (e->>'check') <> 'tests') where id = v_pre;
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_ld); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('dop_pre_without_tests_refused', coalesce(v_msg like '%the pre-check has no sandbox tests in use%', false));
    if not coalesce(v_msg like '%the pre-check has no sandbox tests in use%', false) then v_checks := v_checks || jsonb_build_object('dop_pre_without_tests_got', coalesce(v_msg, 'queued')); end if;
    update public.switchboard_run_requests set evidence = v_ev where id = v_pre;
    for v_case in select * from (values
        ('dop_no_review_refused', v_ld - 'code_review', '%add code_review%'),
        ('dop_no_pre_check_refused', v_ld - 'pre_check_request_id', '%a logic data operation names its pre-check%'),
        ('dop_review_other_commit_refused', jsonb_set(v_ld, '{code_review,commit}', to_jsonb(c_new)), '%is not operation.class.commit%'),
        ('dop_undo_not_backup_only_refused', v_ld || '{"undo": {"cannot_undo": ["x"]}}'::jsonb, '%undo is {level: backup_only%'),
        ('dop_upload_before_count_refused', v_ld || '{"steps": [{"code": "still_match_backup"}, {"code": "login_can_write"}, {"code": "automation_unchanged"}, {"code": "validate_class"}, {"code": "deploy_class"}, {"code": "confirm_reviewed_code"}, {"code": "count_ids"}, {"code": "upload_ids"}, {"code": "type_count"}, {"code": "write"}, {"code": "read_back"}, {"code": "remove_class"}, {"code": "delete_id_file"}, {"code": "save_results"}]}'::jsonb, '%steps are not the agreed ones%'),
        ('dop_ids_without_delete_id_file_refused', v_ld || jsonb_build_object('steps', c_ids_steps - 12), '%steps are not the agreed ones%'),
        ('dop_other_prediction_refused', jsonb_set(v_ld, '{predicted,counts,knock_on}', '1'), '%the prediction%'),
        ('dop_other_temp_code_refused', jsonb_set(v_ld, '{temp_code,delete_after}', 'false'), '%the temporary class setting%'),
        ('dop_other_class_refused', jsonb_set(v_ld, '{operation,class,files}', '["force-app/x.cls"]'), '%the operation''s other details%'),
        -- New (7b.1 contract 3 and 5): the batch size and the rehearsal are the pre-check's.
        ('dop_other_batch_size_refused', jsonb_set(v_ld, '{batch_size,size}', '2'), '%the batch size%'),
        ('dop_other_rehearsal_refused', jsonb_set(v_ld, '{rehearsal,expect,pick}', '["TEST-3"]'), '%the rehearsal%')
      ) t(name, req, pat) loop
      v_msg := null;
      begin perform public.switchboard_queue_run_request(v_case.req); exception when others then v_msg := sqlerrm; end;
      v_checks := v_checks || jsonb_build_object(v_case.name, coalesce(v_msg like v_case.pat, false));
      if not coalesce(v_msg like v_case.pat, false) then v_checks := v_checks || jsonb_build_object(v_case.name || '_got', coalesce(v_msg, 'queued')); end if;
    end loop;
    update public.switchboard_code_reviews set status = 'open' where id = v_rev;
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_ld); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('dop_review_open_refused', coalesce(v_msg like '%is open, not reviewed%', false));
    update public.switchboard_code_reviews set status = 'reviewed' where id = v_rev;
    insert into public.switchboard_run_requests (user_id, project_code, page, base_page, simulation, pretend, request, evidence)
    values (c_alex, 'w4p-14-z', 'precheck', 'precheck', false, false, '{"headline": "other"}'::jsonb, '[]'::jsonb) returning id into v_other;
    insert into public.switchboard_code_reviews (user_id, request_id, commit, commit_full, base_commit, diff, diff_sha256, diff_at, review, status)
    values (c_alex, v_other, c_commit, c_cfull, repeat('1', 40), c_diff, repeat('a', 64), now(), '{}'::jsonb, 'reviewed') returning id into v_rev3;
    v_msg := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(v_ld, '{code_review,review_id}', to_jsonb(v_rev3::text))); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('dop_review_other_project_refused', coalesce(v_msg like '%belongs to another project%', false));
    -- New (7b.1 section 11): a review with no full commit or no diff.
    insert into public.switchboard_code_reviews (user_id, request_id, commit, review, status)
    values (c_alex, v_pre, c_commit, '{}'::jsonb, 'reviewed') returning id into v_rev3;
    v_msg := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(v_ld, '{code_review,review_id}', to_jsonb(v_rev3::text))); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('dop_review_without_diff_refused', coalesce(v_msg like '%has no full commit or no desktop helper''s diff%', false));
    delete from public.switchboard_code_reviews where id = v_rev3;

    v_msg := null;
    begin v_out := public.switchboard_queue_run_request(v_ld); exception when others then v_msg := sqlerrm; end;
    v_dop := (v_out->>'request_id')::uuid;
    v_checks := v_checks || jsonb_build_object('dop_accepted_copies_and_reviews', coalesce(v_msg is null and (v_out->>'copied_checks')::integer = 7 and (v_out->>'code_review_recorded')::boolean, false));
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('dop_accepted_got', v_msg); end if;
    v_checks := v_checks || jsonb_build_object('dop_code_review_evidence', coalesce(exists (select 1 from public.switchboard_run_requests r, jsonb_array_elements(r.evidence) e where r.id = v_dop and (e->>'check') = 'code_review' and (e->>'commit') = c_commit and (e->>'commit_full') = c_cfull and (e->>'review_id') = v_rev::text and (e->>'org') = 'production' and e ? 'passed_at'), false));
    v_checks := v_checks || jsonb_build_object('dop_tests_copied_with_count', coalesce(exists (select 1 from public.switchboard_run_requests r, jsonb_array_elements(r.evidence) e where r.id = v_dop and (e->>'check') = 'tests' and (e->'count') = '14'::jsonb), false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(jsonb_build_object('page', 'undo', 'project_code', 'w4p-14-a', 'headline', 'H', 'problem', '{"label": "P", "sentence": "S"}'::jsonb, 'side_effects', 'S', 'steps', '[{"code": "write"}]'::jsonb, 'counts', '{"undo_up_to": 3}'::jsonb, 'undo_of', jsonb_build_object('run_tag', 'x', 'request_id', v_dop))); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('undo_of_logic_refused', coalesce(v_msg like '%is a logic run, which has no undo page%', false));
    if not coalesce(v_msg like '%is a logic run, which has no undo page%', false) then v_checks := v_checks || jsonb_build_object('undo_of_logic_got', coalesce(v_msg, 'queued')); end if;
    v_msg := null;
    begin perform public.switchboard_queue_run_request(jsonb_build_object('page', 'check', 'project_code', 'w4p-14-a', 'headline', 'H', 'problem', '{"label": "P", "sentence": "S"}'::jsonb, 'side_effects', 'S', 'orgs', jsonb_build_array(c_prod), 'steps', '[{"code": "job_state"}]'::jsonb,
      'operation', jsonb_build_object('kind', 'logic', 'object', 'Gift__c', 'writes', c_writes), 'interrupted', jsonb_build_object('run_tag', 'w4p-14-a-s1-ab12', 'request_id', v_dop))); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('check_page_accepted', v_msg is null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('check_page_accepted_got', v_msg); end if;

    -- A search-input pre-check and data operation (h6v 12 item 1): soql, count_search, no upload_ids or delete_id_file.
    v_sp := jsonb_set(v_lp, '{operation,class,input}', '"search"') || jsonb_build_object('selected_by', c_soql, 'steps', c_spre_steps, 'run_tag', 'w4p-14-a-s2-ab12');
    v_msg := null;
    begin v_spre := (public.switchboard_queue_run_request(v_sp)->>'request_id')::uuid; exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('search_pre_accepted', v_msg is null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('search_pre_accepted_got', v_msg); end if;
    update public.switchboard_run_requests set evidence = v_ev where id = v_spre;
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_sp || jsonb_build_object('page', 'dataop', 'orgs', jsonb_build_array(c_prod), 'pre_check_request_id', v_spre, 'steps', c_search_steps || '[{"code": "delete_id_file"}]'::jsonb, 'code_review', jsonb_build_object('review_id', v_rev, 'commit', c_commit))); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('search_dop_with_delete_id_file_refused', coalesce(v_msg like '%steps are not the agreed ones%', false));
    v_msg := null;
    begin v_sdop := (public.switchboard_queue_run_request(v_sp || jsonb_build_object('page', 'dataop', 'orgs', jsonb_build_array(c_prod), 'pre_check_request_id', v_spre, 'steps', c_search_steps, 'code_review', jsonb_build_object('review_id', v_rev, 'commit', c_commit)))->>'request_id')::uuid;
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('search_dop_accepted', v_msg is null and v_sdop is not null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('search_dop_accepted_got', v_msg); end if;

    -- ---- 3. h6v 12 item 5: consume a logic data operation. The class gate runs on Deploy and count too, so the
    -- refusals go through it; Start then needs a passed Deploy and count (270, contract 7). ----
    v_tok := substring(public.switchboard_issue_run_link(v_dop)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tok);
    update public.switchboard_code_reviews set status = 'changes_required' where id = v_rev;
    v_msg := null;
    begin perform public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, null, 'deploy_count'); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('consume_review_changed_refused', coalesce(v_msg like '%not both rehearsed and reviewed%', false));
    if not coalesce(v_msg like '%not both rehearsed and reviewed%', false) then v_checks := v_checks || jsonb_build_object('consume_review_changed_got', coalesce(v_msg, 'consumed')); end if;
    update public.switchboard_code_reviews set status = 'reviewed' where id = v_rev;
    -- A rehearsal in use with no commit proves nothing about the class's commit (h6v cold review).
    update public.switchboard_run_requests
       set evidence = (select jsonb_agg(case when (e->>'check') = 'rehearsal' then e - 'commit'::text else e end) from jsonb_array_elements(evidence) e)
     where id = v_dop;
    v_msg := null;
    begin perform public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, null, 'deploy_count'); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('consume_rehearsal_without_commit_refused', coalesce(v_msg like '%not both rehearsed and reviewed%', false));
    update public.switchboard_run_requests
       set evidence = (select jsonb_agg(case when (e->>'check') = 'rehearsal' then e || jsonb_build_object('commit', c_commit) else e end) from jsonb_array_elements(evidence) e)
     where id = v_dop;
    update public.switchboard_run_requests
       set evidence = evidence || jsonb_build_array(jsonb_build_object('check', 'automation', 'org', 'production', 'passed_at', now(), 'commit', c_new))
     where id = v_dop;
    v_msg := null;
    begin perform public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, null, 'deploy_count'); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('consume_check_other_commit_refused', coalesce(v_msg like '%not both rehearsed and reviewed%', false));
    update public.switchboard_run_requests
       set evidence = (select jsonb_agg(e) from jsonb_array_elements(evidence) e where not (e ? 'commit' and (e->>'commit') = c_new))
     where id = v_dop;
    v_msg := null;
    begin perform public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, 3, 'approve'); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('consume_start_without_deploy_count_refused', coalesce(v_msg like '%Start needs a passed Deploy and count first%', false));
    v_dc := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, null, 'deploy_count')->>'action_id')::uuid;
    update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_dc;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_dc, 'real', 'test', c_dc_pass, now(), now());
    v_msg := null;
    begin v_act := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, 3, 'approve')->>'action_id')::uuid; exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('consume_logic_accepted', v_msg is null and v_act is not null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('consume_logic_accepted_got', v_msg); end if;
    update public.switchboard_actions set picked_up_at = now(), status = 'failed' where id = v_act;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'test', '{"ok": false}', now(), now()) returning id into v_run;

    -- ---- 4. h6v 12 item 7: the logic run's outcome, on 272's job shape ----
    for v_case in select * from (values
        ('outcome_job_not_object_refused', '{"job": 7}'::jsonb, '%a logic run''s job is {id, started_at}%'),
        ('outcome_job_extra_key_refused', '{"job": {"batches_done": 1, "batches": 7, "errors": 0, "x": 1}}'::jsonb, '%a logic run''s job is {id, started_at}%'),
        ('outcome_job_done_over_refused', '{"job": {"batches_done": 8, "batches": 7, "errors": 0}}'::jsonb, '%a logic run''s job is {id, started_at}%'),
        -- 262 tidied h6v's cast error: a fraction gets the function's own words now.
        ('outcome_job_fraction_refused', '{"job": {"batches_done": 1.5, "batches": 7, "errors": 0}}'::jsonb, '%a logic run''s job is {id, started_at}%'),
        -- New (7b.1 section 7): the job's id and start time.
        ('outcome_job_bad_id_refused', '{"job": {"id": "x", "started_at": "2026-12-09T10:00:00Z"}}'::jsonb, '%a logic run''s job is {id, started_at}%'),
        ('outcome_job_bad_date_refused', '{"job": {"id": "7071x000000ABCD", "started_at": "2026-02-30T10:00:00Z"}}'::jsonb, '%a logic run''s job is {id, started_at}%'),
        ('outcome_input_other_refused', '{"input": "search"}'::jsonb, '%input must be%'),
        ('outcome_id_file_none_on_ids_refused', '{"id_file": "none"}'::jsonb, '%id_file is deleted or left on ids input%'),
        ('outcome_class_kept_other_refused', '{"class_kept": {"name": "OtherBatch", "why": "x"}}'::jsonb, '%class_kept is exactly%'),
        ('outcome_class_kept_blank_why_refused', '{"class_kept": {"name": "TestFixBatch", "why": " "}}'::jsonb, '%class_kept is exactly%'),
        ('outcome_class_kept_long_why_refused', jsonb_build_object('class_kept', jsonb_build_object('name', 'TestFixBatch', 'why', repeat('x', 201))), '%class_kept is exactly%')
      ) t(name, res, pat) loop
      v_msg := null;
      begin perform public.switchboard_record_run_outcome(v_run, v_case.res); exception when others then v_msg := sqlerrm; end;
      v_checks := v_checks || jsonb_build_object(v_case.name, coalesce(v_msg like v_case.pat, false));
      if not coalesce(v_msg like v_case.pat, false) then v_checks := v_checks || jsonb_build_object(v_case.name || '_got', coalesce(v_msg, 'recorded')); end if;
    end loop;
    v_checks := v_checks || jsonb_build_object('outcome_refusals_store_nothing', coalesce((select outcome is null from public.switchboard_run_requests where id = v_dop), false));
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"changed": 1, "job": {"id": "7071x000000ABCD", "started_at": "2026-12-09T10:00:00Z", "batches_done": 2, "batches": 7, "errors": 1}, "input": "ids", "id_file": "left", "class_kept": {"name": "TestFixBatch", "why": "it stopped at batch 3"}}'::jsonb);
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('outcome_logic_recorded', v_msg is null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('outcome_logic_recorded_got', v_msg); end if;
    v_checks := v_checks || jsonb_build_object('outcome_logic_kept_whole', coalesce((select (outcome->'job') = '{"id": "7071x000000ABCD", "started_at": "2026-12-09T10:00:00Z", "batches_done": 2, "batches": 7, "errors": 1}'::jsonb
      and (outcome->>'input') = 'ids' and (outcome->>'id_file') = 'left' and (outcome->'class_kept'->>'name') = 'TestFixBatch'
      and (outcome->'still_left') = '{"class": true, "id_file": true}'::jsonb from public.switchboard_run_requests where id = v_dop), false));

    -- ---- 5. h6v 12 item 2: the removal page ----
    v_rmv := jsonb_build_object(
      'page', 'remove_temp_code', 'project_code', 'w4p-14-a', 'run_tag', 'w4p-14-a-s6-ef78', 'headline', 'W4P TEST: REMOVAL', 'simulation', false,
      'problem', '{"label": "P1", "sentence": "A test."}'::jsonb, 'side_effects', 'None, a test.',
      'orgs', jsonb_build_array(c_prod),
      'operation', jsonb_build_object('kind', 'remove_class', 'object', 'Gift__c', 'object_label', 'Gift', 'class', v_cls - 'input'::text),
      'removal_of', jsonb_build_object('request_id', v_dop, 'run_tag', 'w4p-14-a-s1-ab12'),
      'temp_code', '{"removal_test": "TestOtherTest"}'::jsonb, 'steps', c_full);
    for v_case in select * from (values
        ('rm_two_orgs_refused', v_rmv || jsonb_build_object('orgs', jsonb_build_array(c_prod, c_sb)), '%one production org only%'),
        ('rm_sandbox_refused', v_rmv || jsonb_build_object('orgs', jsonb_build_array(c_sb)), '%one production org only%'),
        ('rm_logic_kind_refused', jsonb_set(v_rmv, '{operation,kind}', '"logic"'), '%a removal page''s operation kind is remove_class%'),
        ('rm_extra_operation_key_refused', jsonb_set(v_rmv, '{operation,label}', '"x"'), '%a removal page''s operation is {kind: remove_class%'),
        ('rm_no_object_label_refused', v_rmv #- '{operation,object_label}', '%a removal page''s operation is {kind: remove_class%'),
        ('rm_class_input_refused', jsonb_set(v_rmv, '{operation,class,input}', '"ids"'), '%a removal page''s operation is {kind: remove_class%'),
        ('rm_removal_of_capitals_refused', jsonb_set(v_rmv, '{removal_of,request_id}', to_jsonb(upper(v_dop::text))), '%add removal_of%'),
        ('rm_removal_of_extra_key_refused', jsonb_set(v_rmv, '{removal_of,name}', '"x"'), '%add removal_of%'),
        ('rm_unknown_refused', jsonb_set(v_rmv, '{removal_of,request_id}', to_jsonb(gen_random_uuid()::text)), '%no such logic data operation%'),
        ('rm_of_precheck_refused', jsonb_set(v_rmv, '{removal_of,request_id}', to_jsonb(v_pre::text)), '%is not a logic data operation%'),
        ('rm_other_project_refused', v_rmv || '{"project_code": "w4p-14-c"}'::jsonb, '%a removal page removes a logic run''s code in its own project%'),
        ('rm_other_run_tag_refused', jsonb_set(v_rmv, '{removal_of,run_tag}', '"x"'), '%is not the logic run''s run tag%'),
        ('rm_other_org_refused', v_rmv || '{"orgs": [{"alias": "other-prod", "org_type": "production", "role": "target"}]}'::jsonb, '%is not the logic run''s target org%'),
        ('rm_other_commit_refused', jsonb_set(v_rmv, '{operation,class,commit}', to_jsonb(c_new)), '%must be the logic run''s own%'),
        ('rm_other_class_refused', jsonb_set(v_rmv, '{operation,class,name}', '"OtherBatch"'), '%must be the logic run''s own%'),
        ('rm_other_object_refused', jsonb_set(v_rmv, '{operation,object}', '"Opportunity"'), '%must be the logic run''s own%'),
        ('rm_no_outcome_refused', jsonb_set(jsonb_set(v_rmv, '{removal_of,request_id}', to_jsonb(v_sdop::text)), '{removal_of,run_tag}', '"w4p-14-a-s2-ab12"'), '%has no recorded outcome%'),
        ('rm_file_only_when_class_left_refused', (v_rmv - 'temp_code') || jsonb_build_object('steps', c_file), '%removes only what the logic run left (the class, its test class and the Id file)%'),
        ('rm_class_only_when_file_left_refused', v_rmv || jsonb_build_object('steps', c_cls_only), '%removes only what the logic run left%'),
        ('rm_other_removal_test_refused', v_rmv || '{"temp_code": {"removal_test": "AnotherTest"}}'::jsonb, '%temp_code is {removal_test}, the logic run%'),
        ('rm_no_removal_test_refused', v_rmv - 'temp_code', '%temp_code is {removal_test}, the logic run%'),
        ('rm_counts_refused', v_rmv || '{"counts": {"expected": 1}}'::jsonb, '%leave counts out of a removal page%'),
        ('rm_selected_by_refused', v_rmv || jsonb_build_object('selected_by', c_ids), '%leave selected_by out of a removal page%')
      ) t(name, req, pat) loop
      v_msg := null;
      begin perform public.switchboard_queue_run_request(v_case.req); exception when others then v_msg := sqlerrm; end;
      v_checks := v_checks || jsonb_build_object(v_case.name, coalesce(v_msg like v_case.pat, false));
      if not coalesce(v_msg like v_case.pat, false) then v_checks := v_checks || jsonb_build_object(v_case.name || '_got', coalesce(v_msg, 'queued')); end if;
    end loop;
    v_msg := null;
    begin
      v_rm1 := (public.switchboard_queue_run_request(v_rmv)->>'request_id')::uuid;
      v_rm2 := (public.switchboard_queue_run_request(v_rmv || '{"headline": "W4P TEST: REMOVAL 2"}'::jsonb)->>'request_id')::uuid;
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_whole_accepted', coalesce(v_msg is null and v_rm1 is not null and v_rm2 is not null, false));
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('rm_whole_accepted_got', v_msg); end if;
    v_checks := v_checks || jsonb_build_object('rm_no_count', coalesce((select total_count is null and base_page = 'remove_temp_code' from public.switchboard_run_requests where id = v_rm1), false));

    -- ---- 6. h6v 12 items 5 and 7: consume and outcome on the removal page; another one waits; retry re-checks ----
    update public.switchboard_actions set status = 'succeeded' where id = v_act;
    v_tok2 := substring(public.switchboard_issue_run_link(v_rm2)->>'url' from '/run/([0-9a-f]{64})$');
    v_p2 := public.switchboard_run_preview(v_tok2);
    v_tok := substring(public.switchboard_issue_run_link(v_rm1)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tok);
    v_act := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, null)->>'action_id')::uuid;
    update public.switchboard_actions set picked_up_at = now(), status = 'consumed' where id = v_act;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'test', '{"ok": true, "pass": true}'::jsonb, now(), now()) returning id into v_run;
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_rmv || '{"headline": "W4P TEST: REMOVAL 3"}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_queue_while_other_runs_refused', coalesce(v_msg like '%another removal page%', false));
    v_msg := null;
    begin perform public.switchboard_consume_run_link(v_tok2, v_p2->>'fingerprint', c_ready, null); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_consume_while_other_runs_refused', coalesce(v_msg like '%another removal page%', false));
    update public.switchboard_actions set status = 'succeeded' where id = v_act;
    for v_case in select * from (values
        ('rm_outcome_no_remove_refused', '{"changed": 0}'::jsonb, '%a removal page''s outcome has remove%'),
        ('rm_outcome_id_file_none_refused', '{"remove": {"removed": ["TestFixBatch"], "test_count": 3, "id_file": "none"}}'::jsonb, '%remove.id_file is deleted or left%'),
        ('rm_outcome_extra_key_refused', '{"remove": {"removed": [], "test_count": 3, "id_file": "left", "x": 1}}'::jsonb, '%a removal page''s outcome has remove%'),
        ('rm_outcome_bad_test_count_refused', '{"remove": {"removed": [], "test_count": -1, "id_file": "left"}}'::jsonb, '%a removal page''s outcome has remove%')
      ) t(name, res, pat) loop
      v_msg := null;
      begin perform public.switchboard_record_run_outcome(v_run, v_case.res); exception when others then v_msg := sqlerrm; end;
      v_checks := v_checks || jsonb_build_object(v_case.name, coalesce(v_msg like v_case.pat, false));
      if not coalesce(v_msg like v_case.pat, false) then v_checks := v_checks || jsonb_build_object(v_case.name || '_got', coalesce(v_msg, 'recorded')); end if;
    end loop;
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"remove": {"removed": ["TestFixBatch", "TestFixBatchTest"], "test_count": 3, "id_file": "left"}}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_outcome_recorded', v_msg is null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('rm_outcome_recorded_got', v_msg); end if;
    v_checks := v_checks || jsonb_build_object('rm_still_left_file', coalesce((select (outcome->'still_left') = '{"class": false, "id_file": true}'::jsonb and (outcome->'remove'->'test_count') = '3'::jsonb from public.switchboard_run_requests where id = v_rm1), false));
    v_msg := null;
    begin perform public.switchboard_retry_run(v_tok, v_p->>'fingerprint', c_ready); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_retry_stale_refused', coalesce(v_msg like '%changed since this removal page was queued%', false));
    if not coalesce(v_msg like '%changed since this removal page was queued%', false) then v_checks := v_checks || jsonb_build_object('rm_retry_stale_got', coalesce(v_msg, 'resent')); end if;
    v_msg := null;
    begin perform public.switchboard_consume_run_link(v_tok2, v_p2->>'fingerprint', c_ready, null); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_consume_stale_refused', coalesce(v_msg like '%changed since this removal page was queued%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_rmv || '{"headline": "W4P TEST: REMOVAL 4"}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_whole_once_class_gone_refused', coalesce(v_msg like '%removes only what the logic run left (only the Id file)%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_rmv || jsonb_build_object('steps', c_file)); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_file_only_with_temp_code_refused', coalesce(v_msg like '%leave temp_code out: with only the Id file left%', false));

    v_msg := null;
    begin
      v_rm4 := (public.switchboard_queue_run_request((v_rmv - 'temp_code') || jsonb_build_object('steps', c_file, 'headline', 'W4P TEST: FILE'))->>'request_id')::uuid;
      v_rm5 := (public.switchboard_queue_run_request((v_rmv - 'temp_code') || jsonb_build_object('steps', c_file, 'headline', 'W4P TEST: FILE 2'))->>'request_id')::uuid;
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_file_only_accepted', coalesce(v_msg is null and v_rm4 is not null and v_rm5 is not null, false));
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('rm_file_only_accepted_got', v_msg); end if;
    v_tok := substring(public.switchboard_issue_run_link(v_rm4)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tok);
    v_act := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, null)->>'action_id')::uuid;
    update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_act;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'test', '{"ok": true, "pass": true}'::jsonb, now(), now()) returning id into v_run;
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"remove": {"removed": ["TestFixBatch"], "test_count": 0, "id_file": "deleted"}}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_file_only_naming_class_refused', coalesce(v_msg like '%names only the Id file%', false));
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"remove": {"removed": ["dataop-ids:TestFixBatch:w4p-14-a-s1-ab12"], "test_count": 0, "id_file": "deleted"}}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_file_only_outcome_recorded', v_msg is null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('rm_file_only_outcome_recorded_got', v_msg); end if;
    v_checks := v_checks || jsonb_build_object('rm_nothing_left', coalesce((select (outcome->'still_left') = '{"class": false, "id_file": false}'::jsonb from public.switchboard_run_requests where id = v_rm4), false));
    v_checks := v_checks || jsonb_build_object('logic_row_still_left_follows', coalesce((select (outcome->'still_left') = '{"class": false, "id_file": false}'::jsonb from public.switchboard_run_requests where id = v_dop), false));
    v_tok := substring(public.switchboard_issue_run_link(v_rm5)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tok);
    v_msg := null;
    begin perform public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, null); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_consume_nothing_left_refused', coalesce(v_msg like '%changed since this removal page was queued%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request((v_rmv - 'temp_code') || jsonb_build_object('steps', c_file, 'headline', 'W4P TEST: FILE 3')); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_queue_nothing_left_refused', coalesce(v_msg like '%left nothing in production%', false));

    -- A failed removal run may send no remove (a later run of the same link replaces the outcome); job is never a removal's.
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'test', '{"ok": false}', now() + interval '1 second', now() + interval '1 second') returning id into v_run;
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"changed": 0, "job": {"batches_done": 0, "batches": 0, "errors": 0}}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_outcome_job_refused', coalesce(v_msg like '%job, class_kept and id_file are a logic run''s only%', false));
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"changed": 0}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_failed_without_remove_accepted', v_msg is null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('rm_failed_without_remove_accepted_got', v_msg); end if;
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"remove": {"removed": [], "test_count": 0, "id_file": "gone"}}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_failed_bad_remove_refused', coalesce(v_msg like '%a removal page''s outcome has remove%', false));

    -- A logic run whose setting keeps its class (delete_after false) and that deleted its Id file: a class-only page.
    v_kpre := (public.switchboard_queue_run_request(v_lp || '{"project_code": "w4p-14-k", "run_tag": "w4p-14-k-s1-ab12", "temp_code": {"delete_after": false, "from": "client", "removal_test": "TestOtherTest"}}'::jsonb)->>'request_id')::uuid;
    update public.switchboard_run_requests set evidence = v_ev where id = v_kpre;
    insert into public.switchboard_code_reviews (user_id, request_id, commit, commit_full, base_commit, diff, diff_sha256, diff_at, review, status)
    values (c_alex, v_kpre, c_commit, c_cfull, repeat('1', 40), c_diff, repeat('a', 64), now(), '{}'::jsonb, 'reviewed') returning id into v_rev2;
    v_kdop := (public.switchboard_queue_run_request(v_lp || jsonb_build_object('project_code', 'w4p-14-k', 'run_tag', 'w4p-14-k-s1-ab12', 'page', 'dataop', 'orgs', jsonb_build_array(c_prod), 'pre_check_request_id', v_kpre, 'steps', c_ids_steps, 'code_review', jsonb_build_object('review_id', v_rev2, 'commit', c_commit), 'temp_code', '{"delete_after": false, "from": "client", "removal_test": "TestOtherTest"}'::jsonb))->>'request_id')::uuid;
    v_tok := substring(public.switchboard_issue_run_link(v_kdop)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tok);
    v_dc := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, null, 'deploy_count')->>'action_id')::uuid;
    update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_dc;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_dc, 'real', 'test', c_dc_pass, now(), now());
    v_act := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, 3, 'approve')->>'action_id')::uuid;
    update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_act;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'test', '{"ok": true, "pass": true}'::jsonb, now(), now()) returning id into v_run;
    perform public.switchboard_record_run_outcome(v_run, '{"changed": 3, "job": {"batches_done": 1, "batches": 1, "errors": 0}, "input": "ids", "id_file": "deleted"}'::jsonb);
    v_checks := v_checks || jsonb_build_object('kept_by_setting_still_left', coalesce((select (outcome->'still_left') = '{"class": true, "id_file": false}'::jsonb from public.switchboard_run_requests where id = v_kdop), false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_rmv || jsonb_build_object('project_code', 'w4p-14-k', 'steps', c_cls_only, 'removal_of', jsonb_build_object('request_id', v_kdop, 'run_tag', 'w4p-14-k-s1-ab12'))); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('class_only_page_accepted', v_msg is null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('class_only_page_accepted_got', v_msg); end if;
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_rmv || jsonb_build_object('project_code', 'w4p-14-k', 'headline', 'W4P TEST: K2', 'removal_of', jsonb_build_object('request_id', v_kdop, 'run_tag', 'w4p-14-k-s1-ab12'))); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('whole_page_when_file_deleted_refused', coalesce(v_msg like '%removes only what the logic run left (the class and its test class)%', false));

    -- ---- 7. h6v 12 item 4: record_run_evidence and the tests check ----
    update public.switchboard_actions set status = 'succeeded' where user_id = c_alex and project_code like 'w4p-14-%' and status = 'consumed';
    v_tok := substring(public.switchboard_issue_run_link(v_pre)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tok);
    v_act := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, null)->>'action_id')::uuid;
    update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_act;
    for v_case in select * from (values
        (1, 'evidence_tests_other_commit_refused', jsonb_build_object('ok', true, 'pass', true, 'checks', jsonb_build_array(jsonb_build_object('check', 'tests', 'org', 'sandbox', 'count', 14, 'commit', c_new))), '%at another commit than the logic run''s class%'),
        (2, 'evidence_tests_zero_refused', '{"ok": true, "pass": true, "checks": [{"check": "tests", "org": "sandbox", "count": 0}]}'::jsonb, '%or tests that isn''t%'),
        (3, 'evidence_tests_production_refused', '{"ok": true, "pass": true, "checks": [{"check": "tests", "org": "production", "count": 3}]}'::jsonb, '%or tests that isn''t%'),
        (4, 'evidence_count_on_other_check_refused', '{"ok": true, "pass": true, "checks": [{"check": "count", "org": "production", "count": 3}]}'::jsonb, '%or tests that isn''t%')
      ) t(n, name, res, pat) loop
      insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
      values (c_alex, v_act, 'real', 'test', v_case.res, now() + make_interval(secs => v_case.n), now() + make_interval(secs => v_case.n)) returning id into v_run;
      v_msg := null;
      begin perform public.switchboard_record_run_evidence(v_run); exception when others then v_msg := sqlerrm; end;
      v_checks := v_checks || jsonb_build_object(v_case.name, coalesce(v_msg like v_case.pat, false));
      if not coalesce(v_msg like v_case.pat, false) then v_checks := v_checks || jsonb_build_object(v_case.name || '_got', coalesce(v_msg, 'recorded')); end if;
    end loop;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'test', jsonb_build_object('ok', true, 'pass', true, 'checks', jsonb_build_array(jsonb_build_object('check', 'tests', 'org', 'sandbox', 'count', 15, 'commit', c_commit))),
            now() + interval '5 seconds', now() + interval '5 seconds') returning id into v_run;
    v_msg := null;
    begin perform public.switchboard_record_run_evidence(v_run); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('evidence_tests_recorded', v_msg is null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('evidence_tests_recorded_got', v_msg); end if;
    v_checks := v_checks || jsonb_build_object('evidence_tests_count_kept', coalesce(exists (select 1 from public.switchboard_run_requests r, jsonb_array_elements(r.evidence) e where r.id = v_pre and (e->>'check') = 'tests' and (e->'count') = '15'::jsonb and (e->>'commit') = c_commit and not coalesce((e->>'voided')::boolean, false)), false));
    v_upre := (public.switchboard_queue_run_request(v_upd)->>'request_id')::uuid;
    v_tok := substring(public.switchboard_issue_run_link(v_upre)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tok);
    v_act := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, null)->>'action_id')::uuid;
    update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_act;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'test', '{"ok": true, "pass": true, "checks": [{"check": "tests", "org": "sandbox", "count": 3}]}'::jsonb, now() + interval '1 second', now() + interval '1 second') returning id into v_run;
    v_msg := null;
    begin perform public.switchboard_record_run_evidence(v_run); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('evidence_tests_on_update_refused', coalesce(v_msg like '%comes only from a logic run''s pre-check%', false));

    -- ---- 8. h6v 12 item 6: correct ----
    for v_case in select * from (values
        -- New (277 through the correction): a records_filter edit to a file selection.
        ('correct_records_filter_to_file_refused', 'records_filter', v_lp || '{"selected_by": {"kind": "file", "text": "rows"}}'::jsonb, '%a logic run selects by soql or ids, never a file%'),
        ('correct_records_filter_undo_refused', 'records_filter', jsonb_set(v_lp, '{undo,level}', '"standard"'), '%undo stays {level: backup_only%'),
        ('correct_wording_drops_cannot_undo_refused', 'wording', v_lp #- '{undo,cannot_undo}', '%undo stays {level: backup_only%'),
        ('correct_field_refused', 'field', v_lp, '%changing the fields changes the class, so it is a code correction%'),
        ('correct_value_refused', 'value', v_lp, '%a logic run has no value edit%'),
        ('correct_file_refused', 'file', v_lp, '%a logic run has no file edit%'),
        ('correct_records_refused', 'records', v_lp, '%a logic run has no records edit%'),
        ('correct_code_no_review_refused', 'code', jsonb_set(v_lp, '{operation,class,commit}', to_jsonb(c_new)), '%names its new code review%'),
        ('correct_code_review_other_commit_refused', 'code', jsonb_set(v_lp, '{operation,class,commit}', to_jsonb(c_new)) || jsonb_build_object('code_review', jsonb_build_object('review_id', v_rev, 'commit', c_commit)), '%names its new code review%')
      ) t(name, kind, req, pat) loop
      v_msg := null;
      begin perform public.switchboard_correct_run_request(v_pre, v_case.kind, v_case.req, c_why); exception when others then v_msg := sqlerrm; end;
      v_checks := v_checks || jsonb_build_object(v_case.name, coalesce(v_msg like v_case.pat, false));
      if not coalesce(v_msg like v_case.pat, false) then v_checks := v_checks || jsonb_build_object(v_case.name || '_got', coalesce(v_msg, 'corrected')); end if;
    end loop;
    v_msg := null;
    begin perform public.switchboard_correct_run_request(v_rm5, 'records', v_rmv, c_why); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('correct_removal_records_refused', coalesce(v_msg like '%a removal page changes only its wording%', false));
    v_msg := null;
    begin perform public.switchboard_correct_run_request(v_rm4, 'wording', v_rmv, c_why); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('correct_removal_after_run_refused', coalesce(v_msg like '%a production write already ran%', false));

    insert into public.switchboard_code_reviews (user_id, request_id, commit, commit_full, base_commit, diff, diff_sha256, diff_at, review, status)
    values (c_alex, v_pre, c_new, c_nfull, repeat('1', 40), c_diff, repeat('a', 64), now(), '{}'::jsonb, 'open') returning id into v_rev2;
    v_msg := null;
    begin perform public.switchboard_correct_run_request(v_pre, 'code', jsonb_set(v_lp, '{operation,class,commit}', to_jsonb(c_new)) || jsonb_build_object('code_review', jsonb_build_object('review_id', v_rev2, 'commit', c_new)), c_why); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('correct_code_review_open_refused', coalesce(v_msg like '%needs a reviewed review%', false));
    update public.switchboard_code_reviews set status = 'reviewed' where id = v_rev2;
    for v_case in select * from (values
        ('correct_code_bad_path_refused', jsonb_set(jsonb_set(v_lp, '{operation,class,commit}', to_jsonb(c_new)), '{operation,class,files}', '["../x.cls"]'), '%files (repo paths)%'),
        ('correct_code_drops_prediction_refused', jsonb_set(v_lp, '{operation,class,commit}', to_jsonb(c_new)) - 'predicted', '%keeps temp_code and predicted%'),
        -- h6v's correct_code_also_value, on operation.writes: a code edit never changes what the class declares it writes.
        ('correct_code_also_writes_refused', jsonb_set(jsonb_set(v_lp, '{operation,class,commit}', to_jsonb(c_new)), '{operation,writes,0,fields}', '["Stage__c"]'), '%a code correction changes only the code%')
      ) t(name, req, pat) loop
      v_msg := null;
      begin perform public.switchboard_correct_run_request(v_pre, 'code', v_case.req || jsonb_build_object('code_review', jsonb_build_object('review_id', v_rev2, 'commit', c_new)), c_why); exception when others then v_msg := sqlerrm; end;
      v_checks := v_checks || jsonb_build_object(v_case.name, coalesce(v_msg like v_case.pat, false));
      if not coalesce(v_msg like v_case.pat, false) then v_checks := v_checks || jsonb_build_object(v_case.name || '_got', coalesce(v_msg, 'corrected')); end if;
    end loop;
    v_msg := null; v_out := null;
    begin
      v_out := public.switchboard_correct_run_request(v_pre, 'code',
                 jsonb_set(jsonb_set(v_lp, '{operation,class,commit}', to_jsonb(c_new)), '{operation,class,files}', '["force-app/main/default/classes/TestFixBatch.cls"]')
                 || jsonb_build_object('code_review', jsonb_build_object('review_id', v_rev2, 'commit', c_new)), c_why);
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('correct_code_accepted', coalesce(v_msg is null and (v_out->>'version')::integer = 2, false));
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('correct_code_accepted_got', v_msg); end if;
    v_checks := v_checks || jsonb_build_object('correct_code_voids_tests_and_rehearsal', coalesce(not exists (select 1 from public.switchboard_run_requests r, jsonb_array_elements(r.evidence) e where r.id = v_pre and (e->>'check') in ('tests', 'rehearsal') and not coalesce((e->>'voided')::boolean, false)), false));
    v_checks := v_checks || jsonb_build_object('correct_code_supersedes_old_review', coalesce((select status = 'superseded' and superseded_by = c_new from public.switchboard_code_reviews where id = v_rev) and (select status = 'reviewed' from public.switchboard_code_reviews where id = v_rev2), false));
    v_checks := v_checks || jsonb_build_object('correct_pre_no_code_review_evidence', coalesce(not exists (select 1 from public.switchboard_run_requests r, jsonb_array_elements(r.evidence) e where r.id = v_pre and (e->>'check') = 'code_review'), false));

    -- A data operation's code correction: the new review comes in, in use; the old one voided.
    v_pre2 := (public.switchboard_queue_run_request(v_lp || '{"project_code": "w4p-14-d", "run_tag": "w4p-14-d-s1-ab12"}'::jsonb)->>'request_id')::uuid;
    update public.switchboard_run_requests set evidence = v_ev where id = v_pre2;
    insert into public.switchboard_code_reviews (user_id, request_id, commit, commit_full, base_commit, diff, diff_sha256, diff_at, review, status)
    values (c_alex, v_pre2, c_commit, c_cfull, repeat('1', 40), c_diff, repeat('a', 64), now(), '{}'::jsonb, 'reviewed') returning id into v_rev3;
    v_dop2 := (public.switchboard_queue_run_request(v_lp || jsonb_build_object('project_code', 'w4p-14-d', 'run_tag', 'w4p-14-d-s1-ab12', 'page', 'dataop', 'orgs', jsonb_build_array(c_prod), 'pre_check_request_id', v_pre2, 'steps', c_ids_steps, 'code_review', jsonb_build_object('review_id', v_rev3, 'commit', c_commit)))->>'request_id')::uuid;
    insert into public.switchboard_code_reviews (user_id, request_id, commit, commit_full, base_commit, diff, diff_sha256, diff_at, review, status)
    values (c_alex, v_dop2, c_new, c_nfull, repeat('1', 40), c_diff, repeat('a', 64), now(), '{}'::jsonb, 'reviewed') returning id into v_rev2;
    v_ld := (select request from public.switchboard_run_requests where id = v_dop2);
    v_msg := null;
    begin perform public.switchboard_correct_run_request(v_dop2, 'code', jsonb_set(v_ld, '{operation,class,commit}', to_jsonb(c_new)) || jsonb_build_object('code_review', jsonb_build_object('review_id', v_rev2, 'commit', c_new)), c_why); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('correct_dataop_code_accepted', v_msg is null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('correct_dataop_code_accepted_got', v_msg); end if;
    v_checks := v_checks || jsonb_build_object('correct_dataop_new_review_in_use', coalesce(exists (select 1 from public.switchboard_run_requests r, jsonb_array_elements(r.evidence) e where r.id = v_dop2 and (e->>'check') = 'code_review' and (e->>'commit') = c_new and not coalesce((e->>'voided')::boolean, false)) and exists (select 1 from public.switchboard_run_requests r, jsonb_array_elements(r.evidence) e where r.id = v_dop2 and (e->>'check') = 'code_review' and (e->>'commit') = c_commit and coalesce((e->>'voided')::boolean, false)), false));
    v_checks := v_checks || jsonb_build_object('correct_dataop_old_named_review_superseded', coalesce((select status = 'superseded' from public.switchboard_code_reviews where id = v_rev3), false));

    -- A field edit on an update still reruns its checks (h6v's operation.field, now values.one's field).
    v_pre3 := (public.switchboard_queue_run_request(v_upd || '{"project_code": "w4p-14-e", "run_tag": "w4p-14-e-s1-ab12"}'::jsonb)->>'request_id')::uuid;
    v_msg := null;
    begin perform public.switchboard_correct_run_request(v_pre3, 'field', v_upd || '{"project_code": "w4p-14-e", "run_tag": "w4p-14-e-s1-ab12", "operation": {"kind": "update", "object": "Gift__c", "values": {"one": {"fields": {"Appeal__c": "X"}}}}}'::jsonb, c_why); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('correct_update_field_still_works', v_msg is null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('correct_update_field_still_works_got', v_msg); end if;

    -- ---- 9. h6v 12 item 7: job and id_file are a logic run's only ----
    v_out := public.switchboard_queue_run_request(v_upd || '{"page": "dataop", "project_code": "w4p-14-f", "run_tag": "w4p-14-f-s1-ab12", "steps": [{"code": "write"}]}'::jsonb);
    update public.switchboard_run_requests set evidence = v_ev where id = (v_out->>'request_id')::uuid;
    v_tok := substring(public.switchboard_issue_run_link((v_out->>'request_id')::uuid)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tok);
    v_act := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, 3)->>'action_id')::uuid;
    update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_act;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'test', '{"ok": true, "pass": true}'::jsonb, now(), now()) returning id into v_run;
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"changed": 3, "id_file": "left"}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('outcome_id_file_on_update_refused', coalesce(v_msg like '%job, class_kept and id_file are a logic run''s only%', false));
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"changed": 3, "anything": [1]}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('outcome_update_shape_free', v_msg is null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('outcome_update_shape_free_got', v_msg); end if;

    -- ---- 10. h6v 18: the code_review label is the target's org type, on the queue and on a code correction ----
    for v_case in select * from (values
      ('sb', 'w4p-14-g', c_sbt, 'sandbox'),
      ('prod', 'w4p-14-h', c_prod, 'production')
    ) t(k, code, target, want) loop
      v_ld := v_lp || jsonb_build_object('project_code', v_case.code, 'run_tag', v_case.code || '-s1-ab12', 'orgs', jsonb_build_array(v_case.target, c_sb));
      v_pre := (public.switchboard_queue_run_request(v_ld)->>'request_id')::uuid;
      -- The target's checks carry the target's word, as the module reports them; the rehearsal and tests are sandbox.
      update public.switchboard_run_requests
         set evidence = (select jsonb_agg(jsonb_build_object('check', c.k, 'org', v_case.want, 'passed_at', now())) from unnest(array['count', 'login', 'automation', 'backup', 'sample']) c(k))
                        || jsonb_build_array(jsonb_build_object('check', 'rehearsal', 'org', 'sandbox', 'commit', c_commit, 'passed_at', now()),
                                             jsonb_build_object('check', 'tests', 'org', 'sandbox', 'count', 14, 'commit', c_commit, 'passed_at', now()))
       where id = v_pre;
      insert into public.switchboard_code_reviews (user_id, request_id, commit, commit_full, base_commit, diff, diff_sha256, diff_at, review, status)
      values (c_alex, v_pre, c_commit, c_cfull, repeat('1', 40), c_diff, repeat('a', 64), now(), '{}'::jsonb, 'reviewed') returning id into v_rev;
      v_dop := (public.switchboard_queue_run_request(v_ld || jsonb_build_object('page', 'dataop', 'orgs', jsonb_build_array(v_case.target, c_sb), 'pre_check_request_id', v_pre,
                  'steps', c_ids_steps, 'code_review', jsonb_build_object('review_id', v_rev, 'commit', c_commit)))->>'request_id')::uuid;
      v_checks := v_checks || jsonb_build_object(v_case.k || '_queue_label_' || v_case.want, coalesce((select bool_and(e->>'org' = v_case.want) and count(*) = 1
        from public.switchboard_run_requests r, jsonb_array_elements(r.evidence) e where r.id = v_dop and e->>'check' = 'code_review'), false));
      v_dop2 := (public.switchboard_queue_run_request(v_ld || jsonb_build_object('page', 'dataop', 'orgs', jsonb_build_array(c_sb, v_case.target), 'pre_check_request_id', v_pre,
                  'run_tag', v_case.code || '-s1-ab13', 'steps', c_ids_steps, 'code_review', jsonb_build_object('review_id', v_rev, 'commit', c_commit)))->>'request_id')::uuid;
      v_checks := v_checks || jsonb_build_object(v_case.k || '_target_listed_second_' || v_case.want, coalesce((select bool_and(e->>'org' = v_case.want) and count(*) = 1
        from public.switchboard_run_requests r, jsonb_array_elements(r.evidence) e where r.id = v_dop2 and e->>'check' = 'code_review'), false));
      v_checks := v_checks || jsonb_build_object(v_case.k || '_each_entry_its_own_org', coalesce((select
          bool_and(case when e->>'check' in ('rehearsal', 'tests') then e->>'org' = 'sandbox' else e->>'org' = v_case.want end) and count(*) = 8
        from public.switchboard_run_requests r, jsonb_array_elements(r.evidence) e where r.id = v_dop2), false));
      insert into public.switchboard_code_reviews (user_id, request_id, commit, commit_full, base_commit, diff, diff_sha256, diff_at, review, status)
      values (c_alex, v_dop, c_new, c_nfull, repeat('1', 40), c_diff, repeat('a', 64), now(), '{}'::jsonb, 'reviewed') returning id into v_rev2;
      v_ld := (select request from public.switchboard_run_requests where id = v_dop);
      v_msg := null;
      begin perform public.switchboard_correct_run_request(v_dop, 'code', jsonb_set(v_ld, '{operation,class,commit}', to_jsonb(c_new))
                                                           || jsonb_build_object('code_review', jsonb_build_object('review_id', v_rev2, 'commit', c_new)), c_why);
      exception when others then v_msg := sqlerrm; end;
      if v_msg is not null then v_checks := v_checks || jsonb_build_object(v_case.k || '_correct_got', v_msg); end if;
      v_checks := v_checks || jsonb_build_object(v_case.k || '_correct_label_' || v_case.want, coalesce((select bool_and(e->>'org' = v_case.want) and count(*) = 1
        from public.switchboard_run_requests r, jsonb_array_elements(r.evidence) e
        where r.id = v_dop and e->>'check' = 'code_review' and e->>'commit' = c_new and not coalesce((e->>'voided')::boolean, false)), false));
      v_checks := v_checks || jsonb_build_object(v_case.k || '_correct_old_review_voided', coalesce((select bool_and(coalesce((e->>'voided')::boolean, false)) and count(*) = 1
        from public.switchboard_run_requests r, jsonb_array_elements(r.evidence) e
        where r.id = v_dop and e->>'check' = 'code_review' and e->>'commit' = c_commit), false));
    end loop;
    v_checks := v_checks || jsonb_build_object('labels_production_or_sandbox', coalesce((select bool_and(e->>'org' in ('production', 'sandbox')) and count(*) = 6
      from public.switchboard_run_requests r, jsonb_array_elements(r.evidence) e
      where r.user_id = c_alex and r.project_code in ('w4p-14-g', 'w4p-14-h') and e->>'check' = 'code_review'), false));

    -- ---- 11. grants and conformance ----
    v_checks := v_checks || jsonb_build_object('grants', coalesce(has_function_privilege('authenticated', 'public.switchboard_queue_run_request(jsonb)', 'execute')
      and has_function_privilege('authenticated', 'public.switchboard_correct_run_request(uuid, text, jsonb, jsonb)', 'execute')
      and has_function_privilege('authenticated', 'public.switchboard_consume_run_link(text, text, jsonb, integer, text)', 'execute')
      and has_function_privilege('authenticated', 'public.switchboard_retry_run(text, text, jsonb, integer)', 'execute')
      and has_function_privilege('service_role', 'public.switchboard_record_run_evidence(uuid)', 'execute')
      and has_function_privilege('service_role', 'public.switchboard_record_run_outcome(uuid, jsonb)', 'execute')
      and not has_function_privilege('authenticated', 'public.switchboard_record_run_evidence(uuid)', 'execute')
      and not has_function_privilege('authenticated', 'public.switchboard_record_run_outcome(uuid, jsonb)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_queue_run_request(jsonb)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_correct_run_request(uuid, text, jsonb, jsonb)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_consume_run_link(text, text, jsonb, integer, text)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_retry_run(text, text, jsonb, integer)', 'execute'), false));
    v_checks := v_checks || jsonb_build_object('conformant', coalesce(public.platform_check_conformance() like 'CONFORMANT%', false));

    -- The *_got entries are text, shown only on a failure; only the booleans count.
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
