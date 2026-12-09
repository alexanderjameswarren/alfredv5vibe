-- sb3_runpages-w4p 2.rp1 s21b, M2a: the rehearsal block, contract section 5 revision 22 (migration 274,
-- supabase/migrations/274_rehearsal_shape.sql, numbered at s22b). Acting as Alex (auth.uid() from the JWT claims).
-- Covers, on switchboard_run_request_shape_problem, each case accepted (null) or refused in runContract.js's words:
--   k. rehearsal {setup?, test_records, expect}, nothing else;
--   s. setup: 1 to 10 steps, each {insert: {object, file, sha256}}; file a bare file name (no slash, backslash or ..);
--      sha256 64 lower-case hex;
--   c. set-up refused on a logic run, and with keep_test_records; each alone is accepted;
--   t. test_records a list [{object, soql}], one entry per object (case ignored), no other keys; the single string
--      refused; each soql a SELECT that includes Id (outside a subquery), FROM that entry's object, the first bad entry
--      named by its index; an entry for the operation's object and every set-up step's object; the key field in the
--      operation object's SELECT only;
--   e. expect as before, and Q58: each key value once across pick and skip together (a number and its text alike);
--   q. the queue refuses the old string in the same words and queues a list with a set-up;
--   the comment, the grants (anon nothing) and conformance.
-- Everything is undone. Run after the migration is applied, with --test.
-- Result: one row, with all_passed, failed and checks.
-- supabase/tests/sb3_runpages-w4p/8_rehearsal_shape_test.sql

do $$
declare
  c_alex  constant uuid := '26f0707f-b586-4a3e-841c-8c313d6ab1e5';
  c_sha   constant text := repeat('ab', 32);
  c_pre   constant jsonb := $j${"page": "precheck", "project_code": "w4p-m2a-test", "run_tag": "w4p-m2a-test-s1-ab12", "headline": "TEST: rehearsal shape", "simulation": true,
    "problem": {"label": "P1", "sentence": "A test."}, "side_effects": "None, a test.",
    "orgs": [{"alias": "test-w4p-prod", "org_type": "production", "role": "target"}, {"alias": "test-w4p-sb", "org_type": "sandbox", "role": "rehearsal"}],
    "operation": {"kind": "update", "object": "Gift__c", "values": {"one": {"fields": {"Campaign__c": "Spring"}}}},
    "selected_by": {"kind": "soql", "text": "Open gifts.", "where": "Status__c = 'Open'"},
    "counts": {"expected": 45, "total": 45},
    "rehearsal": {"test_records": [{"object": "Gift__c", "soql": "SELECT Id, Name FROM Gift__c WHERE Name LIKE 'TEST-%'"}], "expect": {"key_field": "Name", "pick": ["TEST-1"], "skip": ["TEST-2"]}},
    "steps": [{"code": "count_filter"}, {"code": "login_can_change"}, {"code": "list_automation"}, {"code": "save_backup"},
              {"code": "create_test"}, {"code": "rehearse_operation"}, {"code": "rehearse_undo"}, {"code": "delete_test"}]}$j$;
  c_logic constant jsonb := $j${"page": "precheck", "project_code": "w4p-m2a-test", "run_tag": "w4p-m2a-test-s2-ab12", "headline": "TEST: rehearsal shape logic", "simulation": true,
    "problem": {"label": "P2", "sentence": "A test."}, "side_effects": "None, a test.",
    "orgs": [{"alias": "test-w4p-prod", "org_type": "production", "role": "target"}, {"alias": "test-w4p-sb", "org_type": "sandbox", "role": "rehearsal"}],
    "operation": {"kind": "logic", "object": "Gift__c", "object_label": "Gift",
      "writes": [{"object": "Gift__c", "operation": "update", "fields": ["Stage__c"]}],
      "class": {"name": "GiftFixBatch", "test_class": "GiftFixBatchTest", "files": ["force-app/main/default/classes/GiftFixBatch.cls"], "commit": "4f9c2ab", "input": "ids"}},
    "selected_by": {"kind": "ids", "text": "The two gifts diagnosis listed.", "ids": ["a0B000000000001", "a0B000000000002AAA"]},
    "counts": {"expected": 2}, "batch_size": {"size": 1, "why": "One at a time."},
    "rehearsal": {"test_records": [{"object": "Gift__c", "soql": "SELECT Id, Name FROM Gift__c WHERE Name LIKE 'TEST-%'"}], "expect": {"key_field": "Name", "pick": ["TEST-1"], "skip": []}},
    "steps": [{"code": "count_filter"}, {"code": "login_can_change"}, {"code": "create_test"}, {"code": "rehearse_operation"}, {"code": "delete_test"}]}$j$;
  c_list  constant text := 'Fix rehearsal.test_records: a list of {object, soql}, one entry per object, no object twice.';
  c_setup constant text := 'Fix rehearsal.setup: 1 to 10 steps, each {insert: {object, file, sha256}}: file a bare file name (no folder), sha256 64 lower-case hex.';
  c_key   constant text := 'Fix rehearsal.test_records: the Gift__c entry''s SELECT must include the key field Name.';
  c_q58   constant text := 'Fix rehearsal.expect: each key value once, across pick and skip together.';
  v_gift  jsonb := jsonb_build_object('object', 'Gift__c', 'soql', 'SELECT Id, Name FROM Gift__c WHERE Name LIKE ''TEST-%''');
  v_acct  jsonb := jsonb_build_object('object', 'Account', 'soql', 'SELECT Id FROM Account WHERE Name LIKE ''TEST-%''');
  v_two   jsonb;
  v_cases jsonb;
  v_case  jsonb;
  v_base  jsonb;
  v_req   jsonb;
  v_got   text;
  v_checks jsonb := '{}'::jsonb;
  v_result jsonb;
  v_reply jsonb;
  v_state text;
  v_msg   text;
