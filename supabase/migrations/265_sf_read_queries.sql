-- 265 (numbered at s46 by claims.cmd number-migration), sb3_pages-h6v s46, task 5.pg1: the database side of data runs'
-- slice 5, O42 to O49 (several structured queries in one sf_read), agreed with the hub. Spec: 17.26.
-- Schema change: one new function, one constraint moved into it, two tables gain columns, one unique constraint swapped,
-- one function replaced. No data change.
-- Live state checked on 2026-11-30 (s46): switchboard_actions_sf_read_payload is 240's check exactly (235's ids rule
-- included: an ids read returns only Id, CreatedDate and LastModifiedDate; its filters may name any field, the desktop
-- helper limiting them); switchboard_take_sf_result is 233's (md5 1924003b). 246 is the sf_datawrite Id rule and does
-- not touch sf_read.
--   1. switchboard_sf_read_payload_ok(jsonb): the payload check as a function (immutable; false, never an error, on any
--      shape). A single read is checked exactly as live, by 240's expression ported unchanged (only the length moves
--      to the top, at 32,000 characters, O42). Or {alias, production, queries}: queries 1 to 10, each today's keys
--      without alias and production, plus label (1 to 60 characters, no control character, unique in the action) and
--      group_by on a count; each checked by the same expression under the action's alias and production, its filters
--      and group_by apart:
--        filters (O43): today's flat list (1 to 10 conditions) or a node: a condition {field, op, value}, {all: [nodes]},
--        {any: [nodes]} or {not: node}, at most two levels of all/any/not below the top, at most 20 conditions in all.
--        ops: today's =, !=, <, <=, >, >=, in, plus "not in" (a list of 1 to 100, like in) and "like", whose value is
--        exactly one of {starts}, {contains}, {ends}, text 1 to 100 characters. Only at levels ids and data. As today
--        (235), an ids read's condition fields may be any field; the helper limits them.
--        group_by (O44): on a count only, 1 or 2 entries, each a field name or {field, by: "month"}, each field once.
--        With any plain entry the level is data; at ids only {field: CreatedDate or LastModifiedDate, by: month}.
--      switchboard_actions_sf_read_payload calls it.
--   2. switchboard_sf_results (O45): query_index (0 to 9), label, ok, reason (null exactly when ok); unique
--      (action_id, query_index) in place of unique (action_id). A single read is query_index 0, no label, ok. The
--      10-minute expiry, the 1000-row cap and take-once are unchanged. (A grouped count's 200 rows is the runner's to
--      hold, s47: nothing in a row says it is grouped.)
--   3. switchboard_sf_read_log (O49): group_by (a json array, null when none); filters may now be the tree (an object)
--      as asked, as well as today's array. Still never rows.
--   4. switchboard_take_sf_result (O48): for an action with queries, {action_id, results: [{index, label, ok, count,
--      rows, truncated, production_full_data, reason?}]} ordered by index, every query's row deleted at once; a single
--      read's result keeps today's shape exactly. Same signature and grants.
-- The runner (switchboard-runner) inserts result and log rows directly; a second row for the same (action, index)
-- still answers 23505, its "already stored". Writing one row per query is s47's.
-- Ends with a smoke check (undone) and the conformance check.
-- Test: supabase/tests/sb3_pages-h6v/16_sf_read_queries_test.sql, with --test, after this is applied.

-- ============================================================================
-- 1. The payload check, as a function.
-- ============================================================================
create or replace function public.switchboard_sf_read_payload_ok(p_payload jsonb)
returns boolean
language plpgsql
immutable
set search_path = public, pg_temp
as $$
declare
  c_name    constant text := '^[A-Za-z][A-Za-z0-9_]{0,79}$';
  v_ones    jsonb[] := '{}';
  v_one     jsonb;
  v_ok      boolean;
  v_q       jsonb;
  v_labels  text[] := '{}';
  v_label   text;
  v_f       jsonb;
  v_nodes   jsonb[];
  v_depths  integer[];
  v_node    jsonb;
  v_depth   integer;
  v_steps   integer;
  v_conds   jsonb[];
  v_c       jsonb;
  v_op      text;
  v_g       jsonb;
  v_gf      text;
  v_gfields text[];
  v_plain   boolean;
