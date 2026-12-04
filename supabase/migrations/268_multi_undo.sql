-- 268, sb3_runpages-w4p: the database refuses an undo of a run across several objects, as the run page
-- (runContract's requestProblems) and queue_switchboard_run_request already do. One function replaced; no table
-- change and no data change.
-- Live state checked at s3 (2026-12-03): switchboard_queue_run_request was 267's body exactly (prosrc md5
-- 8620d2d5e736e134ec22aaabe1632851). This is that text with two refusals added; grants restated as 267 has them; anon gets nothing.
--   a. A request on the undo page whose operation kind is multi: runContract's rule ("Fix page: a run across several
--      objects has no undo page ..."), in its words.
--   b. An undo whose undo_of.request_id names a data operation whose operation kind is multi, whatever kind the undo
--      itself says, beside 261's refusal for a logic run.
-- Both 23514, which queue_switchboard_run_request passes through word for word. A correction can't make an undo multi:
-- switchboard_correct_run_request refuses any change of operation kind (267, "the object or operation changed").
-- The rule is the operation kind, as on the page, never a count of the steps.
-- Ends with a smoke check (undone) and the conformance check.
-- Test: supabase/tests/sb3_runpages-w4p/1_multi_undo_test.sql, with --test, after this is applied.

-- ============================================================================
-- 1. switchboard_queue_run_request: 267's, with an undo of a run across several objects refused.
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
  -- 261: the logic kind and the removal page.
  v_kind   text := p_request->'operation'->>'kind';
  v_op     jsonb;
  v_cls    jsonb;
  v_tc     jsonb;
  v_rv     public.switchboard_code_reviews;
  v_cr_ev  jsonb;
  v_rm     public.switchboard_run_requests;
  v_left_cls boolean;
  v_left_file boolean;
  v_want   text[];
