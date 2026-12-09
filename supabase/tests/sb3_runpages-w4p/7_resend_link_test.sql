-- sb3_runpages-w4p 2.rp1 s18b: the resend link, Q49 and the WHERE clause's own words (migration 273,
-- supabase/migrations/273_resend_link.sql, numbered at s19). Acting as Alex
-- (auth.uid() from the JWT claims). Requests, links, actions and runs are made by hand, as in tests 2 and 6.
-- Covers:
--   w. switchboard_where_own_clause and the queue: OFFSET, GROUP BY, HAVING, FOR UPDATE, FOR VIEW, FOR REFERENCE,
--      UPDATE TRACKING, UPDATE VIEWSTAT and WITH refused; WITH inside quoted text, GROUP BY inside a subquery and a
--      field named With_... pass; the queue's refusal in its new words;
--   p. a correction that changes a per_row values file is refused (file and value edits): it needs a new pre-check;
--   i. switchboard_issue_run_link p_resend: refused on a pre-check, with no stop, on a stop that changed records, and as
--      a code review link; issued on a stop with a fresh count (resend_of the stopped action, a /run/ link); one live
--      at a time; a plain link on the approved request still refused;
--   r. switchboard_resend_run_link: no count, a wrong count, a missing check, a desktop not ready refused in words;
--      retry_run's count refused, pointing to the resend link; consume's Approve on the resend link refused; the fresh
--      count resends (payload: the stopped one's with the new link id and count), once; the previews (resend on the
--      resend link, resent_at on the stopped one);
--   q. Q49: the module refuses the resend's count ("nothing ran"), and the stop can be resent again on a new resend
--      link at the same count; a later run that passed ends that;
--   the comments, the grants (resend_stop service role only; anon nothing) and conformance.
-- Everything is undone. Run after the migration is applied, with --test.
-- Result: one row, with all_passed, failed and checks.
-- supabase/tests/sb3_runpages-w4p/7_resend_link_test.sql

do $$
declare
  c_alex  constant uuid := '26f0707f-b586-4a3e-841c-8c313d6ab1e5';
  c_sha   constant text := repeat('ab', 32);
  c_desk  constant jsonb := '{"answer": "running", "panel": true, "helper": true}';
  c_pre   constant jsonb := $j${"page": "precheck", "project_code": "w4p-rp1-test", "run_tag": "w4p-rp1-test-s1-ab12", "headline": "TEST: resend link", "simulation": true,
    "problem": {"label": "P1", "sentence": "A test."}, "side_effects": "None, a test.",
    "orgs": [{"alias": "test-w4p-prod", "org_type": "production", "role": "target"}, {"alias": "test-w4p-sb", "org_type": "sandbox", "role": "rehearsal"}],
    "operation": {"kind": "update", "object": "Gift__c", "values": {"one": {"fields": {"Campaign__c": "Spring"}}}},
    "selected_by": {"kind": "soql", "text": "Open gifts.", "where": "Status__c = 'Open'"},
    "counts": {"expected": 45, "total": 45},
    "rehearsal": {"test_records": [{"object": "Gift__c", "soql": "SELECT Id, Name FROM Gift__c WHERE Name LIKE 'TEST-%'"}], "expect": {"key_field": "Name", "pick": ["TEST-1"], "skip": ["TEST-2"]}},
    "steps": [{"code": "count_filter"}, {"code": "login_can_change"}, {"code": "list_automation"}, {"code": "save_backup"},
              {"code": "create_test"}, {"code": "rehearse_operation"}, {"code": "rehearse_undo"}, {"code": "delete_test"}]}$j$;
  c_word  constant text := 'Fix selected_by.where: no SELECT, FROM, LIMIT, ORDER BY, OFFSET, GROUP BY, HAVING, FOR UPDATE, FOR VIEW, FOR REFERENCE, UPDATE TRACKING, UPDATE VIEWSTAT or WITH of its own (it has %s); only the condition goes here, the code adds the rest.';
  v_checks jsonb := '{}'::jsonb;
  v_result jsonb;
  v_reply  jsonb;
  v_state  text;
  v_msg    text;
  v_ok     boolean;
  v_case   jsonb;
  v_req    jsonb;
  v_pre    uuid;
  v_fp     text;
  -- i, r, q: the stopped data operation, its link, action and run; the resend links and their actions.
  v_up     uuid;
  v_up_link uuid;
  v_up_act uuid;
  v_up_run uuid;
  v_rs1    jsonb;
  v_tok1   text;
  v_rs1_act uuid;
  v_rs2    jsonb;
  v_tok2   text;
  v_rs2_act uuid;
  v_act    public.switchboard_actions;
  v_prev   jsonb;
