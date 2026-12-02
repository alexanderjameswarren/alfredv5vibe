-- 266 (numbered at s49 by claims.cmd number-migration), sb3_pages-h6v s49, task 6.pg2a: the database side of data runs'
-- request.manifest (rule 4), as spec 17.28.5 plans it. Two functions replaced; no table change and no data change.
-- Live state checked on 2026-12-01 (s49): both bodies are 261's exactly (prosrc md5 e5285a0e for
-- switchboard_correct_run_request, c82904b5 for switchboard_record_run_evidence), so each is 261's text with only the
-- lines below changed. Grants restated as 261 has them; anon gets nothing.
--   1. switchboard_correct_run_request: manifest, rerun_manifest and base_manifest join c_words, so a correction may
--      change them (the module rebuilds the manifest for every step and count a correction changes; the tool checks its
--      shape, runContract's manifestProblems, from 6.pg2b). A wording edit on a correction page keeps the stored
--      base_manifest unless it sends one; off a correction page a wording edit's base_manifest is dropped. A correction
--      that reruns a check stores the base_manifest it sends, and only that: a stored one may describe other counts.
--   2. switchboard_record_run_evidence: when a correction returns to its base page, the manifest comes back from
--      base_manifest with the steps; with no base_manifest the correction's own manifest is taken out, so no page shows
--      a manifest of other steps. base_manifest goes, as base_steps and base_phases do.
-- The manifest's shape is not checked here (spec 17.28.1): requests stored before it have none, and the page gives the
-- same reason the tool does, so the one check lives in runContract.js.
-- Ends with a smoke check (undone) and the conformance check.
-- Test: supabase/tests/sb3_pages-h6v/17_manifest_words_test.sql, with --test, after this is applied.

-- ============================================================================
-- 1. switchboard_correct_run_request: the three manifests may change; base_manifest kept on a correction page.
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
  -- 266: the base page's manifest that a wording edit keeps on a correction page.
  v_bm      jsonb;
  -- Words only: what every kind may change (250's wording rule), what the database sets, (252) the base steps and
  -- phases the database keeps, (s26b) pretend, which the database keeps as stored (v_keep below), and (s27b, O2) the
  -- structured allows, which changes as diagnosis_allows does. 266: the module's manifests (request.manifest, a data
  -- operation's rerun_manifest, a correction page's base_manifest), rebuilt by the module for whatever a correction
  -- changes; their shape is the tool's to check (runContract's manifestProblems).
  c_words   constant text[] := array['headline', 'side_effects', 'problem', 'diagnosis_allows', 'allows', 'changed', 'page', 'id', 'version',
                                     'corrected_at', 'simulation', 'pretend', 'base_steps', 'base_phases',
                                     'manifest', 'rerun_manifest', 'base_manifest'];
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
  -- 266: a wording edit on a correction page keeps the stored base_manifest (the manifest of the page it returns to)
  -- unless it sends its own: wording changes no step or count. Off a correction page a wording edit's is dropped below.
  v_bm := case when jsonb_typeof(p_request->'base_manifest') is not null and jsonb_typeof(p_request->'base_manifest') <> 'null'
                 then jsonb_build_object('base_manifest', p_request->'base_manifest')
               when v_row.request ? 'base_manifest' then jsonb_build_object('base_manifest', v_row.request->'base_manifest')
               else '{}'::jsonb end;

  if cardinality(v_reruns) = 0 then
    -- Wording or what diagnosis allows: nothing runs again, nothing is voided, no page of its own; the next page carries
    -- the block. The version stays, so a live link stays live; its page must reload, as the fingerprint changed.
    -- 252: the page key stays the row's (a request on its correction page stays one), and kept base steps stay. On a
    -- correction page the correction's own changed block stays (the page shows what it reruns), the wording edit
    -- under changed.wording.
    update public.switchboard_run_requests
       set request = ((p_request - c_set) - 'base_manifest')
                     || jsonb_build_object('page', v_row.page,
                                           'changed', case when v_row.page = 'correction' and jsonb_typeof(v_row.request->'changed') = 'object'
                                                           then (v_row.request->'changed') || jsonb_build_object('wording',
                                                                  p_changed || jsonb_build_object('edit_kind', p_edit_kind, 'from_version', v_row.version))
                                                           else p_changed || jsonb_build_object('edit_kind', p_edit_kind, 'from_version', v_row.version) end)
                     || case when v_row.page = 'correction' then v_base || v_bm else '{}'::jsonb end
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
-- 2. switchboard_record_run_evidence: the return takes base_manifest as its manifest.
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
    -- 266: the manifest of the page it returns to, kept by switchboard_correct_run_request as base_manifest. Without
    -- one, the correction's own manifest goes too, so no page shows a manifest of other steps: the page then says it has
    -- none, and the module refuses it, until a wording correction adds one.
    if jsonb_typeof(v_req->'base_manifest') = 'object' then
      v_req := v_req || jsonb_build_object('manifest', v_req->'base_manifest');
    else
      v_req := v_req - 'manifest';
    end if;
    v_req := v_req - array['base_steps', 'base_phases', 'base_manifest'];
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
-- 3. Function comments: what each now takes.
-- ============================================================================
-- Each function keeps its comment (a replace keeps it); 266 adds one sentence to each, once.
do $$
declare
  v_fn record;
  v_old text;
