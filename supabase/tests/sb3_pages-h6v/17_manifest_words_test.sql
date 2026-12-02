-- sb3_pages-h6v s49 (task 6.pg2a): migration 266 (spec 17.28.5), the module's manifests through a correction and its
-- return. Acting as Alex (auth.uid() from the JWT claims). Update pre-checks (projects h6v-266-a to e) are queued and
-- corrected through the functions; each return's run is made by hand.
-- Covers:
--   a: a records correction that changes the manifest and sends base_manifest is accepted (261 refused it); stored on
--      the correction page with both, the request's own steps as base_steps;
--   b: a wording edit on the correction page with no base_manifest keeps the stored one; one that sends a new one
--      replaces it;
--   c: a key outside c_words is still refused, named;
--   d: the rerun passes: back on the pre-check, its own steps, base_manifest as the manifest, no base_manifest left;
--   e: a correction with a manifest and no base_manifest: on return the correction's manifest is taken out;
--   f: a wording edit on a pre-check page may change manifest and rerun_manifest; a base_manifest it sends is dropped;
--   g: a second correction that reruns a check, on a correction page, sending no base_manifest: the stored one goes;
--   h: a request with no manifests, corrected and returned, has none (as before 266);
--   the comments, grants and conformance.
-- Everything is undone. Run after the migration with --test.
-- Result: one row, with all_passed, failed and checks.
-- supabase/tests/sb3_pages-h6v/17_manifest_words_test.sql

do $$
declare
  c_alex   constant uuid := '26f0707f-b586-4a3e-841c-8c313d6ab1e5';
  c_ready  constant jsonb := '{"answer": "running", "panel": true, "helper": true}';
  c_why    constant jsonb := '{"reason": "A test.", "items": [{"what": "Records", "old": "3", "new": "4"}]}';
  c_words  constant jsonb := '{"reason": "Wording.", "items": [{"what": "Headline", "old": "a", "new": "b"}]}';
  c_steps  constant jsonb := '[{"code": "count_listed"}, {"code": "login_can_change"}, {"code": "list_automation"}, {"code": "save_backup"}, {"code": "create_test"}, {"code": "rehearse_operation"}, {"code": "rehearse_undo"}, {"code": "delete_test"}]';
  c_rerun  constant jsonb := '[{"code": "count_listed"}, {"code": "save_backup"}]';
  c_passed constant jsonb := '{"ok": true, "pass": true, "checks": [{"check": "count", "org": "production"}, {"check": "backup", "org": "production"}, {"check": "sample", "org": "production"}]}';
  c_m0     constant jsonb := '{"version": 1, "identity_line": "m0, as queued"}';
  c_m1     constant jsonb := '{"version": 1, "identity_line": "m1, the correction"}';
  c_m2     constant jsonb := '{"version": 1, "identity_line": "m2, the correction reworded"}';
  c_m3     constant jsonb := '{"version": 1, "identity_line": "m3, a second correction"}';
  c_b1     constant jsonb := '{"version": 1, "identity_line": "b1, the pre-check it returns to"}';
  c_b2     constant jsonb := '{"version": 1, "identity_line": "b2, a reworded base"}';
  c_r1     constant jsonb := '{"version": 1, "identity_line": "r1, a rerun manifest"}';
  v_checks jsonb := '{}'::jsonb;
  v_result jsonb;
  v_base   jsonb;
  v_req    jsonb;
  v_fix    jsonb;
  v_row    jsonb;
  v_p      jsonb;
  v_tok    text;
  v_id     uuid;
  v_act    uuid;
  v_run    uuid;
  v_msg    text;
  v_state  text;
