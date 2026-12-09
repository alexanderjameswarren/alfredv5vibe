-- 273, sb3_runpages-w4p 2.rp1 s18b: the resend link (contract revision 19), Q49, and the WHERE
-- clause's own words (contract sections 1 and 14, revisions 12 and 13).
--
--   0. A guard: each function replaced below is still the body this file was written against (prosrc md5, CRLF read as
--      LF, measured live on 2026-12-08): 270's where_own_clause, run_request_shape_problem, retry_run and run_preview,
--      250's issue_run_link. If any differs, or the new column or a new function is already there, nothing runs.
--   1. switchboard_run_links.resend_of (uuid, no foreign key, as action_id has none): on a resend link, the sf_run
--      action whose stop before the write it resends. Never on a code review link.
--   2. switchboard_resend_stop(uuid), new: whether the request's recorded outcome is a stop before the write that may be
--      resent, and of which action: {action_id, count, inside_tolerance}, else null. Retry_run's own test (270's
--      v_fresh), with Q49's fix: it no longer needs the outcome's run to be the link's newest action. A later write
--      action of the request (a resend whose count the module refused, one that never started) leaves it resendable
--      when it ended having changed nothing: never started, "nothing ran", or ok true and pass false with nothing
--      changed. Anything else since (waiting, running, passed, failed) means no.
--   3. switchboard_issue_run_link: 250's, dropped and created with p_resend (default false). A resend link is issued on
--      an approved data operation only when switchboard_resend_stop finds a stop to resend; it is a /run/ link on the
--      same request and version, resend_of that stop's action. One live link at a time, as before.
--   4. switchboard_resend_run_link(text, text, jsonb, integer), new: the resend link's Approve (Alex, s18b: a function
--      of its own; consume_run_link is not changed, and refuses Approve and Deploy and count on a resend link because
--      the request already has a used link). The fresh count typed must be the stop's; being a new write it passes
--      consume's write gates again (checks in date and in use, the code and a logic class at their rehearsed and
--      reviewed commit), the desktop and the project lock. The new sf_run's payload is the stopped action's with this
--      link's id and count, so planSfRun finds the same request and the helper reads the count. The link is then used,
--      its action_id the new action.
--   5. switchboard_retry_run: 270's body, whole, with option B's p_count path taken out: a count is refused, pointing to
--      the resend link (Alex, Q2). With no count it resends a run that never started, as before.
--   6. switchboard_run_preview: 270's body, whole, with link.resend_of; resend {action_id, outcome, current} on a resend
--      link (the stop it resends, while that is still the request's outcome); and resent_at on the stopped run's link,
--      once a resend link of it was used, so that page closes.
--   7. switchboard_where_own_clause: 270's walk, whole, with OFFSET, GROUP BY, HAVING, FOR UPDATE, FOR VIEW, FOR
--      REFERENCE, UPDATE TRACKING, UPDATE VIEWSTAT and WITH added to SELECT, FROM, LIMIT and ORDER BY. Quoted text and
--      brackets (a subquery) are still left out, so Name LIKE '%WITH%' passes.
--   8. switchboard_run_request_shape_problem: 270's body, whole, with that list in its WHERE message.
-- Grants are restated; anon gets nothing. Ends with a smoke check (undone) and the conformance check.
-- Test: supabase/tests/sb3_runpages-w4p/7_resend_link_test.sql, with --test, after this is applied.

-- ============================================================================
-- 0. Guard: the live bodies are the ones this file replaces, and nothing new is there yet.
-- ============================================================================
do $$
declare
  v_want constant text[][] := array[
    ['public.switchboard_where_own_clause(text)', '429d58e6134a4ffa2e5fc9f2295545ac', '270'],
    ['public.switchboard_run_request_shape_problem(jsonb)', 'bb2b0ab2447f7504da95be9f64adda8b', '270'],
    ['public.switchboard_issue_run_link(uuid, uuid)', 'd3682ce2504d6acf9c9de067bc789b7d', '250'],
    ['public.switchboard_retry_run(text, text, jsonb, integer)', '617285fb4d306063f8ec187fa4eb2a38', '270'],
    ['public.switchboard_run_preview(text)', 'c7eeab7d6fcee6ef8de212a754612f4d', '270']];
  v_md5 text;
begin
  for i in 1 .. array_length(v_want, 1) loop
    select md5(replace(prosrc, E'\r\n', E'\n')) into v_md5 from pg_proc where oid = to_regprocedure(v_want[i][1]);
    if v_md5 is distinct from v_want[i][2] then
      raise exception '% is not %''s body (md5 %); nothing was changed.', v_want[i][1], v_want[i][3], coalesce(v_md5, 'none: not found');
    end if;
  end loop;
  if exists (select 1 from pg_attribute where attrelid = 'public.switchboard_run_links'::regclass and attname = 'resend_of' and not attisdropped) then
    raise exception 'switchboard_run_links.resend_of already exists; nothing was changed.';
  end if;
  if to_regprocedure('public.switchboard_resend_stop(uuid)') is not null
     or to_regprocedure('public.switchboard_resend_run_link(text, text, jsonb, integer)') is not null
     or to_regprocedure('public.switchboard_issue_run_link(uuid, uuid, boolean)') is not null then
    raise exception 'a function this file creates already exists; nothing was changed.';
  end if;
end;
$$;

-- ============================================================================
-- 1. switchboard_run_links.resend_of
-- ============================================================================
alter table public.switchboard_run_links
  add column resend_of uuid,
  add constraint switchboard_run_links_resend_check check (resend_of is null or review_id is null);
comment on column public.switchboard_run_links.resend_of is
  '2.rp1 (contract revision 19): on a resend link, the sf_run action whose stop before the write it resends (switchboard_resend_stop). Null on every other link.';

-- ============================================================================
-- 2. switchboard_resend_stop: a stop before the write that may be resent, and of which action.
-- ============================================================================
create function public.switchboard_resend_stop(p_request_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_row  public.switchboard_run_requests;
  v_run  public.switchboard_runs;
  v_act  public.switchboard_actions;
begin
  select * into v_row from public.switchboard_run_requests where id = p_request_id and user_id = auth.uid();
  if v_row.id is null or v_row.page <> 'dataop' or v_row.outcome_run_id is null then
    return null;
  end if;
  select * into v_run from public.switchboard_runs where id = v_row.outcome_run_id;
  if v_run.id is null or v_run.finished_at is null then
    return null;
  end if;
  -- The outcome's run is the write of one of this request's used run links (no phase: never Deploy and count or Check
  -- results), at the request's current version: consume's "approved through another link" is per version, so a resend
  -- link (issued at the current version) only exists beside that used link, and consume refuses Approve on it. A
  -- correction since the stop raises the version, and the stop is no longer resendable (cold review s18b).
  select * into v_act from public.switchboard_actions where id = v_run.action_id and user_id = v_row.user_id;
  if v_act.id is null or v_act.kind <> 'sf_run' or coalesce(v_act.payload->>'phase', '') <> ''
     or not exists (select 1 from public.switchboard_run_links l
                     where l.request_id = v_row.id and l.review_id is null and l.id::text = v_act.payload->>'link_id'
                       and l.request_version = v_row.version and l.used_at is not null) then
    return null;
  end if;
  -- 270's v_fresh: a fresh count (a whole number, with whether it is inside the tolerance) and nothing changed.
  if not coalesce(jsonb_typeof(v_row.outcome->'stopped') = 'object'
                  and jsonb_typeof(v_row.outcome->'stopped'->'fresh') = 'object'
                  and jsonb_typeof(v_row.outcome->'stopped'->'fresh'->'count') = 'number'
                  and (v_row.outcome->'stopped'->'fresh'->'count')::text ~ '^[0-9]{1,9}$'
                  and jsonb_typeof(v_row.outcome->'stopped'->'fresh'->'inside_tolerance') = 'boolean'
                  and coalesce(v_row.outcome->'changed', 'null'::jsonb) in ('null'::jsonb, '0'::jsonb)
                  and coalesce(v_row.outcome->'stopped'->'already_changed', 'null'::jsonb) in ('null'::jsonb, '0'::jsonb), false) then
    return null;
  end if;
  -- Q49: a write action of this request newer than the stop leaves it resendable only when it ended having changed
  -- nothing: it never started, the module refused it before its first step ("nothing ran", as a count that isn't the
  -- fresh one is), or it stopped (ok true, pass false) with nothing changed. One waiting, running, passed or failed
  -- otherwise means no.
  if exists (select 1 from public.switchboard_actions b
               join public.switchboard_run_links l on l.id::text = b.payload->>'link_id' and l.request_id = v_row.id and l.review_id is null
              where b.user_id = v_row.user_id and b.kind = 'sf_run' and coalesce(b.payload->>'phase', '') = ''
                and b.id <> v_act.id and (b.created_at, b.id) > (v_act.created_at, v_act.id)
                and not exists (select 1 from public.switchboard_runs r
                                 where r.action_id = b.id and r.finished_at is not null
                                   and (coalesce(r.failure_reason = 'expired_not_picked_up', false)
                                        -- Cold review s18b: "nothing ran" counts only with nothing changed reported too.
                                        or ((coalesce(r.summary ~ '\mnothing ran\M', false)
                                             or coalesce((r.result->'ok') = 'true'::jsonb and (r.result->'pass') = 'false'::jsonb, false))
                                            and coalesce(r.result->'write'->'changed', 'null'::jsonb) in ('null'::jsonb, '0'::jsonb)
                                            and coalesce(r.result->'write'->'stopped'->'already_changed', 'null'::jsonb) in ('null'::jsonb, '0'::jsonb))))) then
    return null;
  end if;
  return jsonb_build_object('action_id', v_act.id,
                            'count', (v_row.outcome->'stopped'->'fresh'->'count')::text::integer,
                            'inside_tolerance', (v_row.outcome->'stopped'->'fresh'->>'inside_tolerance')::boolean);
end;
$$;
revoke all on function public.switchboard_resend_stop(uuid) from public, anon, authenticated;
grant execute on function public.switchboard_resend_stop(uuid) to service_role;
comment on function public.switchboard_resend_stop(uuid) is
  '2.rp1 (contract revision 19, Q49): the signed-in user''s data operation request''s recorded outcome as a resendable stop before the write: {action_id (the stopped sf_run), count, inside_tolerance} from outcome.stopped.fresh, with nothing changed, else null. A later write action of the request leaves it resendable only when it never started, was refused before its first step (nothing ran) or stopped with nothing changed. Called by switchboard_issue_run_link, switchboard_resend_run_link and switchboard_run_preview.';

-- ============================================================================
-- 3. switchboard_issue_run_link: 250's, with p_resend.
-- ============================================================================
drop function public.switchboard_issue_run_link(uuid, uuid);
create function public.switchboard_issue_run_link(p_request_id uuid, p_review_id uuid default null, p_resend boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user  uuid := auth.uid();
  v_row   public.switchboard_run_requests;
  v_live  uuid;
  v_base  text;
  v_token text;
  v_id    uuid;
  v_stop  jsonb;
begin
  if v_user is null then
    raise exception 'switchboard_issue_run_link: no signed-in user.' using errcode = '28000';
  end if;
  -- Locks the request, so two issues at once can't both pass the checks below.
  select * into v_row from public.switchboard_run_requests where id = p_request_id and user_id = v_user for update;
  if not found then
    raise exception 'switchboard_issue_run_link: no such request.' using errcode = 'P0002';
  end if;
  if coalesce(p_resend, false) then
    -- 2.rp1 (contract revision 19): a resend link, on a data operation whose recorded outcome is a stop before the
    -- write with a fresh count. Its own Approve takes the count Alex types (switchboard_resend_run_link).
    if p_review_id is not null then
      raise exception 'switchboard_issue_run_link: a resend link is not a code review link.' using errcode = '22023';
    end if;
    if v_row.page <> 'dataop' then
      raise exception 'switchboard_issue_run_link: only a data operation that stopped before its write is resent (this request is on its % page). No link was issued.', v_row.page
        using errcode = '55000';
    end if;
    v_stop := public.switchboard_resend_stop(v_row.id);
    if v_stop is null then
      raise exception 'switchboard_issue_run_link: this request''s outcome is not a stop before the write with a fresh count, or a run since has changed something; there is nothing to resend. No link was issued.'
        using errcode = '55000';
    end if;
  -- A request version is approved once: after a used run link, a further run is a new request (or a correction).
  elsif p_review_id is null and exists (select 1 from public.switchboard_run_links
                                         where request_id = v_row.id and request_version = v_row.version
                                           and review_id is null and used_at is not null) then
    raise exception 'switchboard_issue_run_link: this request was already approved; a further run is a new request or a correction.'
      using errcode = '55000';
  end if;
  if p_review_id is not null and not exists (select 1 from public.switchboard_code_reviews
                                               where id = p_review_id and request_id = v_row.id and user_id = v_user) then
    raise exception 'switchboard_issue_run_link: that review is not this request''s.' using errcode = 'P0002';
  end if;
  select id into v_live from public.switchboard_run_links
   where request_id = v_row.id and request_version = v_row.version and used_at is null and voided_at is null
     and review_id is not distinct from p_review_id
   limit 1;
  if v_live is not null then
    raise exception 'switchboard_issue_run_link: link % is still live for this request. One at a time: use it, or Don''t run.', v_live
      using errcode = '55000';
  end if;
  select link_base_url into v_base from public.switchboard_settings where user_id = v_user;
  if v_base is null then
    raise exception 'switchboard_issue_run_link: no switchboard_settings row for this user.' using errcode = 'P0002';
  end if;

  -- As switchboard_issue_link: two v4 UUIDs, only the hash kept.
  v_token := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  insert into public.switchboard_run_links (user_id, request_id, request_version, review_id, token_hash, resend_of)
  values (v_user, v_row.id, v_row.version, p_review_id, encode(sha256(convert_to(v_token, 'UTF8')), 'hex'),
          (v_stop->>'action_id')::uuid)
  returning id into v_id;
  return jsonb_build_object('link_id', v_id,
                            'url', v_base || case when p_review_id is null then '/run/' else '/review/' end || v_token,
                            'headline', v_row.request->>'headline', 'version', v_row.version)
         || case when v_stop is not null
                 then jsonb_build_object('resend', true, 'resend_of', v_stop->'action_id', 'fresh_count', v_stop->'count',
                                         'inside_tolerance', v_stop->'inside_tolerance')
                 else '{}'::jsonb end;
end;
$$;
comment on function public.switchboard_issue_run_link(uuid, uuid, boolean) is
  'Switchboard 3: issue a run page link (/run/) for a queued request, or a code review link (/review/) with p_review_id. One live link per request version; a version is approved once, so after a used run link a further run is a new request or a correction. 2.rp1 (contract revision 19): with p_resend true, a resend link on an approved data operation whose outcome is a stop before the write with a fresh count (switchboard_resend_stop); resend_of is that stop''s action, and the link''s Approve is switchboard_resend_run_link at the count Alex types. Returns {link_id, url, headline, version} and, for a resend link, resend, resend_of, fresh_count and inside_tolerance.';
revoke all on function public.switchboard_issue_run_link(uuid, uuid, boolean) from public, anon;
grant execute on function public.switchboard_issue_run_link(uuid, uuid, boolean) to authenticated, service_role;

-- ============================================================================
-- 4. switchboard_resend_run_link: the resend link's Approve, at the fresh count.
-- ============================================================================
create function public.switchboard_resend_run_link(p_token text, p_fingerprint text, p_desktop jsonb, p_count integer)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user    uuid := auth.uid();
  v_req     uuid;
  v_row     public.switchboard_run_requests;
  v_link    public.switchboard_run_links;
  v_stop    jsonb;
  v_fresh   integer;
  v_until   timestamptz;
  v_future  boolean;
  v_missing text[];
  v_logic   boolean;
  v_commit  text;
  v_live    uuid;
  v_from    public.switchboard_actions;
  v_action  uuid;
  c_write_checks constant text[] := array['count', 'login', 'automation', 'backup', 'rehearsal'];
begin
  if v_user is null then
    raise exception 'switchboard_resend_run_link: no signed-in user.' using errcode = '28000';
  end if;
  -- The request, then the link, as consume, correct and retry lock them.
  select request_id into v_req from public.switchboard_run_links
   where token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex') and user_id = v_user;
  if v_req is null then
    raise exception 'switchboard_resend_run_link: no such link.' using errcode = 'P0002';
  end if;
  select * into v_row from public.switchboard_run_requests where id = v_req for update;
  select * into v_link from public.switchboard_run_links
   where token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex') and user_id = v_user
   for update;
  if v_link.voided_at is not null then
    raise exception 'switchboard_resend_run_link: this link was voided (%). Nothing was resent.', v_link.void_reason using errcode = '55000';
  end if;
  if v_link.resend_of is null then
    raise exception 'switchboard_resend_run_link: this is not a resend link. Nothing was resent.' using errcode = '55000';
  end if;
  if v_link.used_at is not null then
    raise exception 'switchboard_resend_run_link: this resend link has already been used.' using errcode = '55000';
  end if;
  if v_row.version <> v_link.request_version then
    raise exception 'switchboard_resend_run_link: the request was corrected since this link was issued. Nothing was resent.' using errcode = '55000';
  end if;
  if p_fingerprint is distinct from public.switchboard_fingerprint(v_row.request || jsonb_build_object('version', v_row.version)) then
    raise exception 'switchboard_resend_run_link: the page you approved is not the current request; reload it. Nothing was resent.' using errcode = '55000';
  end if;
  v_stop := public.switchboard_resend_stop(v_row.id);
  if v_stop is null then
    raise exception 'switchboard_resend_run_link: the request''s outcome is no longer a stop before the write with a fresh count, or a run since has changed something; ask Claude. Nothing was resent.'
      using errcode = '55000';
  end if;
  if (v_stop->>'action_id')::uuid is distinct from v_link.resend_of then
    raise exception 'switchboard_resend_run_link: a later run replaced the stop this link resends; ask Claude for a new resend link. Nothing was resent.'
      using errcode = '55000';
  end if;
  v_fresh := (v_stop->>'count')::integer;
  if p_count is null then
    raise exception 'switchboard_resend_run_link: type the fresh count (%) to resend. Nothing was resent.', v_fresh using errcode = '22023';
  end if;
  if p_count <> v_fresh then
    raise exception 'switchboard_resend_run_link: the count typed (%) is not the fresh count (%). Nothing was resent.', p_count, v_fresh
      using errcode = '55000';
  end if;

  -- A resend starts a new write, so it passes consume's write gates again: every check in use and in date, the code's
  -- commit rehearsed and reviewed, and a logic run's class at its reviewed commit.
  select min((e->>'passed_at')::timestamptz) + interval '24 hours',
         coalesce(bool_or((e->>'passed_at')::timestamptz > now()), false)
    into v_until, v_future
    from jsonb_array_elements(v_row.evidence) e
   where e ? 'passed_at' and coalesce((e->>'voided')::boolean, false) = false;
  if v_future then
    raise exception 'switchboard_resend_run_link: a check is dated in the future; the evidence is wrong. Nothing was resent.' using errcode = '55000';
  end if;
  if v_until is not null and v_until <= now() then
    raise exception 'switchboard_resend_run_link: the checks expired at %; run the pre-check and rehearsal again instead. Nothing was resent.', v_until using errcode = '55000';
  end if;
  v_logic := (v_row.request->'operation'->>'kind') = 'logic';
  v_commit := v_row.request->'operation'->'class'->>'commit';
  select coalesce(array_agg(c), '{}') into v_missing
    from unnest(c_write_checks || case when v_logic then array['tests', 'code_review'] else array[]::text[] end) c
   where not exists (select 1 from jsonb_array_elements(v_row.evidence) e
                      where e->>'check' = c and e ? 'passed_at' and coalesce((e->>'voided')::boolean, false) = false);
  if v_until is null or cardinality(v_missing) > 0 then
    raise exception 'switchboard_resend_run_link: not every check is in use (missing %); run the pre-check again. Nothing was resent.',
      array_to_string(v_missing, ', ') using errcode = '55000';
  end if;
  if v_row.request ? 'code'
     and (not exists (select 1 from jsonb_array_elements(v_row.evidence) e
                       where e->>'check' = 'rehearsal' and coalesce((e->>'voided')::boolean, false) = false
                         and e->>'commit' = v_row.request->'code'->>'commit')
          or not exists (select 1 from public.switchboard_code_reviews
                          where request_id = v_row.id and status = 'reviewed' and commit = v_row.request->'code'->>'commit')) then
    raise exception 'switchboard_resend_run_link: the code at % was not both rehearsed and reviewed. Nothing was resent.', v_row.request->'code'->>'commit'
      using errcode = '55000';
  end if;
  if v_logic
     and (exists (select 1 from jsonb_array_elements(v_row.evidence) e
                   where coalesce((e->>'voided')::boolean, false) = false and (e ? 'commit') and (e->>'commit') is distinct from v_commit)
          or exists (select 1 from unnest(array['rehearsal', 'tests', 'code_review']) k
                      where not exists (select 1 from jsonb_array_elements(v_row.evidence) e
                                         where (e->>'check') = k and coalesce((e->>'voided')::boolean, false) = false and (e->>'commit') = v_commit))
          or not exists (select 1 from public.switchboard_code_reviews cr
                          where cr.id::text = (v_row.request->'code_review'->>'review_id') and cr.user_id = v_user
                            and cr.status = 'reviewed' and cr.commit = v_commit
                            and (not (to_jsonb(cr) ? 'commit_full')
                                 or (to_jsonb(cr)->>'commit_full' is not null and jsonb_typeof(to_jsonb(cr)->'diff') = 'object')))) then
    raise exception 'switchboard_resend_run_link: the logic run''s class at % was not both rehearsed and reviewed, or its code review is no longer reviewed. Nothing was resent.', v_commit
      using errcode = '55000';
  end if;

  -- The desktop answered at the click (Q9): the panel and the helper both running.
  if jsonb_typeof(p_desktop) is distinct from 'object' or p_desktop->>'answer' is distinct from 'running'
     or p_desktop->'panel' is distinct from 'true'::jsonb or p_desktop->'helper' is distinct from 'true'::jsonb then
    raise exception 'switchboard_resend_run_link: the desktop is not ready (panel and helper running). Nothing was resent.' using errcode = '55000';
  end if;
  -- One path per project (Q10), under the same lock as consume and retry.
  perform pg_advisory_xact_lock(hashtextextended('switchboard_issue_link:' || v_user::text || ':' || v_row.project_code, 0));
  select a.id into v_live from public.switchboard_actions a
   where a.user_id = v_user and a.project_code = v_row.project_code
     and ((a.link_hash is not null and a.link_used_at is null and a.link_expires_at > now())
          or (a.status = 'consumed'
              and (a.picked_up_at is not null or coalesce(a.link_used_at, a.created_at) >= now() - interval '15 minutes')))
   limit 1;
  if v_live is not null then
    raise exception 'switchboard_resend_run_link: action % is live for %; one at a time per project. Nothing was resent.', v_live, v_row.project_code
      using errcode = '55000';
  end if;

  -- The stopped action's payload (pretend kept), with this link's id and the count the write's own checks now expect.
  select * into v_from from public.switchboard_actions where id = v_link.resend_of and user_id = v_user;
  -- Cold review s18b: never a run without the stopped one's payload.
  if v_from.id is null or jsonb_typeof(v_from.payload) <> 'object' then
    raise exception 'switchboard_resend_run_link: the stopped run''s action is gone; ask Claude. Nothing was resent.' using errcode = '55000';
  end if;
  insert into public.switchboard_actions (user_id, kind, project_code, payload, headline, created_by)
  values (v_user, 'sf_run', v_row.project_code,
          (v_from.payload - array['link_id', 'count', 'phase'])
            || jsonb_build_object('link_id', v_link.id::text, 'count', p_count),
          left(coalesce(v_from.headline, nullif(btrim(v_row.request->>'headline'), ''), 'Run page ' || v_row.page), 300), 'claude')
  returning id into v_action;
  update public.switchboard_run_links
     set used_at = now(), action_id = v_action, desktop = p_desktop
   where id = v_link.id;
  return jsonb_build_object('resent', true, 'link_id', v_link.id, 'action_id', v_action, 'resends', v_link.resend_of,
                            'count', p_count, 'simulated', v_row.simulation, 'pretend', v_row.pretend);
end;
$$;
revoke all on function public.switchboard_resend_run_link(text, text, jsonb, integer) from public, anon;
grant execute on function public.switchboard_resend_run_link(text, text, jsonb, integer) to authenticated;
comment on function public.switchboard_resend_run_link(text, text, jsonb, integer) is
  '2.rp1 (contract revision 19): the Approve of a resend link (switchboard_issue_run_link with p_resend). While the request''s outcome is still the stop the link resends (switchboard_resend_stop), p_count must be its fresh count; the write gates run again (checks in date and in use, code and a logic class at their rehearsed and reviewed commit), then the desktop and one live action per project. Inserts an sf_run whose payload is the stopped action''s with this link''s id and count, and marks the link used with that action. Returns {resent, link_id, action_id, resends, count, simulated, pretend}.';

-- ============================================================================
-- 5. switchboard_retry_run: 270's, with option B's count moved to the resend link.
-- ============================================================================
create or replace function public.switchboard_retry_run(p_token text, p_fingerprint text, p_desktop jsonb, p_count integer default null)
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
  v_newest  public.switchboard_actions;
  v_reason  text;
  v_live    uuid;
  v_action  uuid;
  v_req     uuid;
  v_failed  integer;
  v_tp      public.switchboard_run_requests;
  v_sum     bigint;
  v_ids     uuid[];
  v_sbok    boolean;
  v_other   uuid;
  -- 261: the removal page.
  v_rm      public.switchboard_run_requests;
  v_left_cls boolean;
  v_left_file boolean;
  v_want    text[];
  v_codes   text[];
begin
  if v_user is null then
    raise exception 'switchboard_retry_run: no signed-in user.' using errcode = '28000';
  end if;
  -- 2.rp1 (contract revision 19, Alex Q2): a stop before the write is resent on its own resend link, where the fresh
  -- count is typed (switchboard_resend_run_link); this page takes no count.
  if p_count is not null then
    raise exception 'switchboard_retry_run: a count is typed on a resend link now, not on the stopped run''s page; ask Claude for one. Nothing was resent.'
      using errcode = '55000';
  end if;
  -- The request, then the link, as in consume and correct.
  select request_id into v_req from public.switchboard_run_links
   where token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex') and user_id = v_user;
  if v_req is null then
    raise exception 'switchboard_retry_run: no such link.' using errcode = 'P0002';
  end if;
  select * into v_row from public.switchboard_run_requests where id = v_req for update;
  select * into v_link from public.switchboard_run_links
   where token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex') and user_id = v_user
   for update;
  if v_link.voided_at is not null then
    raise exception 'switchboard_retry_run: this link was voided (%).', v_link.void_reason using errcode = '55000';
  end if;
  if v_row.version <> v_link.request_version
     or p_fingerprint is distinct from public.switchboard_fingerprint(v_row.request || jsonb_build_object('version', v_row.version)) then
    raise exception 'switchboard_retry_run: the request changed since it was approved; nothing was resent.' using errcode = '55000';
  end if;
  select min((e->>'passed_at')::timestamptz) + interval '24 hours' into v_until
    from jsonb_array_elements(v_row.evidence) e
   where e ? 'passed_at' and coalesce((e->>'voided')::boolean, false) = false;
  if v_row.page <> 'undo' and v_until is not null and v_until <= now() then
    raise exception 'switchboard_retry_run: the checks expired at %; run the pre-check and rehearsal again instead.', v_until using errcode = '55000';
  end if;
  -- s35 (O24, 17.2): a resend of a delete page re-checks what consume checked at the Approve: once its run is past
  -- its 15 minutes the project is free, so the pre-check may have run again and kept more, or another page deleted.
  if v_row.page = 'delete_test_data' then
    if (case when jsonb_typeof(v_row.request->'orgs') = 'array' then jsonb_array_length(v_row.request->'orgs') else 0 end) <> 1
       or (v_row.request->'orgs'->0->>'org_type') is distinct from 'sandbox'
       or (v_row.request->'orgs'->0->>'role') is distinct from 'target' then
      raise exception 'switchboard_retry_run: a delete page runs on one sandbox only, and this one names another org. Nothing was resent.' using errcode = '55000';
    end if;
    select * into v_tp from public.switchboard_run_requests
     where id = (v_row.request->'test_data_of'->>'request_id')::uuid and user_id = v_user for update;
    select coalesce(sum((e->>'count')::bigint), 0)::bigint,
           coalesce(array_agg((e->>'run_id')::uuid order by (e->>'run_id')::uuid), '{}'::uuid[]),
           coalesce(bool_and(coalesce((e->>'sandbox') = (v_row.request->'orgs'->0->>'alias'), false)), true)
      into v_sum, v_ids, v_sbok
      from jsonb_array_elements(case when jsonb_typeof(v_tp.kept_test_records) = 'array' then v_tp.kept_test_records else '[]'::jsonb end) e
     where (e->>'deleted_by') is null;
    if v_ids is distinct from (select coalesce(array_agg(x order by x), '{}'::uuid[]) from unnest(v_row.test_run_ids) x)
       or v_sum is distinct from v_row.total_count::bigint then
      raise exception 'switchboard_retry_run: the kept TEST records changed since this delete page was queued (% now, % on the page); queue a new delete page. Nothing was resent.', v_sum, v_row.total_count
        using errcode = '55000';
    end if;
    if not v_sbok then
      raise exception 'switchboard_retry_run: the TEST records were kept in another sandbox than this page''s org. Nothing was resent.' using errcode = '55000';
    end if;
  end if;
  -- 261 (17.16 item 2): a resend of a removal page re-checks what consume checked at the Approve: once its run is past
  -- its 15 minutes the project is free, so another removal page may have run since.
  if v_row.page = 'remove_temp_code' then
    select * into v_rm from public.switchboard_run_requests
     where id = (v_row.request->'removal_of'->>'request_id')::uuid and user_id = v_user for update;
    select ((d.outcome_run_id is not null
             and (coalesce(jsonb_typeof(d.outcome->'class_kept') = 'object', false)
                  or (coalesce((d.outcome ? 'job'), false)
                      -- 7b.1 s8 (contract 7): Start leaves the class for its job ({id, started_at}) until Check results.
                      and (coalesce((d.request->'temp_code'->'delete_after') = 'false'::jsonb, false) or jsonb_typeof(d.outcome->'job'->'id') = 'string'))))
             -- 7b.1 s8b (hub m4): a Deploy and count that deployed the class, with no outcome recorded yet.
             or public.switchboard_deploy_count_deployed(d.id))
           -- 7b.1 s8: a passed Check results that removed the class and its test marks it gone.
           and not public.switchboard_check_results_gone(d.id, 'class')
           and not exists (select 1 from public.switchboard_run_requests x
                            where x.user_id = d.user_id and x.base_page = 'remove_temp_code'
                              and (x.request->'removal_of'->>'request_id') = d.id::text
                              and ((jsonb_typeof(x.outcome->'remove'->'removed') = 'array' and ((x.outcome->'remove'->'removed') ? (d.request->'operation'->'class'->>'name')))
                                   -- 263: or found already gone by an earlier removal page.
                                   or (jsonb_typeof(x.outcome->'remove'->'already_gone') = 'array' and ((x.outcome->'remove'->'already_gone') ? (d.request->'operation'->'class'->>'name'))))),
           d.outcome_run_id is not null and coalesce((d.outcome->>'id_file') = 'left', false)
           and not public.switchboard_check_results_gone(d.id, 'id_file')
           and not exists (select 1 from public.switchboard_run_requests x
                            where x.user_id = d.user_id and x.base_page = 'remove_temp_code'
                              and (x.request->'removal_of'->>'request_id') = d.id::text
                              and ((x.outcome->'remove'->>'id_file') = 'deleted'
                                   -- 263: or the Id file found already gone (its name in already_gone).
                                   or exists (select 1 from jsonb_array_elements_text(case when jsonb_typeof(x.outcome->'remove'->'already_gone') = 'array' then x.outcome->'remove'->'already_gone' else '[]'::jsonb end) g
                                               where g like 'dataop-ids:%')))
      into v_left_cls, v_left_file
      from public.switchboard_run_requests d where d.id = (v_row.request->'removal_of'->>'request_id')::uuid;
    v_want := case when v_left_cls and v_left_file then array['find_kept_class', 'validate_removal', 'type_count', 'remove_class', 'delete_id_file', 'confirm_gone', 'save_results']
                   when v_left_cls then array['find_kept_class', 'validate_removal', 'type_count', 'remove_class', 'confirm_gone', 'save_results']
                   when v_left_file then array['find_kept_class', 'type_count', 'delete_id_file', 'confirm_gone', 'save_results'] end;
    select array_remove(coalesce(array_agg(s->>'code'), '{}'), null) into v_codes
      from jsonb_array_elements(case when jsonb_typeof(v_row.request->'steps') = 'array' then v_row.request->'steps' else '[]'::jsonb end) s;
    if v_want is null or v_codes is distinct from v_want then
      raise exception 'switchboard_retry_run: what the logic run left in production changed since this removal page was queued; queue a new removal page. Nothing was resent.'
        using errcode = '55000';
    end if;
  end if;

  -- 7b.1: never a Check results action (consume's p_mode check_results), which runs beside the write; s8: nor a
  -- Deploy and count action (p_mode deploy_count), which runs before it.
  select * into v_newest from public.switchboard_actions
   where user_id = v_user and kind = 'sf_run' and payload->>'link_id' = v_link.id::text
     and coalesce(payload->>'phase', '') not in ('check_results', 'deploy_count')
   order by created_at desc, id desc limit 1;
  if v_newest.id is null then
    raise exception 'switchboard_retry_run: this link was never approved; there is nothing to resend.' using errcode = '55000';
  end if;
  select r.failure_reason into v_reason from public.switchboard_runs r
   where r.action_id = v_newest.id order by r.started_at desc limit 1;
  if not (coalesce(v_reason = 'expired_not_picked_up', false)
          or (v_newest.status = 'consumed' and v_newest.picked_up_at is null
              and v_newest.created_at < now() - interval '15 minutes')) then
    raise exception 'switchboard_retry_run: the last approval (%) is not "not started"; only a run that never started is resent.', v_newest.status
      using errcode = '55000';
  end if;
  if jsonb_typeof(p_desktop) is distinct from 'object' or p_desktop->>'answer' is distinct from 'running'
     or p_desktop->'panel' is distinct from 'true'::jsonb or p_desktop->'helper' is distinct from 'true'::jsonb then
    raise exception 'switchboard_retry_run: the desktop is not ready (panel and helper running). Nothing was resent.' using errcode = '55000';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('switchboard_issue_link:' || v_user::text || ':' || v_row.project_code, 0));
  select a.id into v_live from public.switchboard_actions a
   where a.user_id = v_user and a.project_code = v_row.project_code and a.id <> v_newest.id
     and ((a.link_hash is not null and a.link_used_at is null and a.link_expires_at > now())
          or (a.status = 'consumed'
              and (a.picked_up_at is not null or coalesce(a.link_used_at, a.created_at) >= now() - interval '15 minutes')))
   limit 1;
  if v_live is not null then
    raise exception 'switchboard_retry_run: action % is live for %; one at a time per project. Nothing was resent.', v_live, v_row.project_code
      using errcode = '55000';
  end if;
  -- s35 (O24): nor while another delete page for the same pre-check is approved and unfinished (a backstop, as in consume).
  if v_row.page = 'delete_test_data' then
    select r.id into v_other
      from public.switchboard_run_requests r
      join public.switchboard_run_links l on l.request_id = r.id
      join public.switchboard_actions a on a.id = l.action_id
     where r.user_id = v_user and r.id <> v_row.id and r.base_page = 'delete_test_data'
       and (r.request->'test_data_of'->>'request_id') = (v_row.request->'test_data_of'->>'request_id')
       and a.status = 'consumed' and (a.picked_up_at is not null or a.created_at >= now() - interval '15 minutes')
     limit 1;
    if v_other is not null then
      raise exception 'switchboard_retry_run: another delete page (request %) is deleting these TEST records now. Nothing was resent.', v_other
        using errcode = '55000';
    end if;
  end if;

  -- Agreed with the hub (4.5 point 2): the stale action fails in the same step that creates the resend; only if still
  -- consumed and unpicked, so a pickup failing it at the same moment leaves one failed run. s26: a pretend action's
  -- expired run is mode pretend.
  if v_newest.status = 'consumed' then
    update public.switchboard_actions set status = 'failed'
     where id = v_newest.id and status = 'consumed' and picked_up_at is null;
    get diagnostics v_failed = row_count;
    if v_failed = 1 then
      insert into public.switchboard_runs (user_id, action_id, mode, summary, result, failure_reason, finished_at)
      values (v_user, v_newest.id, case when coalesce(v_newest.payload->'pretend' = 'true'::jsonb, false) then 'pretend' else 'real' end,
              'expired: approved over 15 minutes ago and never picked up, never run',
              jsonb_build_object('ok', false, 'expired', true, 'reason', 'expired_not_picked_up'), 'expired_not_picked_up', now());
    end if;
  end if;
  -- The same run, the same payload and so the same fingerprint, the same link id (4.5 point 3). A resend link's
  -- payload keeps its count.
  insert into public.switchboard_actions (user_id, kind, project_code, payload, headline, created_by)
  values (v_user, 'sf_run', v_newest.project_code, v_newest.payload, v_newest.headline, 'claude')
  returning id into v_action;
  update public.switchboard_run_links
     set action_id       = case when v_newest.id = v_link.rerun_action_id then action_id else v_action end,
         rerun_action_id = case when v_newest.id = v_link.rerun_action_id then v_action else rerun_action_id end,
         desktop         = p_desktop
   where id = v_link.id;
  return jsonb_build_object('resent', true, 'link_id', v_link.id, 'action_id', v_action, 'replaces', v_newest.id,
                            'count', v_newest.payload->'count');
end;
$$;
revoke all on function public.switchboard_retry_run(text, text, jsonb, integer) from public, anon;
grant execute on function public.switchboard_retry_run(text, text, jsonb, integer) to authenticated;
comment on function public.switchboard_retry_run(text, text, jsonb, integer) is
  'Switchboard 3: resends a run page''s approved run that never started (expired_not_picked_up, or consumed, unpicked and over 15 minutes old), with the same link id: its stale action fails in the same step, and the same payload goes again (a resend link''s count included). 2.rp1 (contract revision 19, Q2): p_count is refused; a stop before the write is resent on its own resend link (switchboard_issue_run_link p_resend, then switchboard_resend_run_link). Re-checks a delete page''s kept TEST records and a removal page''s left code as consume does; the desktop and one live action per project.';

-- ============================================================================
-- 6. switchboard_run_preview: 270's, with the resend link's stop and the stopped link's resent_at.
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

  return jsonb_build_object(
    'link_id', v_link.id,
    -- s35 (O18): a pre-check's kept sets (the column), only when it has some, so no other request's preview changes.
    'request', v_row.request || jsonb_build_object('id', v_row.id, 'page', v_row.page, 'base_page', v_row.base_page, 'version', v_row.version,
                                                   'corrected_at', v_row.corrected_at, 'evidence', v_row.evidence,
                                                   'simulation', v_row.simulation, 'rerun_at', v_link.rerun_at)
               || case when v_row.kept_test_records is not null then jsonb_build_object('kept_test_records', v_row.kept_test_records) else '{}'::jsonb end,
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
-- 7. switchboard_where_own_clause: the clause words a WHERE may not have of its own (contract 1 and 14).
-- ============================================================================
create or replace function public.switchboard_where_own_clause(p_where text)
returns text
language plpgsql
immutable
set search_path = public, pg_temp
as $$
declare
  -- One element per character; each character inside a quoted string or brackets, and each quote and bracket, is
  -- blanked, so only the clause's own words are left (runContract's whereTopLevel walk).
  v_c      text[] := string_to_array(coalesce(p_where, ''), null);
  v_depth  integer := 0;
  v_quoted boolean := false;
  v_skip   boolean := false;
  v_ch     text;
  v_m      text;
begin
  for i in 1 .. coalesce(array_length(v_c, 1), 0) loop
    v_ch := v_c[i];
    if v_skip then
      v_skip := false; v_c[i] := ' ';
    elsif v_quoted then
      if v_ch = E'\\' then v_skip := true; elsif v_ch = '''' then v_quoted := false; end if;
      v_c[i] := ' ';
    elsif v_ch = '''' then
      v_quoted := true; v_c[i] := ' ';
    elsif v_ch = '(' then
      v_depth := v_depth + 1; v_c[i] := ' ';
    elsif v_ch = ')' then
      v_depth := greatest(0, v_depth - 1); v_c[i] := ' ';
    elsif v_depth > 0 then
      v_c[i] := ' ';
    end if;
  end loop;
  -- 2.rp1 (contract 1 and 14, revisions 12 and 13): every clause SOQL puts after the WHERE, and WITH.
  v_m := substring(array_to_string(v_c, '') from
           '(?i)(?:^|[^A-Za-z0-9_])(SELECT|FROM|LIMIT|ORDER\s+BY|OFFSET|GROUP\s+BY|HAVING|FOR\s+(?:UPDATE|VIEW|REFERENCE)|UPDATE\s+(?:TRACKING|VIEWSTAT)|WITH)(?:[^A-Za-z0-9_]|$)');
  return case when v_m is null then null else regexp_replace(upper(v_m), '\s+', ' ', 'g') end;
end;
$$;
revoke all on function public.switchboard_where_own_clause(text) from public, anon;
grant execute on function public.switchboard_where_own_clause(text) to authenticated;
comment on function public.switchboard_where_own_clause(text) is
  '7b.1, 2.rp1: the SELECT, FROM, LIMIT, ORDER BY, OFFSET, GROUP BY, HAVING, FOR UPDATE, FOR VIEW, FOR REFERENCE, UPDATE TRACKING, UPDATE VIEWSTAT or WITH (upper-cased, one space) a WHERE clause has of its own, outside quoted strings and brackets, or null. runContract.js whereOwnClause.';

-- ============================================================================
-- 8. switchboard_run_request_shape_problem: 270's, with the WHERE message naming every clause word.
-- ============================================================================
create or replace function public.switchboard_run_request_shape_problem(p jsonb)
returns text
language plpgsql
immutable
set search_path = public, pg_temp
as $$
declare
  c_api   constant text := '^[A-Za-z][A-Za-z0-9_]{0,79}$';
  c_sha   constant text := '^[0-9a-f]{64}$';
  c_id    constant text := '^[a-zA-Z0-9]{15}([a-zA-Z0-9]{3})?$';
  c_write constant text[] := array['precheck', 'dataop', 'correction'];
  v_page  text;
  v_op    jsonb;
  v_kind  text;
  v_logic boolean;
  v_s     jsonb;
  v_sk    text;
  v_v     jsonb;
  v_x     jsonb;
  v_h     jsonb;
  v_num   numeric;
  v_codes text[];
  v_own   text;
  v_k     text;
  v_i     bigint;
begin
  -- A request that isn't an object is each caller's own refusal.
  if jsonb_typeof(p) is distinct from 'object' then
    return null;
  end if;
  v_page  := coalesce(p->>'page', '');
  v_op    := case when jsonb_typeof(p->'operation') = 'object' then p->'operation' else '{}'::jsonb end;
  v_kind  := v_op->>'kind';
  v_logic := coalesce(v_kind = 'logic', false);
  v_s     := case when jsonb_typeof(p->'selected_by') = 'object' then p->'selected_by' else '{}'::jsonb end;
  v_sk    := v_s->>'kind';
  select array_remove(coalesce(array_agg(s->>'code'), '{}'), null) into v_codes
    from jsonb_array_elements(case when jsonb_typeof(p->'steps') = 'array' then p->'steps' else '[]'::jsonb end) s;

  -- ---- Section 1: the selection, on every page that selects (a check, delete page or removal page selects nothing).
  if v_page not in ('check', 'delete_test_data', 'remove_temp_code') then
    if v_sk = 'filter' then
      return 'Fix selected_by.kind: the structured filter is gone; select by soql (selected_by.where), ids or file.';
    end if;
    if v_logic and v_sk = 'file' then
      return 'Fix selected_by.kind: a logic run selects by soql or ids, never a file.';
    end if;
    if v_logic and v_sk = 'ids' and (v_op->'class'->>'input') = 'search' then
      return 'Fix selected_by.kind: with operation.class.input search the class finds its records by its own query, so select by soql.';
    end if;
    if v_sk = 'file' and v_kind in ('delete', 'remove_class') then
      return format('Fix selected_by.kind: a file of rows selects only for an insert, upsert, update (values.per_row) or multi; %s %s picks records that exist, so use soql or ids.',
                    case when v_kind = 'delete' then 'a' else 'an' end, v_kind);
    end if;
    if v_kind in ('update', 'insert', 'upsert', 'delete', 'multi', 'logic')
       and coalesce(v_sk, '') not in ('soql', 'ids')
       and not coalesce(v_sk = 'file' and v_kind in ('insert', 'upsert', 'update', 'multi'), false) then
      return case when v_kind in ('insert', 'upsert', 'update', 'multi') then 'Add selected_by: kind soql, ids or file, and its text.'
                  else 'Add selected_by: kind soql or ids, and its text.' end;
    end if;
    -- An undo selects what its run changed, from the backup: it lists no Ids and has no WHERE of its own.
    if v_page <> 'undo' then
      if v_s ? 'sandbox_text' then
        return 'Leave selected_by.sandbox_text out: the rehearsal finds its TEST records by rehearsal.test_records.';
      end if;
      if coalesce(v_sk, '') <> 'soql' and v_s ? 'where' then
        return 'Leave selected_by.where out: only kind soql has a WHERE clause.';
      end if;
      if coalesce(v_sk, '') <> 'ids' and (v_s ? 'ids' or v_s ? 'ids_file') then
        return 'Leave selected_by.ids and ids_file out: only kind ids lists Ids.';
      end if;
      if v_sk = 'soql' then
        if not coalesce(jsonb_typeof(v_s->'text') = 'string' and (v_s->>'text') ~ '\S', false) then
          return 'Add selected_by.text: why these records, in diagnosis''s words.';
        end if;
        if not coalesce(jsonb_typeof(v_s->'where') = 'string' and (v_s->>'where') ~ '\S', false) then
          return 'Add selected_by.where: diagnosis''s WHERE clause, as text.';
        end if;
        if length(v_s->>'where') > 90000 then
          return format('Fix selected_by.where: at most 90,000 characters (it has %s).', to_char(length(v_s->>'where'), 'FM999,999,999,999'));
        end if;
        v_own := public.switchboard_where_own_clause(v_s->>'where');
        if v_own is not null then
          -- 2.rp1 (contract 1 and 14): every clause word, in runContract's words.
          return format('Fix selected_by.where: no SELECT, FROM, LIMIT, ORDER BY, OFFSET, GROUP BY, HAVING, FOR UPDATE, FOR VIEW, FOR REFERENCE, UPDATE TRACKING, UPDATE VIEWSTAT or WITH of its own (it has %s); only the condition goes here, the code adds the rest.', v_own);
        end if;
      end if;
      if v_sk = 'ids' then
        if (v_s ? 'ids') = (v_s ? 'ids_file') then
          return 'Add selected_by.ids or selected_by.ids_file: the Ids, inline (up to 10,000) or in a file, not both.';
        end if;
        if v_s ? 'ids' then
          if not coalesce(case when jsonb_typeof(v_s->'ids') = 'array' then jsonb_array_length(v_s->'ids') between 1 and 10000 end, false) then
            return 'Fix selected_by.ids: a list of 1 to 10,000 Salesforce Ids; more go in ids_file.';
          end if;
          select min(t.n) - 1 into v_i
            from jsonb_array_elements(v_s->'ids') with ordinality t(x, n)
           where jsonb_typeof(t.x) <> 'string' or (t.x #>> '{}') !~ c_id;
          if v_i is not null then
            return format('Fix selected_by.ids[%s]: a 15 or 18 character Salesforce Id.', v_i);
          end if;
          if (select count(distinct x) from jsonb_array_elements(v_s->'ids') x) <> jsonb_array_length(v_s->'ids') then
            return 'Fix selected_by.ids: an Id is listed twice.';
          end if;
        else
          v_x := v_s->'ids_file';
          v_num := case when jsonb_typeof(v_x) = 'object' and jsonb_typeof(v_x->'count') = 'number' then (v_x->>'count')::numeric end;
          if not coalesce(case when jsonb_typeof(v_x) = 'object'
                               then (v_x - array['path', 'sha256', 'count']) = '{}'::jsonb
                                    and jsonb_typeof(v_x->'path') = 'string' and (v_x->>'path') ~ '\S'
                                    and jsonb_typeof(v_x->'sha256') = 'string' and (v_x->>'sha256') ~ c_sha
                                    and v_num is not null and v_num = trunc(v_num) and v_num >= 1 end, false) then
            return 'Fix selected_by.ids_file: {path, sha256, count}: the file on the PC, its SHA-256 (64 lower-case hex) and its Id count, a whole number of 1 or more.';
          end if;
        end if;
      end if;
    end if;
  end if;

  -- ---- Section 2: an update's values (a check page carries the interrupted operation as it was).
  if v_page <> 'check' then
    if v_op ? 'field' or v_op ? 'value' then
      return 'Leave operation.field and operation.value out: an update''s values are operation.values.';
    end if;
    v_v := v_op->'values';
    if v_kind is distinct from 'update' then
      if v_op ? 'values' then
        return 'Leave operation.values out: only an update has values.';
      end if;
    elsif not (v_op ? 'values') then
      -- An undo puts back from the backup: it names no values.
      if v_page = any(c_write) then
        return 'Add operation.values: one {fields} or per_row {file, columns, sha256}.';
      end if;
    elsif not coalesce(case when jsonb_typeof(v_v) = 'object'
                            then (select count(*) from jsonb_object_keys(v_v)) = 1 and (v_v ?| array['one', 'per_row']) end, false) then
      return 'Fix operation.values: exactly one of one {fields} or per_row {file, columns, sha256}.';
    elsif v_v ? 'one' then
      v_x := v_v->'one';
      if not coalesce(case when jsonb_typeof(v_x) = 'object' and jsonb_typeof(v_x->'fields') = 'object'
                           then (v_x - 'fields'::text) = '{}'::jsonb
                                and (select count(*) from jsonb_each(v_x->'fields')) between 1 and 100
                                and not exists (select 1 from jsonb_each(v_x->'fields') f
                                                 where f.key !~ c_api or jsonb_typeof(f.value) not in ('string', 'number', 'boolean', 'null')) end, false) then
        return 'Fix operation.values.one: {fields: {Field: value}}, 1 to 100 fields, each an API name with text, a number, true, false or null (null blanks it).';
      end if;
      if v_sk = 'file' then
        return 'Fix operation.values: an update selected by a file uses per_row.';
      end if;
    else
      v_x := v_v->'per_row';
      if not coalesce(case when jsonb_typeof(v_x) = 'object' and jsonb_typeof(v_x->'columns') = 'array'
                           then (v_x - array['file', 'columns', 'sha256']) = '{}'::jsonb
                                and jsonb_typeof(v_x->'file') = 'string' and (v_x->>'file') ~ '\S'
                                and jsonb_typeof(v_x->'sha256') = 'string' and (v_x->>'sha256') ~ c_sha
                                and jsonb_array_length(v_x->'columns') between 2 and 100
                                and (v_x->'columns'->0) = '"Id"'::jsonb
                                and not exists (select 1 from jsonb_array_elements(v_x->'columns') c
                                                 where jsonb_typeof(c) <> 'string' or (c #>> '{}') !~ c_api)
                                and (select count(distinct c) from jsonb_array_elements(v_x->'columns') c) = jsonb_array_length(v_x->'columns') end, false) then
        return 'Fix operation.values.per_row: {file, columns, sha256}: the file on the PC, columns Id first then 1 to 99 fields (API names, none twice), and its SHA-256 (64 lower-case hex).';
      end if;
      if v_sk is distinct from 'file' then
        return 'Fix selected_by.kind: values.per_row selects by its file''s Ids, so use kind file.';
      end if;
    end if;
  end if;

  -- ---- Section 3: batch_size, a logic run's only.
  if p ? 'batch_size' and not v_logic then
    return 'Leave batch_size out: only a logic run has a batch size.';
  end if;
  if v_logic and v_page = any(c_write) then
    if not (p ? 'batch_size') then
      return 'Add batch_size: {size, why}, the batch scope 1 to 200 and diagnosis''s reason.';
    end if;
    v_x := p->'batch_size';
    v_num := case when jsonb_typeof(v_x) = 'object' and jsonb_typeof(v_x->'size') = 'number' then (v_x->>'size')::numeric end;
    if not coalesce(case when jsonb_typeof(v_x) = 'object'
                         then (v_x - array['size', 'why']) = '{}'::jsonb
                              and v_num is not null and v_num = trunc(v_num) and v_num between 1 and 200
                              and jsonb_typeof(v_x->'why') = 'string' and (v_x->>'why') ~ '\S' and length(v_x->>'why') <= 300 end, false) then
      return 'Fix batch_size: {size (a whole number 1 to 200), why (1 to 300 characters)}, nothing else.';
    end if;
  end if;

  -- ---- Section 4: check, how success is read, on the pages that write.
  if p ? 'check' then
    if not (v_page = any(c_write)) then
      return 'Leave check out: only a pre-check, a data operation or a correction says how success is checked.';
    end if;
    v_x := p->'check';
    if not coalesce(case when jsonb_typeof(v_x) = 'object'
                         then ((v_x->'mode') = '"read_back"'::jsonb and (v_x - 'mode'::text) = '{}'::jsonb)
                              or ((v_x->'mode') = '"separate"'::jsonb and (v_x - array['mode', 'query', 'reason']) = '{}'::jsonb
                                  and jsonb_typeof(v_x->'query') = 'string' and (v_x->>'query') ~* '^\s*select\s' and length(v_x->>'query') <= 20000
                                  and jsonb_typeof(v_x->'reason') = 'string' and (v_x->>'reason') ~ '\S' and length(v_x->>'reason') <= 300) end, false) then
      return 'Fix check: {mode: read_back}, or {mode: separate, query (a SELECT of at most 20,000 characters), reason (1 to 300 characters)}.';
    end if;
  end if;

  -- ---- Section 5: the rehearsal, needed wherever the rehearsal runs.
  if p ? 'rehearsal' and not (v_page = any(c_write)) then
    return 'Leave rehearsal out: only a pre-check, a data operation or a correction carries the rehearsal.';
  end if;
  if not (p ? 'rehearsal') then
    if v_page in ('precheck', 'correction') and 'rehearse_operation' = any(v_codes) then
      return 'Add rehearsal: {test_records, expect}, how the rehearsal finds its TEST records and which the selection must pick.';
    end if;
  else
    v_h := p->'rehearsal';
    if not coalesce(case when jsonb_typeof(v_h) = 'object' then (v_h - array['setup', 'test_records', 'expect']) = '{}'::jsonb end, false) then
      return 'Fix rehearsal: {setup?, test_records, expect}, nothing else.';
    end if;
    if not coalesce(jsonb_typeof(v_h->'test_records') = 'string' and (v_h->>'test_records') ~* '^\s*select\s', false) then
      return 'Fix rehearsal.test_records: a SELECT that finds every TEST record the rehearsal made.';
    end if;
    v_x := v_h->'expect';
    if not coalesce(case when jsonb_typeof(v_x) = 'object' and jsonb_typeof(v_x->'pick') = 'array' and jsonb_typeof(v_x->'skip') = 'array'
                         then (v_x - array['key_field', 'pick', 'skip']) = '{}'::jsonb
                              and jsonb_typeof(v_x->'key_field') = 'string' and (v_x->>'key_field') ~ c_api
                              and jsonb_array_length(v_x->'pick') + jsonb_array_length(v_x->'skip') >= 1
                              and not exists (select 1 from jsonb_array_elements((v_x->'pick') || (v_x->'skip')) e
                                               where not (jsonb_typeof(e) = 'number' or (jsonb_typeof(e) = 'string' and (e #>> '{}') ~ '\S'))) end, false) then
      return 'Fix rehearsal.expect: {key_field (an API name), pick, skip (lists of values)}, naming at least one TEST record.';
    end if;
    if v_h ? 'setup' then
      v_x := v_h->'setup';
      if not coalesce(case when jsonb_typeof(v_x) = 'array'
                           then jsonb_array_length(v_x) between 1 and 10
                                and not exists (select 1 from jsonb_array_elements(v_x) e
                                                 where not coalesce(case when jsonb_typeof(e) = 'object' and jsonb_typeof(e->'insert') = 'object'
                                                                         then (e - 'insert'::text) = '{}'::jsonb
                                                                              and ((e->'insert') - array['object', 'file', 'sha256']) = '{}'::jsonb
                                                                              and jsonb_typeof(e->'insert'->'object') = 'string' and (e->'insert'->>'object') ~ c_api
                                                                              and jsonb_typeof(e->'insert'->'file') = 'string' and (e->'insert'->>'file') ~ '\S'
                                                                              and jsonb_typeof(e->'insert'->'sha256') = 'string' and (e->'insert'->>'sha256') ~ c_sha end, false)) end, false) then
        return 'Fix rehearsal.setup: 1 to 10 steps, each {insert: {object, file, sha256}} (sha256 64 lower-case hex).';
      end if;
    end if;
  end if;

  -- ---- Section 8: every undo names the data operation it undoes.
  if v_page = 'undo' and not coalesce(jsonb_typeof(p->'undo_of') = 'object' and (p->'undo_of') ? 'request_id', false) then
    return 'Add undo_of.request_id: the data operation request this undoes, a lower-case uuid; every undo names it.';
  end if;

  -- ---- Section 7: a logic run's operation.writes, and nothing else of a write on its operation.
  if v_page <> 'remove_temp_code' then
    if v_logic then
      v_x := v_op->'writes';
      if not coalesce(case when jsonb_typeof(v_x) = 'array' then jsonb_array_length(v_x) between 1 and 20 end, false) then
        return 'Add operation.writes: [{object, operation, fields}], 1 to 20 entries, every object, operation and field the class writes.';
      end if;
      select min(t.n) - 1 into v_i
        from jsonb_array_elements(v_x) with ordinality t(w, n)
       where not coalesce(case when jsonb_typeof(t.w) = 'object'
                               then (t.w - array['object', 'operation', 'fields']) = '{}'::jsonb
                                    and jsonb_typeof(t.w->'object') = 'string' and (t.w->>'object') ~ c_api
                                    and jsonb_typeof(t.w->'operation') = 'string' and (t.w->>'operation') in ('insert', 'update', 'delete')
                                    and case when (t.w->>'operation') = 'delete' then not (t.w ? 'fields')
                                             else coalesce(case when jsonb_typeof(t.w->'fields') = 'array'
                                                                then jsonb_array_length(t.w->'fields') between 1 and 100
                                                                     and not exists (select 1 from jsonb_array_elements(t.w->'fields') f
                                                                                      where jsonb_typeof(f) <> 'string' or (f #>> '{}') !~ c_api)
                                                                     and (select count(distinct f) from jsonb_array_elements(t.w->'fields') f) = jsonb_array_length(t.w->'fields') end, false) end end, false);
      if v_i is not null then
        return format('Fix operation.writes[%s]: {object (an API name), operation insert, update or delete, fields (1 to 100 API names, none twice; none for a delete)}, nothing else.', v_i);
      end if;
      -- The first object and operation named a second time, as runContract reports it.
      select g.k into v_k
        from (select (t.w->>'object') || ' ' || (t.w->>'operation') as k, (array_agg(t.n order by t.n))[2] as second
                from jsonb_array_elements(v_x) with ordinality t(w, n)
               group by 1 having count(*) > 1) g
       order by g.second limit 1;
      if v_k is not null then
        return format('Fix operation.writes: %s is named twice.', v_k);
      end if;
      select string_agg('operation.' || u.k, ', ' order by u.o) into v_k
        from unnest(array['fields', 'file', 'file_sha256', 'external_id', 'steps', 'match_field']) with ordinality u(k, o)
       where v_op ? u.k;
      if v_k is not null then
        return format('Leave %s out of a logic run: the class does the write, on what operation.writes declares.', v_k);
      end if;
    elsif v_op ? 'writes' then
      return 'Leave operation.writes out: only a logic run declares its writes.';
    end if;
  end if;
  return null;
end;
$$;
revoke all on function public.switchboard_run_request_shape_problem(jsonb) from public, anon;
grant execute on function public.switchboard_run_request_shape_problem(jsonb) to authenticated;
comment on function public.switchboard_run_request_shape_problem(jsonb) is
  '7b.1, 2.rp1: the first problem with a run request''s shape (contract 7b sections 1 to 5, 7 and 8; a WHERE with a clause of its own, contract 1 and 14), in runContract.js requestProblems'' words, or null. Called by switchboard_queue_run_request and switchboard_correct_run_request.';

-- ============================================================================
-- Smoke check (undone): the new words, the refusals with no user, the grants.
-- ============================================================================
do $$
begin
  begin
    if public.switchboard_where_own_clause('A = 1 GROUP BY B') is distinct from 'GROUP BY'
       or public.switchboard_where_own_clause('A = 1 for  update') is distinct from 'FOR UPDATE'
       or public.switchboard_where_own_clause('A = 1 UPDATE VIEWSTAT') is distinct from 'UPDATE VIEWSTAT'
       or public.switchboard_where_own_clause('A = 1 WITH SECURITY_ENFORCED') is distinct from 'WITH'
       or public.switchboard_where_own_clause('Name LIKE ''%WITH%''') is not null
       or public.switchboard_where_own_clause('Id IN (SELECT X FROM Y GROUP BY X)') is not null
       or public.switchboard_where_own_clause('With_Field__c = 1') is not null then
      raise exception 'smoke check: switchboard_where_own_clause gave a wrong answer';
    end if;
    if coalesce(public.switchboard_run_request_shape_problem(jsonb_build_object('page', 'precheck',
         'operation', jsonb_build_object('kind', 'delete'),
         'selected_by', jsonb_build_object('kind', 'soql', 'text', 'x', 'where', 'A = 1 OFFSET 5'))), '') not like 'Fix selected_by.where: no SELECT, FROM, LIMIT, ORDER BY, OFFSET,% (it has OFFSET);%' then
      raise exception 'smoke check: the shape message does not name OFFSET';
    end if;
    -- No signed-in user: each new or changed function refuses with 28000 before reading anything.
    begin
      perform public.switchboard_resend_run_link('x', 'y', '{}'::jsonb, 1);
      raise exception 'smoke check: resend_run_link ran with no user';
    exception when sqlstate '28000' then null;
    end;
    begin
      perform public.switchboard_issue_run_link(gen_random_uuid(), null, true);
      raise exception 'smoke check: issue_run_link ran with no user';
    exception when sqlstate '28000' then null;
    end;
    begin
      perform public.switchboard_retry_run('x', 'y', '{}'::jsonb, 5);
      raise exception 'smoke check: retry_run ran with no user';
    exception when sqlstate '28000' then null;
    end;
    if public.switchboard_resend_stop(gen_random_uuid()) is not null then
      raise exception 'smoke check: resend_stop found a stop for no request';
    end if;
    if has_function_privilege('anon', 'public.switchboard_resend_run_link(text, text, jsonb, integer)', 'execute')
       or has_function_privilege('anon', 'public.switchboard_issue_run_link(uuid, uuid, boolean)', 'execute')
       or has_function_privilege('authenticated', 'public.switchboard_resend_stop(uuid)', 'execute')
       or not has_function_privilege('authenticated', 'public.switchboard_resend_run_link(text, text, jsonb, integer)', 'execute')
       or not has_function_privilege('authenticated', 'public.switchboard_issue_run_link(uuid, uuid, boolean)', 'execute') then
      raise exception 'smoke check: a grant is wrong';
    end if;
    raise exception 'resend_link_smoke_undo';
  exception when others then
    if sqlerrm <> 'resend_link_smoke_undo' then raise; end if;
  end;
  raise notice 'resend_link smoke check passed; everything undone.';
end;
$$;

-- ============================================================================
-- Result: must say CONFORMANT. Then run supabase/tests/sb3_runpages-w4p/7_resend_link_test.sql with --test.
-- ============================================================================
select public.platform_check_conformance() as conformance;
