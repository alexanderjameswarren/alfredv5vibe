-- sb3_pages-h6v s41: migration 261 (spec 17.16 items 1 to 9 as updated at s40b, 17.18). Acting as Alex (auth.uid()
-- from the JWT claims). Runs, links, reviews and pickups are made by hand or through the functions; nothing is picked
-- up by a helper. Covers:
--   item 1 (queue): a logic pre-check and data operation accepted (ids and search input); refused by ids or file, an
--     update's field, no or a malformed class, the test class as the class, a bad repo path, a second count, the input
--     against the count at 50,000, temp_code (shape, reason from a request, the removal test as the class or its
--     test), no prediction, an undo that is not backup_only or has no cannot_undo, the steps out of order (rehearse_undo,
--     upload_ids before type_count, delete_id_file on search), code on a logic run, code_review (none on a data
--     operation, another commit, unknown, open, another project), code_review, predicted or temp_code on another run;
--     the code review written as evidence; a pre-check with no tests in use; a different prediction or temp_code;
--     a check page for a logic run accepted; an undo page, an undo of a logic run and a delete page refused;
--   item 2 (queue, the removal page): accepted whole, class only and file only, each when that is what is left;
--     refused for another org, a sandbox, an extra operation key, no object_label, removal_of malformed or unknown, a
--     pre-check or an update, another project, run tag, org, class or commit, no outcome, the wrong steps, another or
--     a missing removal test, temp_code on a file-only page, counts, while another removal page runs, once nothing is
--     left; remove_class on another page; a kept class by setting (delete_after false) counts as left;
--   item 4 (record_run_evidence): tests kept with its count; refused at another commit, a count of 0, on production,
--     count on another check, tests on an update;
--   item 5 (consume): a logic write refused with the review changed or a check at another commit; approved when whole;
--     a removal page refused once what it removes is gone, or while another runs;
--   item 6 (correct): field, value, file and records edits refused on a logic run; a code edit without a review, with an
--     open one or one of another commit refused; accepted with a reviewed one (tests and rehearsal voided, old review
--     superseded; on a data operation the new code_review in use); a removal page takes wording only; a field edit on
--     an update still works;
--   item 7 (record_run_outcome): job, input, id_file and class_kept checked; still_left on both; a removal page's
--     remove checked against its steps; job and id_file refused on another run;
--   item 3: an undo naming a logic run refused; retry re-checks a removal page;
--   the table checks, grants and conformance.
-- Everything is undone. Run after the migration with --test.
-- Result: one row, with all_passed, failed and checks.
-- supabase/tests/sb3_pages-h6v/12_logic_runs_test.sql

