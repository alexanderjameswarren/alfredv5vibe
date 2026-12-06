-- sb3_runpages-w4p 7b.1 s11b: the reads migration (supabase/migrations/271_reads.sql, numbered at s12). Run after it
-- is applied. Acting as Alex (auth.uid() from the JWT claims); the reads and setups are queued by hand, each in its own
-- project.
-- Covers:
--   p. switchboard_sf_read_payload_ok: {alias, production, queries: [{label, soql}]} with its limits (1 to 10 queries,
--      labels 1 to 60 printable and unique, soql a SELECT, the payload at most 100,000; s15: no per-query length, as
--      Salesforce's 15,000 encoded is the queue tool's check); 265's shapes still accepted, for old rows;
--   g. the guard: a new read in an old shape refused, a SELECT read queued; a new sb_setup org with a level refused,
--      one without queued; an old read's status still changes;
--   t. switchboard_take_sf_result: nothing until every query has stored, then every result at once in order, with no
--      production_full_data, then gone; an old single read gives nothing;
--   c. switchboard_sf_results has no production_full_data; switchboard_sf_read_log has label, with its check, and keeps
--      its old columns; every stored sf_read and sb_setup row still passes;
--   the grants (anon gets nothing) and conformance.
-- Everything is undone. Run with --test. Result: one row, with all_passed, failed and checks.
-- supabase/tests/sb3_runpages-w4p/5_reads_test.sql

do $$
declare
  c_alex  constant uuid := '26f0707f-b586-4a3e-841c-8c313d6ab1e5';
  c_read  constant jsonb := '{"alias": "t5-sb", "production": false, "queries": [
      {"label": "Pledged", "soql": "SELECT COUNT() FROM Gift__c WHERE Stage__c = ''Pledged''"},
      {"label": "By stage", "soql": "\n  select Stage__c, COUNT(Id) FROM Gift__c GROUP BY Stage__c"}]}';
  c_single constant jsonb := '{"alias": "t5-sb", "production": false, "level": "ids", "object": "Gift__c", "count": true}';
  c_struct constant jsonb := '{"alias": "t5-sb", "production": true, "queries": [
      {"label": "By stage", "level": "data", "object": "Gift__c", "count": true, "group_by": ["Stage__c"]}]}';
  c_sb    constant jsonb := '{"command": "org add", "client": "t5client", "orgs": [{"alias": "t5client-dev", "type": "developer",
      "login": "admin", "cli_deploy": false, "shared": false}]}';
  v_checks jsonb := '{}'::jsonb;
  v_result jsonb;
  v_state  text;
  v_msg    text;
  v_a      uuid;
  v_old    uuid;
  v_out    jsonb;
  v_ten    jsonb;
  v_q      jsonb;
