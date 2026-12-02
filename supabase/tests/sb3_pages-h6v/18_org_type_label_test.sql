-- sb3_pages-h6v s55: migration 267 (spec 17.32). Acting as Alex (auth.uid() from the JWT claims). The pre-check's
-- evidence and the code reviews are made by hand; nothing is picked up by a helper. Covers:
--   the queue (item 1): a logic data operation on a sandbox target gets a code_review entry labelled sandbox, on a
--     production target production, whether the target is listed first or after the rehearsal sandbox (the label is
--     the target's, by role, never the first org's); the copied checks keep their own orgs (the rehearsal and tests
--     sandbox, beside a production code review);
--   the correction (item 2): a code correction on each data operation writes its new code_review entry with the same
--     label, the old one voided;
--   every code_review entry these make says production or sandbox, the two words the evidence takes;
--   the comments, the grants (authenticated executes both, anon neither) and conformance.
-- Everything is undone. Run after 267 is applied, with --test.
-- Result: one row, with all_passed, failed and checks.
-- supabase/tests/sb3_pages-h6v/18_org_type_label_test.sql

do $$
declare
  c_alex   constant uuid := '26f0707f-b586-4a3e-841c-8c313d6ab1e5';
  c_prod   constant jsonb := '{"alias": "test-267-prod", "org_type": "production", "role": "target"}';
  c_sb     constant jsonb := '{"alias": "test-267-sb", "org_type": "sandbox", "role": "rehearsal"}';
  c_sbt    constant jsonb := '{"alias": "test-267-sbt", "org_type": "sandbox", "role": "target"}';
  c_why    constant jsonb := '{"reason": "r", "items": [{"what": "w", "old": "a", "new": "b"}]}';
  c_commit constant text := '4f9c2ab71d03e5c8';
  c_new    constant text := '8b1e07d4c2a95f36';
  c_pre_steps constant jsonb := '[{"code": "count_filter"}, {"code": "login_can_change"}, {"code": "list_automation"}, {"code": "save_backup"}, {"code": "confirm_sandbox_code"}, {"code": "run_sandbox_tests"}, {"code": "create_test"}, {"code": "rehearse_operation"}, {"code": "check_predicted"}, {"code": "check_search_count"}, {"code": "rehearse_remove"}, {"code": "delete_test"}]';
  c_ids_steps constant jsonb := '[{"code": "still_match_backup"}, {"code": "login_can_write"}, {"code": "automation_unchanged"}, {"code": "validate_class"}, {"code": "deploy_class"}, {"code": "confirm_reviewed_code"}, {"code": "type_count"}, {"code": "upload_ids"}, {"code": "write"}, {"code": "read_back"}, {"code": "remove_class"}, {"code": "delete_id_file"}, {"code": "save_results"}]';
  v_checks jsonb := '{}'::jsonb;
  v_result jsonb;
  v_case   record;
  v_lp     jsonb;
  v_ld     jsonb;
  v_pre    uuid;
  v_dop    uuid;
  v_dop2   uuid;
  v_rev    uuid;
  v_rev2   uuid;
