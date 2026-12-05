-- sb3_runpages-w4p 7b.1 s9: the review_c3 migration (269, 269_7b_review_c3.sql, numbered at s10) and s9's parts
-- of 270 (the request file). Run after both are applied. Acting as Alex (auth.uid() from the JWT claims); the requests,
-- links, actions and runs are made by hand, each in its own project.
-- Covers:
--   s. switchboard_code_reviews' new columns: their checks, and a review with a full commit never reviewed without
--      its diff;
--   v. switchboard_record_code_review: refuses a review with no commit_full, one whose commit_full doesn't start with
--      commit, files, old_text or new_text anywhere, and a note that isn't {path, line}; records commit_full;
--   d. switchboard_record_code_diff: a diff at another commit, a bad shape and a rename without old_path refused; the
--      diff stored once with its base, hash and time; the same diff again already; a different one refused; one for a
--      superseded review refused; service role only;
--   p. the preview's review carries commit_full, base_commit, diff and diff_at (a review link);
--   c. C3: switchboard_issue_link refuses a retired data-run kind (a copy of one of Alex's retired actions; the body's
--      own words when he has none);
--   j. switchboard_record_run_outcome: a logic run's job {id, started_at} recorded; a bad job Id, a date that isn't
--      one, and an unknown key refused; the counts alone still taken;
--   the comments, the grants (anon gets nothing) and conformance.
-- /rerun refusing a logic run is test 2's r1 (consume is the request file's).
-- Everything is undone. Run with --test. Result: one row, with all_passed, failed and checks.
-- supabase/tests/sb3_runpages-w4p/4_review_rerun_c3_test.sql

do $$
declare
  c_alex  constant uuid := '26f0707f-b586-4a3e-841c-8c313d6ab1e5';
  c_full  constant text := '4f9c2ab71d03e5c8a1b2c3d4e5f60718293a4b5c';
  c_base  constant text := '0123456789abcdef0123456789abcdef01234567';
  c_other constant text := '9d8c7b6a5f4e3d2c1b0a99887766554433221100';
  c_desk  constant jsonb := '{"answer": "running", "panel": true, "helper": true}';
  v_checks jsonb := '{}'::jsonb;
  v_result jsonb;
  v_state  text;
  v_msg    text;
  v_reply  jsonb;
  v_req    uuid;
  v_rev    uuid;
  v_rev2   uuid;
  v_review jsonb;
  v_diff   jsonb;
  v_link   uuid;
  v_act    uuid;
  v_run    uuid;
  v_run2   uuid;
  v_kind   text;
