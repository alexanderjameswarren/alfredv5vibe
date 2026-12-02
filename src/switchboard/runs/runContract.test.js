import { createElement as h } from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import {
  afterApproveLines, approveLabel, bannerLines, clientOrgLine, checkLine, checksExpired, codeReviewProblems, countSentence, EDIT_RERUNS, GROUPS, groupedSteps,
  LINE_TEXT_MAX, lineText, requestProblems, reviewChangesLine, reviewQuestionLine, reviewReviewedLine, runCancelledLine, runLine,
  rerunSteps, runRerunsLine, runResentLine, selectedByText, STEPS, statusFromEvidence, notOfferedReason, undoLine, validUntil, whatChanges,
  NO_UNDELETE, NO_DELETE_UNDO, NO_LONGER_OFFERED, retiredKind, NO_DELETE_FIELD_EDIT,
  WRITE_CHECKS, outcomeView, filterQueryProblem, CHECK_JOBS, checkOutcomeView, checkResultProblem,
  DELETE_TEST_STEPS, PHASE_HEADERS, deletePageOrgProblem, keptTestLine, stepDef,
  DELETE_PRECHECK_STEPS, cannotUndoLines, readsProblem, readsView, rerunRequest,
  manifestProblems, manifestShapeProblems, manifestView, orgWord, targetWord, PRECHECK_ORDER, DELETE_RESTORE, knockOnLines,
  precheckCodes, moduleRefusal, isRerunRow, rerunRunRow, ownManifestProblems,
} from './runContract';
import { simManifest, withManifests } from './simulation';
import { BUTTON, RunShell, SECOND_BUTTON, localTime } from './look';
import {
  LOGIC_PRECHECK_STEPS, LOGIC_IDS_MAX, REMOVE_CLASS_STEPS, REMOVE_FILE_ONLY_STEPS, classInputLine, classKeptLine, idFileLeftLine, logicDataopSteps, predictedView, removePageOrgProblem,
  tempCodeLine, writeChecks,
} from './runContract';
import { SCENARIOS } from './simulation';

// s50: these tests are of every other rule; the manifest's own are in "s50 (6.pg2b)" below, on whole requests.
const rp = (r, opts = {}) => requestProblems(r, { manifest: false, ...opts });

describe('outcomeView (s17): only the named parts, a missing or malformed part left out', () => {
  test('nothing to show: null', () => {
    for (const o of [null, undefined, 'done', [1], {}, { raw: 1 }, { changed: -1 }, { changed: 1.5, rows: 'x' }, { stopped: {} }]) {
      expect(outcomeView(o)).toBeNull();
    }
  });
  test('the changed count, rows with knock-on last, and the stop', () => {
    const v = outcomeView({
      changed: 3, extra: 'never shown',
      rows: [{ label: 'K', before: 0, goal: 1, after: 1, knock_on: true }, { label: 'A', before: 3, goal: 0, after: 0 }, { before: 1 }, null,
        { label: 'B', before: { x: 1 }, goal: 'none', after: null }],
      stopped: { already_changed: 2, saved_on_pc: 'backup.csv' },
    });
    expect(v).toEqual({
      changed: 3,
      rows: [{ label: 'A', before: 3, goal: 0, after: 0, knock_on: false }, { label: 'B', before: null, goal: 'none', after: null, knock_on: false },
        { label: 'K', before: 0, goal: 1, after: 1, knock_on: true }],
      stopped: { already_changed: 2, saved_on_pc: ['backup.csv'], next: null, by_step: null },
      skipped: [],
      job: null, input: null, class_kept: null, id_file: null, remove: null,
    });
  });
  test('a stop with only saved files, or only a count', () => {
    expect(outcomeView({ stopped: { saved_on_pc: ['a.csv', 7, ''] } }).stopped).toEqual({ already_changed: null, saved_on_pc: ['a.csv'], next: null, by_step: null });
    expect(outcomeView({ stopped: { already_changed: 0 } }).stopped).toEqual({ already_changed: 0, saved_on_pc: [], next: null, by_step: null });
  });
  test('s32 (item d): stopped.next, stopped.by_step and skipped; a malformed part is left out, never guessed', () => {
    const v = outcomeView({ stopped: { next: ' Open the check page. ', by_step: { step: 'Write', object: 'Gift__c', extra: 'x' } },
      skipped: [{ kind: 'locked', count: 2 }, { kind: 'edited', count: -1 }, { kind: '', count: 1 }, { kind: 'x'.repeat(81), count: 1 }, 'locked', { count: 3 }] });
    expect(v.stopped).toEqual({ already_changed: null, saved_on_pc: [], next: 'Open the check page.', by_step: { step: 'Write', object: 'Gift__c' } });
    expect(v.skipped).toEqual([{ kind: 'locked', count: 2 }]);
    // A stop with only next (it used to need already_changed or saved_on_pc), and skipped alone.
    expect(outcomeView({ stopped: { next: 'Run the undo.' } }).stopped.next).toBe('Run the undo.');
    expect(outcomeView({ skipped: [{ kind: 'locked', count: 0 }] })).toEqual({ changed: null, rows: [], stopped: null, skipped: [{ kind: 'locked', count: 0 }],
      job: null, input: null, class_kept: null, id_file: null, remove: null });
    // Refused: a next over 200 characters or on two lines, a by_step missing a part or too long.
    for (const s of [{ next: 'x'.repeat(201) }, { next: 'a\nb' }, { next: 5 }, { by_step: { step: 'Write' } }, { by_step: { step: 'Write', object: 'y'.repeat(81) } }, { by_step: 'Write' }]) {
      expect(outcomeView({ stopped: s })).toBeNull();
    }
  });
});

describe('s32 (item e): a check result', () => {
  const ok = { job: 'Completed', at_goal: 45, at_backup: 0, neither: 0 };
  test('checkResultProblem takes each job state and none, counts 0 to 999999999', () => {
    for (const job of CHECK_JOBS) expect(checkResultProblem({ ...ok, job })).toBeNull();
    expect(CHECK_JOBS).toEqual(['Queued', 'Preparing', 'Processing', 'Holding', 'InProgress', 'Completed', 'Failed', 'Aborted', 'none']);
    expect(checkResultProblem({ ...ok, at_goal: 999999999 })).toBeNull();
  });
  test('checkResultProblem refuses every other shape', () => {
    for (const c of [null, [], 'x', {}, { ...ok, extra: 1 }, { job: 'Completed', at_goal: 1, at_backup: 0 }]) {
      expect(checkResultProblem(c)).toBe('check must be {job, at_goal, at_backup, neither}, nothing else.');
    }
    for (const job of ['completed', 'Running', '', 5, null, 'None']) expect(checkResultProblem({ ...ok, job })).toMatch(/^check\.job must be one of Queued/);
    for (const n of [-1, 1.5, '5', null, 1000000000, NaN]) expect(checkResultProblem({ ...ok, neither: n })).toMatch(/^check\.at_goal, at_backup and neither must each be a whole number from 0 to 999,999,999\.$/);
  });
  test('checkOutcomeView draws only an exact {check}', () => {
    expect(checkOutcomeView({ check: ok })).toEqual(ok);
    for (const o of [null, {}, { check: { ...ok, job: 'Running' } }, { check: ok, changed: 1 }, { changed: 45 }]) expect(checkOutcomeView(o)).toBeNull();
  });
});

jest.mock('../../supabaseClient', () => ({ supabaseUrl: 'https://db.example', supabaseAnonKey: 'anon', supabase: { auth: {} } }));

const ID = '0f8fad5b-d9cb-469f-a165-70867728950e';

/** A sample pre-check request, invented values. */
const precheck = (over = {}) => ({
  page: 'precheck', project_code: 'demo_gifts-x1y', run_tag: 'demo_gifts-x1y-s4-ab12', client: 'Demo Client',
  orgs: [{ alias: 'example-prod', org_type: 'production', role: 'target' }, { alias: 'example-dev1', org_type: 'sandbox', role: 'rehearsal' }],
  problem: { label: 'P1a', sentence: 'Gifts imported on 3 November carry the wrong campaign.' },
  side_effects: 'The gift rollups on each donor recalculate on save.',
  operation: { kind: 'update', object: 'Gift', field: 'Campaign__c', value: 'Spring 2026' },
  selected_by: { kind: 'ids', text: '45 Ids listed by diagnosis' },
  // s28 (O17): an Id list's Ids are the query labelled "records".
  details: { queries: [{ label: 'records', soql: "SELECT Id FROM Gift WHERE Id IN ('a0B000000000001AAA')" }] },
  counts: { expected: 45, total: 45 },
  steps: ['count_listed', 'login_can_change', 'list_automation', 'save_backup', 'create_test', 'rehearse_operation', 'rehearse_undo', 'delete_test']
    .map((code) => ({ code })),
  ...over,
});
const dataop = (over = {}) => precheck({
  // s50b: a data operation names its pre-check's rehearsal sandbox, where its rerun rehearses.
  page: 'dataop', orgs: [{ alias: 'example-prod', org_type: 'production', role: 'target' }, { alias: 'example-dev1', org_type: 'sandbox', role: 'rehearsal' }],
  steps: ['still_match_backup', 'login_can_write', 'automation_unchanged', 'type_count', 'write', 'read_back', 'save_results'].map((code) => ({ code })),
  undo: { level: 'standard', mechanics: 'Sets the campaign back from the backup.' },
  ...over,
});

