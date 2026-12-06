-- 271 (numbered at s12 by claims.cmd number-migration), sb3_runpages-w4p 7b.1 s11b and 1.rp1 s15: reads by link as
-- SELECT queries (docs/7b-run-contract.md, section 9), and the org-setup link's read level removed.
-- Schema change: three functions replaced, one constraint replaced, one column dropped, one column added. No data change.
-- Cleared by the hub (m12, 1.rp1): goes live with Switchboard's reinstall of the reads (switchboard 00db43b).
--
--   0. A guard: each function replaced below is still the body this file was written against (prosrc md5, CRLF read as
--      LF, measured live on 2026-12-04): 265's payload check and take, 248's guard. If any differs, nothing here runs.
--   1. switchboard_sf_read_payload_ok(jsonb): a read is {alias, production, queries: [{label, soql}]}: 1 to 10 queries,
--      each exactly label (1 to 60 characters, no control character, not blank, unique in the read) and soql (not
--      empty, its first word SELECT; Salesforce judges the rest, per query); the payload at most 100,000 characters as
--      Postgres prints it. s15 (contract section 9, revision 9): no per-query length here. Salesforce's limit, 15,000
--      characters once encoded for the address, is checked once, by the queue tool, before Alex approves. 265's shapes
--      (a single read, or structured queries) are still accepted, by 265's body unchanged, so an old row's status can
--      still change (s11 Q1); the guard refuses them on a new row.
--   2. switchboard_actions_guard: as 248, plus two INSERT refusals: an sf_read in an old shape (a query without soql),
--      and an sb_setup whose org carries level (the read levels are gone).
--   3. switchboard_actions_sb_setup_payload: as 220, with an org's level optional (objects or metadata if present), so
--      the six stored rows that carry one still pass; the guard refuses it on a new row.
--   4. switchboard_take_sf_result: always {action_id, results: [{index, label, ok, count, rows, truncated, reason?}]}
--      ordered by index, every query's row taken at once; no production_full_data, no single-read shape. Same
--      signature and grants. An old single read's result (index 0 of a payload with no queries) is no longer taken; it
--      expires in its 10 minutes.
--   5. switchboard_sf_results.production_full_data is dropped (PRODUCTION FULL DATA is gone everywhere).
--   6. switchboard_sf_read_log gains label (the query's label; null on a queued or refused row, and on old rows). The
--      old columns (level, object, objects, fields, filters, group_by) stay for history (s11 Q2).
-- Kept as they are: the kill switch (switchboard_settings.sf_reads_enabled), the budget (counted from the read log),
-- the 10-minute take-once results and the 1,000-row cap per query.
-- Deploy order (s12): this file, then switchboard-runner (it stops sending production_full_data) and mcp.
-- Ends with a smoke check (undone) and the conformance check.
-- Test: supabase/tests/sb3_runpages-w4p/5_reads_test.sql, with --test, after this is applied.

-- ============================================================================
-- 0. The live bodies this file replaces.
-- ============================================================================
do $$
declare
  v_want constant text[][] := array[
    ['public.switchboard_sf_read_payload_ok(jsonb)', 'e4dd3f25210c2e37b92dfdcdc67be4e8', '265'],
    ['public.switchboard_take_sf_result(uuid)', '759e55a341ec4a8f45cc0b4aad1b62ac', '265'],
    ['public.switchboard_actions_guard()', '7d14ad463b427447c0c52cc81c84d980', '248']];
  v_md5 text;
begin
  for i in 1 .. array_length(v_want, 1) loop
    select md5(replace(prosrc, E'\r\n', E'\n')) into v_md5 from pg_proc where oid = to_regprocedure(v_want[i][1]);
    if v_md5 is distinct from v_want[i][2] then
      raise exception '% is not %''s body (md5 %); nothing was changed.', v_want[i][1], v_want[i][3], coalesce(v_md5, 'none: not found');
    end if;
  end loop;
end;
$$;

-- ============================================================================
-- 1. The payload check: SELECT queries, or 265's shapes for old rows.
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
  v_soql    text;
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

  -- 7b.1 s11 (contract 7b section 9): a read whose queries carry soql is the SELECT shape, checked whole here.
  if jsonb_typeof(p_payload->'queries') = 'array'
     and exists (select 1 from jsonb_array_elements(p_payload->'queries') q where jsonb_typeof(q) = 'object' and q ? 'soql') then
    if length(p_payload::text) > 100000 then
      return false;
    end if;
    if (p_payload - array['alias', 'production', 'queries']) <> '{}'::jsonb then
      return false;
    end if;
    if jsonb_typeof(p_payload->'alias') is distinct from 'string'
       or (p_payload->>'alias') !~ '^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$' then
      return false;
    end if;
    if jsonb_typeof(p_payload->'production') is distinct from 'boolean' then
      return false;
    end if;
    if jsonb_array_length(p_payload->'queries') not between 1 and 10 then
      return false;
    end if;
    for v_q in select q from jsonb_array_elements(p_payload->'queries') q loop
      if jsonb_typeof(v_q) is distinct from 'object' then
        return false;
      end if;
      if (v_q - array['label', 'soql']) <> '{}'::jsonb then
        return false;
      end if;
      if jsonb_typeof(v_q->'label') is distinct from 'string' or jsonb_typeof(v_q->'soql') is distinct from 'string' then
        return false;
      end if;
      v_label := v_q->>'label';
      if v_label !~ '^[^[:cntrl:]]{1,60}$' or btrim(v_label) = '' or v_label = any(v_labels) then
        return false;
      end if;
      v_labels := v_labels || v_label;
      v_soql := v_q->>'soql';
      -- Only the first word is checked (s11 Q7); Salesforce judges the syntax, query by query. s15: its encoded length
      -- (15,000) is the queue tool's check alone; the payload cap above bounds it here.
      if v_soql !~* '^[ \t\r\n]*select[ \t\r\n]' then
        return false;
      end if;
    end loop;
    return true;
  end if;

  -- 265's shapes, its body unchanged from here: accepted so an old row's status can still change. The guard refuses
  -- them on a new row (7b.1 s11).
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
  '7b.1 s11 (contract 7b section 9): whether an sf_read payload is allowed. A read is {alias, production, queries: 1 to 10, each exactly {label (1 to 60 characters, no control character, unique), soql (first word SELECT)}}, at most 100,000 characters. No per-query length (s15): Salesforce''s 15,000 encoded characters are the queue tool''s check. 265''s shapes (a single read, or structured queries) are still accepted so old rows can change status; switchboard_actions_guard refuses them on a new row. Immutable; false, never an error, on any shape. switchboard_actions_sf_read_payload calls it.';
revoke all on function public.switchboard_sf_read_payload_ok(jsonb) from public, anon;
grant execute on function public.switchboard_sf_read_payload_ok(jsonb) to authenticated, service_role;
comment on constraint switchboard_actions_sf_read_payload on public.switchboard_actions is
  'sf_read payload: switchboard_sf_read_payload_ok. A read is {alias, production, queries: [{label, soql}]}, each soql a SELECT (7b.1 s11); 265''s shapes are accepted only so old rows can change status, and the guard refuses them on insert.';

-- ============================================================================
-- 2. The guard: as 248, plus the two INSERT refusals.
-- ============================================================================
create or replace function public.switchboard_actions_guard()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'INSERT' then
    -- dataquery_fixes-v3n: required on a new row only, so older rows without it can still change status.
    if new.kind = 'sf_dataquery'
       and (jsonb_typeof(new.payload->'org_type') is distinct from 'string'
            or new.payload->>'org_type' not in ('sandbox', 'production')) then
      raise exception 'switchboard_actions: a new sf_dataquery needs payload.org_type, exactly "sandbox" or "production", as sb prints it.'
        using errcode = '23514';
    end if;
    -- 7b.1 s11 (contract 7b section 9): a new read is SELECT queries only; the levels and structured queries are gone.
    -- The payload check judges the rest.
    if new.kind = 'sf_read'
       and (jsonb_typeof(new.payload->'queries') is distinct from 'array'
            or exists (select 1 from jsonb_array_elements(new.payload->'queries') q
                        where jsonb_typeof(q) is distinct from 'object' or not (q ? 'soql'))) then
      raise exception 'switchboard_actions: a new sf_read is {alias, production, queries: [{label, soql}]}; the read levels and structured queries are gone (7b.1).'
        using errcode = '23514';
    end if;
    -- 7b.1 s11: an org set up by link has no read level.
    if new.kind = 'sb_setup' and coalesce(jsonb_path_exists(new.payload, '$.orgs[*].level', '{}'::jsonb, true), false) then
      raise exception 'switchboard_actions: a new sb_setup org takes no level; the read levels are gone (7b.1).'
        using errcode = '23514';
    end if;
    new.fingerprint     := public.switchboard_fingerprint(new.payload);
    -- sb3_runner-r4q: an sf_run is created by its run page's consume, after Alex's click, so it is approved at insert.
    -- It has no switchboard link; its approval time is created_at, never later than now, so its 15 minutes can't be
    -- stretched (an earlier time only makes it expire sooner).
    new.status          := case when new.kind = 'sf_run' then 'consumed' else 'queued' end;
    if new.kind = 'sf_run' then
      new.created_at := least(coalesce(new.created_at, now()), now());
    end if;
    new.link_hash       := null;
    new.link_expires_at := null;
    new.link_used_at    := null;
    new.picked_up_at    := null;
    new.needs_click     := public.switchboard_needs_click(new.kind, new.payload, new.created_by);
    return new;
  end if;
  if new.payload is distinct from old.payload or new.fingerprint is distinct from old.fingerprint
     or new.kind is distinct from old.kind or new.headline is distinct from old.headline
     or new.needs_click is distinct from old.needs_click then
    raise exception 'switchboard_actions: payload, fingerprint, kind, headline and needs_click never change. Queue a new action.'
      using errcode = '23514';
  end if;
  if old.link_used_at is not null
     and (new.link_used_at is distinct from old.link_used_at or new.link_hash is distinct from old.link_hash
          or new.link_expires_at is distinct from old.link_expires_at) then
    raise exception 'switchboard_actions: a used link never changes.' using errcode = '23514';
  end if;
  if old.picked_up_at is not null and new.picked_up_at is distinct from old.picked_up_at then
    raise exception 'switchboard_actions: picked_up_at is set once.' using errcode = '23514';
  end if;
  new.id         := old.id;
  new.user_id    := old.user_id;
  new.created_by := old.created_by;
  new.created_at := old.created_at;
  new.updated_at := now();
  return new;
end;
$$;
comment on function public.switchboard_actions_guard() is
  'Switchboard: before insert or update on switchboard_actions. An insert gets its fingerprint and needs_click (switchboard_needs_click) and starts queued with no link, except an sf_run, which starts consumed with created_at at most now(): its run page''s consume creates it after Alex''s click (sb3_runner-r4q). A new sf_dataquery must have payload.org_type "sandbox" or "production" (dataquery_fixes-v3n). A new sf_read must be SELECT queries, each with soql, and a new sb_setup org takes no level (7b.1 s11). An update cannot change what will run or whether it needs a click, reopen a used link, or change picked_up_at once set, whoever makes it.';
-- A trigger function needs no execute grant to fire; these keep the grants it already had.
revoke all on function public.switchboard_actions_guard() from public, anon;
grant execute on function public.switchboard_actions_guard() to authenticated, service_role;

-- ============================================================================
-- 3. The sb_setup check: as 220, with an org's level optional.
-- ============================================================================
alter table public.switchboard_actions drop constraint switchboard_actions_sb_setup_payload;
alter table public.switchboard_actions
  add constraint switchboard_actions_sb_setup_payload check (
    kind <> 'sb_setup'
    or (coalesce(payload->>'command', '') in ('client start', 'org add')
        and coalesce(payload->>'client', '') ~ '^[a-z0-9][a-z0-9_-]{0,40}$'
        and coalesce(payload - array['command', 'client', 'repo', 'adopt', 'from_sandbox', 'folder', 'project', 'name',
                                     'sandboxes', 'integration_ok', 'orgs'] = '{}'::jsonb, false)
        and case when coalesce(jsonb_typeof(payload->'orgs') = 'array', false)
                 then jsonb_array_length(payload->'orgs') between 1 and 10
                      and jsonb_array_length(payload->'orgs') = jsonb_array_length(jsonb_path_query_array(payload,
                            '$.orgs[*] ? (@.alias like_regex "^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$"
                                          && (@."type" == "developer" || @."type" == "developer_pro" || @."type" == "partial" || @."type" == "full")
                                          && (!(exists (@.level)) || @.level == "objects" || @.level == "metadata"))'))
                 else false end
        and not coalesce(jsonb_path_exists(payload,
              '$.orgs[*].keyvalue() ? (!(@.key == "alias" || @.key == "type" || @.key == "level" || @.key == "login"
                                         || @.key == "cli_deploy" || @.key == "shared"))', '{}'::jsonb, true), true))
  );
comment on constraint switchboard_actions_sb_setup_payload on public.switchboard_actions is
  'sb_setup payload (spec 11.5, 220): command, client, the keys sb takes, and 1 to 10 sandbox orgs. 7b.1 s11: an org''s level is optional (objects or metadata if present) so stored rows still pass; switchboard_actions_guard refuses it on a new row.';

-- ============================================================================
-- 4. The take: every query's result at once, without production_full_data.
-- ============================================================================
create or replace function public.switchboard_take_sf_result(p_action_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_n    integer;
  v_out  jsonb;
begin
  if v_user is null then
    raise exception 'switchboard_take_sf_result: no signed-in user.' using errcode = '28000';
  end if;
  -- The sweep first, in case the cron job has stopped: nothing expired survives a take.
  delete from public.switchboard_sf_results where expires_at <= now();
  select case when jsonb_typeof(a.payload -> 'queries') = 'array' then jsonb_array_length(a.payload -> 'queries') end
    into v_n
    from public.switchboard_actions a where a.id = p_action_id and a.user_id = v_user;
  -- No queries (not the caller's, unknown, or an old single read): nothing to take.
  if v_n is null then
    return null;
  end if;
  -- All at once: nothing is taken, or deleted, until every query has stored its row.
  if (select count(*) from public.switchboard_sf_results
       where action_id = p_action_id and user_id = v_user and expires_at > now()) is distinct from v_n then
    return null;
  end if;
  with taken as (
    delete from public.switchboard_sf_results
     where action_id = p_action_id and user_id = v_user and expires_at > now()
    returning query_index, label, ok, row_count, rows, truncated, reason)
  select case when count(*) = 0 then null
              else jsonb_build_object('action_id', p_action_id, 'results',
                     jsonb_agg(jsonb_build_object('index', query_index, 'label', label, 'ok', ok, 'count', row_count, 'rows', rows,
                                                  'truncated', truncated)
                               || case when ok then '{}'::jsonb else jsonb_build_object('reason', reason) end
                               order by query_index)) end
    into v_out
    from taken;
  return v_out;
end;
$$;
comment on function public.switchboard_take_sf_result(uuid) is
  'Switchboard: return the results of the signed-in caller''s sf_read p_action_id and delete them in the same statement, so they come back once: {action_id, results: [{index, label, ok, count, rows, truncated, reason when not ok}]} ordered by index. Null (nothing deleted) until every query has stored its row, and when they were taken or expired. Every expired result, anyone''s, is deleted first. Called by the Salesforce read fetch tool. 7b.1 s11: no production_full_data and no single-read shape.';
revoke all on function public.switchboard_take_sf_result(uuid) from public, anon;
grant execute on function public.switchboard_take_sf_result(uuid) to authenticated;

-- ============================================================================
-- 5. PRODUCTION FULL DATA is gone.
-- ============================================================================
alter table public.switchboard_sf_results drop column production_full_data;

-- ============================================================================
-- 6. The read log: each query's label.
-- ============================================================================
alter table public.switchboard_sf_read_log add column label text;
alter table public.switchboard_sf_read_log
  add constraint switchboard_sf_read_log_label check (label is null or (length(label) between 1 and 60 and label !~ '[[:cntrl:]]'));
comment on column public.switchboard_sf_read_log.label is
  'The query''s label (7b.1 s11), with query_text its approved SELECT; null on a queued or refused row, which covers the whole read, and on rows from before s11. Never rows.';
comment on column public.switchboard_sf_read_log.level is
  'The read level asked, on rows from before 7b.1 s11; null since (the levels are gone). Kept for history.';

-- ============================================================================
-- 7. Smoke check: each new rule once, then everything undone.
-- ============================================================================
-- It runs as Alex (auth.uid() from the JWT claims): the payload check on new and old shapes, every stored sf_read and
-- sb_setup still allowed, a SELECT read queued and an old one refused, an sb_setup org with a level refused and one
-- without queued, two results taken at once with no production_full_data, and a read-log row with a label. Undone by a
-- sentinel caught by name.
do $$
declare
  c_alex  constant uuid := '26f0707f-b586-4a3e-841c-8c313d6ab1e5';
  c_read  constant jsonb := '{"alias": "smoke-sb", "production": false, "queries": [
      {"label": "Pledged", "soql": "SELECT COUNT() FROM Gift__c WHERE Stage__c = ''Pledged''"},
      {"label": "By stage", "soql": "select Stage__c, COUNT(Id) FROM Gift__c GROUP BY Stage__c"}]}';
  c_old   constant jsonb := '{"alias": "smoke-sb", "production": false, "level": "ids", "object": "Gift__c", "count": true}';
  c_sb    constant jsonb := '{"command": "org add", "client": "smoke271", "orgs": [{"alias": "smoke271-dev", "type": "developer",
      "login": "admin", "cli_deploy": false, "shared": false}]}';
  v_a     uuid;
  v_out   jsonb;
  v_msg   text;
  v_state text;
  v_calls integer := 0;