begin
  begin
    perform set_config('request.jwt.claim.sub', c_alex::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_alex, 'role', 'authenticated')::text, true);
    -- s18c: only the claims change (auth.uid() is Alex); the SQL role stays the runner's (SUPABASE_DB_URL, postgres,
    -- the functions' owner), so the service-role-only switchboard_resend_stop is called directly, as test 6 calls
    -- switchboard_refresh_still_left.

    -- ---- w. the WHERE clause's own words ----
    for v_case in select value from jsonb_array_elements(jsonb_build_array(
        jsonb_build_object('k', 'w_offset', 'where', 'A__c = 1 OFFSET 5', 'want', 'OFFSET'),
        jsonb_build_object('k', 'w_group_by', 'where', 'A__c = 1 GROUP  BY B__c', 'want', 'GROUP BY'),
        jsonb_build_object('k', 'w_having', 'where', 'A__c = 1 HAVING COUNT(Id) > 1', 'want', 'HAVING'),
        jsonb_build_object('k', 'w_for_update', 'where', 'A__c = 1 for update', 'want', 'FOR UPDATE'),
        jsonb_build_object('k', 'w_for_view', 'where', 'A__c = 1 FOR VIEW', 'want', 'FOR VIEW'),
        jsonb_build_object('k', 'w_for_reference', 'where', 'A__c = 1 FOR REFERENCE', 'want', 'FOR REFERENCE'),
        jsonb_build_object('k', 'w_update_tracking', 'where', 'A__c = 1 UPDATE TRACKING', 'want', 'UPDATE TRACKING'),
        jsonb_build_object('k', 'w_update_viewstat', 'where', 'A__c = 1 UPDATE VIEWSTAT', 'want', 'UPDATE VIEWSTAT'),
        jsonb_build_object('k', 'w_with', 'where', 'A__c = 1 WITH SECURITY_ENFORCED', 'want', 'WITH'),
        jsonb_build_object('k', 'w_still_limit', 'where', 'A__c = 1 LIMIT 10', 'want', 'LIMIT'),
        jsonb_build_object('k', 'w_with_in_quotes_passes', 'where', 'Name LIKE ''%WITH%'' AND Note__c = ''GROUP BY x'''),
        jsonb_build_object('k', 'w_subquery_passes', 'where', 'Id IN (SELECT Gift__c FROM Allocation__c GROUP BY Gift__c HAVING COUNT(Id) > 1)'),
        jsonb_build_object('k', 'w_field_named_with_passes', 'where', 'With_Field__c = 1 AND Offset__c = 2'))) loop
      v_checks := v_checks || jsonb_build_object(v_case->>'k',
        coalesce(public.switchboard_where_own_clause(v_case->>'where') is not distinct from (v_case->>'want'), false));
    end loop;
    -- w2. The queue refuses one in the new words.
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_queue_run_request(c_pre || jsonb_build_object('run_tag', 'w4p-rp1-test-s2-ab12',
        'selected_by', (c_pre->'selected_by') || '{"where": "Status__c = ''Open'' WITH SECURITY_ENFORCED"}'::jsonb));
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('w2_queue_refuses_in_words', coalesce(v_state = '23514'
      and v_msg = 'switchboard_queue_run_request: ' || format(c_word, 'WITH') || ' No link was issued.', false));
    if v_state is distinct from '23514' then v_checks := v_checks || jsonb_build_object('w2_got', coalesce(v_msg, 'queued')); end if;

    -- ---- p. a correction that changes a per_row values file needs a new pre-check ----
    v_req := c_pre || jsonb_build_object('run_tag', 'w4p-rp1-test-s3-ab12', 'selected_by', '{"kind": "file", "text": "40 rows."}'::jsonb,
      'operation', jsonb_build_object('kind', 'update', 'object', 'actblue__Data__c', 'values', jsonb_build_object('per_row',
        jsonb_build_object('file', 'rows.csv', 'columns', '["Id", "actblue__opportunityid__c"]'::jsonb, 'sha256', c_sha))),
      -- s21b (contract 5, revision 22): test_records names the operation's object.
      'rehearsal', jsonb_build_object('test_records', jsonb_build_array(jsonb_build_object('object', 'actblue__Data__c',
        'soql', 'SELECT Id, Name FROM actblue__Data__c WHERE Name LIKE ''TEST-%''')), 'expect', c_pre->'rehearsal'->'expect'));
    v_reply := public.switchboard_queue_run_request(v_req);
    v_pre := (v_reply->>'request_id')::uuid;
    v_req := jsonb_set(v_req, '{operation,values,per_row,sha256}', to_jsonb(repeat('cd', 32)));
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_correct_run_request(v_pre, 'file', v_req,
        '{"reason": "A new rows file.", "items": [{"what": "file", "old": "a", "new": "b"}]}'::jsonb);
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('p1_per_row_file_edit_refused', coalesce(v_state = '23514'
      and v_msg like 'switchboard_correct_run_request: a file correction changes only the file; it also changed %', false));
    if v_state is distinct from '23514' then v_checks := v_checks || jsonb_build_object('p1_got', coalesce(v_msg, 'corrected')); end if;
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_correct_run_request(v_pre, 'value', v_req,
        '{"reason": "A new rows file.", "items": [{"what": "value", "old": "a", "new": "b"}]}'::jsonb);
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('p2_per_row_value_edit_refused', coalesce(v_state = '23514'
      and v_msg like 'switchboard_correct_run_request: a value correction changes only the values (operation.values.one); it also changed %', false));
    if v_state is distinct from '23514' then v_checks := v_checks || jsonb_build_object('p2_got', coalesce(v_msg, 'corrected')); end if;
    v_checks := v_checks || jsonb_build_object('p3_request_unchanged', coalesce(
      (select version = 1 and request->'operation'->'values'->'per_row'->>'sha256' = c_sha from public.switchboard_run_requests where id = v_pre), false));

    -- ---- i. issuing a resend link ----
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_issue_run_link(v_pre, null, true);
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('i1_not_on_a_precheck', coalesce(v_state = '55000' and v_msg like '%only a data operation that stopped before its write is resent (this request is on its precheck page)%', false));
    -- A pretend update that stopped before its write, with every write check in use.
    insert into public.switchboard_run_requests (user_id, project_code, page, base_page, simulation, pretend, request, evidence, total_count)
    values (c_alex, 'w4p-rp1-rs', 'dataop', 'dataop', true, true,
            '{"operation": {"kind": "update", "object": "Gift__c"}, "run_tag": "w4p-rp1-rs-s1-ab12", "headline": "TEST: resend link", "pretend": "test"}'::jsonb,
            (select jsonb_agg(jsonb_build_object('check', c, 'org', 'production', 'passed_at', now() - interval '2 hours'))
               from unnest(array['count', 'login', 'automation', 'backup', 'rehearsal']) c), 45)
    returning id into v_up;
    insert into public.switchboard_run_links (user_id, request_id, request_version, token_hash)
    values (c_alex, v_up, 1, encode(sha256(convert_to('w4p-rp1-rs-token', 'UTF8')), 'hex')) returning id into v_up_link;
    -- i2. No outcome yet: nothing to resend.
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_issue_run_link(v_up, null, true);
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('i2_no_stop_nothing_to_resend', coalesce(v_state = '55000' and v_msg like '%there is nothing to resend. No link was issued.', false));
    insert into public.switchboard_actions (user_id, kind, project_code, payload, headline, created_by, created_at)
    values (c_alex, 'sf_run', 'w4p-rp1-rs', jsonb_build_object('link_id', v_up_link::text, 'pretend', true), 'TEST: resend link', 'claude', now() - interval '1 hour')
    returning id into v_up_act;
    update public.switchboard_actions set status = 'succeeded', picked_up_at = now() - interval '59 minutes' where id = v_up_act;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_up_act, 'pretend', 'TEST: stopped before the write', '{"ok": true, "pass": false}'::jsonb, now() - interval '59 minutes', now() - interval '55 minutes')
    returning id into v_up_run;
    update public.switchboard_run_links set used_at = now() - interval '1 hour', action_id = v_up_act, desktop = c_desk where id = v_up_link;
    update public.switchboard_run_requests
       set outcome = '{"changed": 0, "stopped": {"already_changed": 3, "fresh": {"count": 47, "inside_tolerance": true}, "left_out": [{"Id": "a0B000000000001AAA", "kind": "edited", "changed_by": "Pat Lee", "changed_at": "2026-12-08T10:00:00Z"}]}}'::jsonb,
           outcome_run_id = v_up_run, outcome_recorded_at = now() - interval '55 minutes'
     where id = v_up;
    select public.switchboard_fingerprint(request || jsonb_build_object('version', version)) into v_fp from public.switchboard_run_requests where id = v_up;
    -- i3. A stop that already changed records is not resent.
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_issue_run_link(v_up, null, true);
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('i3_changed_records_not_resent', coalesce(v_state = '55000' and v_msg like '%there is nothing to resend%', false)
      and public.switchboard_resend_stop(v_up) is null);
    update public.switchboard_run_requests set outcome = jsonb_set(outcome, '{stopped,already_changed}', '0'::jsonb) where id = v_up;
    -- i4. A resend link is never a code review link.
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_issue_run_link(v_up, gen_random_uuid(), true);
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('i4_not_a_review_link', coalesce(v_state = '22023', false));
    -- i5. A plain link on the approved request is still refused.
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_issue_run_link(v_up);
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('i5_plain_link_still_refused', coalesce(v_state = '55000' and v_msg like '%this request was already approved%', false));
    -- i5b (cold review s18b). A stop approved at an older version is not resendable: consume's "another link" refusal
    -- is per version, so a resend link at a new version could be approved plainly.
    update public.switchboard_run_requests set version = 2 where id = v_up;
    v_checks := v_checks || jsonb_build_object('i5b_older_version_not_resendable', public.switchboard_resend_stop(v_up) is null);
    update public.switchboard_run_requests set version = 1 where id = v_up;
    -- i6. Issued: a /run/ link, resend_of the stopped action, with the fresh count.
    v_rs1 := public.switchboard_issue_run_link(v_up, null, true);
    v_tok1 := substring(v_rs1->>'url' from '/run/([0-9a-f]+)$');
    v_checks := v_checks || jsonb_build_object('i6_resend_link_issued', coalesce(v_tok1 is not null
      and (v_rs1->>'resend') = 'true' and (v_rs1->>'resend_of')::uuid = v_up_act and (v_rs1->>'fresh_count') = '47'
      and exists (select 1 from public.switchboard_run_links where id = (v_rs1->>'link_id')::uuid and resend_of = v_up_act
                    and request_id = v_up and used_at is null and review_id is null), false));
    -- i7. One live link at a time.
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_issue_run_link(v_up, null, true);
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('i7_one_live_at_a_time', coalesce(v_state = '55000' and v_msg like '%is still live for this request%', false));

    -- ---- r. the resend link's Approve ----
    -- r1. No count, then a count that isn't the fresh one.
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_resend_run_link(v_tok1, v_fp, c_desk, null);
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('r1_count_needed', coalesce(v_state = '22023'
      and v_msg = 'switchboard_resend_run_link: type the fresh count (47) to resend. Nothing was resent.', false));
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_resend_run_link(v_tok1, v_fp, c_desk, 46);
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('r2_wrong_count', coalesce(v_state = '55000'
      and v_msg = 'switchboard_resend_run_link: the count typed (46) is not the fresh count (47). Nothing was resent.', false));
    if v_state is distinct from '55000' then v_checks := v_checks || jsonb_build_object('r2_got', coalesce(v_msg, 'resent')); end if;
    -- r3. A check no longer in use: the resend is a new write, so it is refused.
    update public.switchboard_run_requests
       set evidence = (select jsonb_agg(case when e->>'check' = 'backup' then e || '{"voided": true}'::jsonb else e end) from jsonb_array_elements(evidence) e)
     where id = v_up;
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_resend_run_link(v_tok1, v_fp, c_desk, 47);
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('r3_needs_every_check', coalesce(v_state = '55000' and v_msg like '%not every check is in use (missing backup)%', false));
    update public.switchboard_run_requests set evidence = (select jsonb_agg(e - 'voided') from jsonb_array_elements(evidence) e) where id = v_up;
    -- r4. The desktop not ready.
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_resend_run_link(v_tok1, v_fp, '{"answer": "not_running", "panel": true, "helper": false}'::jsonb, 47);
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('r4_desktop_not_ready', coalesce(v_state = '55000' and v_msg like '%the desktop is not ready%', false));
    -- r5. retry_run takes no count now, and says where it goes.
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_retry_run('w4p-rp1-rs-token', v_fp, c_desk, 47);
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('r5_retry_count_points_to_resend_link', coalesce(v_state = '55000'
      and v_msg = 'switchboard_retry_run: a count is typed on a resend link now, not on the stopped run''s page; ask Claude for one. Nothing was resent.', false));
    -- r6. consume's Approve on the resend link is refused: the request was approved through its first link.
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_consume_run_link(v_tok1, v_fp, c_desk, 45, 'approve');
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('r6_consume_refuses_resend_link', coalesce(v_state = '55000' and v_msg like '%already approved through another link%', false));
    -- r7. The preview of the resend link, before its Approve: the stop it resends, current.
    v_prev := public.switchboard_run_preview(v_tok1);
    v_checks := v_checks || jsonb_build_object('r7_preview_shows_the_stop', coalesce((v_prev->'link'->>'resend_of')::uuid = v_up_act
      and (v_prev->'resend'->>'current') = 'true' and (v_prev->'resend'->'outcome'->'stopped'->'fresh'->>'count') = '47'
      and jsonb_array_length(v_prev->'resend'->'outcome'->'stopped'->'left_out') = 1
      and (v_prev->'outcome') = 'null'::jsonb and (v_prev->'run') = 'null'::jsonb, false));
    -- r8. The fresh count resends: the stopped payload with this link's id and the count; the link used.
    v_reply := public.switchboard_resend_run_link(v_tok1, v_fp, c_desk, 47);
    v_rs1_act := (v_reply->>'action_id')::uuid;
    select * into v_act from public.switchboard_actions where id = v_rs1_act;
    v_checks := v_checks || jsonb_build_object('r8_resent_at_the_fresh_count', coalesce((v_reply->>'resent') = 'true'
      and (v_reply->>'resends')::uuid = v_up_act and v_act.kind = 'sf_run' and v_act.status = 'consumed'
      and v_act.payload = jsonb_build_object('link_id', v_rs1->>'link_id', 'pretend', true, 'count', 47)
      and exists (select 1 from public.switchboard_run_links where id = (v_rs1->>'link_id')::uuid and used_at is not null
                    and action_id = v_rs1_act and desktop = c_desk), false));
    -- r9. Once only.
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_resend_run_link(v_tok1, v_fp, c_desk, 47);
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('r9_once_only', coalesce(v_state = '55000' and v_msg like '%this resend link has already been used%', false));
    -- r10. The stopped run's link now says when it was resent; the resend link's run is its own, with the count.
    v_prev := public.switchboard_run_preview('w4p-rp1-rs-token');
    v_checks := v_checks || jsonb_build_object('r10_stopped_page_resent_at', coalesce((v_prev->>'resent_at') is not null
      and (v_prev->'resend') = 'null'::jsonb and (v_prev->'outcome'->'stopped'->'fresh'->>'count') = '47', false));
    v_prev := public.switchboard_run_preview(v_tok1);
    v_checks := v_checks || jsonb_build_object('r11_resend_page_run_and_count', coalesce((v_prev->'run'->>'action_id')::uuid = v_rs1_act
      and (v_prev->'run'->>'count') = '47' and (v_prev->'resend'->>'current') = 'false', false));
    -- r12. While the resend waits, no other resend link is issued (its run hasn't ended).
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_issue_run_link(v_up, null, true);
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('r12_no_new_link_while_waiting', coalesce(v_state = '55000' and v_msg like '%there is nothing to resend%', false));

    -- ---- q. Q49: the module refuses the resend's count; the count can be typed again ----
    update public.switchboard_actions set status = 'failed', picked_up_at = now() - interval '2 minutes' where id = v_rs1_act;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_rs1_act, 'pretend', 'sf_run x: failed: nothing ran: the count 47 is not the fresh count 49',
            '{"ok": false}'::jsonb, now() - interval '2 minutes', now() - interval '1 minute');
    v_checks := v_checks || jsonb_build_object('q1_stop_kept', coalesce((public.switchboard_resend_stop(v_up)->>'action_id')::uuid = v_up_act
      and (select outcome->'stopped'->'fresh'->>'count' from public.switchboard_run_requests where id = v_up) = '47', false));
    -- q1b (cold review s18b). "nothing ran" in the summary doesn't count when the run reports records changed.
    update public.switchboard_runs set result = '{"ok": false, "write": {"changed": 5}}'::jsonb where action_id = v_rs1_act;
    v_checks := v_checks || jsonb_build_object('q1b_nothing_ran_with_changes_ends_it', public.switchboard_resend_stop(v_up) is null);
    update public.switchboard_runs set result = '{"ok": false}'::jsonb where action_id = v_rs1_act;
    v_rs2 := public.switchboard_issue_run_link(v_up, null, true);
    v_tok2 := substring(v_rs2->>'url' from '/run/([0-9a-f]+)$');
    v_reply := public.switchboard_resend_run_link(v_tok2, v_fp, c_desk, 47);
    v_rs2_act := (v_reply->>'action_id')::uuid;
    v_checks := v_checks || jsonb_build_object('q2_typed_again_on_a_new_link', coalesce((v_rs2->>'resend_of')::uuid = v_up_act
      and (v_reply->>'resent') = 'true' and (select payload->>'count' from public.switchboard_actions where id = v_rs2_act) = '47', false));
    -- q3. A later run that passed: nothing to resend any more.
    update public.switchboard_actions set status = 'succeeded', picked_up_at = now() - interval '1 minute' where id = v_rs2_act;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_rs2_act, 'pretend', 'TEST: written', '{"ok": true, "pass": true}'::jsonb, now() - interval '1 minute', now());
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_issue_run_link(v_up, null, true);
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('q3_passed_run_ends_resends', coalesce(v_state = '55000' and v_msg like '%there is nothing to resend%'
      and public.switchboard_resend_stop(v_up) is null, false));

    -- ---- comments, grants, conformance ----
    v_checks := v_checks || jsonb_build_object('comments', coalesce(
      position('2.rp1' in coalesce(obj_description('public.switchboard_resend_stop(uuid)'::regprocedure, 'pg_proc'), '')) > 0
      and position('2.rp1' in coalesce(obj_description('public.switchboard_resend_run_link(text, text, jsonb, integer)'::regprocedure, 'pg_proc'), '')) > 0
      and position('p_resend' in coalesce(obj_description('public.switchboard_issue_run_link(uuid, uuid, boolean)'::regprocedure, 'pg_proc'), '')) > 0
      and position('p_count is refused' in coalesce(obj_description('public.switchboard_retry_run(text, text, jsonb, integer)'::regprocedure, 'pg_proc'), '')) > 0
      and position('UPDATE VIEWSTAT' in coalesce(obj_description('public.switchboard_where_own_clause(text)'::regprocedure, 'pg_proc'), '')) > 0, false));
    v_checks := v_checks || jsonb_build_object('grants', coalesce(
      has_function_privilege('service_role', 'public.switchboard_resend_stop(uuid)', 'execute')
      and not has_function_privilege('authenticated', 'public.switchboard_resend_stop(uuid)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_resend_stop(uuid)', 'execute')
      and has_function_privilege('authenticated', 'public.switchboard_resend_run_link(text, text, jsonb, integer)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_resend_run_link(text, text, jsonb, integer)', 'execute')
      and has_function_privilege('authenticated', 'public.switchboard_issue_run_link(uuid, uuid, boolean)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_issue_run_link(uuid, uuid, boolean)', 'execute')
      and to_regprocedure('public.switchboard_issue_run_link(uuid, uuid)') is null, false));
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
