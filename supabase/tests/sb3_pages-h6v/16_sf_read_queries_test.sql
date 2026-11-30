-- sb3_pages-h6v s46 (task 5.pg1): migration 265 (spec 17.26), several structured queries in one sf_read, O42 to O49.
-- Acting as Alex (auth.uid() from the JWT claims). Covers:
--   O42 to O44 (switchboard_sf_read_payload_ok): a single read exactly as live (235's ids rule, no label, group_by,
--     tree or new op; the 32,000 limit); queries 1 to 10, the top keys, the label (present, 1 to 60, no control
--     character, not blank, unique); each query's level rules; filters as a flat list or a tree (two levels of
--     all/any/not below the top, at most 20 conditions), not in and like, ids and data only; group_by on a count (1 or
--     2, plain only at data, month only of CreatedDate or LastModifiedDate at ids, each field once); and the table's
--     check through switchboard_queue_helper;
--   O45: switchboard_sf_results' query_index, label, ok and reason, unique per query;
--   O48: nothing taken until every query has stored its row; several results taken at once, in order, a failed query's reason, the expired left out, then none; a single
--     read in today's shape;
--   O49: the read log's group_by and tree filters;
--   the comments, grants and conformance.
-- Everything is undone. Run after the migration with --test.
-- Result: one row, with all_passed, failed and checks.
-- supabase/tests/sb3_pages-h6v/16_sf_read_queries_test.sql

do $$
declare
  c_alex   constant uuid := '26f0707f-b586-4a3e-841c-8c313d6ab1e5';
  c_top    constant jsonb := '{"alias": "test-sb", "production": false}';
  c_qd     constant jsonb := '{"label": "By stage", "level": "data", "object": "Gift__c", "count": true, "group_by": ["Stage__c"]}';
  c_qi     constant jsonb := '{"label": "Ids", "level": "ids", "object": "Gift__c", "fields": ["Id"], "limit": 5}';
  c_cond   constant jsonb := '{"field": "Stage__c", "op": "=", "value": "Pledged"}';
  v_checks jsonb := '{}'::jsonb;
  v_result jsonb;
  v_case   jsonb;
  v_msg    text;
  v_state  text;
  v_a      uuid;
  v_s      uuid;
  v_out    jsonb;
  v_long   text := repeat('x', 20000);
