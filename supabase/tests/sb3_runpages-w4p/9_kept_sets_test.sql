-- sb3_runpages-w4p 2.rp1 s25, M2b: kept and leftover TEST records per object, contract section 5 revision 24 (the
-- kept_sets migration, supabase/migrations/275_kept_sets.sql).
-- It replaces supabase/tests/sb3_pages-h6v/10_slice2b_test.sql: that file's kept-set and delete-page checks, on
-- today's request shapes (values.one, a soql selection, a rehearsal block), plus M2b's. Acting as Alex (auth.uid()
-- from the JWT claims) for the page functions; the outcome and switchboard_record_kept_test_records are called as this
-- test's role, as the runner's service role would. Runs, links and approvals are made by hand or through the
-- functions; nothing is picked up. Covers:
--   O18 (259's rules, kept): keep_test_records accepted on a pre-check with a rehearsal sandbox and keep_test; refused
--     off a pre-check, not true, with no rehearsal sandbox, with delete_test, without keep_test, and keep_test without
--     it; a correction never drops keep_test_records nor swaps keep_test for delete_test, and keeps keep_test on a
--     rehearsal rerun; a set recorded after a correction (unlike evidence); preview's two keys, and neither without them;
--   revision 24: kept_test_records {sandbox, objects: [{object, count}]} in clean-up order; the old {count, sandbox}
--     and every other shape refused; an object outside operation.object, the steps' objects (278) and
--     rehearsal.test_records refused, in 278's words; one set
--     per object, its position and left_after_stop, the request's own spelling; once per run;
--   Q50: without keep_test_records, only a stop at the rehearsal is recorded, left_after_stop true; a pass refused;
--   Q57: switchboard_kept_by_object merges by object across runs, children first, a set from before M2b as the
--     operation's object; a delete page's counts.by_object must be exactly that (missing, another order, another split,
--     another spelling or an object twice refused), and no other page has it; test_run_ids one entry per set;
--   O24 (kept): the delete page refused for counts.total, no count, test_data_of elsewhere, a production or second org,
--     a non-delete kind, a bad, upper-case or unknown id, a data operation, another project, a simulation or pretend
--     mismatch, another run tag, nothing kept, the wrong sum, another sandbox, and a second page while one runs;
--     consume refuses the wrong count, a stale sum, another sandbox and another org, then approves; retry resends,
--     and refuses a stale sum, another sandbox and another org; a failed run marks nothing, a pass marks every object's
--     set deleted (all or nothing), and a later page counts only what is left; a correction changes only its
--     wording, never test_data_of, and nothing once its write ran; pretend and real never mix;
--   the constraints, the column comments, the trigger, grants (anon nothing) and conformance.
-- Everything is undone. Run after the migration with --test.
-- Result: one row, with all_passed, failed and checks.
-- supabase/tests/sb3_runpages-w4p/9_kept_sets_test.sql

do $$
declare
  c_alex   constant uuid := '26f0707f-b586-4a3e-841c-8c313d6ab1e5';
  c_ready  constant jsonb := '{"answer": "running", "panel": true, "helper": true}';
  c_why    constant jsonb := '{"reason": "r", "items": [{"what": "w", "old": "a", "new": "b"}]}';
  c_prod   constant jsonb := '{"alias": "test-w4p-prod", "org_type": "production", "role": "target"}';
  c_sb     constant jsonb := '{"alias": "test-w4p-sb", "org_type": "sandbox", "role": "rehearsal"}';
  c_sbt    constant jsonb := '{"alias": "test-w4p-sb", "org_type": "sandbox", "role": "target"}';
  c_tag    constant text  := 'w4p-m2b-a-s1-ab12';
  c_steps4 constant jsonb := '[{"code": "find_kept_test"}, {"code": "type_count"}, {"code": "delete_kept_test"}, {"code": "confirm_gone"}]';
  c_keeps  constant jsonb := '[{"code": "count_filter"}, {"code": "login_can_change"}, {"code": "list_automation"}, {"code": "save_backup"},
                              {"code": "create_test"}, {"code": "rehearse_operation"}, {"code": "rehearse_undo"}, {"code": "keep_test"}]';
  c_dels   constant jsonb := '[{"code": "count_filter"}, {"code": "login_can_change"}, {"code": "list_automation"}, {"code": "save_backup"},
                              {"code": "create_test"}, {"code": "rehearse_operation"}, {"code": "rehearse_undo"}, {"code": "delete_test"}]';
  c_shape  constant text  := '%kept_test_records is exactly {"sandbox", "objects": [{"object", "count"}]}%The old {count, sandbox} is refused. Nothing is recorded.';
  c_by10   constant jsonb := '{"expected": 10, "by_object": [{"object": "Gift__c", "count": 8}, {"object": "Account", "count": 2}]}';
  v_checks jsonb := '{}'::jsonb;
  v_result jsonb;
  v_msg    text;
  v_keep   jsonb;
  v_nokeep jsonb;
  v_dbase  jsonb;
  v_out    jsonb;
  v_tok    text;
  v_tokd   text;
  v_tokp   text;
  v_p      jsonb;
  v_pre    uuid;
  v_dop    uuid;
  v_plain  uuid;
  v_ppre   uuid;
  v_del    uuid;
  v_del2   uuid;
  v_del4   uuid;
  v_act    uuid;
  v_act2   uuid;
  v_act3   uuid;
  v_pact   uuid;
  v_pla    uuid;
  v_run    uuid;
  v_run1   uuid;
  v_run2   uuid;
  v_case   record;
  v_kept   jsonb;
