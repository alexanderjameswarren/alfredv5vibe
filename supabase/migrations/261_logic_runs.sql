-- 261 (numbered at s41 by claims.cmd number-migration), sb3_pages-h6v s41: the database side of the logic kind
-- (data runs' slice 4, O31 to O40) and of the remove_temp_code page.
-- Schema change: switchboard_run_requests' page and base_page checks take remove_temp_code; six functions replaced;
-- no column or data change.
-- Spec: docs/technical-spec-sb3_pages-h6v.md 17.16 (items 1 to 9, as updated at s40b) and 17.18.
-- Each replaced body is the live one (md5 of prosrc checked against live on 2026-11-29, s41: queue c81e209e (260),
-- correct 68ae1d04 (260), record_run_evidence 5548ba77 (258), consume 6817a1b0 (259), retry 3e73b331 (259),
-- record_run_outcome 5a4197b7 (259)), changed only for:
--   1. switchboard_queue_run_request: operation.kind logic on a pre-check and data operation (and a check page), with
--      what runContract's requestProblems checks first and the database must back: a filter only; operation.fields and
--      operation.class {name, test_class, files, commit, input} and nothing of an update's; one count, ids up to
--      50,000 records, else search; temp_code, its removal test never the class or its test class; predicted;
--      undo backup_only with cannot_undo; the agreed steps in order. code_review {review_id, commit}: the caller's
--      reviewed review of class.commit in the same project, required on a data operation, which keeps it as
--      code_review evidence and also needs the pre-check's tests in use; the prediction and temp_code are compared with
--      the pre-check's. No undo page for a logic run, and undo_of naming one is refused. Page remove_temp_code:
--      one production org; operation {kind remove_class, object, object_label, class {name, test_class, files,
--      commit}}; removal_of {request_id, run_tag} naming the caller's logic data operation, whose object, class,
--      commit, target org and removal test it must carry; its steps follow what that run left (its outcome's
--      class_kept or a kept class setting, its id_file "left", less what earlier removal pages removed), refused when
--      nothing is left or another removal page for it runs. remove_class goes on that page only.
--   2. switchboard_correct_run_request: a logic run refuses value, file, records and field edits (a field edit is a
--      code correction); its code edit reruns the rehearsal, code_review and tests, needs code_review of the new
--      class.commit (reviewed, same project), brought in as evidence on a data operation, and supersedes the
--      request's reviews of other commits and its old named review. A removal page takes wording and allows only.
--   3. switchboard_record_run_evidence: the tests check {check: tests, org: sandbox, count (1 or more), commit?}, from
--      a logic run's pre-check only, its count kept; on a logic run every check's commit is the class's; a logic data
--      operation's correction returns once tests and code_review are in use too.
--   4. switchboard_consume_run_link: a logic data operation needs tests and code_review in use, each commit-bearing
--      check at class.commit, and its review still reviewed; a removal page re-checks what is left and that no other
--      removal page for that run is running.
--   5. switchboard_retry_run: a removal page's resend re-checks what is left.
--   6. switchboard_record_run_outcome: base_page remove_temp_code; a logic data operation's job, input, class_kept and
--      id_file, and a removal page's remove {removed, test_count, id_file}, each checked; job, class_kept and id_file
--      refused on any other write; still_left {class, id_file} added to both outcomes.
--   switchboard_run_preview is unchanged: removal_of, temp_code, predicted and code_review are in the request, and
--   the outcome (still_left with it) shows on its own link as before.
-- Tables: queue reads switchboard_run_requests, switchboard_run_links, switchboard_actions and
-- switchboard_code_reviews, and writes switchboard_run_requests and switchboard_run_samples; correct reads and writes
-- switchboard_run_requests, switchboard_run_links, switchboard_actions, switchboard_runs and switchboard_code_reviews;
-- record_run_evidence reads switchboard_runs, switchboard_actions and switchboard_run_links and writes
-- switchboard_run_requests; consume and retry read switchboard_run_requests, switchboard_run_links,
-- switchboard_actions, switchboard_runs and switchboard_code_reviews and write switchboard_actions, switchboard_runs
-- and switchboard_run_links; record_run_outcome reads switchboard_runs, switchboard_actions and switchboard_run_links
-- and writes switchboard_run_requests.
-- Grants as before: queue, correct, consume and retry to authenticated; record_run_evidence and record_run_outcome to
-- service_role only; none to public or anon (revoked again below).
-- Ends with a smoke check (section 8) that calls each changed function past every changed line and undoes
-- everything, then the conformance check. Then supabase/tests/sb3_pages-h6v/12_logic_runs_test.sql runs with --test.

-- ============================================================================
-- 0. switchboard_run_requests: page and base_page take remove_temp_code.
-- ============================================================================
-- Both checks as live (read at s41), with remove_temp_code added; every row already meets them.
alter table public.switchboard_run_requests drop constraint switchboard_run_requests_page_check;
alter table public.switchboard_run_requests add constraint switchboard_run_requests_page_check
  check (page = any (array['precheck', 'dataop', 'undo', 'correction', 'check', 'delete_test_data', 'remove_temp_code']));
alter table public.switchboard_run_requests drop constraint switchboard_run_requests_base_page_check;
alter table public.switchboard_run_requests add constraint switchboard_run_requests_base_page_check
  check (base_page = any (array['precheck', 'dataop', 'undo', 'check', 'delete_test_data', 'remove_temp_code']));

-- ============================================================================
-- 1. switchboard_queue_run_request: 260's, with the logic kind, remove_temp_code, no undo page for a logic run, and the code review as evidence.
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
        v_cr_ev := jsonb_build_object('check', 'code_review', 'org', 'production', 'passed_at', now(), 'commit', v_rv.commit, 'review_id', v_rv.id::text);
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
                              and jsonb_typeof(x.outcome->'remove'->'removed') = 'array'
                              and ((x.outcome->'remove'->'removed') ? (d.request->'operation'->'class'->>'name'))),
           d.outcome_run_id is not null and coalesce((d.outcome->>'id_file') = 'left', false)
           and not exists (select 1 from public.switchboard_run_requests x
                            where x.user_id = d.user_id and x.base_page = 'remove_temp_code'
                              and (x.request->'removal_of'->>'request_id') = d.id::text
                              and (x.outcome->'remove'->>'id_file') = 'deleted')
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
-- 2. switchboard_correct_run_request: 260's, with a logic run's edit kinds and its code correction.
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
  -- 261: a logic run's code correction.
  v_logic   boolean;
  v_rv      public.switchboard_code_reviews;
  v_cr_ev   jsonb;
  v_commit  text;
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
  -- s35: a delete page writes too. 261: so does a removal page.
  if v_row.base_page in ('dataop', 'undo', 'delete_test_data', 'remove_temp_code') then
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
  -- 261 (17.16 item 6): a logic run's edit kinds. Its class sets the fields on what the filter matches, so there is no
  -- value, file or records (Id list) edit, and a field edit changes the class: a code correction. A code correction
  -- reruns the rehearsal, the code review and the sandbox tests (confirm_sandbox_code and run_sandbox_tests ran on the
  -- old commit); its new code review, of the new commit and already reviewed, comes in as evidence.
  v_logic := (v_row.request->'operation'->>'kind') = 'logic';
  if v_logic and p_edit_kind = 'field' then
    raise exception 'switchboard_correct_run_request: a logic run has no field edit; changing the fields changes the class, so it is a code correction (edit kind code), with a new code review. No link was issued.'
      using errcode = '23514';
  end if;
  if v_logic and p_edit_kind in ('value', 'file', 'records') then
    raise exception 'switchboard_correct_run_request: a logic run has no % edit; the class sets the fields, on what the filter matches. No link was issued.', p_edit_kind
      using errcode = '23514';
  end if;
  if v_logic and p_edit_kind = 'code' then
    v_reruns := array['rehearsal', 'code_review', 'tests'];
    v_commit := p_request->'operation'->'class'->>'commit';
    if coalesce(v_commit, '') !~ '^[0-9a-f]{7,40}$' then
      raise exception 'switchboard_correct_run_request: a logic run''s code correction names the new commit as operation.class.commit. No link was issued.' using errcode = '23514';
    end if;
    if jsonb_typeof(p_request->'code_review') is distinct from 'object' then
      raise exception 'switchboard_correct_run_request: a logic run''s code correction names its new code review: code_review {review_id (a lower-case uuid), commit}, the commit operation.class.commit. No link was issued.'
        using errcode = '23514';
    end if;
    if ((p_request->'code_review') - array['review_id', 'commit']) <> '{}'::jsonb
       or jsonb_typeof(p_request->'code_review'->'review_id') is distinct from 'string'
       or (p_request->'code_review'->>'review_id') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       or (p_request->'code_review'->>'commit') is distinct from v_commit then
      raise exception 'switchboard_correct_run_request: a logic run''s code correction names its new code review: code_review {review_id (a lower-case uuid), commit}, the commit operation.class.commit. No link was issued.'
        using errcode = '23514';
    end if;
    select * into v_rv from public.switchboard_code_reviews
     where id = (p_request->'code_review'->>'review_id')::uuid and user_id = v_user;
    if not found then
      raise exception 'switchboard_correct_run_request: no such code review (%) for code_review.review_id. No link was issued.', p_request->'code_review'->>'review_id'
        using errcode = 'P0002';
    end if;
    if v_rv.commit <> v_commit or v_rv.status <> 'reviewed' then
      raise exception 'switchboard_correct_run_request: code review % is of commit % and %; a logic run''s code correction needs a reviewed review of %. No link was issued.', v_rv.id, v_rv.commit, v_rv.status, v_commit
        using errcode = '23514';
    end if;
    if not exists (select 1 from public.switchboard_run_requests r where r.id = v_rv.request_id and r.user_id = v_user and r.project_code = v_row.project_code) then
      raise exception 'switchboard_correct_run_request: code review % belongs to another project. No link was issued.', v_rv.id using errcode = '23514';
    end if;
    -- A data operation's checks come back with it in use; a pre-check's never had one.
    if v_row.base_page = 'dataop' then
      v_cr_ev := jsonb_build_object('check', 'code_review', 'org', 'production', 'passed_at', now(), 'commit', v_rv.commit, 'review_id', v_rv.id::text);
    end if;
  end if;
  -- 261 (cold review): whatever the edit kind, a corrected logic run keeps the queue's rules: a filter only, one count,
  -- the input following it, the class in its shape, temp_code and predicted present, undo backup only with cannot_undo.
  -- A records_filter edit takes selected_by, counts and undo out of the comparison, and a code edit the class's files and
  -- the prediction, so they are checked again here.
  if v_logic then
    if (p_request->'selected_by'->>'kind') is distinct from 'filter' then
      raise exception 'switchboard_correct_run_request: a logic run selects by a filter only, never by ids or a file. No link was issued.' using errcode = '23514';
    end if;
    if jsonb_typeof(p_request->'counts'->'expected') is distinct from 'number' or (p_request->'counts'->'expected')::text !~ '^[1-9][0-9]{0,8}$'
       or (((p_request->'counts') ? 'total') and (p_request->'counts'->'total') is distinct from (p_request->'counts'->'expected')) then
      raise exception 'switchboard_correct_run_request: a logic run has one count, counts.expected, a whole number of 1 or more. No link was issued.' using errcode = '23514';
    end if;
    if jsonb_typeof(p_request->'operation'->'class') is distinct from 'object' then
      raise exception 'switchboard_correct_run_request: a logic run keeps operation.class {name, test_class, files, commit, input}. No link was issued.' using errcode = '23514';
    end if;
    if ((p_request->'operation'->'class') - array['name', 'test_class', 'files', 'commit', 'input']) <> '{}'::jsonb
       or jsonb_typeof(p_request->'operation'->'class'->'files') is distinct from 'array'
       or jsonb_array_length(p_request->'operation'->'class'->'files') = 0
       or exists (select 1 from jsonb_array_elements(p_request->'operation'->'class'->'files') f
                   where jsonb_typeof(f) <> 'string' or (f #>> '{}') !~ '^[A-Za-z0-9_./-]+$'
                      or (f #>> '{}') like '/%' or (f #>> '{}') ~ '(^|/)\.\.(/|$)')
       or coalesce(p_request->'operation'->'class'->>'commit', '') !~ '^[0-9a-f]{7,40}$'
       or coalesce(p_request->'operation'->'class'->>'input', '') not in ('ids', 'search')
       or (((p_request->'counts'->>'expected')::bigint <= 50000) <> ((p_request->'operation'->'class'->>'input') = 'ids')) then
      raise exception 'switchboard_correct_run_request: a logic run''s class is {name, test_class, files (repo paths), commit, input}, input ids up to 50,000 records, else search. No link was issued.'
        using errcode = '23514';
    end if;
    if jsonb_typeof(p_request->'temp_code') is distinct from 'object'
       or jsonb_typeof(p_request->'predicted') is distinct from 'object'
       or jsonb_typeof(p_request->'predicted'->'test_records') is distinct from 'array'
       or jsonb_array_length(p_request->'predicted'->'test_records') = 0
       or jsonb_typeof(p_request->'predicted'->'counts') is distinct from 'object' then
      raise exception 'switchboard_correct_run_request: a logic run keeps temp_code and predicted {test_records, counts}. No link was issued.' using errcode = '23514';
    end if;
    if jsonb_typeof(p_request->'undo') is distinct from 'object'
       or (p_request->'undo'->>'level') is distinct from 'backup_only'
       or jsonb_typeof(p_request->'undo'->'cannot_undo') is distinct from 'array'
       or jsonb_array_length(p_request->'undo'->'cannot_undo') = 0
       or exists (select 1 from jsonb_array_elements(p_request->'undo'->'cannot_undo') x where jsonb_typeof(x) <> 'string' or btrim(x #>> '{}') = '') then
      raise exception 'switchboard_correct_run_request: a logic run''s undo stays {level: backup_only, cannot_undo: [one or more sentences]}. No link was issued.' using errcode = '23514';
    end if;
  end if;
  -- 261: a removal page is as the logic run left it, taken from that request; only its wording changes, as a delete
  -- page's.
  if v_row.base_page = 'remove_temp_code' and p_edit_kind not in ('wording', 'allows') then
    raise exception 'switchboard_correct_run_request: a removal page changes only its wording, so a % edit is refused; queue a new removal page instead. No link was issued.', p_edit_kind
      using errcode = '23514';
  end if;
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
    -- 261: a logic run's code is its class's commit and files, its code review and its prediction.
    if v_logic then
      v_n := ((v_n #- '{operation,class,commit}') #- '{operation,class,files}') - array['code_review', 'predicted'];
      v_o := ((v_o #- '{operation,class,commit}') #- '{operation,class,files}') - array['code_review', 'predicted'];
    end if;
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
         -- 261: a logic run's code correction brings its new code review in, in use, beside the voided one.
         evidence     = (select coalesce(jsonb_agg(case when e->>'check' = any(v_reruns) then e || '{"voided": true}'::jsonb else e end), '[]'::jsonb)
                           from jsonb_array_elements(v_row.evidence) e)
                        || case when v_cr_ev is not null then jsonb_build_array(v_cr_ev) else '[]'::jsonb end,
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
  -- 261: a logic run's reviews of any other commit are superseded the same way, its old named review among them.
  if p_edit_kind = 'code' and v_logic then
    update public.switchboard_code_reviews
       set status = 'superseded', superseded_by = v_commit, updated_at = now()
     where user_id = v_user and status <> 'superseded' and commit <> v_commit
       and (request_id = v_row.id or id::text = (v_row.request->'code_review'->>'review_id'));
  end if;
  if p_edit_kind = 'code' and coalesce(p_request->'code'->>'commit', '') ~ '^[0-9a-f]{7,40}$' then
    update public.switchboard_code_reviews
       set status = 'superseded', superseded_by = p_request->'code'->>'commit', updated_at = now()
     where request_id = v_row.id and status <> 'superseded' and commit <> p_request->'code'->>'commit';
  end if;
  return jsonb_build_object('request_id', v_row.id, 'version', v_row.version + 1, 'voided_checks', v_voided, 'voided_links', v_links);
end;
$$;
revoke all on function public.switchboard_correct_run_request(uuid, text, jsonb, jsonb) from public, anon;
grant execute on function public.switchboard_correct_run_request(uuid, text, jsonb, jsonb) to authenticated;

-- ============================================================================
-- 3. switchboard_record_run_evidence: 258's, with the tests check and its count.
-- ============================================================================
create or replace function public.switchboard_record_run_evidence(p_run_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  -- 261 (O39): tests, a logic run's sandbox tests, with how many passed.
  c_names  constant text[] := array['count', 'login', 'automation', 'backup', 'sample', 'rehearsal', 'tests'];
  c_write  constant text[] := array['count', 'login', 'automation', 'backup', 'rehearsal'];
  v_run    public.switchboard_runs;
  v_action public.switchboard_actions;
  v_linkid uuid;
  v_link   public.switchboard_run_links;
  v_row    public.switchboard_run_requests;
  v_fresh  jsonb;
  v_names  text[];
  v_evid   jsonb;
  v_back   boolean;
  v_page   text;
  v_req    jsonb;
  v_steps  jsonb;
  v_failed boolean;
  v_void   text[];
  v_logic  boolean;
begin
  select * into v_run from public.switchboard_runs where id = p_run_id;
  if not found then
    raise exception 'switchboard_record_run_evidence: no such run.' using errcode = 'P0002';
  end if;
  select * into v_action from public.switchboard_actions where id = v_run.action_id and user_id = v_run.user_id;
  if v_action.id is null or v_action.kind <> 'sf_run' then
    raise exception 'switchboard_record_run_evidence: that run is not a run page''s (sf_run) run.' using errcode = '23514';
  end if;
  -- s26: a pretend run is accepted here; it must be on a pretend request (checked below, once the request is read).
  if v_run.mode not in ('real', 'pretend') or v_run.finished_at is null then
    raise exception 'switchboard_record_run_evidence: the run has not finished.' using errcode = '55000';
  end if;
  -- s31 (item b, 15.3): a pre-check that stopped at the sandbox rehearsal reports {ok: true, pass: false,
  -- failed_check: 'rehearsal', checks: [the production checks that passed]}. Those are kept; any rehearsal still in
  -- use is voided. failed_check is only 'rehearsal', and only on such a result.
  v_failed := coalesce((v_run.result->'ok') = 'true'::jsonb
                       and (v_run.result->'pass') = 'false'::jsonb
                       and (v_run.result->'failed_check') = '"rehearsal"'::jsonb, false);
  if coalesce(v_run.result ? 'failed_check', false) and not v_failed then
    raise exception 'switchboard_record_run_evidence: failed_check is only "rehearsal", on a result with ok true and pass false; no evidence is recorded.' using errcode = '23514';
  end if;
  if not v_failed
     and (coalesce(v_run.result->'ok', 'false'::jsonb) <> 'true'::jsonb or coalesce(v_run.result->'pass', 'false'::jsonb) <> 'true'::jsonb) then
    raise exception 'switchboard_record_run_evidence: the run did not pass; no evidence is recorded.' using errcode = '55000';
  end if;
  if jsonb_typeof(v_run.result->'checks') is distinct from 'array' or jsonb_array_length(v_run.result->'checks') = 0 then
    raise exception 'switchboard_record_run_evidence: the run''s result names no checks.' using errcode = '23514';
  end if;
  if exists (select 1 from jsonb_array_elements(v_run.result->'checks') c
              where jsonb_typeof(c) is distinct from 'object'
                 or not coalesce(c->>'check' = any(c_names), false)
                 or coalesce(c->>'org', '') not in ('production', 'sandbox')
                 or (c ? 'commit' and coalesce(c->>'commit', '') !~ '^[0-9a-f]{7,40}$')
                 or (c - array['check', 'org', 'commit', 'count']) <> '{}'::jsonb
                 -- 261 (O39): count goes only on tests, which runs on the sandbox and counts 1 or more tests.
                 or ((c->>'check') <> 'tests' and (c ? 'count'))
                 or ((c->>'check') = 'tests' and ((c->>'org') is distinct from 'sandbox' or jsonb_typeof(c->'count') is distinct from 'number'
                                                 or (c->'count')::text !~ '^[1-9][0-9]{0,8}$'))) then
    raise exception 'switchboard_record_run_evidence: the run''s result has a check that isn''t {check, org, commit?}, or tests that isn''t {check: tests, org: sandbox, count, commit?}.' using errcode = '23514';
  end if;
  if v_failed and exists (select 1 from jsonb_array_elements(v_run.result->'checks') c where c->>'check' = 'rehearsal') then
    raise exception 'switchboard_record_run_evidence: a run that failed at the rehearsal never records a rehearsal; list only the production checks that passed. No evidence is recorded.' using errcode = '23514';
  end if;

  -- The link and its request, locked request first, as the link functions do.
  v_linkid := (v_action.payload->>'link_id')::uuid;
  select * into v_link from public.switchboard_run_links where id = v_linkid and user_id = v_run.user_id;
  if v_link.id is null then
    raise exception 'switchboard_record_run_evidence: no link for that run.' using errcode = 'P0002';
  end if;
  select * into v_row from public.switchboard_run_requests where id = v_link.request_id for update;
  select * into v_link from public.switchboard_run_links where id = v_linkid for update;
  if v_row.simulation and not v_row.pretend then
    raise exception 'switchboard_record_run_evidence: a simulation records no evidence.' using errcode = '55000';
  end if;
  -- 261 (O39, 17.16 item 4): the tests check comes only from a logic run's pre-check, and any check carrying a commit
  -- there is at the class's commit.
  v_logic := (v_row.request->'operation'->>'kind') = 'logic';
  if not v_logic and exists (select 1 from jsonb_array_elements(v_run.result->'checks') c where (c->>'check') = 'tests') then
    raise exception 'switchboard_record_run_evidence: a tests check comes only from a logic run''s pre-check; no evidence is recorded.' using errcode = '23514';
  end if;
  if v_logic and exists (select 1 from jsonb_array_elements(v_run.result->'checks') c
                          where (c ? 'commit') and (c->>'commit') is distinct from (v_row.request->'operation'->'class'->>'commit')) then
    raise exception 'switchboard_record_run_evidence: a check is at another commit than the logic run''s class (%); no evidence is recorded.', v_row.request->'operation'->'class'->>'commit'
      using errcode = '23514';
  end if;
  -- s26: made-up evidence only on a pretend request, and a pretend request's evidence only from a pretend run.
  if (v_run.mode = 'pretend') <> v_row.pretend then
    raise exception 'switchboard_record_run_evidence: a pretend run records evidence only on a pretend request, and a pretend request only from a pretend run; no evidence is recorded.' using errcode = '55000';
  end if;
  if v_link.voided_at is not null or v_link.request_version <> v_row.version then
    raise exception 'switchboard_record_run_evidence: the link is voided or for an older version of the request; no evidence is recorded.' using errcode = '55000';
  end if;
  -- The run must be the link's pre-check: its approval on a pre-check page (or a pre-check's correction), or its rerun
  -- (a write's correction Approve is one, s12). A data operation's own run is never evidence.
  if not (v_action.id = v_link.rerun_action_id
          or (v_action.id = v_link.action_id
              and (v_row.page = 'precheck' or (v_row.page = 'correction' and v_row.base_page = 'precheck')))) then
    raise exception 'switchboard_record_run_evidence: that run is not this link''s pre-check or rerun.' using errcode = '55000';
  end if;
  if v_row.corrected_at is not null and v_run.finished_at < v_row.corrected_at then
    raise exception 'switchboard_record_run_evidence: the run finished before the request was corrected; no evidence is recorded.' using errcode = '55000';
  end if;
  if exists (select 1 from jsonb_array_elements(v_row.evidence) e where e->>'run_id' = v_run.id::text) then
    return jsonb_build_object('recorded', 0, 'already', true, 'request_id', v_row.id, 'page', v_row.page, 'rehearsal_failed', v_failed);
  end if;
  -- Each check once per result, and never older than the evidence it would replace.
  if (select count(distinct c->>'check') from jsonb_array_elements(v_run.result->'checks') c) <> jsonb_array_length(v_run.result->'checks') then
    raise exception 'switchboard_record_run_evidence: the run''s result names a check twice.' using errcode = '23514';
  end if;
  -- s31: the checks this run replaces: its own, and on a rehearsal failure the rehearsal too.
  select array_agg(c->>'check') || (case when v_failed then array['rehearsal'] else array[]::text[] end)
    into v_void
    from jsonb_array_elements(v_run.result->'checks') c;
  if exists (select 1 from jsonb_array_elements(v_row.evidence) e
              where e->>'check' = any(v_void) and coalesce((e->>'voided')::boolean, false) = false
                and (e->>'passed_at')::timestamptz > v_run.finished_at) then
    raise exception 'switchboard_record_run_evidence: newer evidence for these checks is already in use; an older run never replaces it.' using errcode = '55000';
  end if;

  select jsonb_agg(jsonb_build_object('check', c->>'check', 'org', c->>'org', 'passed_at', v_run.finished_at, 'run_id', v_run.id)
                   || case when c ? 'commit' then jsonb_build_object('commit', c->>'commit') else '{}'::jsonb end
                   || case when c ? 'count' then jsonb_build_object('count', c->'count') else '{}'::jsonb end),
         array_agg(c->>'check')
    into v_fresh, v_names
    from jsonb_array_elements(v_run.result->'checks') c;
  -- Older entries for the same checks stay, voided; the new ones are in use. s31: on a rehearsal failure the
  -- rehearsal in use is voided too, and none replaces it.
  select coalesce(jsonb_agg(case when e->>'check' = any(v_void) and coalesce((e->>'voided')::boolean, false) = false
                                 then e || '{"voided": true}'::jsonb else e end), '[]'::jsonb) || v_fresh
    into v_evid
    from jsonb_array_elements(v_row.evidence) e;
  -- A correction returns to its base page once every check it voided is in use again, and, for a data operation,
  -- every check a write needs. Its page key follows, so its fingerprint changes and an open page previews again.
  v_back := v_row.page = 'correction'
    and not exists (select 1 from jsonb_array_elements(v_evid) e
                     where coalesce((e->>'voided')::boolean, false)
                       and not exists (select 1 from jsonb_array_elements(v_evid) f
                                        where f->>'check' = e->>'check' and coalesce((f->>'voided')::boolean, false) = false))
    and (v_row.base_page <> 'dataop'
         or not exists (select 1 from unnest(c_write || case when v_logic then array['tests', 'code_review'] else array[]::text[] end) w
                         where not exists (select 1 from jsonb_array_elements(v_evid) f
                                            where f->>'check' = w and coalesce((f->>'voided')::boolean, false) = false)));
  v_page := case when v_back then v_row.base_page else v_row.page end;
  v_req := v_row.request;
  if v_back then
    v_req := v_req || jsonb_build_object('page', v_page);
    -- 252: the request's own steps and phases come back, kept by switchboard_correct_run_request. A multi-object
    -- run's write_step entries take their object, kind and count from operation.steps, in order, so a records
    -- correction's step counts carry through. A request corrected before 252 has no base_steps: it keeps its steps.
    if jsonb_typeof(v_req->'base_steps') = 'array' then
      select coalesce(jsonb_agg(case when x.s->>'code' = 'write_step'
                                          and jsonb_typeof(v_req->'operation'->'steps'->(x.wn::int - 1)) = 'object'
                                     then x.s || jsonb_strip_nulls(jsonb_build_object(
                                                   'object', v_req->'operation'->'steps'->(x.wn::int - 1)->'object',
                                                   'kind',   v_req->'operation'->'steps'->(x.wn::int - 1)->'kind',
                                                   'count',  v_req->'operation'->'steps'->(x.wn::int - 1)->'count'))
                                     else x.s end order by x.ord), '[]'::jsonb)
        into v_steps
        from (select t.s, t.ord,
                     count(*) filter (where t.s->>'code' = 'write_step') over (order by t.ord) as wn
                from jsonb_array_elements(v_req->'base_steps') with ordinality t(s, ord)) x;
      v_req := (v_req - array['steps', 'phases']) || jsonb_build_object('steps', v_steps)
               || case when jsonb_typeof(v_req->'base_phases') = 'array' then jsonb_build_object('phases', v_req->'base_phases') else '{}'::jsonb end;
    end if;
    v_req := v_req - array['base_steps', 'base_phases'];
  end if;
  update public.switchboard_run_requests
     set evidence = v_evid,
         page = v_page,
         request = v_req,
         updated_at = now()
   where id = v_row.id;
  return jsonb_build_object('recorded', jsonb_array_length(v_fresh), 'already', false, 'request_id', v_row.id, 'page', v_page,
                            'rehearsal_failed', v_failed);
end;
$$;
revoke all on function public.switchboard_record_run_evidence(uuid) from public, anon, authenticated;
grant execute on function public.switchboard_record_run_evidence(uuid) to service_role;

-- ============================================================================
-- 4. switchboard_consume_run_link: 259's, with a logic run's checks and code, and the removal page's re-check.
-- ============================================================================
create or replace function public.switchboard_consume_run_link(p_token text, p_fingerprint text, p_desktop jsonb,
                                                               p_count integer default null, p_mode text default 'approve')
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
  v_expired boolean;
  v_newest  public.switchboard_actions;
  v_reason  text;
  v_stuck   boolean := false;
  v_action  uuid;
  v_live    uuid;
  v_req     uuid;
  v_future  boolean;
  v_missing text[];
  v_failed  integer;
  v_as_rerun boolean;
  v_other   uuid;
  v_tp      public.switchboard_run_requests;
  v_sum     bigint;
  v_ids     uuid[];
  v_sbok    boolean;
  -- 261: the logic kind and the removal page.
  v_logic   boolean;
  v_commit  text;
  v_rm      public.switchboard_run_requests;
  v_left_cls boolean;
  v_left_file boolean;
  v_want    text[];
  v_codes   text[];
  -- The checks a data operation's write needs, each passed and not voided (the pre-check and rehearsal, spec 3.2 a).
  c_write_checks constant text[] := array['count', 'login', 'automation', 'backup', 'rehearsal'];
begin
  if v_user is null then
    raise exception 'switchboard_consume_run_link: no signed-in user.' using errcode = '28000';
  end if;
  if p_mode is null or p_mode not in ('approve', 'rerun') then
    raise exception 'switchboard_consume_run_link: p_mode is approve or rerun.' using errcode = '22023';
  end if;
  -- Locks in the same order as switchboard_correct_run_request (the request, then its links), so the two never
  -- deadlock: of two clicks at once, the second waits and then sees the first one's use.
  select request_id into v_req from public.switchboard_run_links
   where token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex') and user_id = v_user;
  if v_req is null then
    raise exception 'switchboard_consume_run_link: no such link.' using errcode = 'P0002';
  end if;
  select * into v_row from public.switchboard_run_requests where id = v_req for update;
  select * into v_link from public.switchboard_run_links
   where token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex') and user_id = v_user
   for update;
  if v_link.voided_at is not null then
    raise exception 'switchboard_consume_run_link: this link was voided (%). Nothing was approved.', v_link.void_reason using errcode = '55000';
  end if;
  if v_link.review_id is not null then
    raise exception 'switchboard_consume_run_link: a code review link approves no run.' using errcode = '55000';
  end if;
  if v_row.version <> v_link.request_version then
    raise exception 'switchboard_consume_run_link: the request was corrected since this link was issued. Nothing was approved.' using errcode = '55000';
  end if;
  if p_fingerprint is distinct from public.switchboard_fingerprint(v_row.request || jsonb_build_object('version', v_row.version)) then
    raise exception 'switchboard_consume_run_link: the page you approved is not the current request; reload it. Nothing was approved.' using errcode = '55000';
  end if;

  -- The checks, against now: 24 hours from the oldest evidence still in use. An undo has none (Alex, s6).
  select min((e->>'passed_at')::timestamptz) + interval '24 hours',
         coalesce(bool_or((e->>'passed_at')::timestamptz > now()), false)
    into v_until, v_future
    from jsonb_array_elements(v_row.evidence) e
   where e ? 'passed_at' and coalesce((e->>'voided')::boolean, false) = false;
  v_expired := v_row.page <> 'undo' and v_until is not null and v_until <= now();
  v_logic := (v_row.request->'operation'->>'kind') = 'logic';
  v_commit := v_row.request->'operation'->'class'->>'commit';
  -- 261 (O32, O39): a logic run's write also needs its sandbox tests and its code review.
  select coalesce(array_agg(c), '{}') into v_missing
    from unnest(c_write_checks || case when v_logic then array['tests', 'code_review'] else array[]::text[] end) c
   where not exists (select 1 from jsonb_array_elements(v_row.evidence) e
                      where e->>'check' = c and e ? 'passed_at' and coalesce((e->>'voided')::boolean, false) = false);

  -- The newest action for this link, and whether it never started (4.5): such a link counts as unused for the rerun
  -- (Alex, s6b).
  select * into v_newest from public.switchboard_actions
   where user_id = v_user and kind = 'sf_run' and payload->>'link_id' = v_link.id::text
   order by created_at desc, id desc limit 1;
  if v_newest.id is not null then
    select r.failure_reason into v_reason from public.switchboard_runs r
     where r.action_id = v_newest.id order by r.started_at desc limit 1;
    v_stuck := coalesce(v_reason = 'expired_not_picked_up', false)
               or (v_newest.status = 'consumed' and v_newest.picked_up_at is null
                   and v_newest.created_at < now() - interval '15 minutes');
  end if;

  -- s12: a correction page's Approve runs its reruns, not the write, so for a write (base page dataop or undo) it is
  -- recorded like a rerun: the link stays unused, and approves the write once the reruns pass and the request is back
  -- on its base page. A pre-check's correction has no write to come: its Approve spends the link, as in 250.
  v_as_rerun := p_mode = 'rerun' or (v_row.page = 'correction' and v_row.base_page in ('dataop', 'undo'));

  if v_future then
    raise exception 'switchboard_consume_run_link: a check is dated in the future; the evidence is wrong. Nothing was approved.' using errcode = '55000';
  end if;
  if p_mode = 'approve' then
    if v_link.used_at is not null then
      raise exception 'switchboard_consume_run_link: this link has already been used.' using errcode = '55000';
    end if;
    -- A request version is approved once, whichever of its links is clicked.
    if exists (select 1 from public.switchboard_run_links
                where request_id = v_row.id and request_version = v_row.version and id <> v_link.id
                  and review_id is null and used_at is not null) then
      raise exception 'switchboard_consume_run_link: this request was already approved through another link.' using errcode = '55000';
    end if;
    if v_expired then
      raise exception 'switchboard_consume_run_link: the checks expired at %; run the pre-check and rehearsal again. Nothing was approved.', v_until
        using errcode = '55000';
    end if;
    -- s12: a correction's reruns, approved and unfinished, wait; a second Approve is refused until they finish.
    if v_as_rerun and v_link.rerun_action_id is not null
       and exists (select 1 from public.switchboard_actions
                    where id = v_link.rerun_action_id and status = 'consumed'
                      and (picked_up_at is not null or created_at >= now() - interval '15 minutes')) then
      raise exception 'switchboard_consume_run_link: the corrected checks were already approved at %; they are still running.', v_link.rerun_at
        using errcode = '55000';
    end if;
    -- A write needs every check its pre-check makes, each passed and in use (a correction page approves its reruns,
    -- not the write; its request returns to its base page once they pass).
    if v_row.page = 'dataop' and (v_until is null or cardinality(v_missing) > 0) then
      raise exception 'switchboard_consume_run_link: not every check has passed (missing %); a data operation needs its pre-check. Nothing was approved.',
        array_to_string(v_missing, ', ') using errcode = '55000';
    end if;
    if v_row.page = 'undo' and v_row.request->'operation'->>'kind' = 'delete'
       and coalesce((v_row.request->'undo_of'->>'deadline')::timestamptz <= now(), true) then
      raise exception 'switchboard_consume_run_link: the undo deadline has passed (%). No undo is offered.', coalesce(v_row.request->'undo_of'->>'deadline_reason', 'no deadline')
        using errcode = '55000';
    end if;
    if v_row.page in ('dataop', 'undo', 'delete_test_data') and p_count is distinct from v_row.total_count then
      raise exception 'switchboard_consume_run_link: the count approved (%) is not the request''s count (%). Nothing was approved.', p_count, v_row.total_count
        using errcode = '55000';
    end if;
    -- s35 (O24, 17.2): a delete page approves only while its one org is a sandbox target and the pre-check's kept sets
    -- not yet deleted are exactly the ones it was queued for, their sum its count. The pre-check is locked after this
    -- request and its link, as the outcome locks it; nothing locks a pre-check and then a delete page.
    if v_row.page = 'delete_test_data' then
      if (case when jsonb_typeof(v_row.request->'orgs') = 'array' then jsonb_array_length(v_row.request->'orgs') else 0 end) <> 1
         or (v_row.request->'orgs'->0->>'org_type') is distinct from 'sandbox'
         or (v_row.request->'orgs'->0->>'role') is distinct from 'target' then
        raise exception 'switchboard_consume_run_link: a delete page runs on one sandbox only, and this one names another org. Nothing was approved.' using errcode = '55000';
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
        raise exception 'switchboard_consume_run_link: the kept TEST records changed since this delete page was queued (% now, % on the page); queue a new delete page. Nothing was approved.', v_sum, v_row.total_count
          using errcode = '55000';
      end if;
      if not v_sbok then
        raise exception 'switchboard_consume_run_link: the TEST records were kept in another sandbox than this page''s org. Nothing was approved.' using errcode = '55000';
      end if;
    end if;
    -- Code: the data operation runs only the commit that was rehearsed and reviewed (part 5 "Code changed").
    -- The rehearsal is proved by its evidence carrying the commit, never by the chat's code.rehearsed_at.
    if v_row.page = 'dataop' and v_row.request ? 'code' then
      if not exists (select 1 from jsonb_array_elements(v_row.evidence) e
                      where e->>'check' = 'rehearsal' and coalesce((e->>'voided')::boolean, false) = false
                        and e->>'commit' = v_row.request->'code'->>'commit')
         or not exists (select 1 from public.switchboard_code_reviews
                         where request_id = v_row.id and status = 'reviewed' and commit = v_row.request->'code'->>'commit') then
        raise exception 'switchboard_consume_run_link: the code at % was not both rehearsed and reviewed. Nothing was approved.', v_row.request->'code'->>'commit'
          using errcode = '55000';
      end if;
    end if;
    -- 261 (17.16 item 5): a logic data operation runs only the reviewed commit of its class: the rehearsal, the tests and
    -- the code review in use are at operation.class.commit, every other check in use that carries a commit is too, and
    -- the review is still reviewed.
    if v_row.page = 'dataop' and v_logic then
      if exists (select 1 from jsonb_array_elements(v_row.evidence) e
                  where coalesce((e->>'voided')::boolean, false) = false and (e ? 'commit') and (e->>'commit') is distinct from v_commit)
         -- (cold review) the rehearsal, the sandbox tests and the code review each in use at that commit, never without one.
         or exists (select 1 from unnest(array['rehearsal', 'tests', 'code_review']) k
                     where not exists (select 1 from jsonb_array_elements(v_row.evidence) e
                                        where (e->>'check') = k and coalesce((e->>'voided')::boolean, false) = false and (e->>'commit') = v_commit))
         or not exists (select 1 from public.switchboard_code_reviews
                         where id::text = (v_row.request->'code_review'->>'review_id') and user_id = v_user
                           and status = 'reviewed' and commit = v_commit) then
        raise exception 'switchboard_consume_run_link: the logic run''s class at % was not both rehearsed and reviewed, or its code review is no longer reviewed. Nothing was approved.', v_commit
          using errcode = '55000';
      end if;
    end if;
    -- 261 (17.16 item 2): a removal page approves only while what its logic run left is still what it removes (an
    -- earlier removal page may have run since it was queued), and no other removal page for that run is running. A
    -- backstop under the same project: the project lock below refuses it first.
    if v_row.page = 'remove_temp_code' then
      if (case when jsonb_typeof(v_row.request->'orgs') = 'array' then jsonb_array_length(v_row.request->'orgs') else 0 end) <> 1
         or (v_row.request->'orgs'->0->>'org_type') is distinct from 'production'
         or (v_row.request->'orgs'->0->>'role') is distinct from 'target' then
        raise exception 'switchboard_consume_run_link: a removal page runs on one production org only, and this one names another org. Nothing was approved.' using errcode = '55000';
      end if;
      select * into v_rm from public.switchboard_run_requests
       where id = (v_row.request->'removal_of'->>'request_id')::uuid and user_id = v_user for update;
      select d.outcome_run_id is not null
             and (coalesce(jsonb_typeof(d.outcome->'class_kept') = 'object', false)
                  or (coalesce((d.request->'temp_code'->'delete_after') = 'false'::jsonb, false) and coalesce((d.outcome ? 'job'), false)))
             and not exists (select 1 from public.switchboard_run_requests x
                              where x.user_id = d.user_id and x.base_page = 'remove_temp_code'
                                and (x.request->'removal_of'->>'request_id') = d.id::text
                                and jsonb_typeof(x.outcome->'remove'->'removed') = 'array'
                                and ((x.outcome->'remove'->'removed') ? (d.request->'operation'->'class'->>'name'))),
             d.outcome_run_id is not null and coalesce((d.outcome->>'id_file') = 'left', false)
             and not exists (select 1 from public.switchboard_run_requests x
                              where x.user_id = d.user_id and x.base_page = 'remove_temp_code'
                                and (x.request->'removal_of'->>'request_id') = d.id::text
                                and (x.outcome->'remove'->>'id_file') = 'deleted')
        into v_left_cls, v_left_file
        from public.switchboard_run_requests d where d.id = (v_row.request->'removal_of'->>'request_id')::uuid;
      v_want := case when v_left_cls and v_left_file then array['find_kept_class', 'validate_removal', 'type_count', 'remove_class', 'delete_id_file', 'confirm_gone', 'save_results']
                     when v_left_cls then array['find_kept_class', 'validate_removal', 'type_count', 'remove_class', 'confirm_gone', 'save_results']
                     when v_left_file then array['find_kept_class', 'type_count', 'delete_id_file', 'confirm_gone', 'save_results'] end;
      select array_remove(coalesce(array_agg(s->>'code'), '{}'), null) into v_codes
        from jsonb_array_elements(case when jsonb_typeof(v_row.request->'steps') = 'array' then v_row.request->'steps' else '[]'::jsonb end) s;
      if v_want is null or v_codes is distinct from v_want then
        raise exception 'switchboard_consume_run_link: what the logic run left in production changed since this removal page was queued; queue a new removal page. Nothing was approved.'
          using errcode = '55000';
      end if;
      select r.id into v_other
        from public.switchboard_run_requests r
        join public.switchboard_run_links l on l.request_id = r.id
        join public.switchboard_actions a on a.id = l.action_id
       where r.user_id = v_user and r.id <> v_row.id and r.base_page = 'remove_temp_code'
         and (r.request->'removal_of'->>'request_id') = (v_row.request->'removal_of'->>'request_id')
         and a.status = 'consumed' and (a.picked_up_at is not null or a.created_at >= now() - interval '15 minutes')
       limit 1;
      if v_other is not null then
        raise exception 'switchboard_consume_run_link: another removal page (request %) is removing this logic run''s code now. Nothing was approved.', v_other
          using errcode = '55000';
      end if;
    end if;
  else
    if not v_expired then
      raise exception 'switchboard_consume_run_link: the checks have not expired; there is nothing to run again.' using errcode = '55000';
    end if;
    -- A rerun waits while its action is approved and not yet finished: picked up, or within its 15 minutes. One that
    -- finished (passed, failed) or never started leaves the way open for another.
    if v_link.rerun_action_id is not null
       and exists (select 1 from public.switchboard_actions
                    where id = v_link.rerun_action_id and status = 'consumed'
                      and (picked_up_at is not null or created_at >= now() - interval '15 minutes')) then
      raise exception 'switchboard_consume_run_link: the pre-check and rehearsal were already asked for again at %; a second one waits for it.', v_link.rerun_at
        using errcode = '55000';
    end if;
    if v_link.used_at is not null and not v_stuck then
      raise exception 'switchboard_consume_run_link: this link has already been used.' using errcode = '55000';
    end if;
  end if;

  -- The desktop answered at the click (Q9): the panel and the helper both running.
  if jsonb_typeof(p_desktop) is distinct from 'object' or p_desktop->>'answer' is distinct from 'running'
     or p_desktop->'panel' is distinct from 'true'::jsonb or p_desktop->'helper' is distinct from 'true'::jsonb then
    raise exception 'switchboard_consume_run_link: the desktop is not ready (panel and helper running). Nothing was approved.' using errcode = '55000';
  end if;

  -- One path per project (Q10), by a read: no live link of today's kind and no run live for the project. The same
  -- lock as switchboard_issue_link (227), so two approvals (or an approval and an issue) for one project take turns.
  -- Only this link's own stuck action is left out.
  perform pg_advisory_xact_lock(hashtextextended('switchboard_issue_link:' || v_user::text || ':' || v_row.project_code, 0));
  select a.id into v_live from public.switchboard_actions a
   where a.user_id = v_user and a.project_code = v_row.project_code
     and not (v_stuck and a.id = v_newest.id)
     and ((a.link_hash is not null and a.link_used_at is null and a.link_expires_at > now())
          or (a.status = 'consumed'
              and (a.picked_up_at is not null or coalesce(a.link_used_at, a.created_at) >= now() - interval '15 minutes')))
   limit 1;
  if v_live is not null then
    raise exception 'switchboard_consume_run_link: action % is live for %; one at a time per project. Nothing was approved.', v_live, v_row.project_code
      using errcode = '55000';
  end if;

  -- s12b: a pre-check's copied checks (still in use here) back one approved write. Under the project lock above, and
  -- copies stay within one project, so two such approvals take turns. This request itself counts too: a used link of
  -- an earlier version means its write already ran on these checks (a later correction kept them in use).
  if p_mode = 'approve' and not v_as_rerun and v_row.page = 'dataop' then
    select r.id into v_other
      from jsonb_array_elements(v_row.evidence) e, public.switchboard_run_requests r
     where e ? 'copied_from' and coalesce((e->>'voided')::boolean, false) = false
       and r.user_id = v_user
       and r.evidence @> jsonb_build_array(jsonb_build_object('copied_from', e->>'copied_from'))
       and exists (select 1 from public.switchboard_run_links l where l.request_id = r.id and l.review_id is null and l.used_at is not null)
     limit 1;
    if v_other is not null then
      raise exception 'switchboard_consume_run_link: this pre-check''s checks already backed an approved data operation (request %); run a new pre-check. Nothing was approved.', v_other
        using errcode = '55000';
    end if;
  end if;
  -- s35 (O24): a second delete page for the same pre-check waits while another is approved and unfinished. A backstop:
  -- both are in the pre-check's project, so the project lock above refuses it first.
  if p_mode = 'approve' and v_row.page = 'delete_test_data' then
    select r.id into v_other
      from public.switchboard_run_requests r
      join public.switchboard_run_links l on l.request_id = r.id
      join public.switchboard_actions a on a.id = l.action_id
     where r.user_id = v_user and r.id <> v_row.id and r.base_page = 'delete_test_data'
       and (r.request->'test_data_of'->>'request_id') = (v_row.request->'test_data_of'->>'request_id')
       and a.status = 'consumed' and (a.picked_up_at is not null or a.created_at >= now() - interval '15 minutes')
     limit 1;
    if v_other is not null then
      raise exception 'switchboard_consume_run_link: another delete page (request %) is deleting these TEST records now. Nothing was approved.', v_other
        using errcode = '55000';
    end if;
  end if;

  -- s26: a pretend request goes on below, as a real one does: its sf_run carries pretend, and the helper makes its data up.
  if v_row.simulation and not v_row.pretend then
    -- Q7: accepted, the link is spent, but no helper action and no run: the real logs never see a simulation. A
    -- simulation's Approve always spends its link (as 250), a correction's too: no evidence ever comes back for it.
    update public.switchboard_run_links
       set used_at = case when p_mode = 'approve' then now() else used_at end,
           rerun_at = case when v_as_rerun then now() else rerun_at end,
           desktop = p_desktop
     where id = v_link.id;
    return jsonb_build_object('consumed', true, 'simulated', true, 'link_id', v_link.id, 'mode', p_mode, 'action_id', null,
                              'as_rerun', v_as_rerun);
  end if;

  -- A rerun on a link whose run never started: fail its stale action first (consumed -> failed), as the pickup would.
  -- Only if still consumed and unpicked: a pickup failing it at the same moment leaves one failed run, not two.
  -- s26: a pretend action's expired run is mode pretend.
  if v_as_rerun and v_stuck and v_newest.status = 'consumed' then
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

  -- The approval: an sf_run, consumed at insert by the guard (248), carrying only the link id, and (s26) pretend: true
  -- for a pretend request.
  insert into public.switchboard_actions (user_id, kind, project_code, payload, headline, created_by)
  values (v_user, 'sf_run', v_row.project_code,
          jsonb_build_object('link_id', v_link.id::text)
            || case when v_row.pretend then jsonb_build_object('pretend', true) else '{}'::jsonb end,
          left(coalesce(nullif(btrim(v_row.request->>'headline'), ''), 'Run page ' || v_row.page), 300), 'claude')
  returning id into v_action;
  -- A rerun on a link whose approval never started makes the link unused again (s6b), so once the rerun passes the
  -- same link approves the data operation. A correction page's Approve (s12) is recorded the same way.
  update public.switchboard_run_links
     set used_at         = case when p_mode = 'approve' and not v_as_rerun then now() when v_stuck then null else used_at end,
         action_id       = case when p_mode = 'approve' and not v_as_rerun then v_action else action_id end,
         rerun_at        = case when v_as_rerun then now() else rerun_at end,
         rerun_action_id = case when v_as_rerun then v_action else rerun_action_id end,
         desktop         = p_desktop
   where id = v_link.id;
  -- s26: a pretend run is still a simulation (its lines start SIMULATION); pretend says it has an action.
  return jsonb_build_object('consumed', true, 'simulated', v_row.simulation, 'pretend', v_row.pretend, 'link_id', v_link.id,
                            'mode', p_mode, 'action_id', v_action, 'as_rerun', v_as_rerun);
end;
$$;
revoke all on function public.switchboard_consume_run_link(text, text, jsonb, integer, text) from public, anon;
grant execute on function public.switchboard_consume_run_link(text, text, jsonb, integer, text) to authenticated;

-- ============================================================================
-- 5. switchboard_retry_run: 259's, with the removal page's re-check.
-- ============================================================================
create or replace function public.switchboard_retry_run(p_token text, p_fingerprint text, p_desktop jsonb)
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
    select d.outcome_run_id is not null
           and (coalesce(jsonb_typeof(d.outcome->'class_kept') = 'object', false)
                or (coalesce((d.request->'temp_code'->'delete_after') = 'false'::jsonb, false) and coalesce((d.outcome ? 'job'), false)))
           and not exists (select 1 from public.switchboard_run_requests x
                            where x.user_id = d.user_id and x.base_page = 'remove_temp_code'
                              and (x.request->'removal_of'->>'request_id') = d.id::text
                              and jsonb_typeof(x.outcome->'remove'->'removed') = 'array'
                              and ((x.outcome->'remove'->'removed') ? (d.request->'operation'->'class'->>'name'))),
           d.outcome_run_id is not null and coalesce((d.outcome->>'id_file') = 'left', false)
           and not exists (select 1 from public.switchboard_run_requests x
                            where x.user_id = d.user_id and x.base_page = 'remove_temp_code'
                              and (x.request->'removal_of'->>'request_id') = d.id::text
                              and (x.outcome->'remove'->>'id_file') = 'deleted')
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

  select * into v_newest from public.switchboard_actions
   where user_id = v_user and kind = 'sf_run' and payload->>'link_id' = v_link.id::text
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
  -- The same run, the same payload and so the same fingerprint, the same link id (4.5 point 3).
  insert into public.switchboard_actions (user_id, kind, project_code, payload, headline, created_by)
  values (v_user, 'sf_run', v_newest.project_code, v_newest.payload, v_newest.headline, 'claude')
  returning id into v_action;
  update public.switchboard_run_links
     set action_id       = case when v_newest.id = v_link.rerun_action_id then action_id else v_action end,
         rerun_action_id = case when v_newest.id = v_link.rerun_action_id then v_action else rerun_action_id end,
         desktop         = p_desktop
   where id = v_link.id;
  return jsonb_build_object('resent', true, 'link_id', v_link.id, 'action_id', v_action, 'replaces', v_newest.id);
end;
$$;
revoke all on function public.switchboard_retry_run(text, text, jsonb) from public, anon;
grant execute on function public.switchboard_retry_run(text, text, jsonb) to authenticated;

-- ============================================================================
-- 6. switchboard_record_run_outcome: 259's, with a logic run's and a removal page's outcome, and what is still left.
-- ============================================================================
create or replace function public.switchboard_record_run_outcome(p_run_id uuid, p_outcome jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  -- s31 (item e): Salesforce's job states, and none for a small run with no job (the data runs thread's answer).
  c_jobs   constant text[] := array['Queued', 'Preparing', 'Processing', 'Holding', 'InProgress', 'Completed', 'Failed', 'Aborted', 'none'];
  v_run    public.switchboard_runs;
  v_action public.switchboard_actions;
  v_link   public.switchboard_run_links;
  v_row    public.switchboard_run_requests;
  -- 261: the logic kind and the removal page.
  v_logic  boolean;
  v_input  text;
  v_steps  text[];
  v_rm_id  uuid;
  v_left_cls boolean;
  v_left_file boolean;
begin
  if p_outcome is null or jsonb_typeof(p_outcome) <> 'object' then
    raise exception 'switchboard_record_run_outcome: the outcome must be a JSON object.' using errcode = '22023';
  end if;
  if octet_length(p_outcome::text) > 65536 then
    raise exception 'switchboard_record_run_outcome: the outcome is over 64 KB (% bytes).', octet_length(p_outcome::text) using errcode = '22023';
  end if;
  select * into v_run from public.switchboard_runs where id = p_run_id;
  if v_run.id is null then
    raise exception 'switchboard_record_run_outcome: no such run (%).', p_run_id using errcode = 'P0002';
  end if;
  -- s26: a pretend run is accepted here; it must be on a pretend request (checked below, once the request is read).
  if v_run.mode not in ('real', 'pretend') then
    raise exception 'switchboard_record_run_outcome: run % is a %, not a real or pretend run.', p_run_id, v_run.mode using errcode = '55000';
  end if;
  if v_run.finished_at is null then
    raise exception 'switchboard_record_run_outcome: run % has not finished.', p_run_id using errcode = '55000';
  end if;
  select * into v_action from public.switchboard_actions where id = v_run.action_id;
  if v_action.id is null or v_action.kind <> 'sf_run' or v_action.user_id <> v_run.user_id then
    raise exception 'switchboard_record_run_outcome: run % is not a run page''s run.', p_run_id using errcode = '55000';
  end if;
  -- The link that approved this action: action_id is set only by Approve on a page that writes or pre-checks, never by a
  -- rerun (rerun_action_id) and moved to the new action by a resend.
  select * into v_link from public.switchboard_run_links
   where id::text = v_action.payload->>'link_id' and user_id = v_run.user_id and action_id = v_run.action_id;
  if v_link.id is null then
    raise exception 'switchboard_record_run_outcome: run % is not the run its link approved (a rerun, or a superseded run). Nothing was recorded.', p_run_id
      using errcode = '55000';
  end if;
  -- Lock in consume's order (the request, then the link), then read the link again: a resend may have moved its action.
  select * into v_row from public.switchboard_run_requests where id = v_link.request_id for update;
  select * into v_link from public.switchboard_run_links where id = v_link.id for update;
  if v_link.action_id is distinct from v_run.action_id then
    raise exception 'switchboard_record_run_outcome: run % is not the run its link approved (a rerun, or a superseded run). Nothing was recorded.', p_run_id
      using errcode = '55000';
  end if;
  if v_run.failure_reason = 'expired_not_picked_up' then
    raise exception 'switchboard_record_run_outcome: run % never started; it has no outcome. Nothing was recorded.', p_run_id using errcode = '55000';
  end if;
  if v_row.base_page not in ('dataop', 'undo', 'check', 'delete_test_data', 'remove_temp_code') then
    raise exception 'switchboard_record_run_outcome: run % is a % run; only a data operation, undo or check has an outcome, and a delete or removal page. Nothing was recorded.', p_run_id, v_row.base_page
      using errcode = '55000';
  end if;
  -- s31 (item e, 16.3): a check's outcome is exactly {check: {job, at_goal, at_backup, neither}}. Checked here, before
  -- the once-per-run return below, so a bad outcome is refused even on a run that already has one. A data operation's
  -- and an undo's stay shape-free. The case guards the key removal, which fails on a scalar.
  if v_row.base_page = 'check'
     and not coalesce(case when jsonb_typeof(p_outcome->'check') = 'object'
                           then (p_outcome - 'check'::text) = '{}'::jsonb
                                and ((p_outcome->'check') - array['job', 'at_goal', 'at_backup', 'neither']) = '{}'::jsonb
                                and ((p_outcome->'check') ?& array['job', 'at_goal', 'at_backup', 'neither'])
                                and jsonb_typeof(p_outcome->'check'->'job') = 'string'
                                and (p_outcome->'check'->>'job') = any(c_jobs)
                                and not exists (select 1 from unnest(array['at_goal', 'at_backup', 'neither']) k
                                                 where jsonb_typeof(p_outcome->'check'->k) is distinct from 'number'
                                                    or (p_outcome->'check'->k)::text !~ '^[0-9]{1,9}$')
                           else false end, false) then
    raise exception 'switchboard_record_run_outcome: a check''s outcome is exactly {"check": {"job", "at_goal", "at_backup", "neither"}}: job one of %, and each count a whole number, 0 or more. Nothing was recorded.', array_to_string(c_jobs, ', ')
      using errcode = '22023';
  end if;
  -- 261 (O36, 17.16 item 7): a logic data operation's outcome keeps job, input, class_kept and id_file, each in its
  -- shape (as the runner checks them first); a removal page's keeps remove {removed, test_count, id_file}, its id_file
  -- following the page's steps. Checked here, before the once-per-run return below, as a check's is. Everything else in
  -- a data operation's outcome stays shape-free. class_kept and id_file are a logic run's only.
  v_logic := v_row.base_page = 'dataop' and (v_row.request->'operation'->>'kind') = 'logic';
  v_input := v_row.request->'operation'->'class'->>'input';
  if not v_logic and v_row.base_page in ('dataop', 'undo', 'delete_test_data', 'remove_temp_code') and (p_outcome ?| array['job', 'class_kept', 'id_file']) then
    raise exception 'switchboard_record_run_outcome: job, class_kept and id_file are a logic run''s only. Nothing was recorded.' using errcode = '22023';
  end if;
  if v_logic then
    if (p_outcome ? 'job')
       and not coalesce(case when jsonb_typeof(p_outcome->'job') = 'object'
                             then ((p_outcome->'job') - array['batches_done', 'batches', 'errors']) = '{}'::jsonb
                                  and ((p_outcome->'job') ?& array['batches_done', 'batches', 'errors'])
                                  and not exists (select 1 from unnest(array['batches_done', 'batches', 'errors']) k
                                                   where jsonb_typeof(p_outcome->'job'->k) is distinct from 'number'
                                                      or (p_outcome->'job'->k)::text !~ '^[0-9]{1,9}$')
                                  and ((p_outcome->'job'->>'batches_done')::bigint <= (p_outcome->'job'->>'batches')::bigint)
                             else false end, false) then
      raise exception 'switchboard_record_run_outcome: a logic run''s job is exactly {batches_done, batches, errors}, each a whole number, batches_done no more than batches. Nothing was recorded.'
        using errcode = '22023';
    end if;
    if (p_outcome ? 'input') and (p_outcome->>'input') is distinct from v_input then
      raise exception 'switchboard_record_run_outcome: input must be the logic run''s class input, %. Nothing was recorded.', coalesce(v_input, 'none') using errcode = '22023';
    end if;
    if (p_outcome ? 'id_file')
       and (jsonb_typeof(p_outcome->'id_file') is distinct from 'string'
            or (p_outcome->>'id_file') <> all ((case when v_input = 'ids' then array['deleted', 'left'] else array['none'] end))) then
      raise exception 'switchboard_record_run_outcome: id_file is deleted or left on ids input, none on search. Nothing was recorded.' using errcode = '22023';
    end if;
    if (p_outcome ? 'class_kept')
       and not coalesce(case when jsonb_typeof(p_outcome->'class_kept') = 'object'
                             then ((p_outcome->'class_kept') - array['name', 'why']) = '{}'::jsonb
                                  and (p_outcome->'class_kept'->>'name') = (v_row.request->'operation'->'class'->>'name')
                                  and jsonb_typeof(p_outcome->'class_kept'->'why') = 'string'
                                  and btrim(p_outcome->'class_kept'->>'why') <> ''
                                  and length(p_outcome->'class_kept'->>'why') <= 200
                             else false end, false) then
      raise exception 'switchboard_record_run_outcome: class_kept is exactly {name, why}: the logic run''s class, and why it is still in production, at most 200 characters. Nothing was recorded.'
        using errcode = '22023';
    end if;
  end if;
  -- A removal run that succeeded reports remove; a failed one may not (the runner asks it only of a success), and
  -- whatever it sends is checked.
  if v_row.base_page = 'remove_temp_code' and ((v_run.result->'ok') = 'true'::jsonb or (p_outcome ? 'remove')) then
    select array_remove(coalesce(array_agg(s->>'code'), '{}'), null) into v_steps
      from jsonb_array_elements(case when jsonb_typeof(v_row.request->'steps') = 'array' then v_row.request->'steps' else '[]'::jsonb end) s;
    if not coalesce(case when jsonb_typeof(p_outcome->'remove') = 'object'
                         then ((p_outcome->'remove') - array['removed', 'test_count', 'id_file']) = '{}'::jsonb
                              and ((p_outcome->'remove') ?& array['removed', 'test_count', 'id_file'])
                              and jsonb_typeof(p_outcome->'remove'->'removed') = 'array'
                              and jsonb_array_length(p_outcome->'remove'->'removed') <= 50
                              and not exists (select 1 from jsonb_array_elements(p_outcome->'remove'->'removed') x
                                               where jsonb_typeof(x) <> 'string' or btrim(x #>> '{}') = '' or length(x #>> '{}') > 120)
                              and jsonb_typeof(p_outcome->'remove'->'test_count') = 'number'
                              and (p_outcome->'remove'->'test_count')::text ~ '^[0-9]{1,9}$'
                              and (p_outcome->'remove'->>'id_file') in ('deleted', 'left', 'none')
                         else false end, false) then
      raise exception 'switchboard_record_run_outcome: a removal page''s outcome has remove {removed (the names removed, at most 50), test_count (a whole number), id_file (deleted, left or none)}. Nothing was recorded.'
        using errcode = '22023';
    end if;
    if ('delete_id_file' = any(v_steps)) <> ((p_outcome->'remove'->>'id_file') in ('deleted', 'left')) then
      raise exception 'switchboard_record_run_outcome: remove.id_file is deleted or left on a removal page that deletes the Id file, and none on one that has none to delete. Nothing was recorded.'
        using errcode = '22023';
    end if;
    if not ('remove_class' = any(v_steps))
       and exists (select 1 from jsonb_array_elements(p_outcome->'remove'->'removed') x where (x #>> '{}') not like 'dataop-ids:%') then
      raise exception 'switchboard_record_run_outcome: with only the Id file left, remove.removed names only the Id file. Nothing was recorded.' using errcode = '22023';
    end if;
  end if;
  if v_row.simulation and not v_row.pretend then
    raise exception 'switchboard_record_run_outcome: request % is a simulation; it has no outcome. Nothing was recorded.', v_row.id using errcode = '55000';
  end if;
  -- s26: a made-up outcome only on a pretend request, and a pretend request's outcome only from a pretend run.
  if (v_run.mode = 'pretend') <> v_row.pretend then
    raise exception 'switchboard_record_run_outcome: a pretend run''s outcome is kept only on a pretend request, and a pretend request''s only from a pretend run. Nothing was recorded.'
      using errcode = '55000';
  end if;
  if v_row.outcome_run_id = p_run_id then
    return jsonb_build_object('recorded', false, 'already', true, 'request_id', v_row.id);
  end if;
  -- A backstop (part 3 refuses a correction once a write ran, so a request is written once): the first write's outcome
  -- is the durable record of a real change, so another link never replaces it; only a later run of the same link (a
  -- resend) does.
  if v_row.outcome_run_id is not null and not exists (
       select 1 from public.switchboard_runs r join public.switchboard_actions a on a.id = r.action_id
        where r.id = v_row.outcome_run_id and a.payload->>'link_id' = v_link.id::text) then
    raise exception 'switchboard_record_run_outcome: request % already keeps the outcome of run %, approved through another link. Nothing was recorded.',
      v_row.id, v_row.outcome_run_id using errcode = '55000';
  end if;
  update public.switchboard_run_requests
     set outcome = p_outcome, outcome_run_id = p_run_id, outcome_recorded_at = now(), updated_at = now()
   where id = v_row.id;
  -- s35 (O24, 17.7 answer 5): a delete page's run that passed (ok true, pass true: every record found was deleted and
  -- confirmed gone) marks the pre-check's kept sets it was queued for (test_run_ids) deleted, by this request's id. The
  -- pre-check is locked after this request and its link, as consume locks it. A failed run marks nothing.
  if v_row.base_page = 'delete_test_data'
     and (v_run.result->'ok') = 'true'::jsonb and (v_run.result->'pass') = 'true'::jsonb then
    update public.switchboard_run_requests p
       set kept_test_records = (select coalesce(jsonb_agg(case when (t.e->>'run_id')::uuid = any(v_row.test_run_ids) and (t.e->>'deleted_by') is null
                                                               then t.e || jsonb_build_object('deleted_by', v_row.id::text) else t.e end
                                                          order by t.ord), '[]'::jsonb)
                                  from jsonb_array_elements(p.kept_test_records) with ordinality t(e, ord)),
           updated_at = now()
     where p.id = (v_row.request->'test_data_of'->>'request_id')::uuid and p.user_id = v_row.user_id
       and jsonb_typeof(p.kept_test_records) = 'array';
  end if;
  -- 261 (17.16 item 7): what is still left in production, read the same way the removal page's queue reads it, kept on
  -- the outcome as still_left {class, id_file}: on a logic data operation from its own outcome, and on a removal page
  -- for its logic run, this outcome counted. A later removal page is refused once nothing is left.
  if v_logic then
    select d.outcome_run_id is not null
           and (coalesce(jsonb_typeof(d.outcome->'class_kept') = 'object', false)
                or (coalesce((d.request->'temp_code'->'delete_after') = 'false'::jsonb, false) and coalesce((d.outcome ? 'job'), false)))
           and not exists (select 1 from public.switchboard_run_requests x
                            where x.user_id = d.user_id and x.base_page = 'remove_temp_code'
                              and (x.request->'removal_of'->>'request_id') = d.id::text
                              and jsonb_typeof(x.outcome->'remove'->'removed') = 'array'
                              and ((x.outcome->'remove'->'removed') ? (d.request->'operation'->'class'->>'name'))),
           d.outcome_run_id is not null and coalesce((d.outcome->>'id_file') = 'left', false)
           and not exists (select 1 from public.switchboard_run_requests x
                            where x.user_id = d.user_id and x.base_page = 'remove_temp_code'
                              and (x.request->'removal_of'->>'request_id') = d.id::text
                              and (x.outcome->'remove'->>'id_file') = 'deleted')
      into v_left_cls, v_left_file
      from public.switchboard_run_requests d where d.id = v_row.id;
    update public.switchboard_run_requests
       set outcome = outcome || jsonb_build_object('still_left', jsonb_build_object('class', coalesce(v_left_cls, false), 'id_file', coalesce(v_left_file, false)))
     where id = v_row.id;
  end if;
  if v_row.base_page = 'remove_temp_code' then
    v_rm_id := (v_row.request->'removal_of'->>'request_id')::uuid;
    select d.outcome_run_id is not null
           and (coalesce(jsonb_typeof(d.outcome->'class_kept') = 'object', false)
                or (coalesce((d.request->'temp_code'->'delete_after') = 'false'::jsonb, false) and coalesce((d.outcome ? 'job'), false)))
           and not exists (select 1 from public.switchboard_run_requests x
                            where x.user_id = d.user_id and x.base_page = 'remove_temp_code'
                              and (x.request->'removal_of'->>'request_id') = d.id::text
                              and jsonb_typeof(x.outcome->'remove'->'removed') = 'array'
                              and ((x.outcome->'remove'->'removed') ? (d.request->'operation'->'class'->>'name'))),
           d.outcome_run_id is not null and coalesce((d.outcome->>'id_file') = 'left', false)
           and not exists (select 1 from public.switchboard_run_requests x
                            where x.user_id = d.user_id and x.base_page = 'remove_temp_code'
                              and (x.request->'removal_of'->>'request_id') = d.id::text
                              and (x.outcome->'remove'->>'id_file') = 'deleted')
      into v_left_cls, v_left_file
      from public.switchboard_run_requests d where d.id = v_rm_id;
    update public.switchboard_run_requests
       set outcome = outcome || jsonb_build_object('still_left', jsonb_build_object('class', coalesce(v_left_cls, false), 'id_file', coalesce(v_left_file, false)))
     where id = v_row.id;
    -- The logic run's own still_left follows (cold review), so both rows say the same.
    update public.switchboard_run_requests
       set outcome = outcome || jsonb_build_object('still_left', jsonb_build_object('class', coalesce(v_left_cls, false), 'id_file', coalesce(v_left_file, false))),
           updated_at = now()
     where id = v_rm_id and user_id = v_row.user_id and outcome is not null;
  end if;
  return jsonb_build_object('recorded', true, 'already', false, 'request_id', v_row.id);
end;
$$;
revoke all on function public.switchboard_record_run_outcome(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.switchboard_record_run_outcome(uuid, jsonb) to service_role;

-- ============================================================================
-- 7. Function comments: what each now takes.
-- ============================================================================
-- Each function keeps its comment (a replace keeps it); 261 adds one sentence to each, once.
do $$
declare
  v_fn record;
  v_old text;
begin
  for v_fn in select * from (values
    ('public.switchboard_queue_run_request(jsonb)'::regprocedure, '261: takes operation.kind logic (a filter only; operation.fields and class; class.input ids up to 50,000 records, else search; temp_code; predicted; undo backup_only with cannot_undo; the agreed steps; code_review of class.commit, reviewed, written as code_review evidence on a data operation, which also needs the pre-check''s tests) and page remove_temp_code (operation remove_class, removal_of naming a logic data operation whose class, commit and removal test it must carry, its steps following what that run left, refused when nothing is left or another removal page runs); refuses an undo of a logic run.'),
    ('public.switchboard_correct_run_request(uuid, text, jsonb, jsonb)'::regprocedure, '261: a logic run has no value, file, records or field edit; its code edit reruns the rehearsal, the code review and the tests, needs a reviewed code_review of the new class.commit (brought in as evidence on a data operation) and supersedes reviews of other commits; a removal page takes wording and allows edits only.'),
    ('public.switchboard_record_run_evidence(uuid)'::regprocedure, '261: takes the tests check {check: tests, org: sandbox, count, commit?} from a logic run''s pre-check only, keeps its count, and refuses a check at another commit than the class''s; a logic data operation''s correction returns once tests and code_review are in use too.'),
    ('public.switchboard_consume_run_link(text, text, jsonb, integer, text)'::regprocedure, '261: a logic data operation needs tests and code_review in use, every commit-bearing check at operation.class.commit and its code review still reviewed; a removal page approves only while what its logic run left is what it removes and no other removal page for it runs.'),
    ('public.switchboard_retry_run(text, text, jsonb)'::regprocedure, '261: a removal page is resent only while what its logic run left is still what it removes.'),
    ('public.switchboard_record_run_outcome(uuid, jsonb)'::regprocedure, '261: takes a removal page''s outcome (remove {removed, test_count, id_file}, id_file following its steps); checks a logic run''s job, input, class_kept and id_file; adds still_left {class, id_file} to both.')
  ) t(fn, words) loop
    v_old := coalesce(obj_description(v_fn.fn, 'pg_proc'), '');
    if position('261:' in v_old) = 0 then
      execute format('comment on function %s is %L', v_fn.fn, btrim(v_old || ' ' || v_fn.words));
    end if;
  end loop;
end;
$$;

-- ============================================================================
-- 8. Smoke check: calls each changed function past every changed line, then undoes everything.
-- ============================================================================
-- As 260's: PL/pgSQL plans an expression only the first time it reaches it, so each call below reaches the lines this
-- migration changed. It runs as Alex (auth.uid() from the JWT claims), on requests in smoke-261 projects that it
-- makes; checks, reviews, runs and pickups are made by hand; everything is undone by raising a sentinel caught by name.
do $$
declare
  c_alex   constant uuid := '26f0707f-b586-4a3e-841c-8c313d6ab1e5';
  c_ready  constant jsonb := '{"answer": "running", "panel": true, "helper": true}';
  c_prod   constant jsonb := '{"alias": "smoke-prod", "org_type": "production", "role": "target"}';
  c_sb     constant jsonb := '{"alias": "smoke-sb", "org_type": "sandbox", "role": "rehearsal"}';
  c_why    constant jsonb := '{"reason": "A smoke check.", "items": [{"what": "Code", "old": "X", "new": "Y"}]}';
  c_commit constant text := '4f9c2ab71d03e5c8';
  c_new    constant text := '8b1e07d4c2a95f36';
  c_pre_steps constant jsonb := '[{"code": "count_filter"}, {"code": "login_can_change"}, {"code": "list_automation"}, {"code": "save_backup"}, {"code": "confirm_sandbox_code"}, {"code": "run_sandbox_tests"}, {"code": "create_test"}, {"code": "rehearse_operation"}, {"code": "check_predicted"}, {"code": "check_search_count"}, {"code": "rehearse_remove"}, {"code": "delete_test"}]';
  c_op_steps  constant jsonb := '[{"code": "still_match_backup"}, {"code": "login_can_write"}, {"code": "automation_unchanged"}, {"code": "validate_class"}, {"code": "deploy_class"}, {"code": "confirm_reviewed_code"}, {"code": "type_count"}, {"code": "upload_ids"}, {"code": "write"}, {"code": "read_back"}, {"code": "remove_class"}, {"code": "delete_id_file"}, {"code": "save_results"}]';
  c_full   constant jsonb := '[{"code": "find_kept_class"}, {"code": "validate_removal"}, {"code": "type_count"}, {"code": "remove_class"}, {"code": "delete_id_file"}, {"code": "confirm_gone"}, {"code": "save_results"}]';
  c_file   constant jsonb := '[{"code": "find_kept_class"}, {"code": "type_count"}, {"code": "delete_id_file"}, {"code": "confirm_gone"}, {"code": "save_results"}]';
  v_ev     jsonb;
  v_cls    jsonb;
  v_lp     jsonb;
  v_ld     jsonb;
  v_rmv    jsonb;
  v_upd    jsonb;
  v_out    jsonb;
  v_p      jsonb;
  v_tok    text;
  v_pre    uuid;
  v_dop    uuid;
  v_upre   uuid;
  v_rev    uuid;
  v_rev2   uuid;
  v_rm1    uuid;
  v_rm4    uuid;
  v_rm5    uuid;
  v_act    uuid;
  v_run    uuid;
  v_msg    text;
  v_state  text;
  v_calls  integer := 0;
begin
  begin
    perform set_config('request.jwt.claim.sub', c_alex::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_alex, 'role', 'authenticated')::text, true);
    v_ev := (select jsonb_agg(jsonb_build_object('check', c.k, 'org', c.o, 'passed_at', now())
                              || (case when c.k = 'rehearsal' then jsonb_build_object('commit', c_commit) else '{}'::jsonb end))
               from (values ('count', 'production'), ('login', 'production'), ('automation', 'production'),
                            ('backup', 'production'), ('sample', 'production'), ('rehearsal', 'sandbox')) c(k, o))
            || jsonb_build_array(jsonb_build_object('check', 'tests', 'org', 'sandbox', 'count', 14, 'commit', c_commit, 'passed_at', now()));
    v_cls := jsonb_build_object('name', 'SmokeFixBatch', 'test_class', 'SmokeFixBatchTest', 'commit', c_commit, 'input', 'ids',
                                'files', '["force-app/main/default/classes/SmokeFixBatch.cls"]'::jsonb);
    v_lp := jsonb_build_object(
      'page', 'precheck', 'project_code', 'smoke-261-a', 'run_tag', 'smoke-261-a-s1-ab12', 'headline', 'SMOKE CHECK: 261', 'simulation', false,
      'problem', '{"label": "P1", "sentence": "A smoke check."}'::jsonb, 'side_effects', 'None, a smoke check.',
      'orgs', jsonb_build_array(c_prod, c_sb),
      'operation', jsonb_build_object('kind', 'logic', 'object', 'Gift__c', 'object_label', 'Gift', 'fields', '["Stage__c"]'::jsonb, 'class', v_cls),
      'selected_by', '{"kind": "filter", "text": "Pledged gifts."}'::jsonb,
      'counts', '{"expected": 3, "total": 3}'::jsonb,
      'temp_code', '{"delete_after": true, "from": "client", "removal_test": "SmokeOtherTest"}'::jsonb,
      'predicted', '{"test_records": [{"label": "T1", "before": {"Stage__c": "Pledged"}, "after": {"Stage__c": "Received"}}], "counts": {"before": 3, "goal": 3, "knock_on": 0}}'::jsonb,
      'undo', '{"level": "backup_only", "cannot_undo": ["Rollups recalculate twice."]}'::jsonb,
      'steps', c_pre_steps);

    -- ---- 8a. queue (item 1): a logic pre-check, and what the database refuses ----
    v_pre := (public.switchboard_queue_run_request(v_lp)->>'request_id')::uuid;
    v_msg := null; v_state := null;
    begin perform public.switchboard_queue_run_request(v_lp || '{"selected_by": {"kind": "ids", "text": "3 ids"}}'::jsonb);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg not like '%a logic run selects by a filter only%' then
      raise exception 'smoke check: queue, a logic run by ids (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;
    v_msg := null; v_state := null;
    begin perform public.switchboard_queue_run_request(v_lp || '{"counts": {"expected": 60000, "total": 60000}}'::jsonb);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg not like '%so it is search%' then
      raise exception 'smoke check: queue, ids input over 50,000 (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;
    v_msg := null; v_state := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(v_lp, '{temp_code,removal_test}', '"SmokeFixBatchTest"'));
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg not like '%must be another production test class%' then
      raise exception 'smoke check: queue, a removal test that is the test class (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;
    v_msg := null; v_state := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(v_lp, '{operation,field}', '"Stage__c"'));
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg not like '%has no field, value, file%' then
      raise exception 'smoke check: queue, an update field on a logic run (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;
    v_msg := null; v_state := null;
    begin perform public.switchboard_queue_run_request(v_lp || jsonb_build_object('steps', (c_pre_steps - 11) || '[{"code": "rehearse_undo"}, {"code": "delete_test"}]'::jsonb));
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg not like '%steps are not the agreed ones%' then
      raise exception 'smoke check: queue, the steps out of order (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;
    v_msg := null; v_state := null;
    begin perform public.switchboard_queue_run_request(v_lp || '{"code": {"commit": "abc1234"}}'::jsonb);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg not like '%leave code out of a logic run%' then
      raise exception 'smoke check: queue, code on a logic run (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;
    v_msg := null; v_state := null;
    begin perform public.switchboard_queue_run_request(v_lp || '{"page": "undo", "undo_of": {"run_tag": "x"}}'::jsonb);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg not like '%a logic run has no undo page%' then
      raise exception 'smoke check: queue, a logic undo page (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;
    v_msg := null; v_state := null;
    begin perform public.switchboard_queue_run_request(v_lp || '{"page": "dataop", "operation": {"kind": "remove_class", "object": "Gift__c"}}'::jsonb);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg not like '%remove_class is the removal page%' then
      raise exception 'smoke check: queue, remove_class on a data operation (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;
    v_msg := null; v_state := null;
    begin perform public.switchboard_queue_run_request(v_lp || '{"undo": {"level": "backup_only"}}'::jsonb);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg not like '%undo is {level: backup_only, cannot_undo%' then
      raise exception 'smoke check: queue, a logic undo with no cannot_undo (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;

    -- The review of the class's commit, reviewed, on the pre-check; the pre-check's checks, its tests among them.
    insert into public.switchboard_code_reviews (user_id, request_id, commit, review, status)
    values (c_alex, v_pre, c_commit, '{}'::jsonb, 'reviewed') returning id into v_rev;
    update public.switchboard_run_requests set evidence = v_ev where id = v_pre;
    v_ld := v_lp || jsonb_build_object('page', 'dataop', 'orgs', jsonb_build_array(c_prod), 'pre_check_request_id', v_pre, 'steps', c_op_steps,
                                       'code_review', jsonb_build_object('review_id', v_rev, 'commit', c_commit));
    v_msg := null; v_state := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(v_ld, '{code_review,commit}', to_jsonb(c_new)));
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg not like '%is not operation.class.commit%' then
      raise exception 'smoke check: queue, a code review of another commit (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;
    v_msg := null; v_state := null;
    begin perform public.switchboard_queue_run_request(v_ld - 'code_review');
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg not like '%add code_review%' then
      raise exception 'smoke check: queue, a data operation with no code review (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;
    v_msg := null; v_state := null;
    begin perform public.switchboard_queue_run_request(jsonb_build_object('page', 'precheck', 'project_code', 'smoke-261-b', 'headline', 'H', 'problem', '{"label": "P", "sentence": "S"}'::jsonb, 'side_effects', 'S', 'steps', '[{"code": "count_listed"}]'::jsonb, 'code_review', '{}'::jsonb));
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg not like '%only a logic run has it%' then
      raise exception 'smoke check: queue, a code review on a non-logic run (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;
    v_msg := null; v_state := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(v_ld, '{predicted,counts,goal}', '2'));
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg not like '%the prediction%' then
      raise exception 'smoke check: queue, a different prediction from the pre-check (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;

    update public.switchboard_code_reviews set status = 'open' where id = v_rev;
    v_msg := null; v_state := null;
    begin perform public.switchboard_queue_run_request(v_ld);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg not like '%not reviewed%' then
      raise exception 'smoke check: queue, a code review not yet reviewed (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;

    update public.switchboard_code_reviews set status = 'reviewed' where id = v_rev;
    v_out := public.switchboard_queue_run_request(v_ld);
    v_dop := (v_out->>'request_id')::uuid;
    if not coalesce((v_out->>'copied_checks')::integer = 7 and (v_out->>'code_review_recorded')::boolean and exists (select 1 from public.switchboard_run_requests r, jsonb_array_elements(r.evidence) e where r.id = v_dop and (e->>'check') = 'code_review' and (e->>'commit') = c_commit and (e->>'review_id') = v_rev::text), false) then
      raise exception 'smoke check: queue, a logic data operation copies 7 checks and records the code review (got %)', v_out;
    end if;
    v_calls := v_calls + 1;
    v_msg := null; v_state := null;
    begin perform public.switchboard_queue_run_request(jsonb_build_object('page', 'undo', 'project_code', 'smoke-261-a', 'headline', 'H', 'problem', '{"label": "P", "sentence": "S"}'::jsonb, 'side_effects', 'S', 'steps', '[{"code": "write"}]'::jsonb, 'counts', '{"undo_up_to": 3}'::jsonb, 'undo_of', jsonb_build_object('run_tag', 'x', 'request_id', v_dop)));
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg not like '%is a logic run, which has no undo page%' then
      raise exception 'smoke check: queue, an undo of a logic run (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;

    -- ---- 8b. consume (item 5): the code review must still be reviewed; then the write is approved ----
    v_tok := substring(public.switchboard_issue_run_link(v_dop)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tok);
    update public.switchboard_code_reviews set status = 'changes_required' where id = v_rev;
    v_msg := null; v_state := null;
    begin perform public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, 3);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '55000' or v_msg not like '%not both rehearsed and reviewed%' then
      raise exception 'smoke check: consume, a code review no longer reviewed (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;

    update public.switchboard_code_reviews set status = 'reviewed' where id = v_rev;
    v_act := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, 3)->>'action_id')::uuid;
    if not coalesce(v_act is not null, false) then
      raise exception 'smoke check: consume, a logic data operation approved (got %)', v_act;
    end if;
    v_calls := v_calls + 1;

    update public.switchboard_actions set picked_up_at = now(), status = 'failed' where id = v_act;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'smoke check', '{"ok": false}', now(), now()) returning id into v_run;

    -- ---- 8c. record_run_outcome (item 7): a logic run's job, input, class_kept and id_file; still_left ----
    v_msg := null; v_state := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"job": {"batches_done": 8, "batches": 7, "errors": 0}}'::jsonb);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '22023' or v_msg not like '%job is exactly%' then
      raise exception 'smoke check: outcome, a job with more done than batches (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;
    v_msg := null; v_state := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"id_file": "none"}'::jsonb);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '22023' or v_msg not like '%id_file is deleted or left on ids input%' then
      raise exception 'smoke check: outcome, id_file none on ids input (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;
    v_msg := null; v_state := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"class_kept": {"name": "OtherBatch", "why": "x"}}'::jsonb);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '22023' or v_msg not like '%class_kept is exactly%' then
      raise exception 'smoke check: outcome, class_kept of another class (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;
    v_msg := null; v_state := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"input": "search"}'::jsonb);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '22023' or v_msg not like '%input must be%' then
      raise exception 'smoke check: outcome, input not the class input (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;

    perform public.switchboard_record_run_outcome(v_run,
      '{"changed": 1, "job": {"batches_done": 2, "batches": 7, "errors": 1}, "input": "ids", "id_file": "left", "class_kept": {"name": "SmokeFixBatch", "why": "it stopped at batch 3"}}'::jsonb);
    if not coalesce((select (outcome->'still_left') = '{"class": true, "id_file": true}'::jsonb from public.switchboard_run_requests where id = v_dop), false) then
      raise exception 'smoke check: outcome, still_left on the logic run (got %)', (select outcome from public.switchboard_run_requests where id = v_dop);
    end if;
    v_calls := v_calls + 1;

    -- ---- 8d. queue (item 2): the removal page ----
    v_rmv := jsonb_build_object(
      'page', 'remove_temp_code', 'project_code', 'smoke-261-a', 'run_tag', 'smoke-261-a-s6-ef78', 'headline', 'SMOKE CHECK: 261 REMOVAL', 'simulation', false,
      'problem', '{"label": "P1", "sentence": "A smoke check."}'::jsonb, 'side_effects', 'None, a smoke check.',
      'orgs', jsonb_build_array(c_prod),
      'operation', jsonb_build_object('kind', 'remove_class', 'object', 'Gift__c', 'object_label', 'Gift', 'class', v_cls - 'input'::text),
      'removal_of', jsonb_build_object('request_id', v_dop, 'run_tag', 'smoke-261-a-s1-ab12'),
      'temp_code', '{"removal_test": "SmokeOtherTest"}'::jsonb, 'steps', c_full);
    v_msg := null; v_state := null;
    begin perform public.switchboard_queue_run_request((v_rmv - 'temp_code') || jsonb_build_object('steps', c_file));
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg not like '%removes only what the logic run left%' then
      raise exception 'smoke check: queue, a removal page with only the file left when the class is too (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;
    v_msg := null; v_state := null;
    begin perform public.switchboard_queue_run_request(v_rmv || '{"temp_code": {"removal_test": "AnotherTest"}}'::jsonb);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg not like '%temp_code is {removal_test}, the logic run%' then
      raise exception 'smoke check: queue, a removal page with another removal test (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;
    v_msg := null; v_state := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(v_rmv, '{operation,class,commit}', to_jsonb(c_new)));
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg not like '%must be the logic run''s own%' then
      raise exception 'smoke check: queue, a removal page with another commit (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;
    v_msg := null; v_state := null;
    begin perform public.switchboard_queue_run_request(jsonb_set(v_rmv, '{removal_of,request_id}', to_jsonb(v_pre::text)));
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg not like '%is not a logic data operation%' then
      raise exception 'smoke check: queue, a removal page for a pre-check (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;
    v_msg := null; v_state := null;
    begin perform public.switchboard_queue_run_request(v_rmv || '{"counts": {"expected": 1}}'::jsonb);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg not like '%leave counts out of a removal page%' then
      raise exception 'smoke check: queue, a removal page with counts (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;
    v_msg := null; v_state := null;
    begin perform public.switchboard_queue_run_request(v_rmv || jsonb_build_object('orgs', jsonb_build_array(c_sb)));
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg not like '%one production org only%' then
      raise exception 'smoke check: queue, a removal page on a sandbox (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;

    v_rm1 := (public.switchboard_queue_run_request(v_rmv)->>'request_id')::uuid;
    -- ---- 8e. consume and outcome on the removal page: it removes the class and leaves the file ----
    update public.switchboard_actions set status = 'succeeded' where id = v_act;
    v_tok := substring(public.switchboard_issue_run_link(v_rm1)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tok);
    v_act := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, null)->>'action_id')::uuid;
    if not coalesce(v_act is not null, false) then
      raise exception 'smoke check: consume, the removal page approved (got %)', v_act;
    end if;
    v_calls := v_calls + 1;

    update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_act;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'smoke check', '{"ok": true, "pass": true}', now(), now()) returning id into v_run;
    v_msg := null; v_state := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"changed": 0}'::jsonb);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '22023' or v_msg not like '%a removal page''s outcome has remove%' then
      raise exception 'smoke check: outcome, a removal page with no remove (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;
    v_msg := null; v_state := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"remove": {"removed": ["SmokeFixBatch"], "test_count": 3, "id_file": "none"}}'::jsonb);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '22023' or v_msg not like '%remove.id_file is deleted or left%' then
      raise exception 'smoke check: outcome, a removal page id_file none though it deletes the file (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;

    perform public.switchboard_record_run_outcome(v_run, '{"remove": {"removed": ["SmokeFixBatch", "SmokeFixBatchTest"], "test_count": 3, "id_file": "left"}}'::jsonb);
    if not coalesce((select (outcome->'still_left') = '{"class": false, "id_file": true}'::jsonb from public.switchboard_run_requests where id = v_rm1), false) then
      raise exception 'smoke check: outcome, still_left on the removal page (got %)', (select outcome from public.switchboard_run_requests where id = v_rm1);
    end if;
    v_calls := v_calls + 1;
    v_msg := null; v_state := null;
    begin perform public.switchboard_retry_run(v_tok, v_p->>'fingerprint', c_ready);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '55000' or v_msg not like '%changed since this removal page was queued%' then
      raise exception 'smoke check: retry, a removal page whose logic run has changed since (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;
    v_msg := null; v_state := null;
    begin perform public.switchboard_queue_run_request(v_rmv);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg not like '%removes only what the logic run left (only the Id file)%' then
      raise exception 'smoke check: queue, the whole removal once the class is gone (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;

    -- Two pages for the file left; the first deletes it, so the second is refused at its Approve.
    v_rm4 := (public.switchboard_queue_run_request((v_rmv - 'temp_code') || jsonb_build_object('steps', c_file))->>'request_id')::uuid;
    v_rm5 := (public.switchboard_queue_run_request((v_rmv - 'temp_code') || jsonb_build_object('steps', c_file, 'headline', 'SMOKE CHECK: 261 REMOVAL 2'))->>'request_id')::uuid;
    v_tok := substring(public.switchboard_issue_run_link(v_rm4)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tok);
    v_act := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, null)->>'action_id')::uuid;
    update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_act;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'smoke check', '{"ok": true, "pass": true}', now(), now()) returning id into v_run;
    v_msg := null; v_state := null;
    begin perform public.switchboard_record_run_outcome(v_run, '{"remove": {"removed": ["SmokeFixBatch"], "test_count": 0, "id_file": "deleted"}}'::jsonb);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '22023' or v_msg not like '%names only the Id file%' then
      raise exception 'smoke check: outcome, a file-only page naming a class (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;

    perform public.switchboard_record_run_outcome(v_run, '{"remove": {"removed": ["dataop-ids:SmokeFixBatch:smoke-261-a-s1-ab12"], "test_count": 0, "id_file": "deleted"}}'::jsonb);
    v_tok := substring(public.switchboard_issue_run_link(v_rm5)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tok);
    v_msg := null; v_state := null;
    begin perform public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, null);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '55000' or v_msg not like '%changed since this removal page was queued%' then
      raise exception 'smoke check: consume, a removal page once nothing is left (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;
    v_msg := null; v_state := null;
    begin perform public.switchboard_queue_run_request((v_rmv - 'temp_code') || jsonb_build_object('steps', c_file));
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg not like '%left nothing in production%' then
      raise exception 'smoke check: queue, a removal page once nothing is left (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;

    -- ---- 8f. record_run_evidence (item 4): the tests check, on a logic pre-check only, at the class's commit ----
    update public.switchboard_actions set status = 'succeeded' where user_id = c_alex and project_code = 'smoke-261-a' and status = 'consumed';
    v_tok := substring(public.switchboard_issue_run_link(v_pre)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tok);
    v_act := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, null)->>'action_id')::uuid;
    update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_act;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'smoke check', jsonb_build_object('ok', true, 'pass', true, 'checks',
            jsonb_build_array(jsonb_build_object('check', 'tests', 'org', 'sandbox', 'count', 14, 'commit', c_new))),
            now() + interval '1 second', now() + interval '1 second') returning id into v_run;
    v_msg := null; v_state := null;
    begin perform public.switchboard_record_run_evidence(v_run);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg not like '%at another commit than the logic run''s class%' then
      raise exception 'smoke check: evidence, a tests check at another commit (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;

    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'smoke check', '{"ok": true, "pass": true, "checks": [{"check": "tests", "org": "sandbox", "count": 0}]}',
            now() + interval '2 seconds', now() + interval '2 seconds') returning id into v_run;
    v_msg := null; v_state := null;
    begin perform public.switchboard_record_run_evidence(v_run);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg not like '%or tests that isn''t%' then
      raise exception 'smoke check: evidence, a tests check counting none (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;

    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'smoke check', jsonb_build_object('ok', true, 'pass', true, 'checks',
            jsonb_build_array(jsonb_build_object('check', 'tests', 'org', 'sandbox', 'count', 15, 'commit', c_commit))),
            now() + interval '3 seconds', now() + interval '3 seconds') returning id into v_run;
    perform public.switchboard_record_run_evidence(v_run);
    if not coalesce((select bool_or((e->>'check') = 'tests' and (e->'count') = '15'::jsonb and not coalesce((e->>'voided')::boolean, false)) from public.switchboard_run_requests r, jsonb_array_elements(r.evidence) e where r.id = v_pre), false) then
      raise exception 'smoke check: evidence, the tests check kept with its count (got %)', (select evidence from public.switchboard_run_requests where id = v_pre);
    end if;
    v_calls := v_calls + 1;
    v_upd := jsonb_build_object('page', 'precheck', 'project_code', 'smoke-261-b', 'run_tag', 'smoke-261-b-s1-ab12', 'headline', 'SMOKE CHECK: 261 UPDATE', 'simulation', false,
      'problem', '{"label": "P1", "sentence": "A smoke check."}'::jsonb, 'side_effects', 'None.', 'orgs', jsonb_build_array(c_prod, c_sb),
      'operation', '{"kind": "update", "object": "Gift__c", "field": "Campaign__c", "value": "X"}'::jsonb,
      'selected_by', '{"kind": "ids", "text": "3 ids"}'::jsonb, 'counts', '{"expected": 3, "total": 3}'::jsonb, 'steps', '[{"code": "count_listed"}]'::jsonb);
    v_upre := (public.switchboard_queue_run_request(v_upd)->>'request_id')::uuid;
    v_tok := substring(public.switchboard_issue_run_link(v_upre)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tok);
    v_act := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, null)->>'action_id')::uuid;
    update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_act;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'smoke check', '{"ok": true, "pass": true, "checks": [{"check": "tests", "org": "sandbox", "count": 3}]}',
            now() + interval '1 second', now() + interval '1 second') returning id into v_run;
    v_msg := null; v_state := null;
    begin perform public.switchboard_record_run_evidence(v_run);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg not like '%comes only from a logic run''s pre-check%' then
      raise exception 'smoke check: evidence, a tests check on an update (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;

    -- ---- 8g. correct (item 6): a logic run's edit kinds, and its code correction with a new review ----
    v_msg := null; v_state := null;
    begin perform public.switchboard_correct_run_request(v_pre, 'field', v_lp, c_why);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg not like '%changing the fields changes the class%' then
      raise exception 'smoke check: correct, a field edit on a logic run (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;
    v_msg := null; v_state := null;
    begin perform public.switchboard_correct_run_request(v_pre, 'value', v_lp, c_why);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg not like '%a logic run has no value edit%' then
      raise exception 'smoke check: correct, a value edit on a logic run (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;
    v_msg := null; v_state := null;
    begin perform public.switchboard_correct_run_request(v_pre, 'code', jsonb_set(v_lp, '{operation,class,commit}', to_jsonb(c_new)), c_why);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg not like '%names its new code review%' then
      raise exception 'smoke check: correct, a code edit with no new review (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;
    v_msg := null; v_state := null;
    begin perform public.switchboard_correct_run_request(v_rm5, 'records', v_rmv, c_why);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg not like '%a removal page changes only its wording%' then
      raise exception 'smoke check: correct, a removal page records edit (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;

    insert into public.switchboard_code_reviews (user_id, request_id, commit, review, status)
    values (c_alex, v_pre, c_new, '{}'::jsonb, 'open') returning id into v_rev2;
    v_msg := null; v_state := null;
    begin perform public.switchboard_correct_run_request(v_pre, 'code', jsonb_set(v_lp, '{operation,class,commit}', to_jsonb(c_new)) || jsonb_build_object('code_review', jsonb_build_object('review_id', v_rev2, 'commit', c_new)), c_why);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg not like '%needs a reviewed review%' then
      raise exception 'smoke check: correct, a code edit whose review is open (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;

    update public.switchboard_code_reviews set status = 'reviewed' where id = v_rev2;
    v_out := public.switchboard_correct_run_request(v_pre, 'code',
               jsonb_set(v_lp, '{operation,class,commit}', to_jsonb(c_new)) || jsonb_build_object('code_review', jsonb_build_object('review_id', v_rev2, 'commit', c_new)), c_why);
    if not coalesce((v_out->>'version')::integer = 2 and (select status = 'superseded' and superseded_by = c_new from public.switchboard_code_reviews where id = v_rev) and not exists (select 1 from public.switchboard_run_requests r, jsonb_array_elements(r.evidence) e where r.id = v_pre and (e->>'check') in ('tests', 'rehearsal') and not coalesce((e->>'voided')::boolean, false)), false) then
      raise exception 'smoke check: correct, a logic code edit voids the tests and the rehearsal and supersedes the old review (got %)', v_out;
    end if;
    v_calls := v_calls + 1;

    raise exception 'logic_runs_smoke_undo';
  exception when others then
    if sqlerrm <> 'logic_runs_smoke_undo' then raise; end if;
  end;
  raise notice '261 smoke check: % calls as expected; everything undone.', v_calls;
end;
$$;

-- ============================================================================
-- 9. Result: must say CONFORMANT. Then run supabase/tests/sb3_pages-h6v/12_logic_runs_test.sql with --test.
-- ============================================================================
select public.platform_check_conformance() as conformance;