begin
  begin
    perform set_config('request.jwt.claim.sub', c_alex::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_alex, 'role', 'authenticated')::text, true);
    v_base := jsonb_build_object('page', 'precheck', 'headline', 'TEST: 266', 'simulation', false,
      'problem', '{"label": "P1", "sentence": "A test."}'::jsonb, 'side_effects', 'None, a test.',
      'orgs', '[{"alias": "test-prod", "org_type": "production", "role": "target"}, {"alias": "test-sb", "org_type": "sandbox", "role": "rehearsal"}]'::jsonb,
      'operation', '{"kind": "update", "object": "Gift__c", "field": "Campaign__c", "value": "X"}'::jsonb,
      'selected_by', '{"kind": "ids", "text": "3 ids"}'::jsonb, 'counts', '{"expected": 3, "total": 3}'::jsonb, 'steps', c_steps);

    -- ---- a: a records correction with a changed manifest and a base_manifest ----
    v_req := v_base || jsonb_build_object('project_code', 'h6v-266-a', 'run_tag', 'h6v-266-a-s1-ab12', 'manifest', c_m0);
    v_id := (public.switchboard_queue_run_request(v_req)->>'request_id')::uuid;
    v_fix := v_req || jsonb_build_object('selected_by', '{"kind": "ids", "text": "4 ids"}'::jsonb, 'counts', '{"expected": 4, "total": 4}'::jsonb,
                                         'steps', c_rerun, 'manifest', c_m1, 'base_manifest', c_b1);
    v_msg := null;
    begin perform public.switchboard_correct_run_request(v_id, 'records', v_fix, c_why);
    exception when others then v_msg := sqlerrm; end;
    select request into v_row from public.switchboard_run_requests where id = v_id;
    v_checks := v_checks || jsonb_build_object('a_records_with_manifest_accepted', v_msg is null,
      'a_stored_on_correction_page', coalesce(v_row->>'page' = 'correction' and v_row->'manifest' = c_m1 and v_row->'base_manifest' = c_b1
                                              and v_row->'base_steps' = c_steps and v_row->'steps' = c_rerun, false));

    -- ---- b: wording edits on the correction page ----
    perform public.switchboard_correct_run_request(v_id, 'wording', (v_fix - 'base_manifest') || jsonb_build_object('manifest', c_m2, 'headline', 'TEST: 266 REWORDED'), c_words);
    select request into v_row from public.switchboard_run_requests where id = v_id;
    v_checks := v_checks || jsonb_build_object('b_wording_keeps_stored_base_manifest',
      coalesce(v_row->'manifest' = c_m2 and v_row->'base_manifest' = c_b1 and v_row->>'page' = 'correction' and v_row->'base_steps' = c_steps, false));
    perform public.switchboard_correct_run_request(v_id, 'wording', v_fix || jsonb_build_object('manifest', c_m2, 'base_manifest', c_b2, 'headline', 'TEST: 266 REWORDED'), c_words);
    select request into v_row from public.switchboard_run_requests where id = v_id;
    v_checks := v_checks || jsonb_build_object('b_wording_replaces_base_manifest_it_sends', coalesce(v_row->'base_manifest' = c_b2, false));

    -- ---- c: a key outside c_words is still refused ----
    v_msg := null; v_state := null;
    begin perform public.switchboard_correct_run_request(v_id, 'records', v_fix || '{"keep_test_records": true}'::jsonb, c_why);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    v_checks := v_checks || jsonb_build_object('c_key_outside_words_refused', coalesce(v_state = '23514' and v_msg like '%it also changed keep_test_records%', false));

    -- ---- d: the rerun passes and the request returns with base_manifest as its manifest ----
    v_tok := substring(public.switchboard_issue_run_link(v_id)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tok);
    v_act := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, null)->>'action_id')::uuid;
    update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_act;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'test', c_passed, now() + interval '1 second', now() + interval '1 second') returning id into v_run;
    perform public.switchboard_record_run_evidence(v_run);
    select request into v_row from public.switchboard_run_requests where id = v_id;
    v_checks := v_checks || jsonb_build_object('d_return_takes_base_manifest',
      coalesce(v_row->>'page' = 'precheck' and v_row->'manifest' = c_b2 and not (v_row ? 'base_manifest') and v_row->'steps' = c_steps
               and not (v_row ? 'base_steps'), false));

    -- ---- e: no base_manifest: the correction's manifest is taken out on return ----
    v_req := v_base || jsonb_build_object('project_code', 'h6v-266-e', 'run_tag', 'h6v-266-e-s1-ab12', 'manifest', c_m0);
    v_id := (public.switchboard_queue_run_request(v_req)->>'request_id')::uuid;
    perform public.switchboard_correct_run_request(v_id, 'records',
      v_req || jsonb_build_object('selected_by', '{"kind": "ids", "text": "4 ids"}'::jsonb, 'counts', '{"expected": 4, "total": 4}'::jsonb, 'steps', c_rerun, 'manifest', c_m1), c_why);
    v_tok := substring(public.switchboard_issue_run_link(v_id)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tok);
    v_act := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, null)->>'action_id')::uuid;
    update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_act;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'test', c_passed, now() + interval '1 second', now() + interval '1 second') returning id into v_run;
    perform public.switchboard_record_run_evidence(v_run);
    select request into v_row from public.switchboard_run_requests where id = v_id;
    v_checks := v_checks || jsonb_build_object('e_return_without_base_manifest_drops_manifest',
      coalesce(v_row->>'page' = 'precheck' and not (v_row ? 'manifest') and v_row->'steps' = c_steps, false));

    -- ---- f: a wording edit on a pre-check page ----
    v_req := v_base || jsonb_build_object('project_code', 'h6v-266-f', 'run_tag', 'h6v-266-f-s1-ab12', 'manifest', c_m0);
    v_id := (public.switchboard_queue_run_request(v_req)->>'request_id')::uuid;
    v_msg := null;
    begin perform public.switchboard_correct_run_request(v_id, 'wording',
      v_req || jsonb_build_object('manifest', c_m2, 'rerun_manifest', c_r1, 'base_manifest', c_b1, 'headline', 'TEST: 266 F'), c_words);
    exception when others then v_msg := sqlerrm; end;
    select request into v_row from public.switchboard_run_requests where id = v_id;
    v_checks := v_checks || jsonb_build_object('f_wording_changes_manifests', coalesce(v_msg is null and v_row->'manifest' = c_m2 and v_row->'rerun_manifest' = c_r1, false),
      'f_base_manifest_off_correction_dropped', coalesce(v_msg is null and v_row->>'page' = 'precheck' and not (v_row ? 'base_manifest'), false));

    -- ---- g: a second rerun correction on a correction page, with no base_manifest ----
    v_req := v_base || jsonb_build_object('project_code', 'h6v-266-g', 'run_tag', 'h6v-266-g-s1-ab12', 'manifest', c_m0);
    v_id := (public.switchboard_queue_run_request(v_req)->>'request_id')::uuid;
    v_fix := v_req || jsonb_build_object('selected_by', '{"kind": "ids", "text": "4 ids"}'::jsonb, 'counts', '{"expected": 4, "total": 4}'::jsonb,
                                         'steps', c_rerun, 'manifest', c_m1, 'base_manifest', c_b1);
    perform public.switchboard_correct_run_request(v_id, 'records', v_fix, c_why);
    perform public.switchboard_correct_run_request(v_id, 'records',
      (v_fix - 'base_manifest') || jsonb_build_object('selected_by', '{"kind": "ids", "text": "5 ids"}'::jsonb, 'counts', '{"expected": 5, "total": 5}'::jsonb, 'manifest', c_m3),
      '{"reason": "A test.", "items": [{"what": "Records", "old": "4", "new": "5"}]}'::jsonb);
    select request into v_row from public.switchboard_run_requests where id = v_id;
    v_checks := v_checks || jsonb_build_object('g_second_rerun_drops_stale_base_manifest',
      coalesce(v_row->>'page' = 'correction' and v_row->'manifest' = c_m3 and not (v_row ? 'base_manifest') and v_row->'base_steps' = c_steps, false));

    -- ---- h: no manifests at all, as before 266 ----
    v_req := v_base || jsonb_build_object('project_code', 'h6v-266-h', 'run_tag', 'h6v-266-h-s1-ab12');
    v_id := (public.switchboard_queue_run_request(v_req)->>'request_id')::uuid;
    perform public.switchboard_correct_run_request(v_id, 'records',
      v_req || jsonb_build_object('selected_by', '{"kind": "ids", "text": "4 ids"}'::jsonb, 'counts', '{"expected": 4, "total": 4}'::jsonb, 'steps', c_rerun), c_why);
    v_tok := substring(public.switchboard_issue_run_link(v_id)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tok);
    v_act := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, null)->>'action_id')::uuid;
    update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_act;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'test', c_passed, now() + interval '1 second', now() + interval '1 second') returning id into v_run;
    perform public.switchboard_record_run_evidence(v_run);
    select request into v_row from public.switchboard_run_requests where id = v_id;
    v_checks := v_checks || jsonb_build_object('h_no_manifests_unchanged',
      coalesce(v_row->>'page' = 'precheck' and not (v_row ?| array['manifest', 'base_manifest', 'rerun_manifest']) and v_row->'steps' = c_steps, false));

    -- ---- comments, grants and conformance ----
    v_checks := v_checks || jsonb_build_object(
      'comment_correct_says_266', coalesce(position('266:' in coalesce(obj_description('public.switchboard_correct_run_request(uuid, text, jsonb, jsonb)'::regprocedure, 'pg_proc'), '')) > 0, false),
      'comment_evidence_says_266', coalesce(position('266:' in coalesce(obj_description('public.switchboard_record_run_evidence(uuid)'::regprocedure, 'pg_proc'), '')) > 0, false),
      'grants_correct', coalesce(has_function_privilege('authenticated', 'public.switchboard_correct_run_request(uuid, text, jsonb, jsonb)', 'execute')
        and not has_function_privilege('anon', 'public.switchboard_correct_run_request(uuid, text, jsonb, jsonb)', 'execute'), false),
      'grants_evidence', coalesce(has_function_privilege('service_role', 'public.switchboard_record_run_evidence(uuid)', 'execute')
        and not has_function_privilege('authenticated', 'public.switchboard_record_run_evidence(uuid)', 'execute')
        and not has_function_privilege('anon', 'public.switchboard_record_run_evidence(uuid)', 'execute'), false),
      'conformant', coalesce(public.platform_check_conformance() like 'CONFORMANT%', false));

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