begin
  if p_payload is null or jsonb_typeof(p_payload) is distinct from 'object' then
    return false;
  end if;
  -- O42: 32,000 characters, the single read's 8,000 raised with it.
  if length(p_payload::text) > 32000 then
    return false;
  end if;

  if not (p_payload ? 'queries') then
    -- Today's single read, checked below exactly as live.
    v_ones := array[p_payload];
  else
    -- O42: {alias, production, queries}.
    if (p_payload - array['alias', 'production', 'queries']) <> '{}'::jsonb then
      return false;
    end if;
    if jsonb_typeof(p_payload->'queries') is distinct from 'array' then
      return false;
    end if;
    if jsonb_array_length(p_payload->'queries') not between 1 and 10 then
      return false;
    end if;
    for v_q in select q from jsonb_array_elements(p_payload->'queries') q loop
      if jsonb_typeof(v_q) is distinct from 'object' then
        return false;
      end if;
      if (v_q - array['level', 'object', 'objects', 'count', 'fields', 'limit', 'filters', 'label', 'group_by']) <> '{}'::jsonb then
        return false;
      end if;
      -- The label: 1 to 60 characters, none a control character, not blank, unique in the action.
      if jsonb_typeof(v_q->'label') is distinct from 'string' then
        return false;
      end if;
      v_label := v_q->>'label';
      if v_label !~ '^[^[:cntrl:]]{1,60}$' or btrim(v_label) = '' or v_label = any(v_labels) then
        return false;
      end if;
      v_labels := v_labels || v_label;
      -- Today's rules for its level, on the query without its label, group_by and filters, under the action's alias
      -- and production (a missing one becomes JSON null, which they refuse).
      v_ones := v_ones || ((v_q - array['label', 'group_by', 'filters'])
                           || jsonb_build_object('alias', p_payload->'alias', 'production', p_payload->'production'));

      -- O43: the filters, a flat list or a tree, at levels ids and data only.
      if v_q ? 'filters' then
        if coalesce(v_q->>'level', '') not in ('ids', 'data') then
          return false;
        end if;
        v_f := v_q->'filters';
        v_conds := '{}';
        if jsonb_typeof(v_f) = 'array' then
          if jsonb_array_length(v_f) not between 1 and 10 then
            return false;
          end if;
          v_conds := array(select e from jsonb_array_elements(v_f) e);
        elsif jsonb_typeof(v_f) = 'object' then
          v_nodes := array[v_f];
          v_depths := array[0];
          v_steps := 0;
          while cardinality(v_nodes) > 0 loop
            v_node := v_nodes[1];
            v_depth := v_depths[1];
            v_nodes := v_nodes[2:];
            v_depths := v_depths[2:];
            v_steps := v_steps + 1;
            if v_steps > 200 then
              return false;
            end if;
            if jsonb_typeof(v_node) is distinct from 'object' then
              return false;
            end if;
            if (v_node ? 'all') or (v_node ? 'any') or (v_node ? 'not') then
              -- all/any/not: one key; at most two levels of them below the top (the top is depth 0).
              if v_depth > 2 then
                return false;
              end if;
              if (select count(*) from jsonb_object_keys(v_node)) <> 1 then
                return false;
              end if;
              if v_node ? 'not' then
                v_nodes := v_nodes || array[v_node->'not'];
                v_depths := v_depths || (v_depth + 1);
              else
                v_g := coalesce(v_node->'all', v_node->'any');
                if jsonb_typeof(v_g) is distinct from 'array' then
                  return false;
                end if;
                if jsonb_array_length(v_g) < 1 then
                  return false;
                end if;
                v_nodes := v_nodes || array(select e from jsonb_array_elements(v_g) e);
                v_depths := v_depths || array_fill(v_depth + 1, array[jsonb_array_length(v_g)]);
              end if;
            else
              v_conds := v_conds || array[v_node];
            end if;
          end loop;
        else
          return false;
        end if;
        if cardinality(v_conds) not between 1 and 20 then
          return false;
        end if;
        foreach v_c in array v_conds loop
          if jsonb_typeof(v_c) is distinct from 'object' then
            return false;
          end if;
          if (v_c - array['field', 'op', 'value']) <> '{}'::jsonb or not (v_c ?& array['field', 'op', 'value']) then
            return false;
          end if;
          if jsonb_typeof(v_c->'field') is distinct from 'string' or (v_c->>'field') !~ c_name then
            return false;
          end if;
          if jsonb_typeof(v_c->'op') is distinct from 'string' then
            return false;
          end if;
          v_op := v_c->>'op';
          if v_op in ('=', '!=', '<', '<=', '>', '>=') then
            if jsonb_typeof(v_c->'value') not in ('string', 'number', 'boolean', 'null') then
              return false;
            end if;
          elsif v_op in ('in', 'not in') then
            if jsonb_typeof(v_c->'value') is distinct from 'array' then
              return false;
            end if;
            if jsonb_array_length(v_c->'value') not between 1 and 100 then
              return false;
            end if;
            if exists (select 1 from jsonb_array_elements(v_c->'value') x where jsonb_typeof(x) not in ('string', 'number', 'boolean', 'null')) then
              return false;
            end if;
          elsif v_op = 'like' then
            -- Exactly one of starts, contains, ends, its text 1 to 100 characters.
            if jsonb_typeof(v_c->'value') is distinct from 'object' then
              return false;
            end if;
            if (select count(*) from jsonb_object_keys(v_c->'value')) <> 1
               or ((v_c->'value') - array['starts', 'contains', 'ends']) <> '{}'::jsonb then
              return false;
            end if;
            v_g := (select e.value from jsonb_each(v_c->'value') e);
            if jsonb_typeof(v_g) is distinct from 'string' then
              return false;
            end if;
            if length(v_g #>> '{}') not between 1 and 100 then
              return false;
            end if;
          else
            return false;
          end if;
        end loop;
      end if;

      -- O44: group_by, on a count only.
      if v_q ? 'group_by' then
        if (v_q->'count') is distinct from 'true'::jsonb then
          return false;
        end if;
        if coalesce(v_q->>'level', '') not in ('ids', 'data') then
          return false;
        end if;
        v_g := v_q->'group_by';
        if jsonb_typeof(v_g) is distinct from 'array' then
          return false;
        end if;
        if jsonb_array_length(v_g) not between 1 and 2 then
          return false;
        end if;
        v_gfields := '{}';
        v_plain := false;
        for v_c in select e from jsonb_array_elements(v_g) e loop
          if jsonb_typeof(v_c) = 'string' then
            v_gf := v_c #>> '{}';
            if v_gf !~ c_name then
              return false;
            end if;
            v_plain := true;
          elsif jsonb_typeof(v_c) = 'object' then
            if (v_c - array['field', 'by']) <> '{}'::jsonb or not (v_c ?& array['field', 'by']) then
              return false;
            end if;
            if jsonb_typeof(v_c->'field') is distinct from 'string' or (v_c->>'field') !~ c_name then
              return false;
            end if;
            if (v_c->'by') is distinct from '"month"'::jsonb then
              return false;
            end if;
            v_gf := v_c->>'field';
            if (v_q->>'level') = 'ids' and v_gf not in ('CreatedDate', 'LastModifiedDate') then
              return false;
            end if;
          else
            return false;
          end if;
          if v_gf = any(v_gfields) then
            return false;
          end if;
          v_gfields := v_gfields || v_gf;
        end loop;
        -- Without the month form the level is data.
        if v_plain and (v_q->>'level') is distinct from 'data' then
          return false;
        end if;
      end if;
    end loop;
  end if;

  -- 240's check, ported unchanged but for the length (above) and brackets around each arrow lookup: on the single read,
  -- or on each query (without label, group_by and filters) under the action's alias and production.
  foreach v_one in array v_ones loop
    v_ok := coalesce((
      (v_one - array['alias', 'production', 'level', 'object', 'objects', 'count', 'fields', 'filters', 'limit']) = '{}'::jsonb
      and jsonb_typeof(v_one->'alias') = 'string'
      and (v_one->>'alias') ~ '^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$'
      and jsonb_typeof(v_one->'production') = 'boolean'
      and coalesce(v_one->>'level', '') in ('objects', 'metadata', 'ids', 'data')
      -- objects: nothing else.
      and ((v_one->>'level') <> 'objects' or not (v_one ?| array['object', 'objects', 'count', 'fields', 'filters', 'limit']))
      -- metadata, ids, data: one object; or, at metadata only, an objects list instead.
      and ((v_one->>'level') = 'objects'
           or (case when v_one ? 'objects'
                    then (v_one->>'level') = 'metadata' and not (v_one ? 'object')
                         and (case when jsonb_typeof(v_one->'objects') = 'array'
                                   then jsonb_array_length(v_one->'objects') between 1 and 20
                                        and jsonb_array_length(v_one->'objects') = jsonb_array_length(jsonb_path_query_array(v_one,
                                              '$.objects[*] ? (@.type() == "string" && @ like_regex "^[A-Za-z][A-Za-z0-9_]{0,79}$")'))
                                   else false end)
                    else jsonb_typeof(v_one->'object') = 'string' and (v_one->>'object') ~ '^[A-Za-z][A-Za-z0-9_]{0,79}$'
               end))
      -- metadata: the object (or objects) only.
      and ((v_one->>'level') <> 'metadata' or not (v_one ?| array['count', 'fields', 'filters', 'limit']))
      -- ids, data: a count, or fields with a row cap; filters optional.
      and ((v_one->>'level') not in ('ids', 'data') or (
        (case when v_one ? 'count'
              then (v_one->'count') = 'true'::jsonb and not (v_one ?| array['fields', 'limit'])
              else (case when jsonb_typeof(v_one->'limit') = 'number'
                         then (v_one->>'limit') ~ '^[0-9]+$' and (v_one->>'limit')::numeric between 1 and 1000
                         else false end)
                   and (case when jsonb_typeof(v_one->'fields') = 'array'
                             then jsonb_array_length(v_one->'fields') between 1 and 50
                                  and jsonb_array_length(v_one->'fields') = jsonb_array_length(jsonb_path_query_array(v_one,
                                        '$.fields[*] ? (@.type() == "string" && @ like_regex "^[A-Za-z][A-Za-z0-9_]{0,79}$")'))
                             else false end)
         end)
        and (not (v_one ? 'filters')
             or (case when jsonb_typeof(v_one->'filters') = 'array'
                      then jsonb_array_length(v_one->'filters') between 1 and 10
                           and jsonb_array_length(v_one->'filters') = jsonb_array_length(jsonb_path_query_array(v_one,
                                 '$.filters[*] ? (@.type() == "object" && @.field.type() == "string"
                                                  && @.field like_regex "^[A-Za-z][A-Za-z0-9_]{0,79}$"
                                                  && ((@.op == "=" || @.op == "!=" || @.op == "<" || @.op == "<=" || @.op == ">" || @.op == ">=")
                                                      && (@.value.type() == "string" || @.value.type() == "number"
                                                          || @.value.type() == "boolean" || @.value.type() == "null")
                                                      || @.op == "in" && @.value.type() == "array"
                                                         && @.value.size() >= 1 && @.value.size() <= 100))'))
                      else false end))
        and not coalesce(jsonb_path_exists(v_one,
              '$.filters[*].keyvalue() ? (!(@.key == "field" || @.key == "op" || @.key == "value"))', '{}'::jsonb, true), true)
        and not coalesce(jsonb_path_exists(v_one,
              '$.filters[*] ? (@.op == "in").value[*] ? (@.type() == "object" || @.type() == "array")', '{}'::jsonb, true), true)
        -- ids: only the three fields come back. Filters may name any field; the helper applies the contract's limit.
        and ((v_one->>'level') = 'data' or
          not coalesce(jsonb_path_exists(v_one,
                '$.fields[*] ? (!(@ == "Id" || @ == "CreatedDate" || @ == "LastModifiedDate"))', '{}'::jsonb, true), true))
      ))
    ), false);
    if not v_ok then
      return false;
    end if;
  end loop;
  return true;
exception when others then
  -- Any shape the steps above didn't foresee is refused, never an error.
  return false;
end;
$$;
comment on function public.switchboard_sf_read_payload_ok(jsonb) is
  '265 (O42 to O44): whether an sf_read payload is allowed: today''s single read exactly as 240 checked it, or {alias, production, queries: 1 to 10, each a single read''s keys without alias and production, plus label and, on a count, group_by}, its filters a flat list or a tree with not in and like. At most 32,000 characters. Immutable; false, never an error, on any shape. switchboard_actions_sf_read_payload calls it.';
revoke all on function public.switchboard_sf_read_payload_ok(jsonb) from public, anon;
grant execute on function public.switchboard_sf_read_payload_ok(jsonb) to authenticated, service_role;

alter table public.switchboard_actions drop constraint switchboard_actions_sf_read_payload;
alter table public.switchboard_actions
  add constraint switchboard_actions_sf_read_payload check (kind <> 'sf_read' or public.switchboard_sf_read_payload_ok(payload));
comment on constraint switchboard_actions_sf_read_payload on public.switchboard_actions is
  'sf_read payload (spec 10, 265): switchboard_sf_read_payload_ok. A single read: alias, production, level, object (or objects, 1 to 20, at metadata only), count or fields with limit, filters; or {alias, production, queries} (1 to 10, each labelled; group_by on a count; filters a flat list or a tree). Never SOQL. At ids only Id, CreatedDate and LastModifiedDate come back; ids filters may name any field, and the desktop helper limits them to those three unless the org''s contractAllowsClaude is on (switchboard_prod-w3k spec 7).';

-- ============================================================================
-- 2. switchboard_sf_results: one row per query.
-- ============================================================================
alter table public.switchboard_sf_results
  add column query_index integer not null default 0,
  add column label       text,
  add column ok          boolean not null default true,
  add column reason      text;
alter table public.switchboard_sf_results
  add constraint switchboard_sf_results_query_index check (query_index between 0 and 9),
  add constraint switchboard_sf_results_label check (label is null or (length(label) between 1 and 60 and label !~ '[[:cntrl:]]')),
  add constraint switchboard_sf_results_reason check ((ok and reason is null) or (not ok and reason is not null and length(reason) between 1 and 2000));
alter table public.switchboard_sf_results drop constraint switchboard_sf_results_one_per_action;
alter table public.switchboard_sf_results
  add constraint switchboard_sf_results_one_per_query unique (action_id, query_index);
comment on column public.switchboard_sf_results.action_id is
  'The sf_read action these rows answer. One result per query (265): unique with query_index.';
comment on column public.switchboard_sf_results.query_index is
  'Which of the action''s queries this answers, 0 to 9, in the order asked (265). A single read is 0.';
comment on column public.switchboard_sf_results.label is
  'The query''s label as asked (265); null for a single read.';
comment on column public.switchboard_sf_results.ok is
  'False when this query failed (265); its rows are then empty and reason says why. A single read that stored rows is true.';
comment on column public.switchboard_sf_results.reason is
  'Why the query failed, at most 2000 characters, ids and emails already blanked by the helper; null exactly when ok (265).';

-- ============================================================================
-- 3. switchboard_sf_read_log: the group_by asked, and filters as a tree.
-- ============================================================================
alter table public.switchboard_sf_read_log add column group_by jsonb;
alter table public.switchboard_sf_read_log
  add constraint switchboard_sf_read_log_group_by_array check (group_by is null or jsonb_typeof(group_by) = 'array');
alter table public.switchboard_sf_read_log drop constraint switchboard_sf_read_log_filters_array;
alter table public.switchboard_sf_read_log
  add constraint switchboard_sf_read_log_filters_shape check (filters is null or jsonb_typeof(filters) in ('array', 'object'));
comment on column public.switchboard_sf_read_log.filters is
  'The filters asked for: a json array of {field, op, value}, or (265) the tree as asked, {all}, {any}, {not} or one condition.';
comment on column public.switchboard_sf_read_log.group_by is
  'The group_by asked on a count (265): a json array of field names and {field, by: "month"}; null when none. Never rows.';

-- ============================================================================
-- 4. switchboard_take_sf_result: every query's result at once.
-- ============================================================================
create or replace function public.switchboard_take_sf_result(p_action_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user  uuid := auth.uid();
  v_multi boolean;
  v_n     integer;
  v_out   jsonb;
begin
  if v_user is null then
    raise exception 'switchboard_take_sf_result: no signed-in user.' using errcode = '28000';
  end if;
  -- The sweep first, in case the cron job has stopped: nothing expired survives a take.
  delete from public.switchboard_sf_results where expires_at <= now();
  -- 265 (O48): an action with queries gets every query's result at once; a single read keeps today's shape.
  select coalesce(a.payload ? 'queries', false),
         case when jsonb_typeof(a.payload -> 'queries') = 'array' then jsonb_array_length(a.payload -> 'queries') end
    into v_multi, v_n
    from public.switchboard_actions a where a.id = p_action_id and a.user_id = v_user;
  if coalesce(v_multi, false) then
    -- All at once: nothing is taken, or deleted, until every query has stored its row.
    if (select count(*) from public.switchboard_sf_results
         where action_id = p_action_id and user_id = v_user and expires_at > now()) is distinct from v_n then
      return null;
    end if;
    with taken as (
      delete from public.switchboard_sf_results
       where action_id = p_action_id and user_id = v_user and expires_at > now()
      returning query_index, label, ok, row_count, rows, truncated, production_full_data, reason)
    select case when count(*) = 0 then null
                else jsonb_build_object('action_id', p_action_id, 'results',
                       jsonb_agg(jsonb_build_object('index', query_index, 'label', label, 'ok', ok, 'count', row_count, 'rows', rows,
                                                    'truncated', truncated, 'production_full_data', production_full_data)
                                 || case when ok then '{}'::jsonb else jsonb_build_object('reason', reason) end
                                 order by query_index)) end
      into v_out
      from taken;
  else
    with taken as (
      delete from public.switchboard_sf_results
       where action_id = p_action_id and user_id = v_user and expires_at > now()
      returning action_id, query_index, rows, row_count, truncated, production_full_data, created_at, expires_at)
    select jsonb_build_object('action_id', action_id, 'rows', rows, 'row_count', row_count, 'truncated', truncated,
                              'production_full_data', production_full_data, 'created_at', created_at, 'expires_at', expires_at)
      into v_out
      from taken where query_index = 0;
  end if;
  return v_out;
end;
$$;
comment on function public.switchboard_take_sf_result(uuid) is
  'Switchboard: return the rows of the signed-in caller''s sf_read p_action_id and delete them in the same statement, so they come back once; null when there are none, they were taken, or they expired. Every expired result, anyone''s, is deleted first. Called by the Salesforce read fetch tool (spec 10). 265 (O48): for an action with queries, {action_id, results: [{index, label, ok, count, rows, truncated, production_full_data, reason when not ok}]} ordered by index, every query''s row taken at once, and null (nothing deleted) until every query has stored its row; a single read keeps today''s shape.';
revoke all on function public.switchboard_take_sf_result(uuid) from public, anon;
grant execute on function public.switchboard_take_sf_result(uuid) to authenticated;

-- ============================================================================
-- 5. Smoke check: each new rule once, then everything undone.
-- ============================================================================
-- It runs as Alex (auth.uid() from the JWT claims) in a smoke-265 project: the payload function on a few payloads, every
-- stored sf_read still allowed, a two-query read queued, its two results stored and taken at once, a single read's
-- result taken in today's shape, and a read-log row with group_by and a tree. Undone by a sentinel caught by name.
do $$
declare
  c_alex   constant uuid := '26f0707f-b586-4a3e-841c-8c313d6ab1e5';
  c_single constant jsonb := '{"alias": "smoke-sb", "production": false, "level": "ids", "object": "Gift__c", "fields": ["Id"], "limit": 5,
                               "filters": [{"field": "Stage__c", "op": "=", "value": "Pledged"}]}';
  c_multi  constant jsonb := '{"alias": "smoke-sb", "production": false, "queries": [
      {"label": "Pledged by month", "level": "ids", "object": "Gift__c", "count": true, "group_by": [{"field": "CreatedDate", "by": "month"}],
       "filters": {"all": [{"field": "Stage__c", "op": "not in", "value": ["Received", "Closed"]}, {"any": [{"field": "Name", "op": "like", "value": {"starts": "G-"}}, {"not": {"field": "Amount__c", "op": ">", "value": 100}}]}]}},
      {"label": "By stage", "level": "data", "object": "Gift__c", "count": true, "group_by": ["Stage__c"]}]}';
  v_a      uuid;
  v_s      uuid;
  v_out    jsonb;
  v_msg    text;
  v_state  text;
  v_calls  integer := 0;
