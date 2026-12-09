-- sb3_runpages-w4p 2.rp1 s29b: contract section 5 revision 25 (hub m90, m93): an insert or an upsert carries no
-- rehearsal block (migration 277, supabase/migrations/277_insert_no_rehearsal.sql, numbered at s29c).
-- Acting as Alex (auth.uid() from the JWT claims).
-- Covers, on switchboard_run_request_shape_problem, on a pre-check, a data operation and a correction:
--   i. an insert, an upsert and a multi of only inserts and upserts: with a block, refused ("Leave rehearsal out: an
--      insert or an upsert carries no rehearsal block."); without one, accepted;
--   n. an update, a delete, a logic run and a multi with an update step: without a block, "Add rehearsal" on a
--      pre-check and a correction (accepted on a data operation, which carries its pre-check's); with one, accepted;
--   p. a page that doesn't write keeps its own refusal, whatever the kind;
--   q. the queue: an insert pre-check with a block refused in the same words, one without queued, an update pre-check
--      without one refused;
--   the comment, the grants (anon nothing) and conformance.
-- Everything is undone. Run after the migration is applied, with --test.
-- Result: one row, with all_passed, failed and checks.
-- supabase/tests/sb3_runpages-w4p/11_insert_no_rehearsal_test.sql

do $$
declare
  c_alex  constant uuid := '26f0707f-b586-4a3e-841c-8c313d6ab1e5';
  c_sha   constant text := repeat('ab', 32);
  c_leave constant text := 'Leave rehearsal out: an insert or an upsert carries no rehearsal block.';
  c_add   constant text := 'Add rehearsal: {test_records, expect}, how the rehearsal finds its TEST records and which the selection must pick.';
  c_page  constant text := 'Leave rehearsal out: only a pre-check, a data operation or a correction carries the rehearsal.';
  -- A whole pre-check frame, with no operation, selection or rehearsal: each case adds its own.
  c_frame constant jsonb := $j${"page": "precheck", "project_code": "w4p-r25-test", "run_tag": "w4p-r25-test-s1-ab12", "headline": "TEST: revision 25", "simulation": true,
    "problem": {"label": "P1", "sentence": "A test."}, "side_effects": "None, a test.",
    "orgs": [{"alias": "test-w4p-prod", "org_type": "production", "role": "target"}, {"alias": "test-w4p-sb", "org_type": "sandbox", "role": "rehearsal"}],
    "counts": {"expected": 2, "total": 2},
    "steps": [{"code": "count_listed"}, {"code": "login_can_change"}, {"code": "list_automation"}, {"code": "save_backup"},
              {"code": "create_test"}, {"code": "rehearse_operation"}, {"code": "rehearse_undo"}, {"code": "delete_test"}]}$j$;
  c_reh   constant jsonb := $j${"test_records": [{"object": "Gift__c", "soql": "SELECT Id, Name FROM Gift__c WHERE Name LIKE 'TEST-%'"}],
    "expect": {"key_field": "Name", "pick": ["TEST-1"], "skip": ["TEST-2"]}}$j$;
  c_file  constant jsonb := '{"kind": "file", "text": "The rows in the file."}';
  c_ids   constant jsonb := '{"kind": "ids", "text": "The two gifts diagnosis listed.", "ids": ["a0B000000000001", "a0B000000000002AAA"]}';
  v_ins_ops jsonb;
  v_sel_ops jsonb;
  v_op    jsonb;
  v_page  text;
  v_req   jsonb;
  v_got   text;
  v_want  text;
  v_k     text;
  v_checks jsonb := '{}'::jsonb;
  v_result jsonb;
  v_reply jsonb;
  v_state text;
  v_msg   text;
begin
  begin
    perform set_config('request.jwt.claim.sub', c_alex::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_alex, 'role', 'authenticated')::text, true);

    -- Each case: {k, op (the request's operation, selected_by and any extras)}.
    v_ins_ops := jsonb_build_array(
      jsonb_build_object('k', 'insert', 'op', jsonb_build_object('selected_by', c_file,
        'operation', jsonb_build_object('kind', 'insert', 'object', 'Gift__c', 'file', 'gifts.csv', 'file_sha256', c_sha, 'match_field', 'Ref__c'))),
      jsonb_build_object('k', 'upsert', 'op', jsonb_build_object('selected_by', c_file,
        'operation', jsonb_build_object('kind', 'upsert', 'object', 'Gift__c', 'file', 'gifts.csv', 'file_sha256', c_sha, 'external_id', 'Ref__c'))),
      jsonb_build_object('k', 'multi_insert_upsert', 'op', jsonb_build_object('selected_by', c_file,
        'operation', '{"kind": "multi", "steps": [{"object": "Account", "kind": "insert", "count": 1}, {"object": "Contact", "kind": "upsert", "count": 1}]}'::jsonb)));
    v_sel_ops := jsonb_build_array(
      jsonb_build_object('k', 'update', 'op', jsonb_build_object('selected_by', c_ids,
        'operation', '{"kind": "update", "object": "Gift__c", "values": {"one": {"fields": {"Campaign__c": "Spring"}}}}'::jsonb)),
      jsonb_build_object('k', 'delete', 'op', jsonb_build_object('selected_by', c_ids,
        'operation', '{"kind": "delete", "object": "Gift__c"}'::jsonb)),
      jsonb_build_object('k', 'logic', 'op', jsonb_build_object('selected_by', c_ids, 'batch_size', '{"size": 1, "why": "One at a time."}'::jsonb,
        'operation', '{"kind": "logic", "object": "Gift__c", "writes": [{"object": "Gift__c", "operation": "update", "fields": ["Stage__c"]}],
                       "class": {"name": "GiftFixBatch", "test_class": "GiftFixBatchTest", "files": ["force-app/main/default/classes/GiftFixBatch.cls"], "commit": "4f9c2ab", "input": "ids"}}'::jsonb)),
      jsonb_build_object('k', 'multi_with_update', 'op', jsonb_build_object('selected_by', c_file,
        'operation', '{"kind": "multi", "steps": [{"object": "Account", "kind": "insert", "count": 1}, {"object": "Gift__c", "kind": "update", "count": 1}]}'::jsonb)));

    foreach v_page in array array['precheck', 'dataop', 'correction'] loop
      -- ---- i. insert, upsert, multi of only those ----
      for v_op in select value from jsonb_array_elements(v_ins_ops) loop
        v_req := c_frame || jsonb_build_object('page', v_page) || (v_op->'op');
        v_k := 'i_' || v_page || '_' || (v_op->>'k');
        v_got := public.switchboard_run_request_shape_problem(v_req || jsonb_build_object('rehearsal', c_reh));
        v_checks := v_checks || jsonb_build_object(v_k || '_with_block_refused', v_got is not distinct from c_leave);
        if v_got is distinct from c_leave then v_checks := v_checks || jsonb_build_object(v_k || '_with_block_got', coalesce(v_got, 'accepted')); end if;
        v_got := public.switchboard_run_request_shape_problem(v_req);
        v_checks := v_checks || jsonb_build_object(v_k || '_without_accepted', v_got is null);
        if v_got is not null then v_checks := v_checks || jsonb_build_object(v_k || '_without_got', v_got); end if;
      end loop;
      -- ---- n. update, delete, logic, multi with an update step ----
      for v_op in select value from jsonb_array_elements(v_sel_ops) loop
        v_req := c_frame || jsonb_build_object('page', v_page) || (v_op->'op');
        v_k := 'n_' || v_page || '_' || (v_op->>'k');
        v_want := case when v_page = 'dataop' then null else c_add end;
        v_got := public.switchboard_run_request_shape_problem(v_req);
        v_checks := v_checks || jsonb_build_object(v_k || '_without', v_got is not distinct from v_want);
        if v_got is distinct from v_want then v_checks := v_checks || jsonb_build_object(v_k || '_without_got', coalesce(v_got, 'accepted')); end if;
        v_got := public.switchboard_run_request_shape_problem(v_req || jsonb_build_object('rehearsal', c_reh));
        v_checks := v_checks || jsonb_build_object(v_k || '_with_block_accepted', v_got is null);
        if v_got is not null then v_checks := v_checks || jsonb_build_object(v_k || '_with_block_got', v_got); end if;
      end loop;
    end loop;

    -- ---- p. a page that doesn't write: its own words, whatever the kind ----
    v_got := public.switchboard_run_request_shape_problem(c_frame || (v_ins_ops->0->'op')
      || jsonb_build_object('page', 'undo', 'undo_of', jsonb_build_object('request_id', gen_random_uuid()), 'rehearsal', c_reh));
    v_checks := v_checks || jsonb_build_object('p_undo_insert_page_words', v_got is not distinct from c_page);
    if v_got is distinct from c_page then v_checks := v_checks || jsonb_build_object('p_undo_insert_got', coalesce(v_got, 'accepted')); end if;

    -- ---- q. the queue ----
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_queue_run_request(c_frame || (v_ins_ops->0->'op') || jsonb_build_object('rehearsal', c_reh));
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('q1_queue_refuses_insert_with_block', coalesce(v_state = '23514'
      and v_msg = 'switchboard_queue_run_request: ' || c_leave || ' No link was issued.', false));
    if not coalesce(v_state = '23514', false) then v_checks := v_checks || jsonb_build_object('q1_got', coalesce(v_msg, 'queued')); end if;
    v_state := null; v_msg := null;
    begin
      v_reply := public.switchboard_queue_run_request(c_frame || (v_ins_ops->0->'op') || '{"run_tag": "w4p-r25-test-s2-ab12"}'::jsonb);
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('q2_queue_takes_insert_without_block', coalesce(v_state is null and (v_reply->>'request_id') is not null, false));
    if v_state is not null then v_checks := v_checks || jsonb_build_object('q2_got', v_msg); end if;
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_queue_run_request(c_frame || (v_sel_ops->0->'op') || '{"run_tag": "w4p-r25-test-s3-ab12"}'::jsonb);
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('q3_queue_refuses_update_without_block', coalesce(v_state = '23514'
      and v_msg = 'switchboard_queue_run_request: ' || c_add || ' No link was issued.', false));
    if not coalesce(v_state = '23514', false) then v_checks := v_checks || jsonb_build_object('q3_got', coalesce(v_msg, 'queued')); end if;

    -- ---- the comment, the grants and conformance ----
    v_checks := v_checks || jsonb_build_object('comment_names_revision_25', coalesce(
      obj_description('public.switchboard_run_request_shape_problem(jsonb)'::regprocedure, 'pg_proc') like '%revision 25%', false));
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