describe('requestProblems', () => {
  test('a whole request has none', () => {
    expect(rp(precheck())).toEqual([]);
    expect(rp(dataop())).toEqual([]);
  });
  test('missing side_effects is refused, saying to add it and that no link was issued', () => {
    const p = rp(precheck({ side_effects: '  ' }));
    expect(p).toHaveLength(1);
    expect(p[0]).toMatch(/^Add side_effects: the side effects in diagnosis's words, then queue again\. No link was issued\.$/);
  });
  test('missing problem label or sentence is refused with what to add', () => {
    expect(rp(precheck({ problem: { label: 'P1' } }))[0]).toMatch(/^Add the problem: its label \(P1, P1a\)/);
    expect(rp(precheck({ problem: undefined }))).toHaveLength(1);
  });
  test('a simulation mark is refused only from the real source', () => {
    expect(rp(precheck({ simulation: true }))).toEqual([]);
    expect(rp(precheck({ simulation: true }), { real: true })[0]).toMatch(/simulation/);
  });
  test('unknown step codes and steps from another page are refused', () => {
    expect(rp(precheck({ steps: [{ code: 'nope' }] }))[0]).toMatch(/not a known step code/);
    expect(rp(precheck({ steps: [{ code: 'write' }] }))[0]).toMatch(/doesn't belong on a precheck page/);
  });
  test('a pre-check carries no sample', () => {
    expect(rp(precheck({ sample: { fields: [] } }))[0]).toMatch(/pre-check reads it/);
  });
  test('a correction of the object or operation needs a new request', () => {
    const changed = { edit_kind: 'operation', reason: 'Diagnosis now says delete.', items: [{ what: 'operation', old: 'update', new: 'delete' }] };
    expect(rp(precheck({ page: 'correction', changed }))).toEqual([expect.stringMatching(/needs a new request through diagnosis/)]);
    expect(rp(precheck({ page: 'correction' }))).toEqual(['Add changed: a correction page shows what changed.']);
  });
  test('a wording edit has no page, and a correction runs only what its edit touches', () => {
    const changed = (edit_kind) => ({ edit_kind, reason: 'Diagnosis corrected it.', items: [{ what: 'x', old: 'a', new: 'b' }] });
    expect(rp(precheck({ page: 'correction', changed: changed('wording') }))[0]).toMatch(/runs nothing, so it has no page/);
    const field = precheck({ page: 'correction', changed: changed('field'), steps: rerunSteps('field').map((code) => ({ code })) });
    expect(rp(field)).toEqual([]);
    // s50: in the module's order.
    expect(rerunSteps('field')).toEqual(['login_can_change', 'save_backup', 'create_test', 'rehearse_operation', 'rehearse_undo', 'delete_test']);
    expect(rp({ ...field, steps: [{ code: 'count_listed' }] })).toEqual(["Fix steps[0]: a field edit doesn't run count_listed again."]);
  });
  test("a step's org is fixed by its code", () => {
    expect(rp(precheck({ steps: [{ code: 'create_test', org: 'production' }] })))
      .toEqual(['Fix steps[0]: create_test always runs on sandbox; leave org out.']);
  });
  test('a multi-object run: each write_step matches operation.steps', () => {
    // s39 (O30): across several objects every step is an insert, for now.
    const op = { kind: 'multi', steps: [{ object: 'Allocation', kind: 'insert', count: 12 }, { object: 'Gift', kind: 'insert', count: 45 }] };
    const ws = op.steps.map((s) => ({ code: 'write_step', ...s }));
    expect(rp(dataop({ operation: op, steps: ws, counts: { total: 57 } }))).toEqual([]);
    expect(rp(dataop({ operation: op, steps: [ws[0]], counts: { total: 57 } }))).toEqual([expect.stringMatching(/must match operation.steps/)]);
  });
  test('each operation names what it needs', () => {
    // s39 (O28): an insert also names its match_field.
    expect(rp(dataop({ operation: { kind: 'insert', object: 'Gift' } })))
      .toEqual(['Add operation.file: the file of rows on the PC.', 'Add operation.match_field: the field each row is matched by; an insert needs one.']);
    expect(rp(dataop({ operation: { kind: 'insert', object: 'Gift', file: 'g.csv', match_field: 'Ref__c' } }))).toEqual([]);
    expect(rp(dataop({ operation: { kind: 'upsert', object: 'Gift' }, counts: { total: 45, update: 30, create: 15 } }))).toEqual(['Add operation.external_id.']);
  });
});

describe('requestProblems, s28: pretend, O17, O2 and O5', () => {
  test('pretend: {scenario} with simulation is fine; every other shape, or no simulation, is refused', () => {
    expect(rp(precheck({ simulation: true, pretend: { scenario: 'count_ok' } }))).toEqual([]);
    expect(rp(precheck({ simulation: true, pretend: { scenario: 'a'.repeat(40) } }))).toEqual([]);
    for (const p of [true, null, 'count_ok', [], {}, { scenario: 5 }, { scenario: '' }, { scenario: 'Count_OK' }, { scenario: 'a/b' },
      { scenario: 'a'.repeat(41) }, { scenario: 'ok', extra: 1 }]) {
      expect(rp(precheck({ simulation: true, pretend: p }))).toEqual([expect.stringMatching(/^Fix pretend: \{"scenario": "<name>"\}/)]);
    }
    expect(rp(precheck({ pretend: { scenario: 'ok' } }))).toEqual([expect.stringMatching(/^Fix pretend: it needs simulation true/)]);
    expect(rp(precheck({ simulation: false, pretend: { scenario: 'ok' } }))).toEqual([expect.stringMatching(/needs simulation true/)]);
  });
  test('O17: an Id list needs exactly one details.queries entry labelled records, and no sandbox records', () => {
    const msg = (n) => [`Add details.queries: exactly one entry labelled "records", the query that lists the Ids (it has ${n}).`];
    expect(rp(precheck({ details: undefined }))).toEqual(msg(0));
    expect(rp(precheck({ details: { queries: [{ label: 'The listed records', soql: 's' }] } }))).toEqual(msg(0));
    expect(rp(precheck({ details: { queries: [{ label: 'records', soql: 'a' }, { label: 'records', soql: 'b' }] } }))).toEqual(msg(2));
    expect(rp(precheck({ details: { queries: [{ label: 'records', soql: 'a' }, { label: 'sandbox records', soql: 'b' }] } })))
      .toEqual(['Leave out details.queries "sandbox records": only a filter has a sandbox query.']);
  });
  describe('s30 (16.2): a filter request', () => {
    const PLAIN = "SELECT Id FROM Gift__c WHERE CreatedDate < 2026-11-20T00:00:00Z AND Status__c = 'Open'";
    const filter = (sel, queries) => precheck({ selected_by: { kind: 'filter', text: 'f', ...sel }, details: { queries }, steps: [{ code: 'count_filter' }] });
    const rec = (soql) => ({ label: 'records', soql });
    test('needs one records query, and one sandbox records query exactly when sandbox_text is set', () => {
      expect(rp(filter({}, [rec(PLAIN)]))).toEqual([]);
      expect(rp(filter({ sandbox_text: 's' }, [rec(PLAIN), { label: 'sandbox records', soql: PLAIN }]))).toEqual([]);
      expect(rp(filter({}, []))).toEqual(['Add details.queries: exactly one entry labelled "records", the filter\'s query on production (it has 0).']);
      expect(rp(filter({}, [rec(PLAIN), rec(PLAIN)]))).toEqual(['Add details.queries: exactly one entry labelled "records", the filter\'s query on production (it has 2).']);
      expect(rp(filter({ sandbox_text: 's' }, [rec(PLAIN)])))
        .toEqual(['Add details.queries: exactly one entry labelled "sandbox records", the filter\'s query on the sandbox, since selected_by.sandbox_text is set (it has 0).']);
      expect(rp(filter({}, [rec(PLAIN), { label: 'sandbox records', soql: PLAIN }])))
        .toEqual(['Leave out details.queries "sandbox records", or add selected_by.sandbox_text: a sandbox query goes with the sandbox\'s filter in words.']);
      expect(rp(filter({ sandbox_text: ' ' }, [rec(PLAIN)]))).toEqual(["Fix selected_by.sandbox_text: the sandbox's filter in words, or leave it out."]);
    });
    test('the AND rule checks the SOQL WHERE clause, never selected_by.text', () => {
      expect(rp(filter({ text: 'created in the last 30 days, or today' }, [rec(PLAIN)]))).toEqual([]);
      for (const soql of [
        PLAIN,
        "SELECT Id, Campaign__c FROM Gift__c\nWHERE Source__c = 'Spring import'\n  AND CreatedDate < 2026-11-20T00:00:00Z\n  AND Campaign__c = null",
        "SELECT Id FROM Gift__c WHERE Note__c = 'this OR that AND (more)' and Amount__c >= -10.5 ORDER BY Id LIMIT 200",
        'SELECT Id FROM Contact WHERE Account.Name != null AND Last_Name__c <> \'x\' AND Closed__c = TRUE AND Day__c <= 2026-11-01',
        "select id from Gift__c where CreatedDate > 2026-11-01T00:00:00.000+00:00",
      ]) expect(filterQueryProblem('records', soql)).toBeNull();
    });
    test('it refuses OR, NOT, IN, LIKE, INCLUDES, EXCLUDES, brackets and relative dates, naming the label and the fix', () => {
      const RULE = 'only comparisons <field> <op> <value> joined by AND (op = != < <= > >=; value a quoted string, a number, true, false, null, or an ISO date or datetime)';
      const w = (clause) => `SELECT Id FROM Gift__c WHERE ${clause}`;
      expect(filterQueryProblem('records', w("A__c = 1 OR B__c = 2"))).toBe(`Fix details.queries "records": ${RULE}; it has OR.`);
      expect(filterQueryProblem('records', w("NOT A__c = 1"))).toBe(`Fix details.queries "records": ${RULE}; it has NOT.`);
      expect(filterQueryProblem('records', w("Id in ('a', 'b')"))).toBe(`Fix details.queries "records": ${RULE}; it has IN.`);
      expect(filterQueryProblem('sandbox records', w("Name LIKE 'A%'"))).toBe(`Fix details.queries "sandbox records": ${RULE}; it has LIKE.`);
      expect(filterQueryProblem('records', w("Tags__c includes ('x')"))).toMatch(/it has INCLUDES\.$/);
      expect(filterQueryProblem('records', w("Tags__c EXCLUDES ('x')"))).toMatch(/it has EXCLUDES\.$/);
      expect(filterQueryProblem('records', w("(A__c = 1 AND B__c = 2)"))).toBe(`Fix details.queries "records": ${RULE}; it has brackets.`);
      for (const rel of ['LAST_N_DAYS:30', 'TODAY', 'YESTERDAY', 'THIS_MONTH', 'LAST_WEEK', 'NEXT_N_DAYS:5', 'LAST_90_DAYS', 'N_DAYS_AGO:3', 'THIS_FISCAL_YEAR']) {
        expect(filterQueryProblem('records', w(`CreatedDate = ${rel} AND A__c = 1`)))
          .toBe(`Fix details.queries "records": no relative date such as ${rel}: a moving filter changes the count between the pre-check and the write; use a fixed date or datetime.`);
      }
      for (const soql of [w('A__c'), w('A__c = '), w('A__c = 1 AND'), w('A__c == 1'), w('A__c = 1 B__c = 2'), w('A__c = Foo'), w('A__c = 1; DELETE'),
        w('A__c = 1, B__c = 2'), 'SELECT Id FROM Gift__c']) {
        expect(filterQueryProblem('records', soql)).toMatch(/^Fix details\.queries "records": (a WHERE clause of )?only comparisons .*\)\.$/);
      }
      expect(filterQueryProblem('records', w("A__c = 'open"))).toBe(`Fix details.queries "records": ${RULE}; it has an unclosed quote.`);
      // s30 cold review: what follows the clause's end is checked too.
      expect(filterQueryProblem('records', w('A__c = 1 LIMIT 5 OR B__c = 2'))).toBe(`Fix details.queries "records": ${RULE}; it has OR.`);
      expect(filterQueryProblem('records', w('A__c = 1 WITH DATA CATEGORY Geo__c AT usa__c'))).toBe(`Fix details.queries "records": ${RULE}; it has WITH DATA.`);
      expect(filterQueryProblem('records', w('A__c = 1 WITH SECURITY_ENFORCED ORDER BY Id LIMIT 10'))).toBeNull();
      expect(filterQueryProblem('records', undefined)).toBe('Fix details.queries "records": its soql, the query, as text.');
      expect(rp(filter({}, [rec(w("A__c = 1 OR B__c = 2"))]))).toEqual([`Fix details.queries "records": ${RULE}; it has OR.`]);
    });
  });
  test('s30 (O23): interrupted.request_id, a lower-case uuid, on a check page only', () => {
    const check = (interrupted) => dataop({ page: 'check', steps: [], interrupted });
    const base = rp(check({ run_tag: 'x-s1-ab12' }));
    expect(rp(check({ run_tag: 'x-s1-ab12', request_id: ID }))).toEqual(base);
    for (const bad of [ID.toUpperCase(), 'not-a-uuid', 5, null, '']) {
      const got = rp(check({ run_tag: 'x-s1-ab12', request_id: bad }));
      expect(got.filter((p) => !base.includes(p))).toEqual(["Fix interrupted.request_id: the interrupted data operation request's id, a lower-case uuid."]);
      expect(got.length).toBe(base.length + 1);
    }
    expect(rp(dataop({ interrupted: { run_tag: 'x', request_id: ID } })))
      .toEqual(['Leave interrupted.request_id out: only a check names the data operation that was interrupted.']);
  });
  test('O2: a whole allows is fine beside the sentences; a malformed one is refused, naming its key', () => {
    const allows = { mode: 'moving', kinds: [], integrations: { allowed: false, reason: 'r' }, failure_tolerance: { rows: 0, reason: 'r' } };
    expect(rp(dataop({ allows, diagnosis_allows: ['A sentence.'] }))).toEqual([]);
    expect(rp(dataop({ allows: { ...allows, mode: 'x' } }))).toEqual(['Fix allows.mode: frozen or moving.']);
  });
  test('O5: undo_of.request_id, a lower-case uuid, on an undo only; undo_of without it as before', () => {
    const undo = (undoOf) => dataop({ page: 'undo', counts: { expected: 45, undo_up_to: 45 }, steps: [{ code: 'skip_edited' }, { code: 'write' }], undo_of: undoOf });
    expect(rp(undo({ run_tag: 'x-s1-ab12' }))).toEqual([]);
    expect(rp(undo({ run_tag: 'x-s1-ab12', request_id: ID }))).toEqual([]);
    for (const bad of [ID.toUpperCase(), 'nope', 42, null]) {
      expect(rp(undo({ run_tag: 'x-s1-ab12', request_id: bad }))).toEqual(["Fix undo_of.request_id: the data operation request's id, a lower-case uuid."]);
    }
    expect(rp(dataop({ undo_of: { run_tag: 'x', request_id: ID } })))
      .toEqual(['Leave undo_of.request_id out: only an undo names the data operation it undoes.']);
  });
  test('the line builders prefix SIMULATION on a real link id when asked (a pretend page), and only then', () => {
    expect(runLine(ID, true)).toBe(`SIMULATION run ${ID}`);
    expect(runResentLine(ID, true)).toBe(`SIMULATION run ${ID} resent`);
    expect(runRerunsLine(ID, true)).toBe(`SIMULATION run ${ID} reruns`);
    expect(runCancelledLine(ID, 'no', true)).toBe(`SIMULATION run ${ID} cancelled: no`);
    expect(runLine(ID)).toBe(`run ${ID}`);
    expect(runLine(ID, false)).toBe(`run ${ID}`);
    expect(runLine('sim-x')).toBe('SIMULATION run sim-x');
  });
});

describe('s50 (6.pg2b): request.manifest, the module\'s step texts and what the run reads and writes', () => {
  const SBX = [{ alias: 'actblue', org_type: 'sandbox', role: 'target' }];
  const whole = (r) => withManifests(r);
  const fix = (r, m) => manifestShapeProblems(m, r);
  test('a whole manifest of the request has no problems, on a pre-check, a data operation and a correction', () => {
    expect(manifestProblems(whole(precheck()))).toEqual([]);
    expect(manifestProblems(whole(dataop()))).toEqual([]);
    const c = { ...precheck(), page: 'correction', base_steps: precheck().steps, steps: [{ code: 'create_test' }] };
    expect(manifestProblems(whole(c))).toEqual([]);
    // requestProblems runs it by default; manifest false leaves it to the caller.
    expect(requestProblems(whole(precheck()))).toEqual([]);
    expect(requestProblems(precheck())[0]).toMatch(/^Add manifest: run `sb manifest <request\.json>`/);
    expect(requestProblems(precheck(), { manifest: false })).toEqual([]);
  });
  test('the share\'s refusal list, one sentence each', () => {
    const r = precheck();
    const m = simManifest(r);
    expect(fix(r, undefined)[0]).toMatch(/^Add manifest:/);
    expect(fix(r, [m])[0]).toMatch(/^Add manifest:/);
    expect(fix(r, { ...m, version: 2 })).toEqual([expect.stringMatching(/^Fix manifest: version must be 1;/)]);
    expect(fix(r, { ...m, folder: 'x' })).toEqual([expect.stringMatching(/leave out folder/)]);
    expect(fix(r, { ...m, orgs: [...m.orgs].reverse() })).toEqual([expect.stringMatching(/orgs must be the request's orgs/)]);
    expect(fix(r, { ...m, identity_line: ' ' })).toEqual([expect.stringMatching(/identity_line/)]);
    expect(fix(r, { ...m, steps: m.steps.slice(1) })).toEqual([expect.stringMatching(/steps must be one \{code, group, text\} per request step, in order: count_listed,/)]);
    expect(fix(r, { ...m, steps: [{ ...m.steps[0], text: '' }, ...m.steps.slice(1)] })).toEqual([expect.stringMatching(/needs its text and its group/)]);
    expect(fix(r, { ...m, reads: [{ org: 'other', what: 'x' }] })).toEqual([expect.stringMatching(/^Fix manifest: reads must be/)]);
    expect(fix(r, { ...m, writes: [{ org: 'example-dev1' }] })).toEqual([expect.stringMatching(/^Fix manifest: writes must be/)]);
    expect(fix(r, { ...m, counts: { records: -1 } })).toEqual([expect.stringMatching(/^Fix manifest: counts must be/)]);
    expect(fix(r, { ...m, counts: { days_left: 3 } })).toEqual([expect.stringMatching(/^Fix manifest: counts must be/)]);
    expect(fix(r, { ...m, counts: { fields_blanked: { Phone: 1.5 } } })).toEqual([expect.stringMatching(/^Fix manifest: counts must be/)]);
    expect(fix(r, { ...m, counts: { fields_blanked: { Phone: 2, Email: 0 } } })).toEqual([]);
    // Q1: file_of_rows is null when no file is read; no pc.folder.
    expect(fix(r, { ...m, pc: { files: [], file_of_rows: null } })).toEqual([]);
    expect(fix(r, { ...m, pc: { files: [] } })).toEqual([expect.stringMatching(/^Fix manifest: pc must be/)]);
    expect(fix(r, { ...m, pc: { files: [], file_of_rows: null, folder: 'C:\\x' } })).toEqual([expect.stringMatching(/^Fix manifest: pc must be/)]);
    expect(fix(r, { ...m, alfred: [] })).toEqual([expect.stringMatching(/alfred must list/)]);
  });
  test('"production" anywhere in the manifest of a run on sandboxes only is refused; with a production org it is fine', () => {
    const r = dataop({ orgs: SBX });
    const m = simManifest(r);
    expect(fix(r, m)).toEqual([]);
    expect(fix(r, { ...m, steps: [{ ...m.steps[0], group: 'Production pre-check' }, ...m.steps.slice(1)] }))
      .toEqual([expect.stringMatching(/says production, but no org in the request is production/)]);
    expect(fix(dataop(), { ...simManifest(dataop()), alfred: ['production counts'] })).toEqual([]);
    // The request's own names and the file's path aren't claims about the org (cold review).
    const named = dataop({ orgs: SBX, operation: { kind: 'update', object: 'Production_Line__c', field: 'Production_Stage__c', value: 'x' } });
    const nm = simManifest(named);
    expect(fix(named, { ...nm, reads: [{ org: 'actblue', what: 'Production_Line__c records' }], pc: { files: [], file_of_rows: 'C:\\production\\rows.csv' } })).toEqual([]);
  });
  test('a pretend request may leave out each extra manifest on its own; one it sends is checked', () => {
    const p = whole(dataop({ simulation: true, pretend: { scenario: 'x' } }));
    expect(manifestProblems({ ...p, rerun_manifest: undefined })).toEqual([]);
    expect(manifestProblems({ ...p, rerun_manifest: p.manifest })[0]).toMatch(/^rerun_manifest: Fix steps\[0\]/);
    const c = whole({ ...precheck(), simulation: true, pretend: { scenario: 'x' }, page: 'correction', steps: [{ code: 'create_test' }] });
    expect(manifestProblems({ ...c, base_manifest: undefined })).toEqual([]);
  });
  test('a pretend request may leave the manifest out (17.29.4 item 1); one it sends is checked', () => {
    const p = dataop({ simulation: true, pretend: { scenario: 'x' } });
    expect(manifestProblems(p)).toEqual([]);
    expect(manifestProblems({ ...p, manifest: { version: 1 } }).length).toBeGreaterThan(1);
  });
  test('a data operation needs rerun_manifest, the manifest of its rerun; a correction needs base_manifest; nothing else carries either', () => {
    const d = whole(dataop());
    expect(manifestProblems({ ...d, rerun_manifest: undefined })).toEqual([expect.stringMatching(/^Add rerun_manifest:/)]);
    // s50b: the rerun's steps are rerun_manifest's own; a data operation's steps there break the pre-check's rules.
    expect(manifestProblems({ ...d, rerun_manifest: d.manifest })[0]).toMatch(/^rerun_manifest: Fix steps\[0\]: still_match_backup doesn't belong on a precheck page/);
    expect(manifestProblems({ ...d, rerun_manifest: { ...d.rerun_manifest, orgs: [] } })[0]).toMatch(/^Fix rerun_manifest: orgs must be/);
    const c = whole({ ...precheck(), page: 'correction', base_steps: precheck().steps, steps: [{ code: 'create_test' }] });
    expect(manifestProblems({ ...c, base_manifest: undefined })).toEqual([expect.stringMatching(/^Add base_manifest:/)]);
    expect(manifestProblems({ ...c, base_manifest: c.manifest })[0]).toMatch(/^Fix base_manifest: steps must be/);
    expect(manifestProblems({ ...whole(precheck()), rerun_manifest: {} })[0]).toMatch(/^Leave rerun_manifest out/);
    expect(manifestProblems({ ...whole(precheck()), base_manifest: {} })[0]).toMatch(/^Leave base_manifest out/);
  });
  test('the steps\' words and headings are the manifest\'s, word for word; the pill is the code\'s, by the target\'s org_type', () => {
    const r = whole(precheck());
    const m = { ...r.manifest, steps: r.manifest.steps.map((s, i) => ({ ...s, text: `Words ${i}.`, group: i < 4 ? 'Production pre-check' : 'Sandbox rehearsal' })) };
    const g = groupedSteps({ ...r, manifest: m });
    expect(g.map((x) => x.group)).toEqual(['Production pre-check', 'Sandbox rehearsal']);
    expect(g[0].steps[0]).toEqual({ code: 'count_listed', group: 'Production pre-check', org: 'production', text: 'Words 0.' });
    expect(g[1].steps.every((s) => s.org === 'sandbox')).toBe(true);
    // A sandbox target's steps never show a production pill.
    const sb = whole(dataop({ orgs: SBX }));
    expect(groupedSteps(sb).flatMap((x) => x.steps.map((s) => s.org))).toEqual(Array(7).fill('sandbox'));
    expect(orgWord('production', sb)).toBe('sandbox');
    expect(orgWord('sandbox', dataop())).toBe('sandbox');
    expect(targetWord(dataop())).toBe('production');
    // No valid manifest: no step texts, only the codes.
    expect(groupedSteps(precheck())[0].steps[0]).toEqual({ code: 'count_listed', group: 'Production pre-check', org: 'production', text: null });
  });
  test('"What this run reads and writes": the share\'s lines, in order, with the module\'s count words', () => {
    const r = whole(dataop({ operation: { kind: 'upsert', object: 'Contact', external_id: 'Ref__c', file: 'c.csv' }, counts: { update: 2, create: 1, total: 3 } }));
    const m = { ...r.manifest, counts: { records: 3, update: 2, create: 1, fields_blanked: { Phone: 2, Email: 1 } }, pc: { files: ['a.csv', 'b.json'], file_of_rows: 'C:\\runs\\c.csv' } };
    expect(manifestView({ ...r, manifest: m })).toEqual([
      'Reads in example-prod: Contact records',
      'Writes in example-prod: writes Contact records',
      'Known before you approve: records to change: 3; to update: 2; to create: 1; fields an empty cell blanks: Phone on 2, Email on 1',
      'On your PC: a.csv, b.json; the file of rows read from C:\\runs\\c.csv',
      'To Alfred: the counts and pass or fail of each step; where it stopped and why, if it stops (names and counts only)',
      m.identity_line,
    ]);
    expect(manifestView({ ...r, manifest: { ...m, counts: { fields_blanked: {} }, pc: { files: [], file_of_rows: null } } })[2])
      .toBe('Known before you approve: fields an empty cell blanks: none');
    expect(manifestView(dataop())).toBeNull();
    // Item 7: the file line names the full path from the manifest.
    const f = { ...r, manifest: m, selected_by: { kind: 'file', text: '3 rows.' } };
    expect(selectedByText(f)).toBe('3 rows. The rows come from C:\\runs\\c.csv, a file of rows on your PC, not from a query of records.');
    // Item 4: a data operation's knock-on counts are the manifest's, not the page's own lines.
    expect(knockOnLines(dataop({ operation: { kind: 'delete', object: 'Gift' }, counts: { expected: 2, children: 3 } }))).toEqual([]);
  });
  test('s50b (s48g item 1): the rerun\'s steps are rerun_manifest\'s, never pages\' own list; precheckCodes is the module\'s order, for made-up manifests', () => {
    const del = dataop({ operation: { kind: 'delete', object: 'Gift' } });
    expect(precheckCodes(del)).toEqual(['count_listed', 'login_can_delete', 'list_automation', 'save_backup', 'count_children',
      'check_blanked_links', 'check_blocking_links', 'create_test', 'rehearse_operation', 'delete_test']);
    expect(precheckCodes(dataop({ selected_by: { kind: 'filter', text: 'x' } })))
      .toEqual(['count_filter', 'login_can_change', 'list_automation', 'save_backup', 'create_test', 'rehearse_operation', 'rehearse_undo', 'delete_test']);
    expect(PRECHECK_ORDER.delete).not.toContain('rehearse_undo');
    const d = whole(dataop());
    // s54 (data runs' s53 find): the module's rerun row keeps rerun_manifest, and manifest is the data operation's own.
    expect(rerunRequest(d).rerun_manifest).toBe(d.rerun_manifest);
    expect(rerunRequest(d).manifest).toBe(d.manifest);
    expect(rerunRequest(d).page).toBe('precheck');
    expect(rerunRequest(d).base_page).toBe('dataop');
    // Whatever rerun_manifest lists is the rerun's list, in its order.
    const odd = { ...d, rerun_manifest: { ...d.rerun_manifest, steps: d.rerun_manifest.steps.slice(0, 3) } };
    expect(rerunRequest(odd).steps.map((s) => s.code)).toEqual(['count_listed', 'login_can_change', 'list_automation']);
    // No rerun_manifest: no rerun.
    expect(rerunRequest(dataop())).toBeNull();
  });
  test('s54 (data runs\' s53 find): a rerun row carries the data operation\'s rerun_manifest and own manifest; pages checks it on rerun_manifest', () => {
    const d = whole(dataop());
    const rerun = rerunRequest(d);
    expect(isRerunRow(rerun)).toBe(true);
    expect(rerun.rerun_manifest).toEqual(d.rerun_manifest);
    expect(rerun.manifest).toEqual(d.manifest);
    expect(rerun.steps.map((s) => s.code)).toEqual(d.rerun_manifest.steps.map((s) => s.code));
    // Pages' check accepts it, on its rerun_manifest (the module's ownField), and its words and section are the rerun's.
    expect(ownManifestProblems(rerun)).toEqual([]);
    expect(groupedSteps(rerun).flatMap((g) => g.steps.map((s) => s.text))).toEqual(d.rerun_manifest.steps.map((s) => s.text));
    // Without rerun_manifest: refused in the module's words.
    const { rerun_manifest: _rm, ...bare } = rerun;
    expect(ownManifestProblems(bare)).toEqual(['Add rerun_manifest: the request has no rerun_manifest (request.rerun_manifest, from sb manifest). No link was issued.']);
    // The row the runner hands the helper: row.page precheck, base_page dataop, both manifests as stored.
    const row = { id: 'r1', version: 2, page: 'dataop', base_page: 'dataop', evidence: [], request: d };
    const out = rerunRunRow(row);
    expect(out.page).toBe('precheck');
    expect(out.base_page).toBe('dataop');
    expect(out.request.page).toBe('precheck');
    expect(out.request.rerun_manifest).toBe(d.rerun_manifest);
    expect(out.request.manifest).toBe(d.manifest);
    expect(out.request.steps.map((s) => s.code)).toEqual(d.rerun_manifest.steps.map((s) => s.code));
    expect(out.request).not.toHaveProperty('base_page');
    // A data operation with no rerun_manifest still goes as a rerun row (never as the write), for the module to refuse.
    const { rerun_manifest: _none, ...noRm } = d;
    const bareRow = rerunRunRow({ ...row, request: noRm });
    expect(bareRow.page).toBe('precheck');
    expect(bareRow.request.page).toBe('precheck');
    expect(bareRow.request).not.toHaveProperty('rerun_manifest');
    // Any other row as it is.
    for (const other of [{ ...row, page: 'correction' }, { ...row, page: 'precheck', base_page: 'precheck' }, null]) expect(rerunRunRow(other)).toBe(other);
  });
  test('s50b: rerun_manifest\'s steps follow the pre-check\'s own step rules, and a data operation names the rehearsal sandbox', () => {
    const del = whole(dataop({ operation: { kind: 'delete', object: 'Gift' }, undo: { cannot_undo: ['x.'], level: 'standard' } }));
    expect(manifestProblems(del)).toEqual([]);
    // rerunRequest's old delete order (the counts before the login), and rehearse_undo on a delete, are refused.
    const oldOrder = ['count_listed', 'count_children', 'check_blanked_links', 'check_blocking_links', 'login_can_delete', 'list_automation', 'save_backup',
      'create_test', 'rehearse_operation', 'rehearse_undo', 'delete_test'];
    const rm = simManifest({ ...del, page: 'precheck', steps: oldOrder.map((code) => ({ code })) });
    const p = manifestProblems({ ...del, rerun_manifest: rm });
    expect(p).toContain("rerun_manifest: Fix steps[9]: a delete's rehearsal has no rehearse_undo (a delete has no undo run); leave it out.");
    expect(p.join(' ')).toMatch(/rerun_manifest: Fix steps: the module runs a delete's pre-check in this order/);
    // A data operation's own steps aren't a pre-check.
    expect(manifestProblems({ ...del, rerun_manifest: del.manifest }).join(' ')).toMatch(/rerun_manifest: Fix steps\[0\]: still_match_backup doesn't belong on a precheck page/);
    // A shortened rerun, in order but not whole, is refused, checked against the module's list (cold review).
    const short = { ...del, rerun_manifest: { ...del.rerun_manifest, steps: del.rerun_manifest.steps.filter((s) => !['list_automation'].includes(s.code)) } };
    expect(manifestProblems(short)).toEqual([expect.stringMatching(/^Fix rerun_manifest: its steps must be the module's whole pre-check, count_listed, login_can_delete, list_automation,/)]);
    const noSbx = whole(dataop({ orgs: [dataop().orgs[0]] }));
    expect(manifestProblems(noSbx)[0]).toMatch(/^Add the rehearsal sandbox to orgs \(role rehearsal, org_type sandbox\), the one its pre-check named/);
    // Its banners and label are the write's: the rehearsal sandbox is named, not touched.
    expect(bannerLines(dataop()).sandbox).toBeNull();
    expect(approveLabel(dataop())).toBe('Approve this run on PRODUCTION');
  });
  test('s50b (s48g items 3, 4): the module\'s refusals before step 1, as the page reads a run\'s reason', () => {
    expect(moduleRefusal('nothing ran: the request has no rerun_manifest (request.rerun_manifest, from sb manifest)')).toBe('nothing_ran');
    expect(moduleRefusal("sf_run x: nothing ran: its rerun_manifest's step 3 (list_automation) isn't the module's; run sb manifest again")).toBe('nothing_ran');
    expect(moduleRefusal('the data operation has already written: a rerun would replace the backup its undo puts back from; nothing ran')).toBe('written');
    // The helper's summary: "sf_run <id>: failed: <why>", the why cut at 160 characters (cold review).
    expect(moduleRefusal(`sf_run 1a2b3c4d: failed: ${'x'.repeat(120)}; nothing ran`)).toBe('nothing_ran');
    expect(moduleRefusal('sf_run 1a2b3c4d: failed: the data operation has already written: a rerun would replace the backup its und')).toBe('written');
    expect(moduleRefusal('stopped at step 4')).toBeNull();
    expect(moduleRefusal(undefined)).toBeNull();
  });
  test('s48d: the dropped codes and a delete\'s rehearse_undo are refused; a pre-check out of the module\'s order is refused', () => {
    expect(rp(precheck({ steps: [{ code: 'check_in_bin' }] }))).toContain('Fix steps[0]: the module no longer runs check_in_bin; leave it out.');
    const delPre = (codes) => precheck({ operation: { kind: 'delete', object: 'Gift' }, undo: { cannot_undo: ['x.'] }, steps: codes.map((code) => ({ code })) });
    expect(rp(delPre(precheckCodes(dataop({ operation: { kind: 'delete', object: 'Gift' } }))))).toEqual([]);
    expect(rp(delPre(['count_listed', 'login_can_delete', 'list_automation', 'save_backup', 'count_children', 'check_blanked_links', 'check_blocking_links',
      'create_test', 'rehearse_operation', 'rehearse_undo', 'delete_test'])))
      .toEqual(["Fix steps[9]: a delete's rehearsal has no rehearse_undo (a delete has no undo run); leave it out."]);
    expect(rp(delPre(['count_listed', 'count_children', 'check_blanked_links', 'check_blocking_links', 'login_can_delete', 'list_automation', 'save_backup',
      'create_test', 'rehearse_operation', 'delete_test'])))
      .toEqual([expect.stringMatching(/^Fix steps: the module runs a delete's pre-check in this order: count, login_can_delete,/)]);
    // A delete's correction reruns no rehearse_undo; s51b: and its three knock-on counts after save_backup.
    expect(rerunSteps('records_filter', { operation: { kind: 'delete' } })).toEqual(['count_listed', 'count_filter', 'save_backup',
      'count_children', 'check_blanked_links', 'check_blocking_links', 'create_test', 'rehearse_operation', 'delete_test']);
  });
  test('"production" only from org_type: Approve, After you approve, and a correction\'s banner on a sandbox target', () => {
    expect(approveLabel(dataop({ page: 'undo', orgs: SBX }))).toBe('Approve this UNDO on SANDBOX');
    expect(approveLabel(dataop({ page: 'check', orgs: SBX }))).toBe('Check what happened on SANDBOX');
    const pre = precheck({ orgs: [{ alias: 'actblue', org_type: 'sandbox', role: 'target' }, { alias: 'dev1', org_type: 'sandbox', role: 'rehearsal' }] });
    expect(afterApproveLines(pre).join(' ')).not.toMatch(/production/i);
    expect(afterApproveLines(pre)[1]).toBe('A terminal window on your desktop runs the sandbox pre-check first, read only, then the sandbox rehearsal.');
    const corr = { ...pre, page: 'correction', steps: [{ code: 'count_listed' }] };
    expect(bannerLines(corr).production).toBeNull();
    expect(approveLabel(corr)).toBe('Approve this run on SANDBOX');
  });
  test('s48d: a delete\'s undo line is the restore by hand', () => {
    expect(undoLine(dataop({ operation: { kind: 'delete', object: 'Gift' }, undo: { level: 'standard', mechanics: 'Undeletes them.' } }))).toBe(DELETE_RESTORE);
    expect(DELETE_RESTORE).toBe('Restore: A rare restore is done by Alex by hand in the Salesforce Recycle Bin; a delete still saves its full backup to his PC.');
  });
});

describe('built text', () => {
  test('What changes is built from the operation', () => {
    expect(whatChanges(precheck())).toBe('Sets Campaign__c to "Spring 2026" on 45 records of Gift.');
    expect(whatChanges(dataop({ operation: { kind: 'upsert', object: 'Gift', external_id: 'Legacy_Id__c' }, counts: { update: 30, create: 15, total: 45 } })))
      .toBe('Updates 30 and creates 15 records of Gift, matched by Legacy_Id__c.');
    expect(whatChanges(dataop({ operation: { kind: 'delete', object: 'Gift' } }))).toBe('Deletes 45 records of Gift to the recycle bin.');
    expect(whatChanges(dataop({ operation: { kind: 'multi', steps: [{ object: 'Gift' }, { object: 'Allocation' }] }, counts: { total: 90 } })))
      .toBe('Runs 2 steps across Gift and Allocation: 90 records in all.');
  });
  test('s42b (the hub\'s rule): What changes names the object as its label with the API name once in brackets, on every kind', () => {
    const lab = { object: 'Pledge__c', object_label: 'Pledge' };
    const op = (o, counts = { expected: 4, total: 4 }) => dataop({ operation: { ...lab, ...o }, counts });
    expect(whatChanges(op({ kind: 'update', field: 'Stage__c', value: 'Paid' }))).toBe('Sets Stage__c to "Paid" on 4 records of Pledge (Pledge__c).');
    expect(whatChanges(op({ kind: 'insert', file: 'p.csv' }))).toBe('Creates 4 records of Pledge (Pledge__c) from p.csv.');
    expect(whatChanges(op({ kind: 'upsert', external_id: 'Ref__c' }, { update: 3, create: 1, total: 4 }))).toBe('Updates 3 and creates 1 record of Pledge (Pledge__c), matched by Ref__c.');
    expect(whatChanges(op({ kind: 'delete' }))).toBe('Deletes 4 records of Pledge (Pledge__c) to the recycle bin.');
    // s51: an undelete is no longer offered.
    expect(whatChanges(op({ kind: 'undelete' }))).toBe('No longer offered: the module refuses this kind of run. Nothing runs.');
    expect(whatChanges(op({ kind: 'logic', fields: ['Stage__c'], class: { name: 'PledgeFix' } }))).toBe('Sets Stage__c on up to 4 records of Pledge (Pledge__c) by the reviewed class PledgeFix.');
    expect(whatChanges({ ...op({ kind: 'update', field: 'Stage__c', value: 'Paid' }), page: 'undo', undo_of: { run_tag: 'x-s1-ab12' }, counts: { expected: 4, undo_up_to: 4 } }))
      .toBe('Puts back up to 4 records of Pledge (Pledge__c) from the backup of run x-s1-ab12.');
    // A multi run names each step's object by its plural label the same way (cold review).
    expect(whatChanges(dataop({ operation: { kind: 'multi', steps: [{ object: 'Gift__c', label_plural: 'Gifts' }, { object: 'Allocation__c' }] }, counts: { total: 90 } })))
      .toBe('Runs 2 steps across Gifts (Gift__c) and Allocation__c: 90 records in all.');
    // Without a label, the API name alone; a blank label counts as none.
    expect(whatChanges(dataop({ operation: { kind: 'delete', object: 'Pledge__c' } }))).toBe('Deletes 45 records of Pledge__c to the recycle bin.');
    expect(whatChanges(dataop({ operation: { kind: 'delete', object: 'Pledge__c', object_label: '  ' } }))).toBe('Deletes 45 records of Pledge__c to the recycle bin.');
  });
  test('the count sentence is only on pages that write', () => {
    expect(countSentence(precheck())).toBeNull();
    expect(countSentence(dataop())).toBe('This changes 45 live records of Gift in example-prod.');
    expect(countSentence(dataop({ page: 'undo', counts: { expected: 45, undo_up_to: 44 } }))).toBe('This changes up to 44 live records of Gift in example-prod.');
  });
  test('banner second lines', () => {
    expect(bannerLines(precheck())).toEqual({ production: 'Read only, nothing changes.', sandbox: expect.stringMatching(/^TEST records/) });
    expect(bannerLines(dataop())).toEqual({ production: 'This changes 45 live records.', sandbox: null });
    expect(bannerLines(dataop({ orgs: [{ alias: 'example-dev1', org_type: 'sandbox', role: 'target' }] })))
      .toEqual({ production: null, sandbox: 'This changes 45 records.' });
  });
  test('approve labels', () => {
    expect(approveLabel(precheck())).toBe('Approve this run on PRODUCTION and SANDBOX');
    expect(approveLabel(dataop())).toBe('Approve this run on PRODUCTION');
    expect(approveLabel(dataop({ orgs: [{ alias: 'd', org_type: 'sandbox', role: 'target' }] }))).toBe('Approve this run on SANDBOX');
    expect(approveLabel(dataop({ page: 'undo' }))).toBe('Approve this UNDO on PRODUCTION');
  });
  test('s50: without a manifest the groups are pages\' own, in the agreed order, with no step texts', () => {
    expect(groupedSteps(dataop()).map((x) => x.group)).toEqual(GROUPS.dataop);
    expect(groupedSteps(dataop()).flatMap((x) => x.steps).every((s) => s.text === null)).toBe(true);
    expect(Object.values(STEPS).every((d) => Object.keys(d).join() === 'group,org')).toBe(true);
  });
  test('the undo line, and an undo has no undo', () => {
    expect(undoLine(dataop({ undo: { level: 'standard', mechanics: 'Deletes them again.' } }))).toBe('Undo: standard. Deletes them again.');
    expect(undoLine(dataop({ undo: { level: 'standard', mechanics: 'Undeletes them.', deadline: '8 December 2026' } })))
      .toBe('Undo: standard. Undeletes them. Until 8 December 2026.');
    expect(undoLine(dataop({ page: 'undo' }))).toBe('Undo: none. An undo has no undo. A further change is a new request through diagnosis.');
    expect(undoLine(precheck())).toBeNull();
  });
  test('client and org line, and After you approve', () => {
    expect(clientOrgLine(precheck())).toBe('Demo Client · example-prod (production) · example-dev1 (sandbox)');
    const pre = afterApproveLines(precheck());
    expect(pre[0]).toMatch(/within 15 minutes.*Not started\. Nothing ran\./);
    expect(pre).toContain('Nothing in production changes.');
    expect(afterApproveLines(dataop())[1]).toMatch(/type the count, 45\. Anything else stops it with nothing changed\./);
  });
  test('the edit table', () => {
    expect(EDIT_RERUNS.field).toEqual(['rehearsal', 'login', 'backup', 'sample']);
    expect(EDIT_RERUNS.code).toEqual(['rehearsal', 'code_review']);
    expect(EDIT_RERUNS.wording).toEqual([]);
  });
});

describe('valid until', () => {
  const ev = [{ check: 'count', passed_at: '2026-11-20T10:00:00Z' }, { check: 'rehearsal', passed_at: '2026-11-20T09:00:00Z' }];
  test('24 hours from the oldest evidence still in use', () => {
    expect(validUntil(ev)).toBe('2026-11-21T09:00:00.000Z');
    expect(validUntil([{ ...ev[0] }, { ...ev[1], voided: true }])).toBe('2026-11-21T10:00:00.000Z');
  });
  test('no evidence: no expiry', () => {
    expect(validUntil([])).toBeNull();
    expect(checksExpired([])).toBe(false);
  });
  test('expired at the moment it is read', () => {
    expect(checksExpired(ev, Date.parse('2026-11-21T08:59:59Z'))).toBe(false);
    expect(checksExpired(ev, Date.parse('2026-11-21T09:00:00Z'))).toBe(true);
  });
});

describe('code review problems', () => {
  const cr = (over = {}) => ({
    commit: 'a1b2c3d4e5f6',
    files: [{ path: 'force-app/classes/GiftFix.cls', status: 'new', new_text: 'a\nb\nc', problem_labels: ['P1a'] }],
    findings: { fixed_by_cli: [{ id: 'f1', text: 'Removed a debug line.' }], for_you: [{ id: 'y1', text: 'Check the batch size.' }] },
    notes: [{ file: 'force-app/classes/GiftFix.cls', start_line: 1, end_line: 3, problem_label: 'P1a', text: 'New class for P1a.' }],
    ...over,
  });
  test('a whole review has none', () => expect(codeReviewProblems(cr())).toEqual([]));
  test('a note outside its file, duplicate finding ids, and a modified file without old text are refused', () => {
    expect(codeReviewProblems(cr({ notes: [{ file: 'force-app/classes/GiftFix.cls', start_line: 2, end_line: 9, problem_label: 'P1a', text: 'x' }] })))
      .toEqual([expect.stringMatching(/lines 2-9 aren't in/)]);
    expect(codeReviewProblems(cr({ findings: { fixed_by_cli: [{ id: 'f1', text: 'a' }], for_you: [{ id: 'f1', text: 'b' }] } })))
      .toEqual([expect.stringMatching(/an id no other finding has/)]);
    expect(codeReviewProblems(cr({ files: [{ path: 'x.cls', status: 'modified', new_text: 'a' }], notes: [] })))
      .toEqual([expect.stringMatching(/old_text/)]);
  });
});

describe('result lines', () => {
  test("today's shape", () => {
    expect(runLine(ID)).toBe(`run ${ID}`);
    expect(runCancelledLine(ID, '')).toBe(`run ${ID} cancelled`);
    expect(runCancelledLine(ID, 'wait for\nMonday')).toBe(`run ${ID} cancelled: wait for Monday`);
    expect(runResentLine(ID)).toBe(`run ${ID} resent`);
    expect(runRerunsLine(ID)).toBe(`run ${ID} reruns`);
    expect(runRerunsLine('sim-correction-field')).toBe('SIMULATION run sim-correction-field reruns');
    expect(checkLine(ID, { job: 'Aborted', at_goal: 30, at_backup: 15, neither: 0 }))
      .toBe(`check ${ID} done: job Aborted; 30 at goal, 15 at backup, 0 neither`);
    // s30: a pretend check run's line starts SIMULATION; a real one's is unchanged.
    expect(checkLine(ID, { job: 'Completed', at_goal: 45, at_backup: 0, neither: 0 }, true))
      .toBe(`SIMULATION check ${ID} done: job Completed; 45 at goal, 0 at backup, 0 neither`);
    expect(checkLine(ID, { job: 'Completed', at_goal: 45, at_backup: 0, neither: 0 }, false))
      .toBe(`check ${ID} done: job Completed; 45 at goal, 0 at backup, 0 neither`);
    expect(reviewReviewedLine(ID)).toBe(`review ${ID} reviewed`);
    expect(reviewQuestionLine(ID, 'Why 200?')).toBe(`review ${ID} question: Why 200?`);
    expect(reviewChangesLine(ID, 'Use the batch size from settings.')).toBe(`review ${ID} changes required: Use the batch size from settings.`);
  });
  test('text is capped at 200 characters, one line', () => {
    const long = 'x'.repeat(1000);
    // Cut text ends with "…", and stays within the cap.
    expect(reviewQuestionLine(ID, long)).toBe(`review ${ID} question: ${'x'.repeat(LINE_TEXT_MAX - 1)}…`);
    expect(lineText('y'.repeat(LINE_TEXT_MAX))).toBe('y'.repeat(LINE_TEXT_MAX));
    const cut = lineText('w '.repeat(150));
    expect(cut.length).toBeLessThanOrEqual(LINE_TEXT_MAX);
    expect(cut.endsWith('w…')).toBe(true);
  });
  test('a question or a change needs its text', () => {
    expect(() => reviewQuestionLine(ID, ' ')).toThrow();
    expect(() => reviewChangesLine(ID, '')).toThrow();
  });
  test('a simulation line says so, and anything else is refused', () => {
    expect(runLine('sim-precheck-1')).toBe('SIMULATION run sim-precheck-1');
    expect(() => runLine('nope')).toThrow();
  });
});

describe('RunShell (look.js)', () => {
  test('the SIMULATION strip comes from the source, and the red bar only with an Approve button', () => {
    const { rerender } = render(h(RunShell, { source: { kind: 'sim' }, approvable: false }, 'x'));
    expect(screen.getByTestId('run-simulation')).toHaveTextContent('Simulation');
    expect(screen.queryByTestId('run-approval-required')).toBeNull();
    rerender(h(RunShell, { source: { kind: 'real' }, approvable: true }, 'x'));
    expect(screen.queryByTestId('run-simulation')).toBeNull();
    expect(screen.getByTestId('run-approval-required')).toHaveTextContent('Approval required');
    expect(screen.queryByText('Approve')).toBeNull();
  });
  test('fails closed: no source, or an unknown kind, still shows the strip', () => {
    const { rerender } = render(h(RunShell, {}, 'x'));
    expect(screen.getByTestId('run-simulation')).toBeInTheDocument();
    rerender(h(RunShell, { source: { kind: 'fake' } }, 'x'));
    expect(screen.getByTestId('run-simulation')).toBeInTheDocument();
  });
  test('reuses the approve page look', () => {
    expect(BUTTON).toMatch(/bg-primary text-white/);
    expect(SECOND_BUTTON).toMatch(/border-border text-primary/);
    expect(typeof localTime).toBe('function');
  });
});

describe('A6: a note sits on the change it explains', () => {
  const review = (note) => ({
    commit: 'abc1234', files: [{ path: 'A.cls', status: 'modified', old_text: 'a\nb\nc\n', new_text: 'a\nB\nc\n', problem_labels: ['P1'] }],
    findings: { fixed_by_cli: [], for_you: [] }, notes: [{ file: 'A.cls', problem_label: 'P1', text: 'Why b changed.', ...note }],
  });
  test('on changed lines it passes; on unchanged lines it is refused', () => {
    expect(codeReviewProblems(review({ start_line: 2, end_line: 2 }))).toEqual([]);
    expect(codeReviewProblems(review({ start_line: 1, end_line: 2 })).join(' ')).toMatch(/aren't changed lines/);
  });
  test("a note's label must be one of its file's labels; a new file's note is one line", () => {
    expect(codeReviewProblems(review({ start_line: 2, end_line: 2, problem_label: 'P9' })).join(' ')).toMatch(/isn't one of A.cls's problem labels/);
    const fresh = { commit: 'abc1234', files: [{ path: 'N.cls', status: 'new', new_text: 'x\n', problem_labels: ['P1'] }], findings: { fixed_by_cli: [], for_you: [] },
      notes: [{ file: 'N.cls', start_line: 1, end_line: 1, problem_label: 'P1', text: 'one\ntwo' }] };
    expect(codeReviewProblems(fresh).join(' ')).toMatch(/a note on a new file is one line/);
  });
});

describe('A4: the undo page and several objects', () => {
  test('an undo page needs undo_of; a multi step needs an object and an operation', () => {
    expect(rp(dataop({ page: 'undo' })).join(' ')).toMatch(/Add undo_of/);
    const op = { kind: 'multi', steps: [{ object: 'Account', kind: 'merge', count: 1 }] };
    expect(rp(dataop({ operation: op, steps: [{ code: 'write_step', object: 'Account', kind: 'merge', count: 1 }] })).join(' '))
      .toMatch(/each needs an object and an operation/);
  });
  test('counts must add up, and each operation carries what its page shows', () => {
    const upsert = { kind: 'upsert', object: 'Gift__c', external_id: 'Ref__c' };
    expect(rp(dataop({ operation: upsert, counts: { expected: 45, total: 45, update: 30, create: 10 } })).join(' ')).toMatch(/update and create must add up/);
    const op = { kind: 'multi', steps: [{ object: 'Account', kind: 'insert', count: 2 }] };
    expect(rp(dataop({ operation: op, counts: { total: 3 }, steps: [{ code: 'write_step', object: 'Account', kind: 'insert', count: 2 }] })).join(' ')).toMatch(/steps' counts must add up/);
    // s51 (6.pg2c, H1): a delete needs no undo deadline, and its undo is backup_only; an undelete and a delete's undo are refused.
    expect(rp(dataop({ operation: { kind: 'delete', object: 'Gift__c' }, undo: { level: 'backup_only', cannot_undo: ['x.'] } }))).toEqual([]);
    expect(rp(dataop({ operation: { kind: 'delete', object: 'Gift__c' }, undo: { level: 'standard', cannot_undo: ['x.'] } })))
      .toEqual(["Fix undo.level: a delete's undo is backup_only: a restore is done by hand in the Salesforce Recycle Bin, from the backup on your PC."]);
    expect(rp(dataop({ operation: { kind: 'undelete', object: 'Gift__c' } }))).toContain(NO_UNDELETE);
    expect(rp(dataop({ operation: { kind: 'undelete', object: 'Gift__c' } })).join(' ')).not.toMatch(/Add operation.kind/);
    expect(rp(dataop({ steps: [{ code: 'skip_edited' }] })).join(' ')).toMatch(/skip_edited is for the undo page only/);
    const del = { kind: 'delete', object: 'Gift__c' };
    expect(rp(dataop({ page: 'undo', operation: del, undo_of: { run_tag: 'x-s1-ab12' } }))).toContain(NO_DELETE_UNDO);
    expect(rp(dataop({ page: 'undo', undo_of: { run_tag: 'x-s1-ab12', deadline: '2026-12-01T00:00:00Z' } })).join(' ')).toMatch(/an undo has no deadline/);
  });
  test("a stopped run's undo selects only what it changed, built", () => {
    expect(selectedByText(dataop({ page: 'undo', undo_of: { run_tag: 'x', stopped: true, changed: 1 } }))).toBe('The 1 record the stopped run changed.');
  });
  test('a correction is one version up, and an update undo takes no deadline_reason', () => {
    expect(rp({ ...precheck(), page: 'correction', version: 3, changed: { edit_kind: 'value', from_version: 1, reason: 'r', items: [{ what: 'v', old: 'a', new: 'b' }] } }).join(' ')).toMatch(/one version up/);
    expect(rp(dataop({ page: 'undo', undo_of: { run_tag: 'x', deadline_reason: 'y' } })).join(' ')).toMatch(/an undo has no deadline/);
  });
  test('one record created reads "1 record"', () => {
    const r = dataop({ operation: { kind: 'upsert', object: 'Gift__c', external_id: 'Ref__c' }, counts: { expected: 31, total: 31, update: 30, create: 1 } });
    expect(whatChanges(r)).toBe('Updates 30 and creates 1 record of Gift__c, matched by Ref__c.');
  });
  test('s51: a stored undelete or delete undo is not offered; every other page is', () => {
    expect(notOfferedReason(dataop({ page: 'undo', operation: { kind: 'delete', object: 'Gift__c' }, undo_of: { run_tag: 'x' } }))).toBe(NO_LONGER_OFFERED);
    expect(notOfferedReason(dataop({ operation: { kind: 'undelete', object: 'Gift__c' } }))).toBe(NO_LONGER_OFFERED);
    expect(retiredKind(dataop({ operation: { kind: 'undelete', object: 'Gift__c' } }))).toBe('undelete');
    expect(notOfferedReason(dataop({ page: 'undo', undo_of: { run_tag: 'x' } }))).toBeNull();
    expect(notOfferedReason(dataop({ operation: { kind: 'delete', object: 'Gift__c' } }))).toBeNull();
  });
});

describe('B4: the status from the evidence, never the chat', () => {
  const at = (h) => new Date(Date.parse('2026-11-24T12:00:00Z') - h * 3600000).toISOString();
  const all = (h) => WRITE_CHECKS.map((check) => ({ check, org: check === 'rehearsal' ? 'sandbox' : 'production', passed_at: at(h) }));

  test('a data operation: passed at the newest check in use when every write check is; waiting otherwise', () => {
    const evidence = [...all(3), { check: 'count', passed_at: at(1) }].map((e, i) => (i === 0 ? { ...e, voided: true } : e));
    const r = statusFromEvidence({ page: 'dataop', evidence, phases: [{ name: 'x', state: 'passed' }] });
    expect(r.phases).toEqual([{ name: 'Pre-check and rehearsal', state: 'passed', at: at(1) }, { name: 'Data operation', state: 'waiting' }]);
    const missing = statusFromEvidence({ page: 'dataop', evidence: all(3).filter((e) => e.check !== 'backup') });
    expect(missing.phases).toEqual([{ name: 'Pre-check and rehearsal', state: 'waiting' }, { name: 'Data operation', state: 'not_started' }]);
  });

  test('a pass after a rerun was asked for says so', () => {
    expect(statusFromEvidence({ page: 'dataop', evidence: all(1), rerun_at: at(2) }).phases[0].rerun).toBe(true);
    expect(statusFromEvidence({ page: 'dataop', evidence: all(3), rerun_at: at(2) }).phases[0].rerun).toBeUndefined();
  });

  test("a correction: waiting, and Still valid is every check in use with its own time, whatever the chat sent", () => {
    const evidence = [{ check: 'count', passed_at: at(2) }, { check: 'login', passed_at: at(2), voided: true }];
    const r = statusFromEvidence({ page: 'correction', evidence, changed: { edit_kind: 'field', still_valid: [{ check: 'backup', passed_at: at(0) }] } });
    expect(r.phases[0]).toEqual({ name: 'Pre-check and rehearsal', state: 'waiting' });
    expect(r.changed).toEqual({ edit_kind: 'field', still_valid: [{ check: 'count', passed_at: at(2) }] });
  });

  test('Still valid leaves out a check that has passed again since the correction', () => {
    const evidence = [{ check: 'count', passed_at: at(3) }, { check: 'backup', passed_at: at(0) }];
    const r = statusFromEvidence({ page: 'correction', corrected_at: at(1), evidence, changed: {} });
    expect(r.changed.still_valid).toEqual([{ check: 'count', passed_at: at(3) }]);
  });

  test('an undo or check page, and no request, are left as they are', () => {
    const undo = { page: 'undo', phases: [{ name: 'Undo', state: 'waiting' }] };
    expect(statusFromEvidence(undo)).toBe(undo);
    expect(statusFromEvidence(null)).toBeNull();
  });
});

describe('s34 (O18): keep_test_records, keep_test and the kept line', () => {
  const KEEP = ['count_listed', 'login_can_change', 'list_automation', 'save_backup', 'create_test', 'rehearse_operation', 'rehearse_undo', 'keep_test'];
  const keeping = (over = {}) => precheck({ keep_test_records: true, steps: KEEP.map((code) => ({ code })), ...over });
  test('a keeping pre-check is whole; keep_test goes only with it, delete_test never with it', () => {
    expect(rp(keeping())).toEqual([]);
    expect(rp(keeping({ steps: precheck().steps }))).toContain('Fix steps: a request that keeps its TEST records lists keep_test, not delete_test.');
    expect(rp(precheck({ steps: KEEP.map((code) => ({ code })) }))).toContain('Fix steps: keep_test needs keep_test_records true; otherwise the rehearsal lists delete_test.');
  });
  test('keep_test_records is true only, on a pre-check or its correction only', () => {
    expect(rp(keeping({ keep_test_records: false }))).toContain('Fix keep_test_records: true, or leave it out.');
    expect(rp(dataop({ keep_test_records: true }))).toContain('Leave keep_test_records out: only a pre-check keeps its TEST records.');
    // Cold review: it needs the rehearsal sandbox, and the keep_test step on the pre-check.
    expect(rp(keeping({ orgs: [{ alias: 'example-prod', org_type: 'production', role: 'target' }] })))
      .toContain('Add the rehearsal sandbox (role rehearsal, org_type sandbox): keep_test_records keeps the TEST records there.');
    expect(rp(keeping({ steps: KEEP.slice(0, -1).map((code) => ({ code })) })))
      .toContain('Add the keep_test step: a request that keeps its TEST records says so in its rehearsal.');
  });
  test('keep_test is a sandbox rehearsal step; the rerun and a rehearsal correction keep with it', () => {
    expect(STEPS.keep_test).toEqual({ group: 'Sandbox rehearsal', org: 'sandbox' });
    const corr = keeping({ page: 'correction', version: 2, steps: ['create_test', 'rehearse_operation', 'rehearse_undo', 'keep_test'].map((code) => ({ code })),
      changed: { edit_kind: 'value', from_version: 1, reason: 'The value was wrong.', items: [{ what: 'Value', old: 'a', new: 'b' }] } });
    expect(rp(corr)).toEqual([]);
    // rerunSteps itself is unchanged: the correction page maps delete_test to keep_test.
    expect(rerunSteps('value')).toEqual(['create_test', 'rehearse_operation', 'rehearse_undo', 'delete_test']);
  });
  test('the sandbox banner says the records are kept; without it, unchanged', () => {
    expect(bannerLines(keeping()).sandbox).toBe('TEST records are created and changed, and kept for later. Nothing else changes.');
    expect(bannerLines(precheck()).sandbox).toBe('TEST records are created, changed and deleted. Nothing else changes.');
  });
  test('keptTestLine sums every set not yet deleted, by sandbox; else the run\'s; malformed sets left out', () => {
    const set = (count, over = {}) => ({ run_id: 'r', run_tag: 't', count, sandbox: 'example-dev1', recorded_at: '2026-11-27T10:00:00Z', deleted_by: null, ...over });
    expect(keptTestLine(keeping({ kept_test_records: [set(4)] }))).toBe('4 TEST records kept in example-dev1.');
    expect(keptTestLine(keeping({ kept_test_records: [set(4), set(3)] }))).toBe('7 TEST records kept in example-dev1.');
    expect(keptTestLine(keeping({ kept_test_records: [set(1)] }))).toBe('1 TEST record kept in example-dev1.');
    expect(keptTestLine(keeping({ kept_test_records: [set(1200), set(3, { deleted_by: 'x' }), set(0), set(2.5), { count: 2 }] }))).toBe('1,200 TEST records kept in example-dev1.');
    expect(keptTestLine(keeping({ kept_test_records: [set(2), set(3, { sandbox: 'other-dev' })] }))).toBe('2 TEST records kept in example-dev1. 3 TEST records kept in other-dev.');
    expect(keptTestLine(keeping(), { kept_test_records: { count: 5, sandbox: 'example-dev1' } })).toBe('5 TEST records kept in example-dev1.');
    expect(keptTestLine(keeping(), { kept_test_records: { count: 5 } })).toBeNull();
    expect(keptTestLine(keeping())).toBeNull();
    expect(keptTestLine(dataop({ kept_test_records: [set(4)] }))).toBeNull();
    // Cold review: once every recorded set is deleted, the run's own set never brings the line back.
    expect(keptTestLine(keeping({ kept_test_records: [set(4, { deleted_by: 'd' })] }), { kept_test_records: { count: 4, sandbox: 'example-dev1' } })).toBeNull();
  });
});

describe('s34 (O24): the delete sandbox test data page', () => {
  const SB = { alias: 'example-dev1', org_type: 'sandbox', role: 'target' };
  const del = (over = {}) => ({
    page: 'delete_test_data', project_code: 'demo-x1y', run_tag: 'demo-x1y-s9-ab12', headline: 'DELETE SANDBOX TEST DATA',
    problem: { label: 'P1a', sentence: 'The rehearsal kept its TEST records.' }, side_effects: 'None.',
    orgs: [SB], operation: { kind: 'delete', object: 'Gift__c', object_label: 'Gift' }, counts: { expected: 7 },
    test_data_of: { request_id: '3f2b8c1a-4d5e-4f60-8a7b-9c0d1e2f3a4b', run_tag: 'demo-x1y-s3-ef56' },
    steps: DELETE_TEST_STEPS.map((code) => ({ code })), ...over,
  });
  test('a whole delete page has no problems', () => expect(rp(del())).toEqual([]));
  test('one sandbox org only, never production', () => {
    const msg = expect.stringMatching(/^Fix orgs: a delete page runs on one sandbox only/);
    expect(rp(del({ orgs: [{ ...SB, org_type: 'production' }] }))).toContainEqual(msg);
    expect(rp(del({ orgs: [SB, { alias: 'example-dev2', org_type: 'sandbox', role: 'rehearsal' }] }))).toContainEqual(msg);
    expect(rp(del({ orgs: [{ ...SB, role: 'rehearsal' }] }))).toContainEqual(msg);
    expect(deletePageOrgProblem(del())).toBeNull();
    expect(deletePageOrgProblem(del({ orgs: [{ ...SB, org_type: 'production' }] }))).toMatch(/not its one sandbox/);
    expect(deletePageOrgProblem(precheck())).toBeNull();
  });
  test('test_data_of, the count, the kind, the four steps and nothing else', () => {
    expect(rp(del({ test_data_of: { request_id: '3F2B8C1A-4D5E-4F60-8A7B-9C0D1E2F3A4B', run_tag: 'x' } }))[0]).toMatch(/^Add test_data_of/);
    expect(rp(del({ test_data_of: { request_id: '3f2b8c1a-4d5e-4f60-8a7b-9c0d1e2f3a4b' } }))[0]).toMatch(/^Add test_data_of/);
    expect(rp(del({ counts: { expected: 0 } }))).toContain('Add counts.expected: the TEST records the pre-check kept, a whole number of 1 or more.');
    expect(rp(del({ counts: { expected: 7, total: 7 } }))).toContain('Leave counts.total out: a delete page counts only what the pre-check kept.');
    expect(rp(del({ operation: { kind: 'update', object: 'Gift__c', field: 'X' } }))).toContain('Fix operation.kind: a delete page deletes.');
    expect(rp(del({ steps: DELETE_TEST_STEPS.slice(1).map((code) => ({ code })) }))).toContain(
      "Fix steps: a delete page's steps are find_kept_test, type_count, delete_kept_test, confirm_gone, in that order.");
    expect(rp(del({ selected_by: { kind: 'ids', text: 'x' }, undo: { level: 'none' } }))).toContain('Leave selected_by, undo out of a delete page.');
    expect(rp(del({ keep_test_records: true }))).toContain('Leave keep_test_records out: only a pre-check keeps its TEST records.');
    expect(rp(precheck({ test_data_of: { request_id: 'x', run_tag: 'y' } }))).toContain('Leave test_data_of out: only a delete page names the pre-check whose TEST records it deletes.');
  });
  test('its words: sandbox banner only, "up to", the label, the undo line, the phase header, after you approve', () => {
    expect(bannerLines(del())).toEqual({ production: null, sandbox: 'This deletes up to 7 TEST records. Nothing else changes.' });
    expect(countSentence(del())).toBe('This deletes up to 7 TEST records of Gift (Gift__c) in example-dev1.');
    // s43b: without a label, the API name alone; a label that is the API name, once.
    expect(countSentence({ ...del(), operation: { ...del().operation, object_label: undefined } })).toBe('This deletes up to 7 TEST records of Gift__c in example-dev1.');
    expect(countSentence({ ...del(), operation: { ...del().operation, object_label: 'Gift__c' } })).toBe('This deletes up to 7 TEST records of Gift__c in example-dev1.');
    expect(approveLabel(del())).toBe('Delete the TEST records in SANDBOX');
    expect(undoLine(del())).toBe('Undo: none. Deleted TEST records are not restored; the rehearsal made them.');
    expect(whatChanges(del())).toBe('Deletes up to 7 TEST records of Gift (Gift__c) that pre-check run demo-x1y-s3-ef56 kept in example-dev1.');
    expect(selectedByText(del())).toBe('The TEST records pre-check run demo-x1y-s3-ef56 kept, by the Ids saved on your PC.');
    expect(PHASE_HEADERS.delete_test_data).toBe('Delete sandbox test data');
    expect(afterApproveLines(del())[1]).toMatch(/asks you to type the number it finds\. Anything else stops it with nothing deleted\.$/);
    expect(GROUPS.delete_test_data).toEqual(['Sandbox clean-up']);
  });
  test('its type_count is the sandbox\'s; every other page keeps the production type_count unchanged', () => {
    const g = groupedSteps(del());
    expect(g).toHaveLength(1);
    expect(g[0].steps.map((s) => [s.code, s.org])).toEqual(DELETE_TEST_STEPS.map((c) => [c, 'sandbox']));
    expect(stepDef('type_count', 'dataop')).toBe(STEPS.type_count);
    expect(STEPS.type_count).toMatchObject({ group: 'Write', org: 'production' });
    const dataopType = groupedSteps(dataop()).find((x) => x.group === 'Write').steps.find((s) => s.code === 'type_count');
    expect(dataopType).toMatchObject({ org: 'production' });
    // The delete steps don't belong on any other page.
    expect(rp(dataop({ steps: [{ code: 'find_kept_test' }] }))).toContain("Fix steps[0]: find_kept_test doesn't belong on a dataop page.");
  });
});

describe('s37 (O29, O27): a file of rows selects, with its SHA-256', () => {
  const SHA = 'a'.repeat(40) + '0123456789abcdef01234567';
  const SHA_FIX = "64 lower-case hex characters (0-9 and a-f), the file's SHA-256 (Get-FileHash's, lower-cased)";
  const byFile = { kind: 'file', text: 'The 12 rows in gifts-to-create.csv, from the import log diagnosis read.' };
  const insert = (op = {}, over = {}) => precheck({
    // s39 (O28): an insert names its match_field.
    operation: { kind: 'insert', object: 'Gift__c', file: 'gifts-to-create.csv', file_sha256: SHA, match_field: 'Import_Ref__c', ...op },
    selected_by: byFile, details: {}, counts: { expected: 12, total: 12 }, ...over,
  });
  // A run across several objects, on the data operation page, its write_steps matching operation.steps. s39 (O28):
  // a step from a file names its match_field, given here where a test leaves the key out entirely.
  const withMatch = (s) => (s && typeof s === 'object' && s.file !== undefined && s.kind === 'insert' && !('match_field' in s) ? { ...s, match_field: 'Ext__c' } : s);
  const multi = (raw) => { const steps = raw.map(withMatch); return dataop({
    operation: { kind: 'multi', steps }, selected_by: byFile, details: {},
    counts: { expected: steps.reduce((a, s) => a + s.count, 0), total: steps.reduce((a, s) => a + s.count, 0) },
    steps: dataop().steps.flatMap((s) => (s.code === 'write' ? steps.map((x) => ({ code: 'write_step', object: x.object, kind: x.kind, count: x.count })) : [s])),
  }); };
  test('the hash fixture is 64 lower-case hex', () => expect(SHA).toMatch(/^[0-9a-f]{64}$/));
  test('kind file is whole on an insert, upsert and multi, with no records query', () => {
    expect(rp(insert())).toEqual([]);
    expect(rp(insert({ kind: 'upsert', external_id: 'Import_Ref__c' }, { counts: { expected: 12, total: 12, update: 4, create: 8 } }))).toEqual([]);
    expect(rp(multi([{ object: 'Account', kind: 'insert', count: 12, file: 'accounts.csv', file_sha256: SHA }]))).toEqual([]);
    expect(rp(dataop({ operation: insert().operation, selected_by: byFile, details: {}, counts: { expected: 12, total: 12 } }))).toEqual([]);
  });
  test('on an update, delete or undelete a file is refused, with the reason', () => {
    expect(rp(precheck({ selected_by: byFile }))).toContain('Fix selected_by.kind: a file of rows selects only for an insert, upsert or multi; an update picks records that exist, so use ids or filter.');
    expect(rp(precheck({ selected_by: byFile, operation: { kind: 'delete', object: 'Gift' } }))).toContain('Fix selected_by.kind: a file of rows selects only for an insert, upsert or multi; a delete picks records that exist, so use ids or filter.');
    // s51: an undelete is refused for what it is.
    expect(rp(precheck({ selected_by: byFile, operation: { kind: 'undelete', object: 'Gift' } }))).toContain(NO_UNDELETE);
  });
  test('"Add selected_by" names file only where a file is allowed', () => {
    expect(rp(insert({}, { selected_by: undefined }))).toContain('Add selected_by: kind ids, filter or file, and its text.');
    expect(rp(precheck({ selected_by: undefined }))).toContain('Add selected_by: kind ids or filter, and its text.');
  });
  test('a file selection needs its text, the file and the hash; a sandbox filter is a filter\'s', () => {
    expect(rp(insert({}, { selected_by: { kind: 'file' } }))).toContain('Add selected_by.text: the rows the file holds, in words.');
    expect(rp(insert({ file: undefined, file_sha256: undefined }))).toEqual(['Add operation.file: the file of rows on the PC.', `Add operation.file_sha256: ${SHA_FIX}.`]);
    expect(rp(insert({ kind: 'upsert', external_id: 'R__c', file: undefined }, { counts: { expected: 12, total: 12, update: 2, create: 10 } })))
      .toEqual(['Add operation.file: the file of rows on the PC that selects the rows.']);
    // A file selection with no operation kind is told only to add the kind.
    expect(rp(insert({ kind: undefined })).filter((p) => /selected_by|operation\.kind/.test(p))).toEqual([expect.stringMatching(/^Add operation\.kind/)]);
    expect(rp(insert({ file_sha256: undefined }))).toEqual([`Add operation.file_sha256: ${SHA_FIX}.`]);
    expect(rp(insert({}, { selected_by: { ...byFile, sandbox_text: 'x' } }))).toContain("Leave selected_by.sandbox_text out: only a filter has the sandbox's filter in words.");
    expect(rp(insert({}, { details: { queries: [{ label: 'sandbox records', soql: 'SELECT Id FROM Gift__c' }] } })))
      .toContain('Leave out details.queries "sandbox records": only a filter has a sandbox query.');
  });
  test('file_sha256 in any other shape is refused, with the fix named', () => {
    for (const bad of [SHA.toUpperCase(), SHA.slice(1), `${SHA}0`, `${SHA.slice(1)}g`, ` ${SHA.slice(1)}`, 42, null]) {
      expect(rp(insert({ file_sha256: bad }))).toEqual([`Fix operation.file_sha256: ${SHA_FIX}.`]);
    }
    // An Id-list insert may send the hash; its shape is checked all the same, and a hash with no file is refused.
    expect(rp(insert({ file_sha256: 'abc' }, { selected_by: { kind: 'ids', text: '12 rows' }, details: precheck().details }))).toEqual([`Fix operation.file_sha256: ${SHA_FIX}.`]);
    expect(rp(precheck({ operation: { ...precheck().operation, file_sha256: SHA } }))).toEqual(['Leave operation.file_sha256 out, or add operation.file: the hash is the file\'s.']);
  });
  test('each multi step with a file carries its own hash', () => {
    expect(rp(multi([{ object: 'A', kind: 'insert', count: 1, file: 'a.csv', file_sha256: SHA }, { object: 'B', kind: 'insert', count: 1 }])).filter((p) => /file/.test(p))).toEqual([]);
    expect(rp(multi([{ object: 'A', kind: 'insert', count: 1, file: 'a.csv' }, { object: 'B', kind: 'update', count: 1 }])))
      .toContain(`Add operation.steps[0].file_sha256: ${SHA_FIX}.`);
    expect(rp(multi([{ object: 'A', kind: 'insert', count: 1 }, { object: 'B', kind: 'insert', count: 1, file: 'b.csv', file_sha256: 'B'.repeat(64) }])))
      .toContain(`Fix operation.steps[1].file_sha256: ${SHA_FIX}.`);
    expect(rp(multi([{ object: 'A', kind: 'insert', count: 2, file_sha256: SHA }])))
      .toContain('Leave operation.steps[0].file_sha256 out, or add operation.steps[0].file: the hash is the file\'s.');
    expect(rp(multi([{ object: 'A', kind: 'insert', count: 2, file: ' ' }]))).toContain('Fix operation.steps[0].file: the file of rows on the PC, or leave it out.');
  });
  test('the page says a file selection in plain words, not as a records query', () => {
    expect(selectedByText(insert())).toBe('The 12 rows in gifts-to-create.csv, from the import log diagnosis read. The rows come from gifts-to-create.csv, a file of rows on your PC, not from a query of records.');
    expect(selectedByText(insert({ kind: 'multi', file: undefined }))).toMatch(/The rows come from a file of rows on your PC, not from a query of records\.$/);
    expect(selectedByText(precheck())).toBe('45 Ids listed by diagnosis');
  });
});

describe('s37b (O30): a multi selected by files on its steps; write_steps only where the page writes', () => {
  const SHA = 'a'.repeat(40) + '0123456789abcdef01234567';
  const step = (object, file) => ({ object, kind: 'insert', count: 3, label_plural: `${object}s`, file, file_sha256: SHA, match_field: 'Ext_Key__c' });
  const STEPS3 = [step('Account', 'accounts.csv'), step('Contact', 'contacts.csv'), step('Gift__c', 'gifts.csv')];
  const sel = { kind: 'file', text: 'The 9 rows in the three files diagnosis built.' };
  const total = (opSteps) => opSteps.reduce((a, s) => a + s.count, 0);
  const multiOver = (opSteps = STEPS3) => ({ operation: { kind: 'multi', steps: opSteps }, selected_by: sel, details: {}, counts: { expected: total(opSteps), total: total(opSteps) } });
  const writeSteps = (opSteps) => opSteps.map((s) => ({ code: 'write_step', object: s.object, kind: s.kind, count: s.count }));
  const asDataop = (opSteps = STEPS3) => dataop({ ...multiOver(opSteps), steps: dataop().steps.flatMap((s) => (s.code === 'write' ? writeSteps(opSteps) : [s])) });
  test("data runs' request passes as a pre-check and as a data operation, with no operation.file or its hash", () => {
    expect(rp(precheck(multiOver()))).toEqual([]);
    expect(rp(asDataop())).toEqual([]);
  });
  test('a data operation still has its write_steps matched, and is refused with none', () => {
    const wrong = asDataop();
    wrong.steps = wrong.steps.filter((s) => !(s.code === 'write_step' && s.object === 'Contact'));
    expect(rp(wrong)).toContain('Fix steps: each write_step must match operation.steps, in order (object, kind and count).');
    expect(rp({ ...asDataop(), steps: dataop().steps })).toContain('Fix steps: each write_step must match operation.steps, in order (object, kind and count).');
  });
  test('each step with a file is checked; a multi with no file on any step is refused, with the fix', () => {
    expect(rp(precheck(multiOver([{ ...STEPS3[0], file_sha256: 'ABC' }, STEPS3[1]])))).toEqual([
      "Fix operation.steps[0].file_sha256: 64 lower-case hex characters (0-9 and a-f), the file's SHA-256 (Get-FileHash's, lower-cased).",
    ]);
    const noFiles = STEPS3.map(({ file, file_sha256, ...s }) => s);
    expect(rp(precheck(multiOver(noFiles)))).toEqual(['Add a file to operation.steps: a multi selected by a file of rows names, on each step, its file and file_sha256.']);
    expect(rp(precheck(multiOver([{ ...STEPS3[0], match_field: ' ' }, STEPS3[1]])))).toEqual(['Fix operation.steps[0].match_field: text, or leave it out.']);
    expect(rp(precheck(multiOver([STEPS3[0], { ...STEPS3[1], label_plural: 3 }])))).toEqual(['Fix operation.steps[1].label_plural: text, or leave it out.']);
  });
  test('a multi carries no file on the operation; a nested multi step gets one message', () => {
    const leave = 'Leave operation.file and operation.file_sha256 out of a multi: each step names its own file and file_sha256.';
    expect(rp(precheck({ ...multiOver(), operation: { kind: 'multi', file_sha256: SHA, steps: STEPS3 } }))).toEqual([leave]);
    expect(rp(precheck({ ...multiOver(), operation: { kind: 'multi', file: 'rows.csv', steps: STEPS3 } }))).toEqual([leave]);
    const nested = rp(precheck(multiOver([STEPS3[0], { ...STEPS3[1], kind: 'multi' }])));
    expect(nested).toEqual(['Fix operation.steps: each needs an object and an operation (update, insert, upsert or delete).']);
  });
  test('under kind file a multi step inserts only, for now', () => {
    expect(rp(precheck(multiOver([STEPS3[0], { ...STEPS3[1], kind: 'update' }]))))
      .toEqual(['Fix operation.steps[1].kind: across several objects each step is an insert, for now; an update step needs its own request.']);
    expect(rp(precheck(multiOver([STEPS3[0], { ...STEPS3[1], kind: 'delete' }])))).toContain('Fix operation.steps[1].kind: across several objects each step is an insert, for now; a delete step needs its own request.');
  });
  test('s39 (O30 as closed at s13b): on any multi, by ids or by file, every step is an insert', () => {
    const byIds = { kind: 'multi', steps: [{ object: 'Account', kind: 'insert', count: 3 }, { object: 'Gift__c', kind: 'upsert', count: 2 }] };
    expect(rp(precheck({ operation: byIds, counts: { expected: 5, total: 5 } })))
      .toEqual(['Fix operation.steps[1].kind: across several objects each step is an insert, for now; an upsert step needs its own request.']);
  });
  test('s39 (O28): a multi insert step from a file names its match_field', () => {
    const { match_field: _m, ...noMatch } = STEPS3[1];
    expect(rp(precheck(multiOver([STEPS3[0], noMatch, STEPS3[2]]))))
      .toEqual(['Add operation.steps[1].match_field: the field each row of contacts.csv is matched by; an insert needs one.']);
    // A step with no file (selected by ids) needs none.
    const ids = { kind: 'multi', steps: [{ object: 'Account', kind: 'insert', count: 3 }, { object: 'Contact', kind: 'insert', count: 2 }] };
    expect(rp(precheck({ operation: ids, counts: { expected: 5, total: 5 } }))).toEqual([]);
  });
  test('s39 (O6): a reference column names an earlier step, by its number', () => {
    const refs = (r1, r2) => [STEPS3[0], { ...STEPS3[1], refs: r1 }, { ...STEPS3[2], refs: r2 }];
    expect(rp(precheck(multiOver(refs(['AccountId@1'], ['AccountId@1', 'Contact__c@2']))))).toEqual([]);
    expect(rp(precheck(multiOver(refs(['AccountId@2'], undefined))))).toEqual([
      'Fix operation.steps[1].refs[0]: "<Field>@<step>" with an earlier step\'s number, step 1; step 2 can\'t link to itself or a later step.',
    ]);
    expect(rp(precheck(multiOver(refs(undefined, ['Contact__c@3', 'AccountId', '@1', 'Account Id@1', 5]))))).toEqual(
      [0, 1, 2, 3, 4].map((j) => `Fix operation.steps[2].refs[${j}]: "<Field>@<step>" with an earlier step's number, 1 to 2; step 3 can't link to itself or a later step.`));
    expect(rp(precheck(multiOver(refs(undefined, ['AccountId@1', 'AccountId@2'])))))
      .toEqual(['Fix operation.steps[2].refs: each field links to one step only; a field is named twice.']);
    expect(rp(precheck(multiOver(refs('AccountId@1', undefined)))))
      .toEqual(['Fix operation.steps[1].refs: a list of reference columns "<Field>@<step>", or leave it out.']);
    expect(rp(precheck(multiOver([{ ...STEPS3[0], refs: ['X@1'] }, STEPS3[1]]))))
      .toEqual(['Leave operation.steps[0].refs out: the first step has no earlier step to link to.']);
  });
  test('s39 (O6, O7): the page says what each step links to, and asks for its count before a paused step', () => {
    const opSteps = [STEPS3[0], { ...STEPS3[1], refs: ['AccountId@1'] }, { ...STEPS3[2], refs: ['AccountId@1', 'Contact__c@2'], pause_before: true }];
    const r = dataop({ ...multiOver(opSteps), steps: dataop().steps.flatMap((s) => (s.code === 'write'
      ? opSteps.map((x) => ({ code: 'write_step', object: x.object, kind: x.kind, count: x.count, label_plural: x.label_plural, ...(x.pause_before ? { pause_before: true } : {}) }))
      : [s])) });
    expect(rp(r)).toEqual([]);
    // The write_step and its operation step carry the pause together, and only as true.
    const noPause = { ...r, steps: r.steps.map((s) => (s.code === 'write_step' ? (({ pause_before: _p, ...x }) => x)(s) : s)) };
    expect(rp(noPause)).toEqual(['Fix steps: a write_step has pause_before exactly when its operation.steps entry does.']);
    expect(rp(precheck(multiOver([STEPS3[0], { ...STEPS3[1], pause_before: 'yes' }])))).toEqual(['Fix operation.steps[1].pause_before: true, or leave it out.']);
  });
  test("the page names each step's file", () => {
    expect(selectedByText(precheck(multiOver()))).toBe('The 9 rows in the three files diagnosis built. The rows come from accounts.csv, contacts.csv and gifts.csv, files of rows on your PC, not from a query of records.');
    expect(selectedByText(precheck(multiOver([STEPS3[0], { object: 'Contact', kind: 'insert', count: 3 }])))).toMatch(/come from accounts\.csv, a file of rows on your PC/);
  });
});

describe("s38 (O25, O26): a delete's and an undelete's pre-check, result.reads and undo.cannot_undo", () => {
  const CU = ['The 3 blanked links stay blank after a restore.'];
  const TAIL = ['list_automation', 'save_backup', 'create_test', 'rehearse_operation', 'rehearse_undo', 'delete_test'];
  // s50: the module's order; s48d: no rehearse_undo.
  const DEL_CODES = ['count_listed', 'login_can_delete', 'list_automation', 'save_backup', 'count_children', 'check_blanked_links', 'check_blocking_links',
    'create_test', 'rehearse_operation', 'delete_test'];
  const del = (over = {}) => precheck({ operation: { kind: 'delete', object: 'Gift', object_label: 'Gift' }, undo: { cannot_undo: CU },
    steps: DEL_CODES.map((code) => ({ code })), ...over });
  // s51 (6.pg2c): an undelete's pre-check, as it was before the restores went.
  const undel = (over = {}) => precheck({ operation: { kind: 'undelete', object: 'Gift', object_label: 'Gift' },
    steps: ['check_in_bin', 'check_parents_exist', 'check_unique_unused', 'login_can_change', ...TAIL].map((code) => ({ code })), ...over });
  test('a whole delete pre-check has no problems; an undelete is no longer offered', () => {
    expect(rp(del())).toEqual([]);
    // Alone: no step fix that couldn't help (cold review).
    expect(rp(undel())).toEqual([NO_UNDELETE]);
    expect(rp(dataop({ page: 'undo', operation: { kind: 'delete', object: 'Gift' }, undo_of: { run_tag: 'x', deadline: '2026-12-01T00:00:00Z' } }))).toEqual([NO_DELETE_UNDO]);
    // A delete data operation must say backup_only, even when it leaves the level out.
    expect(rp(dataop({ operation: { kind: 'delete', object: 'Gift__c' }, undo: { cannot_undo: ['x.'] } })))
      .toEqual(["Fix undo.level: a delete's undo is backup_only: a restore is done by hand in the Salesforce Recycle Bin, from the backup on your PC."]);
  });
  test('each list its own codes; a delete checks login_can_delete, not login_can_change', () => {
    expect(rp(del({ steps: ['count_listed', 'login_can_change', 'list_automation', 'save_backup', 'create_test', 'rehearse_operation', 'delete_test'].map((code) => ({ code })) }))).toEqual([
      "Add the delete's pre-check steps: count_children, check_blanked_links, check_blocking_links and login_can_delete.",
      "Fix steps: a delete's pre-check checks login_can_delete, not login_can_change.",
    ]);
  });
  test("a delete's codes only on a delete, and none of them off the pre-check; the dropped codes on none", () => {
    expect(rp(precheck({ steps: [...precheck().steps, { code: 'count_children' }] }))).toContain("Fix steps[8]: count_children is for a delete's pre-check only.");
    expect(rp(del({ steps: [...del().steps, { code: 'check_in_bin' }] }))).toContain('Fix steps[10]: the module no longer runs check_in_bin; leave it out.');
    expect(rp(dataop({ steps: [{ code: 'login_can_delete' }] }))).toContain("Fix steps[0]: login_can_delete doesn't belong on a dataop page.");
  });
  test('a correction reruns them with the count or the login check, in the module\'s order', () => {
    const changed = { edit_kind: 'records', reason: 'Diagnosis found two more.', items: [{ what: 'counts', old: '8', new: '10' }] };
    const corr = del({ page: 'correction', changed, steps: ['count_listed', 'save_backup', 'count_children', 'check_blanked_links', 'check_blocking_links'].map((code) => ({ code })) });
    expect(rp(corr)).toEqual([]);
    expect(rp({ ...corr, steps: [{ code: 'login_can_delete' }] })).toContain("Fix steps[0]: a records edit doesn't run login_can_delete again.");
    expect(rp({ ...corr, steps: ['count_listed', 'count_children', 'save_backup'].map((code) => ({ code })) })[0]).toMatch(/^Fix steps: the module runs a delete's pre-check in this order/);
  });
  test('s51b (data runs\' correction.mjs and s48f2): a delete\'s correction lists, as the module runs them', () => {
    const d = (sk, keep = false) => ({ operation: { kind: 'delete', object: 'Gift' }, selected_by: { kind: sk, text: 'x' }, ...(keep ? { keep_test_records: true } : {}) });
    const KNOCK = ['count_children', 'check_blanked_links', 'check_blocking_links'];
    expect(rerunSteps('records', d('ids'))).toEqual(['count_listed', 'save_backup', ...KNOCK]);
    expect(rerunSteps('records_filter', d('filter'))).toEqual(['count_filter', 'save_backup', ...KNOCK, 'create_test', 'rehearse_operation', 'delete_test']);
    expect(rerunSteps('records_filter', d('filter', true))).toEqual(['count_filter', 'save_backup', ...KNOCK, 'create_test', 'rehearse_operation', 'keep_test']);
    expect(rerunSteps('wording', d('ids'))).toEqual([]);
    // An update's lists are unchanged.
    expect(rerunSteps('records', { operation: { kind: 'update' }, selected_by: { kind: 'ids' } })).toEqual(['count_listed', 'count_filter', 'save_backup']);
    // Each list is a whole correction pages accepts.
    const changed = (edit_kind) => ({ edit_kind, reason: 'r', items: [{ what: 'w', old: 'a', new: 'b' }] });
    for (const [kind, sk, keep] of [['records', 'ids', false], ['records_filter', 'filter', false], ['records_filter', 'filter', true]]) {
      const base = del({ selected_by: { kind: sk, text: 'x' }, ...(sk === 'filter' ? { details: { queries: [{ label: 'records', soql: 'SELECT Id FROM Gift WHERE Amount > 0' }] } } : {}),
        ...(keep ? { keep_test_records: true } : {}) });
      expect(rp({ ...base, page: 'correction', changed: changed(kind), steps: rerunSteps(kind, base).map((code) => ({ code })) })).toEqual([]);
    }
  });
  test('s51c (data runs\' s48h): a field edit on a delete is refused alone; an update\'s field edit still works', () => {
    const changed = { edit_kind: 'field', reason: 'r', items: [{ what: 'w', old: 'a', new: 'b' }] };
    const steps = ['login_can_change', 'save_backup', 'create_test', 'rehearse_operation', 'delete_test'].map((code) => ({ code }));
    expect(rp(del({ page: 'correction', changed, steps }))).toEqual([NO_DELETE_FIELD_EDIT]);
    expect(rp({ ...dataop({ operation: { kind: 'delete', object: 'Gift' }, undo: { level: 'backup_only', cannot_undo: CU } }), changed })).toEqual([NO_DELETE_FIELD_EDIT]);
    expect(NO_DELETE_FIELD_EDIT).toBe("A field edit doesn't apply to a delete: a delete changes no fields, so there is nothing to correct. No link was issued.");
    const update = precheck({ page: 'correction', changed, steps: rerunSteps('field').map((code) => ({ code })) });
    expect(rp(update)).toEqual([]);
    // Other edit kinds on a delete are unchanged.
    expect(rp(del({ page: 'correction', changed: { ...changed, edit_kind: 'records' }, steps: rerunSteps('records', del()).map((code) => ({ code })) }))).toEqual([]);
  });
  test('the module\'s whole pre-check for the operation is its own codes', () => {
    expect(precheckCodes(del())).toEqual(del().steps.map((s) => s.code));
    expect(precheckCodes(precheck())).toEqual(precheck().steps.map((s) => s.code));
  });
  test('undo.cannot_undo: sentences, at least one on a delete, only where an undo is described', () => {
    const need = "Add undo.cannot_undo: at least one sentence in diagnosis's words saying what the undo can't put back; a delete always has some.";
    expect(rp(del({ undo: undefined }))).toEqual([need]);
    expect(rp(dataop({ operation: { kind: 'delete', object: 'Gift' }, undo: { level: 'standard', deadline: '12 December 2026' } }))).toContain(need);
    const fix = "Fix undo.cannot_undo: one or more sentences in diagnosis's words, each what the undo can't put back, or leave it out.";
    for (const bad of ['one sentence', [' '], [1], null]) expect(rp(del({ undo: { cannot_undo: bad } }))).toEqual([fix]);
    // s39: an empty list is refused on any operation, as 260's correct refuses it.
    expect(rp(del({ undo: { cannot_undo: [] } }))).toEqual([fix]);
    expect(rp(precheck({ undo: { cannot_undo: [] } }))).toEqual([fix]);
    expect(rp(precheck({ undo: { cannot_undo: ['The old values of a formula field are not kept.'] } }))).toEqual([]);
    expect(rp(dataop({ page: 'undo', undo_of: { run_tag: 'x-s1-ab12' }, undo: { level: 'standard', cannot_undo: CU } }))).toContain(
      "Leave undo.cannot_undo out: only a pre-check, a data operation or a correction says what its undo can't put back.");
    expect(cannotUndoLines(del())).toEqual(CU);
    expect(cannotUndoLines(del({ undo: { cannot_undo: [' '] } }))).toEqual([]);
    expect(cannotUndoLines({ ...del(), page: 'check' })).toEqual([]);
  });
  test('result.reads: its shape by the operation, and what is refused', () => {
    const T = '2026-12-12T09:30:00Z';
    const k = { children: 11, links_blanked: 3, links_blocking: 0 };
    expect(readsProblem({ knock_on_counts: k, undo_until: T }, 'delete')).toBeNull();
    // s51 (6.pg2c): no undelete, so no days_left anywhere.
    expect(readsProblem({ days_left: 9 }, 'undelete')).toMatch(/^reads come only from a delete's or an upsert's pre-check/);
    expect(readsProblem({ days_left: 9 }, 'update')).toMatch(/^reads come only from a delete's or an upsert's pre-check/);
    expect(readsProblem({ blank_fields: { Phone: 2 } }, 'insert')).toMatch(/^reads come only from/);
    expect(readsProblem([], 'delete')).toMatch(/^reads must be an object/);
    expect(readsProblem({ knock_on_counts: k, undo_until: T, days_left: 3 }, 'delete')).toBe('reads on a delete has knock_on_counts and undo_until only; leave out days_left.');
    expect(readsProblem({ knock_on_counts: k }, 'delete')).toBe('reads on a delete needs undo_until.');
    for (const bad of [{ ...k, links_blocking: -1 }, { children: 1, links_blanked: 1 }, { ...k, extra: 1 }, { ...k, children: 1.5 }, [1, 2, 3]]) {
      expect(readsProblem({ knock_on_counts: bad, undo_until: T }, 'delete')).toMatch(/^reads\.knock_on_counts must be exactly/);
    }
    for (const bad of ['2026-12-12', '12 December 2026', '2026-12-12T09:30:00', '2026-13-45T99:99:00Z', '2026-02-30T09:30:00Z', 5]) {
      expect(readsProblem({ knock_on_counts: k, undo_until: bad }, 'delete')).toMatch(/^reads\.undo_until must be an ISO date and time/);
    }
  });
  test('s49 (6.pg2a, Q6): an upsert pre-check reads exactly {blank_fields: {field: n}}, n 1 or more', () => {
    expect(readsProblem({ blank_fields: { Phone: 2, Email: 1, Ext_Key__c: 40 } }, 'upsert')).toBeNull();
    expect(readsProblem({ blank_fields: {} }, 'upsert')).toBeNull();
    expect(readsProblem({}, 'upsert')).toBe('reads on an upsert needs blank_fields.');
    expect(readsProblem({ blank_fields: { Phone: 2 }, days_left: 3 }, 'upsert')).toBe('reads on an upsert has blank_fields only; leave out days_left.');
    expect(readsProblem({ knock_on_counts: { children: 0, links_blanked: 0, links_blocking: 0 }, undo_until: '2026-12-12T09:30:00Z' }, 'upsert'))
      .toBe('reads on an upsert has blank_fields only; leave out knock_on_counts, undo_until.');
    expect(readsProblem([{ Phone: 2 }], 'upsert')).toMatch(/^reads must be an object/);
    const many = Object.fromEntries(Array.from({ length: 801 }, (_, i) => [`F${i}__c`, 1]));
    for (const bad of [{ Phone: 0 }, { Phone: -1 }, { Phone: 1.5 }, { Phone: 1e20 }, { Phone: '2' }, { Phone: null }, { '1Phone': 2 }, { 'Ph one': 2 }, { 'a.b': 1 },
      { ['x'.repeat(81)]: 1 }, [['Phone', 2]], 'Phone', null, many]) {
      expect(readsProblem({ blank_fields: bad }, 'upsert')).toMatch(/^reads\.blank_fields must be \{field: count\}/);
    }
    // The page doesn't draw them: they reach it through manifest.counts (6.pg2b).
    expect(readsView({ page: 'precheck', operation: { kind: 'upsert' } }, { reads: { blank_fields: { Phone: 2 } } })).toBeNull();
  });
  test('the page shows the reads in plain words, only when whole, only on a pre-check', () => {
    const T = '2026-12-12T09:30:00Z';
    const run = { reads: { knock_on_counts: { children: 1, links_blanked: 0, links_blocking: 2 }, undo_until: T } };
    expect(readsView(del(), run)).toEqual({ knock_on: ['1 child record would be deleted with them.', '0 links on other records would be left blank.',
      '2 links on other records would stop the delete.'], undo_until: T });
    expect(readsView(undel(), { reads: { days_left: 1 } })).toBeNull();
    expect(readsView({ ...del(), page: 'dataop' }, run)).toBeNull();
    expect(readsView(del(), {})).toBeNull();
  });
});

describe("s39 (data runs' w24): the undo page's \"What changes\", by the kind of run it undoes", () => {
  const undo = (op, counts = { expected: 12, undo_up_to: 12 }) => dataop({
    page: 'undo', operation: op, counts, undo: undefined, undo_of: { run_tag: 'demo_gifts-x1y-s5-cd34' },
    steps: ['skip_edited', 'login_can_write', 'automation_unchanged', 'type_count', 'write', 'read_back', 'save_results'].map((code) => ({ code })),
  });
  test('an update: puts back from the backup, as before', () => {
    expect(whatChanges(undo(dataop().operation))).toBe('Puts back up to 12 records of Gift from the backup of run demo_gifts-x1y-s5-cd34.');
  });
  test('an insert: deletes what the run created, by the Ids it saved', () => {
    const r = undo({ kind: 'insert', object: 'Gift', file: 'g.csv', match_field: 'Ref__c' });
    expect(rp(r)).toEqual([]);
    expect(whatChanges(r)).toBe('Deletes up to 12 records of Gift that run demo_gifts-x1y-s5-cd34 created, by the Ids it saved.');
  });
  test('an upsert: puts back the updated and deletes the created, and needs both counts', () => {
    const op = { kind: 'upsert', object: 'Gift', file: 'g.csv', external_id: 'Ref__c' };
    const r = undo(op, { expected: 45, undo_up_to: 45, update: 30, create: 15 });
    expect(rp(r)).toEqual([]);
    expect(whatChanges(r)).toBe('Puts back up to 30 updated Gift records from the backup of run demo_gifts-x1y-s5-cd34, and deletes up to 15 it created.');
    const need = "Add counts.update and counts.create on an upsert's undo: the records the run updated, which the undo puts back from the backup, and those it created, which it deletes. Without both the page can't say what it undoes.";
    expect(rp(undo(op, { expected: 45, undo_up_to: 45, update: 30 }))).toEqual([need]);
    expect(rp(undo(op, { expected: 45, undo_up_to: 45, create: 15 }))).toEqual([need]);
    // s45 (data runs' w27 shape): only counts.expected and undo_up_to is refused too.
    expect(rp(undo(op, { expected: 5, undo_up_to: 5 }))).toEqual([need]);
    // After a stopped run each is still an upper bound, so they may add up to more than undo_up_to (cold review).
    expect(rp(undo(op, { expected: 45, undo_up_to: 20, update: 30, create: 15 }))).toEqual([]);
  });
  test('s51 (6.pg2c): a delete has no undo page, and an undelete none at all: each refused in its own words', () => {
    const d = undo({ kind: 'delete', object: 'Gift' });
    expect(rp(d)).toEqual([NO_DELETE_UNDO]);
    expect(whatChanges(d)).toBe(NO_LONGER_OFFERED);
    expect(rp(undo({ kind: 'undelete', object: 'Gift' }))).toEqual([NO_UNDELETE]);
  });
  test('a multi has no undo page: refused, with the reason', () => {
    const r = undo({ kind: 'multi', steps: [{ object: 'Account', kind: 'insert', count: 5 }, { object: 'Contact', kind: 'insert', count: 7 }] }, { expected: 12, total: 12, undo_up_to: 12 });
    expect(rp(r)).toContain('Fix page: a run across several objects has no undo page. Its undo is backup only: the Ids of everything created are saved on your PC. No link was issued.');
  });
});

describe('s40 (O31 to O40): a logic run, by a temporary batch class', () => {
  const NOW = Date.parse('2026-11-28T12:00:00Z');
  const built = (name) => SCENARIOS[name].build(NOW);
  const pre = () => built('pretend-precheck-logic').request;
  const op = (input = 'ids') => built(input === 'ids' ? 'pretend-dataop-logic-ids' : 'pretend-dataop-logic-search').request;
  const rem = () => built('pretend-remove-temp-code').request;
  const remFile = () => built('pretend-remove-temp-code-file-only').request;
  const texts = (r) => Object.fromEntries(groupedSteps(r).flatMap((g) => g.steps).map((s) => [s.code, s.text]));

  test('the scenarios are whole requests', () => {
    for (const r of [pre(), op('ids'), op('search'), rem()]) expect(rp(r)).toEqual([]);
  });
  test('O31: what changes, in the agreed words', () => {
    expect(whatChanges(op())).toBe('Sets Stage__c and Closed_Reason__c on up to 1,240 records of Gift (Gift__c) by the reviewed class GiftStageFixBatch.');
  });
  test('O31: a filter only; ids or file refused', () => {
    expect(rp({ ...pre(), selected_by: { kind: 'ids', text: 'x' } }))
      .toContain('Fix selected_by.kind: a logic run selects by a filter only, never by ids; the class runs on what the filter matches.');
    expect(rp({ ...pre(), selected_by: { kind: 'file', text: 'x' } }))
      .toContain('Fix selected_by.kind: a logic run selects by a filter only, never by file; the class runs on what the filter matches.');
  });
  test('O31: fields and class are checked, and an update\'s field is left out', () => {
    const r = pre();
    expect(rp({ ...r, operation: { ...r.operation, fields: [] } })).toContain('Add operation.fields: the fields the class writes, one or more API names.');
    expect(rp({ ...r, operation: { ...r.operation, field: 'Stage__c' } })).toContain('Leave operation.field out of a logic run: the class does the write, on operation.fields.');
    expect(rp({ ...r, operation: { ...r.operation, class: { ...r.operation.class, commit: 'XYZ' } } }))
      .toContain('Fix operation.class.commit: the reviewed commit hash, 7 to 40 lower-case hex characters.');
    expect(rp({ ...r, operation: { ...r.operation, class: { ...r.operation.class, files: ['/abs/x.cls'] } } }).join(' ')).toMatch(/operation\.class\.files/);
    expect(rp({ ...r, operation: { ...r.operation, class: undefined } })[0]).toMatch(/^Add operation\.class/);
  });
  test('O32: code_review names the class\'s commit; a mismatch, or none on the data operation, is refused', () => {
    const r = op();
    expect(rp({ ...r, code_review: { ...r.code_review, commit: '8b1e07d4c2a95f36' } }))
      .toContain('Fix code_review.commit: it is 8b1e07d, but operation.class.commit is 4f9c2ab; the run deploys only the reviewed commit. No link was issued.');
    const { code_review: _c, ...none } = r;
    expect(rp(none).join(' ')).toMatch(/Add code_review/);
    // On a pre-check it may be left out.
    expect(pre().code_review).toBeUndefined();
    expect(rp({ ...op(), page: 'precheck', code_review: { review_id: 'x', commit: 'abc1234' } }).join(' ')).toMatch(/Add code_review/);
    // Never on any other run.
    expect(rp({ ...SCENARIOS['dataop-update'].build(NOW).request, code_review: r.code_review })).toContain('Leave code_review out: only a logic run has it.');
  });
  test('O33: the pre-check codes, in order; no rehearse_undo', () => {
    expect(pre().steps.map((s) => s.code)).toEqual(LOGIC_PRECHECK_STEPS);
    const swapped = [...LOGIC_PRECHECK_STEPS]; [swapped[4], swapped[5]] = [swapped[5], swapped[4]];
    expect(rp({ ...pre(), steps: swapped.map((code) => ({ code })) }).join(' ')).toMatch(/a logic run's pre-check is count_filter/);
    const withUndo = [...LOGIC_PRECHECK_STEPS.slice(0, -1), 'rehearse_undo', 'delete_test'];
    expect(rp({ ...pre(), steps: withUndo.map((code) => ({ code })) })).toContain('Fix steps[11]: a logic run has no rehearse_undo; its rehearsal ends with rehearse_remove.');
    // Logic codes on any other run are refused.
    const upd = SCENARIOS['precheck-ids'].build(NOW).request;
    expect(rp({ ...upd, steps: [...upd.steps, { code: 'rehearse_remove' }] })).toContain('Fix steps[8]: rehearse_remove is for a logic run only.');
  });
  test('O33, O38: the data operation codes; upload_ids straight after type_count, count_search only on search', () => {
    expect(logicDataopSteps('ids')).toEqual(['still_match_backup', 'login_can_write', 'automation_unchanged', 'validate_class', 'deploy_class', 'confirm_reviewed_code',
      'type_count', 'upload_ids', 'write', 'read_back', 'remove_class', 'delete_id_file', 'save_results']);
    expect(logicDataopSteps('search')).toEqual(['still_match_backup', 'login_can_write', 'automation_unchanged', 'validate_class', 'deploy_class', 'confirm_reviewed_code',
      'type_count', 'count_search', 'write', 'read_back', 'remove_class', 'save_results']);
    expect(rp({ ...op('ids'), steps: logicDataopSteps('search').map((code) => ({ code })) }).join(' ')).toMatch(/with ids input is .*upload_ids/);
  });
  test('O33: every step on a logic page is in its group, with a pill (s50: the words are the module\'s)', () => {
    // s40b: the Id file has its own step, on ids input only.
    expect(Object.keys(texts(op('ids')))).toContain('delete_id_file');
    expect(texts(op('search')).delete_id_file).toBeUndefined();
    // Every step on a logic page is in its group, with a pill.
    expect(groupedSteps(pre()).map((g) => g.group)).toEqual(['Production pre-check', 'Sandbox rehearsal']);
    expect(groupedSteps(op()).map((g) => g.steps.length)).toEqual([6, 3, 4]);
  });
  test('O34: the prediction, at the rehearsal and at the read-back; a malformed one refused', () => {
    expect(predictedView(pre()).records[0]).toEqual({ label: 'TEST gift 1, paid in full', fields: [
      { name: 'Stage__c', before: 'Pledged', after: 'Received' }, { name: 'Closed_Reason__c', before: '(empty)', after: 'Paid in full' }] });
    expect(predictedView(op()).counts).toBe('Predicted counts: 1,240 before the run, 1,240 at the goal after it, 310 knock-on changes.');
    expect(predictedView({ ...op(), steps: op().steps.filter((s) => s.code !== 'read_back') })).toBeNull();
    const r = pre();
    expect(rp({ ...r, predicted: { ...r.predicted, test_records: [{ label: 'x', before: { Name: 'a' }, after: { Name: 'b' } }] } }).join(' ')).toMatch(/naming only operation\.fields/);
    expect(rp({ ...r, predicted: { ...r.predicted, counts: { before: 1, goal: -1, knock_on: 0 } } })).toContain('Fix predicted.counts: {before, goal, knock_on}, each a whole number, 0 or more.');
    const { predicted: _p, ...none } = r;
    expect(rp(none)).toContain('Add predicted: {test_records, counts}, what the rehearsal and the read-back compare with.');
  });
  test('O35, O40: temp_code; its line; a reason from the request; the removal test', () => {
    expect(tempCodeLine(op())).toBe('Temporary class GiftStageFixBatch: removed after the run.');
    expect(tempCodeLine({ ...op(), temp_code: { delete_after: false, from: 'request', reason: 'the client reruns it next month', removal_test: 'GiftTriggerHandlerTest' } }))
      .toBe('Temporary class GiftStageFixBatch: kept after the run (the client reruns it next month).');
    expect(tempCodeLine({ ...op(), temp_code: { delete_after: false, from: 'client', removal_test: 'GiftTriggerHandlerTest' } }))
      .toBe("Temporary class GiftStageFixBatch: kept after the run (the client's setting).");
    expect(rp({ ...op(), temp_code: { delete_after: false, from: 'request', removal_test: 'GiftTriggerHandlerTest' } }))
      .toContain('Add temp_code.reason: why this request sets its own, in words.');
    expect(rp({ ...op(), temp_code: { ...op().temp_code, removal_test: 'GiftStageFixBatchTest' } }))
      .toContain("Fix temp_code.removal_test: another production test class, not the class's own test_class, which the removal deletes.");
    expect(rp({ ...op(), temp_code: { delete_after: true, from: 'client' } }))
      .toContain('Add temp_code.removal_test: an existing production test class that the removal is validated with.');
  });
  test('O36: the kept class, in the status line, and the outcome\'s job and input', () => {
    const s = built('pretend-logic-stopped');
    expect(classKeptLine(s.request, s.outcome)).toBe('temporary class GiftStageFixBatch kept: the batch job stopped at batch 3 of 7 on a row error; it still needs removing, by its own run (validated with GiftTriggerHandlerTest, then quick-deployed).');
    // s40b: the stop came before delete_id_file, so the left-file line shows too.
    expect(idFileLeftLine(s.request, s.outcome)).toBe('the Id file dataop-ids:GiftStageFixBatch:demo_gift_campaign-x1y-s4-ab12 was left in production; it still needs deleting, by its own run.');
    const left = built('pretend-logic-id-file-left');
    expect(idFileLeftLine(left.request, left.outcome)).toMatch(/^the Id file dataop-ids:GiftStageFixBatch:/);
    expect(classKeptLine(left.request, left.outcome)).toBeNull();
    expect(idFileLeftLine(left.request, { ...left.outcome, id_file: 'deleted' })).toBeNull();
    expect(outcomeView(left.outcome).id_file).toBe('left');
    expect(classKeptLine(s.request, { ...s.outcome, class_kept: { name: 'X' } })).toBeNull();
    expect(classKeptLine(SCENARIOS['dataop-update'].build(NOW).request, s.outcome)).toBeNull();
    const v = outcomeView(s.outcome);
    expect(v.job).toEqual({ batches_done: 2, batches: 7, errors: 1 });
    expect(v.input).toBe('ids');
    expect(outcomeView({ job: { batches_done: 8, batches: 7, errors: 0 } })).toBeNull();
  });
  test('O37: backup only, at least one cannot_undo, and no undo page', () => {
    expect(rp({ ...op(), undo: { ...op().undo, level: 'standard' } })).toContain('Fix undo.level: backup_only; a logic run is undone from the backup on your PC.');
    expect(rp({ ...op(), undo: { level: 'backup_only' } }).join(' ')).toMatch(/a logic run always has some/);
    const { undo: _u, ...u } = op();
    expect(rp({ ...u, page: 'undo', undo_of: { run_tag: 'x' }, steps: [{ code: 'write' }] }))
      .toContain('Fix page: a logic run has no undo page. Its undo is backup only: the backup on your PC, put back as a new request. No link was issued.');
  });
  test('O37: a code correction reruns the sandbox tests, the six rehearsal steps and the code review; a value edit is refused', () => {
    expect(rerunSteps('code', pre())).toEqual(['confirm_sandbox_code', 'run_sandbox_tests', ...LOGIC_PRECHECK_STEPS.slice(-6)]);
    const fix = { ...pre(), page: 'correction', version: 2, steps: rerunSteps('code', pre()).map((code) => ({ code })),
      changed: { edit_kind: 'code', from_version: 1, reason: 'The batch skipped gifts with a trailing space.', items: [{ what: 'Code', old: 'a', new: 'b' }] } };
    expect(rp(fix)).toEqual([]);
    expect(rp({ ...fix, steps: [...fix.steps, { code: 'save_backup' }] })).toContain("Fix steps[8]: a code edit doesn't run save_backup again.");
    expect(rp({ ...fix, changed: { ...fix.changed, edit_kind: 'value' }, steps: [{ code: 'create_test' }] }))
      .toContain('Fix changed.edit_kind: a logic run has no value edit; the class sets the fields, on what the filter matches.');
    // s40b: a field edit is a code correction.
    expect(rp({ ...fix, changed: { ...fix.changed, edit_kind: 'field' }, steps: [{ code: 'create_test' }] }))
      .toContain('Fix changed.edit_kind: a logic run has no field edit; changing the fields changes the class, so it is a code correction (edit_kind code), with a new code review.');
  });
  test('s40b: a field edit on any other run is still a correction', () => {
    const upd = SCENARIOS['correction-field'].build(NOW).request;
    expect(rp(upd)).toEqual([]);
  });
  test('s40b: code_review.review_id is a lower-case uuid', () => {
    expect(rp({ ...op(), code_review: { ...op().code_review, review_id: op().code_review.review_id.toUpperCase() } }).join(' ')).toMatch(/Add code_review: \{review_id, commit\}/);
  });
  test('s40b: the prediction sits on its step: check_predicted on a pre-check, read_back on a data operation', () => {
    expect(predictedView(pre()).at).toBe('check_predicted');
    expect(predictedView(op()).at).toBe('read_back');
  });
  test('cold review: a filter correction never lists count_listed; one count; reason capped; no code on a removal page', () => {
    expect(rerunSteps('records_filter', pre())).toEqual(['count_filter', 'save_backup', ...LOGIC_PRECHECK_STEPS.slice(-6)]);
    const fix = { ...pre(), page: 'correction', version: 2, steps: rerunSteps('records_filter', pre()).map((code) => ({ code })),
      changed: { edit_kind: 'records_filter', from_version: 1, reason: 'The cutoff moved.', items: [{ what: 'Filter', old: 'a', new: 'b' }] } };
    expect(rp(fix)).toEqual([]);
    expect(rp({ ...op(), counts: { expected: 10, total: 20 } })).toContain('Fix counts.total: a logic run has one count, counts.expected; leave total out or make it the same.');
    expect(rp({ ...op(), temp_code: { delete_after: false, from: 'request', reason: 'x'.repeat(201), removal_test: 'GiftTriggerHandlerTest' } }))
      .toContain('Fix temp_code.reason: text of at most 200 characters, or leave it out.');
    expect(rp({ ...rem(), code: { commit: 'abc1234' } })).toContain('Leave code out of a removal page: it changes no record.');
    const s = built('pretend-logic-stopped');
    expect(classKeptLine(s.request, { ...s.outcome, class_kept: { ...s.outcome.class_kept, name: 'OtherBatch' } })).toBeNull();
  });
  test('O38: ids up to 50,000, else search; the page says which', () => {
    expect(LOGIC_IDS_MAX).toBe(50000);
    expect(classInputLine(op('ids'))).toBe("The class is given the pre-check's 1,240 Ids.");
    expect(classInputLine(op('search'))).toBe('The class finds its own records; the run counts them first and stops unless the count is 62,000. A record changed since the pre-check stops the run.');
    const big = { ...op('ids'), counts: { expected: 50001, total: 50001 } };
    expect(rp(big).join(' ')).toMatch(/Fix operation\.class\.input: search, since the run has 50,001 records/);
    const small = { ...op('search'), counts: { expected: 50000, total: 50000 } };
    expect(rp(small).join(' ')).toMatch(/Fix operation\.class\.input: ids, since the run has 50,000 records/);
  });
  test('O39: the write needs the sandbox tests and the code review in use', () => {
    expect(writeChecks(op())).toEqual([...WRITE_CHECKS, 'tests', 'code_review']);
    expect(writeChecks(SCENARIOS['dataop-update'].build(NOW).request)).toEqual(WRITE_CHECKS);
    expect(statusFromEvidence(op()).phases[0].state).toBe('passed');
    expect(statusFromEvidence({ ...op(), evidence: op().evidence.filter((e) => e.check !== 'tests') }).phases[0].state).toBe('waiting');
  });
  test('the rerun of a logic run\'s pre-check is its own pre-check', () => {
    expect(precheckCodes(op())).toEqual(LOGIC_PRECHECK_STEPS);
  });
  test('remove_temp_code (s40b, data runs\' shape): its words, and the rules', () => {
    const r = rem();
    expect(r.page).toBe('remove_temp_code');
    expect(r.operation.kind).toBe('remove_class');
    expect(r.steps.map((s) => s.code)).toEqual(REMOVE_CLASS_STEPS);
    expect(REMOVE_CLASS_STEPS).toEqual(['find_kept_class', 'validate_removal', 'type_count', 'remove_class', 'delete_id_file', 'confirm_gone', 'save_results']);
    expect(PHASE_HEADERS.remove_temp_code).toBe('Remove temporary code from production');
    expect(whatChanges(r)).toBe('Removes the temporary class GiftStageFixBatch and its test class GiftStageFixBatchTest, and deletes the Id file dataop-ids:GiftStageFixBatch:demo_gift_campaign-x1y-s4-ab12, from example-prod, which logic run demo_gift_campaign-x1y-s4-ab12 left. No record changes.');
    expect(groupedSteps(r)).toEqual([{ group: 'Production removal', steps: REMOVE_CLASS_STEPS.map((code) => ({ code, group: 'Production removal', org: 'production', text: null })) }]);
    expect(countSentence(r)).toBe('This removes temporary code from example-prod. No record changes.');
    expect(bannerLines(r)).toEqual({ production: 'This removes temporary code. No record changes.', sandbox: null });
    expect(approveLabel(r)).toBe('Remove the temporary code from PRODUCTION');
    expect(selectedByText(r)).toBe('What logic run demo_gift_campaign-x1y-s4-ab12 left in production: GiftStageFixBatch and its test class, and the Id file.');
    // Refused for anything but a remove_class operation, with removal_of and the removal test.
    expect(rp({ ...r, operation: { kind: 'update', object: 'Gift__c', field: 'X' } }).join(' ')).toMatch(/a removal page's operation is remove_class/);
    expect(rp({ ...r, operation: { ...r.operation, class: { ...r.operation.class, input: 'ids' } } }).join(' ')).toMatch(/Fix operation\.class: leave out input/);
    expect(rp({ ...r, removal_of: { ...r.removal_of, request_id: 'ABC' } }).join(' ')).toMatch(/Add removal_of: \{request_id, run_tag\}/);
    expect(rp({ ...r, removal_of: undefined }).join(' ')).toMatch(/Add removal_of/);
    expect(rp({ ...r, temp_code: undefined }).join(' ')).toMatch(/Add temp_code: \{removal_test\}/);
    expect(rp({ ...r, temp_code: { removal_test: 'GiftStageFixBatchTest' } }).join(' ')).toMatch(/not the class's own test_class/);
    expect(rp({ ...r, orgs: [{ alias: 'example-dev1', org_type: 'sandbox', role: 'target' }] }).join(' ')).toMatch(/one production org only/);
    expect(rp({ ...r, steps: [{ code: 'remove_class' }] }).join(' ')).toMatch(/Fix steps: a removal page's steps are find_kept_class, validate_removal/);
    expect(rp({ ...r, counts: { expected: 1 } })).toContain('Leave counts out of a removal page: it changes no record.');
    expect(rp({ ...SCENARIOS['dataop-update'].build(NOW).request, removal_of: r.removal_of }))
      .toContain('Leave removal_of out: only a removal page names the logic run whose temporary code it removes.');
    expect(rp({ ...SCENARIOS['dataop-update'].build(NOW).request, operation: r.operation }).join(' ')).toMatch(/remove_class is the removal page's/);
    // Without the Id file (a search-input run had none): delete_id_file left out.
    const noFile = { ...r, steps: REMOVE_CLASS_STEPS.filter((c) => c !== 'delete_id_file').map((code) => ({ code })) };
    expect(rp(noFile)).toEqual([]);
    expect(rp({ ...r, operation: { ...r.operation, object_label: undefined } })).toContain('Add operation.object_label: the object as people say it, e.g. Gift.');
    expect(removePageOrgProblem(r)).toBeNull();
    expect(removePageOrgProblem({ ...r, orgs: [...r.orgs, { alias: 'x', org_type: 'sandbox', role: 'rehearsal' }] })).toMatch(/not its one production org/);
  });
  test('remove_temp_code with only the Id file left: no validation, no removal test, no remove_class', () => {
    const f = remFile();
    expect(rp(f)).toEqual([]);
    expect(f.steps.map((s) => s.code)).toEqual(REMOVE_FILE_ONLY_STEPS);
    expect(whatChanges(f)).toBe('Deletes the Id file dataop-ids:GiftStageFixBatch:demo_gift_campaign-x1y-s4-ab12 from example-prod, which logic run demo_gift_campaign-x1y-s4-ab12 left. No record changes.');
    expect(rp({ ...f, temp_code: { removal_test: 'GiftTriggerHandlerTest' } })).toContain('Leave temp_code out: with only the Id file left there is no removal to validate.');
    // The removal's own result: what it removed, the tests in its validation, and the Id file.
    const v = outcomeView({ remove: { removed: ['GiftStageFixBatch', 'GiftStageFixBatchTest'], test_count: 14, id_file: 'left' } });
    expect(v.remove).toEqual({ removed: ['GiftStageFixBatch', 'GiftStageFixBatchTest'], already_gone: [], test_count: 14, id_file: 'left' });
    // s43b (263): what find_kept_class found already gone, beside what was removed; never a name in both.
    expect(outcomeView({ remove: { removed: [], already_gone: ['GiftStageFixBatch'], test_count: 0, id_file: 'none' } }).remove.already_gone).toEqual(['GiftStageFixBatch']);
    expect(outcomeView({ remove: { removed: ['X'], already_gone: ['X'], test_count: 0, id_file: 'none' } })).toBeNull();
    expect(outcomeView({ remove: { removed: [], already_gone: null, test_count: 0, id_file: 'none' } })).toBeNull();
    expect(idFileLeftLine(rem(), { remove: v.remove })).toBe('the Id file dataop-ids:GiftStageFixBatch:demo_gift_campaign-x1y-s4-ab12 was left in production; it still needs deleting, by its own run.');
    expect(outcomeView({ remove: { removed: ['x'], test_count: 1, id_file: 'gone' } })).toBeNull();
  });
});
