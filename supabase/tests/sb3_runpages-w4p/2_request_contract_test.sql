-- sb3_runpages-w4p 7b.1: the run request contract in the database (migration 270, 270_7b_request.sql, numbered at
-- s10). Acting as Alex (auth.uid() from the JWT claims). The data operation an undo names is inserted by hand: the queue
-- reads only its row.
-- Covers:
--   a. each new shape queues: soql with values.one, ids inline, ids_file, values.per_row by file, check separate,
--      rehearsal set-up, a logic run by Ids with operation.writes and batch_size (also above 50,000 records), an undo
--      naming its data operation;
--   r. each limit refuses its malformed case, 23514, in runContract's words (switchboard_queue_run_request: <words>
--      No link was issued.), an undo without undo_of.request_id among them;
--   c. a correction: a records edit may not change the WHERE; a value edit in the old shape is refused by the shape
--      check; a records_filter edit changing the WHERE is a correction;
--   k. consume's p_mode check_results (s7): refused before the logic run's outcome has its job with an id (s8), then an
--      sf_run with phase check_results that leaves the link as it was, shown by the preview as check_results; one at a
--      time, none after one has passed; a resend never takes it for the write;
--   d. consume's p_mode deploy_count (s8, contract 7): logic only; an sf_run with phase deploy_count that leaves the
--      link unused, one at a time, shown by the preview as deploy_count (run stays null); Start (Approve) refused until
--      the newest Deploy and count passed (every code check passed, its count the request's), then queued as the
--      write; none after Start;
--   g. switchboard_check_results_gone (s8): the class gone only with the class and its test both removed by a passed
--      Check results, the Id file only when deleted;
--   m. a removal page with no outcome (s8b, hub m4): refused with no Deploy and count or one that didn't deploy, queued
--      once one deployed the class, class steps only; once a removal page removed it, nothing to queue and no Deploy
--      and count or Start on the request (m6); the outcome's rule again once Start records one (m5);
--   f. retry_run's p_count (s7): no count once the stop changed records, a count other than the fresh one refused in
--      words, no count resends only a run that never started, the fresh count resends with payload.count, and once
--      only; check_results refused on a data operation that is not a logic run;
--   w. switchboard_where_own_clause on quoted strings, subqueries and ORDER BY across lines;
--   the comments, the grants (authenticated executes, anon doesn't) and conformance.
-- Everything is undone. Run after the migration is applied, with --test.
-- Result: one row, with all_passed, failed and checks.
-- supabase/tests/sb3_runpages-w4p/2_request_contract_test.sql

do $$
declare
  c_alex  constant uuid := '26f0707f-b586-4a3e-841c-8c313d6ab1e5';
  c_sha   constant text := repeat('ab', 32);
  c_pre   constant jsonb := $j${"page": "precheck", "project_code": "w4p-7b-test", "run_tag": "w4p-7b-test-s1-ab12", "headline": "TEST: 7b request", "simulation": true,
    "problem": {"label": "P1", "sentence": "A test."}, "side_effects": "None, a test.",
    "orgs": [{"alias": "test-w4p-prod", "org_type": "production", "role": "target"}, {"alias": "test-w4p-sb", "org_type": "sandbox", "role": "rehearsal"}],
    "operation": {"kind": "update", "object": "Gift__c", "values": {"one": {"fields": {"Campaign__c": "Spring", "EndDate": null}}}},
    "selected_by": {"kind": "soql", "text": "Open gifts.", "where": "Status__c = 'Open' OR (Account.Type = 'Donor' AND Id NOT IN (SELECT Gift__c FROM Allocation__c LIMIT 5))"},
    "counts": {"expected": 45, "total": 45},
    "rehearsal": {"test_records": "SELECT Id FROM Gift__c WHERE Name LIKE 'TEST-%'", "expect": {"key_field": "Name", "pick": ["TEST-1"], "skip": ["TEST-2"]}},
    "steps": [{"code": "count_filter"}, {"code": "login_can_change"}, {"code": "list_automation"}, {"code": "save_backup"},
              {"code": "create_test"}, {"code": "rehearse_operation"}, {"code": "rehearse_undo"}, {"code": "delete_test"}]}$j$;
  c_logic constant jsonb := $j${"page": "precheck", "project_code": "w4p-7b-test", "run_tag": "w4p-7b-test-s2-ab12", "headline": "TEST: 7b logic", "simulation": true,
    "problem": {"label": "P2", "sentence": "A test."}, "side_effects": "None, a test.",
    "orgs": [{"alias": "test-w4p-prod", "org_type": "production", "role": "target"}, {"alias": "test-w4p-sb", "org_type": "sandbox", "role": "rehearsal"}],
    "operation": {"kind": "logic", "object": "Gift__c", "object_label": "Gift",
      "writes": [{"object": "Gift__c", "operation": "update", "fields": ["Stage__c"]}, {"object": "Task", "operation": "insert", "fields": ["Subject"]}, {"object": "Allocation__c", "operation": "delete"}],
      "class": {"name": "GiftFixBatch", "test_class": "GiftFixBatchTest", "files": ["force-app/main/default/classes/GiftFixBatch.cls"], "commit": "4f9c2ab", "input": "ids"}},
    "selected_by": {"kind": "ids", "text": "The two gifts diagnosis listed.", "ids": ["a0B000000000001", "a0B000000000002AAA"]},
    "counts": {"expected": 2}, "batch_size": {"size": 1, "why": "One at a time: the trigger reprocesses each."},
    "temp_code": {"delete_after": true, "from": "client", "removal_test": "GiftTriggerHandlerTest"},
    "predicted": {"test_records": [{"label": "TEST 1", "before": {"Stage__c": "Pledged"}, "after": {"Stage__c": "Received"}}], "counts": {"before": 2, "goal": 2, "knock_on": 0}},
    "undo": {"level": "backup_only", "cannot_undo": ["The tasks it inserts stay."]},
    "rehearsal": {"test_records": "SELECT Id FROM Gift__c WHERE Name LIKE 'TEST-%'", "expect": {"key_field": "Name", "pick": ["TEST-1"], "skip": []}},
    "steps": [{"code": "count_filter"}, {"code": "login_can_change"}, {"code": "list_automation"}, {"code": "save_backup"}, {"code": "confirm_sandbox_code"},
              {"code": "run_sandbox_tests"}, {"code": "create_test"}, {"code": "rehearse_operation"}, {"code": "check_predicted"},
              {"code": "rehearse_remove"}, {"code": "delete_test"}]}$j$;
  c_undo  constant jsonb := $j${"page": "undo", "project_code": "w4p-7b-test", "run_tag": "w4p-7b-test-s4-ab12", "headline": "TEST: 7b undo", "simulation": true,
    "problem": {"label": "P1", "sentence": "A test."}, "side_effects": "None, a test.",
    "orgs": [{"alias": "test-w4p-sb", "org_type": "sandbox", "role": "target"}],
    "operation": {"kind": "update", "object": "Gift__c"}, "selected_by": {"kind": "ids", "text": "The records the run changed."},
    "counts": {"undo_up_to": 3}, "undo_of": {"run_tag": "w4p-7b-test-s3-ab12", "stopped": false}, "steps": [{"code": "skip_edited"}, {"code": "write"}]}$j$;
  v_cases  jsonb;
  v_case   jsonb;
  v_base   jsonb;
  v_req    jsonb;
  v_want   text;
  v_checks jsonb := '{}'::jsonb;
  v_result jsonb;
  v_dataop uuid;
  v_pre_id uuid;
  v_reply  jsonb;
  v_state  text;
  v_msg    text;
  v_ok     boolean;
  -- k and f: the desktop answer, a fingerprint, and the hand-made requests, links, actions and runs.
  c_desk   constant jsonb := '{"answer": "running", "panel": true, "helper": true}';
  v_fp     text;
  v_lg     uuid;
  v_lg_link uuid;
  v_lg_act uuid;
  v_lg_run uuid;
  v_ck_act uuid;
  v_up     uuid;
  v_up_link uuid;
  v_up_act uuid;
  v_up_run uuid;
  -- d and g: the Deploy and count request, its code review, link, actions and runs.
  v_dc     uuid;
  v_dc_cr  uuid;
  v_dc_link uuid;
  v_dc_act uuid;
  v_dc_run uuid;
  v_st_act uuid;
  v_gk_act uuid;
  v_gk_run uuid;
  -- m (s8b, hub m4): a logic request Deploy and count deployed, with no outcome, and its removal page.
  v_m      uuid;
  v_m_link uuid;
  v_m_act  uuid;
  v_m_run  uuid;
  -- s10c: the removal page's own link, action and finished run, for its recorded outcome (254's outcome_whole).
  v_rm_link uuid;
  v_rm_act uuid;
  v_rm_run uuid;
  v_rmv    jsonb;
begin
  begin
    perform set_config('request.jwt.claim.sub', c_alex::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_alex, 'role', 'authenticated')::text, true);
    insert into public.switchboard_run_requests (user_id, project_code, page, base_page, simulation, pretend, request, evidence, total_count)
    values (c_alex, 'w4p-7b-test', 'dataop', 'dataop', true, false, '{"operation": {"kind": "update", "object": "Gift__c"}, "run_tag": "w4p-7b-test-s3-ab12"}'::jsonb, '[]'::jsonb, 3)
    returning id into v_dataop;

    -- Each case: its base request, the keys it sets (top level, merged), the keys it drops, and the refusal it expects
    -- in runContract's words (none: it queues).
    v_cases := jsonb_build_array(
      -- ---- a. accepted ----
      jsonb_build_object('k', 'a1_soql_values_one', 'base', 'pre'),
      jsonb_build_object('k', 'a2_ids_inline', 'base', 'pre', 'set', $j${"selected_by": {"kind": "ids", "text": "t", "ids": ["a0B000000000001", "a0B000000000002AAA"]}}$j$::jsonb),
      jsonb_build_object('k', 'a3_ids_file', 'base', 'pre', 'set', jsonb_build_object('selected_by', jsonb_build_object('kind', 'ids', 'text', 't',
        'ids_file', jsonb_build_object('path', 'C:/runs/ids.csv', 'sha256', c_sha, 'count', 128000)))),
      jsonb_build_object('k', 'a4_per_row_by_file', 'base', 'pre', 'set', jsonb_build_object('selected_by', '{"kind": "file", "text": "40 rows."}'::jsonb,
        'operation', jsonb_build_object('kind', 'update', 'object', 'actblue__Data__c', 'values', jsonb_build_object('per_row',
          jsonb_build_object('file', 'rows.csv', 'columns', '["Id", "actblue__opportunityid__c"]'::jsonb, 'sha256', c_sha))))),
      jsonb_build_object('k', 'a5_check_separate', 'base', 'pre', 'set', $j${"check": {"mode": "separate", "query": "SELECT Id, Status__c FROM actblue__Data__c", "reason": "The trigger sets the status."}}$j$::jsonb),
      jsonb_build_object('k', 'a6_rehearsal_setup', 'base', 'pre', 'set', jsonb_build_object('rehearsal', (c_pre->'rehearsal') || jsonb_build_object('setup',
        jsonb_build_array(jsonb_build_object('insert', jsonb_build_object('object', 'actblue__Data__c', 'file', 'fake.csv', 'sha256', c_sha)))))),
      jsonb_build_object('k', 'a7_logic_ids_writes_batch', 'base', 'logic'),
      jsonb_build_object('k', 'a8_logic_ids_above_50000', 'base', 'logic', 'set', '{"counts": {"expected": 60001}}'::jsonb),
      jsonb_build_object('k', 'a9_undo_names_its_request', 'base', 'undo', 'set', jsonb_build_object('undo_of',
        jsonb_build_object('run_tag', 'w4p-7b-test-s3-ab12', 'stopped', false, 'request_id', v_dataop))),
      -- ---- r. refused ----
      jsonb_build_object('k', 'r_filter_gone', 'base', 'pre', 'set', '{"selected_by": {"kind": "filter", "text": "t"}}'::jsonb,
        'want', 'Fix selected_by.kind: the structured filter is gone; select by soql (selected_by.where), ids or file.'),
      jsonb_build_object('k', 'r_where_own_select', 'base', 'pre', 'set', $j${"selected_by": {"kind": "soql", "text": "t", "where": "SELECT Id FROM Gift__c WHERE A__c = 1"}}$j$::jsonb,
        'want', 'Fix selected_by.where: no SELECT, FROM, LIMIT or ORDER BY of its own (it has SELECT); the code adds them.'),
      jsonb_build_object('k', 'r_where_own_order_by', 'base', 'pre', 'set', $j${"selected_by": {"kind": "soql", "text": "t", "where": "A__c = 'x' order\n by Id"}}$j$::jsonb,
        'want', 'Fix selected_by.where: no SELECT, FROM, LIMIT or ORDER BY of its own (it has ORDER BY); the code adds them.'),
      jsonb_build_object('k', 'r_where_90001', 'base', 'pre', 'set', jsonb_build_object('selected_by', jsonb_build_object('kind', 'soql', 'text', 't', 'where', repeat('a', 90001))),
        'want', 'Fix selected_by.where: at most 90,000 characters (it has 90,001).'),
      jsonb_build_object('k', 'r_sandbox_text', 'base', 'pre', 'set', jsonb_build_object('selected_by', (c_pre->'selected_by') || '{"sandbox_text": "s"}'::jsonb),
        'want', 'Leave selected_by.sandbox_text out: the rehearsal finds its TEST records by rehearsal.test_records.'),
      jsonb_build_object('k', 'r_ids_and_ids_file', 'base', 'pre', 'set', jsonb_build_object('selected_by', jsonb_build_object('kind', 'ids', 'text', 't', 'ids', '["a0B000000000001"]'::jsonb,
        'ids_file', jsonb_build_object('path', 'p', 'sha256', c_sha, 'count', 1))),
        'want', 'Add selected_by.ids or selected_by.ids_file: the Ids, inline (up to 10,000) or in a file, not both.'),
      jsonb_build_object('k', 'r_ids_bad_id', 'base', 'pre', 'set', '{"selected_by": {"kind": "ids", "text": "t", "ids": ["a0B000000000001", "a0B00000000000"]}}'::jsonb,
        'want', 'Fix selected_by.ids[1]: a 15 or 18 character Salesforce Id.'),
      jsonb_build_object('k', 'r_ids_twice', 'base', 'pre', 'set', '{"selected_by": {"kind": "ids", "text": "t", "ids": ["a0B000000000001", "a0B000000000001"]}}'::jsonb,
        'want', 'Fix selected_by.ids: an Id is listed twice.'),
      jsonb_build_object('k', 'r_ids_10001', 'base', 'pre', 'set', jsonb_build_object('selected_by', jsonb_build_object('kind', 'ids', 'text', 't',
        'ids', (select jsonb_agg('a0B' || lpad(g::text, 12, '0')) from generate_series(1, 10001) g))),
        'want', 'Fix selected_by.ids: a list of 1 to 10,000 Salesforce Ids; more go in ids_file.'),
      jsonb_build_object('k', 'r_ids_file_count_0', 'base', 'pre', 'set', jsonb_build_object('selected_by', jsonb_build_object('kind', 'ids', 'text', 't',
        'ids_file', jsonb_build_object('path', 'p', 'sha256', c_sha, 'count', 0))),
        'want', 'Fix selected_by.ids_file: {path, sha256, count}: the file on the PC, its SHA-256 (64 lower-case hex) and its Id count, a whole number of 1 or more.'),
      jsonb_build_object('k', 'r_field_value_gone', 'base', 'pre', 'set', jsonb_build_object('operation', (c_pre->'operation') || '{"field": "Campaign__c", "value": "Spring"}'::jsonb),
        'want', 'Leave operation.field and operation.value out: an update''s values are operation.values.'),
      jsonb_build_object('k', 'r_values_missing', 'base', 'pre', 'set', '{"operation": {"kind": "update", "object": "Gift__c"}}'::jsonb,
        'want', 'Add operation.values: one {fields} or per_row {file, columns, sha256}.'),
      jsonb_build_object('k', 'r_values_one_101', 'base', 'pre', 'set', jsonb_build_object('operation', jsonb_build_object('kind', 'update', 'object', 'Gift__c',
        'values', jsonb_build_object('one', jsonb_build_object('fields', (select jsonb_object_agg('F' || g || '__c', g) from generate_series(1, 101) g))))),
        'want', 'Fix operation.values.one: {fields: {Field: value}}, 1 to 100 fields, each an API name with text, a number, true, false or null (null blanks it).'),
      jsonb_build_object('k', 'r_per_row_id_not_first', 'base', 'pre', 'set', jsonb_build_object('selected_by', '{"kind": "file", "text": "rows"}'::jsonb,
        'operation', jsonb_build_object('kind', 'update', 'object', 'Gift__c', 'values', jsonb_build_object('per_row',
          jsonb_build_object('file', 'rows.csv', 'columns', '["A__c", "Id"]'::jsonb, 'sha256', c_sha)))),
        'want', 'Fix operation.values.per_row: {file, columns, sha256}: the file on the PC, columns Id first then 1 to 99 fields (API names, none twice), and its SHA-256 (64 lower-case hex).'),
      jsonb_build_object('k', 'r_per_row_not_by_file', 'base', 'pre', 'set', jsonb_build_object('operation', jsonb_build_object('kind', 'update', 'object', 'Gift__c',
        'values', jsonb_build_object('per_row', jsonb_build_object('file', 'rows.csv', 'columns', '["Id", "A__c"]'::jsonb, 'sha256', c_sha)))),
        'want', 'Fix selected_by.kind: values.per_row selects by its file''s Ids, so use kind file.'),
      jsonb_build_object('k', 'r_values_on_insert', 'base', 'pre', 'set', '{"operation": {"kind": "insert", "object": "Gift__c", "values": {"one": {"fields": {"A__c": 1}}}}}'::jsonb,
        'want', 'Leave operation.values out: only an update has values.'),
      jsonb_build_object('k', 'r_batch_size_not_logic', 'base', 'pre', 'set', '{"batch_size": {"size": 1, "why": "w"}}'::jsonb,
        'want', 'Leave batch_size out: only a logic run has a batch size.'),
      jsonb_build_object('k', 'r_check_malformed', 'base', 'pre', 'set', '{"check": {"mode": "separate", "query": "Id = 1", "reason": "r"}}'::jsonb,
        'want', 'Fix check: {mode: read_back}, or {mode: separate, query (a SELECT of at most 20,000 characters), reason (1 to 300 characters)}.'),
      jsonb_build_object('k', 'r_rehearsal_missing', 'base', 'pre', 'drop', '["rehearsal"]'::jsonb,
        'want', 'Add rehearsal: {test_records, expect}, how the rehearsal finds its TEST records and which the selection must pick.'),
      jsonb_build_object('k', 'r_expect_names_none', 'base', 'pre', 'set', jsonb_build_object('rehearsal', (c_pre->'rehearsal') || '{"expect": {"key_field": "Name", "pick": [], "skip": []}}'::jsonb),
        'want', 'Fix rehearsal.expect: {key_field (an API name), pick, skip (lists of values)}, naming at least one TEST record.'),
      jsonb_build_object('k', 'r_setup_11', 'base', 'pre', 'set', jsonb_build_object('rehearsal', (c_pre->'rehearsal') || jsonb_build_object('setup',
        (select jsonb_agg(jsonb_build_object('insert', jsonb_build_object('object', 'A__c', 'file', 'f.csv', 'sha256', c_sha))) from generate_series(1, 11)))),
        'want', 'Fix rehearsal.setup: 1 to 10 steps, each {insert: {object, file, sha256}} (sha256 64 lower-case hex).'),
      jsonb_build_object('k', 'r_logic_no_batch_size', 'base', 'logic', 'drop', '["batch_size"]'::jsonb,
        'want', 'Add batch_size: {size, why}, the batch scope 1 to 200 and diagnosis''s reason.'),
      jsonb_build_object('k', 'r_logic_batch_size_201', 'base', 'logic', 'set', '{"batch_size": {"size": 201, "why": "w"}}'::jsonb,
        'want', 'Fix batch_size: {size (a whole number 1 to 200), why (1 to 300 characters)}, nothing else.'),
      jsonb_build_object('k', 'r_logic_by_file', 'base', 'logic', 'set', '{"selected_by": {"kind": "file", "text": "t"}}'::jsonb,
        'want', 'Fix selected_by.kind: a logic run selects by soql or ids, never a file.'),
      jsonb_build_object('k', 'r_logic_ids_with_search', 'base', 'logic', 'set', jsonb_build_object('operation', jsonb_set(c_logic->'operation', '{class,input}', '"search"'::jsonb)),
        'want', 'Fix selected_by.kind: with operation.class.input search the class finds its records by its own query, so select by soql.'),
      jsonb_build_object('k', 'r_writes_21', 'base', 'logic', 'set', jsonb_build_object('operation', jsonb_set(c_logic->'operation', '{writes}',
        (select jsonb_agg(jsonb_build_object('object', 'O' || g || '__c', 'operation', 'update', 'fields', '["A__c"]'::jsonb)) from generate_series(1, 21) g))),
        'want', 'Add operation.writes: [{object, operation, fields}], 1 to 20 entries, every object, operation and field the class writes.'),
      jsonb_build_object('k', 'r_writes_delete_with_fields', 'base', 'logic', 'set', jsonb_build_object('operation', jsonb_set(c_logic->'operation', '{writes,2}',
        '{"object": "Allocation__c", "operation": "delete", "fields": ["A__c"]}'::jsonb)),
        'want', 'Fix operation.writes[2]: {object (an API name), operation insert, update or delete, fields (1 to 100 API names, none twice; none for a delete)}, nothing else.'),
      jsonb_build_object('k', 'r_writes_named_twice', 'base', 'logic', 'set', jsonb_build_object('operation', jsonb_set(c_logic->'operation', '{writes,1}',
        '{"object": "Gift__c", "operation": "update", "fields": ["Amount__c"]}'::jsonb)),
        'want', 'Fix operation.writes: Gift__c update is named twice.'),
      jsonb_build_object('k', 'r_logic_fields_gone', 'base', 'logic', 'set', jsonb_build_object('operation', (c_logic->'operation') || '{"fields": ["Stage__c"]}'::jsonb),
        'want', 'Leave operation.fields out of a logic run: the class does the write, on what operation.writes declares.'),
      jsonb_build_object('k', 'r_undo_without_request_id', 'base', 'undo',
        'want', 'Add undo_of.request_id: the data operation request this undoes, a lower-case uuid; every undo names it.'),
      jsonb_build_object('k', 'r_undo_without_undo_of', 'base', 'undo', 'drop', '["undo_of"]'::jsonb,
        'want', 'Add undo_of.request_id: the data operation request this undoes, a lower-case uuid; every undo names it.'),
      jsonb_build_object('k', 'r_no_selection', 'base', 'pre', 'drop', '["selected_by"]'::jsonb,
        'want', 'Add selected_by: kind soql, ids or file, and its text.')
    );

    for v_case in select value from jsonb_array_elements(v_cases) loop
      v_base := case v_case->>'base' when 'logic' then c_logic when 'undo' then c_undo else c_pre end;
      v_req := v_base || coalesce(v_case->'set', '{}'::jsonb);
      v_req := v_req - coalesce((select array_agg(x) from jsonb_array_elements_text(v_case->'drop') x), '{}'::text[]);
      v_want := case when v_case ? 'want' then 'switchboard_queue_run_request: ' || (v_case->>'want') || ' No link was issued.' end;
      v_state := null; v_msg := null; v_reply := null;
      begin
        v_reply := public.switchboard_queue_run_request(v_req);
      exception when others then v_state := sqlstate; v_msg := sqlerrm;
      end;
      v_ok := case when v_want is null then v_state is null and exists (select 1 from public.switchboard_run_requests r where r.id = (v_reply->>'request_id')::uuid)
                   else v_state = '23514' and v_msg = v_want end;
      v_checks := v_checks || jsonb_build_object(v_case->>'k', coalesce(v_ok, false));
      if not coalesce(v_ok, false) then
        v_checks := v_checks || jsonb_build_object((v_case->>'k') || '_got', coalesce(v_msg, 'queued'));
      end if;
      if v_case->>'k' = 'a1_soql_values_one' then v_pre_id := (v_reply->>'request_id')::uuid; end if;
    end loop;

    -- ---- c. corrections of the queued pre-check (a1) ----
    -- c1. A records edit may not change the WHERE: that is records_filter, which reruns the pre-check in full.
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_correct_run_request(v_pre_id, 'records',
        c_pre || jsonb_build_object('selected_by', (c_pre->'selected_by') || '{"where": "Status__c = ''Closed''"}'::jsonb),
        '{"reason": "Diagnosis narrowed it.", "items": [{"what": "where", "old": "a", "new": "b"}]}'::jsonb);
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('c1_records_edit_keeps_where', coalesce(v_state = '23514' and v_msg like '%it also changed selected_by.where%', false));
    if v_msg is null or v_msg not like '%it also changed selected_by.where%' then v_checks := v_checks || jsonb_build_object('c1_got', coalesce(v_msg, 'corrected')); end if;
    -- c2. A value edit in the old shape is refused by the shape check, on the base page.
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_correct_run_request(v_pre_id, 'value',
        c_pre || jsonb_build_object('operation', (c_pre->'operation') || '{"field": "Campaign__c", "value": "Summer"}'::jsonb),
        '{"reason": "Wrong value.", "items": [{"what": "value", "old": "Spring", "new": "Summer"}]}'::jsonb);
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('c2_correct_checks_shape', coalesce(v_state = '23514'
      and v_msg = 'switchboard_correct_run_request: Leave operation.field and operation.value out: an update''s values are operation.values. No link was issued.', false));
    if v_state is distinct from '23514' then v_checks := v_checks || jsonb_build_object('c2_got', coalesce(v_msg, 'corrected')); end if;
    -- c3. A records_filter edit changing the WHERE is a correction: version 2, on its correction page.
    v_state := null; v_msg := null; v_reply := null;
    begin
      v_reply := public.switchboard_correct_run_request(v_pre_id, 'records_filter',
        c_pre || jsonb_build_object('selected_by', (c_pre->'selected_by') || '{"where": "Status__c = ''Closed''"}'::jsonb,
                                    'counts', '{"expected": 40, "total": 40}'::jsonb),
        '{"reason": "Diagnosis narrowed it.", "items": [{"what": "where", "old": "a", "new": "b"}]}'::jsonb);
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('c3_records_filter_corrects', coalesce(v_state is null and (v_reply->>'version') = '2'
      and exists (select 1 from public.switchboard_run_requests r where r.id = v_pre_id and r.page = 'correction'
                    and (r.request->'selected_by'->>'where') = 'Status__c = ''Closed'''), false));
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('c3_got', v_msg); end if;
    -- c4. A value edit may not add a field, not even one it blanks (null): that is a field edit, which reruns the backup.
    v_req := c_pre || jsonb_build_object('selected_by', (c_pre->'selected_by') || '{"where": "Status__c = ''Closed''"}'::jsonb,
                                         'counts', '{"expected": 40, "total": 40}'::jsonb);
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_correct_run_request(v_pre_id, 'value',
        jsonb_set(v_req, '{operation,values,one,fields,Other__c}', 'null'::jsonb),
        '{"reason": "Blank it too.", "items": [{"what": "value", "old": "-", "new": "Other__c blank"}]}'::jsonb);
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('c4_value_edit_adds_no_field', coalesce(v_state = '23514' and v_msg like '%a value correction changes only%', false));
    if v_msg is null or v_msg not like '%a value correction changes only%' then v_checks := v_checks || jsonb_build_object('c4_got', coalesce(v_msg, 'corrected')); end if;
    -- c5. A value edit changing a value only is a correction: version 3.
    v_state := null; v_msg := null; v_reply := null;
    begin
      v_reply := public.switchboard_correct_run_request(v_pre_id, 'value',
        jsonb_set(v_req, '{operation,values,one,fields,Campaign__c}', '"Summer"'::jsonb),
        '{"reason": "Wrong value.", "items": [{"what": "value", "old": "Spring", "new": "Summer"}]}'::jsonb);
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('c5_value_edit_corrects', coalesce(v_state is null and (v_reply->>'version') = '3', false));
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('c5_got', v_msg); end if;

    -- ---- k. consume's p_mode check_results (contract 7), on a pretend logic data operation whose write ran ----
    -- Fixtures by hand, each in its own project so the project lock sees nothing else: the request, its used link,
    -- the write's action (an hour old, succeeded) and its finished run.
    insert into public.switchboard_run_requests (user_id, project_code, page, base_page, simulation, pretend, request, evidence, total_count)
    values (c_alex, 'w4p-7b-ck', 'dataop', 'dataop', true, true,
            '{"operation": {"kind": "logic", "object": "Gift__c"}, "run_tag": "w4p-7b-ck-s1-ab12", "headline": "TEST: check results", "pretend": "test"}'::jsonb, '[]'::jsonb, 2)
    returning id into v_lg;
    insert into public.switchboard_run_links (user_id, request_id, request_version, token_hash)
    values (c_alex, v_lg, 1, encode(sha256(convert_to('w4p-7b-ck-token', 'UTF8')), 'hex')) returning id into v_lg_link;
    insert into public.switchboard_actions (user_id, kind, project_code, payload, headline, created_by, created_at)
    values (c_alex, 'sf_run', 'w4p-7b-ck', jsonb_build_object('link_id', v_lg_link::text, 'pretend', true), 'TEST: check results', 'claude', now() - interval '1 hour')
    returning id into v_lg_act;
    update public.switchboard_actions set status = 'succeeded', picked_up_at = now() - interval '59 minutes' where id = v_lg_act;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_lg_act, 'pretend', 'TEST: the batch ran', '{"ok": true, "pass": true}'::jsonb, now() - interval '59 minutes', now() - interval '50 minutes')
    returning id into v_lg_run;
    update public.switchboard_run_links set used_at = now() - interval '1 hour', action_id = v_lg_act, desktop = c_desk where id = v_lg_link;
    select public.switchboard_fingerprint(request || jsonb_build_object('version', version)) into v_fp from public.switchboard_run_requests where id = v_lg;
    -- k1. No outcome with a job yet: refused.
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_consume_run_link('w4p-7b-ck-token', v_fp, c_desk, null, 'check_results');
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('k1_check_results_needs_the_job', coalesce(v_state = '55000' and v_msg like '%has no recorded outcome with its batch job%', false));
    if v_msg is null or v_msg not like '%batch job%' then v_checks := v_checks || jsonb_build_object('k1_got', coalesce(v_msg, 'consumed')); end if;
    -- k1b. An outcome whose job has no Id (s8: Start records {id, started_at}): refused too.
    update public.switchboard_run_requests
       set outcome = '{"changed": 1240, "job": {"batches_done": 7, "batches": 7, "errors": 0}, "id_file": "left"}'::jsonb,
           outcome_run_id = v_lg_run, outcome_recorded_at = now() - interval '50 minutes'
     where id = v_lg;
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_consume_run_link('w4p-7b-ck-token', v_fp, c_desk, null, 'check_results');
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('k1b_check_results_needs_the_job_id', coalesce(v_state = '55000' and v_msg like '%has no recorded outcome with its batch job%', false));
    if v_msg is null or v_msg not like '%batch job%' then v_checks := v_checks || jsonb_build_object('k1b_got', coalesce(v_msg, 'consumed')); end if;
    update public.switchboard_run_requests
       set outcome = jsonb_build_object('changed', 1240, 'id_file', 'left',
                       'job', jsonb_build_object('id', '7075g00000XyZ12AAB', 'started_at', now() - interval '58 minutes'))
     where id = v_lg;
    -- k2. Then it creates an sf_run with phase check_results, and leaves the link as the write left it.
    v_state := null; v_msg := null; v_reply := null;
    begin
      v_reply := public.switchboard_consume_run_link('w4p-7b-ck-token', v_fp, c_desk, null, 'check_results');
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('k2_check_results_queues', coalesce(v_state is null and (v_reply->>'mode') = 'check_results'
      and (v_reply->'as_rerun') = 'false'::jsonb
      and exists (select 1 from public.switchboard_actions a where a.id = (v_reply->>'action_id')::uuid and a.status = 'consumed'
                    and a.payload = jsonb_build_object('link_id', v_lg_link::text, 'phase', 'check_results', 'pretend', true)
                    and a.headline = 'Check results: TEST: check results')
      and exists (select 1 from public.switchboard_run_links l where l.id = v_lg_link and l.action_id = v_lg_act
                    and l.rerun_action_id is null and l.used_at = now() - interval '1 hour'), false));
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('k2_got', v_msg); end if;
    v_ck_act := (v_reply->>'action_id')::uuid;
    -- k3. The preview shows it as check_results, and the write's action stays the run.
    v_reply := public.switchboard_run_preview('w4p-7b-ck-token');
    v_checks := v_checks || jsonb_build_object('k3_preview_check_results', coalesce((v_reply->'run'->>'action_id')::uuid = v_lg_act
      and (v_reply->'check_results'->>'action_id')::uuid = v_ck_act and (v_reply->'check_results'->>'status') = 'consumed'
      and (v_reply->'check_results'->'found') = 'null'::jsonb, false));
    -- k4. A second one waits while the first is live.
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_consume_run_link('w4p-7b-ck-token', v_fp, c_desk, null, 'check_results');
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('k4_one_at_a_time', coalesce(v_state = '55000' and v_msg like '%Check results is already running%', false));
    if v_msg is null or v_msg not like '%already running%' then v_checks := v_checks || jsonb_build_object('k4_got', coalesce(v_msg, 'consumed')); end if;
    -- k5. Once one has passed, none again; the preview carries what it found.
    update public.switchboard_actions set status = 'succeeded', picked_up_at = now() where id = v_ck_act;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, finished_at)
    values (c_alex, v_ck_act, 'pretend', 'TEST: results checked', '{"ok": true, "pass": true, "check_results": {"id_file": "deleted"}}'::jsonb, now());
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_consume_run_link('w4p-7b-ck-token', v_fp, c_desk, null, 'check_results');
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('k5_not_after_a_pass', coalesce(v_state = '55000' and v_msg like '%already checked, and passed%', false));
    if v_msg is null or v_msg not like '%already checked%' then v_checks := v_checks || jsonb_build_object('k5_got', coalesce(v_msg, 'consumed')); end if;
    v_reply := public.switchboard_run_preview('w4p-7b-ck-token');
    v_checks := v_checks || jsonb_build_object('k5_preview_found', coalesce((v_reply->'check_results'->'pass') = 'true'::jsonb
      and (v_reply->'check_results'->'found') = '{"id_file": "deleted"}'::jsonb, false));
    -- k6. A resend never takes the Check results action for the run: with a stuck one newest (consumed, never picked
    -- up, 30 minutes old), a retry that took it would resend it; the write's action finished, so nothing is resent.
    -- k2's action (created now) is taken away first, so the stuck one is the link's newest action of all.
    delete from public.switchboard_runs where action_id = v_ck_act;
    delete from public.switchboard_actions where id = v_ck_act;
    insert into public.switchboard_actions (user_id, kind, project_code, payload, headline, created_by, created_at)
    values (c_alex, 'sf_run', 'w4p-7b-ck', jsonb_build_object('link_id', v_lg_link::text, 'phase', 'check_results', 'pretend', true),
            'Check results: TEST: check results', 'claude', now() - interval '30 minutes');
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_retry_run('w4p-7b-ck-token', v_fp, c_desk);
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('k6_retry_skips_check_results', coalesce(v_state = '55000' and v_msg like '%the last approval (succeeded) is not "not started"%', false));
    if v_msg is null or v_msg not like '%(succeeded)%' then v_checks := v_checks || jsonb_build_object('k6_got', coalesce(v_msg, 'resent')); end if;

    -- ---- f. retry_run's p_count (option B, contract 6), on a pretend update that stopped before its write ----
    insert into public.switchboard_run_requests (user_id, project_code, page, base_page, simulation, pretend, request, evidence, total_count)
    values (c_alex, 'w4p-7b-fr', 'dataop', 'dataop', true, true,
            '{"operation": {"kind": "update", "object": "Gift__c"}, "run_tag": "w4p-7b-fr-s1-ab12", "headline": "TEST: fresh count", "pretend": "test"}'::jsonb,
            (select jsonb_agg(jsonb_build_object('check', c, 'org', 'production', 'passed_at', now() - interval '2 hours'))
               from unnest(array['count', 'login', 'automation', 'backup', 'rehearsal']) c), 45)
    returning id into v_up;
    insert into public.switchboard_run_links (user_id, request_id, request_version, token_hash)
    values (c_alex, v_up, 1, encode(sha256(convert_to('w4p-7b-fr-token', 'UTF8')), 'hex')) returning id into v_up_link;
    insert into public.switchboard_actions (user_id, kind, project_code, payload, headline, created_by, created_at)
    values (c_alex, 'sf_run', 'w4p-7b-fr', jsonb_build_object('link_id', v_up_link::text, 'pretend', true), 'TEST: fresh count', 'claude', now() - interval '1 hour')
    returning id into v_up_act;
    update public.switchboard_actions set status = 'succeeded', picked_up_at = now() - interval '59 minutes' where id = v_up_act;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_up_act, 'pretend', 'TEST: stopped before the write', '{"ok": true, "pass": false}'::jsonb, now() - interval '59 minutes', now() - interval '55 minutes')
    returning id into v_up_run;
    update public.switchboard_run_links set used_at = now() - interval '1 hour', action_id = v_up_act, desktop = c_desk where id = v_up_link;
    update public.switchboard_run_requests
       set outcome = '{"changed": 0, "stopped": {"already_changed": 3, "fresh": {"count": 47, "inside_tolerance": true}}}'::jsonb,
           outcome_run_id = v_up_run, outcome_recorded_at = now() - interval '55 minutes'
     where id = v_up;
    select public.switchboard_fingerprint(request || jsonb_build_object('version', version)) into v_fp from public.switchboard_run_requests where id = v_up;
    -- f1. A stop that already changed records takes no count.
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_retry_run('w4p-7b-fr-token', v_fp, c_desk, 47);
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('f1_no_count_once_changed', coalesce(v_state = '55000' and v_msg like '%a count is taken only after%', false));
    if v_msg is null or v_msg not like '%a count is taken only after%' then v_checks := v_checks || jsonb_build_object('f1_got', coalesce(v_msg, 'resent')); end if;
    update public.switchboard_run_requests set outcome = jsonb_set(outcome, '{stopped,already_changed}', '0'::jsonb) where id = v_up;
    -- f2. A count other than the fresh one is refused, in words.
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_retry_run('w4p-7b-fr-token', v_fp, c_desk, 46);
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('f2_wrong_count', coalesce(v_state = '55000'
      and v_msg = 'switchboard_retry_run: the count typed (46) is not the fresh count (47). Nothing was resent.', false));
    if v_state is distinct from '55000' then v_checks := v_checks || jsonb_build_object('f2_got', coalesce(v_msg, 'resent')); end if;
    -- f3. With no count, a run that finished is not resent, as before.
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_retry_run('w4p-7b-fr-token', v_fp, c_desk);
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('f3_no_count_not_started_only', coalesce(v_state = '55000' and v_msg like '%is not "not started"%', false));
    if v_msg is null or v_msg not like '%not started%' then v_checks := v_checks || jsonb_build_object('f3_got', coalesce(v_msg, 'resent')); end if;
    -- f3b. A stop that reports changed records takes no count, even without already_changed.
    update public.switchboard_run_requests set outcome = (outcome || '{"changed": 12}'::jsonb) #- '{stopped,already_changed}' where id = v_up;
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_retry_run('w4p-7b-fr-token', v_fp, c_desk, 47);
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('f3b_no_count_once_changed', coalesce(v_state = '55000' and v_msg like '%a count is taken only after%', false));
    if v_msg is null or v_msg not like '%a count is taken only after%' then v_checks := v_checks || jsonb_build_object('f3b_got', coalesce(v_msg, 'resent')); end if;
    update public.switchboard_run_requests set outcome = outcome || '{"changed": 0}'::jsonb where id = v_up;
    -- f3c. A resend at a count is a new write, so it needs every check in use, as Approve does.
    update public.switchboard_run_requests
       set evidence = (select jsonb_agg(case when e->>'check' = 'backup' then e || '{"voided": true}'::jsonb else e end) from jsonb_array_elements(evidence) e)
     where id = v_up;
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_retry_run('w4p-7b-fr-token', v_fp, c_desk, 47);
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('f3c_count_needs_the_checks', coalesce(v_state = '55000' and v_msg like '%not every check is in use (missing backup)%', false));
    if v_msg is null or v_msg not like '%missing backup%' then v_checks := v_checks || jsonb_build_object('f3c_got', coalesce(v_msg, 'resent')); end if;
    update public.switchboard_run_requests
       set evidence = (select jsonb_agg(e - 'voided') from jsonb_array_elements(evidence) e)
     where id = v_up;
    -- f4. The fresh count resends: the same payload with count, the link's write now the new action.
    v_state := null; v_msg := null; v_reply := null;
    begin
      v_reply := public.switchboard_retry_run('w4p-7b-fr-token', v_fp, c_desk, 47);
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('f4_fresh_count_resends', coalesce(v_state is null and (v_reply->'count') = '47'::jsonb
      and (v_reply->>'replaces')::uuid = v_up_act
      and exists (select 1 from public.switchboard_actions a where a.id = (v_reply->>'action_id')::uuid and a.status = 'consumed'
                    and a.payload = jsonb_build_object('link_id', v_up_link::text, 'pretend', true, 'count', 47))
      and exists (select 1 from public.switchboard_run_links l where l.id = v_up_link and l.action_id = (v_reply->>'action_id')::uuid), false));
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('f4_got', v_msg); end if;
    -- f5. The resent run is the link's write now and has no outcome, so the count is not taken again.
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_retry_run('w4p-7b-fr-token', v_fp, c_desk, 47);
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('f5_count_once_per_stop', coalesce(v_state = '55000' and v_msg like '%a count is taken only after%', false));
    if v_msg is null or v_msg not like '%a count is taken only after%' then v_checks := v_checks || jsonb_build_object('f5_got', coalesce(v_msg, 'resent')); end if;
    -- f6. check_results on a data operation that is not a logic run is refused.
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_consume_run_link('w4p-7b-fr-token', v_fp, c_desk, null, 'check_results');
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('f6_check_results_logic_only', coalesce(v_state = '55000' and v_msg like '%Check results is only for a logic data operation%', false));
    if v_msg is null or v_msg not like '%only for a logic%' then v_checks := v_checks || jsonb_build_object('f6_got', coalesce(v_msg, 'consumed')); end if;

    -- ---- d. consume's p_mode deploy_count (contract 7), on a pretend logic data operation not yet started ----
    -- d1. Deploy and count on a data operation that is not a logic run (the first fixture, by a new unused link): refused.
    insert into public.switchboard_run_links (user_id, request_id, request_version, token_hash)
    select c_alex, v_dataop, version, encode(sha256(convert_to('w4p-7b-dc-plain-token', 'UTF8')), 'hex')
      from public.switchboard_run_requests where id = v_dataop;
    select public.switchboard_fingerprint(request || jsonb_build_object('version', version)) into v_fp from public.switchboard_run_requests where id = v_dataop;
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_consume_run_link('w4p-7b-dc-plain-token', v_fp, c_desk, null, 'deploy_count');
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('d1_deploy_count_logic_only', coalesce(v_state = '55000' and v_msg like '%Deploy and count is only for a logic data operation%', false));
    if v_msg is null or v_msg not like '%only for a logic%' then v_checks := v_checks || jsonb_build_object('d1_got', coalesce(v_msg, 'consumed')); end if;
    -- The fixture: every check a logic write needs, in date, the rehearsal, tests and review at the class's commit, and
    -- its code review reviewed at that commit; its unused link.
    insert into public.switchboard_run_requests (user_id, project_code, page, base_page, simulation, pretend, request, evidence, total_count)
    values (c_alex, 'w4p-7b-dc', 'dataop', 'dataop', true, true,
            '{"operation": {"kind": "logic", "object": "Gift__c", "class": {"name": "GiftFixBatch", "test_class": "GiftFixBatchTest", "commit": "4f9c2ab", "input": "ids"}},
              "run_tag": "w4p-7b-dc-s1-ab12", "headline": "TEST: deploy and count", "pretend": "test"}'::jsonb,
            (select jsonb_agg(jsonb_build_object('check', c, 'org', 'production', 'passed_at', now() - interval '2 hours')
                              || case when c in ('rehearsal', 'tests', 'code_review') then '{"commit": "4f9c2ab"}'::jsonb else '{}'::jsonb end)
               from unnest(array['count', 'login', 'automation', 'backup', 'rehearsal', 'tests', 'code_review']) c), 2)
    returning id into v_dc;
    insert into public.switchboard_code_reviews (user_id, request_id, commit, review, status)
    values (c_alex, v_dc, '4f9c2ab', '{}'::jsonb, 'reviewed') returning id into v_dc_cr;
    update public.switchboard_run_requests set request = request || jsonb_build_object('code_review', jsonb_build_object('review_id', v_dc_cr::text)) where id = v_dc;
    insert into public.switchboard_run_links (user_id, request_id, request_version, token_hash)
    select c_alex, v_dc, version, encode(sha256(convert_to('w4p-7b-dc-token', 'UTF8')), 'hex')
      from public.switchboard_run_requests where id = v_dc
    returning id into v_dc_link;
    select public.switchboard_fingerprint(request || jsonb_build_object('version', version)) into v_fp from public.switchboard_run_requests where id = v_dc;
    -- d1b (7b.1 s9). Once review_c3 is applied, a review from before it (no full commit, no helper's diff) is refused;
    -- then the fixture's review is given both. Only when the columns exist, so this test runs after either file.
    if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'switchboard_code_reviews' and column_name = 'commit_full') then
      v_state := null; v_msg := null;
      begin
        perform public.switchboard_consume_run_link('w4p-7b-dc-token', v_fp, c_desk, null, 'deploy_count');
      exception when others then v_state := sqlstate; v_msg := sqlerrm;
      end;
      if v_state is distinct from '55000' or v_msg not like '%not both rehearsed and reviewed%' then
        v_checks := v_checks || jsonb_build_object('d1b_review_without_diff_refused', coalesce(v_state || ' ' || v_msg, 'consumed'));
      end if;
      execute 'update public.switchboard_code_reviews set commit_full = $2, base_commit = $3, diff = $4, diff_sha256 = $5, diff_at = now() where id = $1'
        using v_dc_cr, '4f9c2ab' || repeat('0', 33), repeat('1', 40),
              jsonb_build_object('repo', 'fixture', 'commit', '4f9c2ab' || repeat('0', 33), 'base_commit', repeat('1', 40), 'files', '[]'::jsonb),
              repeat('a', 64);
    end if;
    -- d2. It queues an sf_run with phase deploy_count, and the link stays unused for Start.
    v_state := null; v_msg := null; v_reply := null;
    begin
      v_reply := public.switchboard_consume_run_link('w4p-7b-dc-token', v_fp, c_desk, null, 'deploy_count');
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('d2_deploy_count_queues', coalesce(v_state is null and (v_reply->>'mode') = 'deploy_count'
      and (v_reply->'as_rerun') = 'false'::jsonb
      and exists (select 1 from public.switchboard_actions a where a.id = (v_reply->>'action_id')::uuid and a.status = 'consumed'
                    and a.payload = jsonb_build_object('link_id', v_dc_link::text, 'phase', 'deploy_count', 'pretend', true)
                    and a.headline = 'Deploy and count: TEST: deploy and count')
      and exists (select 1 from public.switchboard_run_links l where l.id = v_dc_link and l.used_at is null and l.action_id is null
                    and l.desktop = c_desk), false));
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('d2_got', v_msg); end if;
    v_dc_act := (v_reply->>'action_id')::uuid;
    -- d3. A second one waits while the first is live.
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_consume_run_link('w4p-7b-dc-token', v_fp, c_desk, null, 'deploy_count');
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('d3_one_at_a_time', coalesce(v_state = '55000' and v_msg like '%Deploy and count is already running%', false));
    if v_msg is null or v_msg not like '%already running%' then v_checks := v_checks || jsonb_build_object('d3_got', coalesce(v_msg, 'consumed')); end if;
    -- d4. The preview shows it as deploy_count; the run (the write) is still none.
    v_reply := public.switchboard_run_preview('w4p-7b-dc-token');
    v_checks := v_checks || jsonb_build_object('d4_preview_deploy_count', coalesce((v_reply->'run') = 'null'::jsonb
      and (v_reply->'deploy_count'->>'action_id')::uuid = v_dc_act and (v_reply->'deploy_count'->>'status') = 'consumed'
      and (v_reply->'deploy_count'->'found') = 'null'::jsonb and (v_reply->'link'->'used_at') = 'null'::jsonb, false));
    -- d5. Start is refused while Deploy and count has no passed run: none yet, then one that failed its code checks.
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_consume_run_link('w4p-7b-dc-token', v_fp, c_desk, 2, 'approve');
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('d5_start_needs_a_passed_deploy', coalesce(v_state = '55000' and v_msg like '%Start needs a passed Deploy and count first%', false));
    if v_msg is null or v_msg not like '%Start needs%' then v_checks := v_checks || jsonb_build_object('d5_got', coalesce(v_msg, 'consumed')); end if;
    update public.switchboard_actions set status = 'succeeded', picked_up_at = now() where id = v_dc_act;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, finished_at)
    values (c_alex, v_dc_act, 'pretend', 'TEST: a code check failed',
            '{"ok": true, "pass": false, "deploy_count": {"count": 2, "checks": [{"check": "on_github", "pass": true}, {"check": "class", "pass": false, "detail": "differs"}, {"check": "meta_xml", "pass": true}]}}'::jsonb, now())
    returning id into v_dc_run;
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_consume_run_link('w4p-7b-dc-token', v_fp, c_desk, 2, 'approve');
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('d5b_start_refused_after_a_failed_check', coalesce(v_state = '55000' and v_msg like '%Start needs a passed Deploy and count first%', false));
    if v_msg is null or v_msg not like '%Start needs%' then v_checks := v_checks || jsonb_build_object('d5b_got', coalesce(v_msg, 'consumed')); end if;
    -- d5c. A run that says pass but reports a failed code check, or a count other than the request's: still refused.
    update public.switchboard_runs
       set result = '{"ok": true, "pass": true, "deploy_count": {"count": 2, "checks": [{"check": "on_github", "pass": true}, {"check": "class", "pass": false}, {"check": "meta_xml", "pass": true}]}}'::jsonb
     where id = v_dc_run;
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_consume_run_link('w4p-7b-dc-token', v_fp, c_desk, 2, 'approve');
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_ok := v_state = '55000' and v_msg like '%Start needs a passed Deploy and count first%';
    update public.switchboard_runs
       set result = '{"ok": true, "pass": true, "deploy_count": {"count": 3, "checks": [{"check": "on_github", "pass": true}, {"check": "class", "pass": true}, {"check": "meta_xml", "pass": true}]}}'::jsonb
     where id = v_dc_run;
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_consume_run_link('w4p-7b-dc-token', v_fp, c_desk, 2, 'approve');
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('d5c_start_needs_every_check_and_the_count', coalesce(v_ok and v_state = '55000' and v_msg like '%Start needs a passed Deploy and count first%', false));
    if v_msg is null or v_msg not like '%Start needs%' then v_checks := v_checks || jsonb_build_object('d5c_got', coalesce(v_msg, 'consumed')); end if;
    -- d6. Once it passed, Start queues the write: an sf_run with no phase, the link used by it.
    update public.switchboard_runs
       set summary = 'TEST: deployed and counted',
           result = '{"ok": true, "pass": true, "deploy_count": {"count": 2, "checks": [{"check": "on_github", "pass": true}, {"check": "class", "pass": true}, {"check": "meta_xml", "pass": true}]}}'::jsonb
     where id = v_dc_run;
    v_state := null; v_msg := null; v_reply := null;
    begin
      v_reply := public.switchboard_consume_run_link('w4p-7b-dc-token', v_fp, c_desk, 2, 'approve');
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('d6_start_after_a_passed_deploy', coalesce(v_state is null and (v_reply->>'mode') = 'approve'
      and (v_reply->'as_rerun') = 'false'::jsonb
      and exists (select 1 from public.switchboard_actions a where a.id = (v_reply->>'action_id')::uuid and a.status = 'consumed'
                    and a.payload = jsonb_build_object('link_id', v_dc_link::text, 'pretend', true) and a.headline = 'TEST: deploy and count')
      and exists (select 1 from public.switchboard_run_links l where l.id = v_dc_link and l.used_at is not null
                    and l.action_id = (v_reply->>'action_id')::uuid), false));
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('d6_got', v_msg); end if;
    v_st_act := (v_reply->>'action_id')::uuid;
    -- d7. The preview: Start is the run, and Deploy and count carries what it found.
    v_reply := public.switchboard_run_preview('w4p-7b-dc-token');
    v_checks := v_checks || jsonb_build_object('d7_preview_after_start', coalesce((v_reply->'run'->>'action_id')::uuid = v_st_act
      and (v_reply->'deploy_count'->>'action_id')::uuid = v_dc_act and (v_reply->'deploy_count'->'pass') = 'true'::jsonb
      and (v_reply->'deploy_count'->'found'->'count') = '2'::jsonb, false));
    -- d8. No Deploy and count once Start has used the link.
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_consume_run_link('w4p-7b-dc-token', v_fp, c_desk, null, 'deploy_count');
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('d8_none_after_start', coalesce(v_state = '55000' and v_msg like '%this link has already been used%', false));
    if v_msg is null or v_msg not like '%already been used%' then v_checks := v_checks || jsonb_build_object('d8_got', coalesce(v_msg, 'consumed')); end if;

    -- ---- g. switchboard_check_results_gone, on the d request's link ----
    update public.switchboard_actions set status = 'succeeded', picked_up_at = now() where id = v_st_act;
    insert into public.switchboard_actions (user_id, kind, project_code, payload, headline, created_by)
    values (c_alex, 'sf_run', 'w4p-7b-dc', jsonb_build_object('link_id', v_dc_link::text, 'phase', 'check_results', 'pretend', true),
            'Check results: TEST: deploy and count', 'claude')
    returning id into v_gk_act;
    update public.switchboard_actions set status = 'succeeded', picked_up_at = now() where id = v_gk_act;
    -- g1. Only the class removed (its test's removal failed), the Id file left: neither is gone.
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, finished_at)
    values (c_alex, v_gk_act, 'pretend', 'TEST: results checked',
            '{"ok": true, "pass": true, "check_results": {"removed": ["GiftFixBatch"], "id_file": "left"}}'::jsonb, now())
    returning id into v_gk_run;
    v_checks := v_checks || jsonb_build_object('g1_partly_removed_is_left', coalesce(
      not public.switchboard_check_results_gone(v_dc, 'class') and not public.switchboard_check_results_gone(v_dc, 'id_file'), false));
    -- g2. Both removed and the Id file deleted, but the run did not pass: still left.
    update public.switchboard_runs
       set result = '{"ok": true, "pass": false, "check_results": {"removed": ["GiftFixBatch", "GiftFixBatchTest"], "id_file": "deleted"}}'::jsonb
     where id = v_gk_run;
    v_checks := v_checks || jsonb_build_object('g2_not_passed_is_left', coalesce(
      not public.switchboard_check_results_gone(v_dc, 'class') and not public.switchboard_check_results_gone(v_dc, 'id_file'), false));
    -- g3. Passed: both gone; an unknown item never is.
    update public.switchboard_runs set result = jsonb_set(result, '{pass}', 'true'::jsonb) where id = v_gk_run;
    v_checks := v_checks || jsonb_build_object('g3_passed_is_gone', coalesce(
      public.switchboard_check_results_gone(v_dc, 'class') and public.switchboard_check_results_gone(v_dc, 'id_file')
      and not public.switchboard_check_results_gone(v_dc, 'other'), false));

    -- ---- m. a removal page for a class Deploy and count deployed, with no outcome (s8b, hub m4) ----
    insert into public.switchboard_run_requests (user_id, project_code, page, base_page, simulation, pretend, request, evidence, total_count)
    values (c_alex, 'w4p-7b-m4', 'dataop', 'dataop', true, true,
            '{"operation": {"kind": "logic", "object": "Gift__c", "object_label": "Gift",
                            "class": {"name": "GiftFixBatch", "test_class": "GiftFixBatchTest", "files": ["force-app/main/default/classes/GiftFixBatch.cls"], "commit": "4f9c2ab", "input": "ids"}},
              "orgs": [{"alias": "test-w4p-prod", "org_type": "production", "role": "target"}],
              "temp_code": {"delete_after": true, "from": "client", "removal_test": "GiftTriggerHandlerTest"},
              "run_tag": "w4p-7b-m4-s1-ab12", "headline": "TEST: deploy left the class", "pretend": {"scenario": "test"}}'::jsonb, '[]'::jsonb, 2)
    returning id into v_m;
    insert into public.switchboard_run_links (user_id, request_id, request_version, token_hash)
    values (c_alex, v_m, 1, encode(sha256(convert_to('w4p-7b-m4-token', 'UTF8')), 'hex')) returning id into v_m_link;
    v_rmv := jsonb_build_object(
      'page', 'remove_temp_code', 'project_code', 'w4p-7b-m4', 'run_tag', 'w4p-7b-m4-s2-ef78', 'headline', 'TEST: remove what Deploy and count left',
      'simulation', true, 'pretend', '{"scenario": "remove_class_no_file_ok"}'::jsonb,
      'problem', '{"label": "P1", "sentence": "A test."}'::jsonb, 'side_effects', 'None, a test.',
      'orgs', '[{"alias": "test-w4p-prod", "org_type": "production", "role": "target"}]'::jsonb,
      'operation', '{"kind": "remove_class", "object": "Gift__c", "object_label": "Gift",
                     "class": {"name": "GiftFixBatch", "test_class": "GiftFixBatchTest", "files": ["force-app/main/default/classes/GiftFixBatch.cls"], "commit": "4f9c2ab"}}'::jsonb,
      'removal_of', jsonb_build_object('request_id', v_m, 'run_tag', 'w4p-7b-m4-s1-ab12'),
      'temp_code', '{"removal_test": "GiftTriggerHandlerTest"}'::jsonb,
      'steps', (select jsonb_agg(jsonb_build_object('code', c)) from unnest(array['find_kept_class', 'validate_removal', 'type_count', 'remove_class', 'confirm_gone', 'save_results']) c));
    -- m1. No outcome and no Deploy and count: refused, as before.
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_queue_run_request(v_rmv);
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('m1_no_outcome_no_deploy_refused', coalesce(v_state = '23514' and v_msg like '%has no recorded outcome%', false));
    if v_msg is null or v_msg not like '%no recorded outcome%' then v_checks := v_checks || jsonb_build_object('m1_got', coalesce(v_msg, 'queued')); end if;
    -- m2. A Deploy and count that didn't deploy (deployed false): still refused.
    insert into public.switchboard_actions (user_id, kind, project_code, payload, headline, created_by, created_at)
    values (c_alex, 'sf_run', 'w4p-7b-m4', jsonb_build_object('link_id', v_m_link::text, 'phase', 'deploy_count', 'pretend', true),
            'Deploy and count: TEST: deploy left the class', 'claude', now() - interval '30 minutes')
    returning id into v_m_act;
    update public.switchboard_actions set status = 'failed', picked_up_at = now() - interval '29 minutes' where id = v_m_act;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_m_act, 'pretend', 'TEST: the deploy failed', '{"ok": false, "deploy_count": {"deployed": false, "checks": [{"check": "on_github", "pass": true}]}}'::jsonb,
            now() - interval '29 minutes', now() - interval '25 minutes')
    returning id into v_m_run;
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_queue_run_request(v_rmv);
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('m2_not_deployed_refused', coalesce(v_state = '23514' and v_msg like '%has no recorded outcome%'
      and not public.switchboard_deploy_count_deployed(v_m), false));
    if v_msg is null or v_msg not like '%no recorded outcome%' then v_checks := v_checks || jsonb_build_object('m2_got', coalesce(v_msg, 'queued')); end if;
    -- m3. It deployed the class (a code check failed after): the removal page queues, with no outcome, class steps only.
    update public.switchboard_runs
       set result = '{"ok": true, "pass": false, "deploy_count": {"count": 2, "deployed": true, "checks": [{"check": "on_github", "pass": true}, {"check": "class", "pass": false}, {"check": "meta_xml", "pass": true}]}}'::jsonb
     where id = v_m_run;
    update public.switchboard_actions set status = 'succeeded' where id = v_m_act;
    v_state := null; v_msg := null; v_reply := null;
    begin
      v_reply := public.switchboard_queue_run_request(v_rmv);
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('m3_deployed_class_removal_queues', coalesce(v_state is null and public.switchboard_deploy_count_deployed(v_m)
      and exists (select 1 from public.switchboard_run_requests r where r.id = (v_reply->>'request_id')::uuid and r.page = 'remove_temp_code'), false));
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('m3_got', v_msg); end if;
    -- m4. The Id file was never uploaded, so a removal page that also deletes it is refused (steps: class only).
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_queue_run_request(v_rmv || jsonb_build_object('headline', 'TEST: remove, with the Id file',
        'steps', (select jsonb_agg(jsonb_build_object('code', c)) from unnest(array['find_kept_class', 'validate_removal', 'type_count', 'remove_class', 'delete_id_file', 'confirm_gone', 'save_results']) c)));
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('m4_class_only', coalesce(v_state = '23514' and v_msg like '%removes only what the logic run left (the class and its test class)%', false));
    if v_msg is null or v_msg not like '%removes only what%' then v_checks := v_checks || jsonb_build_object('m4_got', coalesce(v_msg, 'queued')); end if;
    -- m6. Once that removal page removed the class: nothing is left to queue for, and the logic request takes no
    -- Deploy and count (a redeploy would read as removed) and no Start (its class is gone).
    -- (s10c) Its outcome comes with its run, as 254's outcome_whole requires: the page's link, approved action and
    -- finished run, then outcome, outcome_run_id and outcome_recorded_at together.
    insert into public.switchboard_run_links (user_id, request_id, request_version, token_hash)
    values (c_alex, (v_reply->>'request_id')::uuid, 1, encode(sha256(convert_to('w4p-7b-m4-rm-token', 'UTF8')), 'hex')) returning id into v_rm_link;
    insert into public.switchboard_actions (user_id, kind, project_code, payload, headline, created_by, created_at)
    values (c_alex, 'sf_run', 'w4p-7b-m4', jsonb_build_object('link_id', v_rm_link::text, 'pretend', true), 'TEST: remove what Deploy and count left', 'claude', now() - interval '20 minutes')
    returning id into v_rm_act;
    update public.switchboard_actions set status = 'succeeded', picked_up_at = now() - interval '19 minutes' where id = v_rm_act;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_rm_act, 'pretend', 'TEST: class removed', '{"ok": true, "pass": true}'::jsonb, now() - interval '19 minutes', now() - interval '15 minutes')
    returning id into v_rm_run;
    update public.switchboard_run_links set used_at = now() - interval '20 minutes', action_id = v_rm_act, desktop = c_desk where id = v_rm_link;
    update public.switchboard_run_requests
       set outcome = '{"remove": {"removed": ["GiftFixBatch", "GiftFixBatchTest"], "test_count": 3, "id_file": "none"}}'::jsonb,
           outcome_run_id = v_rm_run, outcome_recorded_at = now() - interval '15 minutes'
     where id = (v_reply->>'request_id')::uuid;
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_queue_run_request(v_rmv || '{"headline": "TEST: remove again"}'::jsonb);
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_ok := v_state = '23514' and v_msg like '%left nothing in production%';
    if not coalesce(v_ok, false) then v_checks := v_checks || jsonb_build_object('m6_queue_got', coalesce(v_msg, 'queued')); end if;
    select public.switchboard_fingerprint(request || jsonb_build_object('version', version)) into v_fp from public.switchboard_run_requests where id = v_m;
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_consume_run_link('w4p-7b-m4-token', v_fp, c_desk, null, 'deploy_count');
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_ok := coalesce(v_ok, false) and v_state = '55000' and v_msg like '%a removal page already removed this logic run''s class%';
    if v_msg is null or v_msg not like '%a removal page already removed%' then v_checks := v_checks || jsonb_build_object('m6_deploy_got', coalesce(v_msg, 'consumed')); end if;
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_consume_run_link('w4p-7b-m4-token', v_fp, c_desk, 2, 'approve');
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('m6_removed_class_ends_the_request', coalesce(v_ok and v_state = '55000' and v_msg like '%a removal page already removed this logic run''s class%', false));
    if v_msg is null or v_msg not like '%a removal page already removed%' then v_checks := v_checks || jsonb_build_object('m6_start_got', coalesce(v_msg, 'consumed')); end if;
    -- r1 (s9, contract 8). /rerun refuses a logic run.
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_consume_run_link('w4p-7b-m4-token', v_fp, c_desk, null, 'rerun');
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('r1_rerun_refuses_a_logic_run', coalesce(v_state = '55000' and v_msg like '%a logic run''s checks are not run again by /rerun%', false));
    if v_msg is null or v_msg not like '%not run again by /rerun%' then v_checks := v_checks || jsonb_build_object('r1_got', coalesce(v_msg, 'consumed')); end if;
    -- m5. Once Start records an outcome, the outcome's own rule applies and the deploy no longer counts.
    update public.switchboard_run_requests set outcome = '{"changed": 0}'::jsonb, outcome_run_id = v_m_run, outcome_recorded_at = now() where id = v_m;
    v_checks := v_checks || jsonb_build_object('m5_outcome_rule_after_start', coalesce(not public.switchboard_deploy_count_deployed(v_m), false));

    -- ---- w. the WHERE's own clauses ----
    v_checks := v_checks || jsonb_build_object('w_quoted_and_subquery_are_not_its_own',
      public.switchboard_where_own_clause($w$A = 'x (FROM) y' AND B IN (SELECT Id FROM C LIMIT 5) AND D = 'it\'s LIMIT'$w$) is null);
    v_checks := v_checks || jsonb_build_object('w_order_by_across_lines', coalesce(public.switchboard_where_own_clause(E'A = 1 ORDER\n  BY Id') = 'ORDER BY', false));
    v_checks := v_checks || jsonb_build_object('w_word_inside_a_name', public.switchboard_where_own_clause('Selected__c = true AND Fromage__c = 1') is null);

    -- ---- comments, grants, conformance ----
    v_checks := v_checks || jsonb_build_object('comments_say_7b', coalesce(
      position('7b.1:' in coalesce(obj_description('public.switchboard_queue_run_request(jsonb)'::regprocedure, 'pg_proc'), '')) > 0
      and position('7b.1:' in coalesce(obj_description('public.switchboard_correct_run_request(uuid, text, jsonb, jsonb)'::regprocedure, 'pg_proc'), '')) > 0
      and position('7b.1' in coalesce(obj_description('public.switchboard_consume_run_link(text, text, jsonb, integer, text)'::regprocedure, 'pg_proc'), '')) > 0
      and position('7b.1' in coalesce(obj_description('public.switchboard_retry_run(text, text, jsonb, integer)'::regprocedure, 'pg_proc'), '')) > 0
      and position('7b.1' in coalesce(obj_description('public.switchboard_run_preview(text)'::regprocedure, 'pg_proc'), '')) > 0
      and position('7b.1 s8' in coalesce(obj_description('public.switchboard_check_results_gone(uuid, text)'::regprocedure, 'pg_proc'), '')) > 0
      and position('7b.1 s8b' in coalesce(obj_description('public.switchboard_deploy_count_deployed(uuid)'::regprocedure, 'pg_proc'), '')) > 0, false));
    v_checks := v_checks || jsonb_build_object('retry_takes_a_count_only', coalesce(
      to_regprocedure('public.switchboard_retry_run(text, text, jsonb, integer)') is not null
      and to_regprocedure('public.switchboard_retry_run(text, text, jsonb)') is null, false));
    v_checks := v_checks || jsonb_build_object('grants', coalesce(
      has_function_privilege('authenticated', 'public.switchboard_queue_run_request(jsonb)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_queue_run_request(jsonb)', 'execute')
      and has_function_privilege('authenticated', 'public.switchboard_correct_run_request(uuid, text, jsonb, jsonb)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_correct_run_request(uuid, text, jsonb, jsonb)', 'execute')
      and has_function_privilege('authenticated', 'public.switchboard_consume_run_link(text, text, jsonb, integer, text)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_consume_run_link(text, text, jsonb, integer, text)', 'execute')
      and has_function_privilege('authenticated', 'public.switchboard_retry_run(text, text, jsonb, integer)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_retry_run(text, text, jsonb, integer)', 'execute')
      and has_function_privilege('authenticated', 'public.switchboard_run_preview(text)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_run_preview(text)', 'execute')
      and has_function_privilege('authenticated', 'public.switchboard_check_results_gone(uuid, text)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_check_results_gone(uuid, text)', 'execute')
      and has_function_privilege('authenticated', 'public.switchboard_deploy_count_deployed(uuid)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_deploy_count_deployed(uuid)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_run_request_shape_problem(jsonb)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_where_own_clause(text)', 'execute'), false));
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
