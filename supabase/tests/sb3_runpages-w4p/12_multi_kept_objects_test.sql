-- sb3_runpages-w4p 2.rp1 s30b: an insert-only multi's kept TEST records are named by its steps' objects (hub m95,
-- m97, m98; migration 278, supabase/migrations/278_multi_kept_objects.sql, numbered at s30c).
-- Acting as Alex (auth.uid() from the JWT claims) for the page functions; switchboard_record_kept_test_records is called
-- as this test's role, as the runner's service role would. Pre-checks are queued, linked and approved through the
-- functions; runs are made by hand; nothing is picked up. Covers:
--   m. a multi of Account then Contact inserts (no operation.object, no rehearsal block), keeping its TEST records: a
--      pass keeping contact (children first) and Account is recorded, one set per object in the reported order,
--      position 0 and 1, the request's own spelling, left_after_stop false; an object not among the steps refused,
--      nothing stored;
--   q. Q50: the same multi without keep_test_records: a stop at the rehearsal is recorded, left_after_stop true; a
--      pass refused;
--   i. a single insert keeping its TEST records: its operation.object recorded, another object refused;
--   u. an update with a rehearsal block, as before: operation.object and test_records objects recorded, a step-less
--      stranger refused in the new words;
--   the comment, the grants (service_role only) and conformance.
-- Everything is undone. Run after the migration is applied, with --test.
-- Result: one row, with all_passed, failed and checks.
-- supabase/tests/sb3_runpages-w4p/12_multi_kept_objects_test.sql

do $$
declare
  c_alex   constant uuid := '26f0707f-b586-4a3e-841c-8c313d6ab1e5';
  c_ready  constant jsonb := '{"answer": "running", "panel": true, "helper": true}';
  c_prod   constant jsonb := '{"alias": "test-w4p-prod", "org_type": "production", "role": "target"}';
  c_sb     constant jsonb := '{"alias": "test-w4p-sb", "org_type": "sandbox", "role": "rehearsal"}';
  c_sha    constant text  := repeat('ab', 32);
  c_keeps  constant jsonb := '[{"code": "count_listed"}, {"code": "login_can_change"}, {"code": "list_automation"}, {"code": "save_backup"},
                              {"code": "create_test"}, {"code": "rehearse_operation"}, {"code": "rehearse_undo"}, {"code": "keep_test"}]';
  c_dels   constant jsonb := '[{"code": "count_listed"}, {"code": "login_can_change"}, {"code": "list_automation"}, {"code": "save_backup"},
                              {"code": "create_test"}, {"code": "rehearse_operation"}, {"code": "rehearse_undo"}, {"code": "delete_test"}]';
  c_words  constant text  := 'is not the request''s operation object, a step''s object or a rehearsal.test_records object';
  v_base   jsonb;
  v_multi  jsonb;
  v_ins    jsonb;
  v_upd    jsonb;
  v_checks jsonb := '{}'::jsonb;
  v_result jsonb;
  v_msg    text;
  v_out    jsonb;
  v_kept   jsonb;
  v_pre    uuid;
  v_act    uuid;
  v_run    uuid;
  v_tok    text;
  v_p      jsonb;
  v_case   record;
