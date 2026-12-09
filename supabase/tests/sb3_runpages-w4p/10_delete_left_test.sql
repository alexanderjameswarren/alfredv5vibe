-- sb3_runpages-w4p 2.rp1 s28: a delete page's preview returns its pre-check's sets, each kept or left after the stop
-- (the delete_left migration, supabase/migrations/276_delete_left.sql).
-- Acting as Alex (auth.uid() from the JWT claims). The pre-check's sets are written by hand (their shapes as
-- switchboard_record_kept_test_records writes them, and one from before M2b); nothing is picked up. Covers:
--   a delete page's preview has request.test_data_sets: a kept set and a left-after-stop set, each marked; a set from
--     before M2b (the pre-check's operation object, kept); the order recorded; each set's keys; a set another page deleted left out; a set
--     this page deleted kept; another pre-check's sets never shown;
--   a pre-check's preview has no test_data_sets (its own kept_test_records as before);
--   the grants (authenticated, not anon) and conformance.
-- Everything is undone. Run after the migration with --test.
-- Result: one row, with all_passed, failed and checks.
-- supabase/tests/sb3_runpages-w4p/10_delete_left_test.sql

do $$
declare
  c_alex   constant uuid := '26f0707f-b586-4a3e-841c-8c313d6ab1e5';
  c_prod   constant jsonb := '{"alias": "test-w4p-prod", "org_type": "production", "role": "target"}';
  c_sb     constant jsonb := '{"alias": "test-w4p-sb", "org_type": "sandbox", "role": "rehearsal"}';
  c_sbt    constant jsonb := '{"alias": "test-w4p-sb", "org_type": "sandbox", "role": "target"}';
  c_tag    constant text  := 'w4p-m2c-a-s1-ab12';
  c_steps4 constant jsonb := '[{"code": "find_kept_test"}, {"code": "type_count"}, {"code": "delete_kept_test"}, {"code": "confirm_gone"}]';
  c_keeps  constant jsonb := '[{"code": "count_filter"}, {"code": "login_can_change"}, {"code": "list_automation"}, {"code": "save_backup"},
                              {"code": "create_test"}, {"code": "rehearse_operation"}, {"code": "rehearse_undo"}, {"code": "keep_test"}]';
  c_keys   constant text[] := array['run_id', 'object', 'count', 'sandbox', 'position', 'left_after_stop'];
  v_checks jsonb := '{}'::jsonb;
  v_result jsonb;
  v_keep   jsonb;
  v_pre    uuid;
  v_pre2   uuid;
  v_del    uuid;
  v_r1     uuid := gen_random_uuid();
  v_r2     uuid := gen_random_uuid();
  v_r3     uuid := gen_random_uuid();
  v_r4     uuid := gen_random_uuid();
  v_tok    text;
  v_p      jsonb;
  v_sets   jsonb;
  v_set    jsonb;