begin
  begin
    perform set_config('request.jwt.claim.sub', c_alex::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_alex, 'role', 'authenticated')::text, true);

    -- Item 1: the function.
    if not public.switchboard_sf_read_payload_ok(c_single) or not public.switchboard_sf_read_payload_ok(c_multi) then
      raise exception 'smoke check: payload, a single read and a two-query read allowed';
    end if;
    if public.switchboard_sf_read_payload_ok(c_single || '{"group_by": ["Stage__c"]}'::jsonb)
       or public.switchboard_sf_read_payload_ok(jsonb_set(c_multi, '{queries,1,label}', '"Pledged by month"'))
       or public.switchboard_sf_read_payload_ok(jsonb_set(c_multi, '{queries,1,group_by}', '["Stage__c", {"field": "CreatedDate", "by": "week"}]'))
       or public.switchboard_sf_read_payload_ok('[1]'::jsonb) then
      raise exception 'smoke check: payload, group_by on a single read, a label twice, a week, and an array refused';
    end if;
    if exists (select 1 from public.switchboard_actions where kind = 'sf_read' and not public.switchboard_sf_read_payload_ok(payload)) then
      raise exception 'smoke check: payload, every stored sf_read still allowed';
    end if;
    v_calls := v_calls + 1;

    -- Items 2 and 4: two queries' results, taken at once and deleted.
    v_a := (public.switchboard_queue_helper('sf_read', 'smoke-265', c_multi, 'SMOKE 265 TWO QUERIES')->>'action_id')::uuid;
    insert into public.switchboard_sf_results (user_id, action_id, query_index, label, rows, row_count)
    values (c_alex, v_a, 1, 'By stage', '[{"Stage__c": "Pledged", "count": 3}]', 1),
           (c_alex, v_a, 0, 'Pledged by month', '[{"month": "2026-11", "count": 4}]', 1);
    v_msg := null; v_state := null;
    begin
      insert into public.switchboard_sf_results (user_id, action_id, query_index, label, rows, row_count) values (c_alex, v_a, 1, 'By stage', '[]', 0);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23505' then
      raise exception 'smoke check: results, a second row for the same query refused as already stored (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_out := public.switchboard_take_sf_result(v_a);
    if jsonb_array_length(v_out->'results') is distinct from 2 or (v_out->'results'->0->>'label') is distinct from 'Pledged by month'
       or (v_out->'results'->1->'count') is distinct from '1'::jsonb or (v_out->'results'->0) ? 'reason'
       or exists (select 1 from public.switchboard_sf_results where action_id = v_a) then
      raise exception 'smoke check: take, both results at once in order, then deleted (got %)', v_out;
    end if;
    v_calls := v_calls + 1;

    -- A single read: today's shape.
    v_s := (public.switchboard_queue_helper('sf_read', 'smoke-265b', c_single, 'SMOKE 265 SINGLE')->>'action_id')::uuid;
    insert into public.switchboard_sf_results (user_id, action_id, rows, row_count) values (c_alex, v_s, '[{"Id": "a0X000000000001AAA"}]', 1);
    v_out := public.switchboard_take_sf_result(v_s);
    if (v_out ? 'results') or (v_out->'row_count') is distinct from '1'::jsonb or not (v_out ?& array['action_id', 'rows', 'truncated', 'production_full_data', 'created_at', 'expires_at']) then
      raise exception 'smoke check: take, a single read in today''s shape (got %)', v_out;
    end if;
    v_calls := v_calls + 1;

    -- Item 3: the read log takes group_by and a tree.
    insert into public.switchboard_sf_read_log (user_id, action_id, stage, org_alias, level, object, filters, group_by)
    values (c_alex, v_a, 'queued', 'smoke-sb', 'ids', 'Gift__c', c_multi->'queries'->0->'filters', c_multi->'queries'->0->'group_by');
    v_calls := v_calls + 1;

    raise exception 'sf_read_queries_smoke_undo';
  exception when others then
    if sqlerrm <> 'sf_read_queries_smoke_undo' then raise; end if;
  end;
  raise notice '265 smoke check: % groups of calls as expected; everything undone.', v_calls;
end;
$$;

-- ============================================================================
-- 6. Result: must say CONFORMANT. Then run supabase/tests/sb3_pages-h6v/16_sf_read_queries_test.sql with --test.
-- ============================================================================
select public.platform_check_conformance() as conformance;