begin
  begin
    perform set_config('request.jwt.claim.sub', c_alex::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_alex, 'role', 'authenticated')::text, true);
    -- A pre-check that keeps its TEST records: an update of gifts, its rehearsal finding TEST gifts and TEST donors.
    v_keep := jsonb_build_object(
      'page', 'precheck', 'headline', 'W4P TEST: KEPT SETS', 'project_code', 'w4p-m2b-a', 'run_tag', c_tag, 'simulation', false,
      'problem', jsonb_build_object('label', 'P1', 'sentence', 'A test problem sentence.'),
      'side_effects', 'None, a test.', 'orgs', jsonb_build_array(c_prod, c_sb),
      'operation', '{"kind": "update", "object": "Gift__c", "values": {"one": {"fields": {"Campaign__c": "Spring"}}}}'::jsonb,
      'selected_by', '{"kind": "soql", "text": "Open gifts.", "where": "Status__c = ''Open''"}'::jsonb,
      'counts', jsonb_build_object('expected', 45, 'total', 45),
      'rehearsal', jsonb_build_object(
        'test_records', jsonb_build_array(
          jsonb_build_object('object', 'Gift__c', 'soql', 'SELECT Id, Name FROM Gift__c WHERE Name LIKE ''TEST-%'''),
          jsonb_build_object('object', 'Account', 'soql', 'SELECT Id FROM Account WHERE Name LIKE ''TEST-%''')),
        'expect', '{"key_field": "Name", "pick": ["TEST-1"], "skip": ["TEST-2"]}'::jsonb),
      'keep_test_records', true, 'steps', c_keeps);
    v_nokeep := (v_keep - 'keep_test_records') || jsonb_build_object('steps', c_dels);

    -- ---- 0. grants, columns, constraints, comments, the trigger ----
    v_checks := v_checks || jsonb_build_object(
      'kept_fn_service_role_only', has_function_privilege('service_role', 'public.switchboard_record_kept_test_records(uuid)', 'execute')
        and not has_function_privilege('authenticated', 'public.switchboard_record_kept_test_records(uuid)', 'execute')
        and not has_function_privilege('anon', 'public.switchboard_record_kept_test_records(uuid)', 'execute'),
      'by_object_fn_granted_not_anon', has_function_privilege('authenticated', 'public.switchboard_kept_by_object(jsonb, text)', 'execute')
        and has_function_privilege('service_role', 'public.switchboard_kept_by_object(jsonb, text)', 'execute')
        and not has_function_privilege('anon', 'public.switchboard_kept_by_object(jsonb, text)', 'execute'),
      'trigger_fn_not_callable', not has_function_privilege('anon', 'public.switchboard_run_requests_kept_counts()', 'execute')
        and not has_function_privilege('authenticated', 'public.switchboard_run_requests_kept_counts()', 'execute'),
      'trigger_before_insert', exists (select 1 from pg_trigger where tgname = 'switchboard_run_requests_kept_counts'
        and tgrelid = 'public.switchboard_run_requests'::regclass and not tgisinternal and tgenabled <> 'D'),
      'page_fns_authenticated_not_anon', (select bool_and(has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute'))
        from unnest(array['public.switchboard_queue_run_request(jsonb)', 'public.switchboard_consume_run_link(text, text, jsonb, integer, text)',
                          'public.switchboard_retry_run(text, text, jsonb, integer)', 'public.switchboard_correct_run_request(uuid, text, jsonb, jsonb)',
                          'public.switchboard_run_preview(text)']) f),
      'outcome_service_role_only', has_function_privilege('service_role', 'public.switchboard_record_run_outcome(uuid, jsonb)', 'execute')
        and not has_function_privilege('authenticated', 'public.switchboard_record_run_outcome(uuid, jsonb)', 'execute'),
      'columns_say_per_object', (select count(*) = 2 from pg_attribute a where a.attrelid = 'public.switchboard_run_requests'::regclass
        and ((a.attname = 'kept_test_records' and col_description(a.attrelid, a.attnum) like '%one set per object per run%')
             or (a.attname = 'test_run_ids' and col_description(a.attrelid, a.attnum) like '%one entry per set%'))),
      'fn_comments_say_revision_24', (select bool_and(coalesce(obj_description(f::regprocedure, 'pg_proc'), '') like '%revision 24%')
        from unnest(array['public.switchboard_record_kept_test_records(uuid)', 'public.switchboard_kept_by_object(jsonb, text)',
                          'public.switchboard_run_requests_kept_counts()']) f),
      'constraints_name_the_page', (select count(*) = 2 from pg_constraint where conrelid = 'public.switchboard_run_requests'::regclass
        and conname in ('switchboard_run_requests_page_check', 'switchboard_run_requests_base_page_check')
        and pg_get_constraintdef(oid) like '%delete_test_data%'));

    -- ---- 1. queue, O18 ----
    for v_case in select * from (values
      ('keep_off_precheck_refused', v_keep || '{"page": "dataop"}'::jsonb, '%only a pre-check keeps its TEST records%'),
      ('keep_false_refused', v_keep || '{"keep_test_records": false}'::jsonb, '%keep_test_records is true, or left out%'),
      ('keep_string_true_refused', v_keep || '{"keep_test_records": "true"}'::jsonb, '%keep_test_records is true, or left out%'),
      ('keep_no_rehearsal_refused', v_keep || jsonb_build_object('orgs', jsonb_build_array(c_prod)), '%needs the rehearsal sandbox%'),
      ('keep_rehearsal_not_sandbox_refused', v_keep || jsonb_build_object('orgs', jsonb_build_array(c_prod, c_sb || '{"org_type": "production"}'::jsonb)), '%needs the rehearsal sandbox%'),
      ('keep_rehearsal_alias_of_target_refused', v_keep || jsonb_build_object('orgs', jsonb_build_array(c_prod, c_sb || '{"alias": "test-w4p-prod"}'::jsonb)), '%needs the rehearsal sandbox%'),
      ('keep_malformed_step_refused', v_keep || '{"steps": [{"code": "create_test"}, 5]}'::jsonb, '%lists keep_test, not delete_test%'),
      ('keep_with_delete_test_refused', v_keep || '{"steps": [{"code": "create_test"}, {"code": "keep_test"}, {"code": "delete_test"}]}'::jsonb, '%lists keep_test, not delete_test%'),
      ('keep_without_keep_test_refused', v_keep || '{"steps": [{"code": "create_test"}]}'::jsonb, '%lists keep_test, not delete_test%'),
      ('keep_test_without_keep_refused', v_keep - 'keep_test_records', '%keep_test needs keep_test_records true%'),
      ('keep_test_on_dataop_refused', (v_keep - 'keep_test_records') || '{"page": "dataop"}'::jsonb, '%keep_test needs keep_test_records true%'),
      -- Q57: only a delete page has counts.by_object (the trigger, at the insert).
      ('by_object_on_precheck_refused', v_nokeep || '{"project_code": "w4p-m2b-d", "counts": {"expected": 45, "total": 45, "by_object": [{"object": "Gift__c", "count": 45}]}}'::jsonb,
        'switchboard_queue_run_request: leave counts.by_object out: only a delete page counts the kept TEST records by object. No link was issued.')
    ) t(name, req, words) loop
      v_msg := null;
      begin perform public.switchboard_queue_run_request(v_case.req); exception when others then v_msg := sqlerrm; end;
      v_checks := v_checks || jsonb_build_object(v_case.name, coalesce(v_msg like v_case.words, false));
      if not coalesce(v_msg like v_case.words, false) then v_checks := v_checks || jsonb_build_object(v_case.name || '_got', coalesce(v_msg, 'queued')); end if;
    end loop;
    v_pre := (public.switchboard_queue_run_request(v_keep)->>'request_id')::uuid;
    v_checks := v_checks || jsonb_build_object('keep_accepted',
      (select request->'keep_test_records' = 'true'::jsonb and kept_test_records is null and test_run_ids is null from public.switchboard_run_requests where id = v_pre));
    -- A data operation row, made by hand: only its base page matters below.
    insert into public.switchboard_run_requests (user_id, project_code, page, base_page, request)
    values (c_alex, 'w4p-m2b-a', 'dataop', 'dataop', (v_nokeep || '{"page": "dataop"}'::jsonb)) returning id into v_dop;
    v_plain := (public.switchboard_queue_run_request(v_nokeep || '{"project_code": "w4p-m2b-c", "run_tag": "w4p-m2b-c-s1-ab12"}'::jsonb)->>'request_id')::uuid;
    v_checks := v_checks || jsonb_build_object('plain_precheck_queued', v_plain is not null);

    -- ---- 2. queue, O24, before anything is kept ----
    v_dbase := jsonb_build_object(
      'page', 'delete_test_data', 'headline', 'W4P TEST: DELETE TEST DATA', 'project_code', 'w4p-m2b-a', 'run_tag', 'w4p-m2b-a-s2-cd34',
      'simulation', false, 'problem', jsonb_build_object('label', 'P1', 'sentence', 'A test problem sentence.'),
      'side_effects', 'None, a test.', 'orgs', jsonb_build_array(c_sbt),
      'operation', '{"kind": "delete", "object": "Gift__c", "object_label": "Gift"}'::jsonb,
      'counts', '{"expected": 9, "by_object": [{"object": "Gift__c", "count": 7}, {"object": "Account", "count": 2}]}'::jsonb,
      'test_data_of', jsonb_build_object('request_id', v_pre, 'run_tag', c_tag), 'steps', c_steps4);
    for v_case in select * from (values
      ('del_total_refused', v_dbase || '{"counts": {"expected": 9, "total": 9}}'::jsonb, '%leave counts.total out%'),
      ('del_no_count_refused', v_dbase - 'counts', '%add counts.total (or expected%'),
      ('del_count_not_whole_refused', v_dbase || '{"counts": {"expected": 1.5}}'::jsonb, '%add counts.total (or expected%'),
      ('test_data_of_off_delete_refused', v_keep || jsonb_build_object('test_data_of', v_dbase->'test_data_of'), '%only a delete page names the pre-check%'),
      ('del_production_org_refused', v_dbase || jsonb_build_object('orgs', jsonb_build_array(c_prod)), '%a delete page runs on one sandbox only%'),
      ('del_two_orgs_refused', v_dbase || jsonb_build_object('orgs', jsonb_build_array(c_sbt, c_sb)), '%a delete page runs on one sandbox only%'),
      ('del_rehearsal_role_refused', v_dbase || jsonb_build_object('orgs', jsonb_build_array(c_sb)), '%a delete page runs on one sandbox only%'),
      ('del_not_delete_refused', v_dbase || '{"operation": {"kind": "update", "object": "Gift__c"}}'::jsonb, '%operation kind is delete%'),
      ('del_no_test_data_of_refused', v_dbase - 'test_data_of', '%add test_data_of%'),
      ('del_bad_id_refused', jsonb_set(v_dbase, '{test_data_of,request_id}', '"not-a-uuid"'), '%add test_data_of%'),
      ('del_upper_id_refused', jsonb_set(v_dbase, '{test_data_of,request_id}', to_jsonb(upper(v_pre::text))), '%add test_data_of%'),
      ('del_no_run_tag_refused', v_dbase #- '{test_data_of,run_tag}', '%add test_data_of%'),
      ('del_dataop_refused', jsonb_set(v_dbase, '{test_data_of,request_id}', to_jsonb(v_dop::text)), '%names the pre-check whose TEST records this deletes%'),
      ('del_other_project_refused', v_dbase || '{"project_code": "w4p-m2b-b"}'::jsonb, '%in its own project%'),
      ('del_sim_mismatch_refused', v_dbase || '{"simulation": true}'::jsonb, '%must both be simulations, or neither%'),
      ('del_pretend_on_real_refused', v_dbase || '{"simulation": true, "pretend": {"scenario": "x"}}'::jsonb, '%must both be simulations, or neither%'),
      ('del_other_run_tag_refused', jsonb_set(v_dbase, '{test_data_of,run_tag}', '"w4p-m2b-a-s9-zz99"'), '%is not the pre-check''s run tag%'),
      ('del_nothing_kept_refused', v_dbase, '%no kept TEST records left to delete%')
    ) t(name, req, words) loop
      v_msg := null;
      begin perform public.switchboard_queue_run_request(v_case.req); exception when others then v_msg := sqlerrm; end;
      v_checks := v_checks || jsonb_build_object(v_case.name, coalesce(v_msg like v_case.words, false));
      if not coalesce(v_msg like v_case.words, false) then v_checks := v_checks || jsonb_build_object(v_case.name || '_got', coalesce(v_msg, 'queued')); end if;
    end loop;
    v_msg := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(v_dbase, '{test_data_of,request_id}', to_jsonb(gen_random_uuid()::text)));
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('del_unknown_id_refused', coalesce(v_msg like '%no such pre-check request%for test_data_of.request_id%', false));

    -- ---- 3. switchboard_record_kept_test_records ----
    v_tok := substring(public.switchboard_issue_run_link(v_pre)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tok);
    v_act := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, null)->>'action_id')::uuid;
    update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_act;
    for v_case in select * from (values
      ('kept_ok_false_refused', '{"ok": false, "kept_test_records": {"sandbox": "test-w4p-sb", "objects": [{"object": "Gift__c", "count": 4}]}}'::jsonb, '%kept only on a pass%'),
      ('kept_fail_not_rehearsal_refused', '{"ok": true, "pass": false, "kept_test_records": {"sandbox": "test-w4p-sb", "objects": [{"object": "Gift__c", "count": 4}]}}'::jsonb, '%kept only on a pass%'),
      ('kept_fail_other_check_refused', '{"ok": true, "pass": false, "failed_check": "count", "kept_test_records": {"sandbox": "test-w4p-sb", "objects": [{"object": "Gift__c", "count": 4}]}}'::jsonb, '%kept only on a pass%'),
      ('kept_missing_refused', '{"ok": true, "pass": true}'::jsonb, c_shape),
      -- Revision 24: the old shape is refused, with no legacy branch.
      ('kept_old_shape_refused', '{"ok": true, "pass": true, "kept_test_records": {"count": 4, "sandbox": "test-w4p-sb"}}'::jsonb, c_shape),
      ('kept_no_objects_refused', '{"ok": true, "pass": true, "kept_test_records": {"sandbox": "test-w4p-sb", "objects": []}}'::jsonb, c_shape),
      ('kept_eleven_objects_refused', jsonb_build_object('ok', true, 'pass', true, 'kept_test_records', jsonb_build_object('sandbox', 'test-w4p-sb',
         'objects', (select jsonb_agg(jsonb_build_object('object', 'O' || i || '__c', 'count', 1)) from generate_series(1, 11) i))), c_shape),
      ('kept_count_zero_refused', '{"ok": true, "pass": true, "kept_test_records": {"sandbox": "test-w4p-sb", "objects": [{"object": "Gift__c", "count": 0}]}}'::jsonb, c_shape),
      ('kept_count_too_big_refused', '{"ok": true, "pass": true, "kept_test_records": {"sandbox": "test-w4p-sb", "objects": [{"object": "Gift__c", "count": 1000000000}]}}'::jsonb, c_shape),
      ('kept_count_fraction_refused', '{"ok": true, "pass": true, "kept_test_records": {"sandbox": "test-w4p-sb", "objects": [{"object": "Gift__c", "count": 2.5}]}}'::jsonb, c_shape),
      ('kept_count_string_refused', '{"ok": true, "pass": true, "kept_test_records": {"sandbox": "test-w4p-sb", "objects": [{"object": "Gift__c", "count": "4"}]}}'::jsonb, c_shape),
      ('kept_object_extra_key_refused', '{"ok": true, "pass": true, "kept_test_records": {"sandbox": "test-w4p-sb", "objects": [{"object": "Gift__c", "count": 4, "ids": []}]}}'::jsonb, c_shape),
      ('kept_object_blank_refused', '{"ok": true, "pass": true, "kept_test_records": {"sandbox": "test-w4p-sb", "objects": [{"object": " ", "count": 4}]}}'::jsonb, c_shape),
      ('kept_object_twice_refused', '{"ok": true, "pass": true, "kept_test_records": {"sandbox": "test-w4p-sb", "objects": [{"object": "Gift__c", "count": 1}, {"object": "gift__c", "count": 2}]}}'::jsonb, c_shape),
      ('kept_extra_key_refused', '{"ok": true, "pass": true, "kept_test_records": {"sandbox": "test-w4p-sb", "objects": [{"object": "Gift__c", "count": 4}], "ids": []}}'::jsonb, c_shape),
      ('kept_no_sandbox_refused', '{"ok": true, "pass": true, "kept_test_records": {"objects": [{"object": "Gift__c", "count": 4}]}}'::jsonb, c_shape),
      ('kept_not_object_refused', '{"ok": true, "pass": true, "kept_test_records": [4]}'::jsonb, c_shape),
      ('kept_other_sandbox_refused', '{"ok": true, "pass": true, "kept_test_records": {"sandbox": "test-w4p-prod", "objects": [{"object": "Gift__c", "count": 4}]}}'::jsonb, '%not the request''s rehearsal sandbox%'),
      ('kept_other_object_refused', '{"ok": true, "pass": true, "kept_test_records": {"sandbox": "test-w4p-sb", "objects": [{"object": "Gift__c", "count": 1}, {"object": "Contact", "count": 1}]}}'::jsonb,
        '%Contact is not the request''s operation object, a step''s object or a rehearsal.test_records object%')
    ) t(name, res, words) loop
      insert into public.switchboard_runs (user_id, action_id, mode, summary, result, finished_at)
      values (c_alex, v_act, 'real', 'test', v_case.res, now()) returning id into v_run;
      v_msg := null;
      begin perform public.switchboard_record_kept_test_records(v_run); exception when others then v_msg := sqlerrm; end;
      v_checks := v_checks || jsonb_build_object(v_case.name, coalesce(v_msg like v_case.words, false));
      if not coalesce(v_msg like v_case.words, false) then v_checks := v_checks || jsonb_build_object(v_case.name || '_got', coalesce(v_msg, 'recorded')); end if;
      delete from public.switchboard_runs where id = v_run;
    end loop;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result) values (c_alex, v_act, 'real', 'test', '{"ok": true}') returning id into v_run;
    v_msg := null;
    begin perform public.switchboard_record_kept_test_records(v_run); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('kept_unfinished_refused', coalesce(v_msg like '%the run has not finished%', false));
    delete from public.switchboard_runs where id = v_run;
    v_msg := null;
    begin perform public.switchboard_record_kept_test_records(gen_random_uuid()); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('kept_unknown_run_refused', coalesce(v_msg like '%no such run%', false));
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, finished_at)
    values (c_alex, v_act, 'pretend', 'test', '{"ok": true, "pass": true, "kept_test_records": {"sandbox": "test-w4p-sb", "objects": [{"object": "Gift__c", "count": 4}]}}', now()) returning id into v_run;
    v_msg := null;
    begin perform public.switchboard_record_kept_test_records(v_run); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('kept_pretend_on_real_refused', coalesce(v_msg like '%a pretend run records only on a pretend request%', false));
    delete from public.switchboard_runs where id = v_run;
    v_checks := v_checks || jsonb_build_object('kept_refusals_store_nothing',
      (select kept_test_records is null from public.switchboard_run_requests where id = v_pre));
    -- A pass: one set per object, in clean-up order (gifts, children, first), the request's own spelling (account is
    -- Account); the same run again: already.
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, finished_at)
    values (c_alex, v_act, 'real', 'test', '{"ok": true, "pass": true, "kept_test_records": {"sandbox": "test-w4p-sb", "objects": [{"object": "Gift__c", "count": 2}, {"object": "account", "count": 1}]}}', now())
    returning id into v_run1;
    v_out := public.switchboard_record_kept_test_records(v_run1);
    select kept_test_records into v_kept from public.switchboard_run_requests where id = v_pre;
    v_checks := v_checks || jsonb_build_object('kept_pass_one_set_per_object', (v_out->>'recorded')::boolean and (v_out->>'kept')::integer = 3
      and jsonb_array_length(v_kept) = 2
      and v_kept->0->>'run_id' = v_run1::text and v_kept->0->>'run_tag' = c_tag and v_kept->0->>'object' = 'Gift__c' and v_kept->0->'count' = '2'::jsonb
      and v_kept->0->>'sandbox' = 'test-w4p-sb' and v_kept->0->'position' = '0'::jsonb and v_kept->0->'left_after_stop' = 'false'::jsonb
      and v_kept->0 ? 'recorded_at' and v_kept->0->'deleted_by' = 'null'::jsonb
      and ((v_kept->0) - array['run_id', 'run_tag', 'object', 'count', 'sandbox', 'position', 'left_after_stop', 'recorded_at', 'deleted_by']) = '{}'::jsonb
      and v_kept->1->>'run_id' = v_run1::text and v_kept->1->>'object' = 'Account' and v_kept->1->'count' = '1'::jsonb and v_kept->1->'position' = '1'::jsonb);
    v_out := public.switchboard_record_kept_test_records(v_run1);
    v_checks := v_checks || jsonb_build_object('kept_repeat_already', (v_out->>'already')::boolean and not (v_out->>'recorded')::boolean
      and (v_out->>'kept')::integer = 3 and (select jsonb_array_length(kept_test_records) = 2 from public.switchboard_run_requests where id = v_pre));
    -- A FAIL at the rehearsal on a keeping pre-check: kept on purpose, so not left_after_stop.
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'test', '{"ok": true, "pass": false, "failed_check": "rehearsal", "checks": [{"check": "count", "org": "production"}], "kept_test_records": {"sandbox": "test-w4p-sb", "objects": [{"object": "Gift__c", "count": 1}, {"object": "Account", "count": 1}]}}',
            now() + interval '1 minute', now() + interval '1 minute') returning id into v_run2;
    v_out := public.switchboard_record_kept_test_records(v_run2);
    select kept_test_records into v_kept from public.switchboard_run_requests where id = v_pre;
    v_checks := v_checks || jsonb_build_object('kept_rehearsal_fail_kept_on_purpose', (v_out->>'recorded')::boolean and (v_out->>'kept')::integer = 5
      and jsonb_array_length(v_kept) = 4 and v_kept->2->'left_after_stop' = 'false'::jsonb and v_kept->3->'left_after_stop' = 'false'::jsonb);
    -- The preview: the sets, and the newest run's own kept_test_records.
    v_p := public.switchboard_run_preview(v_tok);
    v_checks := v_checks || jsonb_build_object('preview_kept_keys', jsonb_array_length(v_p->'request'->'kept_test_records') = 4
      and v_p->'run'->'kept_test_records' = '{"sandbox": "test-w4p-sb", "objects": [{"object": "Gift__c", "count": 1}, {"object": "Account", "count": 1}]}'::jsonb);

    -- ---- 3b. Q50: a pre-check without keep_test_records ----
    v_tokp := substring(public.switchboard_issue_run_link(v_plain)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tokp);
    v_pla := (public.switchboard_consume_run_link(v_tokp, v_p->>'fingerprint', c_ready, null)->>'action_id')::uuid;
    update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_pla;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, finished_at)
    values (c_alex, v_pla, 'real', 'test', '{"ok": true, "pass": true, "checks": []}', now()) returning id into v_run;
    v_p := public.switchboard_run_preview(v_tokp);
    v_checks := v_checks || jsonb_build_object('preview_no_kept_keys', not ((v_p->'request') ? 'kept_test_records') and not ((v_p->'run') ? 'kept_test_records'));
    delete from public.switchboard_runs where id = v_run;
    -- A pass: refused, nothing kept on purpose.
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, finished_at)
    values (c_alex, v_pla, 'real', 'test', '{"ok": true, "pass": true, "kept_test_records": {"sandbox": "test-w4p-sb", "objects": [{"object": "Gift__c", "count": 4}]}}', now()) returning id into v_run;
    v_msg := null;
    begin perform public.switchboard_record_kept_test_records(v_run); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('q50_pass_without_keep_refused', coalesce(v_msg like
      '%the request does not keep its TEST records (keep_test_records), and its run did not stop at the rehearsal;%Nothing is recorded.', false));
    delete from public.switchboard_runs where id = v_run;
    -- A stop at the rehearsal: what it left, recorded per object, left_after_stop true.
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, finished_at)
    values (c_alex, v_pla, 'real', 'test', '{"ok": true, "pass": false, "failed_check": "rehearsal", "checks": [{"check": "count", "org": "production"}], "kept_test_records": {"sandbox": "test-w4p-sb", "objects": [{"object": "Gift__c", "count": 2}, {"object": "Account", "count": 1}]}}', now())
    returning id into v_run;
    v_out := public.switchboard_record_kept_test_records(v_run);
    select kept_test_records into v_kept from public.switchboard_run_requests where id = v_plain;
    v_checks := v_checks || jsonb_build_object('q50_stop_recorded_left_after_stop', (v_out->>'recorded')::boolean and (v_out->>'kept')::integer = 3
      and jsonb_array_length(v_kept) = 2 and v_kept->0->>'object' = 'Gift__c' and v_kept->1->>'object' = 'Account'
      and v_kept->0->'left_after_stop' = 'true'::jsonb and v_kept->1->'left_after_stop' = 'true'::jsonb);

    -- ---- 4. correct, O18 ----
    v_msg := null;
    begin perform public.switchboard_correct_run_request(v_pre, 'wording', (v_keep - 'keep_test_records') || '{"headline": "Y"}'::jsonb, c_why); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('correct_never_drops_keep', coalesce(v_msg like '%keep_test_records%', false));
    v_msg := null;
    begin perform public.switchboard_correct_run_request(v_pre, 'value', v_keep || jsonb_build_object('steps', c_dels), c_why);
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('correct_never_swaps_to_delete_test', coalesce(v_msg like '%so its rehearsal lists keep_test, not delete_test%', false));
    v_msg := null;
    begin perform public.switchboard_correct_run_request(v_plain, 'value',
            jsonb_set(v_nokeep || '{"project_code": "w4p-m2b-c", "run_tag": "w4p-m2b-c-s1-ab12"}'::jsonb, '{operation,values,one,fields,Campaign__c}', '"Summer"') || jsonb_build_object('steps', c_keeps), c_why);
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('correct_keep_test_without_keep_refused', coalesce(v_msg like '%keep_test needs keep_test_records true, which this request does not have%', false));
    -- A value edit that reruns the rehearsal with keep_test: made, a correction page, version 2.
    v_out := public.switchboard_correct_run_request(v_pre, 'value', jsonb_set(v_keep, '{operation,values,one,fields,Campaign__c}', '"Summer"'), c_why);
    v_checks := v_checks || jsonb_build_object('correct_rerun_with_keep_test_made', (v_out->>'version')::integer = 2
      and (select page = 'correction' and request->'keep_test_records' = 'true'::jsonb from public.switchboard_run_requests where id = v_pre));
    -- A run of the used version-1 link, finished before the correction: still recorded (the records exist), unlike evidence.
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'test', '{"ok": true, "pass": true, "kept_test_records": {"sandbox": "test-w4p-sb", "objects": [{"object": "Gift__c", "count": 1}]}}', now() - interval '1 minute', now() - interval '1 minute')
    returning id into v_run;
    v_out := public.switchboard_record_kept_test_records(v_run);
    v_checks := v_checks || jsonb_build_object('kept_after_correction_recorded', (v_out->>'recorded')::boolean and (v_out->>'kept')::integer = 6);

    -- ---- 5. Q57: merging by object, and the delete page's counts.by_object ----
    -- A set recorded before M2b (no object, no position): it counts as the operation's object, Gift__c.
    update public.switchboard_run_requests
       set kept_test_records = kept_test_records || jsonb_build_array(jsonb_build_object('run_id', gen_random_uuid()::text, 'run_tag', c_tag, 'count', 3,
                                                                                         'sandbox', 'test-w4p-sb', 'recorded_at', now(), 'deleted_by', null))
     where id = v_pre;
    select kept_test_records into v_kept from public.switchboard_run_requests where id = v_pre;
    v_checks := v_checks || jsonb_build_object(
      'merged_by_object_children_first', public.switchboard_kept_by_object(v_kept, 'Gift__c')
        = '[{"object": "Gift__c", "count": 7}, {"object": "Account", "count": 2}]'::jsonb,
      'merge_ties_by_name_case_ignored', public.switchboard_kept_by_object('[{"run_id": "r", "object": "b__c", "count": 1, "position": 1, "deleted_by": null},
        {"run_id": "s", "object": "A__c", "count": 1, "position": 0, "deleted_by": null}, {"run_id": "r", "object": "Z", "count": 1, "position": 0, "deleted_by": null}]'::jsonb, 'X')
        = '[{"object": "A__c", "count": 1}, {"object": "Z", "count": 1}, {"object": "b__c", "count": 1}]'::jsonb,
      -- Cold review: a parent alone at position 0 in a later run still comes after the child an earlier run cleaned up first.
      'merge_children_first_across_runs', public.switchboard_kept_by_object('[{"run_id": "a", "object": "Gift__c", "count": 2, "position": 0, "deleted_by": null},
        {"run_id": "a", "object": "Account", "count": 1, "position": 1, "deleted_by": null}, {"run_id": "b", "object": "Account", "count": 1, "position": 0, "deleted_by": null}]'::jsonb, 'Gift__c')
        = '[{"object": "Gift__c", "count": 2}, {"object": "Account", "count": 2}]'::jsonb
        and public.switchboard_kept_by_object('[{"run_id": "a", "object": "Gift__c", "count": 1, "position": 0, "deleted_by": null},
          {"run_id": "a", "object": "Account", "count": 1, "position": 1, "deleted_by": null}, {"run_id": "b", "object": "Case", "count": 1, "position": 0, "deleted_by": null},
          {"run_id": "b", "object": "Gift__c", "count": 1, "position": 1, "deleted_by": null}]'::jsonb, 'Gift__c')
        = '[{"object": "Case", "count": 1}, {"object": "Gift__c", "count": 2}, {"object": "Account", "count": 1}]'::jsonb,
      'merge_runs_disagree_by_name', public.switchboard_kept_by_object('[{"run_id": "a", "object": "Gift__c", "count": 1, "position": 0, "deleted_by": null},
        {"run_id": "a", "object": "Account", "count": 1, "position": 1, "deleted_by": null}, {"run_id": "b", "object": "Account", "count": 1, "position": 0, "deleted_by": null},
        {"run_id": "b", "object": "Gift__c", "count": 1, "position": 1, "deleted_by": null}]'::jsonb, 'Gift__c')
        = '[{"object": "Account", "count": 2}, {"object": "Gift__c", "count": 2}]'::jsonb,
      'merge_leaves_out_deleted', public.switchboard_kept_by_object('[{"object": "A", "count": 1, "deleted_by": "x"}]'::jsonb, 'X') = '[]'::jsonb
        and public.switchboard_kept_by_object(null, 'X') = '[]'::jsonb);
    for v_case in select * from (values
      ('del_wrong_sum_refused', v_dbase || '{"counts": {"expected": 7, "by_object": [{"object": "Gift__c", "count": 7}]}}'::jsonb,
        '%counts.expected (7) is not the TEST records the pre-check kept and has not deleted (9, in 6 sets)%'),
      ('del_other_sandbox_refused', v_dbase || jsonb_build_object('orgs', jsonb_build_array(c_sbt || '{"alias": "test-other"}'::jsonb)), '%kept in another sandbox than this page''s org%'),
      ('by_object_missing_refused', v_dbase || '{"counts": {"expected": 9}}'::jsonb, 'switchboard_queue_run_request: add counts.by_object: [{object, count}], 1 to 10 objects, each once, children first,%'),
      ('by_object_twice_refused', v_dbase || '{"counts": {"expected": 9, "by_object": [{"object": "Gift__c", "count": 7}, {"object": "gift__c", "count": 2}]}}'::jsonb, '%add counts.by_object%'),
      ('by_object_zero_refused', v_dbase || '{"counts": {"expected": 9, "by_object": [{"object": "Gift__c", "count": 9}, {"object": "Account", "count": 0}]}}'::jsonb, '%add counts.by_object%'),
      ('by_object_parents_first_refused', v_dbase || '{"counts": {"expected": 9, "by_object": [{"object": "Account", "count": 2}, {"object": "Gift__c", "count": 7}]}}'::jsonb,
        '%counts.by_object (%) is not the TEST records the pre-check kept and has not deleted, by object, children first ([{"count": 7, "object": "Gift__c"}, {"count": 2, "object": "Account"}])%'),
      ('by_object_other_split_refused', v_dbase || '{"counts": {"expected": 9, "by_object": [{"object": "Gift__c", "count": 6}, {"object": "Account", "count": 3}]}}'::jsonb, '%is not the TEST records the pre-check kept%by object%'),
      ('by_object_other_spelling_refused', v_dbase || '{"counts": {"expected": 9, "by_object": [{"object": "gift__c", "count": 7}, {"object": "Account", "count": 2}]}}'::jsonb, '%is not the TEST records the pre-check kept%by object%')
    ) t(name, req, words) loop
      v_msg := null;
      begin perform public.switchboard_queue_run_request(v_case.req); exception when others then v_msg := sqlerrm; end;
      v_checks := v_checks || jsonb_build_object(v_case.name, coalesce(v_msg like v_case.words, false));
      if not coalesce(v_msg like v_case.words, false) then v_checks := v_checks || jsonb_build_object(v_case.name || '_got', coalesce(v_msg, 'queued')); end if;
    end loop;
    v_del := (public.switchboard_queue_run_request(v_dbase)->>'request_id')::uuid;
    v_checks := v_checks || jsonb_build_object('del_accepted_six_sets', (select total_count = 9 and base_page = 'delete_test_data'
      and cardinality(test_run_ids) = 6 and (select count(distinct x) = 4 from unnest(test_run_ids) x)
      and (select array_agg(x order by x) from unnest(test_run_ids) x)
          = (select array_agg((e->>'run_id')::uuid order by (e->>'run_id')::uuid) from jsonb_array_elements(v_kept) e)
      and request->'counts'->'by_object' = v_dbase->'counts'->'by_object'
      from public.switchboard_run_requests where id = v_del));

    -- ---- 6. correct, O24 ----
    v_msg := null;
    begin perform public.switchboard_correct_run_request(v_del, 'records', v_dbase || '{"counts": {"expected": 8, "by_object": [{"object": "Gift__c", "count": 8}]}}'::jsonb, c_why); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('del_correct_records_refused', coalesce(v_msg like '%a delete page changes only its wording, so a records edit is refused%', false));
    v_msg := null;
    begin perform public.switchboard_correct_run_request(v_del, 'wording', jsonb_set(v_dbase, '{test_data_of,run_tag}', '"w4p-m2b-a-s9-zz99"'), c_why); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('del_correct_test_data_of_refused', coalesce(v_msg like '%test_data_of%', false));
    v_msg := null;
    begin perform public.switchboard_correct_run_request(v_del, 'wording', v_dbase || '{"counts": {"expected": 9, "by_object": [{"object": "Gift__c", "count": 9}]}}'::jsonb, c_why);
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('del_correct_by_object_refused', coalesce(v_msg like '%counts%', false));
    v_out := public.switchboard_correct_run_request(v_del, 'wording', v_dbase || '{"headline": "W4P TEST: DELETE, REWORDED"}'::jsonb, c_why);
    v_checks := v_checks || jsonb_build_object('del_correct_wording_made', (v_out->>'version')::integer = 1
      and (select request->>'headline' = 'W4P TEST: DELETE, REWORDED' and total_count = 9 and cardinality(test_run_ids) = 6 from public.switchboard_run_requests where id = v_del));
    -- Cold review: the trigger also checks a change of request that changes counts.by_object, on any page.
    v_msg := null;
    begin update public.switchboard_run_requests set request = jsonb_set(request, '{counts,by_object}', '[{"object": "Gift__c", "count": 9}]') where id = v_del;
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('update_del_by_object_refused', coalesce(v_msg like 'switchboard_run_requests: counts.by_object (%) is not the TEST records the pre-check kept and has not deleted, by object, children first (%). Nothing was changed.', false));
    v_msg := null;
    begin update public.switchboard_run_requests set request = jsonb_set(request, '{counts}', '{"expected": 6, "by_object": [{"object": "Gift__c", "count": 6}]}') where id = v_pre;
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('update_precheck_by_object_refused', coalesce(v_msg = 'switchboard_run_requests: leave counts.by_object out: only a delete page counts the kept TEST records by object. Nothing was changed.', false));

    -- ---- 7. consume, O24 ----
    v_tokd := substring(public.switchboard_issue_run_link(v_del)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tokd);
    v_checks := v_checks || jsonb_build_object('preview_by_object', v_p->'request'->'counts'->'by_object' = v_dbase->'counts'->'by_object');
    v_msg := null;
    begin perform public.switchboard_consume_run_link(v_tokd, v_p->>'fingerprint', c_ready, 7); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('consume_del_wrong_count_refused', coalesce(v_msg like '%the count approved (7) is not the request''s count (9)%', false));
    v_msg := null;
    begin perform public.switchboard_consume_run_link(v_tokd, v_p->>'fingerprint', c_ready, null); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('consume_del_no_count_refused', coalesce(v_msg like '%the count approved (<NULL>) is not the request''s count (9)%', false));
    -- A set kept after the page was queued: stale. (Gift__c, so c_by10 adds it to Gift__c's count.)
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, finished_at)
    values (c_alex, v_act, 'real', 'test', '{"ok": true, "pass": true, "kept_test_records": {"sandbox": "test-w4p-sb", "objects": [{"object": "Gift__c", "count": 1}]}}', now()) returning id into v_run;
    perform public.switchboard_record_kept_test_records(v_run);
    v_msg := null;
    begin perform public.switchboard_consume_run_link(v_tokd, v_p->>'fingerprint', c_ready, 9); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('consume_del_stale_refused', coalesce(v_msg like '%changed since this delete page was queued (10 now, 9 on the page)%', false)
      and (select used_at is null from public.switchboard_run_links where request_id = v_del));
    v_del2 := (public.switchboard_queue_run_request(v_dbase || jsonb_build_object('counts', c_by10))->>'request_id')::uuid;
    v_tokd := substring(public.switchboard_issue_run_link(v_del2)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tokd);
    update public.switchboard_run_requests set kept_test_records = jsonb_set(kept_test_records, '{0,sandbox}', '"test-x"') where id = v_pre;
    v_msg := null;
    begin perform public.switchboard_consume_run_link(v_tokd, v_p->>'fingerprint', c_ready, 10); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('consume_del_other_sandbox_refused', coalesce(v_msg like '%switchboard_consume_run_link: the TEST records were kept in another sandbox%', false));
    update public.switchboard_run_requests set kept_test_records = jsonb_set(kept_test_records, '{0,sandbox}', '"test-w4p-sb"') where id = v_pre;
    update public.switchboard_run_requests set request = jsonb_set(request, '{orgs}', jsonb_build_array(c_sbt, c_prod)) where id = v_del2;
    v_msg := null;
    begin perform public.switchboard_consume_run_link(v_tokd, public.switchboard_run_preview(v_tokd)->>'fingerprint', c_ready, 10); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('consume_del_other_org_refused', coalesce(v_msg like '%switchboard_consume_run_link: a delete page runs on one sandbox only%', false));
    update public.switchboard_run_requests set request = jsonb_set(request, '{orgs}', jsonb_build_array(c_sbt)) where id = v_del2;
    v_out := public.switchboard_consume_run_link(v_tokd, v_p->>'fingerprint', c_ready, 10);
    v_act2 := (v_out->>'action_id')::uuid;
    v_checks := v_checks || jsonb_build_object('consume_del_approved', v_act2 is not null
      and (select l.action_id = v_act2 and l.used_at is not null from public.switchboard_run_links l where l.request_id = v_del2));
    -- A second delete page for the same pre-check, while this one runs.
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_dbase || jsonb_build_object('counts', c_by10));
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('del_second_page_refused', coalesce(v_msg like ('%another delete page (request ' || v_del2::text || ') is deleting%'), false));
    -- switchboard_record_kept_test_records on a delete page's run.
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, finished_at)
    values (c_alex, v_act2, 'real', 'test', '{"ok": true, "pass": true, "kept_test_records": {"sandbox": "test-w4p-sb", "objects": [{"object": "Gift__c", "count": 4}]}}', now()) returning id into v_run;
    v_msg := null;
    begin perform public.switchboard_record_kept_test_records(v_run); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('kept_on_delete_run_refused', coalesce(v_msg like '%that run is not a pre-check''s run or rerun%', false));
    delete from public.switchboard_runs where id = v_run;

    -- ---- 8. retry, O24 ----
    -- Never started: the actions guard keeps created_at, so the run says so, as the 15-minute expiry writes it.
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, failure_reason, finished_at)
    values (c_alex, v_act2, 'real', 'test: never picked up', '{"ok": false, "expired": true, "reason": "expired_not_picked_up"}', 'expired_not_picked_up', now());
    v_out := public.switchboard_retry_run(v_tokd, v_p->>'fingerprint', c_ready);
    v_act3 := (v_out->>'action_id')::uuid;
    v_checks := v_checks || jsonb_build_object('retry_del_resent', v_act3 is not null and (v_out->>'replaces')::uuid = v_act2
      and (select status = 'failed' from public.switchboard_actions where id = v_act2));
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, finished_at)
    values (c_alex, v_act, 'real', 'test', '{"ok": true, "pass": true, "kept_test_records": {"sandbox": "test-w4p-sb", "objects": [{"object": "Gift__c", "count": 6}]}}', now()) returning id into v_run;
    perform public.switchboard_record_kept_test_records(v_run);
    v_msg := null;
    begin perform public.switchboard_retry_run(v_tokd, v_p->>'fingerprint', c_ready); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('retry_del_stale_refused', coalesce(v_msg like '%switchboard_retry_run: the kept TEST records changed since this delete page was queued (16 now, 10 on the page)%', false));
    -- The stale set taken out again (the eighth set, index 7), then another sandbox, then another org.
    update public.switchboard_run_requests set kept_test_records = kept_test_records - 7 where id = v_pre;
    update public.switchboard_run_requests set kept_test_records = jsonb_set(kept_test_records, '{1,sandbox}', '"test-x"') where id = v_pre;
    v_msg := null;
    begin perform public.switchboard_retry_run(v_tokd, v_p->>'fingerprint', c_ready); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('retry_del_other_sandbox_refused', coalesce(v_msg like '%switchboard_retry_run: the TEST records were kept in another sandbox%', false));
    update public.switchboard_run_requests set kept_test_records = jsonb_set(kept_test_records, '{1,sandbox}', '"test-w4p-sb"') where id = v_pre;
    update public.switchboard_run_requests set request = jsonb_set(request, '{orgs}', jsonb_build_array(c_sbt || '{"org_type": "production"}'::jsonb)) where id = v_del2;
    v_msg := null;
    begin perform public.switchboard_retry_run(v_tokd, public.switchboard_run_preview(v_tokd)->>'fingerprint', c_ready); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('retry_del_other_org_refused', coalesce(v_msg like '%switchboard_retry_run: a delete page runs on one sandbox only%', false));
    update public.switchboard_run_requests set request = jsonb_set(request, '{orgs}', jsonb_build_array(c_sbt)) where id = v_del2;

    -- ---- 9. outcome, O24: all or nothing ----
    update public.switchboard_actions set picked_up_at = now() where id = v_act3;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, finished_at)
    values (c_alex, v_act3, 'real', 'test', '{"ok": false}', now()) returning id into v_run;
    v_out := public.switchboard_record_run_outcome(v_run, '{"stopped": {"already_changed": 2}}'::jsonb);
    v_checks := v_checks || jsonb_build_object('outcome_del_failed_marks_nothing', (v_out->>'recorded')::boolean
      and not exists (select 1 from jsonb_array_elements((select kept_test_records from public.switchboard_run_requests where id = v_pre)) e where (e->>'deleted_by') is not null));
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act3, 'real', 'test', '{"ok": true, "pass": false}', now() + interval '1 minute', now() + interval '1 minute') returning id into v_run;
    v_out := public.switchboard_record_run_outcome(v_run, '{"changed": 9}'::jsonb);
    v_checks := v_checks || jsonb_build_object('outcome_del_part_marks_nothing', (v_out->>'recorded')::boolean
      and not exists (select 1 from jsonb_array_elements((select kept_test_records from public.switchboard_run_requests where id = v_pre)) e where (e->>'deleted_by') is not null));
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act3, 'real', 'test', '{"ok": true, "pass": true}', now() + interval '2 minutes', now() + interval '2 minutes') returning id into v_run;
    v_out := public.switchboard_record_run_outcome(v_run, '{"changed": 10}'::jsonb);
    select kept_test_records into v_kept from public.switchboard_run_requests where id = v_pre;
    v_checks := v_checks || jsonb_build_object('outcome_del_pass_marks_every_object', (v_out->>'recorded')::boolean
      and jsonb_array_length(v_kept) = 7
      and not exists (select 1 from jsonb_array_elements(v_kept) e where (e->>'deleted_by') is distinct from v_del2::text)
      and public.switchboard_kept_by_object(v_kept, 'Gift__c') = '[]'::jsonb);
    v_out := public.switchboard_record_run_outcome(v_run, '{"changed": 10}'::jsonb);
    v_checks := v_checks || jsonb_build_object('outcome_del_repeat_already', (v_out->>'already')::boolean);
    update public.switchboard_actions set status = 'succeeded' where id = v_act3;
    -- A correction once the write ran: refused, even wording.
    v_msg := null;
    begin perform public.switchboard_correct_run_request(v_del2, 'wording', v_dbase || jsonb_build_object('counts', c_by10, 'headline', 'Z'), c_why);
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('del_correct_after_write_refused', coalesce(v_msg like '%a production write already ran on this request%', false));
    -- Everything deleted: a new delete page finds nothing; a set kept since is the next page's whole count.
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_dbase || '{"counts": {"expected": 10, "by_object": [{"object": "Gift__c", "count": 10}]}}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('del_after_delete_nothing_left', coalesce(v_msg like '%no kept TEST records left to delete%', false));
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, finished_at)
    values (c_alex, v_act, 'real', 'test', '{"ok": true, "pass": true, "kept_test_records": {"sandbox": "test-w4p-sb", "objects": [{"object": "Account", "count": 3}]}}', now()) returning id into v_run;
    v_out := public.switchboard_record_kept_test_records(v_run);
    v_del4 := (public.switchboard_queue_run_request(v_dbase || '{"counts": {"expected": 3, "by_object": [{"object": "Account", "count": 3}]}}'::jsonb)->>'request_id')::uuid;
    v_checks := v_checks || jsonb_build_object('del_counts_only_whats_left', (v_out->>'kept')::integer = 3
      and (select total_count = 3 and test_run_ids = array[v_run] from public.switchboard_run_requests where id = v_del4));

    -- ---- 10. pretend ----
    v_ppre := (public.switchboard_queue_run_request(v_keep || '{"project_code": "w4p-m2b-p", "run_tag": "w4p-m2b-p-s1-ab12", "simulation": true, "pretend": {"scenario": "keep_ok"}}'::jsonb)->>'request_id')::uuid;
    v_tok := substring(public.switchboard_issue_run_link(v_ppre)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tok);
    v_pact := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, null)->>'action_id')::uuid;
    update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_pact;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, finished_at)
    values (c_alex, v_pact, 'real', 'test', '{"ok": true, "pass": true, "kept_test_records": {"sandbox": "test-w4p-sb", "objects": [{"object": "Gift__c", "count": 2}]}}', now()) returning id into v_run;
    v_msg := null;
    begin perform public.switchboard_record_kept_test_records(v_run); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('kept_real_on_pretend_refused', coalesce(v_msg like '%a pretend run records only on a pretend request%', false));
    delete from public.switchboard_runs where id = v_run;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, finished_at)
    values (c_alex, v_pact, 'pretend', 'test', '{"ok": true, "pass": true, "kept_test_records": {"sandbox": "test-w4p-sb", "objects": [{"object": "Gift__c", "count": 2}]}}', now()) returning id into v_run;
    v_out := public.switchboard_record_kept_test_records(v_run);
    v_checks := v_checks || jsonb_build_object('kept_pretend_recorded', (v_out->>'recorded')::boolean and (v_out->>'kept')::integer = 2);
    v_out := public.switchboard_queue_run_request(v_dbase || jsonb_build_object('project_code', 'w4p-m2b-p', 'simulation', true, 'pretend', '{"scenario": "delete_ok"}'::jsonb,
               'counts', '{"expected": 2, "by_object": [{"object": "Gift__c", "count": 2}]}'::jsonb, 'test_data_of', jsonb_build_object('request_id', v_ppre, 'run_tag', 'w4p-m2b-p-s1-ab12')));
    v_checks := v_checks || jsonb_build_object('del_pretend_accepted', (select pretend and simulation and total_count = 2 from public.switchboard_run_requests where id = (v_out->>'request_id')::uuid));
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_dbase || jsonb_build_object('project_code', 'w4p-m2b-p', 'simulation', true,
               'counts', '{"expected": 2, "by_object": [{"object": "Gift__c", "count": 2}]}'::jsonb, 'test_data_of', jsonb_build_object('request_id', v_ppre, 'run_tag', 'w4p-m2b-p-s1-ab12')));
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('del_plain_sim_on_pretend_refused', coalesce(v_msg like '%must both have pretend, or neither%', false));

    -- ---- 11. the constraints, and two older rules still holding ----
    v_msg := null;
    begin update public.switchboard_run_requests set page = 'nope' where id = v_del4; exception when check_violation then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('page_constraint_refuses_unknown', coalesce(v_msg like '%switchboard_run_requests_page_check%', false));
    v_msg := null;
    begin update public.switchboard_run_requests set base_page = 'nope' where id = v_del4; exception when check_violation then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('base_page_constraint_refuses_unknown', coalesce(v_msg like '%switchboard_run_requests_base_page_check%', false));
    v_msg := null;
    begin update public.switchboard_run_requests set kept_test_records = '{}'::jsonb where id = v_pre; exception when check_violation then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('kept_column_must_be_a_list', v_msg is not null);
    v_msg := null;
    begin perform public.switchboard_queue_run_request(v_nokeep || '{"project_code": "w4p-m2b-k", "simulation": true, "pretend": {"scenario": "a/b"}}'::jsonb);
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('pretend_shape_still_refused', coalesce(v_msg like '%pretend must be {"scenario": "<name>"}%', false));
    v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run2, '{}'::jsonb); exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('outcome_precheck_still_refused', coalesce(v_msg like '%only a data operation, undo or check has an outcome%', false));

    -- ---- 12. conformance ----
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
