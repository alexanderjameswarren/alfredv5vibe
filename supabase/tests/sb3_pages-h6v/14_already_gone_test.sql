-- sb3_pages-h6v s43: migration 263 (spec 17.22), remove.already_gone. Acting as Alex (auth.uid() from the JWT claims).
-- Seven logic data operations (projects h6v-263-o, g, c, f, p, k, r) are queued and approved through the functions;
-- each stopped and left its class and its Id file (k: its class only, the file deleted). Each gets two removal pages
-- of the steps that fit; the first is approved and its run made by hand. Covers:
--   item 2 (record_run_outcome): the old remove shape (no already_gone) still kept; everything found already gone; the
--     class found gone and the file deleted; the class removed and the file found gone; the class found gone and the
--     file left; a class-only page finding the class gone; a file-only page finding the file gone; refused: already_gone
--     not a list, over 50 names, a blank, a long or a non-string name, an extra key, a name in both lists, a file found
--     gone but reported deleted or left, none with no file found gone, a file found gone on a page with none to delete,
--     a class named on a file-only page;
--   item 1 (what is left): still_left on the removal page and the logic row after each; queue refuses once nothing is
--     left, and takes a file-only page once the class was found gone; consume and retry refuse a page queued before;
--   the comments, grants and conformance.
-- Everything is undone. Run after the migration with --test.
-- Result: one row, with all_passed, failed and checks.
-- supabase/tests/sb3_pages-h6v/14_already_gone_test.sql

