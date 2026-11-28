-- 260 (numbered at s38c by claims.cmd number-migration), sb3_pages-h6v s38c: the database side of s38 (O25, O26).
-- Schema change: three functions replaced, and claude_reader's column grants on switchboard_run_requests applied
-- again; no table, column or data changes.
-- Spec: docs/technical-spec-sb3_pages-h6v.md 17.13 items 0 to 2, and 17.14.
-- Each replaced body is 259's, the live one (md5 of prosrc checked against live on 2026-11-28, s38c: queue e9327477,
-- correct 8d964aea, preview 97ee0731), changed only for:
--   0. switchboard_queue_run_request: a data operation's comparison with its pre-check leaves out operation.days_left
--      (an undelete's days before the recycle bin is emptied, which drops each day) and a delete's knock-on counts
--      (counts.children, links_blanked, links_blocking), which the pre-check reads and the run reports as
--      result.reads. Everything else is compared as before.
--   1. switchboard_run_preview: run carries reads when the newest run's result.reads is an object, and no reads key
--      otherwise, as it does for kept_test_records.
--   2. switchboard_correct_run_request: a wording correction may change undo.cannot_undo (the sentences the undo can't
--      put back), on a pre-check, data operation or correction page only. When it changes them, the new value is a list
--      of one or more non-blank sentences, or left out on any operation but a delete. Nothing else it couldn't
--      change before.
--   3. claude_reader (spec 17.14, answer 3): platform.apply_reader_access on switchboard_run_requests again, so
--      get_sql_read can read the columns added since it was registered (outcome, outcome_run_id,
--      outcome_recorded_at, pretend, kept_test_records, test_run_ids), with a check that the read settings'
--      columns, and only those, are readable.
-- Tables as before. Queue: reads switchboard_run_requests, switchboard_run_links and switchboard_actions, writes
-- switchboard_run_requests and switchboard_run_samples. Preview: reads switchboard_run_links, switchboard_run_requests,
-- switchboard_actions, switchboard_runs, switchboard_run_samples and switchboard_code_reviews, and deletes an expired
-- sample. Correct: reads and writes switchboard_run_requests, switchboard_run_links, switchboard_actions,
-- switchboard_runs and switchboard_code_reviews.
-- Grants as before: all three to authenticated only; none to public or anon (revoked again below).
-- Ends with a smoke check (section 5) that calls each changed function past every changed line and undoes
-- everything, then the conformance check. Then supabase/tests/sb3_pages-h6v/11_reads_cannot_undo_test.sql runs with --test.

-- ============================================================================
-- 1. switchboard_queue_run_request: 259's, with days_left and the knock-on counts left out of the pre-check comparison.
-- ============================================================================
create or replace function public.switchboard_queue_run_request(p_request jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user   uuid := auth.uid();
  v_page   text := p_request->>'page';
  v_code   text := p_request->>'project_code';
  v_sim    boolean;
  v_pretend boolean;
  v_total  jsonb;
  v_id     uuid;
  v_pre_id uuid;
  v_pre    public.switchboard_run_requests;
  v_undone public.switchboard_run_requests;
  v_broke  public.switchboard_run_requests;
  v_why    text[] := '{}';
  v_diff   text[] := '{}';
  v_copied jsonb := '[]'::jsonb;
  v_used   uuid;
  v_op_n   jsonb;
  v_op_p   jsonb;
  v_sel_n  jsonb;
  v_sel_p  jsonb;
  v_cnt_n  jsonb;
  v_cnt_p  jsonb;
  v_moved  integer := 0;
  v_key    text;
  v_codes  text[];
  v_tp     public.switchboard_run_requests;
  v_sum    bigint;
  v_n_open integer;
  v_ids    uuid[];
  v_sbok   boolean;
  v_other  uuid;
begin
  if v_user is null then
    raise exception 'switchboard_queue_run_request: no signed-in user.' using errcode = '28000';
  end if;
  if jsonb_typeof(p_request) is distinct from 'object' then
    raise exception 'switchboard_queue_run_request: the request must be a JSON object. No link was issued.' using errcode = '23514';
  end if;
  if v_page is null or v_page not in ('precheck', 'dataop', 'undo', 'correction', 'check', 'delete_test_data') then
    raise exception 'switchboard_queue_run_request: add page: one of precheck, dataop, undo, correction, check, delete_test_data.' using errcode = '23514';
  end if;
  if v_page = 'correction' then
    raise exception 'switchboard_queue_run_request: a correction is made with switchboard_correct_run_request on the request it corrects.' using errcode = '23514';
  end if;
  if v_code is null or v_code !~ '^[a-z0-9_-]{1,40}$' then
    raise exception 'switchboard_queue_run_request: add project_code.' using errcode = '23514';
  end if;
  if coalesce(btrim(p_request->'problem'->>'label'), '') = '' or coalesce(btrim(p_request->'problem'->>'sentence'), '') = '' then
    raise exception 'switchboard_queue_run_request: add the problem: its label (P1, P1a) and the problem in diagnosis''s words, then queue again. No link was issued.' using errcode = '23514';
  end if;
  if coalesce(btrim(p_request->>'side_effects'), '') = '' then
    raise exception 'switchboard_queue_run_request: add side_effects: the side effects in diagnosis''s words, then queue again. No link was issued.' using errcode = '23514';
  end if;
  if coalesce(btrim(p_request->>'headline'), '') = '' then
    raise exception 'switchboard_queue_run_request: add the headline.' using errcode = '23514';
  end if;
  if jsonb_typeof(p_request->'steps') is distinct from 'array' or jsonb_array_length(p_request->'steps') = 0 then
    raise exception 'switchboard_queue_run_request: add steps: the step codes this run will take.' using errcode = '23514';
  end if;
  if p_request ? 'sample' then
    raise exception 'switchboard_queue_run_request: leave the sample out: the pre-check stores it (switchboard_store_run_sample), never the request.' using errcode = '23514';
  end if;
  -- The chat never supplies evidence: only a pre-check's result does (switchboard_record_run_evidence), or a copy of a
  -- pre-check request's checks made here, from the database.
  if p_request ? 'evidence' then
    raise exception 'switchboard_queue_run_request: leave evidence out: only the pre-check''s result records passed checks; name the pre-check with pre_check_request_id.' using errcode = '23514';
  end if;
  -- 252: nor the steps and phases a correction keeps: only switchboard_correct_run_request sets them, from the row.
  foreach v_key in array array['base_steps', 'base_phases'] loop
    if p_request ? v_key then
      raise exception 'switchboard_queue_run_request: leave % out: only a correction keeps the request''s own steps and phases, from the database. No link was issued.', v_key
        using errcode = '23514';
    end if;
  end loop;
  if p_request ? 'simulation' and jsonb_typeof(p_request->'simulation') is distinct from 'boolean' then
    raise exception 'switchboard_queue_run_request: simulation must be true or false.' using errcode = '23514';
  end if;
  v_sim := coalesce((p_request->>'simulation')::boolean, false);
  -- s26: pretend, a simulation whose run the helper makes up (spec 15.2). Never without simulation. s26b: its shape is
  -- {scenario: "<name>"}, a name only, never a path (the data runs thread's).
  -- The case guards the key removal, which fails on a scalar; coalesce makes a missing scenario a refusal.
  -- s27e: the lookup is parenthesised, since `-` binds tighter than `->`.
  if p_request ? 'pretend'
     and not coalesce(case when jsonb_typeof(p_request->'pretend') = 'object'
                           then ((p_request->'pretend') - 'scenario'::text) = '{}'::jsonb
                                and jsonb_typeof(p_request->'pretend'->'scenario') = 'string'
                                and p_request->'pretend'->>'scenario' ~ '^[a-z0-9_-]{1,40}$'
                           else false end, false) then
    raise exception 'switchboard_queue_run_request: pretend must be {"scenario": "<name>"}, the name 1 to 40 lower-case letters, digits, hyphens or underscores, and nothing else. No link was issued.' using errcode = '23514';
  end if;
  v_pretend := p_request ? 'pretend';
  if v_pretend and not v_sim then
    raise exception 'switchboard_queue_run_request: pretend needs simulation true: a pretend run is a simulation whose data the helper makes up. No link was issued.' using errcode = '23514';
  end if;
  -- s35 (O18, 17.1): keep_test_records, the value true only, on a pre-check with a rehearsal sandbox; its rehearsal
  -- ends with keep_test, never delete_test. keep_test without it is refused on any page. The step codes are read
  -- with ->>, which gives null for a step that is not an object, so a malformed step never errors here.
  -- (cold review) Nulls are removed, so a malformed step can't make the tests below null and skip a refusal.
  select array_remove(coalesce(array_agg(s->>'code'), '{}'), null) into v_codes from jsonb_array_elements(p_request->'steps') s;
  if p_request ? 'keep_test_records' then
    if v_page <> 'precheck' then
      raise exception 'switchboard_queue_run_request: only a pre-check keeps its TEST records (keep_test_records). No link was issued.' using errcode = '23514';
    end if;
    if (p_request->'keep_test_records') is distinct from 'true'::jsonb then
      raise exception 'switchboard_queue_run_request: keep_test_records is true, or left out. No link was issued.' using errcode = '23514';
    end if;
    if not exists (select 1 from jsonb_array_elements(case when jsonb_typeof(p_request->'orgs') = 'array' then p_request->'orgs' else '[]'::jsonb end) o
                    where jsonb_typeof(o) = 'object' and (o->>'role') = 'rehearsal' and (o->>'org_type') = 'sandbox'
                      and coalesce(btrim(o->>'alias'), '') <> ''
                      -- (cold review) Never one of the request's other orgs under another name, as 252's rule for a
                      -- correction: a delete page later trusts this alias as a sandbox.
                      and not exists (select 1 from jsonb_array_elements(p_request->'orgs') q
                                       where q is distinct from o and (q->>'alias') = (o->>'alias'))) then
      raise exception 'switchboard_queue_run_request: keep_test_records needs the rehearsal sandbox (an org with role rehearsal, org_type sandbox): the TEST records are kept there. No link was issued.' using errcode = '23514';
    end if;
    if 'delete_test' = any(v_codes) or not ('keep_test' = any(v_codes)) then
      raise exception 'switchboard_queue_run_request: a pre-check that keeps its TEST records lists keep_test, not delete_test. No link was issued.' using errcode = '23514';
    end if;
  elsif 'keep_test' = any(v_codes) then
    raise exception 'switchboard_queue_run_request: keep_test needs keep_test_records true; otherwise the rehearsal lists delete_test. No link was issued.' using errcode = '23514';
  end if;
  -- s35 (O24): a delete page counts only what the pre-check kept (counts.expected); queue's total reads total first.
  if v_page = 'delete_test_data' and coalesce((p_request->'counts') ? 'total', false) then
    raise exception 'switchboard_queue_run_request: leave counts.total out: a delete page counts only what the pre-check kept (counts.expected). No link was issued.' using errcode = '23514';
  end if;
  v_total := case when v_page = 'undo' then coalesce(p_request->'counts'->'undo_up_to', p_request->'counts'->'expected')
                  else coalesce(p_request->'counts'->'total', p_request->'counts'->'expected') end;
  if v_page in ('dataop', 'undo', 'delete_test_data') and (jsonb_typeof(v_total) is distinct from 'number' or v_total::text !~ '^[0-9]{1,9}$') then
    raise exception 'switchboard_queue_run_request: add counts.total (or expected; undo_up_to on an undo): the count the run writes.' using errcode = '23514';
  end if;
  -- s27 (O5): an undo may name the data operation it undoes, undo_of.request_id: the caller's own data operation
  -- request in the same project, as pre_check_request_id is checked. Without it, undo_of queues as before.
  if jsonb_typeof(p_request->'undo_of') = 'object' and p_request->'undo_of' ? 'request_id' then
    if v_page <> 'undo' then
      raise exception 'switchboard_queue_run_request: only an undo names the data operation it undoes (undo_of.request_id). No link was issued.' using errcode = '23514';
    end if;
    if jsonb_typeof(p_request->'undo_of'->'request_id') is distinct from 'string'
       or p_request->'undo_of'->>'request_id' !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception 'switchboard_queue_run_request: undo_of.request_id must be the data operation request''s id (a lower-case uuid). No link was issued.' using errcode = '23514';
    end if;
    -- Same user: another user's request is not found.
    select * into v_undone from public.switchboard_run_requests
     where id = (p_request->'undo_of'->>'request_id')::uuid and user_id = v_user;
    if not found then
      raise exception 'switchboard_queue_run_request: no such data operation request (%) for undo_of.request_id. No link was issued.', p_request->'undo_of'->>'request_id'
        using errcode = 'P0002';
    end if;
    if v_undone.base_page <> 'dataop' then
      raise exception 'switchboard_queue_run_request: request % is not a data operation (it is a %); undo_of.request_id names the data operation this undoes. No link was issued.', v_undone.id, v_undone.base_page
        using errcode = '23514';
    end if;
    if v_undone.project_code <> v_code then
      raise exception 'switchboard_queue_run_request: the data operation is for project %, not %; an undo undoes a data operation in its own project. No link was issued.', v_undone.project_code, v_code
        using errcode = '23514';
    end if;
    -- As 15.6a proposed and the data runs thread confirmed: simulation and pretend match, as for a pre-check.
    if v_undone.simulation <> v_sim then
      raise exception 'switchboard_queue_run_request: a simulation and a real request never undo each other; the undo and its data operation must both be simulations, or neither. No link was issued.' using errcode = '23514';
    end if;
    if v_undone.pretend <> v_pretend then
      raise exception 'switchboard_queue_run_request: a pretend request and a plain simulation never undo each other; the undo and its data operation must both have pretend, or neither. No link was issued.' using errcode = '23514';
    end if;
  end if;
  -- s31 (O23): a check page may name the data operation that was interrupted, interrupted.request_id: the caller's own
  -- data operation request in the same project, agreeing on simulation and pretend, as undo_of.request_id is checked;
  -- and the check page's operation is that data operation's (object and kind, and field when it has one: an insert,
  -- delete or undelete has none). Without it, interrupted queues as before.
  if jsonb_typeof(p_request->'interrupted') = 'object' and p_request->'interrupted' ? 'request_id' then
    if v_page <> 'check' then
      raise exception 'switchboard_queue_run_request: only a check names the data operation that was interrupted (interrupted.request_id). No link was issued.' using errcode = '23514';
    end if;
    if jsonb_typeof(p_request->'interrupted'->'request_id') is distinct from 'string'
       or p_request->'interrupted'->>'request_id' !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception 'switchboard_queue_run_request: interrupted.request_id must be the interrupted data operation request''s id (a lower-case uuid). No link was issued.' using errcode = '23514';
    end if;
    -- Same user: another user's request is not found.
    select * into v_broke from public.switchboard_run_requests
     where id = (p_request->'interrupted'->>'request_id')::uuid and user_id = v_user;
    if not found then
      raise exception 'switchboard_queue_run_request: no such data operation request (%) for interrupted.request_id. No link was issued.', p_request->'interrupted'->>'request_id'
        using errcode = 'P0002';
    end if;
    if v_broke.base_page <> 'dataop' then
      raise exception 'switchboard_queue_run_request: request % is not a data operation (it is a %); interrupted.request_id names the data operation that was interrupted. No link was issued.', v_broke.id, v_broke.base_page
        using errcode = '23514';
    end if;
    if v_broke.project_code <> v_code then
      raise exception 'switchboard_queue_run_request: the data operation is for project %, not %; a check looks at a data operation in its own project. No link was issued.', v_broke.project_code, v_code
        using errcode = '23514';
    end if;
    if v_broke.simulation <> v_sim then
      raise exception 'switchboard_queue_run_request: a simulation and a real request never check each other; the check and its data operation must both be simulations, or neither. No link was issued.' using errcode = '23514';
    end if;
    if v_broke.pretend <> v_pretend then
      raise exception 'switchboard_queue_run_request: a pretend request and a plain simulation never check each other; the check and its data operation must both have pretend, or neither. No link was issued.' using errcode = '23514';
    end if;
    if jsonb_typeof(p_request->'operation') is distinct from 'object' then
      raise exception 'switchboard_queue_run_request: add operation: the interrupted data operation''s object and kind, and its field when it has one. No link was issued.' using errcode = '23514';
    end if;
    if (p_request->'operation'->'object') is distinct from (v_broke.request->'operation'->'object') then
      v_diff := v_diff || format('object: the check has %s, the data operation %s',
                                 coalesce(p_request->'operation'->>'object', '(none)'), coalesce(v_broke.request->'operation'->>'object', '(none)'));
    end if;
    if (p_request->'operation'->'kind') is distinct from (v_broke.request->'operation'->'kind') then
      v_diff := v_diff || format('kind: the check has %s, the data operation %s',
                                 coalesce(p_request->'operation'->>'kind', '(none)'), coalesce(v_broke.request->'operation'->>'kind', '(none)'));
    end if;
    if jsonb_typeof(v_broke.request->'operation'->'field') = 'string'
       and (p_request->'operation'->'field') is distinct from (v_broke.request->'operation'->'field') then
      v_diff := v_diff || format('field: the check has %s, the data operation %s',
                                 coalesce(p_request->'operation'->>'field', '(none)'), v_broke.request->'operation'->>'field');
    end if;
    if cardinality(v_diff) > 0 then
      raise exception 'switchboard_queue_run_request: the check''s operation is not the interrupted data operation''s (%). No link was issued.', array_to_string(v_diff, '; ')
        using errcode = '23514';
    end if;
  end if;
  -- s35 (O24, 17.2, 17.7): a delete page names the pre-check whose kept TEST records it deletes, test_data_of
  -- {request_id, run_tag}: the caller's own pre-check in the same project, agreeing on simulation and pretend, as
  -- undo_of.request_id is checked. Its count and sandbox are the database's, never the chat's: counts.expected must be
  -- every kept set not yet deleted, summed, and each set's sandbox its one org, a sandbox with role target. The run
  -- ids of those sets are kept in test_run_ids. A second delete page for the same pre-check waits while one runs.
  if p_request ? 'test_data_of' and v_page <> 'delete_test_data' then
    raise exception 'switchboard_queue_run_request: only a delete page names the pre-check whose TEST records it deletes (test_data_of). No link was issued.' using errcode = '23514';
  end if;
  if v_page = 'delete_test_data' then
    if (case when jsonb_typeof(p_request->'orgs') = 'array' then jsonb_array_length(p_request->'orgs') else 0 end) <> 1
       or jsonb_typeof(p_request->'orgs'->0) is distinct from 'object'
       or (p_request->'orgs'->0->>'org_type') is distinct from 'sandbox'
       or (p_request->'orgs'->0->>'role') is distinct from 'target'
       or coalesce(btrim(p_request->'orgs'->0->>'alias'), '') = '' then
      raise exception 'switchboard_queue_run_request: a delete page runs on one sandbox only: one org, org_type sandbox, role target. No link was issued.' using errcode = '23514';
    end if;
    if (p_request->'operation'->>'kind') is distinct from 'delete' then
      raise exception 'switchboard_queue_run_request: a delete page''s operation kind is delete. No link was issued.' using errcode = '23514';
    end if;
    if jsonb_typeof(p_request->'test_data_of') is distinct from 'object'
       or jsonb_typeof(p_request->'test_data_of'->'request_id') is distinct from 'string'
       or (p_request->'test_data_of'->>'request_id') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       or jsonb_typeof(p_request->'test_data_of'->'run_tag') is distinct from 'string'
       or coalesce(btrim(p_request->'test_data_of'->>'run_tag'), '') = '' then
      raise exception 'switchboard_queue_run_request: add test_data_of: {request_id, run_tag}, the pre-check whose kept TEST records this deletes, its id a lower-case uuid. No link was issued.' using errcode = '23514';
    end if;
    -- Same user: another user's request is not found. Locked, so no kept set is added while this one is counted.
    select * into v_tp from public.switchboard_run_requests
     where id = (p_request->'test_data_of'->>'request_id')::uuid and user_id = v_user for update;
    if not found then
      raise exception 'switchboard_queue_run_request: no such pre-check request (%) for test_data_of.request_id. No link was issued.', p_request->'test_data_of'->>'request_id'
        using errcode = 'P0002';
    end if;
    if v_tp.base_page <> 'precheck' then
      raise exception 'switchboard_queue_run_request: request % is not a pre-check (it is a %); test_data_of.request_id names the pre-check whose TEST records this deletes. No link was issued.', v_tp.id, v_tp.base_page
        using errcode = '23514';
    end if;
    if v_tp.project_code <> v_code then
      raise exception 'switchboard_queue_run_request: the pre-check is for project %, not %; a delete page cleans up after a pre-check in its own project. No link was issued.', v_tp.project_code, v_code
        using errcode = '23514';
    end if;
    if v_tp.simulation <> v_sim then
      raise exception 'switchboard_queue_run_request: a simulation and a real request never clean up after each other; the delete page and its pre-check must both be simulations, or neither. No link was issued.' using errcode = '23514';
    end if;
    if v_tp.pretend <> v_pretend then
      raise exception 'switchboard_queue_run_request: a pretend request and a plain simulation never clean up after each other; the delete page and its pre-check must both have pretend, or neither. No link was issued.' using errcode = '23514';
    end if;
    if (p_request->'test_data_of'->>'run_tag') is distinct from (v_tp.request->>'run_tag') then
      raise exception 'switchboard_queue_run_request: test_data_of.run_tag (%) is not the pre-check''s run tag (%). No link was issued.', p_request->'test_data_of'->>'run_tag', coalesce(v_tp.request->>'run_tag', 'none')
        using errcode = '23514';
    end if;
    -- 17.7 (answer 3): every kept set not yet deleted, whatever run tag it was kept under.
    select count(*), coalesce(sum((e->>'count')::bigint), 0)::bigint,
           coalesce(array_agg((e->>'run_id')::uuid order by (e->>'run_id')::uuid), '{}'::uuid[]),
           coalesce(bool_and(coalesce((e->>'sandbox') = (p_request->'orgs'->0->>'alias'), false)), true)
      into v_n_open, v_sum, v_ids, v_sbok
      from jsonb_array_elements(case when jsonb_typeof(v_tp.kept_test_records) = 'array' then v_tp.kept_test_records else '[]'::jsonb end) e
     where (e->>'deleted_by') is null;
    if v_n_open = 0 then
      raise exception 'switchboard_queue_run_request: the pre-check has no kept TEST records left to delete. No link was issued.' using errcode = '23514';
    end if;
    if v_total::text::bigint <> v_sum then
      raise exception 'switchboard_queue_run_request: counts.expected (%) is not the TEST records the pre-check kept and has not deleted (%, in % sets). No link was issued.', v_total, v_sum, v_n_open
        using errcode = '23514';
    end if;
    if not v_sbok then
      raise exception 'switchboard_queue_run_request: the TEST records were kept in another sandbox than this page''s org (%). No link was issued.', p_request->'orgs'->0->>'alias'
        using errcode = '23514';
    end if;
    select r.id into v_other
      from public.switchboard_run_requests r
      join public.switchboard_run_links l on l.request_id = r.id
      join public.switchboard_actions a on a.id = l.action_id
     where r.user_id = v_user and r.base_page = 'delete_test_data'
       and (r.request->'test_data_of'->>'request_id') = v_tp.id::text
       and a.status = 'consumed' and (a.picked_up_at is not null or a.created_at >= now() - interval '15 minutes')
     limit 1;
    if v_other is not null then
      raise exception 'switchboard_queue_run_request: another delete page (request %) is deleting this pre-check''s TEST records now; queue again once it ends. No link was issued.', v_other
        using errcode = '23514';
    end if;
  end if;

  -- s12b: a data operation names the pre-check whose checks passed; its checks in use are copied with their times.
  if p_request ? 'pre_check_request_id' then
    if v_page <> 'dataop' then
      raise exception 'switchboard_queue_run_request: only a data operation names its pre-check (pre_check_request_id). No link was issued.' using errcode = '23514';
    end if;
    if jsonb_typeof(p_request->'pre_check_request_id') is distinct from 'string'
       or p_request->>'pre_check_request_id' !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception 'switchboard_queue_run_request: pre_check_request_id must be the pre-check request''s id (a lower-case uuid). No link was issued.' using errcode = '23514';
    end if;
    v_pre_id := (p_request->>'pre_check_request_id')::uuid;
    -- Same user: another user's request is not found. Locked, so it isn't corrected while its checks are copied.
    select * into v_pre from public.switchboard_run_requests where id = v_pre_id and user_id = v_user for update;
    if not found then
      raise exception 'switchboard_queue_run_request: no such pre-check request (%). No link was issued.', v_pre_id using errcode = 'P0002';
    end if;
    if v_pre.base_page <> 'precheck' or v_pre.page <> 'precheck' then
      raise exception 'switchboard_queue_run_request: request % is not a Pre-check and Rehearsal request on its pre-check page (it is %); name the pre-check whose checks passed. No link was issued.', v_pre_id, v_pre.page
        using errcode = '23514';
    end if;
    if v_pre.project_code <> v_code then
      raise exception 'switchboard_queue_run_request: the pre-check is for project %, not %; checks are copied only within one project. No link was issued.', v_pre.project_code, v_code
        using errcode = '23514';
    end if;
    if v_pre.simulation <> v_sim then
      raise exception 'switchboard_queue_run_request: a simulation and a real request never share checks. No link was issued.' using errcode = '23514';
    end if;
    -- s26: nor a pretend request and a plain simulation (pretend implies simulation, so both are simulations here).
    -- s26b: both have pretend or neither does; the scenario names may differ.
    if v_pre.pretend <> v_pretend then
      raise exception 'switchboard_queue_run_request: a pretend request and a plain simulation never share checks; the pre-check and the data operation must both have pretend, or neither. No link was issued.' using errcode = '23514';
    end if;
    -- What the pre-check checked must be what the write does (the correction table: an edit that reruns a check
    -- changes something the pre-check checked; wording, side effects and what diagnosis allows may differ). Each side
    -- is normalised first: a key set to null is a key left out, and a part that isn't an object (array) is empty.
    v_op_n  := case when jsonb_typeof(p_request->'operation') = 'object' then jsonb_strip_nulls(p_request->'operation') else '{}'::jsonb end;
    v_op_p  := case when jsonb_typeof(v_pre.request->'operation') = 'object' then jsonb_strip_nulls(v_pre.request->'operation') else '{}'::jsonb end;
    v_sel_n := case when jsonb_typeof(p_request->'selected_by') = 'object' then jsonb_strip_nulls(p_request->'selected_by') else '{}'::jsonb end;
    v_sel_p := case when jsonb_typeof(v_pre.request->'selected_by') = 'object' then jsonb_strip_nulls(v_pre.request->'selected_by') else '{}'::jsonb end;
    v_cnt_n := case when jsonb_typeof(p_request->'counts') = 'object' then jsonb_strip_nulls(p_request->'counts') else '{}'::jsonb end;
    v_cnt_p := case when jsonb_typeof(v_pre.request->'counts') = 'object' then jsonb_strip_nulls(v_pre.request->'counts') else '{}'::jsonb end;
    if v_op_n->'object' is distinct from v_op_p->'object' then
      v_why := v_why || 'the object'::text;
    end if;
    if v_op_n->'kind' is distinct from v_op_p->'kind' then
      v_why := v_why || 'the operation'::text;
    end if;
    if (v_sel_n - array['sandbox_text', 'not_rehearsed']) is distinct from (v_sel_p - array['sandbox_text', 'not_rehearsed']) then
      v_why := v_why || 'the records or filter'::text;
    end if;
    -- The count the write approves is the count the pre-check counted (its total, else its expected), and every other
    -- count it showed (update, create) is the same. 260 (17.13 item 0): a delete's knock-on counts (children,
    -- links_blanked, links_blocking) are what the pre-check reads, and its run reports them as result.reads, so they
    -- may differ.
    if coalesce(v_cnt_p->'total', v_cnt_p->'expected') is null
       or v_total is distinct from coalesce(v_cnt_p->'total', v_cnt_p->'expected')
       or (v_cnt_p ? 'expected' and v_cnt_n->'expected' is distinct from v_cnt_p->'expected')
       or (v_cnt_n - array['total', 'expected', 'skipped', 'undo_up_to', 'children', 'links_blanked', 'links_blocking'])
       is distinct from (v_cnt_p - array['total', 'expected', 'skipped', 'undo_up_to', 'children', 'links_blanked', 'links_blocking']) then
      v_why := v_why || 'the count'::text;
    end if;
    if v_op_n->'field' is distinct from v_op_p->'field' then
      v_why := v_why || 'the field'::text;
    end if;
    if v_op_n->'value' is distinct from v_op_p->'value' then
      v_why := v_why || 'the value'::text;
    end if;
    if v_op_n->'file' is distinct from v_op_p->'file' then
      v_why := v_why || 'the file'::text;
    end if;
    -- 260 (17.13 item 0): an undelete's days_left drops each day, so the pre-check's estimate may differ from the write's.
    if (v_op_n - array['kind', 'object', 'field', 'value', 'file', 'days_left'])
       is distinct from (v_op_p - array['kind', 'object', 'field', 'value', 'file', 'days_left']) then
      v_why := v_why || 'the operation''s other details (external id, steps)'::text;
    end if;
    if v_sel_n->'sandbox_text' is distinct from v_sel_p->'sandbox_text' then
      v_why := v_why || 'the sandbox filter'::text;
    end if;
    if (case when jsonb_typeof(p_request->'code') = 'object' then p_request->'code'->'commit' end)
       is distinct from (case when jsonb_typeof(v_pre.request->'code') = 'object' then v_pre.request->'code'->'commit' end) then
      v_why := v_why || 'the code'::text;
    end if;
    if (select coalesce(jsonb_agg(o->'alias' order by o->>'alias'), '[]'::jsonb)
          from jsonb_array_elements(case when jsonb_typeof(p_request->'orgs') = 'array' then p_request->'orgs' else '[]'::jsonb end) o
         where jsonb_typeof(o) = 'object' and o->>'role' = 'target')
       is distinct from
       (select coalesce(jsonb_agg(o->'alias' order by o->>'alias'), '[]'::jsonb)
          from jsonb_array_elements(case when jsonb_typeof(v_pre.request->'orgs') = 'array' then v_pre.request->'orgs' else '[]'::jsonb end) o
         where jsonb_typeof(o) = 'object' and o->>'role' = 'target') then
      v_why := v_why || 'the target org'::text;
    end if;
    if cardinality(v_why) > 0 then
      raise exception 'switchboard_queue_run_request: the data operation differs from what its pre-check checked: %. Queue it as the pre-check checked it, or run a new pre-check. No link was issued.', array_to_string(v_why, ', ')
        using errcode = '23514';
    end if;
    -- One pre-check backs one approved write (switchboard_consume_run_link checks it again at the click).
    select r.id into v_used from public.switchboard_run_requests r
     where r.user_id = v_user and r.evidence @> jsonb_build_array(jsonb_build_object('copied_from', v_pre_id::text))
       and exists (select 1 from public.switchboard_run_links l where l.request_id = r.id and l.review_id is null and l.used_at is not null)
     limit 1;
    if v_used is not null then
      raise exception 'switchboard_queue_run_request: this pre-check''s checks already backed an approved data operation (request %); run a new pre-check. No link was issued.', v_used
        using errcode = '23514';
    end if;
    -- The checks in use, each with the time it first passed: nothing resets on the copy.
    select coalesce(jsonb_agg(e || jsonb_build_object('copied_from', v_pre_id::text)), '[]'::jsonb) into v_copied
      from jsonb_array_elements(v_pre.evidence) e
     where e ? 'passed_at' and coalesce((e->>'voided')::boolean, false) = false;
    if jsonb_array_length(v_copied) = 0 then
      raise exception 'switchboard_queue_run_request: the pre-check has no passed checks yet; queue the data operation once its result is in. No link was issued.' using errcode = '23514';
    end if;
    -- s31 (item b, 15.3): the write needs a rehearsal in use. A pre-check that failed at the rehearsal keeps its passed
    -- production checks with its rehearsal voided, so it backs no data operation until a rehearsal passes.
    if not exists (select 1 from jsonb_array_elements(v_copied) e where e->>'check' = 'rehearsal') then
      raise exception 'switchboard_queue_run_request: the pre-check has no rehearsal in use (it failed at the rehearsal, or a correction voided it); queue the data operation once a rehearsal passes. No link was issued.'
        using errcode = '23514';
    end if;
  end if;

  -- s26b: request.pretend stays in the stored request (and so in the fingerprint); the column says whether it is there.
  -- s35: a delete page keeps the run ids it deletes (test_run_ids), taken above from the database.
  insert into public.switchboard_run_requests (user_id, project_code, page, base_page, simulation, pretend, request, evidence, total_count, test_run_ids)
  values (v_user, v_code, v_page, v_page, v_sim, v_pretend,
          p_request - array['id', 'version', 'corrected_at', 'evidence', 'simulation'],
          v_copied,
          case when jsonb_typeof(v_total) = 'number' and v_total::text ~ '^[0-9]{1,9}$' then v_total::text::integer end,
          case when v_page = 'delete_test_data' then v_ids end)
  returning id into v_id;
  -- s12c: the sample moves with the checks (same expires_at), so the write's page shows it and the runner drops it
  -- from the write's own request at its final status. No sample on the pre-check: nothing moves.
  if v_pre_id is not null then
    update public.switchboard_run_samples set request_id = v_id where request_id = v_pre_id;
    get diagnostics v_moved = row_count;
  end if;
  return jsonb_build_object('request_id', v_id, 'version', 1, 'copied_checks', jsonb_array_length(v_copied),
                            'moved_sample', v_moved = 1);
end;
$$;
comment on function public.switchboard_queue_run_request(jsonb) is
  'Switchboard 3: queue a run request (spec 4.1) for the signed-in caller. Refuses, before any link, a request without page, project_code, the problem label and sentence, side_effects, headline or steps; one with a sample, evidence, base_steps or base_phases (252: only a correction keeps those); a correction (use switchboard_correct_run_request); and a data operation, undo or delete page without its count. A simulation (Q7) is accepted and flagged. Pretend (s26, s26b) is request.pretend = {scenario: "<name>"} (1 to 40 of a-z, 0-9, hyphen, underscore; nothing else), only with simulation; it is kept in the stored request and sets the pretend column. A pre-check may keep its TEST records (s35, O18): keep_test_records true only, with a rehearsal sandbox org, its steps listing keep_test and not delete_test; keep_test without it is refused on any page. An undo may name the data operation it undoes (undo_of.request_id, s27): a lower-case uuid naming the caller''s own request whose base page is dataop, in the same project, agreeing on simulation and on pretend; refused on any other page, and otherwise refused naming what is wrong. A check may name the data operation that was interrupted (interrupted.request_id, s31): checked as undo_of.request_id is, and the check''s operation object and kind, and field when the data operation has one, must be that data operation''s; refused on any other page, and with no operation. A delete page (s35, O24, page delete_test_data) runs on one org, a sandbox with role target, kind delete, and names its pre-check in test_data_of {request_id, run_tag}: the caller''s own pre-check request, same project, simulation and pretend matching, run tag its own; counts.expected (no counts.total) must be every kept set not yet deleted, summed, each kept in that sandbox; refused while another delete page for the same pre-check is approved and unfinished; the sets'' run ids are kept in test_run_ids; test_data_of on any other page is refused. A data operation may name its pre-check (pre_check_request_id, s12b): the caller''s own Pre-check and Rehearsal request in the same project, on its pre-check page, with passed checks including a rehearsal in use (s31), agreeing on simulation and on pretend (both or neither; scenario names may differ), whose object, operation, records or filter, count (the write''s count is the pre-check''s total, else expected; other counts equal but, from 260, a delete''s knock-on counts children, links_blanked and links_blocking), field, value, file, other operation details (from 260, not an undelete''s operation.days_left), sandbox filter, code commit and target org all match; its checks in use are copied with their original passed_at and copied_from, so the 24 hours count from the oldest; the pre-check''s sample row moves to the new request, expires_at unchanged (s12c). Refused, naming every mismatch, otherwise, and when that pre-check already backed an approved write. Returns {request_id, version, copied_checks, moved_sample}. Called by the queue_switchboard_run_request tool (B3).';
revoke all on function public.switchboard_queue_run_request(jsonb) from public, anon;
grant execute on function public.switchboard_queue_run_request(jsonb) to authenticated;

-- ============================================================================
-- 2. switchboard_run_preview: 259's, with the run's reads.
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
  select * into v_action from public.switchboard_actions
   where user_id = v_user and kind = 'sf_run' and payload->>'link_id' = v_link.id::text
   order by created_at desc, id desc limit 1;
  if v_action.id is not null then
    select * into v_run from public.switchboard_runs where action_id = v_action.id order by started_at desc limit 1;
  end if;
  -- Not started (4.5): failed as expired_not_picked_up, or still consumed, never picked up, over 15 minutes old.
  v_started := v_action.id is not null
    and not (coalesce(v_run.failure_reason = 'expired_not_picked_up', false)
             or (v_action.status = 'consumed' and v_action.picked_up_at is null and v_action.created_at < now() - interval '15 minutes'));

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
                               'voided_at', v_link.voided_at, 'void_reason', v_link.void_reason),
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
                     then jsonb_build_object('reads', v_run.result->'reads') else '{}'::jsonb end end,
    'sample', case when v_sample.id is null then null else v_sample.sample end,
    'review', case when v_review.id is null then null else
               v_review.review || jsonb_build_object('id', v_review.id, 'commit', v_review.commit, 'status', v_review.status,
                                                     'superseded_by', v_review.superseded_by, 'acknowledged', v_review.acks) end);