begin
  for v_fn in select * from (values
    ('public.switchboard_correct_run_request(uuid, text, jsonb, jsonb)'::regprocedure, '266: any edit may change manifest, rerun_manifest and base_manifest (the module''s request.manifest, its shape the tool''s to check); a wording edit on a correction page keeps the stored base_manifest unless it sends one, and drops one sent off a correction page; an edit that reruns a check stores only the base_manifest it sends.'),
    ('public.switchboard_record_run_evidence(uuid)'::regprocedure, '266: a correction returning to its base page takes its manifest from base_manifest, or loses the correction''s manifest when there is none; base_manifest goes with base_steps.')
  ) t(fn, words) loop
    v_old := coalesce(obj_description(v_fn.fn, 'pg_proc'), '');
    if position('266:' in v_old) = 0 then
      execute format('comment on function %s is %L', v_fn.fn, btrim(v_old || ' ' || v_fn.words));
    end if;
  end loop;
end;
$$;

-- ============================================================================
-- 4. Smoke check: each changed line reached, then everything undone.
-- ============================================================================
-- As 261's: it runs as Alex (auth.uid() from the JWT claims), on requests in a smoke-266 project that it makes; the
-- run is made by hand; everything is undone by raising a sentinel caught by name.
do $$
declare
  c_alex   constant uuid := '26f0707f-b586-4a3e-841c-8c313d6ab1e5';
  c_ready  constant jsonb := '{"answer": "running", "panel": true, "helper": true}';
  c_why    constant jsonb := '{"reason": "A smoke check.", "items": [{"what": "Records", "old": "3", "new": "4"}]}';
  c_steps  constant jsonb := '[{"code": "count_listed"}, {"code": "login_can_change"}, {"code": "list_automation"}, {"code": "save_backup"}, {"code": "create_test"}, {"code": "rehearse_operation"}, {"code": "rehearse_undo"}, {"code": "delete_test"}]';
  c_m0     constant jsonb := '{"version": 1, "identity_line": "smoke m0"}';
  c_m1     constant jsonb := '{"version": 1, "identity_line": "smoke m1, the correction"}';
  c_m2     constant jsonb := '{"version": 1, "identity_line": "smoke m2, the correction reworded"}';
  c_b1     constant jsonb := '{"version": 1, "identity_line": "smoke b1, the pre-check it returns to"}';
  v_req    jsonb;
  v_fix    jsonb;
  v_row    jsonb;
  v_p      jsonb;
  v_tok    text;
  v_pre    uuid;
  v_act    uuid;
  v_run    uuid;
  v_msg    text;
  v_state  text;
  v_calls  integer := 0;
