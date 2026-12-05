-- 269 (numbered at s10), sb3_runpages-w4p 7b.1 s9: the code review payload (docs/7b-run-contract.md section 11),
-- C3 (section 9) and the logic run's job (section 7).
--
--   0. A guard: each function replaced below is still the body this file was written against (prosrc md5, CRLF read as
--      LF, measured live on 2026-12-04): 227's issue_link, 250's record_code_review, 264's record_run_outcome. If any
--      differs, nothing in this file runs. This file touches none of 270's functions (the request file), so either may
--      be applied first.
--   1. switchboard_code_reviews gains commit_full (40 hex, starting with commit), base_commit, diff (the desktop
--      helper's git diff at commit_full), diff_sha256 and diff_at, each checked; a review with a full commit is never
--      reviewed before its diff arrives. claude_reader reads the new columns, as it reads the others.
--   2. switchboard_record_code_review: 250's, now requiring commit_full (the full 40 characters) and refusing files,
--      old_text and new_text anywhere (the text comes from git now), and the keys the database keeps (diff and the
--      rest). notes and for_you findings are {path, line}. commit stays the request's class commit, which consume
--      compares.
--   3. switchboard_record_code_diff(uuid, jsonb), new, service role only (the runner's POST /code-diff): stores the
--      helper's {review_id, repo, commit, base_commit, files [{path, old_path?, status, patch}], git_version} once, on
--      a review of p_user's with a full commit; refuses a commit that isn't the review's commit_full, a superseded
--      review, and a second, different diff. The same diff again returns already.
--   4. switchboard_issue_link: 227's, refusing the retired data-run kinds (sf_dataop, sf_datawrite,
--      sf_read_prod_data). sf_dataquery stays.
--   5. switchboard_record_run_outcome: 264's, with a logic run's job {id, started_at} (Start's job Id and when it
--      started, the runner writes it from Start's result), optionally with {batches_done, batches, errors}; the old
--      {batches_done, batches, errors} alone is still taken.
-- Grants are restated; anon gets nothing. Ends with a smoke check (undone) and the conformance check.
-- Test: supabase/tests/sb3_runpages-w4p/4_review_rerun_c3_test.sql, with --test, after this and 270 are
-- applied.

-- ============================================================================
-- 0. Guard: the live bodies are the ones this file replaces.
-- ============================================================================
do $$
declare
  v_want constant text[][] := array[
    ['public.switchboard_issue_link(uuid)', '3153154fd6a3c387374da7a5c933e66c', '227'],
    ['public.switchboard_record_code_review(uuid, jsonb)', 'b5239756df09355b071221c2caccabe9', '250'],
    ['public.switchboard_record_run_outcome(uuid, jsonb)', '62f79cca6c8930f7ad278763a0a70d0c', '264']];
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
-- 1. switchboard_code_reviews: the full commit and the helper's diff.
-- ============================================================================
alter table public.switchboard_code_reviews
  add column commit_full text,
  add column base_commit text,
  add column diff        jsonb,
  add column diff_sha256 text,
  add column diff_at     timestamptz;
alter table public.switchboard_code_reviews
  add constraint switchboard_code_reviews_commit_full_check
    check (commit_full is null or (commit_full ~ '^[0-9a-f]{40}$' and left(commit_full, length(commit)) = commit)),
  add constraint switchboard_code_reviews_base_commit_check
    check (base_commit is null or base_commit ~ '^[0-9a-f]{40}$'),
  add constraint switchboard_code_reviews_diff_check
    check (diff is null or (jsonb_typeof(diff) = 'object' and octet_length(diff::text) <= 2621440)),
  add constraint switchboard_code_reviews_diff_sha256_check
    check (diff_sha256 is null or diff_sha256 ~ '^[0-9a-f]{64}$'),
  -- The diff comes whole: with its base, its hash and its time, and only on a review with a full commit.
  add constraint switchboard_code_reviews_diff_whole
    check ((diff is null) = (base_commit is null) and (diff is null) = (diff_sha256 is null) and (diff is null) = (diff_at is null)
           and (diff is null or commit_full is not null)),
  -- Section 11: until the diff arrives, Reviewed stays off. Reviews from before (no commit_full) are left as they are.
  add constraint switchboard_code_reviews_reviewed_has_diff
    check (status <> 'reviewed' or commit_full is null or diff is not null);
comment on column public.switchboard_code_reviews.commit_full is
  'The reviewed commit, all 40 characters (7b.1 section 11); commit is its start, the request''s class commit. Null on reviews from before s9.';
comment on column public.switchboard_code_reviews.base_commit is
  'The commit the diff is taken against (40 characters), from the desktop helper.';
comment on column public.switchboard_code_reviews.diff is
  'The desktop helper''s git diff at commit_full: {repo, commit, base_commit, files [{path, old_path?, status added|modified|deleted|renamed, patch (git diff -U10, no colour)}], git_version}. Written once, by switchboard_record_code_diff.';
comment on column public.switchboard_code_reviews.diff_sha256 is
  'SHA-256 of the stored diff, so the same diff sent again is recognised.';
comment on column public.switchboard_code_reviews.diff_at is
  'When the diff arrived. Until then the page says "Waiting for the desktop helper''s diff" and Reviewed stays off.';
grant select (commit_full, base_commit, diff, diff_sha256, diff_at) on table public.switchboard_code_reviews to claude_reader;

-- ============================================================================
-- 2. switchboard_record_code_review: the full commit; no file text.
-- ============================================================================
create or replace function public.switchboard_record_code_review(p_request_id uuid, p_review jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user   uuid := auth.uid();
  v_commit text := p_review->>'commit';
  v_full   text := p_review->>'commit_full';
  v_id     uuid;
  v_super  integer;
  v_ok     boolean;
begin
  if v_user is null then
    raise exception 'switchboard_record_code_review: no signed-in user.' using errcode = '28000';
  end if;
  if not exists (select 1 from public.switchboard_run_requests where id = p_request_id and user_id = v_user) then
    raise exception 'switchboard_record_code_review: no such request.' using errcode = 'P0002';
  end if;
  if jsonb_typeof(p_review) is distinct from 'object' or v_commit is null or v_commit !~ '^[0-9a-f]{7,40}$' then
    raise exception 'switchboard_record_code_review: add commit: the request''s class commit hash.' using errcode = '23514';
  end if;
  -- s9 (section 11): the full 40 characters, which the helper's diff and the deploy are taken at.
  if jsonb_typeof(p_review->'commit_full') is distinct from 'string' or v_full !~ '^[0-9a-f]{40}$' or left(v_full, length(v_commit)) <> v_commit then
    raise exception 'switchboard_record_code_review: add commit_full: the reviewed commit, all 40 characters, starting with commit.' using errcode = '23514';
  end if;
  -- The files' text comes from git at commit_full now (the desktop helper's diff), never from the review.
  if (p_review ?| array['files', 'diff', 'base_commit', 'diff_sha256', 'diff_at'])
     or jsonb_path_exists(p_review, 'lax $.** ? (exists (@.old_text) || exists (@.new_text))') then
    raise exception 'switchboard_record_code_review: leave out files, old_text and new_text: the desktop helper sends the diff at commit_full.' using errcode = '23514';
  end if;
  if jsonb_typeof(p_review->'findings') is distinct from 'object' then
    raise exception 'switchboard_record_code_review: add findings (spec 4.3).' using errcode = '23514';
  end if;
  -- notes and for_you findings point at a line as {path, line}: the line at commit_full, or the old line in a deleted
  -- file. Whether it is a changed line is codeReviewProblems', once the diff is on the page. Checked in steps.
  v_ok := (p_review->'notes') is null or jsonb_typeof(p_review->'notes') = 'array';
  if v_ok then
    v_ok := not exists (
      select 1 from jsonb_array_elements(coalesce(p_review->'notes', '[]'::jsonb)) n
       where jsonb_typeof(n) <> 'object' or jsonb_typeof(n->'path') is distinct from 'string' or btrim(n->>'path') = ''
          or jsonb_typeof(n->'line') is distinct from 'number' or (n->'line')::text !~ '^[1-9][0-9]{0,6}$');
  end if;
  if v_ok and jsonb_typeof(p_review->'findings'->'for_you') = 'array' then
    v_ok := not exists (
      select 1 from jsonb_array_elements(p_review->'findings'->'for_you') f
       where jsonb_typeof(f) = 'object' and (f ? 'path' or f ? 'line')
         and (jsonb_typeof(f->'path') is distinct from 'string' or btrim(f->>'path') = ''
              or jsonb_typeof(f->'line') is distinct from 'number' or (f->'line')::text !~ '^[1-9][0-9]{0,6}$'));
  end if;
  if not v_ok then
    raise exception 'switchboard_record_code_review: each note, and each for_you finding that points at a line, has path and line (a whole number, 1 or more).' using errcode = '23514';
  end if;
  update public.switchboard_code_reviews
     set status = 'superseded', superseded_by = v_commit, updated_at = now()
   where request_id = p_request_id and status <> 'superseded' and commit <> v_commit;
  get diagnostics v_super = row_count;
  insert into public.switchboard_code_reviews (user_id, request_id, commit, commit_full, review)
  values (v_user, p_request_id, v_commit, v_full, p_review - array['acknowledged', 'superseded_by', 'status'])
  returning id into v_id;
  return jsonb_build_object('review_id', v_id, 'commit', v_commit, 'commit_full', v_full, 'superseded', v_super);
end;
$$;
comment on function public.switchboard_record_code_review(uuid, jsonb) is
  'Switchboard 3: record a code review (spec 4.3) of a request''s code at one commit. Older reviews of the request at another commit are marked superseded by it. The finer checks (notes on changed lines, labels) are codeReviewProblems'', run by the queue tool (B3) before this. Returns {review_id, commit, commit_full, superseded}. s9 (7b.1 section 11): commit_full, the full 40 characters, is required; files, old_text and new_text are refused, since the desktop helper sends the diff at commit_full (switchboard_record_code_diff); notes and for_you findings are {path, line}.';
revoke all on function public.switchboard_record_code_review(uuid, jsonb) from public, anon;
grant execute on function public.switchboard_record_code_review(uuid, jsonb) to authenticated;

-- ============================================================================
-- 3. switchboard_record_code_diff: the desktop helper's diff, stored once.
-- ============================================================================
create function public.switchboard_record_code_diff(p_user uuid, p_diff jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_review public.switchboard_code_reviews;
  v_ok     boolean;
  v_sha    text;
  v_store  jsonb;
begin
  if p_user is null then
    raise exception 'switchboard_record_code_diff: no user.' using errcode = '22023';
  end if;
  if jsonb_typeof(p_diff) is distinct from 'object' then
    raise exception 'switchboard_record_code_diff: the diff must be a JSON object.' using errcode = '22023';
  end if;
  if octet_length(p_diff::text) > 2621440 then
    raise exception 'switchboard_record_code_diff: the diff is over 2.5 MB (% bytes).', octet_length(p_diff::text) using errcode = '22023';
  end if;
  -- Checked in steps, each its own statement, so a value is read as a uuid or a list only once its type is known.
  v_ok := (p_diff - array['review_id', 'repo', 'commit', 'base_commit', 'files', 'git_version']) = '{}'::jsonb
          and (p_diff ?& array['review_id', 'repo', 'commit', 'base_commit', 'files', 'git_version'])
          and jsonb_typeof(p_diff->'review_id') = 'string'
          and (p_diff->>'review_id') ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          and jsonb_typeof(p_diff->'repo') = 'string' and btrim(p_diff->>'repo') <> '' and length(p_diff->>'repo') <= 240
          and jsonb_typeof(p_diff->'commit') = 'string' and (p_diff->>'commit') ~ '^[0-9a-f]{40}$'
          and jsonb_typeof(p_diff->'base_commit') = 'string' and (p_diff->>'base_commit') ~ '^[0-9a-f]{40}$'
          and jsonb_typeof(p_diff->'git_version') = 'string' and btrim(p_diff->>'git_version') <> '' and length(p_diff->>'git_version') <= 100
          and jsonb_typeof(p_diff->'files') = 'array';
  if coalesce(v_ok, false) then
    v_ok := jsonb_array_length(p_diff->'files') between 1 and 200;
  end if;
  if coalesce(v_ok, false) then
    v_ok := not exists (
      select 1 from jsonb_array_elements(p_diff->'files') f
       where jsonb_typeof(f) <> 'object'
          or (f - array['path', 'old_path', 'status', 'patch']) <> '{}'::jsonb
          or jsonb_typeof(f->'path') is distinct from 'string' or btrim(f->>'path') = '' or length(f->>'path') > 400
          or (f->>'status') is null or (f->>'status') not in ('added', 'modified', 'deleted', 'renamed')
          or jsonb_typeof(f->'patch') is distinct from 'string'
          or ((f->>'status') = 'renamed') <> (f ? 'old_path')
          or (f ? 'old_path' and (jsonb_typeof(f->'old_path') is distinct from 'string' or btrim(f->>'old_path') = '' or length(f->>'old_path') > 400)));
  end if;
  if coalesce(v_ok, false) then
    v_ok := (select count(distinct f->>'path') from jsonb_array_elements(p_diff->'files') f) = jsonb_array_length(p_diff->'files');
  end if;
  if not coalesce(v_ok, false) then
    raise exception 'switchboard_record_code_diff: the diff is exactly {review_id, repo, commit (40 hex), base_commit (40 hex), files (1 to 200, each {path, old_path (on a rename only), status added|modified|deleted|renamed, patch}, each path once), git_version}. Nothing was stored.'
      using errcode = '22023';
  end if;
  select * into v_review from public.switchboard_code_reviews
   where id = (p_diff->>'review_id')::uuid and user_id = p_user for update;
  if v_review.id is null then
    raise exception 'switchboard_record_code_diff: no such code review (%).', p_diff->>'review_id' using errcode = 'P0002';
  end if;
  if v_review.commit_full is null then
    raise exception 'switchboard_record_code_diff: code review % has no full commit (recorded before s9); record it again. Nothing was stored.', v_review.id
      using errcode = '55000';
  end if;
  if (p_diff->>'commit') <> v_review.commit_full then
    raise exception 'switchboard_record_code_diff: the diff is at %, not the review''s commit %. Nothing was stored.', p_diff->>'commit', v_review.commit_full
      using errcode = '55000';
  end if;
  v_store := p_diff - 'review_id'::text;
  v_sha := encode(sha256(convert_to(v_store::text, 'UTF8')), 'hex');
  if v_review.diff is not null then
    if v_review.diff_sha256 = v_sha then
      return jsonb_build_object('recorded', false, 'already', true, 'review_id', v_review.id);
    end if;
    raise exception 'switchboard_record_code_diff: code review % already has a different diff (stored %). Nothing was stored.', v_review.id, v_review.diff_at
      using errcode = '55000';
  end if;
  if v_review.status = 'superseded' then
    raise exception 'switchboard_record_code_diff: code review % is superseded by %; it needs no diff. Nothing was stored.', v_review.id, v_review.superseded_by
      using errcode = '55000';
  end if;
  update public.switchboard_code_reviews
     set diff = v_store, base_commit = p_diff->>'base_commit', diff_sha256 = v_sha, diff_at = now(), updated_at = now()
   where id = v_review.id;
  return jsonb_build_object('recorded', true, 'already', false, 'review_id', v_review.id, 'files', jsonb_array_length(p_diff->'files'));
end;
$$;
comment on function public.switchboard_record_code_diff(uuid, jsonb) is
  'Switchboard 3 7b.1 s9 (section 11): store the desktop helper''s git diff of a code review at its full commit, once. Called by the runner''s POST /code-diff (service role) for the user its pickup key names. Refuses a diff at another commit than the review''s commit_full, one for a superseded review or one from before s9 (no commit_full), and a second, different diff; the same diff again returns {recorded false, already true}. Returns {recorded, already, review_id, files}.';
revoke all on function public.switchboard_record_code_diff(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.switchboard_record_code_diff(uuid, jsonb) to service_role;

-- ============================================================================
-- 4. switchboard_issue_link: 227's, refusing the retired data-run kinds (C3).
-- ============================================================================
create or replace function public.switchboard_issue_link(p_action_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user    uuid := auth.uid();
  v_action  public.switchboard_actions;
  v_live    uuid;
  v_base    text;
  v_token   text;
  v_kind    text;
  v_expires timestamptz := now() + interval '30 minutes';
begin
  if v_user is null then
    raise exception 'switchboard_issue_link: no signed-in user.' using errcode = '28000';
  end if;

  select * into v_action from public.switchboard_actions
   where id = p_action_id and user_id = v_user;
  if not found then
    raise exception 'switchboard_issue_link: no such action.' using errcode = 'P0002';
  end if;
  -- 7b.1 C3 (contract section 9): the retired data-run kinds get no link. A run page does their work; sf_dataquery stays.
  if v_action.kind in ('sf_dataop', 'sf_datawrite', 'sf_read_prod_data') then
    raise exception 'switchboard_issue_link: % is retired, so it has no link. Ask Claude to queue it as a run page.', v_action.kind
      using errcode = '55000';
  end if;

  -- Two calls at once for one project must not both find no live link. The row is read again under the lock.
  perform pg_advisory_xact_lock(hashtextextended('switchboard_issue_link:' || v_user::text || ':' || v_action.project_code, 0));
  select * into v_action from public.switchboard_actions
   where id = p_action_id and user_id = v_user for update;
  if v_action.link_used_at is not null or v_action.status not in ('queued', 'link_issued') then
    raise exception 'switchboard_issue_link: this action is %, so it cannot have a new link. Queue it again.',
      v_action.status using errcode = '55000';
  end if;
  if not v_action.needs_click then
    raise exception 'switchboard_issue_link: this action runs without a click, so it has no link.' using errcode = '55000';
  end if;

  select id into v_live from public.switchboard_actions
   where user_id = v_user and project_code = v_action.project_code
     and link_hash is not null and link_used_at is null and link_expires_at > now()
   limit 1;
  if v_live is not null then
    raise exception 'switchboard_issue_link: another link is live for % (action %). One at a time per project: wait until it is used or expires.',
      v_action.project_code, v_live using errcode = '55000';
  end if;

  select link_base_url into v_base from public.switchboard_settings where user_id = v_user;
  if v_base is null then
    raise exception 'switchboard_issue_link: no switchboard_settings row for this user.' using errcode = 'P0002';
  end if;

  -- Two v4 UUIDs: 244 random bits from the server's strong source. Only the hash is kept.
  v_token := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  update public.switchboard_actions
     set link_hash = encode(sha256(convert_to(v_token, 'UTF8')), 'hex'),
         link_expires_at = v_expires,
         status = 'link_issued'
   where id = v_action.id;

  -- For display only: the chat's tile reads these. The token alone proves anything. Stakes from the real kind.
  v_kind := case when v_action.kind in ('sf_deploy', 'sf_test') then 'deploy' else v_action.kind end;
  return jsonb_build_object('action_id', v_action.id,
                            'url', v_base || '/approve/' || v_token || '?kind=' || v_kind
                                   || '&stakes=' || public.switchboard_stakes(v_action.kind, v_action.payload)
                                   || '&exp=' || extract(epoch from v_expires)::bigint,
                            'expires_at', v_expires, 'headline', v_action.headline);
end;
$$;
comment on function public.switchboard_issue_link(uuid) is
  'Switchboard: issue the approval link for one of the caller''s actions. Returns {action_id, url, expires_at, headline}. The url ends ?kind=<kind>&stakes=<change|none>&exp=<unix seconds>, for the chat''s tile (stakes since s86ac, from switchboard_stakes). The token appears only in this result; the row keeps its hash. Refused while a link of the caller''s is live for the same project code, for an action already consumed, and for one that needs no click. An expired link can be replaced. Called by the issue_switchboard_link tool. 7b.1 C3: refused for the retired kinds sf_dataop, sf_datawrite and sf_read_prod_data (run pages do their work); sf_dataquery stays.';
revoke all on function public.switchboard_issue_link(uuid) from public, anon;
grant execute on function public.switchboard_issue_link(uuid) to authenticated, service_role;

-- ============================================================================
-- 5. switchboard_record_run_outcome: 264's, with the logic run's job {id, started_at}.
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
  -- 262: the job check in steps, and the Id file states a logic run may report.
  v_job_ok  boolean;
  v_id_files text[];
  -- 263: the removal page's remove, checked in steps; already_gone.
  v_rm_ok   boolean;
  v_removed jsonb;
  v_gone    jsonb;
  v_file_gone boolean;
  v_file_name text;
  v_idf_ok  boolean;
  -- 264: what an earlier run of this link left, kept when a resend replaces its outcome.
  v_new     jsonb;
  v_prev_cls boolean;
  v_prev_file boolean;
  v_prev_kept jsonb;
  v_prev_from text;
  v_carried boolean := false;
  -- s9 (7b.1 section 7): which parts of the job were sent.
  v_job_ids boolean;
  v_job_counts boolean;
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
    -- 262 (17.18's note): the counts are checked in steps, each its own statement, and cast only once they are whole
    -- numbers, so a fraction or a string gets this message, never Postgres's cast error. Not a CASE: with the outcome
    -- planned as a constant, a CASE's cast could still be folded, and fail, before its condition is tested.
    -- s9 (7b.1 section 7): Start records the job it started, {id, started_at} (a Salesforce job Id, 15 or 18 characters,
    -- and an ISO time), which Check results reads; the counts {batches_done, batches, errors} may come with it, or alone
    -- as before. Any other key is refused.
    if (p_outcome ? 'job') then
      v_job_ok := jsonb_typeof(p_outcome->'job') = 'object';
      if coalesce(v_job_ok, false) then
        v_job_ids := (p_outcome->'job') ?| array['id', 'started_at'];
        v_job_counts := (p_outcome->'job') ?| array['batches_done', 'batches', 'errors'];
        v_job_ok := ((p_outcome->'job') - array['id', 'started_at', 'batches_done', 'batches', 'errors']) = '{}'::jsonb
                    and (v_job_ids or v_job_counts)
                    and (not v_job_ids or ((p_outcome->'job') ?& array['id', 'started_at']
                                           and jsonb_typeof(p_outcome->'job'->'id') = 'string'
                                           and (p_outcome->'job'->>'id') ~ '^[A-Za-z0-9]{15}([A-Za-z0-9]{3})?$'
                                           and jsonb_typeof(p_outcome->'job'->'started_at') = 'string'
                                           and (p_outcome->'job'->>'started_at') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{1,6})?(Z|[+-][0-9]{2}:[0-9]{2})$'))
                    and (not v_job_counts or ((p_outcome->'job') ?& array['batches_done', 'batches', 'errors']
                                              and not exists (select 1 from unnest(array['batches_done', 'batches', 'errors']) k
                                                               where jsonb_typeof(p_outcome->'job'->k) is distinct from 'number'
                                                                  or (p_outcome->'job'->k)::text !~ '^[0-9]{1,9}$')));
      end if;
      if coalesce(v_job_ok, false) and v_job_counts then
        v_job_ok := ((p_outcome->'job'->>'batches_done')::bigint <= (p_outcome->'job'->>'batches')::bigint);
      end if;
      -- The time is cast only once its form is known; a date that isn't one (2026-02-30) is refused here.
      if coalesce(v_job_ok, false) and v_job_ids then
        begin
          perform (p_outcome->'job'->>'started_at')::timestamptz;
        exception when others then
          v_job_ok := false;
        end;
      end if;
    end if;
    if (p_outcome ? 'job') and not coalesce(v_job_ok, false) then
      raise exception 'switchboard_record_run_outcome: a logic run''s job is {id, started_at} (the Salesforce job Id, 15 or 18 letters and digits, and an ISO time), {batches_done, batches, errors} (each a whole number, batches_done no more than batches), or both. Nothing was recorded.'
        using errcode = '22023';
    end if;
    if (p_outcome ? 'input') and (p_outcome->>'input') is distinct from v_input then
      raise exception 'switchboard_record_run_outcome: input must be the logic run''s class input, %. Nothing was recorded.', coalesce(v_input, 'none') using errcode = '22023';
    end if;
    -- 262 (17.19's note, data runs): an ids-input run that stopped before upload_ids (ok true, pass false, no job)
    -- uploaded no Id file and reports none; still_left then reads no Id file. A run with a job, or a failed run (which may
    -- have died inside upload_ids), never reports none on ids input.
    if (p_outcome ? 'id_file') then
      v_id_files := case when v_input = 'ids' then array['deleted', 'left'] else array['none'] end;
      if v_input = 'ids' and not (p_outcome ? 'job')
         and coalesce((v_run.result->'ok') = 'true'::jsonb, false) and coalesce((v_run.result->'pass') = 'false'::jsonb, false) then
        v_id_files := v_id_files || 'none'::text;
      end if;
      if jsonb_typeof(p_outcome->'id_file') is distinct from 'string' or (p_outcome->>'id_file') <> all (v_id_files) then
        raise exception 'switchboard_record_run_outcome: id_file is deleted or left on ids input (none only when the run stopped before upload_ids: ok true, pass false, no job), and none on search. Nothing was recorded.'
          using errcode = '22023';
      end if;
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
    -- 263 (the hub and data runs): remove {removed, already_gone, test_count, id_file}. removed is what this run removed
    -- from production; already_gone (optional, so the runner before s43b still works) is what find_kept_class found
    -- already gone; each a list of names, at most 50, checked alike, never both naming one thing. The checks run in
    -- steps, each its own statement, so a list is read as one only after its type is known.
    v_rm_ok := jsonb_typeof(p_outcome->'remove') = 'object';
    if coalesce(v_rm_ok, false) then
      v_rm_ok := ((p_outcome->'remove') - array['removed', 'already_gone', 'test_count', 'id_file']) = '{}'::jsonb
                 and ((p_outcome->'remove') ?& array['removed', 'test_count', 'id_file'])
                 and jsonb_typeof(p_outcome->'remove'->'removed') = 'array'
                 and jsonb_typeof(coalesce(p_outcome->'remove'->'already_gone', '[]'::jsonb)) = 'array'
                 and jsonb_typeof(p_outcome->'remove'->'test_count') = 'number'
                 and (p_outcome->'remove'->'test_count')::text ~ '^[0-9]{1,9}$'
                 and (p_outcome->'remove'->>'id_file') in ('deleted', 'left', 'none');
    end if;
    if coalesce(v_rm_ok, false) then
      v_removed := p_outcome->'remove'->'removed';
      v_gone := coalesce(p_outcome->'remove'->'already_gone', '[]'::jsonb);
      v_rm_ok := jsonb_array_length(v_removed) <= 50 and jsonb_array_length(v_gone) <= 50
                 and not exists (select 1 from jsonb_array_elements(v_removed || v_gone) x
                                  where jsonb_typeof(x) <> 'string' or btrim(x #>> '{}') = '' or length(x #>> '{}') > 120);
    end if;
    if not coalesce(v_rm_ok, false) then
      raise exception 'switchboard_record_run_outcome: a removal page''s outcome has remove {removed (the names removed, at most 50), already_gone (optional: the names found already gone, at most 50), test_count (a whole number), id_file (deleted, left or none)}. Nothing was recorded.'
        using errcode = '22023';
    end if;
    if exists (select 1 from jsonb_array_elements_text(v_removed) a join jsonb_array_elements_text(v_gone) b on a = b) then
      raise exception 'switchboard_record_run_outcome: a name is in remove.removed or in remove.already_gone, never both. Nothing was recorded.' using errcode = '22023';
    end if;
    -- The Id file: deleted or left only when this run tried to delete it; none, with its name in already_gone, when it
    -- was found already gone; none on a page with no Id file to delete, which finds no file gone. Its name is the logic
    -- run's, dataop-ids:<Class>:<run key> (cold review): any other Id file name is refused, so what is left, which
    -- matches the prefix, can close only this file.
    v_file_name := 'dataop-ids:' || coalesce(v_row.request->'operation'->'class'->>'name', '?') || ':' || coalesce(v_row.request->'removal_of'->>'run_tag', '?');
    if exists (select 1 from jsonb_array_elements_text(v_removed || v_gone) x where x like 'dataop-ids:%' and x <> v_file_name) then
      raise exception 'switchboard_record_run_outcome: the Id file is named %, the logic run''s; remove names no other Id file. Nothing was recorded.', v_file_name
        using errcode = '22023';
    end if;
    v_file_gone := v_gone ? v_file_name;
    if v_file_gone then
      v_idf_ok := 'delete_id_file' = any(v_steps) and (p_outcome->'remove'->>'id_file') = 'none';
    elsif 'delete_id_file' = any(v_steps) then
      v_idf_ok := (p_outcome->'remove'->>'id_file') in ('deleted', 'left');
    else
      v_idf_ok := (p_outcome->'remove'->>'id_file') = 'none';
    end if;
    if not coalesce(v_idf_ok, false) then
      raise exception 'switchboard_record_run_outcome: remove.id_file is deleted or left on a removal page that deletes the Id file (none when the file was found already gone, its name in already_gone), and none on one that has none to delete. Nothing was recorded.'
        using errcode = '22023';
    end if;
    if not ('remove_class' = any(v_steps))
       and exists (select 1 from jsonb_array_elements_text(v_removed || v_gone) x where x not like 'dataop-ids:%') then
      raise exception 'switchboard_record_run_outcome: with only the Id file left, remove.removed (and remove.already_gone) names only the Id file. Nothing was recorded.' using errcode = '22023';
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
  -- 264 (17.20's open item): a resend's outcome replaces the earlier one, but never what that earlier run left. On a
  -- logic data operation whose earlier outcome (another run of this link) still left the class or the Id file, read
  -- the same way as below (less what removal pages confirmed gone), the new outcome keeps it: the class as class_kept
  -- (the earlier one, or one saying so), the file as id_file left with the run's own report kept as id_file_reported.
  -- What the new run left itself counts as before, so a resend may still record that it left more.
  v_new := p_outcome;
  -- Cold review: these keys are the database's own, never a run's.
  if v_logic and (p_outcome ?| array['left_kept_from_run', 'id_file_reported']) then
    raise exception 'switchboard_record_run_outcome: left_kept_from_run and id_file_reported are kept by the database, never sent by a run. Nothing was recorded.' using errcode = '22023';
  end if;
  if v_logic and v_row.outcome_run_id is not null then
    select d.outcome_run_id is not null
           and (coalesce(jsonb_typeof(d.outcome->'class_kept') = 'object', false)
                or (coalesce((d.request->'temp_code'->'delete_after') = 'false'::jsonb, false) and coalesce((d.outcome ? 'job'), false)))
           and not exists (select 1 from public.switchboard_run_requests x
                            where x.user_id = d.user_id and x.base_page = 'remove_temp_code'
                              and (x.request->'removal_of'->>'request_id') = d.id::text
                              and ((jsonb_typeof(x.outcome->'remove'->'removed') = 'array' and ((x.outcome->'remove'->'removed') ? (d.request->'operation'->'class'->>'name')))
                                   or (jsonb_typeof(x.outcome->'remove'->'already_gone') = 'array' and ((x.outcome->'remove'->'already_gone') ? (d.request->'operation'->'class'->>'name'))))),
           d.outcome_run_id is not null and coalesce((d.outcome->>'id_file') = 'left', false)
           and not exists (select 1 from public.switchboard_run_requests x
                            where x.user_id = d.user_id and x.base_page = 'remove_temp_code'
                              and (x.request->'removal_of'->>'request_id') = d.id::text
                              and ((x.outcome->'remove'->>'id_file') = 'deleted'
                                   or exists (select 1 from jsonb_array_elements_text(case when jsonb_typeof(x.outcome->'remove'->'already_gone') = 'array' then x.outcome->'remove'->'already_gone' else '[]'::jsonb end) g
                                               where g like 'dataop-ids:%'))),
           case when jsonb_typeof(d.outcome->'class_kept') = 'object' then d.outcome->'class_kept' end,
           -- Cold review: on a chain of resends, the run that first left it.
           coalesce(d.outcome->>'left_kept_from_run', v_row.outcome_run_id::text)
      into v_prev_cls, v_prev_file, v_prev_kept, v_prev_from
      from public.switchboard_run_requests d where d.id = v_row.id;
    if coalesce(v_prev_cls, false)
       and not coalesce(jsonb_typeof(p_outcome->'class_kept') = 'object', false)
       and not (coalesce((v_row.request->'temp_code'->'delete_after') = 'false'::jsonb, false) and (p_outcome ? 'job')) then
      v_new := v_new || jsonb_build_object('class_kept', coalesce(v_prev_kept,
                 jsonb_build_object('name', v_row.request->'operation'->'class'->>'name',
                                    'why', 'an earlier run of this data operation left it in production')));
      v_carried := true;
    end if;
    if coalesce(v_prev_file, false) and (p_outcome->>'id_file') is distinct from 'left' then
      v_new := v_new || jsonb_build_object('id_file', 'left', 'id_file_reported', coalesce(p_outcome->'id_file', 'null'::jsonb));
      v_carried := true;
    end if;
    if v_carried then
      v_new := v_new || jsonb_build_object('left_kept_from_run', v_prev_from);
    end if;
  end if;
  update public.switchboard_run_requests
     set outcome = v_new, outcome_run_id = p_run_id, outcome_recorded_at = now(), updated_at = now()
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

-- The function's comment gains one sentence, once.
do $$
declare
  v_old text := coalesce(obj_description('public.switchboard_record_run_outcome(uuid, jsonb)'::regprocedure, 'pg_proc'), '');
begin
  if position('7b.1 s9:' in v_old) = 0 then
    execute format('comment on function public.switchboard_record_run_outcome(uuid, jsonb) is %L',
      btrim(v_old || ' 7b.1 s9: a logic run''s job is {id, started_at} (Start''s Salesforce job Id and start time, which Check results reads), with or without {batches_done, batches, errors}.'));
  end if;
end;
$$;

-- ============================================================================
-- 6. Smoke check: reaches the new lines, then undoes everything.
-- ============================================================================
-- Runs as Alex (auth.uid() from the JWT claims). A bare request row stands in for a pre-check (the review needs only
-- its id); the review is recorded, a diff at another commit is refused, the right diff is stored, sent again (already),
-- and a different one refused. Everything is undone by raising a sentinel caught by name.
do $$
declare
  c_alex   constant uuid := '26f0707f-b586-4a3e-841c-8c313d6ab1e5';
  c_full   constant text := '4f9c2ab71d03e5c8a1b2c3d4e5f60718293a4b5c';
  c_base   constant text := '0123456789abcdef0123456789abcdef01234567';
  v_req    uuid;
  v_rev    jsonb;
  v_diff   jsonb;
  v_out    jsonb;
  v_calls  integer := 0;
  v_err    text;
begin
  begin
    perform set_config('request.jwt.claim.sub', c_alex::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_alex, 'role', 'authenticated')::text, true);
    insert into public.switchboard_run_requests (user_id, project_code, page, base_page, request)
    values (c_alex, 'smoke-review-c3', 'precheck', 'precheck', '{}'::jsonb) returning id into v_req;

    begin
      perform public.switchboard_record_code_review(v_req, jsonb_build_object('commit', left(c_full, 16), 'findings', '{}'::jsonb));
      v_err := null;
    exception when others then v_err := sqlerrm;
    end;
    if v_err is null or position('commit_full' in v_err) = 0 then
      raise exception 'smoke check: record_code_review, no commit_full is refused (got %)', v_err;
    end if;
    v_calls := v_calls + 1;
    begin
      perform public.switchboard_record_code_review(v_req, jsonb_build_object('commit', left(c_full, 16), 'commit_full', c_full, 'findings', '{}'::jsonb,
        'files', jsonb_build_array(jsonb_build_object('path', 'a.cls', 'new_text', 'x'))));
      v_err := null;
    exception when others then v_err := sqlerrm;
    end;
    if v_err is null or position('old_text and new_text' in v_err) = 0 then
      raise exception 'smoke check: record_code_review, files are refused (got %)', v_err;
    end if;
    v_calls := v_calls + 1;
    v_rev := public.switchboard_record_code_review(v_req, jsonb_build_object('commit', left(c_full, 16), 'commit_full', c_full,
      'findings', '{"fixed_by_cli": [], "for_you": []}'::jsonb,
      'notes', '[{"path": "force-app/main/default/classes/SmokeFixBatch.cls", "line": 3, "problem_label": "P1", "text": "Why."}]'::jsonb));
    if (v_rev->>'commit_full') is distinct from c_full then
      raise exception 'smoke check: record_code_review keeps commit_full (got %)', v_rev;
    end if;
    v_calls := v_calls + 1;

    v_diff := jsonb_build_object('review_id', v_rev->>'review_id', 'repo', 'C:\smoke', 'commit', c_full, 'base_commit', c_base, 'git_version', 'git version 2.47.0',
      'files', jsonb_build_array(jsonb_build_object('path', 'force-app/main/default/classes/SmokeFixBatch.cls', 'status', 'added', 'patch', '@@ -0,0 +1,3 @@
+a
+b
+c')));
    begin
      perform public.switchboard_record_code_diff(c_alex, v_diff || jsonb_build_object('commit', c_base));
      v_err := null;
    exception when others then v_err := sqlerrm;
    end;
    if v_err is null or position('not the review''s commit' in v_err) = 0 then
      raise exception 'smoke check: record_code_diff, another commit is refused (got %)', v_err;
    end if;
    v_calls := v_calls + 1;
    v_out := public.switchboard_record_code_diff(c_alex, v_diff);
    if (v_out->>'recorded') is distinct from 'true' then
      raise exception 'smoke check: record_code_diff stores the diff (got %)', v_out;
    end if;
    v_out := public.switchboard_record_code_diff(c_alex, v_diff);
    if (v_out->>'already') is distinct from 'true' then
      raise exception 'smoke check: record_code_diff, the same diff again is already (got %)', v_out;
    end if;
    begin
      perform public.switchboard_record_code_diff(c_alex, v_diff || jsonb_build_object('git_version', 'git version 2.48.0'));
      v_err := null;
    exception when others then v_err := sqlerrm;
    end;
    if v_err is null or position('already has a different diff' in v_err) = 0 then
      raise exception 'smoke check: record_code_diff, a different diff is refused (got %)', v_err;
    end if;
    v_calls := v_calls + 1;
    if not exists (select 1 from public.switchboard_code_reviews where id = (v_rev->>'review_id')::uuid
                    and base_commit = c_base and diff_at is not null and diff_sha256 ~ '^[0-9a-f]{64}$' and not (diff ? 'review_id')) then
      raise exception 'smoke check: the diff is stored with its base, hash and time';
    end if;
    v_calls := v_calls + 1;

    raise exception 'review_c3_smoke_undo';
  exception when others then
    if sqlerrm <> 'review_c3_smoke_undo' then raise; end if;
  end;
  raise notice 'review_c3 smoke check: % checks as expected; everything undone.', v_calls;
end;
$$;

-- ============================================================================
-- 7. Result: must say CONFORMANT. Then run supabase/tests/sb3_runpages-w4p/4_review_rerun_c3_test.sql with --test.
-- ============================================================================
select public.platform_check_conformance() as conformance;
