-- 276, sb3_runpages-w4p 2.rp1 s28: a delete page's preview says which TEST records were kept and which were left after
-- the stop (contract 5 revision 24's last sentence; the hub's sb_dataruns3-h4q-m89, no contract change).
--   0. A guard: switchboard_run_preview is still 273's body (prosrc md5, CRLF read as LF). If it differs, nothing runs.
--   1. switchboard_run_preview: 273's body, and on a delete page (base_page delete_test_data) one more request key,
--      test_data_sets: its pre-check's sets this page deletes (run id in the page's test_run_ids), not deleted by another
--      page (deleted_by null, or this page's own id once its write passed, so the page keeps its words afterwards), each
--      {run_id, object, count, sandbox, position, left_after_stop}; an empty list when there are none. A set recorded
--      before M2b has no position, its object is the pre-check's operation.object and left_after_stop false. No other
--      page's preview changes; nothing else in the body changes.
-- Grants restated: authenticated only; anon nothing. Ends with a smoke check (undone) and the conformance check.
-- Test: supabase/tests/sb3_runpages-w4p/10_delete_left_test.sql, with --test, after this is applied.

-- ============================================================================
-- 0. Guard: the live body is 273's.
-- ============================================================================
do $$
declare
  -- Measured at s28b (read-only, 12:27): md5(replace(prosrc, E'\r\n', E'\n')) of the live public.switchboard_run_preview(text).
  v_want constant text := 'cc0ad137d0f1ae4fec239f5fbb6f3e07';
  v_md5 text;
begin
  select md5(replace(prosrc, E'\r\n', E'\n')) into v_md5 from pg_proc where oid = to_regprocedure('public.switchboard_run_preview(text)');
  if v_md5 is distinct from v_want then
    raise exception 'public.switchboard_run_preview(text) is not 273''s body (md5 %); nothing was changed.', coalesce(v_md5, 'none: not found');
  end if;
end;
$$;

-- ============================================================================
-- 1. switchboard_run_preview: 273's, and a delete page's test_data_sets.
-- ============================================================================
create or replace function public.switchboard_run_preview(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user    uuid := auth.uid();
  v_link    public.switchboard_run_links;
  v_row     public.switchboard_run_requests;
  v_until   timestamptz;
  v_action  public.switchboard_actions;
  v_run     public.switchboard_runs;
  v_sample  public.switchboard_run_samples;
  v_review  public.switchboard_code_reviews;
  v_started boolean;
  v_mine    boolean;
  -- 7b.1 (contract 7): the link's newest Check results action and its run.
  v_ck      public.switchboard_actions;
  v_ck_run  public.switchboard_runs;
  -- 7b.1 s8 (contract 7): and its newest Deploy and count action and its run.
  v_dc      public.switchboard_actions;
  v_dc_run  public.switchboard_runs;
  -- 2.rp1 (contract revision 19): a resend link's stop, and when a resend link resent this link's run.
  v_resend  jsonb;
  v_resent  timestamptz;
  -- 2.rp1 s28: a delete page's pre-check sets, kept or left after the stop.
  v_sets    jsonb;
begin
  if v_user is null then
    raise exception 'switchboard_run_preview: no signed-in user.' using errcode = '28000';
  end if;
  select * into v_link from public.switchboard_run_links
   where token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex') and user_id = v_user;
  if not found then
    raise exception 'switchboard_run_preview: no such link.' using errcode = 'P0002';
  end if;
  select * into v_row from public.switchboard_run_requests where id = v_link.request_id;
  select min((e->>'passed_at')::timestamptz) + interval '24 hours' into v_until
    from jsonb_array_elements(v_row.evidence) e
   where e ? 'passed_at' and coalesce((e->>'voided')::boolean, false) = false;

  -- The newest action for this link id: a resend or a rerun keeps the link id, and the newest one is the state.
  -- 7b.1: never a Check results action; that one is check_results below. s8: nor Deploy and count (deploy_count below).
  select * into v_action from public.switchboard_actions
   where user_id = v_user and kind = 'sf_run' and payload->>'link_id' = v_link.id::text
     and coalesce(payload->>'phase', '') not in ('check_results', 'deploy_count')
   order by created_at desc, id desc limit 1;
  if v_action.id is not null then
    select * into v_run from public.switchboard_runs where action_id = v_action.id order by started_at desc limit 1;
  end if;
  -- Not started (4.5): failed as expired_not_picked_up, or still consumed, never picked up, over 15 minutes old.
  v_started := v_action.id is not null
    and not (coalesce(v_run.failure_reason = 'expired_not_picked_up', false)
             or (v_action.status = 'consumed' and v_action.picked_up_at is null and v_action.created_at < now() - interval '15 minutes'));
  select * into v_ck from public.switchboard_actions
   where user_id = v_user and kind = 'sf_run' and payload->>'link_id' = v_link.id::text
     and payload->>'phase' = 'check_results'
   order by created_at desc, id desc limit 1;
  if v_ck.id is not null then
    select * into v_ck_run from public.switchboard_runs where action_id = v_ck.id order by started_at desc limit 1;
  end if;
  select * into v_dc from public.switchboard_actions
   where user_id = v_user and kind = 'sf_run' and payload->>'link_id' = v_link.id::text
     and payload->>'phase' = 'deploy_count'
   order by created_at desc, id desc limit 1;
  if v_dc.id is not null then
    select * into v_dc_run from public.switchboard_runs where action_id = v_dc.id order by started_at desc limit 1;
  end if;

  -- The sample: deleted by this read once past expires_at (part 7).
  select * into v_sample from public.switchboard_run_samples where request_id = v_row.id;
  if v_sample.id is not null and v_sample.expires_at <= now() then
    delete from public.switchboard_run_samples where id = v_sample.id;
    v_sample := null;
  end if;
  if v_link.review_id is not null then
    select * into v_review from public.switchboard_code_reviews where id = v_link.review_id;
  end if;
  -- 254: the outcome is shown only on the link whose approved run recorded it, never on a later link of the request.
  v_mine := v_row.outcome_run_id is not null and exists (
    select 1 from public.switchboard_runs r where r.id = v_row.outcome_run_id and r.action_id = v_link.action_id);
  -- 2.rp1 (contract revision 19): a resend link shows the stop it resends, the request's outcome while that is still
  -- the resent action's run's, and whether it may still be resent (current); the stopped run's own link says when a
  -- resend link of it was used, so that page closes.
  if v_link.resend_of is not null then
    v_resend := jsonb_build_object(
      'action_id', v_link.resend_of,
      'outcome', case when exists (select 1 from public.switchboard_runs r where r.id = v_row.outcome_run_id and r.action_id = v_link.resend_of)
                      then v_row.outcome end,
      'current', coalesce((public.switchboard_resend_stop(v_row.id)->>'action_id')::uuid = v_link.resend_of, false));
  end if;
  -- Cold review s18b: any of this link's sf_run actions, not only action_id, since a resend of a run that never started
  -- adds an action on the same link.
  select max(l.used_at) into v_resent from public.switchboard_run_links l
   where l.request_id = v_row.id and l.used_at is not null
     and l.resend_of in (select a.id from public.switchboard_actions a
                          where a.user_id = v_user and a.kind = 'sf_run' and a.payload->>'link_id' = v_link.id::text);
  -- 2.rp1 s28 (contract 5 revision 24): a delete page's pre-check sets it deletes, each kept or left after the stop, in
  -- the order they were recorded; not those another page deleted.
  if v_row.base_page = 'delete_test_data' then
    -- A set from before M2b has no object: it is the pre-check's operation.object, as switchboard_kept_by_object counts it.
    select coalesce(jsonb_agg(jsonb_build_object('run_id', e->>'run_id',
                                                 'object', coalesce(e->'object', to_jsonb(p.request->'operation'->>'object')), 'count', e->'count',
                                                 'sandbox', e->'sandbox', 'position', e->'position',
                                                 'left_after_stop', coalesce(e->'left_after_stop', 'false'::jsonb))
                              order by n), '[]'::jsonb)
      into v_sets
      from public.switchboard_run_requests p,
           jsonb_array_elements(case when jsonb_typeof(p.kept_test_records) = 'array' then p.kept_test_records else '[]'::jsonb end)
             with ordinality x(e, n)
     where p.id = (case when (v_row.request->'test_data_of'->>'request_id') ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                        then (v_row.request->'test_data_of'->>'request_id')::uuid end)
       and p.user_id = v_row.user_id
       and jsonb_typeof(e) = 'object'
       and (e->>'run_id') in (select t::text from unnest(coalesce(v_row.test_run_ids, '{}'::uuid[])) t)
       and ((e->>'deleted_by') is null or (e->>'deleted_by') = v_row.id::text);
  end if;

  return jsonb_build_object(
    'link_id', v_link.id,
    -- s35 (O18): a pre-check's kept sets (the column), only when it has some, so no other request's preview changes.
    'request', v_row.request || jsonb_build_object('id', v_row.id, 'page', v_row.page, 'base_page', v_row.base_page, 'version', v_row.version,
                                                   'corrected_at', v_row.corrected_at, 'evidence', v_row.evidence,
                                                   'simulation', v_row.simulation, 'rerun_at', v_link.rerun_at)
               || case when v_row.kept_test_records is not null then jsonb_build_object('kept_test_records', v_row.kept_test_records) else '{}'::jsonb end
               -- 2.rp1 s28: a delete page's sets, only on a delete page.
               || case when v_sets is not null then jsonb_build_object('test_data_sets', v_sets) else '{}'::jsonb end,
    'fingerprint', public.switchboard_fingerprint(v_row.request || jsonb_build_object('version', v_row.version)),
    -- The count switchboard_consume_run_link checks; the page sends exactly this with Approve.
    'total_count', v_row.total_count,
    -- 254: the write's outcome, once this link's run recorded one.
    'outcome', case when v_mine then v_row.outcome end,
    'outcome_run_id', case when v_mine then v_row.outcome_run_id end,
    'outcome_recorded_at', case when v_mine then v_row.outcome_recorded_at end,
    'link', jsonb_build_object('version', v_link.request_version, 'current', v_link.request_version = v_row.version,
                               'used_at', v_link.used_at, 'rerun_at', v_link.rerun_at,
                               'voided_at', v_link.voided_at, 'void_reason', v_link.void_reason,
                               'resend_of', v_link.resend_of),
    'resend', v_resend,
    'resent_at', v_resent,
    'valid_until', v_until,
    'expired', v_row.page <> 'undo' and v_until is not null and v_until <= now(),
    'run', case when v_action.id is null then null else jsonb_build_object(
             'action_id', v_action.id, 'status', v_action.status, 'consumed_at', v_action.created_at,
             'picked_up_at', v_action.picked_up_at, 'finished_at', v_run.finished_at,
             'failure_reason', v_run.failure_reason, 'not_started', not v_started,
             'rerun', v_action.id = v_link.rerun_action_id,
             -- s21b: how the run ended. Null once switchboard_prune_runs clears result; summary is kept.
             'ok', case when jsonb_typeof(v_run.result->'ok') = 'boolean' then (v_run.result->>'ok')::boolean end,
             'pass', case when jsonb_typeof(v_run.result->'pass') = 'boolean' then (v_run.result->>'pass')::boolean end,
             'summary', left(v_run.summary, 500))
             -- s35 (O18): the run's own kept_test_records, only when its result carries an object.
             || case when jsonb_typeof(v_run.result->'kept_test_records') = 'object'
                     then jsonb_build_object('kept_test_records', v_run.result->'kept_test_records') else '{}'::jsonb end
             -- 260 (17.13 item 1): what a delete's or an undelete's pre-check read, only when its result carries an object.
             || case when jsonb_typeof(v_run.result->'reads') = 'object'
                     then jsonb_build_object('reads', v_run.result->'reads') else '{}'::jsonb end
             -- 7b.1 s8 (contract 6): a resend at a typed count (2.rp1: a resend link's), so the page says the backup was retaken.
             || case when jsonb_typeof(v_action.payload->'count') = 'number'
                     then jsonb_build_object('count', v_action.payload->'count') else '{}'::jsonb end end,
    -- 7b.1 s8 (contract 7): the newest Deploy and count run, and what it found (the code checks and the count) when its
    -- result carries an object.
    'deploy_count', case when v_dc.id is null then null else jsonb_build_object(
             'action_id', v_dc.id, 'status', v_dc.status, 'consumed_at', v_dc.created_at,
             'picked_up_at', v_dc.picked_up_at, 'finished_at', v_dc_run.finished_at,
             'failure_reason', v_dc_run.failure_reason,
             'not_started', coalesce(v_dc_run.failure_reason = 'expired_not_picked_up', false)
                            or (v_dc.status = 'consumed' and v_dc.picked_up_at is null and v_dc.created_at < now() - interval '15 minutes'),
             'ok', case when jsonb_typeof(v_dc_run.result->'ok') = 'boolean' then (v_dc_run.result->>'ok')::boolean end,
             'pass', case when jsonb_typeof(v_dc_run.result->'pass') = 'boolean' then (v_dc_run.result->>'pass')::boolean end,
             'summary', left(v_dc_run.summary, 500),
             'found', case when jsonb_typeof(v_dc_run.result->'deploy_count') = 'object' then v_dc_run.result->'deploy_count' end) end,
    -- 7b.1 (contract 7): the newest Check results run, and what it found when its result carries an object.
    'check_results', case when v_ck.id is null then null else jsonb_build_object(
             'action_id', v_ck.id, 'status', v_ck.status, 'consumed_at', v_ck.created_at,
             'picked_up_at', v_ck.picked_up_at, 'finished_at', v_ck_run.finished_at,
             'failure_reason', v_ck_run.failure_reason,
             'not_started', coalesce(v_ck_run.failure_reason = 'expired_not_picked_up', false)
                            or (v_ck.status = 'consumed' and v_ck.picked_up_at is null and v_ck.created_at < now() - interval '15 minutes'),
             'ok', case when jsonb_typeof(v_ck_run.result->'ok') = 'boolean' then (v_ck_run.result->>'ok')::boolean end,
             'pass', case when jsonb_typeof(v_ck_run.result->'pass') = 'boolean' then (v_ck_run.result->>'pass')::boolean end,
             'summary', left(v_ck_run.summary, 500),
             'found', case when jsonb_typeof(v_ck_run.result->'check_results') = 'object' then v_ck_run.result->'check_results' end) end,
    'sample', case when v_sample.id is null then null else v_sample.sample end,
    'review', case when v_review.id is null then null else
               v_review.review || jsonb_build_object('id', v_review.id, 'commit', v_review.commit, 'status', v_review.status,
                                                     'superseded_by', v_review.superseded_by, 'acknowledged', v_review.acks)
               -- s9 (contract 11): the full commit and the desktop helper's diff (review_c3's columns), read through
               -- to_jsonb so this body doesn't depend on which file is applied first. Null until the diff arrives.
               || jsonb_build_object('commit_full', to_jsonb(v_review)->'commit_full', 'base_commit', to_jsonb(v_review)->'base_commit',
                                     'diff', to_jsonb(v_review)->'diff', 'diff_at', to_jsonb(v_review)->'diff_at') end);
end;
$$;
revoke all on function public.switchboard_run_preview(text) from public, anon;
grant execute on function public.switchboard_run_preview(text) to authenticated;

-- ============================================================================
-- Smoke check (undone): the grants, and a non-delete page has no test_data_sets key (by the body's text).
-- ============================================================================
do $$
begin
  begin
    if has_function_privilege('anon', 'public.switchboard_run_preview(text)', 'execute')
       or not has_function_privilege('authenticated', 'public.switchboard_run_preview(text)', 'execute') then
      raise exception 'smoke check: a grant is wrong';
    end if;
    if (select prosrc from pg_proc where oid = to_regprocedure('public.switchboard_run_preview(text)')) not like '%test_data_sets%' then
      raise exception 'smoke check: the new body is not in place';
    end if;
    raise exception 'delete_left_smoke_undo';
  exception when others then
    if sqlerrm <> 'delete_left_smoke_undo' then raise; end if;
  end;
  raise notice 'delete_left smoke check passed; everything undone.';
end;
$$;

-- ============================================================================
-- Result: must say CONFORMANT. Then run supabase/tests/sb3_runpages-w4p/10_delete_left_test.sql with --test.
-- ============================================================================
select public.platform_check_conformance() as conformance;