begin
  begin
    perform set_config('request.jwt.claim.sub', c_alex::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_alex, 'role', 'authenticated')::text, true);

    -- Item 1: the payload check.
    if not public.switchboard_sf_read_payload_ok(c_read) or not public.switchboard_sf_read_payload_ok(c_old) then
      raise exception 'smoke check: payload, a SELECT read and an old single read accepted';
    end if;
    if public.switchboard_sf_read_payload_ok(jsonb_set(c_read, '{queries,0,soql}', '"UPDATE Gift__c"'))
       or public.switchboard_sf_read_payload_ok(jsonb_set(c_read, '{queries,1,label}', '"Pledged"'))
       or public.switchboard_sf_read_payload_ok(jsonb_set(c_read, '{queries,0,level}', '"ids"'))
       or public.switchboard_sf_read_payload_ok(jsonb_set(c_read, '{queries,0,soql}', to_jsonb('SELECT Id FROM X WHERE Name = ''' || repeat('x', 100000) || '''')))
       or public.switchboard_sf_read_payload_ok(c_read || '{"level": "data"}'::jsonb) then
      raise exception 'smoke check: payload, not a SELECT, a label twice, a level on a query, over 100,000 characters and a top-level key refused';
    end if;
    -- s15: no per-query length in the database; a 20,001-character query passes here (the queue tool refuses it).
    if not public.switchboard_sf_read_payload_ok(jsonb_set(c_read, '{queries,0,soql}', to_jsonb('SELECT Id FROM X WHERE Name = ''' || repeat('x', 20000) || ''''))) then
      raise exception 'smoke check: payload, a 20,001-character query accepted (no per-query length here)';
    end if;
    if exists (select 1 from public.switchboard_actions where kind = 'sf_read' and not public.switchboard_sf_read_payload_ok(payload)) then
      raise exception 'smoke check: payload, every stored sf_read still allowed';
    end if;
    v_calls := v_calls + 1;

    -- Items 2 and 3: the guard and the sb_setup check.
    v_a := (public.switchboard_queue_helper('sf_read', 'smoke-271', c_read, 'SF READ ON smoke-sb (SANDBOX): 2 QUERIES')->>'action_id')::uuid;
    v_msg := null; v_state := null;
    begin
      perform public.switchboard_queue_helper('sf_read', 'smoke-271b', c_old, 'SMOKE OLD READ');
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg !~ 'levels and structured queries are gone' then
      raise exception 'smoke check: guard, an old-shape read refused on insert (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    perform public.switchboard_queue_helper('sb_setup', null, c_sb, 'SB ORG ADD smoke271-dev FOR CLIENT smoke271');
    v_msg := null; v_state := null;
    begin
      perform public.switchboard_queue_helper('sb_setup', 'sb-smoke271b',
        jsonb_set(c_sb, '{orgs,0,level}', '"objects"') || '{"client": "smoke271b"}'::jsonb, 'SB ORG ADD WITH LEVEL');
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg !~ 'takes no level' then
      raise exception 'smoke check: guard, an sb_setup org with a level refused on insert (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    -- The stored sb_setup rows with a level passed the new check when it was added above.
    v_calls := v_calls + 1;

    -- Items 4 and 5: two results taken at once, with no production_full_data.
    insert into public.switchboard_sf_results (user_id, action_id, query_index, label, rows, row_count)
    values (c_alex, v_a, 1, 'By stage', '[{"Stage__c": "Pledged", "expr0": 3}]', 1),
           (c_alex, v_a, 0, 'Pledged', '[]', 4);
    v_out := public.switchboard_take_sf_result(v_a);
    if jsonb_array_length(v_out->'results') is distinct from 2 or (v_out->'results'->0->>'label') is distinct from 'Pledged'
       or (v_out->'results'->0->'count') is distinct from '4'::jsonb or (v_out->'results'->0) ? 'production_full_data'
       or exists (select 1 from public.switchboard_sf_results where action_id = v_a) then
      raise exception 'smoke check: take, both results at once in order, no production_full_data, then deleted (got %)', v_out;
    end if;
    v_calls := v_calls + 1;

    -- Item 6: the read log takes a label.
    insert into public.switchboard_sf_read_log (user_id, action_id, stage, org_alias, label, query_text, row_count)
    values (c_alex, v_a, 'ran', 'smoke-sb', 'Pledged', c_read->'queries'->0->>'soql', 4);
    v_calls := v_calls + 1;

    raise exception 'sf_read_select_smoke_undo';
  exception when others then
    if sqlerrm <> 'sf_read_select_smoke_undo' then raise; end if;
  end;
  raise notice 'reads smoke check: % groups of calls as expected; everything undone.', v_calls;
end;
$$;

-- ============================================================================
-- 8. Result: must say CONFORMANT. Then run supabase/tests/sb3_runpages-w4p/5_reads_test.sql with --test.
-- ============================================================================
select public.platform_check_conformance() as conformance;