begin
  begin
    perform set_config('request.jwt.claim.sub', c_alex::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_alex, 'role', 'authenticated')::text, true);

    -- ---- O42 to O44: the payload function, case by case: [name, payload, allowed] ----
    for v_case in select * from jsonb_array_elements(jsonb_build_array(
      -- A single read: exactly as live.
      jsonb_build_array('s_ids_fields', c_top || '{"level": "ids", "object": "Gift__c", "fields": ["Id", "CreatedDate"], "limit": 5}'::jsonb, true),
      jsonb_build_array('s_ids_other_field', c_top || '{"level": "ids", "object": "Gift__c", "fields": ["Name"], "limit": 5}'::jsonb, false),
      jsonb_build_array('s_ids_filter_any_field', c_top || jsonb_build_object('level', 'ids', 'object', 'Gift__c', 'count', true, 'filters', jsonb_build_array(c_cond)), true),
      jsonb_build_array('s_data_fields_in', c_top || '{"level": "data", "object": "Gift__c", "fields": ["Name"], "limit": 10, "filters": [{"field": "Stage__c", "op": "in", "value": ["A", "B"]}]}'::jsonb, true),
      jsonb_build_array('s_metadata_objects', c_top || '{"level": "metadata", "objects": ["Gift__c", "Account"]}'::jsonb, true),
      jsonb_build_array('s_objects', c_top || '{"level": "objects"}'::jsonb, true),
      jsonb_build_array('s_label', c_top || '{"level": "objects", "label": "x"}'::jsonb, false),
      jsonb_build_array('s_group_by', c_top || '{"level": "data", "object": "Gift__c", "count": true, "group_by": ["Stage__c"]}'::jsonb, false),
      jsonb_build_array('s_tree', c_top || jsonb_build_object('level', 'data', 'object', 'Gift__c', 'count', true, 'filters', jsonb_build_object('all', jsonb_build_array(c_cond))), false),
      jsonb_build_array('s_not_in', c_top || '{"level": "data", "object": "Gift__c", "count": true, "filters": [{"field": "Stage__c", "op": "not in", "value": ["A"]}]}'::jsonb, false),
      jsonb_build_array('s_limit_1001', c_top || '{"level": "data", "object": "Gift__c", "fields": ["Name"], "limit": 1001}'::jsonb, false),
      jsonb_build_array('s_limit_fraction', c_top || '{"level": "data", "object": "Gift__c", "fields": ["Name"], "limit": 1.5}'::jsonb, false),
      jsonb_build_array('s_over_8000_under_32000', c_top || jsonb_build_object('level', 'data', 'object', 'Gift__c', 'count', true, 'filters', jsonb_build_array(jsonb_build_object('field', 'Name', 'op', '=', 'value', v_long))), true),
      jsonb_build_array('s_over_32000', c_top || jsonb_build_object('level', 'data', 'object', 'Gift__c', 'count', true, 'filters', jsonb_build_array(jsonb_build_object('field', 'Name', 'op', '=', 'value', v_long || v_long))), false),
      jsonb_build_array('s_not_object', '[1, 2]'::jsonb, false),
      -- Queries: the frame.
      jsonb_build_array('m_two', c_top || jsonb_build_object('queries', jsonb_build_array(c_qd, c_qi)), true),
      jsonb_build_array('m_ten', c_top || jsonb_build_object('queries', (select jsonb_agg(c_qi || jsonb_build_object('label', 'Q' || i)) from generate_series(1, 10) i)), true),
      jsonb_build_array('m_eleven', c_top || jsonb_build_object('queries', (select jsonb_agg(c_qi || jsonb_build_object('label', 'Q' || i)) from generate_series(1, 11) i)), false),
      jsonb_build_array('m_none', c_top || '{"queries": []}'::jsonb, false),
      jsonb_build_array('m_not_list', c_top || jsonb_build_object('queries', c_qd), false),
      jsonb_build_array('m_top_level_key', c_top || jsonb_build_object('level', 'data', 'queries', jsonb_build_array(c_qd)), false),
      jsonb_build_array('m_no_alias', jsonb_build_object('production', false, 'queries', jsonb_build_array(c_qd)), false),
      jsonb_build_array('m_production_text', jsonb_build_object('alias', 'test-sb', 'production', 'no', 'queries', jsonb_build_array(c_qd)), false),
      jsonb_build_array('m_alias_in_query', c_top || jsonb_build_object('queries', jsonb_build_array(c_qd || '{"alias": "x"}'::jsonb)), false),
      -- The label.
      jsonb_build_array('m_no_label', c_top || jsonb_build_object('queries', jsonb_build_array(c_qd - 'label'::text)), false),
      jsonb_build_array('m_label_60', c_top || jsonb_build_object('queries', jsonb_build_array(c_qd || jsonb_build_object('label', repeat('L', 60)))), true),
      jsonb_build_array('m_label_61', c_top || jsonb_build_object('queries', jsonb_build_array(c_qd || jsonb_build_object('label', repeat('L', 61)))), false),
      jsonb_build_array('m_label_control', c_top || jsonb_build_object('queries', jsonb_build_array(c_qd || jsonb_build_object('label', 'a' || chr(10) || 'b'))), false),
      jsonb_build_array('m_label_blank', c_top || jsonb_build_object('queries', jsonb_build_array(c_qd || '{"label": "   "}'::jsonb)), false),
      jsonb_build_array('m_label_twice', c_top || jsonb_build_object('queries', jsonb_build_array(c_qd, c_qi || '{"label": "By stage"}'::jsonb)), false),
      jsonb_build_array('m_label_number', c_top || jsonb_build_object('queries', jsonb_build_array(c_qd || '{"label": 7}'::jsonb)), false),
      -- Each query's level rules, as a single read's.
      jsonb_build_array('m_ids_other_field', c_top || jsonb_build_object('queries', jsonb_build_array(c_qi || '{"fields": ["Name"]}'::jsonb)), false),
      jsonb_build_array('m_metadata', c_top || '{"queries": [{"label": "Describe", "level": "metadata", "object": "Gift__c"}]}'::jsonb, true),
      jsonb_build_array('m_metadata_count', c_top || '{"queries": [{"label": "Describe", "level": "metadata", "object": "Gift__c", "count": true}]}'::jsonb, false),
      jsonb_build_array('m_no_object', c_top || '{"queries": [{"label": "N", "level": "data", "count": true}]}'::jsonb, false),
      jsonb_build_array('m_limit_0', c_top || jsonb_build_object('queries', jsonb_build_array(c_qi || '{"limit": 0}'::jsonb)), false),
      -- Filters: a flat list with the new ops, and the tree.
      jsonb_build_array('m_flat_new_ops', c_top || jsonb_build_object('queries', jsonb_build_array(c_qi || '{"filters": [{"field": "Stage__c", "op": "not in", "value": ["A", "B"]}, {"field": "Name", "op": "like", "value": {"contains": "Spring"}}]}'::jsonb)), true),
      jsonb_build_array('m_flat_eleven', c_top || jsonb_build_object('queries', jsonb_build_array(c_qi || jsonb_build_object('filters', (select jsonb_agg(c_cond) from generate_series(1, 11))))), false),
      jsonb_build_array('m_tree_two_levels', c_top || jsonb_build_object('queries', jsonb_build_array(c_qi || jsonb_build_object('filters',
        jsonb_build_object('all', jsonb_build_array(c_cond, jsonb_build_object('any', jsonb_build_array(c_cond, jsonb_build_object('not', c_cond)))))))), true),
      jsonb_build_array('m_tree_three_levels', c_top || jsonb_build_object('queries', jsonb_build_array(c_qi || jsonb_build_object('filters',
        jsonb_build_object('all', jsonb_build_array(jsonb_build_object('any', jsonb_build_array(jsonb_build_object('not', jsonb_build_object('all', jsonb_build_array(c_cond)))))))))), false),
      jsonb_build_array('m_tree_one_condition', c_top || jsonb_build_object('queries', jsonb_build_array(c_qi || jsonb_build_object('filters', c_cond))), true),
      jsonb_build_array('m_tree_20', c_top || jsonb_build_object('queries', jsonb_build_array(c_qi || jsonb_build_object('filters', jsonb_build_object('any', (select jsonb_agg(c_cond) from generate_series(1, 20)))))), true),
      jsonb_build_array('m_tree_21', c_top || jsonb_build_object('queries', jsonb_build_array(c_qi || jsonb_build_object('filters', jsonb_build_object('all', jsonb_build_array(
        jsonb_build_object('any', (select jsonb_agg(c_cond) from generate_series(1, 11))), jsonb_build_object('any', (select jsonb_agg(c_cond) from generate_series(1, 10)))))))), false),
      jsonb_build_array('m_tree_empty_all', c_top || jsonb_build_object('queries', jsonb_build_array(c_qi || '{"filters": {"all": []}}'::jsonb)), false),
      jsonb_build_array('m_tree_two_keys', c_top || jsonb_build_object('queries', jsonb_build_array(c_qi || jsonb_build_object('filters', jsonb_build_object('all', jsonb_build_array(c_cond), 'any', jsonb_build_array(c_cond))))), false),
      jsonb_build_array('m_tree_not_list', c_top || jsonb_build_object('queries', jsonb_build_array(c_qi || jsonb_build_object('filters', jsonb_build_object('not', jsonb_build_array(c_cond))))), false),
      jsonb_build_array('m_not_in_100', c_top || jsonb_build_object('queries', jsonb_build_array(c_qi || jsonb_build_object('filters', jsonb_build_array(jsonb_build_object('field', 'Name', 'op', 'not in', 'value', (select jsonb_agg('v' || i) from generate_series(1, 100) i)))))), true),
      jsonb_build_array('m_not_in_101', c_top || jsonb_build_object('queries', jsonb_build_array(c_qi || jsonb_build_object('filters', jsonb_build_array(jsonb_build_object('field', 'Name', 'op', 'not in', 'value', (select jsonb_agg('v' || i) from generate_series(1, 101) i)))))), false),
      jsonb_build_array('m_not_in_nested', c_top || jsonb_build_object('queries', jsonb_build_array(c_qi || '{"filters": [{"field": "Name", "op": "not in", "value": [["a"]]}]}'::jsonb)), false),
      jsonb_build_array('m_like_starts', c_top || jsonb_build_object('queries', jsonb_build_array(c_qi || '{"filters": [{"field": "Name", "op": "like", "value": {"starts": "G-"}}]}'::jsonb)), true),
      jsonb_build_array('m_like_ends', c_top || jsonb_build_object('queries', jsonb_build_array(c_qi || '{"filters": [{"field": "Name", "op": "like", "value": {"ends": "x"}}]}'::jsonb)), true),
      jsonb_build_array('m_like_text', c_top || jsonb_build_object('queries', jsonb_build_array(c_qi || '{"filters": [{"field": "Name", "op": "like", "value": "G-%"}]}'::jsonb)), false),
      jsonb_build_array('m_like_two', c_top || jsonb_build_object('queries', jsonb_build_array(c_qi || '{"filters": [{"field": "Name", "op": "like", "value": {"starts": "a", "ends": "b"}}]}'::jsonb)), false),
      jsonb_build_array('m_like_other_key', c_top || jsonb_build_object('queries', jsonb_build_array(c_qi || '{"filters": [{"field": "Name", "op": "like", "value": {"matches": "a"}}]}'::jsonb)), false),
      jsonb_build_array('m_like_empty', c_top || jsonb_build_object('queries', jsonb_build_array(c_qi || '{"filters": [{"field": "Name", "op": "like", "value": {"contains": ""}}]}'::jsonb)), false),
      jsonb_build_array('m_like_101', c_top || jsonb_build_object('queries', jsonb_build_array(c_qi || jsonb_build_object('filters', jsonb_build_array(jsonb_build_object('field', 'Name', 'op', 'like', 'value', jsonb_build_object('contains', repeat('a', 101))))))), false),
      jsonb_build_array('m_op_unknown', c_top || jsonb_build_object('queries', jsonb_build_array(c_qi || '{"filters": [{"field": "Name", "op": "between", "value": 1}]}'::jsonb)), false),
      jsonb_build_array('m_condition_extra_key', c_top || jsonb_build_object('queries', jsonb_build_array(c_qi || '{"filters": [{"field": "Name", "op": "=", "value": 1, "x": 1}]}'::jsonb)), false),
      jsonb_build_array('m_condition_no_value', c_top || jsonb_build_object('queries', jsonb_build_array(c_qi || '{"filters": [{"field": "Name", "op": "="}]}'::jsonb)), false),
      jsonb_build_array('m_condition_bad_field', c_top || jsonb_build_object('queries', jsonb_build_array(c_qi || '{"filters": [{"field": "1x", "op": "=", "value": 1}]}'::jsonb)), false),
      jsonb_build_array('m_filters_at_metadata', c_top || jsonb_build_object('queries', jsonb_build_array(jsonb_build_object('label', 'D', 'level', 'metadata', 'object', 'Gift__c', 'filters', jsonb_build_array(c_cond)))), false),
      jsonb_build_array('m_ids_condition_any_field', c_top || jsonb_build_object('queries', jsonb_build_array(c_qi || jsonb_build_object('filters', jsonb_build_object('all', jsonb_build_array(c_cond))))), true),
      -- group_by.
      jsonb_build_array('m_group_by_two_data', c_top || jsonb_build_object('queries', jsonb_build_array(c_qd || '{"group_by": ["Stage__c", {"field": "CreatedDate", "by": "month"}]}'::jsonb)), true),
      jsonb_build_array('m_group_by_month_ids', c_top || '{"queries": [{"label": "M", "level": "ids", "object": "Gift__c", "count": true, "group_by": [{"field": "LastModifiedDate", "by": "month"}]}]}'::jsonb, true),
      jsonb_build_array('m_group_by_plain_ids', c_top || '{"queries": [{"label": "M", "level": "ids", "object": "Gift__c", "count": true, "group_by": ["Stage__c"]}]}'::jsonb, false),
      jsonb_build_array('m_group_by_month_ids_other', c_top || '{"queries": [{"label": "M", "level": "ids", "object": "Gift__c", "count": true, "group_by": [{"field": "CloseDate", "by": "month"}]}]}'::jsonb, false),
      jsonb_build_array('m_group_by_month_data_other', c_top || '{"queries": [{"label": "M", "level": "data", "object": "Gift__c", "count": true, "group_by": [{"field": "CloseDate", "by": "month"}]}]}'::jsonb, true),
      jsonb_build_array('m_group_by_three', c_top || jsonb_build_object('queries', jsonb_build_array(c_qd || '{"group_by": ["A", "B", "C"]}'::jsonb)), false),
      jsonb_build_array('m_group_by_empty', c_top || jsonb_build_object('queries', jsonb_build_array(c_qd || '{"group_by": []}'::jsonb)), false),
      jsonb_build_array('m_group_by_twice', c_top || jsonb_build_object('queries', jsonb_build_array(c_qd || '{"group_by": ["Stage__c", {"field": "Stage__c", "by": "month"}]}'::jsonb)), false),
      jsonb_build_array('m_group_by_week', c_top || jsonb_build_object('queries', jsonb_build_array(c_qd || '{"group_by": [{"field": "CreatedDate", "by": "week"}]}'::jsonb)), false),
      jsonb_build_array('m_group_by_no_count', c_top || jsonb_build_object('queries', jsonb_build_array(c_qi || '{"level": "data", "group_by": ["Stage__c"]}'::jsonb)), false),
      jsonb_build_array('m_group_by_not_list', c_top || jsonb_build_object('queries', jsonb_build_array(c_qd || '{"group_by": "Stage__c"}'::jsonb)), false)
    )) loop
      v_checks := v_checks || jsonb_build_object('payload_' || (v_case->>0),
        coalesce(public.switchboard_sf_read_payload_ok(v_case->1) = ((v_case->2) = 'true'::jsonb), false));
    end loop;
    v_checks := v_checks || jsonb_build_object('payload_null', coalesce(public.switchboard_sf_read_payload_ok(null) = false, false));
    v_checks := v_checks || jsonb_build_object('payload_every_stored_read_allowed',
      not exists (select 1 from public.switchboard_actions where kind = 'sf_read' and not public.switchboard_sf_read_payload_ok(payload)));

    -- ---- the table's check, through the queue ----
    v_msg := null;
    begin v_a := (public.switchboard_queue_helper('sf_read', 'h6v-265-a', c_top || jsonb_build_object('queries', jsonb_build_array(c_qd, c_qi)), 'TEST 265 TWO')->>'action_id')::uuid;
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('queue_two_queries', v_msg is null and v_a is not null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('queue_two_queries_error', v_msg); end if;
    v_msg := null; v_state := null;
    begin perform public.switchboard_queue_helper('sf_read', 'h6v-265-b', c_top || jsonb_build_object('queries', jsonb_build_array(c_qd, c_qd)), 'TEST 265 TWICE');
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    v_checks := v_checks || jsonb_build_object('queue_label_twice_refused', coalesce(v_state = '23514' and v_msg like '%switchboard_actions_sf_read_payload%', false));
    v_s := (public.switchboard_queue_helper('sf_read', 'h6v-265-c', c_top || '{"level": "ids", "object": "Gift__c", "fields": ["Id"], "limit": 5}'::jsonb, 'TEST 265 SINGLE')->>'action_id')::uuid;

    -- ---- O45: the results' new columns ----
    insert into public.switchboard_sf_results (user_id, action_id, query_index, label, rows, row_count)
    values (c_alex, v_a, 0, 'By stage', '[{"Stage__c": "Pledged", "count": 3}]', 1);
    -- One of two stored: nothing is taken yet, and nothing deleted.
    v_checks := v_checks || jsonb_build_object('take_partial_null', public.switchboard_take_sf_result(v_a) is null);
    v_checks := v_checks || jsonb_build_object('take_partial_kept', exists (select 1 from public.switchboard_sf_results where action_id = v_a and query_index = 0));
    insert into public.switchboard_sf_results (user_id, action_id, query_index, label, ok, reason, rows, row_count)
    values (c_alex, v_a, 1, 'Ids', false, 'INVALID_FIELD: no such column', '[]', 0);
    foreach v_case in array array[
      '["index_10", 10, "L", true, null]'::jsonb, '["label_control", 2, "a\nb", true, null]'::jsonb, ('["label_61", 2, "' || repeat('L', 61) || '", true, null]')::jsonb,
      '["failed_no_reason", 2, "L", false, null]'::jsonb, '["ok_with_reason", 2, "L", true, "why"]'::jsonb, '["same_query", 0, "L", true, null]'::jsonb] loop
      v_msg := null; v_state := null;
      begin
        insert into public.switchboard_sf_results (user_id, action_id, query_index, label, ok, reason, rows, row_count)
        values (c_alex, v_a, (v_case->>1)::integer, v_case->>2, (v_case->>3)::boolean, v_case->>4, '[]', 0);
      exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
      v_checks := v_checks || jsonb_build_object('result_refused_' || (v_case->>0),
        coalesce(v_state = case when (v_case->>0) = 'same_query' then '23505' else '23514' end, false));
    end loop;
    -- An expired row is left out (and swept).
    insert into public.switchboard_sf_results (user_id, action_id, query_index, label, rows, row_count, created_at, expires_at)
    values (c_alex, v_a, 2, 'Old', '[]', 0, now() - interval '20 minutes', now() - interval '11 minutes');

    -- ---- O48: taken at once, in order ----
    v_out := public.switchboard_take_sf_result(v_a);
    v_checks := v_checks || jsonb_build_object('take_results_two', coalesce(jsonb_array_length(v_out->'results') = 2, false));
    v_checks := v_checks || jsonb_build_object('take_in_order', coalesce((v_out->'results'->0->'index') = '0'::jsonb and (v_out->'results'->1->'index') = '1'::jsonb, false));
    v_checks := v_checks || jsonb_build_object('take_ok_result', coalesce((v_out->'results'->0) = jsonb_build_object('index', 0, 'label', 'By stage', 'ok', true, 'count', 1,
      'rows', '[{"Stage__c": "Pledged", "count": 3}]'::jsonb, 'truncated', false, 'production_full_data', false), false));
    v_checks := v_checks || jsonb_build_object('take_failed_result', coalesce((v_out->'results'->1->'ok') = 'false'::jsonb
      and (v_out->'results'->1->>'reason') = 'INVALID_FIELD: no such column' and (v_out->'results'->1->'rows') = '[]'::jsonb, false));
    v_checks := v_checks || jsonb_build_object('take_action_id', coalesce((v_out->>'action_id') = v_a::text, false));
    v_checks := v_checks || jsonb_build_object('take_deleted_all', not exists (select 1 from public.switchboard_sf_results where action_id = v_a));
    v_checks := v_checks || jsonb_build_object('take_again_null', public.switchboard_take_sf_result(v_a) is null);

    -- A single read: today's shape, exactly.
    insert into public.switchboard_sf_results (user_id, action_id, rows, row_count, truncated)
    values (c_alex, v_s, '[{"Id": "a0X000000000001AAA"}]', 1, false);
    v_checks := v_checks || jsonb_build_object('single_defaults', coalesce((select query_index = 0 and label is null and ok and reason is null from public.switchboard_sf_results where action_id = v_s), false));
    v_out := public.switchboard_take_sf_result(v_s);
    v_checks := v_checks || jsonb_build_object('single_shape', coalesce((select array_agg(k order by k) from jsonb_object_keys(v_out) k)
      = array['action_id', 'created_at', 'expires_at', 'production_full_data', 'row_count', 'rows', 'truncated'], false));
    v_checks := v_checks || jsonb_build_object('single_rows', coalesce((v_out->'rows') = '[{"Id": "a0X000000000001AAA"}]'::jsonb and (v_out->'row_count') = '1'::jsonb, false));

    -- ---- O49: the read log ----
    v_msg := null;
    begin
      insert into public.switchboard_sf_read_log (user_id, action_id, stage, org_alias, level, object, filters, group_by)
      values (c_alex, v_a, 'queued', 'test-sb', 'ids', 'Gift__c', jsonb_build_object('all', jsonb_build_array(c_cond)), '[{"field": "CreatedDate", "by": "month"}]');
    exception when others then v_msg := sqlerrm; end;
    v_checks := v_checks || jsonb_build_object('log_tree_and_group_by', v_msg is null);
    if v_msg is not null then v_checks := v_checks || jsonb_build_object('log_tree_and_group_by_error', v_msg); end if;
    v_msg := null; v_state := null;
    begin
      insert into public.switchboard_sf_read_log (user_id, stage, org_alias, group_by) values (c_alex, 'queued', 'test-sb', '{"field": "Stage__c"}');
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    v_checks := v_checks || jsonb_build_object('log_group_by_not_list_refused', coalesce(v_state = '23514', false));
    v_msg := null; v_state := null;
    begin
      insert into public.switchboard_sf_read_log (user_id, stage, org_alias, filters) values (c_alex, 'queued', 'test-sb', '"Stage__c = 1"');
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    v_checks := v_checks || jsonb_build_object('log_filters_text_refused', coalesce(v_state = '23514', false));

    -- ---- comments, grants and conformance ----
    v_checks := v_checks || jsonb_build_object('comments_say_265', coalesce(position('265' in obj_description('public.switchboard_sf_read_payload_ok(jsonb)'::regprocedure, 'pg_proc')) > 0
      and position('265' in obj_description('public.switchboard_take_sf_result(uuid)'::regprocedure, 'pg_proc')) > 0
      and (select bool_and(col_description('public.switchboard_sf_results'::regclass, a.attnum) is not null) from pg_attribute a
            where a.attrelid = 'public.switchboard_sf_results'::regclass and a.attname in ('query_index', 'label', 'ok', 'reason'))
      and col_description('public.switchboard_sf_read_log'::regclass, (select attnum from pg_attribute where attrelid = 'public.switchboard_sf_read_log'::regclass and attname = 'group_by')) is not null, false));
    v_checks := v_checks || jsonb_build_object('grants', coalesce(has_function_privilege('authenticated', 'public.switchboard_sf_read_payload_ok(jsonb)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_sf_read_payload_ok(jsonb)', 'execute')
      and has_function_privilege('authenticated', 'public.switchboard_take_sf_result(uuid)', 'execute')
      and not has_function_privilege('anon', 'public.switchboard_take_sf_result(uuid)', 'execute'), false));
    v_checks := v_checks || jsonb_build_object('unique_per_query', exists (select 1 from pg_constraint where conname = 'switchboard_sf_results_one_per_query')
      and not exists (select 1 from pg_constraint where conname = 'switchboard_sf_results_one_per_action'));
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