begin
  begin
    perform set_config('request.jwt.claim.sub', c_alex::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_alex, 'role', 'authenticated')::text, true);

    -- One pre-check per target: the sandbox target (sb) and the production target (prod), each with the rehearsal sandbox.
    for v_case in select * from (values
      ('sb', 'h6v-267-a', c_sbt, 'sandbox'),
      ('prod', 'h6v-267-b', c_prod, 'production')
    ) t(k, code, target, want) loop
      v_lp := jsonb_build_object(
        'page', 'precheck', 'project_code', v_case.code, 'run_tag', v_case.code || '-s1-ab12', 'headline', 'TEST: 267', 'simulation', false,
        'problem', '{"label": "P1", "sentence": "A test."}'::jsonb, 'side_effects', 'None, a test.',
        'orgs', jsonb_build_array(v_case.target, c_sb),
        'operation', jsonb_build_object('kind', 'logic', 'object', 'Gift__c', 'object_label', 'Gift', 'fields', '["Stage__c", "Closed_Reason__c"]'::jsonb,
          'class', jsonb_build_object('name', 'TestFixBatch', 'test_class', 'TestFixBatchTest', 'commit', c_commit, 'input', 'ids',
                                      'files', '["force-app/main/default/classes/TestFixBatch.cls", "force-app/main/default/classes/TestFixBatchTest.cls"]'::jsonb)),
        'selected_by', '{"kind": "filter", "text": "Pledged gifts."}'::jsonb,
        'counts', '{"expected": 3, "total": 3}'::jsonb,
        'temp_code', '{"delete_after": true, "from": "client", "removal_test": "TestOtherTest"}'::jsonb,
        'predicted', '{"test_records": [{"label": "T1", "before": {"Stage__c": "Pledged"}, "after": {"Stage__c": "Received"}}], "counts": {"before": 3, "goal": 3, "knock_on": 0}}'::jsonb,
        'undo', '{"level": "backup_only", "cannot_undo": ["Rollups recalculate twice."]}'::jsonb,
        'steps', c_pre_steps);
      v_pre := (public.switchboard_queue_run_request(v_lp)->>'request_id')::uuid;
      -- The target's checks carry the target's word, as the module reports them; the rehearsal and tests are sandbox.
      update public.switchboard_run_requests
         set evidence = (select jsonb_agg(jsonb_build_object('check', c.k, 'org', v_case.want, 'passed_at', now())) from unnest(array['count', 'login', 'automation', 'backup', 'sample']) c(k))
                        || jsonb_build_array(jsonb_build_object('check', 'rehearsal', 'org', 'sandbox', 'commit', c_commit, 'passed_at', now()),
                                             jsonb_build_object('check', 'tests', 'org', 'sandbox', 'count', 14, 'commit', c_commit, 'passed_at', now()))
       where id = v_pre;
      insert into public.switchboard_code_reviews (user_id, request_id, commit, review, status)
      values (c_alex, v_pre, c_commit, '{}'::jsonb, 'reviewed') returning id into v_rev;

      -- ---- the queue: the target listed first, then after the rehearsal sandbox ----
      v_dop := (public.switchboard_queue_run_request(v_lp || jsonb_build_object('page', 'dataop', 'orgs', jsonb_build_array(v_case.target, c_sb), 'pre_check_request_id', v_pre,
                  'steps', c_ids_steps, 'code_review', jsonb_build_object('review_id', v_rev, 'commit', c_commit)))->>'request_id')::uuid;
      v_checks := v_checks || jsonb_build_object(v_case.k || '_queue_label_' || v_case.want, coalesce((select bool_and(e->>'org' = v_case.want) and count(*) = 1
        from public.switchboard_run_requests r, jsonb_array_elements(r.evidence) e where r.id = v_dop and e->>'check' = 'code_review'), false));
      v_dop2 := (public.switchboard_queue_run_request(v_lp || jsonb_build_object('page', 'dataop', 'orgs', jsonb_build_array(c_sb, v_case.target), 'pre_check_request_id', v_pre,
                  'run_tag', v_case.code || '-s1-ab13', 'steps', c_ids_steps, 'code_review', jsonb_build_object('review_id', v_rev, 'commit', c_commit)))->>'request_id')::uuid;
      v_checks := v_checks || jsonb_build_object(v_case.k || '_target_listed_second_' || v_case.want, coalesce((select bool_and(e->>'org' = v_case.want) and count(*) = 1
        from public.switchboard_run_requests r, jsonb_array_elements(r.evidence) e where r.id = v_dop2 and e->>'check' = 'code_review'), false));
      -- Both orgs on one run: each entry keeps its own org's word.
      v_checks := v_checks || jsonb_build_object(v_case.k || '_each_entry_its_own_org', coalesce((select
          bool_and(case when e->>'check' in ('rehearsal', 'tests') then e->>'org' = 'sandbox' else e->>'org' = v_case.want end) and count(*) = 8
        from public.switchboard_run_requests r, jsonb_array_elements(r.evidence) e where r.id = v_dop2), false));

      -- ---- the correction: a code correction's new code review ----
      insert into public.switchboard_code_reviews (user_id, request_id, commit, review, status)
      values (c_alex, v_dop, c_new, '{}'::jsonb, 'reviewed') returning id into v_rev2;
      v_ld := (select request from public.switchboard_run_requests where id = v_dop);
      perform public.switchboard_correct_run_request(v_dop, 'code', jsonb_set(v_ld, '{operation,class,commit}', to_jsonb(c_new))
                                                     || jsonb_build_object('code_review', jsonb_build_object('review_id', v_rev2, 'commit', c_new)), c_why);
      v_checks := v_checks || jsonb_build_object(v_case.k || '_correct_label_' || v_case.want, coalesce((select bool_and(e->>'org' = v_case.want) and count(*) = 1
        from public.switchboard_run_requests r, jsonb_array_elements(r.evidence) e
        where r.id = v_dop and e->>'check' = 'code_review' and e->>'commit' = c_new and not coalesce((e->>'voided')::boolean, false)), false));
      v_checks := v_checks || jsonb_build_object(v_case.k || '_correct_old_review_voided', coalesce((select bool_and(coalesce((e->>'voided')::boolean, false)) and count(*) = 1
        from public.switchboard_run_requests r, jsonb_array_elements(r.evidence) e
        where r.id = v_dop and e->>'check' = 'code_review' and e->>'commit' = c_commit), false));
    end loop;

    -- ---- every code_review entry made here says one of the two words ----
    v_checks := v_checks || jsonb_build_object('labels_production_or_sandbox', coalesce((select bool_and(e->>'org' in ('production', 'sandbox')) and count(*) = 6
      from public.switchboard_run_requests r, jsonb_array_elements(r.evidence) e
      where r.user_id = c_alex and r.project_code in ('h6v-267-a', 'h6v-267-b') and e->>'check' = 'code_review'), false));

    -- ---- comments, grants, conformance ----
    v_checks := v_checks || jsonb_build_object('comments_say_267', coalesce((select bool_and(position('267:' in coalesce(obj_description(f::regprocedure, 'pg_proc'), '')) > 0)
      from unnest(array['public.switchboard_queue_run_request(jsonb)', 'public.switchboard_correct_run_request(uuid, text, jsonb, jsonb)']) f), false));
    v_checks := v_checks || jsonb_build_object('grants', coalesce(
      has_function_privilege('authenticated', 'public.switchboard_queue_run_request(jsonb)', 'execute')
      and has_function_privilege('authenticated', 'public.switchboard_correct_run_request(uuid, text, jsonb, jsonb)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_queue_run_request(jsonb)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_correct_run_request(uuid, text, jsonb, jsonb)', 'execute'), false));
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