begin
  begin
    perform set_config('request.jwt.claim.sub', c_alex::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_alex, 'role', 'authenticated')::text, true);

    -- ---- 0. grants ----
    v_checks := v_checks || jsonb_build_object(
      'preview_authenticated_not_anon', has_function_privilege('authenticated', 'public.switchboard_run_preview(text)', 'execute')
        and not has_function_privilege('anon', 'public.switchboard_run_preview(text)', 'execute'));

    -- ---- 1. a pre-check, and its sets: run 1 kept on purpose (gifts, then donors), run 2 left after a stop, run 3
    -- deleted by another page, run 4 from before M2b ----
    v_keep := jsonb_build_object(
      'page', 'precheck', 'headline', 'W4P TEST: DELETE LEFT', 'project_code', 'w4p-m2c-a', 'run_tag', c_tag, 'simulation', false,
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
    v_pre := (public.switchboard_queue_run_request(v_keep)->>'request_id')::uuid;
    update public.switchboard_run_requests set kept_test_records = jsonb_build_array(
      jsonb_build_object('run_id', v_r1::text, 'run_tag', c_tag, 'object', 'Gift__c', 'count', 2, 'sandbox', 'test-w4p-sb', 'position', 0,
                         'left_after_stop', false, 'recorded_at', now(), 'deleted_by', null),
      jsonb_build_object('run_id', v_r1::text, 'run_tag', c_tag, 'object', 'Account', 'count', 1, 'sandbox', 'test-w4p-sb', 'position', 1,
                         'left_after_stop', false, 'recorded_at', now(), 'deleted_by', null),
      jsonb_build_object('run_id', v_r2::text, 'run_tag', c_tag, 'object', 'Gift__c', 'count', 3, 'sandbox', 'test-w4p-sb', 'position', 0,
                         'left_after_stop', true, 'recorded_at', now(), 'deleted_by', null),
      jsonb_build_object('run_id', v_r3::text, 'run_tag', c_tag, 'object', 'Gift__c', 'count', 9, 'sandbox', 'test-w4p-sb', 'position', 0,
                         'left_after_stop', false, 'recorded_at', now(), 'deleted_by', gen_random_uuid()::text),
      jsonb_build_object('run_id', v_r4::text, 'run_tag', c_tag, 'count', 4, 'sandbox', 'test-w4p-sb', 'recorded_at', now(), 'deleted_by', null))
     where id = v_pre;
    -- Another pre-check (its own project) with a set of its own: never on this page.
    v_pre2 := (public.switchboard_queue_run_request(v_keep || '{"project_code": "w4p-m2c-b", "run_tag": "w4p-m2c-b-s1-ab12"}'::jsonb)->>'request_id')::uuid;
    update public.switchboard_run_requests set kept_test_records = jsonb_build_array(
      jsonb_build_object('run_id', gen_random_uuid()::text, 'run_tag', 'w4p-m2c-b-s1-ab12', 'object', 'Gift__c', 'count', 6, 'sandbox', 'test-w4p-sb',
                         'position', 0, 'left_after_stop', true, 'recorded_at', now(), 'deleted_by', null))
     where id = v_pre2;

    -- ---- 2. the delete page: Gift__c 2 + 3 + 4 (before M2b), then Account 1 ----
    v_del := (public.switchboard_queue_run_request(jsonb_build_object(
      'page', 'delete_test_data', 'headline', 'W4P TEST: DELETE LEFT', 'project_code', 'w4p-m2c-a', 'run_tag', 'w4p-m2c-a-s2-cd34',
      'simulation', false, 'problem', jsonb_build_object('label', 'P1', 'sentence', 'A test problem sentence.'),
      'side_effects', 'None, a test.', 'orgs', jsonb_build_array(c_sbt),
      'operation', '{"kind": "delete", "object": "Gift__c", "object_label": "Gift"}'::jsonb,
      'counts', '{"expected": 10, "by_object": [{"object": "Gift__c", "count": 9}, {"object": "Account", "count": 1}]}'::jsonb,
      'test_data_of', jsonb_build_object('request_id', v_pre, 'run_tag', c_tag), 'steps', c_steps4))->>'request_id')::uuid;
    v_tok := substring(public.switchboard_issue_run_link(v_del)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tok);
    v_sets := v_p->'request'->'test_data_sets';
    v_checks := v_checks || jsonb_build_object(
      'delete_page_has_sets', jsonb_typeof(v_sets) = 'array' and jsonb_array_length(v_sets) = 4,
      'sets_in_recorded_order', (select array_agg(s->>'run_id' order by n) from jsonb_array_elements(v_sets) with ordinality x(s, n))
        = array[v_r1::text, v_r1::text, v_r2::text, v_r4::text],
      'each_set_has_its_keys_only', not exists (select 1 from jsonb_array_elements(v_sets) s
        where (s - c_keys) <> '{}'::jsonb or not (s ?& c_keys)),
      'kept_set_marked_kept', v_sets->0->>'object' = 'Gift__c' and v_sets->0->'count' = '2'::jsonb and v_sets->0->'position' = '0'::jsonb
        and v_sets->0->'left_after_stop' = 'false'::jsonb and v_sets->0->>'sandbox' = 'test-w4p-sb'
        and v_sets->1->>'object' = 'Account' and v_sets->1->'position' = '1'::jsonb and v_sets->1->'left_after_stop' = 'false'::jsonb,
      'left_set_marked_left', v_sets->2->>'run_id' = v_r2::text and v_sets->2->>'object' = 'Gift__c' and v_sets->2->'count' = '3'::jsonb
        and v_sets->2->'left_after_stop' = 'true'::jsonb,
      'pre_m2b_set_kept_operation_object', v_sets->3->>'object' = 'Gift__c' and v_sets->3->'position' = 'null'::jsonb
        and v_sets->3->'left_after_stop' = 'false'::jsonb and v_sets->3->'count' = '4'::jsonb,
      'set_deleted_by_another_page_left_out', not exists (select 1 from jsonb_array_elements(v_sets) s where s->>'run_id' = v_r3::text),
      'other_precheck_never_shown', not exists (select 1 from jsonb_array_elements(v_sets) s where s->'count' = '6'::jsonb),
      'page_keeps_its_own_keys', v_p->'request'->>'page' = 'delete_test_data' and v_p->'request'->'counts'->'by_object' is not null
        and not (v_p->'request' ? 'kept_test_records'));

    -- A set this page deleted (its write passed) still shows on it; then all its sets deleted by another page: an empty list.
    update public.switchboard_run_requests
       set kept_test_records = jsonb_set(kept_test_records, '{2,deleted_by}', to_jsonb(v_del::text)) where id = v_pre;
    v_sets := public.switchboard_run_preview(v_tok)->'request'->'test_data_sets';
    v_checks := v_checks || jsonb_build_object('set_deleted_by_this_page_shown', jsonb_array_length(v_sets) = 4
      and v_sets->2->>'run_id' = v_r2::text and v_sets->2->'left_after_stop' = 'true'::jsonb);
    update public.switchboard_run_requests
       set kept_test_records = (select jsonb_agg(e || jsonb_build_object('deleted_by', gen_random_uuid()::text) order by n)
                                  from jsonb_array_elements(kept_test_records) with ordinality x(e, n))
     where id = v_pre;
    v_p := public.switchboard_run_preview(v_tok);
    v_checks := v_checks || jsonb_build_object('all_deleted_by_others_empty_list', v_p->'request'->'test_data_sets' = '[]'::jsonb);

    -- ---- 3. a pre-check's preview: no test_data_sets, its kept_test_records as before ----
    v_tok := substring(public.switchboard_issue_run_link(v_pre2)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tok);
    v_checks := v_checks || jsonb_build_object('precheck_has_no_sets', not (v_p->'request' ? 'test_data_sets')
      and jsonb_array_length(v_p->'request'->'kept_test_records') = 1);

    -- ---- 4. conformance ----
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