begin
  if v_user is null then
    raise exception 'switchboard_queue_run_request: no signed-in user.' using errcode = '28000';
  end if;
  if jsonb_typeof(p_request) is distinct from 'object' then
    raise exception 'switchboard_queue_run_request: the request must be a JSON object. No link was issued.' using errcode = '23514';
  end if;
  if v_page is null or v_page not in ('precheck', 'dataop', 'undo', 'correction', 'check', 'delete_test_data', 'remove_temp_code') then
    raise exception 'switchboard_queue_run_request: add page: one of precheck, dataop, undo, correction, check, delete_test_data, remove_temp_code.' using errcode = '23514';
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
  -- 261 (spec 17.16 item 1, O31 to O40): a logic run, a re-run of logic by a temporary batch class, and the removal
  -- page. These back what runContract's requestProblems refuses first. remove_class is the removal page's only.
  if v_kind = 'remove_class' and v_page <> 'remove_temp_code' then
    raise exception 'switchboard_queue_run_request: operation kind remove_class is the removal page''s (page remove_temp_code) only. No link was issued.' using errcode = '23514';
  end if;
  if v_page = 'remove_temp_code' and v_kind is distinct from 'remove_class' then
    raise exception 'switchboard_queue_run_request: a removal page''s operation kind is remove_class, with the class the logic run left. No link was issued.' using errcode = '23514';
  end if;
  if v_kind <> 'logic' or v_kind is null then
    foreach v_key in array array['code_review', 'predicted'] loop
      if p_request ? v_key then
        raise exception 'switchboard_queue_run_request: leave % out: only a logic run has it. No link was issued.', v_key using errcode = '23514';
      end if;
    end loop;
    if p_request ? 'temp_code' and v_page <> 'remove_temp_code' then
      raise exception 'switchboard_queue_run_request: leave temp_code out: only a logic run, or the page that removes what it left, has it. No link was issued.' using errcode = '23514';
    end if;
  end if;
  if v_kind = 'logic' and v_page not in ('precheck', 'dataop', 'check') then
    raise exception 'switchboard_queue_run_request: a logic run has no % page; its undo is backup only, from the backup on your PC. No link was issued.', v_page
      using errcode = '23514';
  end if;
  -- 268 (sb3_runpages-w4p): a run across several objects has no undo page, as runContract's requestProblems says it.
  if v_kind = 'multi' and v_page = 'undo' then
    raise exception 'switchboard_queue_run_request: a run across several objects has no undo page. Its undo is backup only: the Ids of everything created are saved on your PC. No link was issued.'
      using errcode = '23514';
  end if;
  if v_kind = 'logic' and v_page in ('precheck', 'dataop') then
    v_op := p_request->'operation';
    v_cls := v_op->'class';
    -- (cold review) its tests, prediction and temporary class setting are its pre-check's, so it names it.
    if v_page = 'dataop' and not (p_request ? 'pre_check_request_id') then
      raise exception 'switchboard_queue_run_request: a logic data operation names its pre-check (pre_check_request_id): its sandbox tests, prediction and temporary class setting are that pre-check''s. No link was issued.'
        using errcode = '23514';
    end if;
    if (p_request->'selected_by'->>'kind') is distinct from 'filter' then
      raise exception 'switchboard_queue_run_request: a logic run selects by a filter only, never by ids or a file; the class runs on what the filter matches. No link was issued.' using errcode = '23514';
    end if;
    if jsonb_typeof(v_op->'fields') is distinct from 'array' or jsonb_array_length(v_op->'fields') = 0
       or exists (select 1 from jsonb_array_elements(v_op->'fields') f
                   where jsonb_typeof(f) <> 'string' or (f #>> '{}') !~ '^[A-Za-z][A-Za-z0-9_]{0,79}$')
       or (select count(distinct f #>> '{}') from jsonb_array_elements(v_op->'fields') f) <> jsonb_array_length(v_op->'fields') then
      raise exception 'switchboard_queue_run_request: add operation.fields: the fields the class writes, one or more API names, each once. No link was issued.' using errcode = '23514';
    end if;
    if (v_op ?| array['field', 'value', 'file', 'file_sha256', 'external_id', 'steps', 'match_field']) then
      raise exception 'switchboard_queue_run_request: a logic run''s operation has no field, value, file, file_sha256, external_id, steps or match_field: the class does the write, on operation.fields. No link was issued.' using errcode = '23514';
    end if;
    if jsonb_typeof(v_cls) is distinct from 'object' then
      raise exception 'switchboard_queue_run_request: add operation.class: {name, test_class, files, commit, input}, the reviewed class that does the write. No link was issued.' using errcode = '23514';
    end if;
    if (v_cls - array['name', 'test_class', 'files', 'commit', 'input']) <> '{}'::jsonb
       or coalesce(v_cls->>'name', '') !~ '^[A-Za-z][A-Za-z0-9_]{0,39}$'
       or coalesce(v_cls->>'test_class', '') !~ '^[A-Za-z][A-Za-z0-9_]{0,39}$'
       or (v_cls->>'test_class') = (v_cls->>'name')
       or jsonb_typeof(v_cls->'files') is distinct from 'array' or jsonb_array_length(v_cls->'files') = 0
       or exists (select 1 from jsonb_array_elements(v_cls->'files') f
                   where jsonb_typeof(f) <> 'string' or (f #>> '{}') !~ '^[A-Za-z0-9_./-]+$'
                      or (f #>> '{}') like '/%' or (f #>> '{}') ~ '(^|/)\.\.(/|$)')
       or jsonb_typeof(v_cls->'commit') is distinct from 'string' or (v_cls->>'commit') !~ '^[0-9a-f]{7,40}$'
       or coalesce(v_cls->>'input', '') not in ('ids', 'search') then
      raise exception 'switchboard_queue_run_request: operation.class is {name, test_class, files, commit, input}: Apex names (the test class not the class), files as repo paths, the reviewed commit hash, input ids or search. No link was issued.' using errcode = '23514';
    end if;
    -- O38: one count; the class is given Ids up to 50,000 records, and finds its own above that.
    if jsonb_typeof(p_request->'counts'->'expected') is distinct from 'number' or (p_request->'counts'->'expected')::text !~ '^[1-9][0-9]{0,8}$' then
      raise exception 'switchboard_queue_run_request: add counts.expected: the records the filter matches, a whole number of 1 or more. No link was issued.' using errcode = '23514';
    end if;
    if ((p_request->'counts') ? 'total') and (p_request->'counts'->'total') is distinct from (p_request->'counts'->'expected') then
      raise exception 'switchboard_queue_run_request: a logic run has one count, counts.expected; leave counts.total out or make it the same. No link was issued.' using errcode = '23514';
    end if;
    if (((p_request->'counts'->>'expected')::bigint <= 50000) <> ((v_cls->>'input') = 'ids')) then
      raise exception 'switchboard_queue_run_request: operation.class.input is ids up to 50,000 records, else search; this run has % records, so it is %. No link was issued.',
        p_request->'counts'->>'expected', case when (p_request->'counts'->>'expected')::bigint <= 50000 then 'ids' else 'search' end
        using errcode = '23514';
    end if;
    -- O35, O40: what happens to the class after the run, and the production test its removal is validated with.
    v_tc := p_request->'temp_code';
    if jsonb_typeof(v_tc) is distinct from 'object' then
      raise exception 'switchboard_queue_run_request: add temp_code: {delete_after, from, reason?, removal_test}, what happens to the class after the run. No link was issued.' using errcode = '23514';
    end if;
    if (v_tc - array['delete_after', 'from', 'reason', 'removal_test']) <> '{}'::jsonb
       or jsonb_typeof(v_tc->'delete_after') is distinct from 'boolean'
       or coalesce(v_tc->>'from', '') not in ('client', 'request')
       or ((v_tc->>'from') = 'request' and coalesce(btrim(v_tc->>'reason'), '') = '')
       or ((v_tc ? 'reason') and (jsonb_typeof(v_tc->'reason') is distinct from 'string' or btrim(v_tc->>'reason') = '' or length(v_tc->>'reason') > 200))
       or coalesce(v_tc->>'removal_test', '') !~ '^[A-Za-z][A-Za-z0-9_]{0,39}$' then
      raise exception 'switchboard_queue_run_request: temp_code is {delete_after (true or false), from (client or request), reason (needed when from is request, at most 200 characters), removal_test (an Apex test class name)}. No link was issued.' using errcode = '23514';
    end if;
    if (v_tc->>'removal_test') in ((v_cls->>'name'), (v_cls->>'test_class')) then
      raise exception 'switchboard_queue_run_request: temp_code.removal_test must be another production test class, not the class or its own test_class, which the removal deletes. No link was issued.' using errcode = '23514';
    end if;
    -- O34: the prediction the rehearsal and the read-back compare with.
    if jsonb_typeof(p_request->'predicted') is distinct from 'object'
       or jsonb_typeof(p_request->'predicted'->'test_records') is distinct from 'array'
       or jsonb_array_length(p_request->'predicted'->'test_records') = 0
       or jsonb_typeof(p_request->'predicted'->'counts') is distinct from 'object' then
      raise exception 'switchboard_queue_run_request: add predicted: {test_records: [{label, before, after}], counts: {before, goal, knock_on}}. No link was issued.' using errcode = '23514';
    end if;
    -- O37: backup only, with at least one sentence of what the undo can't put back.
    if jsonb_typeof(p_request->'undo') is distinct from 'object'
       or (v_page = 'dataop' and (p_request->'undo'->>'level') is distinct from 'backup_only')
       or ((p_request->'undo') ? 'level' and (p_request->'undo'->>'level') is distinct from 'backup_only')
       or jsonb_typeof(p_request->'undo'->'cannot_undo') is distinct from 'array'
       or jsonb_array_length(p_request->'undo'->'cannot_undo') = 0
       or exists (select 1 from jsonb_array_elements(p_request->'undo'->'cannot_undo') x where jsonb_typeof(x) <> 'string' or btrim(x #>> '{}') = '') then
      raise exception 'switchboard_queue_run_request: a logic run''s undo is {level: backup_only, cannot_undo: [one or more sentences]}: it is undone from the backup on your PC. No link was issued.' using errcode = '23514';
    end if;
    -- O33: the steps, in the agreed order; nothing goes to production before the count is typed.
    if jsonb_array_length(p_request->'steps') <> cardinality(v_codes)
       or (v_page = 'precheck' and v_codes is distinct from array['count_filter', 'login_can_change', 'list_automation', 'save_backup', 'confirm_sandbox_code',
             'run_sandbox_tests', 'create_test', 'rehearse_operation', 'check_predicted', 'check_search_count', 'rehearse_remove',
             (case when (p_request->'keep_test_records') = 'true'::jsonb then 'keep_test' else 'delete_test' end)])
       or (v_page = 'dataop' and v_codes is distinct from
             (array['still_match_backup', 'login_can_write', 'automation_unchanged', 'validate_class', 'deploy_class', 'confirm_reviewed_code', 'type_count']
              || (case when (v_cls->>'input') = 'search' then array['count_search'] else array['upload_ids'] end)
              || array['write', 'read_back', 'remove_class']
              || (case when (v_cls->>'input') = 'ids' then array['delete_id_file'] else array[]::text[] end)
              || array['save_results'])) then
      raise exception 'switchboard_queue_run_request: a logic run''s % steps are not the agreed ones, in order (runContract''s LOGIC_PRECHECK_STEPS, or logicDataopSteps for its input). No link was issued.', v_page
        using errcode = '23514';
    end if;
    -- O32: the code review of the class's commit; the data operation needs one, reviewed, in its own project.
    if p_request ? 'code' then
      raise exception 'switchboard_queue_run_request: leave code out of a logic run: operation.class.commit and code_review name its code. No link was issued.' using errcode = '23514';
    end if;
    if v_page = 'dataop' or p_request ? 'code_review' then
      if jsonb_typeof(p_request->'code_review') is distinct from 'object' then
        raise exception 'switchboard_queue_run_request: add code_review: {review_id, commit}, the code review of operation.class.commit. No link was issued.' using errcode = '23514';
      end if;
      if ((p_request->'code_review') - array['review_id', 'commit']) <> '{}'::jsonb
         or jsonb_typeof(p_request->'code_review'->'review_id') is distinct from 'string'
         or (p_request->'code_review'->>'review_id') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
         or jsonb_typeof(p_request->'code_review'->'commit') is distinct from 'string' then
        raise exception 'switchboard_queue_run_request: code_review is {review_id (a lower-case uuid), commit}. No link was issued.' using errcode = '23514';
      end if;
      if (p_request->'code_review'->>'commit') is distinct from (v_cls->>'commit') then
        raise exception 'switchboard_queue_run_request: code_review.commit (%) is not operation.class.commit (%); the run deploys only the reviewed commit. No link was issued.',
          p_request->'code_review'->>'commit', v_cls->>'commit' using errcode = '23514';
      end if;
      select * into v_rv from public.switchboard_code_reviews
       where id = (p_request->'code_review'->>'review_id')::uuid and user_id = v_user;
      if not found then
        raise exception 'switchboard_queue_run_request: no such code review (%) for code_review.review_id. No link was issued.', p_request->'code_review'->>'review_id'
          using errcode = 'P0002';
      end if;
      if v_rv.commit <> (v_cls->>'commit') then
        raise exception 'switchboard_queue_run_request: code review % is of commit %, not the class''s %. No link was issued.', v_rv.id, v_rv.commit, v_cls->>'commit'
          using errcode = '23514';
      end if;
      if v_rv.status <> 'reviewed' then
        raise exception 'switchboard_queue_run_request: code review % is %, not reviewed; queue the logic run once Alex has reviewed it. No link was issued.', v_rv.id, v_rv.status
          using errcode = '23514';
      end if;
      if not exists (select 1 from public.switchboard_run_requests r where r.id = v_rv.request_id and r.user_id = v_user and r.project_code = v_code) then
        raise exception 'switchboard_queue_run_request: code review % belongs to another project. No link was issued.', v_rv.id using errcode = '23514';
      end if;
      -- Its evidence, from the review itself, in use from now: the moment the database checked it.
      if v_page = 'dataop' then
        -- 267: the org is the target's org_type, as the run page words it: a sandbox target says sandbox, any other production.
        v_cr_ev := jsonb_build_object('check', 'code_review',
          'org', case when (select t.o->>'org_type' from jsonb_array_elements(case when jsonb_typeof(p_request->'orgs') = 'array' then p_request->'orgs' else '[]'::jsonb end) with ordinality t(o, n)
                             where jsonb_typeof(t.o) = 'object' and t.o->>'role' = 'target' order by t.n limit 1) = 'sandbox' then 'sandbox' else 'production' end,
          'passed_at', now(), 'commit', v_rv.commit, 'review_id', v_rv.id::text);
      end if;
    end if;
  end if;

  -- 261 (17.16 item 2): the removal page, remove_temp_code. Its class, commit and removal test are the logic run's;
  -- what it removes is what that run left, and its steps follow that.
  if p_request ? 'removal_of' and v_page <> 'remove_temp_code' then
    raise exception 'switchboard_queue_run_request: only a removal page names the logic run whose temporary code it removes (removal_of). No link was issued.' using errcode = '23514';
  end if;
  if v_page = 'remove_temp_code' then
    if (case when jsonb_typeof(p_request->'orgs') = 'array' then jsonb_array_length(p_request->'orgs') else 0 end) <> 1
       or jsonb_typeof(p_request->'orgs'->0) is distinct from 'object'
       or (p_request->'orgs'->0->>'org_type') is distinct from 'production'
       or (p_request->'orgs'->0->>'role') is distinct from 'target'
       or coalesce(btrim(p_request->'orgs'->0->>'alias'), '') = '' then
      raise exception 'switchboard_queue_run_request: a removal page runs on one production org only: one org, org_type production, role target. No link was issued.' using errcode = '23514';
    end if;
    foreach v_key in array array['selected_by', 'counts', 'undo', 'undo_of', 'test_data_of', 'interrupted', 'pre_check_request_id', 'code_review',
                                 'predicted', 'code', 'keep_test_records'] loop
      if p_request ? v_key then
        raise exception 'switchboard_queue_run_request: leave % out of a removal page: it changes no record. No link was issued.', v_key using errcode = '23514';
      end if;
    end loop;
    v_op := p_request->'operation';
    v_cls := v_op->'class';
    if jsonb_typeof(v_cls) is distinct from 'object' then
      raise exception 'switchboard_queue_run_request: add operation.class: {name, test_class, files, commit}, the class the logic run left. No link was issued.' using errcode = '23514';
    end if;
    if (v_op - array['kind', 'object', 'object_label', 'class']) <> '{}'::jsonb or coalesce(btrim(v_op->>'object_label'), '') = ''
       or (v_cls - array['name', 'test_class', 'files', 'commit']) <> '{}'::jsonb then
      raise exception 'switchboard_queue_run_request: a removal page''s operation is {kind: remove_class, object, object_label, class: {name, test_class, files, commit}}. No link was issued.' using errcode = '23514';
    end if;
    if jsonb_typeof(p_request->'removal_of') is distinct from 'object' then
      raise exception 'switchboard_queue_run_request: add removal_of: {request_id, run_tag}, the logic data operation that left the code, its id a lower-case uuid. No link was issued.' using errcode = '23514';
    end if;
    if ((p_request->'removal_of') - array['request_id', 'run_tag']) <> '{}'::jsonb
       or jsonb_typeof(p_request->'removal_of'->'request_id') is distinct from 'string'
       or (p_request->'removal_of'->>'request_id') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       or jsonb_typeof(p_request->'removal_of'->'run_tag') is distinct from 'string'
       or coalesce(btrim(p_request->'removal_of'->>'run_tag'), '') = '' then
      raise exception 'switchboard_queue_run_request: add removal_of: {request_id, run_tag}, the logic data operation that left the code, its id a lower-case uuid. No link was issued.' using errcode = '23514';
    end if;
    -- Same user: another user's request is not found. Locked, so its outcome isn't recorded while this is checked.
    select * into v_rm from public.switchboard_run_requests
     where id = (p_request->'removal_of'->>'request_id')::uuid and user_id = v_user for update;
    if not found then
      raise exception 'switchboard_queue_run_request: no such logic data operation (%) for removal_of.request_id. No link was issued.', p_request->'removal_of'->>'request_id'
        using errcode = 'P0002';
    end if;
    if v_rm.base_page <> 'dataop' or (v_rm.request->'operation'->>'kind') is distinct from 'logic' then
      raise exception 'switchboard_queue_run_request: request % is not a logic data operation; only a logic run that left its code has a removal page. No link was issued.', v_rm.id
        using errcode = '23514';
    end if;
    if v_rm.project_code <> v_code then
      raise exception 'switchboard_queue_run_request: the logic run is for project %, not %; a removal page removes a logic run''s code in its own project. No link was issued.', v_rm.project_code, v_code
        using errcode = '23514';
    end if;
    if v_rm.simulation <> v_sim or v_rm.pretend <> v_pretend then
      raise exception 'switchboard_queue_run_request: the removal page and its logic run must agree on simulation and pretend. No link was issued.' using errcode = '23514';
    end if;
    if (p_request->'removal_of'->>'run_tag') is distinct from (v_rm.request->>'run_tag') then
      raise exception 'switchboard_queue_run_request: removal_of.run_tag (%) is not the logic run''s run tag (%). No link was issued.', p_request->'removal_of'->>'run_tag', coalesce(v_rm.request->>'run_tag', 'none')
        using errcode = '23514';
    end if;
    if (p_request->'orgs'->0->>'alias') is distinct from (select o->>'alias' from jsonb_array_elements(case when jsonb_typeof(v_rm.request->'orgs') = 'array' then v_rm.request->'orgs' else '[]'::jsonb end) o
                                                        where jsonb_typeof(o) = 'object' and (o->>'role') = 'target' limit 1) then
      raise exception 'switchboard_queue_run_request: the removal page''s org is not the logic run''s target org. No link was issued.' using errcode = '23514';
    end if;
    -- The class, its commit and the removal test are the logic run's, never the chat's.
    if (v_op->'object') is distinct from (v_rm.request->'operation'->'object')
       or v_cls is distinct from ((v_rm.request->'operation'->'class') - 'input'::text) then
      raise exception 'switchboard_queue_run_request: the removal page''s object and class (name, test_class, files, commit) must be the logic run''s own. No link was issued.' using errcode = '23514';
    end if;
    if v_rm.outcome_run_id is null then
      raise exception 'switchboard_queue_run_request: the logic run has no recorded outcome, so what it left is not known; check what happened first. No link was issued.' using errcode = '23514';
    end if;
    select d.outcome_run_id is not null
           and (coalesce(jsonb_typeof(d.outcome->'class_kept') = 'object', false)
                or (coalesce((d.request->'temp_code'->'delete_after') = 'false'::jsonb, false) and coalesce((d.outcome ? 'job'), false)))
           and not exists (select 1 from public.switchboard_run_requests x
                            where x.user_id = d.user_id and x.base_page = 'remove_temp_code'
                              and (x.request->'removal_of'->>'request_id') = d.id::text
                              and ((jsonb_typeof(x.outcome->'remove'->'removed') = 'array' and ((x.outcome->'remove'->'removed') ? (d.request->'operation'->'class'->>'name')))
                                   -- 263: or found already gone by an earlier removal page.
                                   or (jsonb_typeof(x.outcome->'remove'->'already_gone') = 'array' and ((x.outcome->'remove'->'already_gone') ? (d.request->'operation'->'class'->>'name'))))),
           d.outcome_run_id is not null and coalesce((d.outcome->>'id_file') = 'left', false)
           and not exists (select 1 from public.switchboard_run_requests x
                            where x.user_id = d.user_id and x.base_page = 'remove_temp_code'
                              and (x.request->'removal_of'->>'request_id') = d.id::text
                              and ((x.outcome->'remove'->>'id_file') = 'deleted'
                                   -- 263: or the Id file found already gone (its name in already_gone).
                                   or exists (select 1 from jsonb_array_elements_text(case when jsonb_typeof(x.outcome->'remove'->'already_gone') = 'array' then x.outcome->'remove'->'already_gone' else '[]'::jsonb end) g
                                               where g like 'dataop-ids:%')))
      into v_left_cls, v_left_file
      from public.switchboard_run_requests d where d.id = (p_request->'removal_of'->>'request_id')::uuid;
    if not coalesce(v_left_cls, false) and not coalesce(v_left_file, false) then
      raise exception 'switchboard_queue_run_request: logic run % left nothing in production (its class and its Id file are gone); there is nothing to remove. No link was issued.', v_rm.id
        using errcode = '23514';
    end if;
    v_want := case when v_left_cls and v_left_file then array['find_kept_class', 'validate_removal', 'type_count', 'remove_class', 'delete_id_file', 'confirm_gone', 'save_results']
                   when v_left_cls then array['find_kept_class', 'validate_removal', 'type_count', 'remove_class', 'confirm_gone', 'save_results']
                   when v_left_file then array['find_kept_class', 'type_count', 'delete_id_file', 'confirm_gone', 'save_results'] end;
    if jsonb_array_length(p_request->'steps') <> cardinality(v_codes) or v_codes is distinct from v_want then
      raise exception 'switchboard_queue_run_request: a removal page removes only what the logic run left (%), so its steps are %, in that order. No link was issued.',
        case when v_left_cls and v_left_file then 'the class, its test class and the Id file' when v_left_cls then 'the class and its test class' else 'only the Id file' end,
        array_to_string(v_want, ', ') using errcode = '23514';
    end if;
    if v_left_cls then
      if jsonb_typeof(p_request->'temp_code') is distinct from 'object'
         or (case when jsonb_typeof(p_request->'temp_code') = 'object' then ((p_request->'temp_code') - 'removal_test'::text) <> '{}'::jsonb else true end)
         or (p_request->'temp_code'->'removal_test') is distinct from (v_rm.request->'temp_code'->'removal_test') then
        raise exception 'switchboard_queue_run_request: temp_code is {removal_test}, the logic run''s own (%). No link was issued.', coalesce(v_rm.request->'temp_code'->>'removal_test', 'none')
          using errcode = '23514';
      end if;
    elsif p_request ? 'temp_code' then
      raise exception 'switchboard_queue_run_request: leave temp_code out: with only the Id file left there is no removal to validate. No link was issued.' using errcode = '23514';
    end if;
    select r.id into v_other
      from public.switchboard_run_requests r
      join public.switchboard_run_links l on l.request_id = r.id
      join public.switchboard_actions a on a.id = l.action_id
     where r.user_id = v_user and r.base_page = 'remove_temp_code'
       and (r.request->'removal_of'->>'request_id') = v_rm.id::text
       and a.status = 'consumed' and (a.picked_up_at is not null or a.created_at >= now() - interval '15 minutes')
     limit 1;
    if v_other is not null then
      raise exception 'switchboard_queue_run_request: another removal page (request %) is removing this logic run''s code now; queue again once it ends. No link was issued.', v_other
        using errcode = '23514';
    end if;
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
    -- 261 (17.16 item 3): a logic run has no undo page; its undo is backup only.
    if (v_undone.request->'operation'->>'kind') = 'logic' then
      raise exception 'switchboard_queue_run_request: request % is a logic run, which has no undo page: its undo is backup only, from the backup on your PC. No link was issued.', v_undone.id
        using errcode = '23514';
    end if;
    -- 268 (sb3_runpages-w4p): nor has a run across several objects, whatever kind the undo itself names.
    if (v_undone.request->'operation'->>'kind') = 'multi' then
      raise exception 'switchboard_queue_run_request: request % is a run across several objects, which has no undo page. Its undo is backup only: the Ids of everything created are saved on your PC. No link was issued.', v_undone.id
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
    -- 261 (17.16 item 1): a logic run's prediction and its temporary class setting are what the pre-check checked too.
    if v_kind = 'logic' and (jsonb_strip_nulls(coalesce(p_request->'predicted', 'null'::jsonb)) is distinct from jsonb_strip_nulls(coalesce(v_pre.request->'predicted', 'null'::jsonb))) then
      v_why := v_why || 'the prediction'::text;
    end if;
    if v_kind = 'logic' and (jsonb_strip_nulls(coalesce(p_request->'temp_code', 'null'::jsonb)) is distinct from jsonb_strip_nulls(coalesce(v_pre.request->'temp_code', 'null'::jsonb))) then
      v_why := v_why || 'the temporary class setting'::text;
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
    -- 261 (O39): a logic run's write also needs its sandbox tests, and the code review written below.
    if v_kind = 'logic' and not exists (select 1 from jsonb_array_elements(v_copied) e where e->>'check' = 'tests') then
      raise exception 'switchboard_queue_run_request: the pre-check has no sandbox tests in use (run_sandbox_tests''s tests check); queue the logic run once they pass. No link was issued.'
        using errcode = '23514';
    end if;
  end if;
  -- 261 (O32): a logic data operation's code review goes in as evidence, checked above against the review itself.
  if v_cr_ev is not null then
    v_copied := v_copied || jsonb_build_array(v_cr_ev);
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
  return jsonb_build_object('request_id', v_id, 'version', 1,
                            'copied_checks', jsonb_array_length(v_copied) - case when v_cr_ev is not null then 1 else 0 end,
                            'code_review_recorded', v_cr_ev is not null,
                            'moved_sample', v_moved = 1);
end;
$$;
revoke all on function public.switchboard_queue_run_request(jsonb) from public, anon;
grant execute on function public.switchboard_queue_run_request(jsonb) to authenticated;

-- ============================================================================
-- 2. Comment: the function keeps its comment (a replace keeps it); this adds one sentence, once.
-- ============================================================================
do $$
declare
  v_old text;
begin
  v_old := coalesce(obj_description('public.switchboard_queue_run_request(jsonb)'::regprocedure, 'pg_proc'), '');
  if position('268:' in v_old) = 0 then
    execute format('comment on function %s is %L', 'public.switchboard_queue_run_request(jsonb)',
      btrim(v_old || ' 268: an undo of a run across several objects (operation kind multi), or one naming such a data operation in undo_of.request_id, is refused: that undo is backup only.'));
  end if;
end;
$$;

-- ============================================================================
-- 3. Smoke check: each new refusal reached, an undo of a single-object run still queues, then everything undone.
-- ============================================================================
-- Runs as Alex (auth.uid() from the JWT claims), on requests in smoke-268 projects that it makes. The multi data
-- operation is inserted by hand: only its row is read.
do $$
declare
  c_alex   constant uuid := '26f0707f-b586-4a3e-841c-8c313d6ab1e5';
  c_undo   constant jsonb := '{"page": "undo", "project_code": "smoke-268", "run_tag": "smoke-268-s1-ab12", "headline": "SMOKE CHECK: 268", "simulation": true,
    "problem": {"label": "P1", "sentence": "A smoke check."}, "side_effects": "None, a smoke check.",
    "orgs": [{"alias": "smoke-268-sb", "org_type": "sandbox", "role": "target"}],
    "selected_by": {"kind": "ids", "text": "The records the run created."}, "counts": {"undo_up_to": 3},
    "undo_of": {"run_tag": "smoke-268-s1-ab11", "stopped": false}, "steps": [{"code": "write"}]}';
  v_multi  uuid;
  v_insert uuid;
  v_msg    text;
  v_calls  integer := 0;
begin
  begin
    perform set_config('request.jwt.claim.sub', c_alex::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_alex, 'role', 'authenticated')::text, true);
    insert into public.switchboard_run_requests (user_id, project_code, page, base_page, simulation, pretend, request, evidence, total_count)
    values (c_alex, 'smoke-268', 'dataop', 'dataop', true, false,
            '{"operation": {"kind": "multi", "object": "Account", "steps": [{"object": "Account", "kind": "insert", "count": 2}, {"object": "Contact", "kind": "insert", "count": 1}]}}'::jsonb, '[]'::jsonb, 3)
    returning id into v_multi;
    insert into public.switchboard_run_requests (user_id, project_code, page, base_page, simulation, pretend, request, evidence, total_count)
    values (c_alex, 'smoke-268', 'dataop', 'dataop', true, false, '{"operation": {"kind": "insert", "object": "Account"}}'::jsonb, '[]'::jsonb, 3)
    returning id into v_insert;

    -- 3a. An undo whose own kind is multi.
    v_msg := null;
    begin
      perform public.switchboard_queue_run_request(c_undo || '{"operation": {"kind": "multi", "object": "Account"}}'::jsonb);
    exception when sqlstate '23514' then v_msg := sqlerrm;
    end;
    if coalesce(v_msg, '') not like '%a run across several objects has no undo page%' then
      raise exception 'smoke check: a multi undo was not refused (got %)', coalesce(v_msg, 'queued');
    end if;
    v_calls := v_calls + 1;

    -- 3b. An insert undo naming the multi data operation.
    v_msg := null;
    begin
      perform public.switchboard_queue_run_request(c_undo || jsonb_build_object('operation', '{"kind": "insert", "object": "Account"}'::jsonb,
        'undo_of', jsonb_build_object('run_tag', 'smoke-268-s1-ab11', 'stopped', false, 'request_id', v_multi)));
    exception when sqlstate '23514' then v_msg := sqlerrm;
    end;
    if coalesce(v_msg, '') not like '%is a run across several objects, which has no undo page%' then
      raise exception 'smoke check: an undo of a multi data operation was not refused (got %)', coalesce(v_msg, 'queued');
    end if;
    v_calls := v_calls + 1;

    -- 3c. An insert undo of an insert data operation still queues.
    perform public.switchboard_queue_run_request(c_undo || jsonb_build_object('operation', '{"kind": "insert", "object": "Account"}'::jsonb,
      'undo_of', jsonb_build_object('run_tag', 'smoke-268-s1-ab11', 'stopped', false, 'request_id', v_insert)));
    v_calls := v_calls + 1;

    raise exception 'multi_undo_smoke_undo';
  exception when others then
    if sqlerrm <> 'multi_undo_smoke_undo' then raise; end if;
  end;
  raise notice '268 smoke check: % calls as expected; everything undone.', v_calls;
end;
$$;

-- ============================================================================
-- 4. Result: must say CONFORMANT. Then run supabase/tests/sb3_runpages-w4p/1_multi_undo_test.sql with --test.
-- ============================================================================
select public.platform_check_conformance() as conformance;