begin
  begin
    perform set_config('request.jwt.claim.sub', c_alex::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_alex, 'role', 'authenticated')::text, true);
    v_base := jsonb_build_object(
      'page', 'precheck', 'headline', 'W4P TEST: MULTI KEPT OBJECTS', 'project_code', 'w4p-s30b-test', 'simulation', false,
      'problem', jsonb_build_object('label', 'P1', 'sentence', 'A test problem sentence.'),
      'side_effects', 'None, a test.', 'orgs', jsonb_build_array(c_prod, c_sb),
      'counts', jsonb_build_object('expected', 5, 'total', 5), 'keep_test_records', true, 'steps', c_keeps);
    -- An insert-only multi: no operation.object, no rehearsal block (revision 25).
    v_multi := v_base || jsonb_build_object('run_tag', 'w4p-s30b-test-s1-ab12',
      'operation', jsonb_build_object('kind', 'multi', 'steps', jsonb_build_array(
        jsonb_build_object('object', 'Account', 'kind', 'insert', 'count', 2, 'file', 'accounts.csv', 'file_sha256', c_sha, 'match_field', 'Ext_Key__c'),
        jsonb_build_object('object', 'Contact', 'kind', 'insert', 'count', 3, 'file', 'contacts.csv', 'file_sha256', c_sha, 'match_field', 'Email'))),
      'selected_by', '{"kind": "file", "text": "The rows in accounts.csv and contacts.csv."}'::jsonb);
    v_ins := v_base || jsonb_build_object('run_tag', 'w4p-s30b-test-s3-ab12',
      'operation', jsonb_build_object('kind', 'insert', 'object', 'Gift__c', 'file', 'gifts.csv', 'file_sha256', c_sha, 'match_field', 'Ref__c'),
      'selected_by', '{"kind": "file", "text": "The rows in gifts.csv."}'::jsonb);
    v_upd := v_base || jsonb_build_object('run_tag', 'w4p-s30b-test-s4-ab12',
      'operation', '{"kind": "update", "object": "Gift__c", "values": {"one": {"fields": {"Campaign__c": "Spring"}}}}'::jsonb,
      'selected_by', '{"kind": "soql", "text": "Open gifts.", "where": "Status__c = ''Open''"}'::jsonb,
      'rehearsal', jsonb_build_object(
        'test_records', jsonb_build_array(
          jsonb_build_object('object', 'Gift__c', 'soql', 'SELECT Id, Name FROM Gift__c WHERE Name LIKE ''TEST-%'''),
          jsonb_build_object('object', 'Account', 'soql', 'SELECT Id FROM Account WHERE Name LIKE ''TEST-%''')),
        'expect', '{"key_field": "Name", "pick": ["TEST-1"], "skip": ["TEST-2"]}'::jsonb));

    -- Each case: queue the pre-check, link it, approve it, then record runs by hand.
    for v_case in select * from (values
      ('m', v_multi),
      ('q', (v_multi - 'keep_test_records') || jsonb_build_object('run_tag', 'w4p-s30b-test-s2-ab12', 'steps', c_dels)),
      ('i', v_ins),
      ('u', v_upd)
    ) t(k, req) loop
      v_msg := null; v_pre := null;
      begin v_pre := (public.switchboard_queue_run_request(v_case.req)->>'request_id')::uuid; exception when others then v_msg := sqlerrm; end;
      v_checks := v_checks || jsonb_build_object(v_case.k || '_queued', v_pre is not null);
      if v_pre is null then
        v_checks := v_checks || jsonb_build_object(v_case.k || '_queued_got', v_msg);
        continue;
      end if;
      v_tok := substring(public.switchboard_issue_run_link(v_pre)->>'url' from '/run/([0-9a-f]{64})$');
      v_p := public.switchboard_run_preview(v_tok);
      v_act := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, null)->>'action_id')::uuid;
      update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_act;

      if v_case.k = 'm' then
        -- A stranger first: refused, nothing stored.
        insert into public.switchboard_runs (user_id, action_id, mode, summary, result, finished_at)
        values (c_alex, v_act, 'real', 'test', '{"ok": true, "pass": true, "kept_test_records": {"sandbox": "test-w4p-sb", "objects": [{"object": "Opportunity", "count": 1}, {"object": "Account", "count": 2}]}}', now())
        returning id into v_run;
        v_msg := null;
        begin perform public.switchboard_record_kept_test_records(v_run); exception when others then v_msg := sqlerrm; end;
        v_checks := v_checks || jsonb_build_object('m_stranger_refused', coalesce(v_msg like '%Opportunity ' || c_words || '%', false)
          and (select kept_test_records is null from public.switchboard_run_requests where id = v_pre));
        if not coalesce(v_msg like '%Opportunity ' || c_words || '%', false) then v_checks := v_checks || jsonb_build_object('m_stranger_got', coalesce(v_msg, 'recorded')); end if;
        delete from public.switchboard_runs where id = v_run;
        -- A pass keeping its steps' objects, children first, in another spelling.
        insert into public.switchboard_runs (user_id, action_id, mode, summary, result, finished_at)
        values (c_alex, v_act, 'real', 'test', '{"ok": true, "pass": true, "kept_test_records": {"sandbox": "test-w4p-sb", "objects": [{"object": "contact", "count": 3}, {"object": "Account", "count": 2}]}}', now())
        returning id into v_run;
        v_msg := null; v_out := null;
        begin v_out := public.switchboard_record_kept_test_records(v_run); exception when others then v_msg := sqlerrm; end;
        select kept_test_records into v_kept from public.switchboard_run_requests where id = v_pre;
        v_checks := v_checks || jsonb_build_object('m_pass_recorded_per_step_object', coalesce((v_out->>'recorded')::boolean and (v_out->>'kept')::integer = 5
          and jsonb_array_length(v_kept) = 2
          and v_kept->0->>'object' = 'Contact' and v_kept->0->'count' = '3'::jsonb and v_kept->0->'position' = '0'::jsonb
          and v_kept->0->'left_after_stop' = 'false'::jsonb and v_kept->0->>'run_id' = v_run::text
          and v_kept->1->>'object' = 'Account' and v_kept->1->'count' = '2'::jsonb and v_kept->1->'position' = '1'::jsonb
          and v_kept->1->'left_after_stop' = 'false'::jsonb, false));
        if v_msg is not null then v_checks := v_checks || jsonb_build_object('m_pass_got', v_msg); end if;
        -- What a delete page for it must count: children first, by the run's positions.
        v_checks := v_checks || jsonb_build_object('m_by_object_children_first',
          public.switchboard_kept_by_object(v_kept, null) = '[{"object": "Contact", "count": 3}, {"object": "Account", "count": 2}]'::jsonb);

      elsif v_case.k = 'q' then
        -- Q50: a pass without keep_test_records is refused; a stop at the rehearsal is recorded, left after the stop.
        insert into public.switchboard_runs (user_id, action_id, mode, summary, result, finished_at)
        values (c_alex, v_act, 'real', 'test', '{"ok": true, "pass": true, "kept_test_records": {"sandbox": "test-w4p-sb", "objects": [{"object": "Account", "count": 2}]}}', now())
        returning id into v_run;
        v_msg := null;
        begin perform public.switchboard_record_kept_test_records(v_run); exception when others then v_msg := sqlerrm; end;
        v_checks := v_checks || jsonb_build_object('q_pass_refused', coalesce(v_msg like '%does not keep its TEST records%', false));
        if not coalesce(v_msg like '%does not keep its TEST records%', false) then v_checks := v_checks || jsonb_build_object('q_pass_got', coalesce(v_msg, 'recorded')); end if;
        delete from public.switchboard_runs where id = v_run;
        insert into public.switchboard_runs (user_id, action_id, mode, summary, result, finished_at)
        values (c_alex, v_act, 'real', 'test', '{"ok": true, "pass": false, "failed_check": "rehearsal", "kept_test_records": {"sandbox": "test-w4p-sb", "objects": [{"object": "Contact", "count": 1}, {"object": "Account", "count": 2}]}}', now())
        returning id into v_run;
        v_msg := null; v_out := null;
        begin v_out := public.switchboard_record_kept_test_records(v_run); exception when others then v_msg := sqlerrm; end;
        select kept_test_records into v_kept from public.switchboard_run_requests where id = v_pre;
        v_checks := v_checks || jsonb_build_object('q_stop_recorded_left_after_stop', coalesce((v_out->>'recorded')::boolean
          and jsonb_array_length(v_kept) = 2 and v_kept->0->>'object' = 'Contact' and v_kept->1->>'object' = 'Account'
          and v_kept->0->'left_after_stop' = 'true'::jsonb and v_kept->1->'left_after_stop' = 'true'::jsonb, false));
        if v_msg is not null then v_checks := v_checks || jsonb_build_object('q_stop_got', v_msg); end if;

      elsif v_case.k = 'i' then
        insert into public.switchboard_runs (user_id, action_id, mode, summary, result, finished_at)
        values (c_alex, v_act, 'real', 'test', '{"ok": true, "pass": true, "kept_test_records": {"sandbox": "test-w4p-sb", "objects": [{"object": "Allocation__c", "count": 1}, {"object": "Gift__c", "count": 4}]}}', now())
        returning id into v_run;
        v_msg := null;
        begin perform public.switchboard_record_kept_test_records(v_run); exception when others then v_msg := sqlerrm; end;
        v_checks := v_checks || jsonb_build_object('i_other_object_refused', coalesce(v_msg like '%Allocation__c ' || c_words || '%', false));
        if not coalesce(v_msg like '%Allocation__c ' || c_words || '%', false) then v_checks := v_checks || jsonb_build_object('i_other_got', coalesce(v_msg, 'recorded')); end if;
        delete from public.switchboard_runs where id = v_run;
        insert into public.switchboard_runs (user_id, action_id, mode, summary, result, finished_at)
        values (c_alex, v_act, 'real', 'test', '{"ok": true, "pass": true, "kept_test_records": {"sandbox": "test-w4p-sb", "objects": [{"object": "Gift__c", "count": 4}]}}', now())
        returning id into v_run;
        v_msg := null; v_out := null;
        begin v_out := public.switchboard_record_kept_test_records(v_run); exception when others then v_msg := sqlerrm; end;
        select kept_test_records into v_kept from public.switchboard_run_requests where id = v_pre;
        v_checks := v_checks || jsonb_build_object('i_operation_object_recorded', coalesce((v_out->>'recorded')::boolean
          and jsonb_array_length(v_kept) = 1 and v_kept->0->>'object' = 'Gift__c' and v_kept->0->'position' = '0'::jsonb, false));
        if v_msg is not null then v_checks := v_checks || jsonb_build_object('i_got', v_msg); end if;

      else
        insert into public.switchboard_runs (user_id, action_id, mode, summary, result, finished_at)
        values (c_alex, v_act, 'real', 'test', '{"ok": true, "pass": true, "kept_test_records": {"sandbox": "test-w4p-sb", "objects": [{"object": "Gift__c", "count": 1}, {"object": "Contact", "count": 1}]}}', now())
        returning id into v_run;
        v_msg := null;
        begin perform public.switchboard_record_kept_test_records(v_run); exception when others then v_msg := sqlerrm; end;
        v_checks := v_checks || jsonb_build_object('u_stranger_refused_new_words', coalesce(v_msg like '%Contact ' || c_words || '%', false));
        if not coalesce(v_msg like '%Contact ' || c_words || '%', false) then v_checks := v_checks || jsonb_build_object('u_stranger_got', coalesce(v_msg, 'recorded')); end if;
        delete from public.switchboard_runs where id = v_run;
        insert into public.switchboard_runs (user_id, action_id, mode, summary, result, finished_at)
        values (c_alex, v_act, 'real', 'test', '{"ok": true, "pass": true, "kept_test_records": {"sandbox": "test-w4p-sb", "objects": [{"object": "Gift__c", "count": 2}, {"object": "account", "count": 1}]}}', now())
        returning id into v_run;
        v_msg := null; v_out := null;
        begin v_out := public.switchboard_record_kept_test_records(v_run); exception when others then v_msg := sqlerrm; end;
        select kept_test_records into v_kept from public.switchboard_run_requests where id = v_pre;
        v_checks := v_checks || jsonb_build_object('u_as_before', coalesce((v_out->>'recorded')::boolean
          and jsonb_array_length(v_kept) = 2 and v_kept->0->>'object' = 'Gift__c' and v_kept->1->>'object' = 'Account', false));
        if v_msg is not null then v_checks := v_checks || jsonb_build_object('u_got', v_msg); end if;
      end if;
    end loop;

    -- ---- the comment, the grants and conformance ----
    v_checks := v_checks || jsonb_build_object(
      'comment_names_steps', coalesce(obj_description('public.switchboard_record_kept_test_records(uuid)'::regprocedure, 'pg_proc') like '%operation.steps[].object%', false),
      'comment_keeps_revision_24', coalesce(obj_description('public.switchboard_record_kept_test_records(uuid)'::regprocedure, 'pg_proc') like '%revision 24%', false),
      'grants_service_role_only', has_function_privilege('service_role', 'public.switchboard_record_kept_test_records(uuid)', 'execute')
        and not has_function_privilege('authenticated', 'public.switchboard_record_kept_test_records(uuid)', 'execute')
        and not has_function_privilege('anon', 'public.switchboard_record_kept_test_records(uuid)', 'execute'),
      'conformant', coalesce(public.platform_check_conformance() like 'CONFORMANT%', false));

    v_result := jsonb_build_object(
      'all_passed', not exists (select 1 from jsonb_each(v_checks) where value <> 'true'::jsonb),
      'passed', (select count(*) from jsonb_each(v_checks) where value = 'true'::jsonb),
      'total', (select count(*) from jsonb_each(v_checks) where jsonb_typeof(value) = 'boolean'),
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