do $$
declare
  c_alex   constant uuid := '26f0707f-b586-4a3e-841c-8c313d6ab1e5';
  c_ready  constant jsonb := '{"answer": "running", "panel": true, "helper": true}';
  c_prod   constant jsonb := '{"alias": "test-prod", "org_type": "production", "role": "target"}';
  c_sb     constant jsonb := '{"alias": "test-sb", "org_type": "sandbox", "role": "rehearsal"}';
  c_commit constant text := '4f9c2ab71d03e5c8';
  c_pre_steps constant jsonb := '[{"code": "count_filter"}, {"code": "login_can_change"}, {"code": "list_automation"}, {"code": "save_backup"}, {"code": "confirm_sandbox_code"}, {"code": "run_sandbox_tests"}, {"code": "create_test"}, {"code": "rehearse_operation"}, {"code": "check_predicted"}, {"code": "check_search_count"}, {"code": "rehearse_remove"}, {"code": "delete_test"}]';
  c_ids_steps constant jsonb := '[{"code": "still_match_backup"}, {"code": "login_can_write"}, {"code": "automation_unchanged"}, {"code": "validate_class"}, {"code": "deploy_class"}, {"code": "confirm_reviewed_code"}, {"code": "type_count"}, {"code": "upload_ids"}, {"code": "write"}, {"code": "read_back"}, {"code": "remove_class"}, {"code": "delete_id_file"}, {"code": "save_results"}]';
  c_full   constant jsonb := '[{"code": "find_kept_class"}, {"code": "validate_removal"}, {"code": "type_count"}, {"code": "remove_class"}, {"code": "delete_id_file"}, {"code": "confirm_gone"}, {"code": "save_results"}]';
  c_cls_only constant jsonb := '[{"code": "find_kept_class"}, {"code": "validate_removal"}, {"code": "type_count"}, {"code": "remove_class"}, {"code": "confirm_gone"}, {"code": "save_results"}]';
  c_file   constant jsonb := '[{"code": "find_kept_class"}, {"code": "type_count"}, {"code": "delete_id_file"}, {"code": "confirm_gone"}, {"code": "save_results"}]';
  -- Each case: its code, the removal page's remove (@FILE@ is its Id file's name; null for the refusals case), and
  -- what is left after it on both rows.
  c_cases  constant jsonb := '[
    {"c": "o", "remove": {"removed": ["TestFixBatch", "TestFixBatchTest"], "test_count": 3, "id_file": "deleted"}, "left": {"class": false, "id_file": false}},
    {"c": "g", "remove": {"removed": [], "already_gone": ["TestFixBatch", "TestFixBatchTest", "@FILE@"], "test_count": 0, "id_file": "none"}, "left": {"class": false, "id_file": false}},
    {"c": "c", "remove": {"removed": [], "already_gone": ["TestFixBatch", "TestFixBatchTest"], "test_count": 0, "id_file": "deleted"}, "left": {"class": false, "id_file": false}},
    {"c": "f", "remove": {"removed": ["TestFixBatch", "TestFixBatchTest"], "already_gone": ["@FILE@"], "test_count": 3, "id_file": "none"}, "left": {"class": false, "id_file": false}},
    {"c": "p", "remove": {"removed": [], "already_gone": ["TestFixBatch", "TestFixBatchTest"], "test_count": 0, "id_file": "left"}, "left": {"class": false, "id_file": true}},
    {"c": "k", "remove": {"removed": [], "already_gone": ["TestFixBatch", "TestFixBatchTest"], "test_count": 0, "id_file": "none"}, "left": {"class": false, "id_file": false}},
    {"c": "r", "remove": null, "left": {"class": true, "id_file": true}}]';
  v_checks jsonb := '{}'::jsonb;
  v_result jsonb;
  v_msg    text;
  v_state  text;
  v_ev     jsonb;
  v_cls    jsonb;
  v_lp     jsonb;
  v_req    jsonb;
  v_rmv    jsonb;
  v_case   jsonb;
  v_ref    jsonb;
  v_p      jsonb;
  v_p2     jsonb;
  v_ids    jsonb := '{}'::jsonb;
  v_c      text;
  v_fname  text;
  v_tok    text;
  v_tok2   text;
  v_pre    uuid;
  v_dop    uuid;
  v_rev    uuid;
  v_rm1    uuid;
  v_rm2    uuid;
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
                                'files', '["force-app/main/default/classes/TestFixBatch.cls"]'::jsonb);
    v_lp := jsonb_build_object(
      'page', 'precheck', 'headline', 'TEST: 263', 'simulation', false,
      'problem', '{"label": "P1", "sentence": "A test."}'::jsonb, 'side_effects', 'None, a test.',
      'orgs', jsonb_build_array(c_prod, c_sb),
      'operation', jsonb_build_object('kind', 'logic', 'object', 'Gift__c', 'object_label', 'Gift', 'fields', '["Stage__c"]'::jsonb, 'class', v_cls),
      'selected_by', '{"kind": "filter", "text": "Pledged gifts."}'::jsonb,
      'counts', '{"expected": 3, "total": 3}'::jsonb,
      'temp_code', '{"delete_after": true, "from": "client", "removal_test": "TestOtherTest"}'::jsonb,
      'predicted', '{"test_records": [{"label": "T1", "before": {"Stage__c": "Pledged"}, "after": {"Stage__c": "Received"}}], "counts": {"before": 3, "goal": 3, "knock_on": 0}}'::jsonb,
      'undo', '{"level": "backup_only", "cannot_undo": ["Rollups recalculate twice."]}'::jsonb,
      'steps', c_pre_steps);

    -- ---- 0. each case: a logic run that stopped, two removal pages, the first approved and run, its remove kept ----
    for v_case in select * from jsonb_array_elements(c_cases) loop
      v_c := v_case->>'c';
      v_fname := 'dataop-ids:TestFixBatch:h6v-263-' || v_c || '-s1-ab12';
      v_req := v_lp || jsonb_build_object('project_code', 'h6v-263-' || v_c, 'run_tag', 'h6v-263-' || v_c || '-s1-ab12');
      v_pre := (public.switchboard_queue_run_request(v_req)->>'request_id')::uuid;
      update public.switchboard_run_requests set evidence = v_ev where id = v_pre;
      insert into public.switchboard_code_reviews (user_id, request_id, commit, review, status)
      values (c_alex, v_pre, c_commit, '{}'::jsonb, 'reviewed') returning id into v_rev;
      v_dop := (public.switchboard_queue_run_request(v_req || jsonb_build_object('page', 'dataop', 'orgs', jsonb_build_array(c_prod), 'pre_check_request_id', v_pre,
                 'steps', c_ids_steps, 'code_review', jsonb_build_object('review_id', v_rev, 'commit', c_commit)))->>'request_id')::uuid;
      v_tok := substring(public.switchboard_issue_run_link(v_dop)->>'url' from '/run/([0-9a-f]{64})$');
      v_p := public.switchboard_run_preview(v_tok);
      v_act := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, 3)->>'action_id')::uuid;
      update public.switchboard_actions set picked_up_at = now(), status = 'failed' where id = v_act;
      insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
      values (c_alex, v_act, 'real', 'test', '{"ok": false}', now(), now()) returning id into v_run;
      perform public.switchboard_record_run_outcome(v_run, jsonb_build_object('changed', 400, 'job', '{"batches_done": 2, "batches": 7, "errors": 1}'::jsonb, 'input', 'ids',
                'id_file', case when v_c = 'k' then 'deleted' else 'left' end, 'class_kept', '{"name": "TestFixBatch", "why": "the batch job stopped"}'::jsonb));
      v_rmv := jsonb_build_object(
        'page', 'remove_temp_code', 'project_code', 'h6v-263-' || v_c, 'run_tag', 'h6v-263-' || v_c || '-s6-ef78', 'headline', 'TEST: 263 REMOVAL', 'simulation', false,
        'problem', '{"label": "P1", "sentence": "A test."}'::jsonb, 'side_effects', 'None, a test.',
        'orgs', jsonb_build_array(c_prod),
        'operation', jsonb_build_object('kind', 'remove_class', 'object', 'Gift__c', 'object_label', 'Gift', 'class', v_cls - 'input'::text),
        'removal_of', jsonb_build_object('request_id', v_dop, 'run_tag', 'h6v-263-' || v_c || '-s1-ab12'),
        'temp_code', '{"removal_test": "TestOtherTest"}'::jsonb, 'steps', case when v_c = 'k' then c_cls_only else c_full end);
      v_rm1 := (public.switchboard_queue_run_request(v_rmv)->>'request_id')::uuid;
      v_rm2 := (public.switchboard_queue_run_request(v_rmv || '{"headline": "TEST: 263 REMOVAL 2"}'::jsonb)->>'request_id')::uuid;
      v_tok2 := substring(public.switchboard_issue_run_link(v_rm2)->>'url' from '/run/([0-9a-f]{64})$');
      v_p2 := public.switchboard_run_preview(v_tok2);
      v_tok := substring(public.switchboard_issue_run_link(v_rm1)->>'url' from '/run/([0-9a-f]{64})$');
      v_p := public.switchboard_run_preview(v_tok);
      v_act := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, null)->>'action_id')::uuid;
      update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_act;
      insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
      values (c_alex, v_act, 'real', 'test', '{"ok": true, "pass": true}', now(), now()) returning id into v_run;
      v_ids := v_ids || jsonb_build_object(v_c, jsonb_build_object('dop', v_dop, 'rm1', v_rm1, 'rm2', v_rm2, 'run', v_run, 'tok', v_tok, 'fp', v_p->>'fingerprint',
                                                                  'tok2', v_tok2, 'fp2', v_p2->>'fingerprint', 'rmv', v_rmv, 'file', v_fname));
      if jsonb_typeof(v_case->'remove') = 'object' then
        v_msg := null;
        begin perform public.switchboard_record_run_outcome(v_run, jsonb_build_object('remove', replace((v_case->'remove')::text, '@FILE@', v_fname)::jsonb));
        exception when others then v_msg := sqlerrm; end;
        v_checks := v_checks || jsonb_build_object('kept_' || v_c, v_msg is null);
        if v_msg is not null then v_checks := v_checks || jsonb_build_object('kept_' || v_c || '_error', v_msg); end if;
      end if;
      v_checks := v_checks || jsonb_build_object('left_' || v_c, coalesce((select (d.outcome->'still_left') = (v_case->'left')
                                                                             and (jsonb_typeof(v_case->'remove') <> 'object' or (r.outcome->'still_left') = (v_case->'left'))
                                                                        from public.switchboard_run_requests d, public.switchboard_run_requests r
                                                                       where d.id = v_dop and r.id = v_rm1), false));
    end loop;
    v_checks := v_checks || jsonb_build_object('setup_seven', (select count(*) = 7 from jsonb_each(v_ids)));
    v_checks := v_checks || jsonb_build_object('old_shape_kept_whole', coalesce((select not ((outcome->'remove') ? 'already_gone') from public.switchboard_run_requests where id = (v_ids->'o'->>'rm1')::uuid), false));
    v_checks := v_checks || jsonb_build_object('already_gone_kept_whole', coalesce((select (outcome->'remove'->'already_gone') = jsonb_build_array('TestFixBatch', 'TestFixBatchTest', v_ids->'g'->>'file')
                                                                                   from public.switchboard_run_requests where id = (v_ids->'g'->>'rm1')::uuid), false));

    -- ---- 1. the refusals, on r's whole page (its run passed; nothing kept yet) ----
    v_run := (v_ids->'r'->>'run')::uuid;
    v_fname := v_ids->'r'->>'file';
    for v_ref in select * from jsonb_array_elements(jsonb_build_array(
        jsonb_build_object('k', 'gone_not_list', 'm', '%a removal page''s outcome has remove%', 'rm', '{"removed": [], "already_gone": "TestFixBatch", "test_count": 0, "id_file": "deleted"}'::jsonb),
        jsonb_build_object('k', 'gone_over_50', 'm', '%a removal page''s outcome has remove%', 'rm', jsonb_build_object('removed', '[]'::jsonb, 'already_gone', (select jsonb_agg('N' || i) from generate_series(1, 51) i), 'test_count', 0, 'id_file', 'deleted')),
        jsonb_build_object('k', 'gone_blank', 'm', '%a removal page''s outcome has remove%', 'rm', '{"removed": [], "already_gone": [" "], "test_count": 0, "id_file": "deleted"}'::jsonb),
        jsonb_build_object('k', 'gone_long', 'm', '%a removal page''s outcome has remove%', 'rm', jsonb_build_object('removed', '[]'::jsonb, 'already_gone', jsonb_build_array(repeat('x', 121)), 'test_count', 0, 'id_file', 'deleted')),
        jsonb_build_object('k', 'gone_not_string', 'm', '%a removal page''s outcome has remove%', 'rm', '{"removed": [], "already_gone": [1], "test_count": 0, "id_file": "deleted"}'::jsonb),
        jsonb_build_object('k', 'extra_key', 'm', '%a removal page''s outcome has remove%', 'rm', '{"removed": [], "already_gone": [], "test_count": 0, "id_file": "deleted", "x": 1}'::jsonb),
        jsonb_build_object('k', 'test_count_fraction', 'm', '%a removal page''s outcome has remove%', 'rm', '{"removed": [], "test_count": 0.5, "id_file": "deleted"}'::jsonb),
        jsonb_build_object('k', 'both_lists', 'm', '%never both%', 'rm', '{"removed": ["TestFixBatch"], "already_gone": ["TestFixBatch"], "test_count": 3, "id_file": "deleted"}'::jsonb),
        jsonb_build_object('k', 'file_gone_deleted', 'm', '%remove.id_file is deleted or left%', 'rm', jsonb_build_object('removed', '[]'::jsonb, 'already_gone', jsonb_build_array(v_fname), 'test_count', 0, 'id_file', 'deleted')),
        jsonb_build_object('k', 'file_gone_left', 'm', '%remove.id_file is deleted or left%', 'rm', jsonb_build_object('removed', '[]'::jsonb, 'already_gone', jsonb_build_array(v_fname), 'test_count', 0, 'id_file', 'left')),
        jsonb_build_object('k', 'other_file_name', 'm', '%the Id file is named dataop-ids:TestFixBatch:h6v-263-r-s1-ab12%', 'rm', '{"removed": [], "already_gone": ["dataop-ids:TestFixBatch:h6v-263-x-s1-ab12"], "test_count": 0, "id_file": "none"}'::jsonb),
        jsonb_build_object('k', 'other_file_name_removed', 'm', '%remove names no other Id file%', 'rm', '{"removed": ["dataop-ids:Other:h6v-263-r-s1-ab12"], "test_count": 0, "id_file": "deleted"}'::jsonb),
        jsonb_build_object('k', 'none_no_file_gone', 'm', '%remove.id_file is deleted or left%', 'rm', '{"removed": ["TestFixBatch"], "already_gone": ["TestFixBatchTest"], "test_count": 3, "id_file": "none"}'::jsonb)
      )) loop
      v_msg := null; v_state := null;
      begin perform public.switchboard_record_run_outcome(v_run, jsonb_build_object('remove', v_ref->'rm'));
      exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
      v_checks := v_checks || jsonb_build_object('refused_' || (v_ref->>'k'), coalesce(v_state = '22023' and v_msg like (v_ref->>'m'), false));
    end loop;
    v_checks := v_checks || jsonb_build_object('refusals_kept_nothing', coalesce((select outcome is null from public.switchboard_run_requests where id = (v_ids->'r'->>'rm1')::uuid), false));
    -- A class-only page (k) finds no Id file gone: it had none to delete.
    v_msg := null; v_state := null;
    begin perform public.switchboard_record_run_outcome((v_ids->'k'->>'run')::uuid, jsonb_build_object('remove', jsonb_build_object('removed', '[]'::jsonb,
                    'already_gone', jsonb_build_array('TestFixBatch', v_ids->'k'->>'file'), 'test_count', 0, 'id_file', 'none')));
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    v_checks := v_checks || jsonb_build_object('refused_file_gone_on_class_only', coalesce(v_state = '22023' and v_msg like '%remove.id_file is deleted or left%', false));

    -- ---- 2. what is left, in queue, consume and retry ----
    -- g: everything found gone. A new page is refused; the second page and a resend of the first are stale.
    v_msg := null; v_state := null;
    begin perform public.switchboard_queue_run_request(((v_ids->'g'->'rmv') - 'temp_code') || jsonb_build_object('steps', c_file, 'headline', 'TEST: 263 FILE'));
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    v_checks := v_checks || jsonb_build_object('queue_after_all_gone_refused', coalesce(v_state = '23514' and v_msg like '%left nothing in production%', false));
    v_msg := null;
    begin perform public.switchboard_consume_run_link(v_ids->'g'->>'tok2', v_ids->'g'->>'fp2', c_ready, null);
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('consume_after_all_gone_refused', coalesce(v_msg like '%changed since this removal page was queued%', false));
    v_msg := null;
    begin perform public.switchboard_retry_run(v_ids->'g'->>'tok', v_ids->'g'->>'fp', c_ready);
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('retry_after_all_gone_refused', coalesce(v_msg like '%changed since this removal page was queued%', false));
    -- p: the class found gone, the file left. A whole page is refused and a file-only page taken; the second whole page
    -- is stale; the file-only page then finds the file gone too, and nothing is left.
    v_msg := null; v_state := null;
    begin perform public.switchboard_queue_run_request((v_ids->'p'->'rmv') || '{"headline": "TEST: 263 WHOLE 3"}'::jsonb);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    v_checks := v_checks || jsonb_build_object('queue_whole_after_class_gone_refused', coalesce(v_state = '23514' and v_msg like '%removes only what the logic run left (only the Id file)%', false));
    v_msg := null;
    begin perform public.switchboard_consume_run_link(v_ids->'p'->>'tok2', v_ids->'p'->>'fp2', c_ready, null);
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('consume_whole_after_class_gone_refused', coalesce(v_msg like '%changed since this removal page was queued%', false));
    v_msg := null;
    begin v_rm1 := (public.switchboard_queue_run_request(((v_ids->'p'->'rmv') - 'temp_code') || jsonb_build_object('steps', c_file, 'headline', 'TEST: 263 FILE'))->>'request_id')::uuid;
    exception when others then v_msg := sqlerrm; v_rm1 := null; end;
    v_checks := v_checks || jsonb_build_object('queue_file_only_after_class_gone', v_msg is null and v_rm1 is not null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('queue_file_only_after_class_gone_error', v_msg); end if;
    if v_rm1 is not null then
      v_tok := substring(public.switchboard_issue_run_link(v_rm1)->>'url' from '/run/([0-9a-f]{64})$');
      v_p := public.switchboard_run_preview(v_tok);
      v_act := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, null)->>'action_id')::uuid;
      update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_act;
      insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
      values (c_alex, v_act, 'real', 'test', '{"ok": true, "pass": true}', now(), now()) returning id into v_run;
      v_msg := null; v_state := null;
      begin perform public.switchboard_record_run_outcome(v_run, jsonb_build_object('remove', jsonb_build_object('removed', '[]'::jsonb,
                      'already_gone', jsonb_build_array('TestFixBatch', v_ids->'p'->>'file'), 'test_count', 0, 'id_file', 'none')));
      exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
      v_checks := v_checks || jsonb_build_object('refused_class_on_file_only', coalesce(v_state = '22023' and v_msg like '%names only the Id file%', false));
      v_msg := null;
      begin perform public.switchboard_record_run_outcome(v_run, jsonb_build_object('remove', jsonb_build_object('removed', '[]'::jsonb,
                      'already_gone', jsonb_build_array(v_ids->'p'->>'file'), 'test_count', 0, 'id_file', 'none')));
      exception when others then v_msg := sqlerrm; end;
      v_checks := v_checks || jsonb_build_object('kept_file_only_found_gone', v_msg is null);
      if v_msg is not null then v_checks := v_checks || jsonb_build_object('kept_file_only_found_gone_error', v_msg); end if;
      v_checks := v_checks || jsonb_build_object('left_after_file_only_found_gone', coalesce((select (r.outcome->'still_left') = '{"class": false, "id_file": false}'::jsonb
                                                                                                 and (d.outcome->'still_left') = '{"class": false, "id_file": false}'::jsonb
                                                                                            from public.switchboard_run_requests r, public.switchboard_run_requests d
                                                                                           where r.id = v_rm1 and d.id = (v_ids->'p'->>'dop')::uuid), false));
    end if;

    -- ---- 3. comments, grants and conformance ----
    v_checks := v_checks || jsonb_build_object('comments_say_263', coalesce((select bool_and(position('263:' in coalesce(obj_description(f::regprocedure, 'pg_proc'), '')) > 0
                                                                                   and position('261:' in coalesce(obj_description(f::regprocedure, 'pg_proc'), '')) > 0)
      from unnest(array['public.switchboard_queue_run_request(jsonb)', 'public.switchboard_consume_run_link(text, text, jsonb, integer, text)',
                        'public.switchboard_retry_run(text, text, jsonb)', 'public.switchboard_record_run_outcome(uuid, jsonb)']) f), false));
    v_checks := v_checks || jsonb_build_object('grants', coalesce(has_function_privilege('authenticated', 'public.switchboard_queue_run_request(jsonb)', 'execute')
      and has_function_privilege('authenticated', 'public.switchboard_consume_run_link(text, text, jsonb, integer, text)', 'execute')
      and has_function_privilege('authenticated', 'public.switchboard_retry_run(text, text, jsonb)', 'execute')
      and has_function_privilege('service_role', 'public.switchboard_record_run_outcome(uuid, jsonb)', 'execute')
      and not has_function_privilege('authenticated', 'public.switchboard_record_run_outcome(uuid, jsonb)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_queue_run_request(jsonb)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_consume_run_link(text, text, jsonb, integer, text)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_retry_run(text, text, jsonb)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_record_run_outcome(uuid, jsonb)', 'execute'), false));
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
