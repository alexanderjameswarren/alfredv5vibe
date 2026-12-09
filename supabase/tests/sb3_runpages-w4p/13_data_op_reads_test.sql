-- sb3_runpages-w4p 2.rp2 s32: h6v test 11 (supabase/tests/sb3_pages-h6v/11_reads_cannot_undo_test.sql, migration 260,
-- spec 17.13 items 0 to 2) rewritten on today's contract: 270's request shapes (an update by operation.values.one, a
-- delete selected by soql, an update selected by ids), 277's shape check (each pre-check with its list-shaped
-- rehearsal block, section 5 revision 22), 270's queue and correction, 276's preview.
-- Dropped: h6v 11's undelete cases (operation.days_left), removed at s51; and its update by operation.field and
-- operation.value, gone at 270.
-- Acting as Alex (auth.uid() from the JWT claims). Runs, links and approvals are made by hand or through the
-- functions; nothing is picked up. Covers:
--   item 0: a data operation naming its pre-check is accepted when only a delete's knock-on counts (children,
--     links_blanked, links_blocking) differ or are left out; still refused for another count, the expected count,
--     the count itself (the total), another operation detail, the selection, the rehearsal and (an update) the values;
--   item 1: the preview's run has reads when the newest run's result.reads is an object, and no reads key when it is
--     a list, a string or left out; run is null with no run;
--   item 2: a wording edit changes undo.cannot_undo (stored, version kept, no evidence or link voided), adds it to an
--     update's pre-check and takes it out again; refused for another undo key, taking it out of a delete, a non-list,
--     an empty list, a blank or non-text sentence, and a check page; a check page's wording edit that leaves it as it
--     was still passes; an allows edit still refuses it; a records edit still takes undo out whole;
--   grants (authenticated, not anon) and conformance.
-- Everything is undone. Not a migration: queue with --test.
-- Result: one row, with all_passed, passed, total, failed and checks.
-- supabase/tests/sb3_runpages-w4p/13_data_op_reads_test.sql

do $$
declare
  c_alex   constant uuid := '26f0707f-b586-4a3e-841c-8c313d6ab1e5';
  c_ready  constant jsonb := '{"answer": "running", "panel": true, "helper": true}';
  c_why    constant jsonb := '{"reason": "r", "items": [{"what": "w", "old": "a", "new": "b"}]}';
  c_prod   constant jsonb := '{"alias": "test-w4p-prod", "org_type": "production", "role": "target"}';
  c_sb     constant jsonb := '{"alias": "test-w4p-sb", "org_type": "sandbox", "role": "rehearsal"}';
  c_steps  constant jsonb := '[{"code": "count_listed"}, {"code": "login_can_change"}, {"code": "list_automation"}, {"code": "save_backup"},
                              {"code": "create_test"}, {"code": "rehearse_operation"}, {"code": "rehearse_undo"}, {"code": "delete_test"}]';
  c_reh    constant jsonb := $j${"test_records": [{"object": "Gift__c", "soql": "SELECT Id, Name FROM Gift__c WHERE Name LIKE 'TEST-%'"}],
                              "expect": {"key_field": "Name", "pick": ["TEST-1"], "skip": ["TEST-2"]}}$j$;
  c_soql   constant jsonb := $j${"kind": "soql", "text": "The void gifts diagnosis found.", "where": "Status__c = 'Void'"}$j$;
  c_ids3   constant jsonb := '{"kind": "ids", "text": "3 ids", "ids": ["a0B000000000001", "a0B000000000002", "a0B000000000003"]}';
  c_ids4   constant jsonb := '{"kind": "ids", "text": "4 ids", "ids": ["a0B000000000001", "a0B000000000002", "a0B000000000003", "a0B000000000004"]}';
  c_reads  constant jsonb := '{"knock_on_counts": {"children": 11, "links_blanked": 3, "links_blocking": 0}, "undo_until": "2026-12-13T07:07:00Z"}';
  c_reads2 constant jsonb := '{"knock_on_counts": {"children": 12, "links_blanked": 4, "links_blocking": 1}}';
  v_checks jsonb := '{}'::jsonb;
  v_result jsonb;
  v_msg    text;
  v_ev     jsonb;
  v_base   jsonb;
  v_del    jsonb;
  v_upd    jsonb;
  v_dop    jsonb;
  v_out    jsonb;
  v_p      jsonb;
  v_tok    text;
  v_tok2   text;
  v_dpre   uuid;
  v_upre   uuid;
  v_cpre   uuid;
  v_epre   uuid;
  v_act    uuid;
  v_case   record;