do $$
declare
  c_alex   constant uuid := '26f0707f-b586-4a3e-841c-8c313d6ab1e5';
  c_ready  constant jsonb := '{"answer": "running", "panel": true, "helper": true}';
  c_prod   constant jsonb := '{"alias": "test-prod", "org_type": "production", "role": "target"}';
  c_sb     constant jsonb := '{"alias": "test-sb", "org_type": "sandbox", "role": "rehearsal"}';
  c_why    constant jsonb := '{"reason": "r", "items": [{"what": "w", "old": "a", "new": "b"}]}';
  c_commit constant text := '4f9c2ab71d03e5c8';
  c_new    constant text := '8b1e07d4c2a95f36';
  c_pre_steps constant jsonb := '[{"code": "count_filter"}, {"code": "login_can_change"}, {"code": "list_automation"}, {"code": "save_backup"}, {"code": "confirm_sandbox_code"}, {"code": "run_sandbox_tests"}, {"code": "create_test"}, {"code": "rehearse_operation"}, {"code": "check_predicted"}, {"code": "check_search_count"}, {"code": "rehearse_remove"}, {"code": "delete_test"}]';
  c_ids_steps constant jsonb := '[{"code": "still_match_backup"}, {"code": "login_can_write"}, {"code": "automation_unchanged"}, {"code": "validate_class"}, {"code": "deploy_class"}, {"code": "confirm_reviewed_code"}, {"code": "type_count"}, {"code": "upload_ids"}, {"code": "write"}, {"code": "read_back"}, {"code": "remove_class"}, {"code": "delete_id_file"}, {"code": "save_results"}]';
  c_search_steps constant jsonb := '[{"code": "still_match_backup"}, {"code": "login_can_write"}, {"code": "automation_unchanged"}, {"code": "validate_class"}, {"code": "deploy_class"}, {"code": "confirm_reviewed_code"}, {"code": "type_count"}, {"code": "count_search"}, {"code": "write"}, {"code": "read_back"}, {"code": "remove_class"}, {"code": "save_results"}]';
  c_full   constant jsonb := '[{"code": "find_kept_class"}, {"code": "validate_removal"}, {"code": "type_count"}, {"code": "remove_class"}, {"code": "delete_id_file"}, {"code": "confirm_gone"}, {"code": "save_results"}]';
  c_cls_only constant jsonb := '[{"code": "find_kept_class"}, {"code": "validate_removal"}, {"code": "type_count"}, {"code": "remove_class"}, {"code": "confirm_gone"}, {"code": "save_results"}]';
  c_file   constant jsonb := '[{"code": "find_kept_class"}, {"code": "type_count"}, {"code": "delete_id_file"}, {"code": "confirm_gone"}, {"code": "save_results"}]';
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
                                'files', '["force-app/main/default/classes/TestFixBatch.cls", "force-app/main/default/classes/TestFixBatchTest.cls"]'::jsonb);
    v_lp := jsonb_build_object(
      'page', 'precheck', 'project_code', 'h6v-261-a', 'run_tag', 'h6v-261-a-s1-ab12', 'headline', 'TEST: 261', 'simulation', false,
      'problem', '{"label": "P1", "sentence": "A test."}'::jsonb, 'side_effects', 'None, a test.',
      'orgs', jsonb_build_array(c_prod, c_sb),
      'operation', jsonb_build_object('kind', 'logic', 'object', 'Gift__c', 'object_label', 'Gift', 'fields', '["Stage__c", "Closed_Reason__c"]'::jsonb, 'class', v_cls),
      'selected_by', '{"kind": "filter", "text": "Pledged gifts."}'::jsonb,
      'counts', '{"expected": 3, "total": 3}'::jsonb,
      'temp_code', '{"delete_after": true, "from": "client", "removal_test": "TestOtherTest"}'::jsonb,
      'predicted', '{"test_records": [{"label": "T1", "before": {"Stage__c": "Pledged"}, "after": {"Stage__c": "Received"}}], "counts": {"before": 3, "goal": 3, "knock_on": 0}}'::jsonb,
      'undo', '{"level": "backup_only", "cannot_undo": ["Rollups recalculate twice."]}'::jsonb,
      'steps', c_pre_steps);

    -- ---- 0. the table checks ----
    v_checks := v_checks || jsonb_build_object('table_page_check_takes_removal', coalesce((select pg_get_constraintdef(oid) like '%remove_temp_code%' from pg_constraint where conname = 'switchboard_run_requests_page_check'), false));
    v_checks := v_checks || jsonb_build_object('table_base_page_check_takes_removal', coalesce((select pg_get_constraintdef(oid) like '%remove_temp_code%' from pg_constraint where conname = 'switchboard_run_requests_base_page_check'), false));

    -- ---- 1. item 1: the logic pre-check ----
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_lp); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('pre_accepted', v_msg is null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('pre_accepted_error', v_msg); end if;
    v_pre := (public.switchboard_queue_run_request(v_lp || '{"run_tag": "h6v-261-a-s1-ab13"}'::jsonb)->>'request_id')::uuid;
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_lp || '{"selected_by": {"kind": "ids", "text": "3 ids"}}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('pre_ids_refused', coalesce(v_msg like '%a logic run selects by a filter only%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_lp || '{"selected_by": {"kind": "file", "text": "rows"}}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('pre_file_refused', coalesce(v_msg like '%a logic run selects by a filter only%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(v_lp, '{operation,field}', '"Stage__c"')); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('pre_field_refused', coalesce(v_msg like '%has no field, value, file%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(v_lp, '{operation,fields}', '[]')); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('pre_no_fields_refused', coalesce(v_msg like '%add operation.fields%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(v_lp, '{operation,fields}', '["Stage__c", "Stage__c"]')); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('pre_field_twice_refused', coalesce(v_msg like '%add operation.fields%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_lp #- '{operation,class}'); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('pre_no_class_refused', coalesce(v_msg like '%add operation.class%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(v_lp, '{operation,class}', '"TestFixBatch"')); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('pre_class_string_refused', coalesce(v_msg like '%add operation.class%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(v_lp, '{operation,class,test_class}', '"TestFixBatch"')); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('pre_test_class_is_class_refused', coalesce(v_msg like '%operation.class is {name, test_class%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(v_lp, '{operation,class,files}', '["../secrets.txt"]')); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('pre_bad_path_refused', coalesce(v_msg like '%operation.class is {name, test_class%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(v_lp, '{operation,class,commit}', '"XYZ"')); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('pre_bad_commit_refused', coalesce(v_msg like '%operation.class is {name, test_class%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(v_lp, '{operation,class,run_key}', '"x"')); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('pre_extra_class_key_refused', coalesce(v_msg like '%operation.class is {name, test_class%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_lp || '{"counts": {"expected": 3, "total": 4}}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('pre_two_counts_refused', coalesce(v_msg like '%a logic run has one count%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_lp || '{"counts": {"expected": 50001}}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('pre_ids_over_50000_refused', coalesce(v_msg like '%this run has 50001 records, so it is search%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(v_lp, '{operation,class,input}', '"search"') || '{"counts": {"expected": 50000}}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('pre_search_at_50000_refused', coalesce(v_msg like '%this run has 50000 records, so it is ids%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(v_lp, '{operation,class,input}', '"search"') || '{"counts": {"expected": 50001}, "run_tag": "h6v-261-a-s1-ab14"}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('pre_search_over_50000_accepted', v_msg is null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('pre_search_over_50000_accepted_error', v_msg); end if;
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_lp - 'temp_code'); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('pre_no_temp_code_refused', coalesce(v_msg like '%add temp_code%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_lp || '{"temp_code": {"delete_after": false, "from": "request", "removal_test": "TestOtherTest"}}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('pre_temp_code_request_no_reason_refused', coalesce(v_msg like '%temp_code is {delete_after%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_lp || jsonb_build_object('temp_code', jsonb_build_object('delete_after', false, 'from', 'request', 'reason', repeat('x', 201), 'removal_test', 'TestOtherTest'))); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('pre_temp_code_long_reason_refused', coalesce(v_msg like '%temp_code is {delete_after%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_lp || '{"run_tag": "h6v-261-a-s1-ab15", "temp_code": {"delete_after": false, "from": "request", "reason": "Rerun next month.", "removal_test": "TestOtherTest"}}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('pre_temp_code_request_reason_accepted', v_msg is null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('pre_temp_code_request_reason_accepted_error', v_msg); end if;
    v_msg := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(v_lp, '{temp_code,removal_test}', '"TestFixBatchTest"')); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('pre_removal_test_is_test_class_refused', coalesce(v_msg like '%must be another production test class%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(v_lp, '{temp_code,removal_test}', '"TestFixBatch"')); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('pre_removal_test_is_class_refused', coalesce(v_msg like '%must be another production test class%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_lp - 'predicted'); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('pre_no_prediction_refused', coalesce(v_msg like '%add predicted%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(v_lp, '{undo,level}', '"standard"')); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('pre_undo_standard_refused', coalesce(v_msg like '%undo is {level: backup_only%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_lp || '{"undo": {"level": "backup_only"}}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('pre_no_cannot_undo_refused', coalesce(v_msg like '%undo is {level: backup_only%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_lp || jsonb_build_object('steps', (c_pre_steps - 11) || '[{"code": "rehearse_undo"}, {"code": "delete_test"}]'::jsonb)); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('pre_rehearse_undo_refused', coalesce(v_msg like '%steps are not the agreed ones%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_lp || jsonb_build_object('steps', c_pre_steps || '[null]'::jsonb)); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('pre_null_step_refused', coalesce(v_msg like '%steps are not the agreed ones%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_lp || '{"code": {"commit": "abc1234"}}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('pre_code_refused', coalesce(v_msg like '%leave code out of a logic run%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_lp || jsonb_build_object('code_review', jsonb_build_object('review_id', gen_random_uuid(), 'commit', c_commit))); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('pre_unknown_review_refused', coalesce(v_msg like '%no such code review%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_lp || jsonb_build_object('code_review', jsonb_build_object('review_id', upper(gen_random_uuid()::text), 'commit', c_commit))); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('pre_review_capitals_refused', coalesce(v_msg like '%code_review is {review_id (a lower-case uuid)%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_lp || '{"page": "undo", "undo_of": {"run_tag": "x"}}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('undo_page_refused', coalesce(v_msg like '%a logic run has no undo page%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_lp || '{"page": "delete_test_data"}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('delete_page_refused', coalesce(v_msg like '%a logic run has no delete_test_data page%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_lp || '{"page": "dataop", "operation": {"kind": "remove_class", "object": "Gift__c"}}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('remove_class_on_dataop_refused', coalesce(v_msg like '%remove_class is the removal page%', false));

    v_upd := jsonb_build_object('page', 'precheck', 'project_code', 'h6v-261-b', 'run_tag', 'h6v-261-b-s1-ab12', 'headline', 'TEST: 261 UPDATE', 'simulation', false,
      'problem', '{"label": "P1", "sentence": "A test."}'::jsonb, 'side_effects', 'None.', 'orgs', jsonb_build_array(c_prod, c_sb),
      'operation', '{"kind": "update", "object": "Gift__c", "field": "Campaign__c", "value": "X"}'::jsonb,
      'selected_by', '{"kind": "ids", "text": "3 ids"}'::jsonb, 'counts', '{"expected": 3, "total": 3}'::jsonb, 'steps', '[{"code": "count_listed"}]'::jsonb);
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_upd || '{"code_review": {}}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('update_code_review_refused', coalesce(v_msg like '%leave code_review out: only a logic run has it%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_upd || '{"predicted": {}}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('update_predicted_refused', coalesce(v_msg like '%leave predicted out: only a logic run has it%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_upd || '{"temp_code": {}}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('update_temp_code_refused', coalesce(v_msg like '%leave temp_code out%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_upd || '{"removal_of": {}}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('update_removal_of_refused', coalesce(v_msg like '%only a removal page names the logic run%', false));

    -- ---- 2. item 1: the logic data operation, its code review, the pre-check's tests ----
    insert into public.switchboard_code_reviews (user_id, request_id, commit, review, status)
    values (c_alex, v_pre, c_commit, '{}'::jsonb, 'reviewed') returning id into v_rev;
    v_ld := v_lp || jsonb_build_object('page', 'dataop', 'orgs', jsonb_build_array(c_prod), 'run_tag', 'h6v-261-a-s1-ab13', 'pre_check_request_id', v_pre,
                                       'steps', c_ids_steps, 'code_review', jsonb_build_object('review_id', v_rev, 'commit', c_commit));
    update public.switchboard_run_requests set evidence = (select jsonb_agg(e) from jsonb_array_elements(v_ev) e where (e->>'check') <> 'tests') where id = v_pre;
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_ld); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('dop_pre_without_tests_refused', coalesce(v_msg like '%the pre-check has no sandbox tests in use%', false));
    update public.switchboard_run_requests set evidence = v_ev where id = v_pre;
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_ld - 'code_review'); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('dop_no_review_refused', coalesce(v_msg like '%add code_review%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_ld - 'pre_check_request_id'); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('dop_no_pre_check_refused', coalesce(v_msg like '%a logic data operation names its pre-check%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(v_ld, '{code_review,commit}', to_jsonb(c_new))); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('dop_review_other_commit_refused', coalesce(v_msg like '%is not operation.class.commit%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_ld || '{"undo": {"cannot_undo": ["x"]}}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('dop_undo_not_backup_only_refused', coalesce(v_msg like '%undo is {level: backup_only%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_ld || '{"steps": [{"code": "still_match_backup"}, {"code": "login_can_write"}, {"code": "automation_unchanged"}, {"code": "validate_class"}, {"code": "deploy_class"}, {"code": "confirm_reviewed_code"}, {"code": "upload_ids"}, {"code": "type_count"}, {"code": "write"}, {"code": "read_back"}, {"code": "remove_class"}, {"code": "delete_id_file"}, {"code": "save_results"}]}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('dop_upload_before_count_refused', coalesce(v_msg like '%steps are not the agreed ones%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_ld || jsonb_build_object('steps', c_ids_steps - 11)); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('dop_ids_without_delete_id_file_refused', coalesce(v_msg like '%steps are not the agreed ones%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(v_ld, '{predicted,counts,knock_on}', '1')); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('dop_other_prediction_refused', coalesce(v_msg like '%the prediction%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(v_ld, '{temp_code,delete_after}', 'false')); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('dop_other_temp_code_refused', coalesce(v_msg like '%the temporary class setting%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(v_ld, '{operation,class,files}', '["force-app/x.cls"]')); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('dop_other_class_refused', coalesce(v_msg like '%the operation''s other details%', false));

    update public.switchboard_code_reviews set status = 'open' where id = v_rev;
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_ld); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('dop_review_open_refused', coalesce(v_msg like '%is open, not reviewed%', false));
    update public.switchboard_code_reviews set status = 'reviewed' where id = v_rev;
    insert into public.switchboard_run_requests (user_id, project_code, page, base_page, simulation, pretend, request, evidence)
    values (c_alex, 'h6v-261-z', 'precheck', 'precheck', false, false, '{"headline": "other"}'::jsonb, '[]'::jsonb) returning id into v_other;
    insert into public.switchboard_code_reviews (user_id, request_id, commit, review, status)
    values (c_alex, v_other, c_commit, '{}'::jsonb, 'reviewed') returning id into v_rev3;
    v_msg := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(v_ld, '{code_review,review_id}', to_jsonb(v_rev3::text))); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('dop_review_other_project_refused', coalesce(v_msg like '%belongs to another project%', false));

    v_out := public.switchboard_queue_run_request(v_ld);
    v_dop := (v_out->>'request_id')::uuid;
    v_checks := v_checks || jsonb_build_object('dop_accepted_copies_and_reviews', coalesce((v_out->>'copied_checks')::integer = 7 and (v_out->>'code_review_recorded')::boolean, false));
    v_checks := v_checks || jsonb_build_object('dop_code_review_evidence', coalesce(exists (select 1 from public.switchboard_run_requests r, jsonb_array_elements(r.evidence) e where r.id = v_dop and (e->>'check') = 'code_review' and (e->>'commit') = c_commit and (e->>'review_id') = v_rev::text and (e->>'org') = 'production' and e ? 'passed_at'), false));
    v_checks := v_checks || jsonb_build_object('dop_tests_copied_with_count', coalesce(exists (select 1 from public.switchboard_run_requests r, jsonb_array_elements(r.evidence) e where r.id = v_dop and (e->>'check') = 'tests' and (e->'count') = '14'::jsonb), false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(jsonb_build_object('page', 'undo', 'project_code', 'h6v-261-a', 'headline', 'H', 'problem', '{"label": "P", "sentence": "S"}'::jsonb, 'side_effects', 'S', 'steps', '[{"code": "write"}]'::jsonb, 'counts', '{"undo_up_to": 3}'::jsonb, 'undo_of', jsonb_build_object('run_tag', 'x', 'request_id', v_dop))); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('undo_of_logic_refused', coalesce(v_msg like '%is a logic run, which has no undo page%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(jsonb_build_object('page', 'check', 'project_code', 'h6v-261-a', 'headline', 'H', 'problem', '{"label": "P", "sentence": "S"}'::jsonb, 'side_effects', 'S', 'orgs', jsonb_build_array(c_prod), 'steps', '[{"code": "job_state"}]'::jsonb, 'operation', jsonb_build_object('kind', 'logic', 'object', 'Gift__c'), 'interrupted', jsonb_build_object('run_tag', 'h6v-261-a-s1-ab13', 'request_id', v_dop))); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('check_page_accepted', v_msg is null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('check_page_accepted_error', v_msg); end if;

    -- A search-input pre-check and data operation: count_search, no upload_ids or delete_id_file.
    v_sp := jsonb_set(v_lp, '{operation,class,input}', '"search"') || '{"counts": {"expected": 60000}, "run_tag": "h6v-261-a-s2-ab12"}'::jsonb
            || '{"predicted": {"test_records": [{"label": "T1", "before": {"Stage__c": "Pledged"}, "after": {"Stage__c": "Received"}}], "counts": {"before": 60000, "goal": 60000, "knock_on": 0}}}'::jsonb;
    v_spre := (public.switchboard_queue_run_request(v_sp)->>'request_id')::uuid;
    update public.switchboard_run_requests set evidence = v_ev where id = v_spre;
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_sp || jsonb_build_object('page', 'dataop', 'orgs', jsonb_build_array(c_prod), 'pre_check_request_id', v_spre, 'steps', c_search_steps || '[{"code": "delete_id_file"}]'::jsonb, 'code_review', jsonb_build_object('review_id', v_rev, 'commit', c_commit))); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('search_dop_with_delete_id_file_refused', coalesce(v_msg like '%steps are not the agreed ones%', false));
    v_sdop := (public.switchboard_queue_run_request(v_sp || jsonb_build_object('page', 'dataop', 'orgs', jsonb_build_array(c_prod), 'pre_check_request_id', v_spre, 'steps', c_search_steps, 'code_review', jsonb_build_object('review_id', v_rev, 'commit', c_commit)))->>'request_id')::uuid;
    v_checks := v_checks || jsonb_build_object('search_dop_accepted', coalesce(v_sdop is not null, false));

    -- ---- 3. item 5: consume a logic data operation ----
    v_tok := substring(public.switchboard_issue_run_link(v_dop)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tok);
    update public.switchboard_code_reviews set status = 'changes_required' where id = v_rev;
    v_msg := null;
    begin perform public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, 3); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('consume_review_changed_refused', coalesce(v_msg like '%not both rehearsed and reviewed%', false));
    update public.switchboard_code_reviews set status = 'reviewed' where id = v_rev;
    -- A rehearsal in use with no commit proves nothing about the class's commit (cold review).
    update public.switchboard_run_requests
       set evidence = (select jsonb_agg(case when (e->>'check') = 'rehearsal' then e - 'commit'::text else e end) from jsonb_array_elements(evidence) e)
     where id = v_dop;
    v_msg := null;
    begin perform public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, 3); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('consume_rehearsal_without_commit_refused', coalesce(v_msg like '%not both rehearsed and reviewed%', false));
    update public.switchboard_run_requests
       set evidence = (select jsonb_agg(case when (e->>'check') = 'rehearsal' then e || jsonb_build_object('commit', c_commit) else e end) from jsonb_array_elements(evidence) e)
     where id = v_dop;
    update public.switchboard_run_requests
       set evidence = evidence || jsonb_build_array(jsonb_build_object('check', 'automation', 'org', 'production', 'passed_at', now(), 'commit', c_new))
     where id = v_dop;
    v_p := public.switchboard_run_preview(v_tok);
    v_msg := null;
    begin perform public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, 3); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('consume_check_other_commit_refused', coalesce(v_msg like '%not both rehearsed and reviewed%', false));
    update public.switchboard_run_requests
       set evidence = (select jsonb_agg(e) from jsonb_array_elements(evidence) e where not (e ? 'commit' and (e->>'commit') = c_new))
     where id = v_dop;
    v_p := public.switchboard_run_preview(v_tok);
    v_act := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, 3)->>'action_id')::uuid;
    v_checks := v_checks || jsonb_build_object('consume_logic_accepted', coalesce(v_act is not null, false));
    update public.switchboard_actions set picked_up_at = now(), status = 'failed' where id = v_act;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'test', '{"ok": false}', now(), now()) returning id into v_run;

    -- ---- 4. item 7: the logic run's outcome ----
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"job": 7}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('outcome_job_not_object_refused', coalesce(v_msg like '%job is exactly%', false));
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"job": {"batches_done": 1, "batches": 7, "errors": 0, "x": 1}}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('outcome_job_extra_key_refused', coalesce(v_msg like '%job is exactly%', false));
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"job": {"batches_done": 8, "batches": 7, "errors": 0}}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('outcome_job_done_over_refused', coalesce(v_msg like '%job is exactly%', false));
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"job": {"batches_done": 1.5, "batches": 7, "errors": 0}}'::jsonb); exception when others then v_msg := sqlerrm; end;
    -- s41e: 261 refuses a fraction with Postgres's bigint cast error (AND doesn't short-circuit), not its own message; either is a refusal. A later migration tidies it.
    v_checks := v_checks || jsonb_build_object('outcome_job_fraction_refused', coalesce(v_msg like '%job is exactly%' or v_msg like '%invalid input syntax for type bigint%', false));
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"input": "search"}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('outcome_input_other_refused', coalesce(v_msg like '%input must be%', false));
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"id_file": "none"}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('outcome_id_file_none_on_ids_refused', coalesce(v_msg like '%id_file is deleted or left on ids input%', false));
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"class_kept": {"name": "OtherBatch", "why": "x"}}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('outcome_class_kept_other_refused', coalesce(v_msg like '%class_kept is exactly%', false));
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"class_kept": {"name": "TestFixBatch", "why": " "}}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('outcome_class_kept_blank_why_refused', coalesce(v_msg like '%class_kept is exactly%', false));
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, jsonb_build_object('class_kept', jsonb_build_object('name', 'TestFixBatch', 'why', repeat('x', 201)))); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('outcome_class_kept_long_why_refused', coalesce(v_msg like '%class_kept is exactly%', false));
    v_checks := v_checks || jsonb_build_object('outcome_refusals_store_nothing', coalesce((select outcome is null from public.switchboard_run_requests where id = v_dop), false));
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"changed": 1, "job": {"batches_done": 2, "batches": 7, "errors": 1}, "input": "ids", "id_file": "left", "class_kept": {"name": "TestFixBatch", "why": "it stopped at batch 3"}}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('outcome_logic_recorded', v_msg is null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('outcome_logic_recorded_error', v_msg); end if;
    v_checks := v_checks || jsonb_build_object('outcome_logic_kept_whole', coalesce((select (outcome->'job') = '{"batches_done": 2, "batches": 7, "errors": 1}'::jsonb and (outcome->>'input') = 'ids' and (outcome->>'id_file') = 'left' and (outcome->'class_kept'->>'name') = 'TestFixBatch' and (outcome->'still_left') = '{"class": true, "id_file": true}'::jsonb from public.switchboard_run_requests where id = v_dop), false));

    -- ---- 5. item 2: the removal page ----
    v_rmv := jsonb_build_object(
      'page', 'remove_temp_code', 'project_code', 'h6v-261-a', 'run_tag', 'h6v-261-a-s6-ef78', 'headline', 'TEST: 261 REMOVAL', 'simulation', false,
      'problem', '{"label": "P1", "sentence": "A test."}'::jsonb, 'side_effects', 'None, a test.',
      'orgs', jsonb_build_array(c_prod),
      'operation', jsonb_build_object('kind', 'remove_class', 'object', 'Gift__c', 'object_label', 'Gift', 'class', v_cls - 'input'::text),
      'removal_of', jsonb_build_object('request_id', v_dop, 'run_tag', 'h6v-261-a-s1-ab13'),
      'temp_code', '{"removal_test": "TestOtherTest"}'::jsonb, 'steps', c_full);
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_rmv || jsonb_build_object('orgs', jsonb_build_array(c_prod, c_sb))); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_two_orgs_refused', coalesce(v_msg like '%one production org only%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_rmv || jsonb_build_object('orgs', jsonb_build_array(c_sb))); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_sandbox_refused', coalesce(v_msg like '%one production org only%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(v_rmv, '{operation,kind}', '"logic"')); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_logic_kind_refused', coalesce(v_msg like '%a removal page''s operation kind is remove_class%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(v_rmv, '{operation,fields}', '["Stage__c"]')); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_extra_operation_key_refused', coalesce(v_msg like '%a removal page''s operation is {kind: remove_class%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_rmv #- '{operation,object_label}'); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_no_object_label_refused', coalesce(v_msg like '%a removal page''s operation is {kind: remove_class%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(v_rmv, '{operation,class,input}', '"ids"')); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_class_input_refused', coalesce(v_msg like '%a removal page''s operation is {kind: remove_class%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(v_rmv, '{removal_of,request_id}', to_jsonb(upper(v_dop::text)))); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_removal_of_capitals_refused', coalesce(v_msg like '%add removal_of%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(v_rmv, '{removal_of,name}', '"x"')); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_removal_of_extra_key_refused', coalesce(v_msg like '%add removal_of%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(v_rmv, '{removal_of,request_id}', to_jsonb(gen_random_uuid()::text))); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_unknown_refused', coalesce(v_msg like '%no such logic data operation%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(v_rmv, '{removal_of,request_id}', to_jsonb(v_pre::text))); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_of_precheck_refused', coalesce(v_msg like '%is not a logic data operation%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_rmv || '{"project_code": "h6v-261-c"}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_other_project_refused', coalesce(v_msg like '%a removal page removes a logic run''s code in its own project%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(v_rmv, '{removal_of,run_tag}', '"x"')); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_other_run_tag_refused', coalesce(v_msg like '%is not the logic run''s run tag%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_rmv || '{"orgs": [{"alias": "other-prod", "org_type": "production", "role": "target"}]}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_other_org_refused', coalesce(v_msg like '%is not the logic run''s target org%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(v_rmv, '{operation,class,commit}', to_jsonb(c_new))); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_other_commit_refused', coalesce(v_msg like '%must be the logic run''s own%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(v_rmv, '{operation,class,name}', '"OtherBatch"')); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_other_class_refused', coalesce(v_msg like '%must be the logic run''s own%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(v_rmv, '{operation,object}', '"Opportunity"')); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_other_object_refused', coalesce(v_msg like '%must be the logic run''s own%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(jsonb_set(v_rmv, '{removal_of,request_id}', to_jsonb(v_sdop::text)), '{removal_of,run_tag}', '"h6v-261-a-s2-ab12"')); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_no_outcome_refused', coalesce(v_msg like '%has no recorded outcome%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request((v_rmv - 'temp_code') || jsonb_build_object('steps', c_file)); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_file_only_when_class_left_refused', coalesce(v_msg like '%removes only what the logic run left (the class, its test class and the Id file)%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_rmv || jsonb_build_object('steps', c_cls_only)); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_class_only_when_file_left_refused', coalesce(v_msg like '%removes only what the logic run left%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_rmv || '{"temp_code": {"removal_test": "AnotherTest"}}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_other_removal_test_refused', coalesce(v_msg like '%temp_code is {removal_test}, the logic run%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_rmv - 'temp_code'); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_no_removal_test_refused', coalesce(v_msg like '%temp_code is {removal_test}, the logic run%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_rmv || '{"counts": {"expected": 1}}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_counts_refused', coalesce(v_msg like '%leave counts out of a removal page%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_rmv || '{"selected_by": {"kind": "filter", "text": "x"}}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_selected_by_refused', coalesce(v_msg like '%leave selected_by out of a removal page%', false));

    v_rm1 := (public.switchboard_queue_run_request(v_rmv)->>'request_id')::uuid;
    v_rm2 := (public.switchboard_queue_run_request(v_rmv || '{"headline": "TEST: 261 REMOVAL 2"}'::jsonb)->>'request_id')::uuid;
    v_checks := v_checks || jsonb_build_object('rm_whole_accepted', coalesce(v_rm1 is not null and v_rm2 is not null, false));
    v_checks := v_checks || jsonb_build_object('rm_no_count', coalesce((select total_count is null and base_page = 'remove_temp_code' from public.switchboard_run_requests where id = v_rm1), false));

    -- ---- 6. consume and outcome on the removal page; another one waits; retry re-checks ----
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
    begin perform public.switchboard_queue_run_request(v_rmv || '{"headline": "TEST: 261 REMOVAL 3"}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_queue_while_other_runs_refused', coalesce(v_msg like '%another removal page%', false));
    v_msg := null;
    begin perform public.switchboard_consume_run_link(v_tok2, v_p2->>'fingerprint', c_ready, null); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_consume_while_other_runs_refused', coalesce(v_msg like '%another removal page%', false));
    update public.switchboard_actions set status = 'succeeded' where id = v_act;
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"changed": 0}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_outcome_no_remove_refused', coalesce(v_msg like '%a removal page''s outcome has remove%', false));
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"remove": {"removed": ["TestFixBatch"], "test_count": 3, "id_file": "none"}}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_outcome_id_file_none_refused', coalesce(v_msg like '%remove.id_file is deleted or left%', false));
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"remove": {"removed": [], "test_count": 3, "id_file": "left", "x": 1}}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_outcome_extra_key_refused', coalesce(v_msg like '%a removal page''s outcome has remove%', false));
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"remove": {"removed": [], "test_count": -1, "id_file": "left"}}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_outcome_bad_test_count_refused', coalesce(v_msg like '%a removal page''s outcome has remove%', false));
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"remove": {"removed": ["TestFixBatch", "TestFixBatchTest"], "test_count": 3, "id_file": "left"}}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_outcome_recorded', v_msg is null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('rm_outcome_recorded_error', v_msg); end if;
    v_checks := v_checks || jsonb_build_object('rm_still_left_file', coalesce((select (outcome->'still_left') = '{"class": false, "id_file": true}'::jsonb and (outcome->'remove'->'test_count') = '3'::jsonb from public.switchboard_run_requests where id = v_rm1), false));
    v_msg := null;
    begin perform public.switchboard_retry_run(v_tok, v_p->>'fingerprint', c_ready); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_retry_stale_refused', coalesce(v_msg like '%changed since this removal page was queued%', false));
    v_msg := null;
    begin perform public.switchboard_consume_run_link(v_tok2, v_p2->>'fingerprint', c_ready, null); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_consume_stale_refused', coalesce(v_msg like '%changed since this removal page was queued%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_rmv || '{"headline": "TEST: 261 REMOVAL 4"}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_whole_once_class_gone_refused', coalesce(v_msg like '%removes only what the logic run left (only the Id file)%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_rmv || jsonb_build_object('steps', c_file)); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_file_only_with_temp_code_refused', coalesce(v_msg like '%leave temp_code out: with only the Id file left%', false));

    v_rm4 := (public.switchboard_queue_run_request((v_rmv - 'temp_code') || jsonb_build_object('steps', c_file, 'headline', 'TEST: 261 FILE'))->>'request_id')::uuid;
    v_rm5 := (public.switchboard_queue_run_request((v_rmv - 'temp_code') || jsonb_build_object('steps', c_file, 'headline', 'TEST: 261 FILE 2'))->>'request_id')::uuid;
    v_checks := v_checks || jsonb_build_object('rm_file_only_accepted', coalesce(v_rm4 is not null and v_rm5 is not null, false));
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
    begin perform public.switchboard_record_run_outcome(v_run, '{"remove": {"removed": ["dataop-ids:TestFixBatch:h6v-261-a-s1-ab13"], "test_count": 0, "id_file": "deleted"}}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_file_only_outcome_recorded', v_msg is null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('rm_file_only_outcome_recorded_error', v_msg); end if;
    v_checks := v_checks || jsonb_build_object('rm_nothing_left', coalesce((select (outcome->'still_left') = '{"class": false, "id_file": false}'::jsonb from public.switchboard_run_requests where id = v_rm4), false));
    v_checks := v_checks || jsonb_build_object('logic_row_still_left_follows', coalesce((select (outcome->'still_left') = '{"class": false, "id_file": false}'::jsonb from public.switchboard_run_requests where id = v_dop), false));
    v_tok := substring(public.switchboard_issue_run_link(v_rm5)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tok);
    v_msg := null;
    begin perform public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, null); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_consume_nothing_left_refused', coalesce(v_msg like '%changed since this removal page was queued%', false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request((v_rmv - 'temp_code') || jsonb_build_object('steps', c_file, 'headline', 'TEST: 261 FILE 3')); exception when others then v_msg := sqlerrm; end;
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
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('rm_failed_without_remove_accepted_error', v_msg); end if;
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"remove": {"removed": [], "test_count": 0, "id_file": "gone"}}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('rm_failed_bad_remove_refused', coalesce(v_msg like '%a removal page''s outcome has remove%', false));

    -- A logic run whose setting keeps its class (delete_after false) and that deleted its Id file: a class-only page.
    v_kpre := (public.switchboard_queue_run_request(v_lp || '{"project_code": "h6v-261-k", "run_tag": "h6v-261-k-s1-ab12", "temp_code": {"delete_after": false, "from": "client", "removal_test": "TestOtherTest"}}'::jsonb)->>'request_id')::uuid;
    update public.switchboard_run_requests set evidence = v_ev where id = v_kpre;
    insert into public.switchboard_code_reviews (user_id, request_id, commit, review, status)
    values (c_alex, v_kpre, c_commit, '{}'::jsonb, 'reviewed') returning id into v_rev2;
    v_kdop := (public.switchboard_queue_run_request(v_lp || jsonb_build_object('project_code', 'h6v-261-k', 'run_tag', 'h6v-261-k-s1-ab12', 'page', 'dataop', 'orgs', jsonb_build_array(c_prod), 'pre_check_request_id', v_kpre, 'steps', c_ids_steps, 'code_review', jsonb_build_object('review_id', v_rev2, 'commit', c_commit), 'temp_code', '{"delete_after": false, "from": "client", "removal_test": "TestOtherTest"}'::jsonb))->>'request_id')::uuid;
    v_tok := substring(public.switchboard_issue_run_link(v_kdop)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tok);
    v_act := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, 3)->>'action_id')::uuid;
    update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_act;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'test', '{"ok": true, "pass": true}'::jsonb, now(), now()) returning id into v_run;
    perform public.switchboard_record_run_outcome(v_run, '{"changed": 3, "job": {"batches_done": 1, "batches": 1, "errors": 0}, "input": "ids", "id_file": "deleted"}'::jsonb);
    v_checks := v_checks || jsonb_build_object('kept_by_setting_still_left', coalesce((select (outcome->'still_left') = '{"class": true, "id_file": false}'::jsonb from public.switchboard_run_requests where id = v_kdop), false));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_rmv || jsonb_build_object('project_code', 'h6v-261-k', 'steps', c_cls_only, 'removal_of', jsonb_build_object('request_id', v_kdop, 'run_tag', 'h6v-261-k-s1-ab12'))); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('class_only_page_accepted', v_msg is null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('class_only_page_accepted_error', v_msg); end if;
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_rmv || jsonb_build_object('project_code', 'h6v-261-k', 'headline', 'TEST: 261 K2', 'removal_of', jsonb_build_object('request_id', v_kdop, 'run_tag', 'h6v-261-k-s1-ab12'))); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('whole_page_when_file_deleted_refused', coalesce(v_msg like '%removes only what the logic run left (the class and its test class)%', false));

    -- ---- 7. item 4: record_run_evidence and the tests check ----
    update public.switchboard_actions set status = 'succeeded' where user_id = c_alex and project_code like 'h6v-261-%' and status = 'consumed';
    v_tok := substring(public.switchboard_issue_run_link(v_pre)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tok);
    v_act := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, null)->>'action_id')::uuid;
    update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_act;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'test', jsonb_build_object('ok', true, 'pass', true, 'checks', jsonb_build_array(jsonb_build_object('check', 'tests', 'org', 'sandbox', 'count', 14, 'commit', c_new))), now() + interval '1 second', now() + interval '1 second') returning id into v_run;
    v_msg := null;
    begin perform public.switchboard_record_run_evidence(v_run); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('evidence_tests_other_commit_refused', coalesce(v_msg like '%at another commit than the logic run''s class%', false));
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'test', '{"ok": true, "pass": true, "checks": [{"check": "tests", "org": "sandbox", "count": 0}]}', now() + interval '2 seconds', now() + interval '2 seconds') returning id into v_run;
    v_msg := null;
    begin perform public.switchboard_record_run_evidence(v_run); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('evidence_tests_zero_refused', coalesce(v_msg like '%or tests that isn''t%', false));
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'test', '{"ok": true, "pass": true, "checks": [{"check": "tests", "org": "production", "count": 3}]}', now() + interval '3 seconds', now() + interval '3 seconds') returning id into v_run;
    v_msg := null;
    begin perform public.switchboard_record_run_evidence(v_run); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('evidence_tests_production_refused', coalesce(v_msg like '%or tests that isn''t%', false));
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'test', '{"ok": true, "pass": true, "checks": [{"check": "count", "org": "production", "count": 3}]}', now() + interval '4 seconds', now() + interval '4 seconds') returning id into v_run;
    v_msg := null;
    begin perform public.switchboard_record_run_evidence(v_run); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('evidence_count_on_other_check_refused', coalesce(v_msg like '%or tests that isn''t%', false));
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'test', jsonb_build_object('ok', true, 'pass', true, 'checks', jsonb_build_array(jsonb_build_object('check', 'tests', 'org', 'sandbox', 'count', 15, 'commit', c_commit))),
            now() + interval '5 seconds', now() + interval '5 seconds') returning id into v_run;
    v_msg := null;
    begin perform public.switchboard_record_run_evidence(v_run); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('evidence_tests_recorded', v_msg is null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('evidence_tests_recorded_error', v_msg); end if;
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

    -- ---- 8. item 6: correct ----
    v_msg := null;
    begin perform public.switchboard_correct_run_request(v_pre, 'records_filter', v_lp || '{"selected_by": {"kind": "ids", "text": "3 ids"}}'::jsonb, c_why); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('correct_records_filter_to_ids_refused', coalesce(v_msg like '%a logic run selects by a filter only%', false));
    v_msg := null;
    begin perform public.switchboard_correct_run_request(v_pre, 'records_filter', v_lp || '{"counts": {"expected": 60000}}'::jsonb, c_why); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('correct_records_filter_input_refused', coalesce(v_msg like '%input ids up to 50,000 records, else search%', false));
    v_msg := null;
    begin perform public.switchboard_correct_run_request(v_pre, 'records_filter', jsonb_set(v_lp, '{undo,level}', '"standard"'), c_why); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('correct_records_filter_undo_refused', coalesce(v_msg like '%undo stays {level: backup_only%', false));
    v_msg := null;
    begin perform public.switchboard_correct_run_request(v_pre, 'wording', v_lp #- '{undo,cannot_undo}', c_why); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('correct_wording_drops_cannot_undo_refused', coalesce(v_msg like '%undo stays {level: backup_only%', false));
    v_msg := null;
    begin perform public.switchboard_correct_run_request(v_pre, 'field', v_lp, c_why); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('correct_field_refused', coalesce(v_msg like '%changing the fields changes the class, so it is a code correction%', false));
    v_msg := null;
    begin perform public.switchboard_correct_run_request(v_pre, 'value', v_lp, c_why); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('correct_value_refused', coalesce(v_msg like '%a logic run has no value edit%', false));
    v_msg := null;
    begin perform public.switchboard_correct_run_request(v_pre, 'file', v_lp, c_why); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('correct_file_refused', coalesce(v_msg like '%a logic run has no file edit%', false));
    v_msg := null;
    begin perform public.switchboard_correct_run_request(v_pre, 'records', v_lp, c_why); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('correct_records_refused', coalesce(v_msg like '%a logic run has no records edit%', false));
    v_msg := null;
    begin perform public.switchboard_correct_run_request(v_pre, 'code', jsonb_set(v_lp, '{operation,class,commit}', to_jsonb(c_new)), c_why); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('correct_code_no_review_refused', coalesce(v_msg like '%names its new code review%', false));
    v_msg := null;
    begin perform public.switchboard_correct_run_request(v_pre, 'code', jsonb_set(v_lp, '{operation,class,commit}', to_jsonb(c_new)) || jsonb_build_object('code_review', jsonb_build_object('review_id', v_rev, 'commit', c_commit)), c_why); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('correct_code_review_other_commit_refused', coalesce(v_msg like '%names its new code review%', false));
    v_msg := null;
    begin perform public.switchboard_correct_run_request(v_rm5, 'records', v_rmv, c_why); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('correct_removal_records_refused', coalesce(v_msg like '%a removal page changes only its wording%', false));
    v_msg := null;
    begin perform public.switchboard_correct_run_request(v_rm4, 'wording', v_rmv, c_why); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('correct_removal_after_run_refused', coalesce(v_msg like '%a production write already ran%', false));

    insert into public.switchboard_code_reviews (user_id, request_id, commit, review, status)
    values (c_alex, v_pre, c_new, '{}'::jsonb, 'open') returning id into v_rev2;
    v_msg := null;
    begin perform public.switchboard_correct_run_request(v_pre, 'code', jsonb_set(v_lp, '{operation,class,commit}', to_jsonb(c_new)) || jsonb_build_object('code_review', jsonb_build_object('review_id', v_rev2, 'commit', c_new)), c_why); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('correct_code_review_open_refused', coalesce(v_msg like '%needs a reviewed review%', false));
    update public.switchboard_code_reviews set status = 'reviewed' where id = v_rev2;
    v_msg := null;
    begin perform public.switchboard_correct_run_request(v_pre, 'code', jsonb_set(jsonb_set(v_lp, '{operation,class,commit}', to_jsonb(c_new)), '{operation,class,files}', '["../x.cls"]') || jsonb_build_object('code_review', jsonb_build_object('review_id', v_rev2, 'commit', c_new)), c_why); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('correct_code_bad_path_refused', coalesce(v_msg like '%files (repo paths)%', false));
    v_msg := null;
    begin perform public.switchboard_correct_run_request(v_pre, 'code', (jsonb_set(v_lp, '{operation,class,commit}', to_jsonb(c_new)) - 'predicted') || jsonb_build_object('code_review', jsonb_build_object('review_id', v_rev2, 'commit', c_new)), c_why); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('correct_code_drops_prediction_refused', coalesce(v_msg like '%keeps temp_code and predicted%', false));
    v_msg := null;
    begin perform public.switchboard_correct_run_request(v_pre, 'code', jsonb_set(jsonb_set(v_lp, '{operation,class,commit}', to_jsonb(c_new)), '{operation,fields}', '["Stage__c"]') || jsonb_build_object('code_review', jsonb_build_object('review_id', v_rev2, 'commit', c_new)), c_why); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('correct_code_also_value_refused', coalesce(v_msg like '%a code correction changes only the code%', false));
    v_out := public.switchboard_correct_run_request(v_pre, 'code',
               jsonb_set(jsonb_set(v_lp, '{operation,class,commit}', to_jsonb(c_new)), '{operation,class,files}', '["force-app/main/default/classes/TestFixBatch.cls"]')
               || jsonb_build_object('code_review', jsonb_build_object('review_id', v_rev2, 'commit', c_new)), c_why);
    v_checks := v_checks || jsonb_build_object('correct_code_accepted', coalesce((v_out->>'version')::integer = 2, false));
    v_checks := v_checks || jsonb_build_object('correct_code_voids_tests_and_rehearsal', coalesce(not exists (select 1 from public.switchboard_run_requests r, jsonb_array_elements(r.evidence) e where r.id = v_pre and (e->>'check') in ('tests', 'rehearsal') and not coalesce((e->>'voided')::boolean, false)), false));
    v_checks := v_checks || jsonb_build_object('correct_code_supersedes_old_review', coalesce((select status = 'superseded' and superseded_by = c_new from public.switchboard_code_reviews where id = v_rev) and (select status = 'reviewed' from public.switchboard_code_reviews where id = v_rev2), false));
    v_checks := v_checks || jsonb_build_object('correct_pre_no_code_review_evidence', coalesce(not exists (select 1 from public.switchboard_run_requests r, jsonb_array_elements(r.evidence) e where r.id = v_pre and (e->>'check') = 'code_review'), false));

    -- A data operation's code correction: the new review comes in, in use; the old one voided.
    v_pre2 := (public.switchboard_queue_run_request(v_lp || '{"project_code": "h6v-261-d", "run_tag": "h6v-261-d-s1-ab12"}'::jsonb)->>'request_id')::uuid;
    update public.switchboard_run_requests set evidence = v_ev where id = v_pre2;
    insert into public.switchboard_code_reviews (user_id, request_id, commit, review, status)
    values (c_alex, v_pre2, c_commit, '{}'::jsonb, 'reviewed') returning id into v_rev3;
    v_dop2 := (public.switchboard_queue_run_request(v_lp || jsonb_build_object('project_code', 'h6v-261-d', 'run_tag', 'h6v-261-d-s1-ab12', 'page', 'dataop', 'orgs', jsonb_build_array(c_prod), 'pre_check_request_id', v_pre2, 'steps', c_ids_steps, 'code_review', jsonb_build_object('review_id', v_rev3, 'commit', c_commit)))->>'request_id')::uuid;
    insert into public.switchboard_code_reviews (user_id, request_id, commit, review, status)
    values (c_alex, v_dop2, c_new, '{}'::jsonb, 'reviewed') returning id into v_rev2;
    v_ld := (select request from public.switchboard_run_requests where id = v_dop2);
    v_msg := null;
    begin perform public.switchboard_correct_run_request(v_dop2, 'code', jsonb_set(v_ld, '{operation,class,commit}', to_jsonb(c_new)) || jsonb_build_object('code_review', jsonb_build_object('review_id', v_rev2, 'commit', c_new)), c_why); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('correct_dataop_code_accepted', v_msg is null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('correct_dataop_code_accepted_error', v_msg); end if;
    v_checks := v_checks || jsonb_build_object('correct_dataop_new_review_in_use', coalesce(exists (select 1 from public.switchboard_run_requests r, jsonb_array_elements(r.evidence) e where r.id = v_dop2 and (e->>'check') = 'code_review' and (e->>'commit') = c_new and not coalesce((e->>'voided')::boolean, false)) and exists (select 1 from public.switchboard_run_requests r, jsonb_array_elements(r.evidence) e where r.id = v_dop2 and (e->>'check') = 'code_review' and (e->>'commit') = c_commit and coalesce((e->>'voided')::boolean, false)), false));
    v_checks := v_checks || jsonb_build_object('correct_dataop_old_named_review_superseded', coalesce((select status = 'superseded' from public.switchboard_code_reviews where id = v_rev3), false));

    -- A field edit on an update still reruns its checks.
    v_pre3 := (public.switchboard_queue_run_request(v_upd || '{"project_code": "h6v-261-e", "run_tag": "h6v-261-e-s1-ab12"}'::jsonb)->>'request_id')::uuid;
    v_msg := null;
    begin perform public.switchboard_correct_run_request(v_pre3, 'field', jsonb_set(v_upd || '{"project_code": "h6v-261-e", "run_tag": "h6v-261-e-s1-ab12"}'::jsonb, '{operation,field}', '"Appeal__c"'), c_why); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('correct_update_field_still_works', v_msg is null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('correct_update_field_still_works_error', v_msg); end if;

    -- ---- 9. item 7: job and id_file are a logic run's only ----
    v_out := public.switchboard_queue_run_request(v_upd || '{"page": "dataop", "project_code": "h6v-261-f", "run_tag": "h6v-261-f-s1-ab12", "steps": [{"code": "write"}]}'::jsonb);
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
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('outcome_update_shape_free_error', v_msg); end if;

    -- ---- 10. grants and conformance ----
    v_checks := v_checks || jsonb_build_object('grants', coalesce(has_function_privilege('authenticated', 'public.switchboard_queue_run_request(jsonb)', 'execute')
      and has_function_privilege('authenticated', 'public.switchboard_correct_run_request(uuid, text, jsonb, jsonb)', 'execute')
      and has_function_privilege('authenticated', 'public.switchboard_consume_run_link(text, text, jsonb, integer, text)', 'execute')
      and has_function_privilege('authenticated', 'public.switchboard_retry_run(text, text, jsonb)', 'execute')
      and has_function_privilege('service_role', 'public.switchboard_record_run_evidence(uuid)', 'execute')
      and has_function_privilege('service_role', 'public.switchboard_record_run_outcome(uuid, jsonb)', 'execute')
      and not has_function_privilege('authenticated', 'public.switchboard_record_run_evidence(uuid)', 'execute')
      and not has_function_privilege('authenticated', 'public.switchboard_record_run_outcome(uuid, jsonb)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_queue_run_request(jsonb)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_correct_run_request(uuid, text, jsonb, jsonb)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_consume_run_link(text, text, jsonb, integer, text)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_retry_run(text, text, jsonb)', 'execute'), false));
    v_checks := v_checks || jsonb_build_object('comments_say_261', coalesce((select bool_and(position('261:' in coalesce(obj_description(f::regprocedure, 'pg_proc'), '')) > 0) from unnest(array['public.switchboard_queue_run_request(jsonb)', 'public.switchboard_correct_run_request(uuid, text, jsonb, jsonb)', 'public.switchboard_record_run_evidence(uuid)', 'public.switchboard_consume_run_link(text, text, jsonb, integer, text)', 'public.switchboard_retry_run(text, text, jsonb)', 'public.switchboard_record_run_outcome(uuid, jsonb)']) f), false));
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