begin
  begin
    perform set_config('request.jwt.claim.sub', c_alex::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_alex, 'role', 'authenticated')::text, true);
    -- Donors then gifts: the set-up most cases start from.
    v_two := jsonb_build_object('setup', jsonb_build_array(
        jsonb_build_object('insert', jsonb_build_object('object', 'Account', 'file', 'test-donors.csv', 'sha256', c_sha)),
        jsonb_build_object('insert', jsonb_build_object('object', 'Gift__c', 'file', 'test-gifts.csv', 'sha256', c_sha))),
      'test_records', jsonb_build_array(v_gift, v_acct));

    -- Each case: its base request, the rehearsal keys it sets (merged into the base's rehearsal), any top-level keys it
    -- sets, and the refusal it expects (none: accepted).
    v_cases := jsonb_build_array(
      -- ---- accepted ----
      jsonb_build_object('k', 'a1_list_one_entry', 'base', 'pre'),
      jsonb_build_object('k', 'a2_setup_two_objects_key_on_own_only', 'base', 'pre', 'reh', v_two),
      jsonb_build_object('k', 'a3_object_case_ignored', 'base', 'pre', 'reh', jsonb_build_object('test_records', jsonb_build_array(
        jsonb_build_object('object', 'gift__C', 'soql', 'SELECT Id, Name FROM GIFT__c')))),
      jsonb_build_object('k', 'a4_subquery_and_white_space', 'base', 'pre', 'reh', jsonb_build_object('test_records', jsonb_build_array(
        jsonb_build_object('object', 'Gift__c', 'soql', E'select\n  ID ,\tname, (SELECT Id FROM Allocations__r WHERE (A__c = 1))\nfrom   Gift__c\nwhere Name LIKE ''TEST-%''')))),
      jsonb_build_object('k', 'a5_numbers_distinct', 'base', 'pre', 'reh', '{"expect": {"key_field": "Name", "pick": [1], "skip": [2, "3"]}}'::jsonb),
      jsonb_build_object('k', 'a6_setup_10_steps', 'base', 'pre', 'reh', jsonb_build_object(
        'setup', (select jsonb_agg(jsonb_build_object('insert', jsonb_build_object('object', 'Gift__c', 'file', 'g' || g || '.csv', 'sha256', c_sha))) from generate_series(1, 10) g))),
      jsonb_build_object('k', 'a7_logic_without_setup', 'base', 'logic'),
      jsonb_build_object('k', 'a8_keep_without_setup', 'base', 'pre', 'top', '{"keep_test_records": true}'::jsonb),
      jsonb_build_object('k', 'a9_file_name_with_dots', 'base', 'pre', 'reh', jsonb_build_object('setup', jsonb_build_array(
        jsonb_build_object('insert', jsonb_build_object('object', 'Gift__c', 'file', 'test.gifts.v2.csv', 'sha256', c_sha))))),
      -- ---- k. the block's keys ----
      jsonb_build_object('k', 'rk_other_key', 'base', 'pre', 'reh', '{"cleanup": true}'::jsonb,
        'want', 'Fix rehearsal: {setup?, test_records, expect}, nothing else.'),
      jsonb_build_object('k', 'rk_not_an_object', 'base', 'pre', 'top', '{"rehearsal": []}'::jsonb,
        'want', 'Fix rehearsal: {setup?, test_records, expect}, nothing else.'),
      -- ---- s. set-up ----
      jsonb_build_object('k', 'rs_zero_steps', 'base', 'pre', 'reh', '{"setup": []}'::jsonb, 'want', c_setup),
      jsonb_build_object('k', 'rs_11_steps', 'base', 'pre', 'reh', jsonb_build_object(
        'setup', (select jsonb_agg(jsonb_build_object('insert', jsonb_build_object('object', 'Gift__c', 'file', 'g.csv', 'sha256', c_sha))) from generate_series(1, 11))),
        'want', c_setup),
      jsonb_build_object('k', 'rs_file_slash', 'base', 'pre', 'reh', jsonb_build_object('setup', jsonb_build_array(
        jsonb_build_object('insert', jsonb_build_object('object', 'Gift__c', 'file', 'data-ops/w4p/g.csv', 'sha256', c_sha)))), 'want', c_setup),
      jsonb_build_object('k', 'rs_file_backslash', 'base', 'pre', 'reh', jsonb_build_object('setup', jsonb_build_array(
        jsonb_build_object('insert', jsonb_build_object('object', 'Gift__c', 'file', E'data\\g.csv', 'sha256', c_sha)))), 'want', c_setup),
      jsonb_build_object('k', 'rs_file_dot_dot', 'base', 'pre', 'reh', jsonb_build_object('setup', jsonb_build_array(
        jsonb_build_object('insert', jsonb_build_object('object', 'Gift__c', 'file', '..g.csv', 'sha256', c_sha)))), 'want', c_setup),
      jsonb_build_object('k', 'rs_file_blank', 'base', 'pre', 'reh', jsonb_build_object('setup', jsonb_build_array(
        jsonb_build_object('insert', jsonb_build_object('object', 'Gift__c', 'file', ' ', 'sha256', c_sha)))), 'want', c_setup),
      jsonb_build_object('k', 'rs_sha_upper_case', 'base', 'pre', 'reh', jsonb_build_object('setup', jsonb_build_array(
        jsonb_build_object('insert', jsonb_build_object('object', 'Gift__c', 'file', 'g.csv', 'sha256', upper(c_sha))))), 'want', c_setup),
      jsonb_build_object('k', 'rs_extra_key', 'base', 'pre', 'reh', jsonb_build_object('setup', jsonb_build_array(
        jsonb_build_object('insert', jsonb_build_object('object', 'Gift__c', 'file', 'g.csv', 'sha256', c_sha, 'rows', 3)))), 'want', c_setup),
      jsonb_build_object('k', 'rs_not_an_insert', 'base', 'pre', 'reh', jsonb_build_object('setup', jsonb_build_array(
        jsonb_build_object('update', jsonb_build_object('object', 'Gift__c', 'file', 'g.csv', 'sha256', c_sha)))), 'want', c_setup),
      -- ---- c. refused together ----
      jsonb_build_object('k', 'rc_setup_on_logic', 'base', 'logic', 'reh', jsonb_build_object('setup', jsonb_build_array(
        jsonb_build_object('insert', jsonb_build_object('object', 'Gift__c', 'file', 'g.csv', 'sha256', c_sha)))),
        'want', 'Leave rehearsal.setup out of a logic run: set-up is not taken on a logic run yet.'),
      jsonb_build_object('k', 'rc_setup_with_keep', 'base', 'pre', 'reh', v_two, 'top', '{"keep_test_records": true}'::jsonb,
        'want', 'Leave rehearsal.setup out, or keep_test_records: set-up and kept TEST records are not taken together yet.'),
      -- ---- t. test_records ----
      jsonb_build_object('k', 'rt_single_string', 'base', 'pre', 'reh', '{"test_records": "SELECT Id, Name FROM Gift__c WHERE Name LIKE ''TEST-%''"}'::jsonb, 'want', c_list),
      jsonb_build_object('k', 'rt_empty_list', 'base', 'pre', 'reh', '{"test_records": []}'::jsonb, 'want', c_list),
      jsonb_build_object('k', 'rt_object_twice_case_ignored', 'base', 'pre', 'reh', jsonb_build_object('test_records', jsonb_build_array(v_gift,
        jsonb_build_object('object', 'GIFT__C', 'soql', 'SELECT Id FROM Gift__c'))), 'want', c_list),
      jsonb_build_object('k', 'rt_entry_extra_key', 'base', 'pre', 'reh', jsonb_build_object('test_records', jsonb_build_array(v_gift || '{"label": "x"}'::jsonb)), 'want', c_list),
      jsonb_build_object('k', 'rt_entry_object_not_api_name', 'base', 'pre', 'reh', '{"test_records": [{"object": "Gift c", "soql": "SELECT Id FROM Gift__c"}]}'::jsonb, 'want', c_list),
      jsonb_build_object('k', 'rt_entry_soql_not_text', 'base', 'pre', 'reh', '{"test_records": [{"object": "Gift__c", "soql": 1}]}'::jsonb, 'want', c_list),
      jsonb_build_object('k', 'rt_entry_no_soql', 'base', 'pre', 'reh', '{"test_records": [{"object": "Gift__c"}]}'::jsonb, 'want', c_list),
      jsonb_build_object('k', 'rt_not_a_select', 'base', 'pre', 'reh', '{"test_records": [{"object": "Gift__c", "soql": "Id, Name FROM Gift__c"}]}'::jsonb,
        'want', 'Fix rehearsal.test_records[0]: soql must be a SELECT that includes Id, FROM Gift__c.'),
      -- Review (s21b): a no-break space is not white space, here as in runContract.js.
      jsonb_build_object('k', 'rt_no_break_space', 'base', 'pre', 'reh', jsonb_build_object('test_records', jsonb_build_array(
        jsonb_build_object('object', 'Gift__c', 'soql', 'SELECT Id, Name FROM' || chr(160) || 'Gift__c'))),
        'want', 'Fix rehearsal.test_records[0]: soql must be a SELECT that includes Id, FROM Gift__c.'),
      jsonb_build_object('k', 'rt_from_another_object', 'base', 'pre', 'reh', '{"test_records": [{"object": "Gift__c", "soql": "SELECT Id, Name FROM Gift_Line__c"}]}'::jsonb,
        'want', 'Fix rehearsal.test_records[0]: soql must be a SELECT that includes Id, FROM Gift__c.'),
      jsonb_build_object('k', 'rt_no_id', 'base', 'pre', 'reh', '{"test_records": [{"object": "Gift__c", "soql": "SELECT Name, IdNumber__c FROM Gift__c"}]}'::jsonb,
        'want', 'Fix rehearsal.test_records[0]: soql must be a SELECT that includes Id, FROM Gift__c.'),
      jsonb_build_object('k', 'rt_id_only_in_subquery', 'base', 'pre', 'reh', '{"test_records": [{"object": "Gift__c", "soql": "SELECT Name, (SELECT Id FROM Allocations__r) FROM Gift__c"}]}'::jsonb,
        'want', 'Fix rehearsal.test_records[0]: soql must be a SELECT that includes Id, FROM Gift__c.'),
      jsonb_build_object('k', 'rt_from_only_in_subquery', 'base', 'pre', 'reh', '{"test_records": [{"object": "Gift__c", "soql": "SELECT Id, Name, (SELECT Id FROM Gift__c)"}]}'::jsonb,
        'want', 'Fix rehearsal.test_records[0]: soql must be a SELECT that includes Id, FROM Gift__c.'),
      jsonb_build_object('k', 'rt_second_entry_bad', 'base', 'pre', 'reh', jsonb_build_object('test_records', jsonb_build_array(v_gift,
        jsonb_build_object('object', 'Account', 'soql', 'SELECT Name FROM Account'))),
        'want', 'Fix rehearsal.test_records[1]: soql must be a SELECT that includes Id, FROM Account.'),
      jsonb_build_object('k', 'rt_no_entry_for_operation', 'base', 'pre', 'reh', jsonb_build_object('test_records', jsonb_build_array(v_acct)),
        'want', 'Add rehearsal.test_records: an entry for Gift__c; the operation''s object and every set-up step''s object need one.'),
      jsonb_build_object('k', 'rt_no_entry_for_setup_object', 'base', 'pre', 'reh', jsonb_build_object('setup', v_two->'setup', 'test_records', jsonb_build_array(v_gift)),
        'want', 'Add rehearsal.test_records: an entry for Account; the operation''s object and every set-up step''s object need one.'),
      jsonb_build_object('k', 'rt_key_field_missing', 'base', 'pre', 'reh', '{"test_records": [{"object": "Gift__c", "soql": "SELECT Id FROM Gift__c"}]}'::jsonb, 'want', c_key),
      jsonb_build_object('k', 'rt_key_field_on_another_entry_only', 'base', 'pre', 'reh', jsonb_build_object('setup', v_two->'setup', 'test_records', jsonb_build_array(
        jsonb_build_object('object', 'Gift__c', 'soql', 'SELECT Id, Amount__c FROM Gift__c'), jsonb_build_object('object', 'Account', 'soql', 'SELECT Id, Name FROM Account'))), 'want', c_key),
      jsonb_build_object('k', 'rt_key_field_in_subquery_only', 'base', 'pre', 'reh', '{"test_records": [{"object": "Gift__c", "soql": "SELECT Id, (SELECT Name FROM Allocations__r) FROM Gift__c"}]}'::jsonb, 'want', c_key),
      -- ---- e. expect and Q58 ----
      jsonb_build_object('k', 're_expect_names_none', 'base', 'pre', 'reh', '{"expect": {"key_field": "Name", "pick": [], "skip": []}}'::jsonb,
        'want', 'Fix rehearsal.expect: {key_field (an API name), pick, skip (lists of values)}, naming at least one TEST record.'),
      jsonb_build_object('k', 're_q58_across_pick_and_skip', 'base', 'pre', 'reh', '{"expect": {"key_field": "Name", "pick": ["TEST-1"], "skip": ["TEST-1"]}}'::jsonb, 'want', c_q58),
      jsonb_build_object('k', 're_q58_within_pick', 'base', 'pre', 'reh', '{"expect": {"key_field": "Name", "pick": ["TEST-1", "TEST-1"], "skip": []}}'::jsonb, 'want', c_q58),
      jsonb_build_object('k', 're_q58_number_and_its_text', 'base', 'pre', 'reh', '{"expect": {"key_field": "Name", "pick": [1], "skip": ["1"]}}'::jsonb, 'want', c_q58),
      jsonb_build_object('k', 're_q58_trailing_zero', 'base', 'pre', 'reh', '{"expect": {"key_field": "Name", "pick": [1.50], "skip": ["1.5"]}}'::jsonb, 'want', c_q58));

    for v_case in select value from jsonb_array_elements(v_cases) loop
      v_base := case v_case->>'base' when 'logic' then c_logic else c_pre end;
      v_req := v_base;
      if v_case ? 'reh' then
        v_req := jsonb_set(v_req, '{rehearsal}', (v_base->'rehearsal') || (v_case->'reh'));
      end if;
      if v_case ? 'top' then
        v_req := v_req || (v_case->'top');
      end if;
      v_got := public.switchboard_run_request_shape_problem(v_req);
      v_checks := v_checks || jsonb_build_object(v_case->>'k', v_got is not distinct from (v_case->>'want'));
      if v_got is distinct from (v_case->>'want') then
        v_checks := v_checks || jsonb_build_object((v_case->>'k') || '_got', coalesce(v_got, 'accepted'));
      end if;
    end loop;

    -- ---- q. the queue: the old string refused in the same words; a list with a set-up queued ----
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_queue_run_request(jsonb_set(c_pre, '{rehearsal,test_records}', to_jsonb('SELECT Id, Name FROM Gift__c'::text)));
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('q1_queue_refuses_the_string', coalesce(v_state = '23514'
      and v_msg = 'switchboard_queue_run_request: ' || c_list || ' No link was issued.', false));
    if v_state is distinct from '23514' then v_checks := v_checks || jsonb_build_object('q1_got', coalesce(v_msg, 'queued')); end if;
    v_state := null; v_msg := null;
    begin
      v_reply := public.switchboard_queue_run_request(jsonb_set(c_pre || '{"run_tag": "w4p-m2a-test-s3-ab12"}'::jsonb, '{rehearsal}', (c_pre->'rehearsal') || v_two));
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('q2_queue_takes_a_list_with_setup', coalesce(v_state is null and (v_reply->>'request_id') is not null, false));
    if v_state is not null then v_checks := v_checks || jsonb_build_object('q2_got', v_msg); end if;

    -- ---- the comment, the grants and conformance ----
    v_checks := v_checks || jsonb_build_object('comment_names_revision_22', coalesce(
      obj_description('public.switchboard_run_request_shape_problem(jsonb)'::regprocedure, 'pg_proc') like '%section 5 revision 22%', false));
    v_checks := v_checks || jsonb_build_object('grants', coalesce(
      has_function_privilege('authenticated', 'public.switchboard_run_request_shape_problem(jsonb)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_run_request_shape_problem(jsonb)', 'execute'), false));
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