begin
  begin
    perform set_config('request.jwt.claim.sub', c_alex::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_alex, 'role', 'authenticated')::text, true);
    v_req := jsonb_build_object('page', 'precheck', 'project_code', 'smoke-266-a', 'run_tag', 'smoke-266-a-s1-ab12', 'headline', 'SMOKE CHECK: 266',
      'simulation', false, 'problem', '{"label": "P1", "sentence": "A smoke check."}'::jsonb, 'side_effects', 'None, a smoke check.',
      'orgs', '[{"alias": "smoke-prod", "org_type": "production", "role": "target"}, {"alias": "smoke-sb", "org_type": "sandbox", "role": "rehearsal"}]'::jsonb,
      'operation', '{"kind": "update", "object": "Gift__c", "field": "Campaign__c", "value": "X"}'::jsonb,
      'selected_by', '{"kind": "ids", "text": "3 ids"}'::jsonb, 'counts', '{"expected": 3, "total": 3}'::jsonb,
      'steps', c_steps, 'manifest', c_m0);
    v_pre := (public.switchboard_queue_run_request(v_req)->>'request_id')::uuid;

    -- 4a. A records correction that changes the manifest and sends base_manifest (261 refused manifest as a change
    -- outside the kind): stored on the correction page with both, the request's own steps kept as base_steps.
    v_fix := v_req || jsonb_build_object('selected_by', '{"kind": "ids", "text": "4 ids"}'::jsonb, 'counts', '{"expected": 4, "total": 4}'::jsonb,
                                         'steps', '[{"code": "count_listed"}, {"code": "save_backup"}]'::jsonb, 'manifest', c_m1, 'base_manifest', c_b1);
    perform public.switchboard_correct_run_request(v_pre, 'records', v_fix, c_why);
    select request into v_row from public.switchboard_run_requests where id = v_pre;
    if v_row->>'page' is distinct from 'correction' or v_row->'manifest' is distinct from c_m1 or v_row->'base_manifest' is distinct from c_b1
       or v_row->'base_steps' is distinct from c_steps then
      raise exception 'smoke check: correct, records with a changed manifest and a base_manifest (got %)', v_row;
    end if;
    v_calls := v_calls + 1;

    -- 4b. A wording edit on the correction page with a new manifest and no base_manifest: the stored one is kept.
    perform public.switchboard_correct_run_request(v_pre, 'wording', (v_fix - 'base_manifest') || jsonb_build_object('manifest', c_m2, 'headline', 'SMOKE CHECK: 266 REWORDED'),
                                                   '{"reason": "Wording.", "items": [{"what": "Headline", "old": "a", "new": "b"}]}'::jsonb);
    select request into v_row from public.switchboard_run_requests where id = v_pre;
    if v_row->'manifest' is distinct from c_m2 or v_row->'base_manifest' is distinct from c_b1 or v_row->>'page' is distinct from 'correction' then
      raise exception 'smoke check: correct, a wording edit keeps the stored base_manifest (got %)', v_row;
    end if;
    v_calls := v_calls + 1;

    -- 4c. A key outside c_words is still refused, naming it.
    v_msg := null; v_state := null;
    begin perform public.switchboard_correct_run_request(v_pre, 'records', v_fix || '{"keep_test_records": true}'::jsonb, c_why);
    exception when others then v_msg := sqlerrm; v_state := sqlstate; end;
    if v_state is distinct from '23514' or v_msg not like '%it also changed keep_test_records%' then
      raise exception 'smoke check: correct, a key outside c_words (got %: %)', v_state, coalesce(v_msg, 'accepted');
    end if;
    v_calls := v_calls + 1;

    -- 4d. The correction's rerun passes: back on the pre-check, its own steps and base_manifest as its manifest.
    v_tok := substring(public.switchboard_issue_run_link(v_pre)->>'url' from '/run/([0-9a-f]{64})$');
    v_p := public.switchboard_run_preview(v_tok);
    v_act := (public.switchboard_consume_run_link(v_tok, v_p->>'fingerprint', c_ready, null)->>'action_id')::uuid;
    update public.switchboard_actions set picked_up_at = now(), status = 'succeeded' where id = v_act;
    insert into public.switchboard_runs (user_id, action_id, mode, summary, result, started_at, finished_at)
    values (c_alex, v_act, 'real', 'smoke check',
            '{"ok": true, "pass": true, "checks": [{"check": "count", "org": "production"}, {"check": "backup", "org": "production"}, {"check": "sample", "org": "production"}]}',
            now() + interval '1 second', now() + interval '1 second') returning id into v_run;
    perform public.switchboard_record_run_evidence(v_run);
    select request into v_row from public.switchboard_run_requests where id = v_pre;
    if v_row->>'page' is distinct from 'precheck' or v_row->'manifest' is distinct from c_b1 or (v_row ? 'base_manifest')
       or v_row->'steps' is distinct from c_steps then
      raise exception 'smoke check: evidence, the return takes base_manifest as the manifest (got %)', v_row;
    end if;
    v_calls := v_calls + 1;

    raise exception 'manifest_words_smoke_undo';
  exception when others then
    if sqlerrm <> 'manifest_words_smoke_undo' then raise; end if;
  end;
  raise notice '266 smoke check: % groups of calls as expected; everything undone.', v_calls;
end;
$$;

-- ============================================================================
-- 5. Result: must say CONFORMANT. Then run supabase/tests/sb3_pages-h6v/17_manifest_words_test.sql with --test.
-- ============================================================================
select public.platform_check_conformance() as conformance;