begin
  begin
    perform set_config('request.jwt.claim.sub', c_alex::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_alex, 'role', 'authenticated')::text, true);

    -- p. The payload check.
    v_ten := jsonb_build_object('alias', 't5-sb', 'production', true, 'queries',
               (select jsonb_agg(jsonb_build_object('label', 'Q' || i, 'soql', 'SELECT COUNT() FROM Gift__c')) from generate_series(1, 10) i));
    v_checks := v_checks || jsonb_build_object(
      'p_select_read_ok', public.switchboard_sf_read_payload_ok(c_read),
      'p_ten_queries_ok', public.switchboard_sf_read_payload_ok(v_ten),
      'p_eleven_refused', not public.switchboard_sf_read_payload_ok(jsonb_set(v_ten, '{queries,10}', '{"label": "Q11", "soql": "SELECT COUNT() FROM Gift__c"}', true)),
      'p_none_refused', not public.switchboard_sf_read_payload_ok(jsonb_set(c_read, '{queries}', '[]')),
      'p_label_60_ok', public.switchboard_sf_read_payload_ok(jsonb_set(c_read, '{queries,0,label}', to_jsonb(repeat('L', 60)))),
      'p_label_61_refused', not public.switchboard_sf_read_payload_ok(jsonb_set(c_read, '{queries,0,label}', to_jsonb(repeat('L', 61)))),
      'p_label_control_refused', not public.switchboard_sf_read_payload_ok(jsonb_set(c_read, '{queries,0,label}', to_jsonb(E'a\tb'::text))),
      'p_label_blank_refused', not public.switchboard_sf_read_payload_ok(jsonb_set(c_read, '{queries,0,label}', '"   "')),
      'p_label_twice_refused', not public.switchboard_sf_read_payload_ok(jsonb_set(c_read, '{queries,1,label}', '"Pledged"')),
      -- s15 (contract section 9): no per-query length here; Salesforce's 15,000 encoded is the queue tool's check.
      'p_soql_20001_ok_no_query_length', public.switchboard_sf_read_payload_ok(jsonb_set(c_read, '{queries,0,soql}',
                           to_jsonb('SELECT Id FROM Contact WHERE Name = ''' || repeat('x', 20000 - 37) || ''''))),
      'p_one_query_over_payload_refused', not public.switchboard_sf_read_payload_ok(jsonb_set(c_read, '{queries,0,soql}',
                           to_jsonb('SELECT Id FROM Contact WHERE Name = ''' || repeat('x', 100000) || ''''))),
      'p_payload_95000_ok', public.switchboard_sf_read_payload_ok(jsonb_build_object('alias', 't5-sb', 'production', true, 'queries',
                            (select jsonb_agg(jsonb_build_object('label', 'Q' || i, 'soql',
                                    'SELECT Id FROM Contact WHERE Name = ''' || repeat('x', 19000) || '''')) from generate_series(1, 5) i))),
      'p_not_select_refused', not public.switchboard_sf_read_payload_ok(jsonb_set(c_read, '{queries,0,soql}', '"UPDATE Gift__c SET Stage__c = null"'))
                              and not public.switchboard_sf_read_payload_ok(jsonb_set(c_read, '{queries,0,soql}', '"SELECTId FROM Gift__c"'))
                              and not public.switchboard_sf_read_payload_ok(jsonb_set(c_read, '{queries,0,soql}', '""')),
      'p_query_key_refused', not public.switchboard_sf_read_payload_ok(jsonb_set(c_read, '{queries,0,level}', '"data"')),
      'p_top_key_refused', not public.switchboard_sf_read_payload_ok(c_read || '{"count": true}'::jsonb),
      'p_alias_refused', not public.switchboard_sf_read_payload_ok(jsonb_set(c_read, '{alias}', '"bad alias"')),
      'p_production_refused', not public.switchboard_sf_read_payload_ok(jsonb_set(c_read, '{production}', '"yes"')),
      'p_100000_refused', not public.switchboard_sf_read_payload_ok(jsonb_build_object('alias', 't5-sb', 'production', true, 'queries',
                            (select jsonb_agg(jsonb_build_object('label', 'Q' || i, 'soql',
                                    'SELECT Id FROM Contact WHERE Name = ''' || repeat('x', 19000) || '''')) from generate_series(1, 6) i))),
      'p_old_shapes_still_ok', public.switchboard_sf_read_payload_ok(c_single) and public.switchboard_sf_read_payload_ok(c_struct));

    -- g. The guard.
    v_a := (public.switchboard_queue_helper('sf_read', 't5-read', c_read, 'SF READ ON t5-sb (SANDBOX): 2 QUERIES')->>'action_id')::uuid;
    v_checks := v_checks || jsonb_build_object('g_select_read_queued',
      coalesce((select status = 'queued' from public.switchboard_actions where id = v_a), false));
    foreach v_q in array array[c_single, c_struct, jsonb_set(c_read, '{queries,1}', c_struct->'queries'->0)] loop
      v_state := null; v_msg := null;
      begin
        perform public.switchboard_queue_helper('sf_read', 't5-old', v_q, 'T5 OLD READ');
      exception when others then v_state := sqlstate; v_msg := sqlerrm; end;
      v_checks := v_checks || jsonb_build_object('g_old_read_refused_' || (select count(*) from jsonb_object_keys(v_checks) k where k like 'g_old_read_refused_%'),
        v_state = '23514' and coalesce(v_msg ~ 'structured queries are gone', false));
    end loop;
    perform public.switchboard_queue_helper('sb_setup', null, c_sb, 'SB ORG ADD t5client-dev FOR CLIENT t5client');
    v_checks := v_checks || jsonb_build_object('g_sb_without_level_queued',
      exists (select 1 from public.switchboard_actions where kind = 'sb_setup' and payload->>'client' = 't5client' and status = 'queued'));
    v_state := null; v_msg := null;
    begin
      perform public.switchboard_queue_helper('sb_setup', 'sb-t5level',
        jsonb_set(c_sb, '{orgs,0,level}', '"metadata"') || '{"client": "t5level"}'::jsonb, 'SB ORG ADD WITH LEVEL');
    exception when others then v_state := sqlstate; v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('g_sb_with_level_refused', v_state = '23514' and coalesce(v_msg ~ 'takes no level', false));
    -- An old row still changes status: the constraints accept its shape (s11 Q1).
    select id into v_old from public.switchboard_actions where kind = 'sf_read' and not (payload ? 'queries') limit 1;
    v_state := null;
    begin
      update public.switchboard_actions set status = status where id = v_old;
    exception when others then v_state := sqlstate; v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('g_old_read_status_changes', v_state is null);

    -- t. The take.
    insert into public.switchboard_sf_results (user_id, action_id, query_index, label, rows, row_count)
    values (c_alex, v_a, 1, 'By stage', '[{"Stage__c": "Pledged", "expr0": 3}]', 1);
    v_checks := v_checks || jsonb_build_object('t_nothing_until_all', public.switchboard_take_sf_result(v_a) is null
      and exists (select 1 from public.switchboard_sf_results where action_id = v_a));
    insert into public.switchboard_sf_results (user_id, action_id, query_index, label, ok, reason, rows, row_count)
    values (c_alex, v_a, 0, 'Pledged', false, '400 MALFORMED_QUERY', '[]', 0);
    v_out := public.switchboard_take_sf_result(v_a);
    v_checks := v_checks || jsonb_build_object(
      't_all_at_once_in_order', coalesce((select array_agg(r->>'label' order by ord) from jsonb_array_elements(v_out->'results') with ordinality x(r, ord))
                                         = array['Pledged', 'By stage'], false),
      't_keys', coalesce((select array_agg(k order by k) from jsonb_object_keys(v_out->'results'->1) k)
                         = array['count', 'index', 'label', 'ok', 'rows', 'truncated'], false)
                and coalesce((select array_agg(k order by k) from jsonb_object_keys(v_out->'results'->0) k)
                         = array['count', 'index', 'label', 'ok', 'reason', 'rows', 'truncated'], false)
                and (v_out - array['action_id', 'results']) = '{}'::jsonb,
      't_no_production_full_data', not coalesce(v_out::text like '%production_full_data%', true),
      't_gone_after', public.switchboard_take_sf_result(v_a) is null
                      and not exists (select 1 from public.switchboard_sf_results where action_id = v_a));
    v_checks := v_checks || jsonb_build_object('t_old_single_read_nothing',
      v_old is null or public.switchboard_take_sf_result(v_old) is null);

    -- c. The columns and the stored rows.
    v_checks := v_checks || jsonb_build_object(
      'c_results_no_production_full_data', not exists (select 1 from pg_attribute where attrelid = 'public.switchboard_sf_results'::regclass
                                                       and attname = 'production_full_data' and not attisdropped),
      'c_log_has_label', exists (select 1 from pg_attribute where attrelid = 'public.switchboard_sf_read_log'::regclass
                                 and attname = 'label' and not attisdropped),
      'c_log_keeps_old_columns', (select count(*) from pg_attribute where attrelid = 'public.switchboard_sf_read_log'::regclass
                                  and attname in ('level', 'object', 'objects', 'fields', 'filters', 'group_by') and not attisdropped) = 6,
      'c_stored_reads_pass', not exists (select 1 from public.switchboard_actions where kind = 'sf_read'
                                         and not public.switchboard_sf_read_payload_ok(payload)));
    insert into public.switchboard_sf_read_log (user_id, action_id, stage, org_alias, label, query_text, row_count)
    values (c_alex, v_a, 'ran', 't5-sb', 'By stage', c_read->'queries'->1->>'soql', 1);
    v_checks := v_checks || jsonb_build_object('c_log_label_stored',
      exists (select 1 from public.switchboard_sf_read_log where action_id = v_a and label = 'By stage'));
    v_state := null;
    begin
      insert into public.switchboard_sf_read_log (user_id, action_id, stage, org_alias, label) values (c_alex, v_a, 'ran', 't5-sb', repeat('L', 61));
    exception when others then v_state := sqlstate; end;
    v_checks := v_checks || jsonb_build_object('c_log_label_61_refused', v_state = '23514');
    v_state := null;
    begin
      insert into public.switchboard_sf_read_log (user_id, action_id, stage, org_alias, label) values (c_alex, v_a, 'ran', 't5-sb', E'a\nb');
    exception when others then v_state := sqlstate; end;
    v_checks := v_checks || jsonb_build_object('c_log_label_control_refused', v_state = '23514');

    -- The grants and conformance.
    v_checks := v_checks || jsonb_build_object('grants', coalesce(
      has_function_privilege('authenticated', 'public.switchboard_take_sf_result(uuid)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_take_sf_result(uuid)', 'execute')
      and has_function_privilege('authenticated', 'public.switchboard_sf_read_payload_ok(jsonb)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_sf_read_payload_ok(jsonb)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_actions_guard()', 'execute'), false));
    v_checks := v_checks || jsonb_build_object('conformant', coalesce(public.platform_check_conformance() like 'CONFORMANT%', false));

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