begin
  begin
    perform set_config('request.jwt.claim.sub', c_alex::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_alex, 'role', 'authenticated')::text, true);
    v_ev := (select jsonb_agg(jsonb_build_object('check', c.k, 'org', c.o, 'passed_at', now()))
               from (values ('count', 'production'), ('login', 'production'), ('automation', 'production'),
                            ('backup', 'production'), ('sample', 'production'), ('rehearsal', 'sandbox')) c(k, o));
    v_base := jsonb_build_object(
      'page', 'precheck', 'headline', 'W4P TEST: DATA OP READS', 'simulation', false,
      'problem', jsonb_build_object('label', 'P1', 'sentence', 'A test.'),
      'side_effects', 'None, a test.', 'orgs', jsonb_build_array(c_prod, c_sb),
      'rehearsal', c_reh, 'steps', c_steps);
    v_dop := '{"page": "dataop", "steps": [{"code": "write"}]}'::jsonb;

    -- ---- 1. item 0 (h6v 11 section 2): a delete's knock-on counts, selected by soql ----
    v_del := v_base || jsonb_build_object('project_code', 'w4p-13-a', 'run_tag', 'w4p-13-a-s1-ab12',
      'operation', '{"kind": "delete", "object": "Gift__c", "object_label": "Gift"}'::jsonb, 'selected_by', c_soql,
      'counts', '{"expected": 3, "total": 3, "children": 11, "links_blanked": 3, "links_blocking": 0}'::jsonb,
      'undo', '{"cannot_undo": ["The links the delete blanks stay blank."]}'::jsonb);
    v_dpre := (public.switchboard_queue_run_request(v_del)->>'request_id')::uuid;
    update public.switchboard_run_requests set evidence = v_ev where id = v_dpre;
    for v_case in select * from (values
        ('delete_knock_on_differ', '{"expected": 3, "total": 3, "children": 12, "links_blanked": 4, "links_blocking": 1}'::jsonb),
        ('delete_knock_on_left_out', '{"expected": 3, "total": 3}'::jsonb)) t(name, cnt) loop
      v_msg := null; v_out := null;
      begin
        v_out := public.switchboard_queue_run_request(v_del || v_dop || jsonb_build_object('pre_check_request_id', v_dpre, 'counts', v_case.cnt));
      exception when others then v_msg := sqlerrm; end;
      v_checks := v_checks || jsonb_build_object(v_case.name, coalesce(v_msg is null and (v_out->>'copied_checks')::integer = 6, false));
      if v_msg is not null then v_checks := v_checks || jsonb_build_object(v_case.name || '_got', v_msg); end if;
    end loop;
    -- h6v 11 section 2's two count refusals; section 1's other-detail refusal, moved from the undelete to the delete;
    -- and 270's selection and rehearsal (7b.1 contract 5), new here.
    for v_case in select * from (values
        ('delete_other_count_still_refused', v_del || '{"counts": {"expected": 3, "total": 3, "children": 12, "update": 5}}'::jsonb, '%checked: the count. Queue%'),
        ('delete_expected_still_refused', v_del || '{"counts": {"expected": 4, "total": 3, "children": 11}}'::jsonb, '%checked: the count. Queue%'),
        -- h6v 11 section 1's count itself (undelete_count_still_refused), on the delete: the total differs.
        ('delete_total_still_refused', v_del || '{"counts": {"expected": 3, "total": 4, "children": 11}}'::jsonb, '%checked: the count. Queue%'),
        ('delete_other_detail_still_refused', jsonb_set(v_del, '{operation,external_id}', '"Ext__c"'),
         '%checked: the operation''s other details (external id, steps, writes, class). Queue%'),
        ('delete_selection_refused', jsonb_set(v_del, '{selected_by,where}', to_jsonb('Status__c = ''Open'''::text)), '%checked: the selection. Queue%'),
        ('delete_rehearsal_refused', jsonb_set(v_del, '{rehearsal,expect,pick}', '["TEST-3"]'), '%checked: the rehearsal. Queue%')) t(name, req, pat) loop
      v_msg := null;
      begin perform public.switchboard_queue_run_request(v_case.req || v_dop || jsonb_build_object('pre_check_request_id', v_dpre));
      exception when others then v_msg := sqlerrm; end;
      v_checks := v_checks || jsonb_build_object(v_case.name, coalesce(v_msg like v_case.pat, false));
      if not coalesce(v_msg like v_case.pat, false) then v_checks := v_checks || jsonb_build_object(v_case.name || '_got', coalesce(v_msg, 'queued')); end if;
    end loop;

    -- ---- 2. item 0 (h6v 11 section 1's value refusal, on 270's values): an update by values.one, selected by ids ----
    v_upd := v_base || jsonb_build_object('project_code', 'w4p-13-b', 'run_tag', 'w4p-13-b-s1-ab12',
      'operation', '{"kind": "update", "object": "Gift__c", "values": {"one": {"fields": {"Campaign__c": "Spring"}}}}'::jsonb,
      'selected_by', c_ids3, 'counts', '{"expected": 3, "total": 3}'::jsonb);
    v_upre := (public.switchboard_queue_run_request(v_upd)->>'request_id')::uuid;
    update public.switchboard_run_requests set evidence = v_ev where id = v_upre;
    v_msg := null; v_out := null;
    begin v_out := public.switchboard_queue_run_request(v_upd || v_dop || jsonb_build_object('pre_check_request_id', v_upre));
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('update_same_values_accepted', coalesce(v_msg is null and (v_out->>'copied_checks')::integer = 6, false));
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('update_same_values_got', v_msg); end if;
    v_msg := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(v_upd, '{operation,values,one,fields,Campaign__c}', '"Autumn"')
                                                        || v_dop || jsonb_build_object('pre_check_request_id', v_upre));
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('update_values_refused', coalesce(v_msg like '%checked: the values. Queue%', false));
    if not coalesce(v_msg like '%checked: the values. Queue%', false) then v_checks := v_checks || jsonb_build_object('update_values_got', coalesce(v_msg, 'queued')); end if;

    -- ---- 3. item 1 (h6v 11 section 3): the preview's run.reads ----
    v_cpre := (public.switchboard_queue_run_request(v_del || '{"project_code": "w4p-13-c", "run_tag": "w4p-13-c-s1-ab12"}'::jsonb)->>'request_id')::uuid;
    v_tok := substring(public.switchboard_issue_run_link(v_cpre)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tok);
    v_checks := v_checks || jsonb_build_object('preview_no_run', (v_p->'run') is null or jsonb_typeof(v_p->'run') = 'null');
    v_act := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, null)->>'action_id')::uuid;
    update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_act;
    v_p := public.switchboard_run_preview(v_tok);
    v_checks := v_checks || jsonb_build_object('preview_action_no_run_no_reads', coalesce(jsonb_typeof(v_p->'run') = 'object' and not ((v_p->'run') ? 'reads'), false));
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'test', jsonb_build_object('ok', true, 'pass', true, 'reads', c_reads), now() + interval '1 second', now() + interval '1 second');
    v_p := public.switchboard_run_preview(v_tok);
    v_checks := v_checks || jsonb_build_object('preview_reads_object', (v_p->'run'->'reads') is not distinct from c_reads);
    v_checks := v_checks || jsonb_build_object('preview_reads_keeps_ok_pass', coalesce((v_p->'run'->>'ok') = 'true' and (v_p->'run'->>'pass') = 'true', false));
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'test', jsonb_build_object('ok', true, 'pass', true, 'reads', c_reads2), now() + interval '2 seconds', now() + interval '2 seconds');
    v_p := public.switchboard_run_preview(v_tok);
    v_checks := v_checks || jsonb_build_object('preview_reads_newest_run', (v_p->'run'->'reads') is not distinct from c_reads2);
    for v_case in select * from (values (3, 'preview_reads_list', '{"ok": true, "pass": true, "reads": [1]}'::jsonb),
                                        (4, 'preview_reads_string', '{"ok": true, "pass": true, "reads": "x"}'::jsonb),
                                        (5, 'preview_reads_left_out', '{"ok": true, "pass": true}'::jsonb)) t(n, name, res) loop
      insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
      values (c_alex, v_act, 'real', 'test', v_case.res, now() + make_interval(secs => v_case.n), now() + make_interval(secs => v_case.n));
      v_p := public.switchboard_run_preview(v_tok);
      v_checks := v_checks || jsonb_build_object(v_case.name, coalesce(jsonb_typeof(v_p->'run') = 'object' and not ((v_p->'run') ? 'reads'), false));
    end loop;

    -- ---- 4. item 2 (h6v 11 section 4): a wording edit's undo.cannot_undo, on the delete pre-check ----
    v_tok2 := substring(public.switchboard_issue_run_link(v_dpre)->>'url' from '/run/([0-9a-f]{64})$');
    v_msg := null; v_out := null;
    begin
      v_out := public.switchboard_correct_run_request(v_dpre, 'wording', v_del || '{"headline": "W4P TEST: DATA OP READS, REWORDED", "undo": {"cannot_undo": ["One.", "Two."]}}'::jsonb, c_why);
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('wording_changes_cannot_undo', coalesce(v_msg is null
      and (v_out->>'version')::integer = 1 and (v_out->>'voided_checks')::integer = 0 and (v_out->>'voided_links')::integer = 0
      and (select (request->'undo'->'cannot_undo') = '["One.", "Two."]'::jsonb and version = 1 and page = 'precheck'
                  and not exists (select 1 from jsonb_array_elements(evidence) e where e ? 'voided')
             from public.switchboard_run_requests where id = v_dpre)
      and (select voided_at is null from public.switchboard_run_links
            where request_id = v_dpre and token_hash = encode(sha256(convert_to(v_tok2, 'UTF8')), 'hex')), false));
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('wording_changes_cannot_undo_got', v_msg); end if;
    for v_case in select * from (values
        ('wording_other_undo_key_refused', 'wording', v_del || '{"undo": {"cannot_undo": ["One."], "text": "X"}}'::jsonb, '%(it changed undo)%'),
        ('wording_delete_take_out_refused', 'wording', v_del - 'undo', '%never takes undo.cannot_undo out%'),
        -- h6v s38f: null is stripped, leaving undo {} on the new side, while the stored side's undo (cannot_undo only)
        -- is taken out whole; so the diff names undo, before the take-out rule is reached. Still refused.
        ('wording_delete_null_refused', 'wording', v_del || '{"undo": {"cannot_undo": null}}'::jsonb, '%a wording edit changes only the headline, side effects, problem wording or what diagnosis allows (it changed undo)%'),
        ('wording_not_list_refused', 'wording', v_del || '{"undo": {"cannot_undo": "One."}}'::jsonb, '%undo.cannot_undo must be a list%'),
        ('wording_empty_list_refused', 'wording', v_del || '{"undo": {"cannot_undo": []}}'::jsonb, '%undo.cannot_undo must be a list%'),
        ('wording_blank_refused', 'wording', v_del || '{"undo": {"cannot_undo": ["One.", " "]}}'::jsonb, '%undo.cannot_undo must be a list%'),
        ('wording_not_text_refused', 'wording', v_del || '{"undo": {"cannot_undo": ["One.", 2]}}'::jsonb, '%undo.cannot_undo must be a list%'),
        ('allows_still_refuses_cannot_undo', 'allows', v_del || '{"undo": {"cannot_undo": ["Three."]}}'::jsonb, '%(it changed undo.cannot_undo)%'),
        ('wording_other_key_still_refused', 'wording', v_del || '{"undo": {"cannot_undo": ["Three."]}, "keep_test_records": true}'::jsonb, '%(it changed keep_test_records)%')
      ) t(name, kind, req, pat) loop
      v_msg := null;
      begin perform public.switchboard_correct_run_request(v_dpre, v_case.kind, v_case.req, c_why);
      exception when others then v_msg := sqlerrm; end;
      v_checks := v_checks || jsonb_build_object(v_case.name, coalesce(v_msg like v_case.pat, false));
      if not coalesce(v_msg like v_case.pat, false) then v_checks := v_checks || jsonb_build_object(v_case.name || '_got', coalesce(v_msg, 'accepted')); end if;
    end loop;
    v_checks := v_checks || jsonb_build_object('refusals_left_cannot_undo', coalesce((select (request->'undo'->'cannot_undo') = '["One.", "Two."]'::jsonb
                                                                                       from public.switchboard_run_requests where id = v_dpre), false));
    -- An update's pre-check: added, taken out; a records edit still takes undo out whole.
    v_upd := v_upd || '{"project_code": "w4p-13-d", "run_tag": "w4p-13-d-s1-ab12"}'::jsonb;
    v_epre := (public.switchboard_queue_run_request(v_upd)->>'request_id')::uuid;
    v_msg := null;
    begin perform public.switchboard_correct_run_request(v_epre, 'wording', v_upd || '{"undo": {"cannot_undo": ["One."]}}'::jsonb, c_why);
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('update_wording_adds', coalesce(v_msg is null
      and (select (request->'undo') = '{"cannot_undo": ["One."]}'::jsonb from public.switchboard_run_requests where id = v_epre), false));
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('update_wording_adds_got', v_msg); end if;
    v_msg := null;
    begin perform public.switchboard_correct_run_request(v_epre, 'wording', v_upd, c_why);
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('update_wording_takes_out', coalesce(v_msg is null
      and (select not (request ? 'undo') from public.switchboard_run_requests where id = v_epre), false));
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('update_wording_takes_out_got', v_msg); end if;
    v_msg := null;
    begin perform public.switchboard_correct_run_request(v_epre, 'records',
            v_upd || jsonb_build_object('counts', '{"expected": 4, "total": 4}'::jsonb, 'selected_by', c_ids4,
                                        'undo', '{"cannot_undo": ["Any."], "text": "Y"}'::jsonb), c_why);
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('records_still_takes_undo_whole', coalesce(v_msg is null
      and (select (request->'undo') = '{"cannot_undo": ["Any."], "text": "Y"}'::jsonb and page = 'correction' from public.switchboard_run_requests where id = v_epre), false));
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('records_still_takes_undo_whole_got', v_msg); end if;
    -- A check page (made by hand; a check carries no rehearsal, so it is taken out of the row and the edits):
    -- cannot_undo refused when changed; a wording edit that leaves it as it was passes.
    update public.switchboard_run_requests set page = 'check', base_page = 'check', request = request - 'rehearsal' where id = v_epre;
    v_msg := null;
    begin perform public.switchboard_correct_run_request(v_epre, 'wording',
            (v_upd - 'rehearsal') || jsonb_build_object('counts', '{"expected": 4, "total": 4}'::jsonb, 'selected_by', c_ids4,
                                                        'undo', '{"cannot_undo": ["Changed."], "text": "Y"}'::jsonb), c_why);
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('check_page_cannot_undo_refused',
      coalesce(v_msg like '%goes only on a pre-check, data operation or correction page; leave it as it was on a check page%', false));
    if not coalesce(v_msg like '%goes only on a pre-check, data operation or correction page; leave it as it was on a check page%', false) then
      v_checks := v_checks || jsonb_build_object('check_page_cannot_undo_got', coalesce(v_msg, 'accepted'));
    end if;
    v_msg := null;
    begin perform public.switchboard_correct_run_request(v_epre, 'wording',
            (v_upd - 'rehearsal') || jsonb_build_object('headline', 'W4P TEST: DATA OP READS, CHECK', 'counts', '{"expected": 4, "total": 4}'::jsonb,
                                                        'selected_by', c_ids4, 'undo', '{"cannot_undo": ["Any."], "text": "Y"}'::jsonb), c_why);
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('check_page_unchanged_cannot_undo_passes', v_msg is null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('check_page_unchanged_got', v_msg); end if;

    -- ---- 5. grants and conformance ----
    v_checks := v_checks || jsonb_build_object('grants', coalesce(
      has_function_privilege('authenticated', 'public.switchboard_queue_run_request(jsonb)', 'execute')
      and has_function_privilege('authenticated', 'public.switchboard_run_preview(text)', 'execute')
      and has_function_privilege('authenticated', 'public.switchboard_correct_run_request(uuid, text, jsonb, jsonb)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_queue_run_request(jsonb)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_run_preview(text)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_correct_run_request(uuid, text, jsonb, jsonb)', 'execute'), false));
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