begin
  begin
    perform set_config('request.jwt.claim.sub', c_alex::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_alex, 'role', 'authenticated')::text, true);
    insert into public.switchboard_run_requests (user_id, project_code, page, base_page, simulation, pretend, request, evidence)
    values (c_alex, 'w4p-s9-review', 'precheck', 'precheck', true, true,
            '{"operation": {"kind": "logic", "object": "Gift__c"}, "run_tag": "w4p-s9-review-s1-ab12", "headline": "TEST: review", "pretend": {"scenario": "test"}}'::jsonb, '[]'::jsonb)
    returning id into v_req;
    v_review := jsonb_build_object('commit', left(c_full, 16), 'commit_full', c_full,
      'findings', '{"fixed_by_cli": [], "for_you": [{"id": "y1", "text": "Check this.", "path": "force-app/main/default/classes/GiftFixBatch.cls", "line": 2}]}'::jsonb,
      'notes', '[{"path": "force-app/main/default/classes/GiftFixBatch.cls", "line": 2, "problem_label": "P1", "text": "Why."}]'::jsonb);

    -- ---- v. switchboard_record_code_review ----
    v_state := null; v_msg := null;
    begin perform public.switchboard_record_code_review(v_req, v_review - 'commit_full'::text);
    exception when others then v_state := sqlstate; v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('v1_no_commit_full', coalesce(v_state = '23514' and v_msg like '%add commit_full%', false));
    v_state := null; v_msg := null;
    begin perform public.switchboard_record_code_review(v_req, v_review || jsonb_build_object('commit_full', c_other));
    exception when others then v_state := sqlstate; v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('v2_commit_full_starts_with_commit', coalesce(v_state = '23514' and v_msg like '%add commit_full%', false));
    v_state := null; v_msg := null;
    begin perform public.switchboard_record_code_review(v_req, v_review || '{"files": []}'::jsonb);
    exception when others then v_state := sqlstate; v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('v3_files_refused', coalesce(v_state = '23514' and v_msg like '%leave out files, old_text and new_text%', false));
    v_state := null; v_msg := null;
    begin perform public.switchboard_record_code_review(v_req, v_review || '{"notes": [{"path": "a.cls", "line": 1, "problem_label": "P1", "text": "x", "old_text": "a"}]}'::jsonb);
    exception when others then v_state := sqlstate; v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('v4_nested_old_text_refused', coalesce(v_state = '23514' and v_msg like '%leave out files, old_text and new_text%', false));
    v_state := null; v_msg := null;
    begin perform public.switchboard_record_code_review(v_req, v_review || '{"notes": [{"file": "a.cls", "start_line": 1, "end_line": 1, "problem_label": "P1", "text": "x"}]}'::jsonb);
    exception when others then v_state := sqlstate; v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('v5_note_needs_path_and_line', coalesce(v_state = '23514' and v_msg like '%has path and line%', false));
    v_reply := public.switchboard_record_code_review(v_req, v_review);
    v_rev := (v_reply->>'review_id')::uuid;
    v_checks := v_checks || jsonb_build_object('v6_recorded_with_commit_full', coalesce(
      (v_reply->>'commit_full') = c_full
      and exists (select 1 from public.switchboard_code_reviews where id = v_rev and commit_full = c_full and commit = left(c_full, 16) and diff is null), false));

    -- ---- s. the columns' checks ----
    v_state := null; v_msg := null;
    begin update public.switchboard_code_reviews set status = 'reviewed' where id = v_rev;
    exception when others then v_state := sqlstate; v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('s1_not_reviewed_before_its_diff', coalesce(v_state = '23514' and v_msg like '%switchboard_code_reviews_reviewed_has_diff%', false));
    v_state := null; v_msg := null;
    begin update public.switchboard_code_reviews set diff = '{}'::jsonb where id = v_rev;
    exception when others then v_state := sqlstate; v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('s2_diff_comes_whole', coalesce(v_state = '23514' and v_msg like '%switchboard_code_reviews_diff_whole%', false));
    v_state := null; v_msg := null;
    begin update public.switchboard_code_reviews set commit_full = c_other where id = v_rev;
    exception when others then v_state := sqlstate; v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('s3_commit_full_starts_with_commit', coalesce(v_state = '23514' and v_msg like '%switchboard_code_reviews_commit_full_check%', false));

    -- ---- d. switchboard_record_code_diff ----
    v_diff := jsonb_build_object('review_id', v_rev, 'repo', 'C:\Users\Alex\projects\example-sf', 'commit', c_full, 'base_commit', c_base, 'git_version', 'git version 2.47.0.windows.1',
      'files', jsonb_build_array(
        jsonb_build_object('path', 'force-app/main/default/classes/GiftFixBatch.cls', 'status', 'added', 'patch', E'@@ -0,0 +1,2 @@\n+a\n+b\n'),
        jsonb_build_object('path', 'force-app/main/default/classes/GiftHandler.cls', 'status', 'modified', 'patch', E'@@ -1,2 +1,2 @@\n a\n-b\n+c\n'),
        jsonb_build_object('path', 'force-app/main/default/classes/Old.cls', 'status', 'deleted', 'patch', E'@@ -1 +0,0 @@\n-x\n'),
        jsonb_build_object('path', 'force-app/main/default/classes/New.cls', 'old_path', 'force-app/main/default/classes/Was.cls', 'status', 'renamed', 'patch', '')));
    v_state := null; v_msg := null;
    begin perform public.switchboard_record_code_diff(c_alex, v_diff || jsonb_build_object('commit', c_other));
    exception when others then v_state := sqlstate; v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('d1_another_commit_refused', coalesce(v_state = '55000' and v_msg like '%not the review''s commit%', false));
    v_state := null; v_msg := null;
    begin perform public.switchboard_record_code_diff(c_alex, v_diff || '{"extra": 1}'::jsonb);
    exception when others then v_state := sqlstate; v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('d2_shape_refused', coalesce(v_state = '22023' and v_msg like '%the diff is exactly%', false));
    v_state := null; v_msg := null;
    begin perform public.switchboard_record_code_diff(c_alex, jsonb_set(v_diff, '{files,3}', (v_diff->'files'->3) - 'old_path'::text));
    exception when others then v_state := sqlstate; v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('d3_rename_needs_old_path', coalesce(v_state = '22023' and v_msg like '%the diff is exactly%', false));
    v_state := null; v_msg := null;
    begin perform public.switchboard_record_code_diff(c_alex, v_diff || jsonb_build_object('review_id', gen_random_uuid()));
    exception when others then v_state := sqlstate; v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('d4_no_such_review', coalesce(v_state = 'P0002', false));
    v_reply := public.switchboard_record_code_diff(c_alex, v_diff);
    v_checks := v_checks || jsonb_build_object('d5_stored_once', coalesce((v_reply->>'recorded') = 'true' and (v_reply->>'files') = '4'
      and exists (select 1 from public.switchboard_code_reviews where id = v_rev and base_commit = c_base and diff_at is not null
                    and diff_sha256 ~ '^[0-9a-f]{64}$' and (diff->>'commit') = c_full and not (diff ? 'review_id')), false));
    v_reply := public.switchboard_record_code_diff(c_alex, v_diff);
    v_checks := v_checks || jsonb_build_object('d6_same_again_is_already', coalesce((v_reply->>'already') = 'true' and (v_reply->>'recorded') = 'false', false));
    v_state := null; v_msg := null;
    begin perform public.switchboard_record_code_diff(c_alex, v_diff || '{"git_version": "git version 2.48.0"}'::jsonb);
    exception when others then v_state := sqlstate; v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('d7_different_refused', coalesce(v_state = '55000' and v_msg like '%already has a different diff%', false));
    -- Now it may be reviewed.
    update public.switchboard_code_reviews set status = 'reviewed' where id = v_rev;
    v_checks := v_checks || jsonb_build_object('d8_reviewed_once_the_diff_is_here', exists (select 1 from public.switchboard_code_reviews where id = v_rev and status = 'reviewed'));
    -- A newer commit supersedes it; a new review's diff for the old one is refused.
    v_rev2 := (public.switchboard_record_code_review(v_req, v_review || jsonb_build_object('commit', left(c_other, 16), 'commit_full', c_other))->>'review_id')::uuid;
    v_state := null; v_msg := null;
    begin perform public.switchboard_record_code_diff(c_alex, v_diff || jsonb_build_object('review_id', v_rev2));
    exception when others then v_state := sqlstate; v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('d9_newer_review_takes_its_own_commit', coalesce(v_state = '55000' and v_msg like '%not the review''s commit ' || c_other || '%', false));
    v_checks := v_checks || jsonb_build_object('d10_older_review_superseded', exists (select 1 from public.switchboard_code_reviews where id = v_rev and status = 'superseded'));
    insert into public.switchboard_code_reviews (user_id, request_id, commit, commit_full, review, status, superseded_by)
    values (c_alex, v_req, left(c_full, 16), c_full, '{}'::jsonb, 'superseded', left(c_other, 16)) returning id into v_rev2;
    v_state := null; v_msg := null;
    begin perform public.switchboard_record_code_diff(c_alex, v_diff || jsonb_build_object('review_id', v_rev2));
    exception when others then v_state := sqlstate; v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('d11_superseded_refused', coalesce(v_state = '55000' and v_msg like '%is superseded by%', false));

    -- ---- p. the preview's review (a review link on the first review) ----
    insert into public.switchboard_run_links (user_id, request_id, request_version, token_hash, review_id)
    values (c_alex, v_req, 1, encode(sha256(convert_to('w4p-s9-review-token', 'UTF8')), 'hex'), v_rev);
    v_state := null; v_msg := null; v_reply := null;
    begin v_reply := public.switchboard_run_preview('w4p-s9-review-token');
    exception when others then v_state := sqlstate; v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('p1_preview_review_has_the_diff', coalesce(
      (v_reply->'review'->>'commit_full') = c_full and (v_reply->'review'->>'base_commit') = c_base
      and jsonb_array_length(v_reply->'review'->'diff'->'files') = 4 and (v_reply->'review'->>'diff_at') is not null, false));
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('p1_got', v_msg); end if;

    -- ---- c. C3: issue_link refuses the retired kinds ----
    select kind into v_kind from public.switchboard_actions where user_id = c_alex and kind in ('sf_dataop', 'sf_datawrite', 'sf_read_prod_data') limit 1;
    if v_kind is not null then
      insert into public.switchboard_actions (user_id, kind, project_code, payload, headline, created_by)
      select c_alex, a.kind, 'w4p-s9-c3', a.payload, 'TEST: a retired kind', 'claude'
        from public.switchboard_actions a where a.user_id = c_alex and a.kind = v_kind limit 1
      returning id into v_act;
      v_state := null; v_msg := null;
      begin perform public.switchboard_issue_link(v_act);
      exception when others then v_state := sqlstate; v_msg := sqlerrm; end;
      v_checks := v_checks || jsonb_build_object('c1_retired_kind_gets_no_link', coalesce(v_state = '55000' and v_msg like '%' || v_kind || ' is retired, so it has no link%'
        and exists (select 1 from public.switchboard_actions where id = v_act and link_hash is null), false));
      if v_msg is null or v_msg not like '%is retired%' then v_checks := v_checks || jsonb_build_object('c1_got', coalesce(v_msg, 'issued')); end if;
    else
      v_checks := v_checks || jsonb_build_object('c1_retired_kind_gets_no_link', coalesce(
        (select prosrc from pg_proc where oid = 'public.switchboard_issue_link(uuid)'::regprocedure) like '%(''sf_dataop'', ''sf_datawrite'', ''sf_read_prod_data'')%is retired, so it has no link%', false),
        'c1_by_the_body', true);
    end if;
    -- c2 (s10c): by behaviour. A minimal sf_dataquery in its own project is never refused as retired; any other
    -- refusal (a live link, needs_click and so on), or a link, means it isn't retired. (s10d) The payload meets every
    -- insert-time check: the guard's org_type (244, 248), switchboard_dataquery_payload_ok as 244 left it (alias,
    -- org_type, repo, run data-ops/<project>/<folder>, run_tag <project>-s<n>-<4>, one count query with its sha256 and
    -- file), and the project code's format; the guard sets needs_click.
    v_state := null; v_msg := null; v_act := null;
    begin
      insert into public.switchboard_actions (user_id, kind, project_code, payload, headline, created_by)
      values (c_alex, 'sf_dataquery', 'w4p-s9-c2',
              jsonb_build_object('alias', 'w4p-prod', 'org_type', 'production', 'repo', 'C:\Users\Alex\projects\example-sf', 'run', 'data-ops/w4p-s9-c2/run1',
                                 'run_tag', 'w4p-s9-c2-s1-ab12',
                                 'queries', jsonb_build_array(jsonb_build_object('step', 'preflight-counts',
                                   'soql', 'SELECT COUNT() FROM Gift__c WHERE Status__c = ''Open''',
                                   'sha256', encode(sha256(convert_to('SELECT COUNT() FROM Gift__c WHERE Status__c = ''Open''', 'UTF8')), 'hex'),
                                   'file', 'count.soql'))),
              'TEST: sf_dataquery stays', 'claude')
      returning id into v_act;
    exception when others then v_msg := 'insert: ' || sqlerrm;
    end;
    if v_act is not null then
      begin perform public.switchboard_issue_link(v_act);
      exception when others then v_state := sqlstate; v_msg := sqlerrm; end;
    end if;
    v_checks := v_checks || jsonb_build_object('c2_dataquery_stays', coalesce(v_act is not null and (v_msg is null or v_msg not like '%is retired%'), false));
    if v_act is null or v_msg like '%is retired%' then v_checks := v_checks || jsonb_build_object('c2_got', coalesce(v_msg, 'no action')); end if;

    -- ---- j. record_run_outcome: the logic run's job {id, started_at} ----
    insert into public.switchboard_run_requests (user_id, project_code, page, base_page, simulation, pretend, request, evidence, total_count)
    values (c_alex, 'w4p-s9-job', 'dataop', 'dataop', true, true,
            '{"operation": {"kind": "logic", "object": "Gift__c", "class": {"name": "GiftFixBatch", "test_class": "GiftFixBatchTest", "commit": "4f9c2ab", "input": "ids"}},
              "temp_code": {"delete_after": true, "from": "client", "removal_test": "GiftTriggerHandlerTest"},
              "run_tag": "w4p-s9-job-s1-ab12", "headline": "TEST: job", "pretend": {"scenario": "test"}}'::jsonb, '[]'::jsonb, 2)
    returning id into v_req;
    insert into public.switchboard_run_links (user_id, request_id, request_version, token_hash)
    values (c_alex, v_req, 1, encode(sha256(convert_to('w4p-s9-job-token', 'UTF8')), 'hex')) returning id into v_link;
    insert into public.switchboard_actions (user_id, kind, project_code, payload, headline, created_by, created_at)
    values (c_alex, 'sf_run', 'w4p-s9-job', jsonb_build_object('link_id', v_link::text, 'pretend', true), 'TEST: job', 'claude', now() - interval '1 hour')
    returning id into v_act;
    update public.switchboard_actions set status = 'succeeded', picked_up_at = now() - interval '59 minutes' where id = v_act;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'pretend', 'TEST: the batch started', '{"ok": true, "pass": true}'::jsonb, now() - interval '59 minutes', now() - interval '58 minutes')
    returning id into v_run;
    update public.switchboard_run_links set used_at = now() - interval '1 hour', action_id = v_act, desktop = c_desk where id = v_link;
    v_state := null; v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"job": {"id": "7075g00000XyZ12", "started_at": "2026-12-04T10:00:00Z"}, "input": "ids", "id_file": "left"}'::jsonb);
    exception when others then v_state := sqlstate; v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('j1_job_id_and_start_recorded', coalesce(v_state is null and exists (select 1 from public.switchboard_run_requests
      where id = v_req and (outcome->'job'->>'id') = '7075g00000XyZ12' and (outcome->'job'->>'started_at') = '2026-12-04T10:00:00Z' and outcome_run_id = v_run), false));
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('j1_got', v_msg); end if;
    v_state := null; v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"job": {"id": "7075g00000XyZ1", "started_at": "2026-12-04T10:00:00Z"}}'::jsonb);
    exception when others then v_state := sqlstate; v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('j2_bad_job_id', coalesce(v_state = '22023' and v_msg like '%a logic run''s job is {id, started_at}%', false));
    v_state := null; v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"job": {"id": "7075g00000XyZ12AAB", "started_at": "2026-02-30T10:00:00Z"}}'::jsonb);
    exception when others then v_state := sqlstate; v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('j3_not_a_date', coalesce(v_state = '22023' and v_msg like '%a logic run''s job is {id, started_at}%', false));
    v_state := null; v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"job": {"id": "7075g00000XyZ12AAB", "started_at": "2026-12-04T10:00:00Z", "status": "Completed"}}'::jsonb);
    exception when others then v_state := sqlstate; v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('j4_unknown_key', coalesce(v_state = '22023' and v_msg like '%a logic run''s job is {id, started_at}%', false));
    v_state := null; v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"job": {"id": "7075g00000XyZ12AAB"}}'::jsonb);
    exception when others then v_state := sqlstate; v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('j5_id_needs_its_start', coalesce(v_state = '22023', false));
    -- The counts alone, as before s9, on a later run of the link (a resend).
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'pretend', 'TEST: resent', '{"ok": true, "pass": true}'::jsonb, now() - interval '30 minutes', now() - interval '29 minutes')
    returning id into v_run2;
    v_state := null; v_msg := null;
    begin perform public.switchboard_record_run_outcome(v_run2, '{"job": {"batches_done": 2, "batches": 2, "errors": 0}, "input": "ids", "id_file": "deleted"}'::jsonb);
    exception when others then v_state := sqlstate; v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('j6_counts_alone_still_taken', coalesce(v_state is null and exists (select 1 from public.switchboard_run_requests
      where id = v_req and outcome_run_id = v_run2 and (outcome->'job'->>'batches') = '2'), false));
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('j6_got', v_msg); end if;

    -- ---- comments, grants, conformance ----
    v_checks := v_checks || jsonb_build_object('comments_say_s9', coalesce(
      position('s9 (7b.1 section 11)' in coalesce(obj_description('public.switchboard_record_code_review(uuid, jsonb)'::regprocedure, 'pg_proc'), '')) > 0
      and position('7b.1 s9' in coalesce(obj_description('public.switchboard_record_code_diff(uuid, jsonb)'::regprocedure, 'pg_proc'), '')) > 0
      and position('7b.1 C3' in coalesce(obj_description('public.switchboard_issue_link(uuid)'::regprocedure, 'pg_proc'), '')) > 0
      and position('7b.1 s9:' in coalesce(obj_description('public.switchboard_record_run_outcome(uuid, jsonb)'::regprocedure, 'pg_proc'), '')) > 0
      and col_description('public.switchboard_code_reviews'::regclass, (select attnum from pg_attribute where attrelid = 'public.switchboard_code_reviews'::regclass and attname = 'diff')) is not null, false));
    v_checks := v_checks || jsonb_build_object('grants', coalesce(
      has_function_privilege('service_role', 'public.switchboard_record_code_diff(uuid, jsonb)', 'execute')
      and not has_function_privilege('authenticated', 'public.switchboard_record_code_diff(uuid, jsonb)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_record_code_diff(uuid, jsonb)', 'execute')
      and has_function_privilege('authenticated', 'public.switchboard_record_code_review(uuid, jsonb)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_record_code_review(uuid, jsonb)', 'execute')
      and has_function_privilege('authenticated', 'public.switchboard_issue_link(uuid)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_issue_link(uuid)', 'execute')
      and has_function_privilege('service_role', 'public.switchboard_record_run_outcome(uuid, jsonb)', 'execute')
      and not has_function_privilege('authenticated', 'public.switchboard_record_run_outcome(uuid, jsonb)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_record_run_outcome(uuid, jsonb)', 'execute')
      and has_column_privilege('claude_reader', 'public.switchboard_code_reviews', 'diff', 'select')
      and not has_column_privilege('anon', 'public.switchboard_code_reviews', 'diff', 'select'), false));
    v_checks := v_checks || jsonb_build_object('conformant', coalesce(public.platform_check_conformance() like 'CONFORMANT%', false));

    v_result := jsonb_build_object(
      'all_passed', not exists (select 1 from jsonb_each(v_checks) where value = 'false'::jsonb),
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