end;
$$;
comment on function public.switchboard_run_preview(text) is
  'Switchboard 3: what a run or review page shows for its token, read at page open and at a click. Returns {link_id, request (with id, page, version, corrected_at, evidence, simulation, rerun_at, and from s35 kept_test_records when the request has kept sets), fingerprint, total_count (the request''s count, which switchboard_consume_run_link checks and the page sends with Approve; null when the request has none), outcome, outcome_run_id, outcome_recorded_at (254: the write''s outcome, null until recorded and on any link but the one whose approved run recorded it), link {version, current, used_at, rerun_at, voided_at, void_reason}, valid_until, expired (never for an undo), run (the newest sf_run for this link id: status, consumed_at, picked_up_at, finished_at, failure_reason, not_started, rerun, and from s21b ok and pass (result.ok and result.pass when booleans, null once the result is pruned) and summary (its first 500 characters), and from s35 kept_test_records when the result carries one, and from 260 reads when the result carries an object), sample, review}. Deletes the sample when it is past expires_at. Called by switchboard-run-pages with Alex''s JWT.';
revoke all on function public.switchboard_run_preview(text) from public, anon;
grant execute on function public.switchboard_run_preview(text) to authenticated;

-- ============================================================================
-- 3. switchboard_correct_run_request: 259's, with a wording edit's undo.cannot_undo.
-- ============================================================================
create or replace function public.switchboard_correct_run_request(p_request_id uuid, p_edit_kind text, p_request jsonb, p_changed jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user    uuid := auth.uid();
  v_row     public.switchboard_run_requests;
  v_reruns  text[];
  v_voided  integer := 0;
  v_links   integer := 0;
  v_total   jsonb;
  v_n       jsonb;
  v_o       jsonb;
  v_diff    text[];
  v_base    jsonb;
  v_wrote   uuid;
  v_keep    jsonb;
  v_codes   text[];
  v_cu      jsonb;
  v_cu_o    jsonb;
  -- Words only: what every kind may change (250's wording rule), what the database sets, (252) the base steps and
  -- phases the database keeps, (s26b) pretend, which the database keeps as stored (v_keep below), and (s27b, O2) the
  -- structured allows, which changes as diagnosis_allows does.
  c_words   constant text[] := array['headline', 'side_effects', 'problem', 'diagnosis_allows', 'allows', 'changed', 'page', 'id', 'version',
                                     'corrected_at', 'simulation', 'pretend', 'base_steps', 'base_phases'];
  -- What a correction run carries of its own, for a kind that reruns a check: its steps and phases, its run folder and
  -- hashes, what it keeps, its run tag, and the still-valid list.
  c_run     constant text[] := array['steps', 'phases', 'details', 'kept', 'run_tag', 'still_valid'];
  -- Keys the chat never sends: the database's own.
  c_set     constant text[] := array['id', 'version', 'corrected_at', 'evidence', 'simulation', 'pretend', 'base_steps', 'base_phases'];
begin
  if v_user is null then
    raise exception 'switchboard_correct_run_request: no signed-in user.' using errcode = '28000';
  end if;
  select * into v_row from public.switchboard_run_requests where id = p_request_id and user_id = v_user for update;
  if not found then
    raise exception 'switchboard_correct_run_request: no such request.' using errcode = 'P0002';
  end if;
  -- 254 (s17b, Alex's option A): once a write on a data operation or undo has started, or may still start, the request
  -- can't be corrected, whatever the kind; a further change is a new request through diagnosis, with its own pre-check.
  -- Started or may still start: a link's approved action (link.action_id, the write; a rerun never sets it) that was
  -- picked up, has a run other than one marked expired_not_picked_up, or is still consumed within its 15 minutes. A
  -- write that never started (failed as expired_not_picked_up, or consumed, unpicked and past 15 minutes) leaves the
  -- request correctable. Consume locks the request first, so an Approve and a correction never cross; a pickup locks
  -- only its action, so every approved action of the request is locked first and read after any pickup commits.
  -- s35: a delete page writes too.
  if v_row.base_page in ('dataop', 'undo', 'delete_test_data') then
    perform 1 from public.switchboard_actions a
     where a.id in (select l.action_id from public.switchboard_run_links l where l.request_id = v_row.id and l.action_id is not null)
       for update;
    select a.id into v_wrote
      from public.switchboard_run_links l
      join public.switchboard_actions a on a.id = l.action_id
     where l.request_id = v_row.id
       and (a.picked_up_at is not null
            or exists (select 1 from public.switchboard_runs r
                        where r.action_id = a.id and r.failure_reason is distinct from 'expired_not_picked_up')
            or (a.status = 'consumed' and a.created_at >= now() - interval '15 minutes'))
     order by a.created_at desc, a.id desc
     limit 1;
    if v_wrote is not null then
      raise exception 'switchboard_correct_run_request: a production write already ran on this request (action %); queue a new request through diagnosis. No link was issued.', v_wrote
        using errcode = '55000';
    end if;
  end if;
  -- The checks each edit runs again (runContract.js EDIT_RERUNS; Alex s7, s8b: a field reruns the backup and sample).
  v_reruns := case p_edit_kind
    when 'wording'        then array[]::text[]
    when 'allows'         then array[]::text[]
    when 'value'          then array['rehearsal']
    when 'file'           then array['rehearsal']
    when 'field'          then array['rehearsal', 'login', 'backup', 'sample']
    when 'records'        then array['count', 'backup', 'sample']
    when 'records_filter' then array['count', 'backup', 'sample', 'rehearsal']
    when 'sandbox_filter' then array['rehearsal']
    when 'code'           then array['rehearsal', 'code_review']
  end;
  if p_edit_kind in ('object', 'operation') then
    raise exception 'switchboard_correct_run_request: a change to the % needs a new request through diagnosis, not a correction. No link was issued.', p_edit_kind
      using errcode = '23514';
  end if;
  if v_reruns is null then
    raise exception 'switchboard_correct_run_request: unknown edit kind %.', coalesce(p_edit_kind, 'null') using errcode = '23514';
  end if;
  -- s31b (O23): a check page's operation is the interrupted data operation's, checked when the check was queued, and a
  -- check has nothing to rehearse; so a field or value edit, which would move it off that operation, is refused.
  if v_row.base_page = 'check' and p_edit_kind in ('field', 'value') then
    raise exception 'switchboard_correct_run_request: a check page''s operation must stay the interrupted data operation''s, so a % edit is refused; queue a new check instead. No link was issued.', p_edit_kind
      using errcode = '23514';
  end if;
  -- s35 (O24): a delete page's count, sets and sandbox are the database's, taken when it was queued, and it reruns no
  -- check; so only its wording (and what diagnosis allows) changes here. test_data_of never changes: the diff below
  -- refuses it, as every key outside c_words.
  if v_row.base_page = 'delete_test_data' and p_edit_kind not in ('wording', 'allows') then
    raise exception 'switchboard_correct_run_request: a delete page changes only its wording, so a % edit is refused; queue a new delete page instead. No link was issued.', p_edit_kind
      using errcode = '23514';
  end if;
  if jsonb_typeof(p_request) is distinct from 'object' or jsonb_typeof(p_changed) is distinct from 'object'
     or coalesce(btrim(p_changed->>'reason'), '') = ''
     or jsonb_typeof(p_changed->'items') is distinct from 'array' or jsonb_array_length(p_changed->'items') = 0 then
    raise exception 'switchboard_correct_run_request: the corrected request and changed {reason, items} are required.' using errcode = '23514';
  end if;
  if p_request ? 'sample' or p_request ? 'evidence' or coalesce(p_request->>'project_code', v_row.project_code) <> v_row.project_code then
    raise exception 'switchboard_correct_run_request: a correction keeps its project code and carries no sample or evidence.' using errcode = '23514';
  end if;
  -- s12c: the pre-check a data operation's checks were copied from never changes (null and left out are the same).
  if (jsonb_strip_nulls(p_request)->'pre_check_request_id') is distinct from (jsonb_strip_nulls(v_row.request)->'pre_check_request_id') then
    raise exception 'switchboard_correct_run_request: a correction never changes pre_check_request_id; a data operation on another pre-check is a new request. No link was issued.'
      using errcode = '23514';
  end if;
  -- Whatever kind is named, the object and the operation never change here: that is a new request through diagnosis.
  if (p_request->'operation'->>'kind') is distinct from (v_row.request->'operation'->>'kind')
     or (p_request->'operation'->>'object') is distinct from (v_row.request->'operation'->>'object') then
    raise exception 'switchboard_correct_run_request: the object or operation changed; that needs a new request through diagnosis, not a correction. No link was issued.'
      using errcode = '23514';
  end if;

  -- s12c: each kind changes only its own row of the table; everything else must be as it was. Both sides normalised
  -- (a key set to null is a key left out), then the kind's own fields are taken out of both.
  v_n := jsonb_strip_nulls(p_request) - c_words;
  v_o := jsonb_strip_nulls(v_row.request) - c_words;
  if cardinality(v_reruns) > 0 then
    v_n := v_n - c_run;
    v_o := v_o - c_run;
  end if;
  -- 252: a kind that reruns the rehearsal may add the rehearsal sandbox to a request that has none: exactly one org
  -- {alias, org_type sandbox, role rehearsal}, nothing else. Taken out of the new side, every other org must be as it was.
  if 'rehearsal' = any(v_reruns)
     and jsonb_typeof(v_n->'orgs') = 'array' and jsonb_typeof(v_o->'orgs') = 'array'
     and not exists (select 1 from jsonb_array_elements(v_o->'orgs') o where o->>'role' = 'rehearsal')
     and (select count(*) from jsonb_array_elements(v_n->'orgs') o where o->>'role' = 'rehearsal') = 1
     and exists (select 1 from jsonb_array_elements(v_n->'orgs') o
                  where jsonb_typeof(o) = 'object' and o->>'role' = 'rehearsal' and o->>'org_type' = 'sandbox'
                    and coalesce(btrim(o->>'alias'), '') <> '' and (o - array['alias', 'org_type', 'role']) = '{}'::jsonb
                    -- Never one of the request's own orgs under another role (the target's alias, say).
                    and not exists (select 1 from jsonb_array_elements(v_o->'orgs') p where p->>'alias' = o->>'alias')) then
    v_n := jsonb_set(v_n, '{orgs}',
             (select coalesce(jsonb_agg(t.o order by t.ord), '[]'::jsonb)
                from jsonb_array_elements(v_n->'orgs') with ordinality t(o, ord)
               where t.o->>'role' is distinct from 'rehearsal'));
  end if;
  if p_edit_kind = 'value' then
    v_n := v_n #- '{operation,value}'; v_o := v_o #- '{operation,value}';
  elsif p_edit_kind = 'file' then
    v_n := v_n #- '{operation,file}'; v_o := v_o #- '{operation,file}';
  elsif p_edit_kind = 'field' then
    -- The field, and the undo's words that name it.
    v_n := (v_n #- '{operation,field}') - 'undo'; v_o := (v_o #- '{operation,field}') - 'undo';
  elsif p_edit_kind = 'records' then
    -- The records (selected_by's text, not its kind or its sandbox filter), their counts, a multi-object run's step
    -- counts, and the undo's words that count them. Ids to a filter is records_filter (it reruns the rehearsal).
    v_n := (v_n - array['counts', 'undo']) #- '{operation,steps}' || jsonb_build_object('selected_by',
             (select coalesce(jsonb_object_agg(key, value), '{}'::jsonb)
                from jsonb_each(case when jsonb_typeof(v_n->'selected_by') = 'object' then v_n->'selected_by' else '{}'::jsonb end)
               where key in ('kind', 'sandbox_text', 'not_rehearsed')));
    v_o := (v_o - array['counts', 'undo']) #- '{operation,steps}' || jsonb_build_object('selected_by',
             (select coalesce(jsonb_object_agg(key, value), '{}'::jsonb)
                from jsonb_each(case when jsonb_typeof(v_o->'selected_by') = 'object' then v_o->'selected_by' else '{}'::jsonb end)
               where key in ('kind', 'sandbox_text', 'not_rehearsed')));
  elsif p_edit_kind = 'records_filter' then
    -- The records by filter (all of selected_by, its sandbox filter too: the rehearsal reruns), their counts, step
    -- counts and the undo's words.
    v_n := (v_n - array['counts', 'undo', 'selected_by']) #- '{operation,steps}';
    v_o := (v_o - array['counts', 'undo', 'selected_by']) #- '{operation,steps}';
  elsif p_edit_kind = 'sandbox_filter' then
    v_n := v_n #- '{selected_by,sandbox_text}' #- '{selected_by,not_rehearsed}';
    v_o := v_o #- '{selected_by,sandbox_text}' #- '{selected_by,not_rehearsed}';
  elsif p_edit_kind = 'code' then
    v_n := v_n - 'code'; v_o := v_o - 'code';
  end if;
  -- 260 (17.13 item 2): a wording edit may change undo.cannot_undo, the sentences the undo can't put back: wording,
  -- which reruns nothing. Taken out of both sides (an undo that held only cannot_undo then counts as left out; an
  -- undo that was already empty is compared as before); the new value is checked below. Every other key of undo
  -- stays as it was.
  if p_edit_kind = 'wording' then
    if jsonb_typeof(v_n->'undo') = 'object' and (v_n->'undo') ? 'cannot_undo' then
      v_n := v_n #- '{undo,cannot_undo}';
      if (v_n->'undo') = '{}'::jsonb then v_n := v_n - 'undo'; end if;
    end if;
    if jsonb_typeof(v_o->'undo') = 'object' and (v_o->'undo') ? 'cannot_undo' then
      v_o := v_o #- '{undo,cannot_undo}';
      if (v_o->'undo') = '{}'::jsonb then v_o := v_o - 'undo'; end if;
    end if;
  end if;
  -- 252: a records or records_filter correction may change a multi-object run's step counts, never its steps' objects,
  -- kinds or number: each operation.steps entry is compared without its count (251 left operation.steps out whole).
  if p_edit_kind in ('records', 'records_filter') then
    if jsonb_typeof(p_request->'operation'->'steps') = 'array' then
      v_n := jsonb_set(v_n, '{operation,steps}',
               (select coalesce(jsonb_agg(case when jsonb_typeof(t.s) = 'object' then t.s - 'count' else t.s end order by t.ord), '[]'::jsonb)
                  from jsonb_array_elements(jsonb_strip_nulls(p_request)->'operation'->'steps') with ordinality t(s, ord)));
    end if;
    if jsonb_typeof(v_row.request->'operation'->'steps') = 'array' then
      v_o := jsonb_set(v_o, '{operation,steps}',
               (select coalesce(jsonb_agg(case when jsonb_typeof(t.s) = 'object' then t.s - 'count' else t.s end order by t.ord), '[]'::jsonb)
                  from jsonb_array_elements(jsonb_strip_nulls(v_row.request)->'operation'->'steps') with ordinality t(s, ord)));
    end if;
  end if;
  -- Name each field that differs, one level into an object (operation.value, selected_by.text, counts.total).
  select coalesce(array_agg(distinct d.name order by d.name), '{}') into v_diff
    from (select case when jsonb_typeof(v_n->ks.k) = 'object' and jsonb_typeof(v_o->ks.k) = 'object' and ss.s is not null
                      then ks.k || '.' || ss.s else ks.k end as name
            from (select jsonb_object_keys(v_n) as k union select jsonb_object_keys(v_o)) ks
            left join lateral (
              select x.s from (select jsonb_object_keys(case when jsonb_typeof(v_n->ks.k) = 'object' then v_n->ks.k else '{}'::jsonb end) as s
                               union select jsonb_object_keys(case when jsonb_typeof(v_o->ks.k) = 'object' then v_o->ks.k else '{}'::jsonb end)) x
               where (v_n->ks.k->x.s) is distinct from (v_o->ks.k->x.s)) ss on true
           where (v_n->ks.k) is distinct from (v_o->ks.k)) d;
  if cardinality(v_diff) > 0 and cardinality(v_reruns) = 0 then
    raise exception 'switchboard_correct_run_request: a % edit changes only the headline, side effects, problem wording or what diagnosis allows (it changed %); name the edit kind that reruns what changed.', p_edit_kind, array_to_string(v_diff, ', ')
      using errcode = '23514';
  end if;
  if cardinality(v_diff) > 0 then
    raise exception 'switchboard_correct_run_request: a % correction changes only %; it also changed %. Name the edit kind for what changed, or queue a new request through diagnosis. No link was issued.',
      p_edit_kind,
      case p_edit_kind when 'value' then 'the value' when 'file' then 'the file' when 'field' then 'the field'
                       when 'records' then 'the records and their counts' when 'records_filter' then 'the records (a filter) and their counts'
                       when 'sandbox_filter' then 'the sandbox filter' when 'code' then 'the code' end,
      array_to_string(v_diff, ', ')
      using errcode = '23514';
  end if;
  if cardinality(v_reruns) = 0 and (p_request->'problem'->>'label') is distinct from (v_row.request->'problem'->>'label') then
    raise exception 'switchboard_correct_run_request: the problem label never changes in a wording edit.' using errcode = '23514';
  end if;
  -- 260: a wording edit that changed undo.cannot_undo: only on the pages that show it (runContract's CU_PAGES), as a
  -- list of one or more non-blank sentences, and never taken out of a delete, which always has some.
  if p_edit_kind = 'wording' then
    v_cu   := case when jsonb_typeof(jsonb_strip_nulls(p_request)->'undo') = 'object' then jsonb_strip_nulls(p_request)->'undo'->'cannot_undo' end;
    v_cu_o := case when jsonb_typeof(jsonb_strip_nulls(v_row.request)->'undo') = 'object' then jsonb_strip_nulls(v_row.request)->'undo'->'cannot_undo' end;
    if v_cu is distinct from v_cu_o then
      if v_row.page not in ('precheck', 'dataop', 'correction') then
        raise exception 'switchboard_correct_run_request: undo.cannot_undo goes only on a pre-check, data operation or correction page; leave it as it was on a % page. No link was issued.', v_row.page
          using errcode = '23514';
      end if;
      if v_cu is null then
        if (v_row.request->'operation'->>'kind') = 'delete' then
          raise exception 'switchboard_correct_run_request: a delete always has something the undo can''t put back, so a wording edit never takes undo.cannot_undo out; change its sentences instead. No link was issued.'
            using errcode = '23514';
        end if;
      elsif jsonb_typeof(v_cu) <> 'array' then
        raise exception 'switchboard_correct_run_request: undo.cannot_undo must be a list of one or more sentences, each non-blank text. No link was issued.' using errcode = '23514';
      elsif jsonb_array_length(v_cu) = 0
            or exists (select 1 from jsonb_array_elements(v_cu) x where jsonb_typeof(x) <> 'string' or btrim(x #>> '{}') = '') then
        raise exception 'switchboard_correct_run_request: undo.cannot_undo must be a list of one or more sentences, each non-blank text. No link was issued.' using errcode = '23514';
      end if;
    end if;
  end if;
  -- s35 (O18, 17.1): the steps are the run's own (c_run), so a correction that reruns the rehearsal could swap
  -- keep_test back to delete_test; the rule is checked again on the corrected steps. keep_test_records itself never
  -- changes here: it is outside c_words and c_run, so the diff above refuses it. ->> gives null for a step that is
  -- not an object.
  select array_remove(coalesce(array_agg(s->>'code'), '{}'), null) into v_codes
    from jsonb_array_elements(case when jsonb_typeof(p_request->'steps') = 'array' then p_request->'steps' else '[]'::jsonb end) s;
  if coalesce((v_row.request->'keep_test_records') = 'true'::jsonb, false) and 'delete_test' = any(v_codes) then
    raise exception 'switchboard_correct_run_request: this pre-check keeps its TEST records, so its rehearsal lists keep_test, not delete_test. No link was issued.'
      using errcode = '23514';
  end if;
  if not coalesce((v_row.request->'keep_test_records') = 'true'::jsonb, false) and 'keep_test' = any(v_codes) then
    raise exception 'switchboard_correct_run_request: keep_test needs keep_test_records true, which this request does not have; its rehearsal lists delete_test. No link was issued.'
      using errcode = '23514';
  end if;
  v_total := case when v_row.page = 'undo' then coalesce(p_request->'counts'->'undo_up_to', p_request->'counts'->'expected')
                  else coalesce(p_request->'counts'->'total', p_request->'counts'->'expected') end;

  -- 252: the request's own steps and phases, kept by the database (never the chat's), so the base page gets them back.
  -- On its correction page already: the first correction's are kept. Otherwise: the request's own, as they are now.
  -- Each key only when present, so nothing inside a step or phase is stripped.
  v_base := case when v_row.page = 'correction'
                 then case when v_row.request ? 'base_steps' then jsonb_build_object('base_steps', v_row.request->'base_steps') else '{}'::jsonb end
                   || case when v_row.request ? 'base_phases' then jsonb_build_object('base_phases', v_row.request->'base_phases') else '{}'::jsonb end
                 else case when v_row.request ? 'steps' then jsonb_build_object('base_steps', v_row.request->'steps') else '{}'::jsonb end
                   || case when v_row.request ? 'phases' then jsonb_build_object('base_phases', v_row.request->'phases') else '{}'::jsonb end end;
  -- s26b: the stored request.pretend, kept as it was (the chat's is dropped by c_set), so the column still matches.
  v_keep := case when v_row.request ? 'pretend' then jsonb_build_object('pretend', v_row.request->'pretend') else '{}'::jsonb end;

  if cardinality(v_reruns) = 0 then
    -- Wording or what diagnosis allows: nothing runs again, nothing is voided, no page of its own; the next page carries
    -- the block. The version stays, so a live link stays live; its page must reload, as the fingerprint changed.
    -- 252: the page key stays the row's (a request on its correction page stays one), and kept base steps stay. On a
    -- correction page the correction's own changed block stays (the page shows what it reruns), the wording edit
    -- under changed.wording.
    update public.switchboard_run_requests
       set request = (p_request - c_set)
                     || jsonb_build_object('page', v_row.page,
                                           'changed', case when v_row.page = 'correction' and jsonb_typeof(v_row.request->'changed') = 'object'
                                                           then (v_row.request->'changed') || jsonb_build_object('wording',
                                                                  p_changed || jsonb_build_object('edit_kind', p_edit_kind, 'from_version', v_row.version))
                                                           else p_changed || jsonb_build_object('edit_kind', p_edit_kind, 'from_version', v_row.version) end)
                     || case when v_row.page = 'correction' then v_base else '{}'::jsonb end
                     || v_keep,
           updated_at = now()
     where id = v_row.id;
    return jsonb_build_object('request_id', v_row.id, 'version', v_row.version, 'voided_checks', 0, 'voided_links', 0);
  end if;

  update public.switchboard_run_requests
     set version      = v_row.version + 1,
         corrected_at = now(),
         page         = 'correction',
         request      = (p_request - c_set)
                        || jsonb_build_object('page', 'correction',
                                              'changed', p_changed || jsonb_build_object('edit_kind', p_edit_kind, 'from_version', v_row.version))
                        || v_base
                        || v_keep,
         evidence     = (select coalesce(jsonb_agg(case when e->>'check' = any(v_reruns) then e || '{"voided": true}'::jsonb else e end), '[]'::jsonb)
                           from jsonb_array_elements(v_row.evidence) e),
         total_count  = case when jsonb_typeof(v_total) = 'number' and v_total::text ~ '^[0-9]{1,9}$' then v_total::text::integer else v_row.total_count end,
         updated_at   = now()
   where id = v_row.id;
  select count(*) into v_voided from jsonb_array_elements(v_row.evidence) e
   where e->>'check' = any(v_reruns) and coalesce((e->>'voided')::boolean, false) = false;

  -- In the same transaction: the request's live links die (part 5).
  update public.switchboard_run_links
     set voided_at = now(), void_reason = 'corrected'
   where request_id = v_row.id and used_at is null and voided_at is null;
  get diagnostics v_links = row_count;
  -- A newer commit supersedes the review (part 5 "Code changed").
  if p_edit_kind = 'code' and coalesce(p_request->'code'->>'commit', '') ~ '^[0-9a-f]{7,40}$' then
    update public.switchboard_code_reviews
       set status = 'superseded', superseded_by = p_request->'code'->>'commit', updated_at = now()
     where request_id = v_row.id and status <> 'superseded' and commit <> p_request->'code'->>'commit';
  end if;
  return jsonb_build_object('request_id', v_row.id, 'version', v_row.version + 1, 'voided_checks', v_voided, 'voided_links', v_links);
end;
$$;
comment on function public.switchboard_correct_run_request(uuid, text, jsonb, jsonb) is
  'Switchboard 3: correct a run request (part 5 "Corrected"). Refuses (254, Alex s17b) every correction of a data operation, undo or (s35) delete page, wording included, once an approved write on it has started or may still start (its link''s approved action was picked up, has a run other than expired_not_picked_up, or is consumed within its 15 minutes): a further change is a new request through diagnosis; a write that never started leaves it correctable, and a pre-check is unaffected. Refuses an object or operation edit (a new request through diagnosis), (s12c) any change to pre_check_request_id, (s31b) a field or value edit on a check page, whose operation stays the interrupted data operation''s (queue a new check instead), (s35, O24) any edit but wording and allows on a delete page (queue a new delete page), and (s35, O18) corrected steps listing delete_test on a request that keeps its TEST records, or keep_test on one that does not. Each kind changes only its own row of the correction table, besides the wording (headline, side effects, problem, what diagnosis allows: diagnosis_allows and, s27b, the structured allows; from 260, a wording edit''s undo.cannot_undo, on a pre-check, data operation or correction page, as one or more non-blank sentences and never taken out of a delete) and, for a kind that reruns a check, the run''s own steps, phases, details, kept, run_tag and still_valid: value operation.value; file operation.file; field operation.field and undo; records selected_by (not its kind or sandbox filter), counts, operation.steps and undo; records_filter all of selected_by, counts, operation.steps and undo; sandbox_filter selected_by.sandbox_text and not_rehearsed; code the code. A kind that reruns the rehearsal may also add one role-rehearsal sandbox org to a request with none (252). Any other change is refused, naming the field (a key set to null counts as left out), so keep_test_records and test_data_of never change. A correction never changes simulation or pretend: simulation lives in its column, and (s26b) the stored request.pretend is kept as it was, whatever the corrected request sends. A wording or allowance edit voids nothing and keeps the version and the page. Any other edit raises the version by one, makes it a correction page, keeps the request''s own steps and phases as base_steps and base_phases (252; restored by switchboard_record_run_evidence on return), voids the evidence its kind reruns (field: rehearsal, login, backup, sample; Alex s8b) and the request''s live links, and for a code edit marks older reviews superseded, in one transaction. Returns {request_id, version, voided_checks, voided_links}.';
revoke all on function public.switchboard_correct_run_request(uuid, text, jsonb, jsonb) from public, anon;
grant execute on function public.switchboard_correct_run_request(uuid, text, jsonb, jsonb) to authenticated;

-- ============================================================================
-- 4. claude_reader: the columns switchboard_run_requests gained after it was registered (spec 17.14, answer 3).
-- ============================================================================
-- claude_reader (get_sql_read) reads by column grant, given by platform.apply_reader_access when a table is
-- registered or its read settings change (192). outcome, outcome_run_id and outcome_recorded_at (254), pretend (256),
-- kept_test_records and test_run_ids (259) came later, so no grant covers them. Applying it again grants the table's
-- readable columns from its read settings, from nothing, so a secret column stays secret. It must return 'covered'.
select platform.apply_reader_access('public.switchboard_run_requests'::regclass) as switchboard_run_requests_reader;
do $$
declare
  v_cols jsonb := public.platform_read_settings('switchboard_run_requests') -> 0 -> 'columns';
  v_bad  text;
begin
  if jsonb_typeof(v_cols) is distinct from 'array' or jsonb_array_length(v_cols) = 0 then
    raise exception 'reader check: switchboard_run_requests has no readable columns in its read settings';
  end if;
  if not has_column_privilege('claude_reader', 'public.switchboard_run_requests', 'kept_test_records', 'select')
     or not has_column_privilege('claude_reader', 'public.switchboard_run_requests', 'test_run_ids', 'select')
     or not has_column_privilege('claude_reader', 'public.switchboard_run_requests', 'outcome', 'select') then
    raise exception 'reader check: claude_reader cannot read kept_test_records, test_run_ids or outcome';
  end if;
  -- Every column the read settings leave out (a secret column) stays unreadable.
  select string_agg(a.attname, ', ' order by a.attnum) into v_bad
    from pg_attribute a
   where a.attrelid = 'public.switchboard_run_requests'::regclass and a.attnum > 0 and not a.attisdropped
     and not exists (select 1 from jsonb_array_elements(v_cols) c where (c ->> 'name') = a.attname)
     and has_column_privilege('claude_reader', 'public.switchboard_run_requests', a.attname, 'select');
  if v_bad is not null then
    raise exception 'reader check: claude_reader can read columns the read settings leave out: %', v_bad;
  end if;
  -- And every column the read settings list is readable.
  select string_agg(c ->> 'name', ', ') into v_bad
    from jsonb_array_elements(v_cols) c
   where not has_column_privilege('claude_reader', 'public.switchboard_run_requests', c ->> 'name', 'select');
  if v_bad is not null then
    raise exception 'reader check: claude_reader cannot read listed columns: %', v_bad;
  end if;
  raise notice 'reader check: claude_reader reads % columns of switchboard_run_requests.', jsonb_array_length(v_cols);
end;
$$;

-- ============================================================================
-- 5. Smoke check: calls each changed function past every changed line, then undoes everything.
-- ============================================================================
-- As 259's: PL/pgSQL plans an expression only the first time it reaches it, so each call below reaches the lines this
-- migration changed; a refusal is caught only by its SQLSTATE and words, and anything else stops the migration and so
-- its dry run, before Approve. It runs as Alex (auth.uid() from the JWT claims), on requests in smoke-260 projects that
-- it makes, gives passed checks by hand, links, approves and runs by hand (no pickup), and undoes by raising a
-- sentinel caught by name.
do $$
declare
  c_alex   constant uuid := '26f0707f-b586-4a3e-841c-8c313d6ab1e5';
  c_ready  constant jsonb := '{"answer": "running", "panel": true, "helper": true}';
  c_prod   constant jsonb := '{"alias": "smoke-prod", "org_type": "production", "role": "target"}';
  c_sb     constant jsonb := '{"alias": "smoke-sb", "org_type": "sandbox", "role": "rehearsal"}';
  c_why    constant jsonb := '{"reason": "A smoke check.", "items": [{"what": "Words", "old": "X", "new": "Y"}]}';
  c_reads  constant jsonb := '{"knock_on_counts": {"children": 11, "links_blanked": 3, "links_blocking": 0}, "undo_until": "2026-12-13T07:07:00Z"}';
  v_ev     jsonb;
  v_base   jsonb;
  v_und    jsonb;
  v_del    jsonb;
  v_upd    jsonb;
  v_out    jsonb;
  v_p      jsonb;
  v_tok    text;
  v_pre    uuid;
  v_dpre   uuid;
  v_cpre   uuid;
  v_epre   uuid;
  v_act    uuid;
  v_msg    text;
  v_state  text;
  v_calls  integer := 0;
begin
  begin
    perform set_config('request.jwt.claim.sub', c_alex::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_alex, 'role', 'authenticated')::text, true);
    -- Every check a pre-check passes, a rehearsal among them, as switchboard_record_run_evidence keeps them.
    v_ev := (select jsonb_agg(jsonb_build_object('check', c.k, 'org', c.o, 'passed_at', now()))
               from (values ('count', 'production'), ('login', 'production'), ('automation', 'production'),
                            ('backup', 'production'), ('sample', 'production'), ('rehearsal', 'sandbox')) c(k, o));
    v_base := jsonb_build_object(
      'page', 'precheck', 'headline', 'SMOKE CHECK: 260', 'simulation', false,
      'problem', jsonb_build_object('label', 'P1', 'sentence', 'A smoke check.'),
      'side_effects', 'None, a smoke check.', 'orgs', jsonb_build_array(c_prod, c_sb),
      'selected_by', jsonb_build_object('kind', 'ids', 'text', '3 ids'),
      'steps', '[{"code": "count_listed"}]'::jsonb);

    -- ---- 4a. queue (item 0): an undelete's days_left may differ; another operation detail still refused ----
    v_und := v_base || jsonb_build_object('project_code', 'smoke-260-a', 'run_tag', 'smoke-260-a-s1-ab12',
      'operation', '{"kind": "undelete", "object": "Gift__c", "object_label": "Gift", "days_left": 9}'::jsonb,
      'counts', '{"expected": 3, "total": 3}'::jsonb);
    v_pre := (public.switchboard_queue_run_request(v_und)->>'request_id')::uuid;
    update public.switchboard_run_requests set evidence = v_ev where id = v_pre;
    v_out := public.switchboard_queue_run_request(jsonb_set(v_und, '{operation,days_left}', '8')
               || jsonb_build_object('page', 'dataop', 'pre_check_request_id', v_pre, 'steps', '[{"code": "write"}]'::jsonb));
    if (v_out->>'copied_checks')::integer is distinct from 6 then
      raise exception 'smoke check: queue, an undelete with another days_left (got %)', v_out;
    end if;
    v_msg := null; v_state := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(jsonb_set(v_und, '{operation,days_left}', '8'), '{operation,external_id}', '"Ext__c"')
                    || jsonb_build_object('page', 'dataop', 'pre_check_request_id', v_pre, 'steps', '[{"code": "write"}]'::jsonb));
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg not like '%differs from what its pre-check checked: the operation''s other details%' then
      raise exception 'smoke check: queue, another operation detail beside days_left (got %: %)', v_state, coalesce(v_msg, 'queued');
    end if;
    v_calls := v_calls + 3;

    -- ---- 4b. queue (item 0): a delete's knock-on counts may differ; another count still refused ----
    v_del := v_base || jsonb_build_object('project_code', 'smoke-260-b', 'run_tag', 'smoke-260-b-s1-ab12',
      'operation', '{"kind": "delete", "object": "Gift__c", "object_label": "Gift"}'::jsonb,
      'counts', '{"expected": 3, "total": 3, "children": 11, "links_blanked": 3, "links_blocking": 0}'::jsonb,
      'undo', '{"cannot_undo": ["The links the delete blanks stay blank."]}'::jsonb);
    v_dpre := (public.switchboard_queue_run_request(v_del)->>'request_id')::uuid;
    update public.switchboard_run_requests set evidence = v_ev where id = v_dpre;
    v_out := public.switchboard_queue_run_request(v_del || jsonb_build_object('page', 'dataop', 'pre_check_request_id', v_dpre,
               'steps', '[{"code": "write"}]'::jsonb,
               'counts', '{"expected": 3, "total": 3, "children": 12, "links_blanked": 4, "links_blocking": 1}'::jsonb));
    if (v_out->>'copied_checks')::integer is distinct from 6 then
      raise exception 'smoke check: queue, a delete with other knock-on counts (got %)', v_out;
    end if;
    v_msg := null; v_state := null;
    begin perform public.switchboard_queue_run_request(v_del || jsonb_build_object('page', 'dataop', 'pre_check_request_id', v_dpre,
                    'steps', '[{"code": "write"}]'::jsonb,
                    'counts', '{"expected": 3, "total": 3, "children": 12, "update": 5}'::jsonb));
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg not like '%differs from what its pre-check checked: the count.%' then
      raise exception 'smoke check: queue, another count beside the knock-on counts (got %: %)', v_state, coalesce(v_msg, 'queued');
    end if;
    v_calls := v_calls + 3;

    -- ---- 4c. preview (item 1): run.reads when the newest run's result.reads is an object, and no key otherwise ----
    v_cpre := (public.switchboard_queue_run_request(v_del || jsonb_build_object('project_code', 'smoke-260-c', 'run_tag', 'smoke-260-c-s1-ab12'))->>'request_id')::uuid;
    v_tok := substring(public.switchboard_issue_run_link(v_cpre)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tok);
    v_act := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, null)->>'action_id')::uuid;
    if v_act is null then raise exception 'smoke check: consume made no action for the pre-check'; end if;
    update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_act;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'smoke check', jsonb_build_object('ok', true, 'pass', true, 'reads', c_reads),
            now() + interval '1 second', now() + interval '1 second');
    v_p := public.switchboard_run_preview(v_tok);
    if (v_p->'run'->'reads') is distinct from c_reads then
      raise exception 'smoke check: preview, run.reads from an object (got %)', v_p->'run';
    end if;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'smoke check', '{"ok": true, "pass": true, "reads": [1]}', now() + interval '2 seconds', now() + interval '2 seconds');
    v_p := public.switchboard_run_preview(v_tok);
    if (v_p->'run') ? 'reads' or (v_p->'run') is null then
      raise exception 'smoke check: preview, run.reads from a list (got %)', v_p->'run';
    end if;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'smoke check', '{"ok": true, "pass": true}', now() + interval '3 seconds', now() + interval '3 seconds');
    v_p := public.switchboard_run_preview(v_tok);
    if (v_p->'run') ? 'reads' or (v_p->'run') is null then
      raise exception 'smoke check: preview, run.reads with none in the result (got %)', v_p->'run';
    end if;
    v_calls := v_calls + 6;

    -- ---- 4d. correct (item 2): a wording edit changes undo.cannot_undo, and nothing more ----
    v_out := public.switchboard_correct_run_request(v_dpre, 'wording',
               v_del || '{"headline": "SMOKE CHECK: 260, REWORDED", "undo": {"cannot_undo": ["One.", "Two."]}}'::jsonb, c_why);
    if (v_out->>'version')::integer is distinct from 1
       or (select request->'undo'->'cannot_undo' from public.switchboard_run_requests where id = v_dpre) is distinct from '["One.", "Two."]'::jsonb then
      raise exception 'smoke check: correct, a wording edit of undo.cannot_undo (got %)', v_out;
    end if;
    v_msg := null; v_state := null;
    begin perform public.switchboard_correct_run_request(v_dpre, 'wording', v_del || '{"undo": {"cannot_undo": ["One."], "text": "X"}}'::jsonb, c_why);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    -- The stored undo held only cannot_undo, so with it taken out the stored side has no undo, and the diff names undo.
    if v_state is distinct from '23514' or v_msg not like '%(it changed undo)%' then
      raise exception 'smoke check: correct, a wording edit of another undo key (got %: %)', v_state, coalesce(v_msg, 'corrected');
    end if;
    v_msg := null; v_state := null;
    begin perform public.switchboard_correct_run_request(v_dpre, 'allows', v_del || '{"undo": {"cannot_undo": ["Three."]}}'::jsonb, c_why);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg not like '%(it changed undo.cannot_undo)%' then
      raise exception 'smoke check: correct, an allows edit of undo.cannot_undo (got %: %)', v_state, coalesce(v_msg, 'corrected');
    end if;
    v_msg := null; v_state := null;
    begin perform public.switchboard_correct_run_request(v_dpre, 'wording', v_del - 'undo', c_why);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg not like '%never takes undo.cannot_undo out%' then
      raise exception 'smoke check: correct, a delete''s cannot_undo taken out (got %: %)', v_state, coalesce(v_msg, 'corrected');
    end if;
    v_msg := null; v_state := null;
    begin perform public.switchboard_correct_run_request(v_dpre, 'wording', v_del || '{"undo": {"cannot_undo": "One."}}'::jsonb, c_why);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg not like '%undo.cannot_undo must be a list%' then
      raise exception 'smoke check: correct, cannot_undo not a list (got %: %)', v_state, coalesce(v_msg, 'corrected');
    end if;
    v_msg := null; v_state := null;
    begin perform public.switchboard_correct_run_request(v_dpre, 'wording', v_del || '{"undo": {"cannot_undo": ["One.", " "]}}'::jsonb, c_why);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg not like '%undo.cannot_undo must be a list%' then
      raise exception 'smoke check: correct, a blank cannot_undo sentence (got %: %)', v_state, coalesce(v_msg, 'corrected');
    end if;
    -- An update's pre-check: added, then taken out; on a check page, refused.
    v_upd := v_base || jsonb_build_object('project_code', 'smoke-260-d', 'run_tag', 'smoke-260-d-s1-ab12',
      'operation', '{"kind": "update", "object": "Gift__c", "field": "Campaign__c", "value": "X"}'::jsonb,
      'counts', '{"expected": 3, "total": 3}'::jsonb);
    v_epre := (public.switchboard_queue_run_request(v_upd)->>'request_id')::uuid;
    perform public.switchboard_correct_run_request(v_epre, 'wording', v_upd || '{"undo": {"cannot_undo": ["One."]}}'::jsonb, c_why);
    perform public.switchboard_correct_run_request(v_epre, 'wording', v_upd, c_why);
    if (select request ? 'undo' from public.switchboard_run_requests where id = v_epre) then
      raise exception 'smoke check: correct, an update''s cannot_undo taken out';
    end if;
    update public.switchboard_run_requests set page = 'check', base_page = 'check' where id = v_epre;
    v_msg := null; v_state := null;
    begin perform public.switchboard_correct_run_request(v_epre, 'wording', v_upd || '{"undo": {"cannot_undo": ["One."]}}'::jsonb, c_why);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg not like '%goes only on a pre-check, data operation or correction page%' then
      raise exception 'smoke check: correct, cannot_undo on a check page (got %: %)', v_state, coalesce(v_msg, 'corrected');
    end if;
    v_calls := v_calls + 10;

    raise exception 'reads_cannot_undo_smoke_undo';
  exception when others then
    if sqlerrm <> 'reads_cannot_undo_smoke_undo' then raise; end if;
  end;
  raise notice '260 smoke check: % calls as expected; everything undone.', v_calls;
end;
$$;

-- ============================================================================
-- 6. Result: must say CONFORMANT. Then run supabase/tests/sb3_pages-h6v/11_reads_cannot_undo_test.sql with --test.
-- ============================================================================
select public.platform_check_conformance() as conformance;
