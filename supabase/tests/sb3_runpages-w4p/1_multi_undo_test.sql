-- sb3_runpages-w4p: migration 268_multi_undo.sql (the queue backstop). Acting as Alex
-- (auth.uid() from the JWT claims). The two data operations are inserted by hand: the queue reads only their rows.
-- Covers:
--   a. an undo whose own operation kind is multi is refused, 23514, in the page's words;
--   b. an insert undo whose undo_of.request_id names a multi data operation is refused, 23514, naming that request;
--   c. an insert undo of an insert data operation still queues, as an undo page;
--   the comment, the grants (authenticated executes, anon doesn't) and conformance.
-- Everything is undone. Run after 268 is applied, with --test.
-- Result: one row, with all_passed, failed and checks.
-- supabase/tests/sb3_runpages-w4p/1_multi_undo_test.sql

do $$
declare
  c_alex   constant uuid := '26f0707f-b586-4a3e-841c-8c313d6ab1e5';
  c_undo   constant jsonb := '{"page": "undo", "project_code": "w4p-multi-undo", "run_tag": "w4p-multi-undo-s2-ab12", "headline": "TEST: multi undo", "simulation": true,
    "problem": {"label": "P1", "sentence": "A test."}, "side_effects": "None, a test.",
    "orgs": [{"alias": "test-w4p-sb", "org_type": "sandbox", "role": "target"}],
    "selected_by": {"kind": "ids", "text": "The records the run created."}, "counts": {"undo_up_to": 3},
    "undo_of": {"run_tag": "w4p-multi-undo-s1-ab11", "stopped": false}, "steps": [{"code": "write"}]}';
  v_checks jsonb := '{}'::jsonb;
  v_result jsonb;
  v_multi  uuid;
  v_insert uuid;
  v_state  text;
  v_msg    text;
  v_reply  jsonb;
begin
  begin
    perform set_config('request.jwt.claim.sub', c_alex::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_alex, 'role', 'authenticated')::text, true);
    insert into public.switchboard_run_requests (user_id, project_code, page, base_page, simulation, pretend, request, evidence, total_count)
    values (c_alex, 'w4p-multi-undo', 'dataop', 'dataop', true, false,
            '{"operation": {"kind": "multi", "object": "Account", "steps": [{"object": "Account", "kind": "insert", "count": 2}, {"object": "Contact", "kind": "insert", "count": 1}]}}'::jsonb, '[]'::jsonb, 3)
    returning id into v_multi;
    insert into public.switchboard_run_requests (user_id, project_code, page, base_page, simulation, pretend, request, evidence, total_count)
    values (c_alex, 'w4p-multi-undo', 'dataop', 'dataop', true, false, '{"operation": {"kind": "insert", "object": "Account"}}'::jsonb, '[]'::jsonb, 3)
    returning id into v_insert;

    -- ---- a. the undo's own kind is multi ----
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_queue_run_request(c_undo || '{"operation": {"kind": "multi", "object": "Account"}}'::jsonb);
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('a_multi_undo_refused_23514', coalesce(v_state = '23514', false));
    v_checks := v_checks || jsonb_build_object('a_multi_undo_words', coalesce(v_msg = 'switchboard_queue_run_request: a run across several objects has no undo page. Its undo is backup only: the Ids of everything created are saved on your PC. No link was issued.', false));

    -- ---- b. an insert undo naming the multi data operation ----
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_queue_run_request(c_undo || jsonb_build_object('operation', '{"kind": "insert", "object": "Account"}'::jsonb,
        'undo_of', jsonb_build_object('run_tag', 'w4p-multi-undo-s1-ab11', 'stopped', false, 'request_id', v_multi)));
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('b_undo_of_multi_refused_23514', coalesce(v_state = '23514', false));
    v_checks := v_checks || jsonb_build_object('b_undo_of_multi_words', coalesce(v_msg = format('switchboard_queue_run_request: request %s is a run across several objects, which has no undo page. Its undo is backup only: the Ids of everything created are saved on your PC. No link was issued.', v_multi), false));

    -- ---- c. an insert undo of an insert data operation still queues ----
    v_state := null; v_msg := null; v_reply := null;
    begin
      v_reply := public.switchboard_queue_run_request(c_undo || jsonb_build_object('operation', '{"kind": "insert", "object": "Account"}'::jsonb,
        'undo_of', jsonb_build_object('run_tag', 'w4p-multi-undo-s1-ab11', 'stopped', false, 'request_id', v_insert)));
    exception when others then v_state := sqlstate; v_msg := sqlerrm;
    end;
    v_checks := v_checks || jsonb_build_object('c_insert_undo_queues', coalesce(v_state is null and exists (
      select 1 from public.switchboard_run_requests r
       where r.id = (v_reply->>'request_id')::uuid and r.page = 'undo' and r.base_page = 'undo'
         and (r.request->'undo_of'->>'request_id') = v_insert::text), false));
    if v_msg is not null then
      v_checks := v_checks || jsonb_build_object('c_refused_with', v_msg);
    end if;

    -- ---- comment, grants, conformance ----
    v_checks := v_checks || jsonb_build_object('comment_says_268', coalesce(position('268:' in coalesce(obj_description('public.switchboard_queue_run_request(jsonb)'::regprocedure, 'pg_proc'), '')) > 0, false));
    v_checks := v_checks || jsonb_build_object('grants', coalesce(
      has_function_privilege('authenticated', 'public.switchboard_queue_run_request(jsonb)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_queue_run_request(jsonb)', 'execute'), false));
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
