import { createElement as h } from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import {
  afterApproveLines, approveLabel, bannerLines, clientOrgLine, checkLine, checksExpired, codeReviewProblems, fileProblemLabels, notesOffChange, countSentence, phaseWord, EDIT_RERUNS, GROUPS, groupedSteps,
  LINE_TEXT_MAX, lineText, requestProblems, reviewChangesLine, reviewQuestionLine, reviewReviewedLine, runCancelledLine, runLine,
  rerunSteps, runRerunsLine, runResentLine, selectedByText, STEPS, statusFromEvidence, notOfferedReason, undoLine, validUntil, whatChanges,
  NO_UNDELETE, NO_DELETE_UNDO, NO_LONGER_OFFERED, retiredKind, NO_DELETE_FIELD_EDIT,
  WRITE_CHECKS, outcomeView, whereTopLevel, whereOwnClause, CHECK_JOBS, checkOutcomeView, checkResultProblem,
  DELETE_TEST_STEPS, PHASE_HEADERS, deletePageOrgProblem, keptTestLines, keptByObject, keptBodyOk, deleteObjectsView, deleteStatesView, deleteLeftWording, stepDef,
  DELETE_PRECHECK_STEPS, cannotUndoLines, readsProblem, readsView, rerunRequest,
  manifestProblems, manifestShapeProblems, manifestView, orgWord, targetWord, PRECHECK_ORDER, DELETE_RESTORE, knockOnLines,
  precheckCodes, moduleRefusal, isRerunRow, rerunRunRow, ownManifestProblems,
  selectionView, valuesView, checkView, rehearsalView, writesView, batchScopeLine, freshRetry, checkResultsOffer, checkResultsFound,
  runRetriedLine, runCheckResultsLine, runDeployCountLine, undoScopeLine,
  LEFT_OUT_KINDS, LEFT_OUT_MAX, leftOutProblem, isoStrict, resendShown, resendResultProblem, resendStop, stopReason,
} from './runContract';
import { simManifest, withManifests } from './simulation';
import { BUTTON, RunShell, SECOND_BUTTON, localTime } from './look';
import {
  LOGIC_PRECHECK_STEPS, REMOVE_CLASS_STEPS, REMOVE_FILE_ONLY_STEPS, classInputLine, classKeptLine, idFileLeftLine, logicDataopSteps, predictedView, removePageOrgProblem,
  logicPrecheckSteps, logicDataopPhases, logicPhaseGroup, logicPhase, deployCountFound, backupRetakenLine, checkResultsGone, deployCountClassLine,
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
      stopped: { already_changed: 2, saved_on_pc: ['backup.csv'], next: null, by_step: null, fresh: null, left_out: [] },
      skipped: [],
      job: null, input: null, class_kept: null, id_file: null, remove: null, resend: null,
    });
  });
  test('a stop with only saved files, or only a count', () => {
    expect(outcomeView({ stopped: { saved_on_pc: ['a.csv', 7, ''] } }).stopped).toEqual({ already_changed: null, saved_on_pc: ['a.csv'], next: null, by_step: null, fresh: null, left_out: [] });
    expect(outcomeView({ stopped: { already_changed: 0 } }).stopped).toEqual({ already_changed: 0, saved_on_pc: [], next: null, by_step: null, fresh: null, left_out: [] });
  });
  test('s32 (item d): stopped.next, stopped.by_step and skipped; a malformed part is left out, never guessed', () => {
    const v = outcomeView({ stopped: { next: ' Open the check page. ', by_step: { step: 'Write', object: 'Gift__c', extra: 'x' } },
      skipped: [{ kind: 'locked', count: 2 }, { kind: 'edited', count: -1 }, { kind: '', count: 1 }, { kind: 'x'.repeat(81), count: 1 }, 'locked', { count: 3 }] });
    expect(v.stopped).toEqual({ already_changed: null, saved_on_pc: [], next: 'Open the check page.', by_step: { step: 'Write', object: 'Gift__c' }, fresh: null, left_out: [] });
    expect(v.skipped).toEqual([{ kind: 'locked', count: 2 }]);
    // A stop with only next (it used to need already_changed or saved_on_pc), and skipped alone.
    expect(outcomeView({ stopped: { next: 'Run the undo.' } }).stopped.next).toBe('Run the undo.');
    expect(outcomeView({ skipped: [{ kind: 'locked', count: 0 }] })).toEqual({ changed: null, rows: [], stopped: null, skipped: [{ kind: 'locked', count: 0 }],
      job: null, input: null, class_kept: null, id_file: null, remove: null, resend: null });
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

/** Revision 25: an insert, an upsert, or a multi whose every step is one, carries no rehearsal block. */
const inserting = (op) => ['insert', 'upsert'].includes(op?.kind) || (op?.kind === 'multi' && Array.isArray(op.steps) && op.steps.length > 0
  && op.steps.every((s) => ['insert', 'upsert'].includes(s?.kind)));
/** A sample pre-check request, invented values. */
const precheck = (over = {}) => ({
  page: 'precheck', project_code: 'demo_gifts-x1y', run_tag: 'demo_gifts-x1y-s4-ab12', client: 'Demo Client',
  orgs: [{ alias: 'example-prod', org_type: 'production', role: 'target' }, { alias: 'example-dev1', org_type: 'sandbox', role: 'rehearsal' }],
  problem: { label: 'P1a', sentence: 'Gifts imported on 3 November carry the wrong campaign.' },
  side_effects: 'The gift rollups on each donor recalculate on save.',
  // 7b.1 s6 (contract 1, 2, 5): values under operation.values, the Ids inline, and the rehearsal's TEST records.
  operation: { kind: 'update', object: 'Gift', values: { one: { fields: { Campaign__c: 'Spring 2026' } } } },
  selected_by: { kind: 'ids', text: '45 Ids listed by diagnosis', ids: ['a0B000000000001AAA', 'a0B000000000002'] },
  // Contract 5 (revision 22): one entry, for the operation's object, whichever the test names. Revision 25: none on
  // an insert, an upsert or a multi of only those.
  ...(inserting(over.operation) ? {} : {
    rehearsal: ((o) => ({ test_records: [{ object: o, soql: `SELECT Id, Name FROM ${o} WHERE Name LIKE 'TEST-%'` }], expect: { key_field: 'Name', pick: ['TEST-1'], skip: ['TEST-2'] } }))(
      typeof over.operation?.object === 'string' ? over.operation.object : 'Gift'),
  }),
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
  describe('7b.1 s6 (contract 1): the selection, soql, ids or file', () => {
    const soql = (where, over = {}) => precheck({ selected_by: { kind: 'soql', text: 'f', where, ...over }, steps: [{ code: 'count_filter' }] });
    const ids = (sel) => precheck({ selected_by: { kind: 'ids', text: 't', ...sel } });
    const SHA = 'a'.repeat(64);
    test('any WHERE clause of diagnosis\'s own: OR, NOT, IN, LIKE, relationship fields, subqueries, relative dates', () => {
      for (const where of [
        "EndDate != null AND GiftCommitment.Source__c = 'ActBlue'",
        "Id NOT IN (SELECT Gift__c FROM Allocation__c WHERE Amount__c > 0 LIMIT 5) OR Name LIKE 'A%'",
        "Note__c = 'select from limit order by' AND CreatedDate = LAST_N_DAYS:30",
        "Note__c = 'it\\'s FROM here' AND Selected__c = true AND Fromage__c = 1",
      ]) expect(rp(soql(where))).toEqual([]);
    });
    test('the WHERE is there, at most 90,000 characters, with no clause of its own (OWN_CLAUSE_WORDS)', () => {
      expect(rp(soql(undefined))).toEqual(["Add selected_by.where: diagnosis's WHERE clause, as text."]);
      expect(rp(soql('  '))).toEqual(["Add selected_by.where: diagnosis's WHERE clause, as text."]);
      expect(rp(soql(`Name = '${'a'.repeat(89_990)}'`))).toEqual([]);
      expect(rp(soql('a'.repeat(90_001)))).toEqual(['Fix selected_by.where: at most 90,000 characters (it has 90,001).']);
      const own = (x) => [`Fix selected_by.where: no SELECT, FROM, LIMIT, ORDER BY, OFFSET, GROUP BY, HAVING, FOR UPDATE, FOR VIEW, FOR REFERENCE, UPDATE TRACKING, UPDATE VIEWSTAT or WITH of its own (it has ${x}); only the condition goes here, the code adds the rest.`];
      expect(rp(soql('SELECT Id FROM Gift WHERE A__c = 1'))).toEqual(own('SELECT'));
      expect(rp(soql('A__c = 1 LIMIT 5'))).toEqual(own('LIMIT'));
      expect(rp(soql('A__c = 1 order  by Id'))).toEqual(own('ORDER BY'));
      expect(rp(soql('A__c = 1) FROM (x'))).toEqual(own('FROM'));
      // 2.rp1 item 7: the rest of SOQL's clauses after the WHERE, and WITH.
      expect(rp(soql('A__c = 1 OFFSET 10'))).toEqual(own('OFFSET'));
      expect(rp(soql('A__c = 1 group\nby Name'))).toEqual(own('GROUP BY'));
      expect(rp(soql('A__c = 1 HAVING COUNT(Id) > 1'))).toEqual(own('HAVING'));
      expect(rp(soql('A__c = 1 FOR UPDATE'))).toEqual(own('FOR UPDATE'));
      expect(rp(soql('A__c = 1 for view'))).toEqual(own('FOR VIEW'));
      expect(rp(soql('A__c = 1 FOR REFERENCE'))).toEqual(own('FOR REFERENCE'));
      expect(rp(soql('A__c = 1 UPDATE TRACKING'))).toEqual(own('UPDATE TRACKING'));
      expect(rp(soql('A__c = 1 UPDATE VIEWSTAT'))).toEqual(own('UPDATE VIEWSTAT'));
      expect(rp(soql('A__c = 1 WITH SECURITY_ENFORCED'))).toEqual(own('WITH'));
      // A word inside a quoted value or a field name is not a clause.
      for (const where of ["Note__c = 'with having offset'", 'With__c = 1 AND Group__c = 2 AND Offset_Days__c > 0', "Status__c = 'For Update'"]) {
        expect(rp(soql(where))).toEqual([]);
      }
      expect(rp(soql('A__c = 1', { text: ' ' }))).toEqual(["Add selected_by.text: why these records, in diagnosis's words."]);
    });
    test('whereTopLevel leaves out quoted strings and bracketed parts; whereOwnClause names the first clause', () => {
      expect(whereTopLevel("A = 'x (FROM) y' AND B IN (SELECT Id FROM C) OR D = 1").replace(/\s+/g, ' ')).toBe('A = AND B IN OR D = 1');
      expect(whereOwnClause("A = 'it\\'s LIMIT'")).toBeNull();
      expect(whereOwnClause('A = 1 ORDER\nBY Id')).toBe('ORDER BY');
    });
    test('the structured filter is gone, and each kind carries only its own parts', () => {
      expect(rp(precheck({ selected_by: { kind: 'filter', text: 'f' } })))
        .toEqual(['Fix selected_by.kind: the structured filter is gone; select by soql (selected_by.where), ids or file.']);
      expect(rp(ids({ ids: ['a0B000000000001'], where: 'A = 1' }))).toEqual(['Leave selected_by.where out: only kind soql has a WHERE clause.']);
      expect(rp(soql('A = 1', { ids: ['a0B000000000001'] }))).toEqual(['Leave selected_by.ids and ids_file out: only kind ids lists Ids.']);
      expect(rp(soql('A = 1', { sandbox_text: 's' })))
        .toEqual(['Leave selected_by.sandbox_text out: the rehearsal finds its TEST records by rehearsal.test_records.']);
      expect(rp(precheck({ selected_by: undefined }))).toEqual(['Add selected_by: kind soql, ids or file, and its text.']);
    });
    test('ids: inline, 1 to 10,000 Salesforce Ids, none twice; or ids_file {path, sha256, count}; never both', () => {
      const many = Array.from({ length: 10_000 }, (_, i) => `a0B${String(i).padStart(12, '0')}`);
      expect(rp(ids({ ids: many }))).toEqual([]);
      expect(rp(ids({ ids_file: { path: 'C:/runs/ids.csv', sha256: SHA, count: 128_000 } }))).toEqual([]);
      const either = ['Add selected_by.ids or selected_by.ids_file: the Ids, inline (up to 10,000) or in a file, not both.'];
      expect(rp(ids({}))).toEqual(either);
      expect(rp(ids({ ids: ['a0B000000000001'], ids_file: { path: 'p', sha256: SHA, count: 1 } }))).toEqual(either);
      const list = ['Fix selected_by.ids: a list of 1 to 10,000 Salesforce Ids; more go in ids_file.'];
      expect(rp(ids({ ids: [] }))).toEqual(list);
      expect(rp(ids({ ids: [...many, 'a0B999999999999'] }))).toEqual(list);
      expect(rp(ids({ ids: 'a0B000000000001' }))).toEqual(list);
      expect(rp(ids({ ids: ['a0B000000000001', 'a0B00000000000'] }))).toEqual(['Fix selected_by.ids[1]: a 15 or 18 character Salesforce Id.']);
      expect(rp(ids({ ids: ['a0B000000000001', "a0B00000000000'"] }))).toEqual(['Fix selected_by.ids[1]: a 15 or 18 character Salesforce Id.']);
      expect(rp(ids({ ids: ['a0B000000000001', 'a0B000000000001'] }))).toEqual(['Fix selected_by.ids: an Id is listed twice.']);
      const file = ['Fix selected_by.ids_file: {path, sha256, count}: the file on the PC, its SHA-256 (64 lower-case hex) and its Id count, a whole number of 1 or more.'];
      for (const f of [{ path: 'p', sha256: SHA }, { path: '', sha256: SHA, count: 1 }, { path: 'p', sha256: SHA.toUpperCase(), count: 1 },
        { path: 'p', sha256: SHA, count: 0 }, { path: 'p', sha256: SHA, count: 1.5 }, { path: 'p', sha256: SHA, count: 1, extra: 1 }, 'p']) {
        expect(rp(ids({ ids_file: f }))).toEqual(file);
      }
    });
  });
  describe('7b.1 s6 (contract 2): an update\'s values, one for every record or per row', () => {
    const SHA = 'b'.repeat(64);
    const upd = (values, sel) => precheck({ operation: { kind: 'update', object: 'Gift', values }, ...(sel ? { selected_by: sel } : {}) });
    const fileSel = { kind: 'file', text: '40 rows' };
    test('one {fields}, null blanking a field; per_row {file, columns, sha256} selected by its file', () => {
      expect(rp(upd({ one: { fields: { EndDate: null, Amount__c: 5, Flag__c: true, Note__c: 'x' } } }))).toEqual([]);
      expect(rp(upd({ per_row: { file: 'rows.csv', columns: ['Id', 'actblue__opportunityid__c'], sha256: SHA } }, fileSel))).toEqual([]);
    });
    test('operation.field and value are gone; an update needs values; only an update has them; an undo names none', () => {
      expect(rp(precheck({ operation: { kind: 'update', object: 'Gift', field: 'A__c', value: 1, values: { one: { fields: { A__c: 1 } } } } })))
        .toEqual(["Leave operation.field and operation.value out: an update's values are operation.values."]);
      expect(rp(upd(undefined))).toEqual(['Add operation.values: one {fields} or per_row {file, columns, sha256}.']);
      expect(rp(dataop({ operation: { kind: 'insert', object: 'Gift', file: 'g.csv', match_field: 'Ref__c', values: { one: { fields: { A__c: 1 } } } } })))
        .toEqual(['Leave operation.values out: only an update has values.']);
      const undo = dataop({ page: 'undo', operation: { kind: 'update', object: 'Gift' }, counts: { expected: 45, undo_up_to: 45 },
        steps: [{ code: 'skip_edited' }, { code: 'write' }], undo_of: { run_tag: 'x-s1-ab12', request_id: ID }, rehearsal: undefined });
      expect(rp(undo)).toEqual([]);
    });
    test('each malformed shape is refused, with the fix', () => {
      const exactly = ['Fix operation.values: exactly one of one {fields} or per_row {file, columns, sha256}.'];
      expect(rp(upd({}))).toEqual(exactly);
      expect(rp(upd({ one: { fields: { A__c: 1 } }, per_row: {} }))).toEqual(exactly);
      const one = ['Fix operation.values.one: {fields: {Field: value}}, 1 to 100 fields, each an API name with text, a number, true, false or null (null blanks it).'];
      const hundred = Object.fromEntries(Array.from({ length: 100 }, (_, i) => [`F${i}__c`, i]));
      expect(rp(upd({ one: { fields: hundred } }))).toEqual([]);
      for (const f of [{}, { ...hundred, X__c: 1 }, { 'bad name': 1 }, { A__c: [1] }, { A__c: { v: 1 } }]) expect(rp(upd({ one: { fields: f } }))).toEqual(one);
      expect(rp(upd({ one: { fields: { A__c: 1 }, extra: 1 } }))).toEqual(one);
      const perRow = ['Fix operation.values.per_row: {file, columns, sha256}: the file on the PC, columns Id first then 1 to 99 fields (API names, none twice), and its SHA-256 (64 lower-case hex).'];
      for (const p of [{ file: 'r.csv', columns: ['A__c', 'Id'], sha256: SHA }, { file: 'r.csv', columns: ['Id'], sha256: SHA },
        { file: 'r.csv', columns: ['Id', 'A__c', 'A__c'], sha256: SHA }, { file: 'r.csv', columns: ['Id', 'A__c'], sha256: 'x' },
        { file: '', columns: ['Id', 'A__c'], sha256: SHA }, { file: 'r.csv', columns: ['Id', ...Array.from({ length: 100 }, (_, i) => `F${i}__c`)], sha256: SHA }]) {
        expect(rp(upd({ per_row: p }, fileSel))).toEqual(perRow);
      }
      expect(rp(upd({ per_row: { file: 'r.csv', columns: ['Id', 'A__c'], sha256: SHA } })))
        .toEqual(["Fix selected_by.kind: values.per_row selects by its file's Ids, so use kind file."]);
      expect(rp(upd({ one: { fields: { A__c: 1 } } }, fileSel))).toEqual(['Fix operation.values: an update selected by a file uses per_row.']);
    });
  });
  describe('7b.1 s6 (contracts 4 and 5): check and rehearsal', () => {
    test('check: read_back, or separate with its query and reason; only where the page writes', () => {
      expect(rp(dataop({ check: { mode: 'read_back' } }))).toEqual([]);
      expect(rp(dataop({ check: { mode: 'separate', query: 'SELECT Id, Status__c FROM actblue__Data__c WHERE Id IN (...)', reason: 'The trigger sets the status.' } }))).toEqual([]);
      const fix = ['Fix check: {mode: read_back}, or {mode: separate, query (a SELECT of at most 20,000 characters), reason (1 to 300 characters)}.'];
      for (const c of [{}, { mode: 'read_back', query: 'SELECT Id FROM A' }, { mode: 'separate', query: 'SELECT Id FROM A' }, { mode: 'separate', query: 'Id = 1', reason: 'r' },
        { mode: 'separate', query: `SELECT Id FROM A WHERE ${'x'.repeat(20_000)}`, reason: 'r' }, { mode: 'separate', query: 'SELECT Id FROM A', reason: 'r'.repeat(301) }, 'read_back']) {
        expect(rp(dataop({ check: c }))).toEqual(fix);
      }
      expect(rp(dataop({ page: 'undo', counts: { expected: 45, undo_up_to: 45 }, steps: [{ code: 'skip_edited' }, { code: 'write' }],
        undo_of: { run_tag: 'x-s1-ab12', request_id: ID }, rehearsal: undefined, check: { mode: 'read_back' } })))
        .toEqual(['Leave check out: only a pre-check, a data operation or a correction says how success is checked.']);
    });
    test('revision 25 (hub m93): an insert, an upsert, or a multi of only those, carries no rehearsal block', () => {
      const LEAVE = 'Leave rehearsal out: an insert or an upsert carries no rehearsal block.';
      const ADD = 'Add rehearsal: {test_records, expect}, how the rehearsal finds its TEST records and which the selection must pick.';
      const h = precheck().rehearsal;
      const reh = (r) => rp(r).filter((m) => /^(Leave rehearsal out|Add rehearsal):/.test(m));
      const ins = { kind: 'insert', object: 'Gift', file: 'g.csv', match_field: 'Ref__c' };
      const ups = { kind: 'upsert', object: 'Gift', file: 'g.csv', external_id: 'Ref__c' };
      const multi = (kinds) => ({ kind: 'multi', steps: kinds.map((kind, i) => ({ object: `O${i}__c`, kind, count: 1 })) });
      for (const page of ['precheck', 'dataop', 'correction']) {
        const make = page === 'dataop' ? dataop : (o) => precheck({ page, ...o });
        for (const operation of [ins, ups, multi(['insert', 'upsert'])]) {
          expect(reh(make({ operation, rehearsal: h }))).toEqual([LEAVE]);
          expect(reh(make({ operation }))).toEqual([]);
        }
        // Update, delete and logic still need it where the rehearsal runs; a multi with any other step too.
        for (const operation of [{ kind: 'update', object: 'Gift' }, { kind: 'delete', object: 'Gift' }, { kind: 'logic', object: 'Gift' }, multi(['insert', 'update'])]) {
          expect(reh(make({ operation, rehearsal: undefined }))).toEqual(page === 'dataop' ? [] : [ADD]);
          expect(reh(make({ operation }))).not.toContain(LEAVE);
        }
      }
      // A page that doesn't write keeps its own words, whatever the kind.
      expect(reh(precheck({ page: 'check', operation: ins, rehearsal: h })))
        .toEqual(['Leave rehearsal out: only a pre-check, a data operation or a correction carries the rehearsal.']);
    });
    test('rehearsal: needed where the rehearsal runs; setup, test_records and expect each checked', () => {
      expect(rp(precheck({ rehearsal: undefined })))
        .toEqual(['Add rehearsal: {test_records, expect}, how the rehearsal finds its TEST records and which the selection must pick.']);
      const h = precheck().rehearsal;
      const setup = [{ insert: { object: 'actblue__Data__c', file: 'fake.csv', sha256: 'c'.repeat(64) } }];
      const ab = { object: 'actblue__Data__c', soql: 'SELECT Id FROM actblue__Data__c' };
      const withAb = [...h.test_records, ab];
      expect(rp(precheck({ rehearsal: { ...h, setup, test_records: withAb } }))).toEqual([]);
      expect(rp(precheck({ rehearsal: { test_records: [{ object: 'Gift', soql: 'SELECT Id, AB_Number__c FROM Gift' }],
        expect: { key_field: 'AB_Number__c', pick: ['TEST-Q8D-REH-1'], skip: [] } } }))).toEqual([]);
      expect(rp(precheck({ rehearsal: { ...h, extra: 1 } }))).toEqual(['Fix rehearsal: {setup?, test_records, expect}, nothing else.']);
      // s21b (revision 22, Q2): the single SELECT is refused, with no legacy branch; so is any list not one per object.
      const tl = ['Fix rehearsal.test_records: a list of {object, soql}, one entry per object, no object twice.'];
      for (const t of ["SELECT Id FROM Gift WHERE Name LIKE 'TEST-%'", 'Name = 1', [], [{ object: 'Gift' }], [{ object: 'bad name', soql: 'SELECT Id FROM x' }],
        [{ ...h.test_records[0], extra: 1 }], [h.test_records[0], { ...h.test_records[0], object: 'gift' }], ['SELECT Id FROM Gift']]) {
        expect(rp(precheck({ rehearsal: { ...h, test_records: t } }))).toEqual(tl);
      }
      // Each soql a SELECT that includes Id, FROM its entry's object (brackets and line breaks read as the database reads them).
      for (const soql of ['SELECT Name FROM Gift', 'SELECT Id FROM Account', 'Id FROM Gift', 'SELECT Id', 'SELECT Ids, Name FROM Gift', 'SELECT Id FROMGift',
        // Review (s21b): a no-break space is not white space, as in the database.
        'SELECT Id, Name FROM Gift']) {
        expect(rp(precheck({ rehearsal: { ...h, test_records: [{ object: 'Gift', soql }] } })))
          .toEqual(['Fix rehearsal.test_records[0]: soql must be a SELECT that includes Id, FROM Gift.']);
      }
      for (const soql of ["select  name ,\n ID from gift where Name like 'TEST-%'", 'SELECT Id, Name, (SELECT Id FROM Children__r) FROM Gift']) {
        expect(rp(precheck({ rehearsal: { ...h, test_records: [{ object: 'Gift', soql }] } }))).toEqual([]);
      }
      // An entry for the operation's object and every set-up step's object.
      expect(rp(precheck({ rehearsal: { ...h, test_records: [ab] } })))
        .toEqual(['Add rehearsal.test_records: an entry for Gift; the operation\'s object and every set-up step\'s object need one.']);
      expect(rp(precheck({ rehearsal: { ...h, setup } })))
        .toEqual(['Add rehearsal.test_records: an entry for actblue__Data__c; the operation\'s object and every set-up step\'s object need one.']);
      // The key field in the operation object's SELECT only.
      expect(rp(precheck({ rehearsal: { ...h, test_records: [{ object: 'Gift', soql: 'SELECT Id FROM Gift' }] } })))
        .toEqual(['Fix rehearsal.test_records: the Gift entry\'s SELECT must include the key field Name.']);
      // s25 (s22b review): a field's trim is 274's btrim, spaces only, so a no-break space after the key field stays
      // and the field is not Name; an ASCII tab or space around it is trimmed.
      expect(rp(precheck({ rehearsal: { ...h, test_records: [{ object: 'Gift', soql: 'SELECT Id, Name  FROM Gift' }] } })))
        .toEqual(['Fix rehearsal.test_records: the Gift entry\'s SELECT must include the key field Name.']);
      expect(rp(precheck({ rehearsal: { ...h, test_records: [{ object: 'Gift', soql: 'SELECT Id,\tName\t FROM Gift' }] } }))).toEqual([]);
      const ex = ['Fix rehearsal.expect: {key_field (an API name), pick, skip (lists of values)}, naming at least one TEST record.'];
      for (const e of [{ key_field: 'Name', pick: [], skip: [] }, { key_field: 'bad name', pick: ['a'], skip: [] }, { key_field: 'Name', pick: [''], skip: [] },
        { key_field: 'Name', pick: ['a'] }, { key_field: 'Name', pick: ['a'], skip: [], extra: 1 }]) {
        expect(rp(precheck({ rehearsal: { ...h, expect: e } }))).toEqual(ex);
      }
      // Q58: each key value once, across pick and skip together, compared as text.
      for (const e of [{ key_field: 'Name', pick: ['a', 'a'], skip: [] }, { key_field: 'Name', pick: ['a'], skip: ['a'] }, { key_field: 'Name', pick: [1], skip: ['1'] }]) {
        expect(rp(precheck({ rehearsal: { ...h, expect: e } }))).toEqual(['Fix rehearsal.expect: each key value once, across pick and skip together.']);
      }
      const st = ['Fix rehearsal.setup: 1 to 10 steps, each {insert: {object, file, sha256}}: file a bare file name (no folder), sha256 64 lower-case hex.'];
      for (const s of [[], Array(11).fill(setup[0]), [{ update: setup[0].insert }], [{ insert: { object: 'A', file: 'f' } }], [{ insert: { ...setup[0].insert, x: 1 } }],
        [{ insert: { ...setup[0].insert, file: 'data-ops/x/fake.csv' } }], [{ insert: { ...setup[0].insert, file: 'a\\fake.csv' } }], [{ insert: { ...setup[0].insert, file: '..fake.csv' } }]]) {
        expect(rp(precheck({ rehearsal: { ...h, setup: s, test_records: withAb } }))).toEqual(st);
      }
      expect(rp(precheck({ rehearsal: { ...h, setup: Array(10).fill(setup[0]), test_records: withAb } }))).toEqual([]);
      // Refused for now: set-up on a logic run, and set-up with keep_test_records.
      expect(rp(precheck({ operation: { kind: 'logic', object: 'Gift' }, rehearsal: { ...h, setup, test_records: withAb } })))
        .toContain('Leave rehearsal.setup out of a logic run: set-up is not taken on a logic run yet.');
      expect(rp(precheck({ keep_test_records: true, rehearsal: { ...h, setup, test_records: withAb } })))
        .toContain('Leave rehearsal.setup out, or keep_test_records: set-up and kept TEST records are not taken together yet.');
    });
    test('batch_size is a logic run\'s only', () => {
      expect(rp(dataop({ batch_size: { size: 1, why: 'w' } }))).toEqual(['Leave batch_size out: only a logic run has a batch size.']);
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
  test('O5, 7b.1 s6 (contract 8): undo_of.request_id, a lower-case uuid, on every undo and on an undo only', () => {
    const undo = (undoOf) => dataop({ page: 'undo', counts: { expected: 45, undo_up_to: 45 }, steps: [{ code: 'skip_edited' }, { code: 'write' }], undo_of: undoOf, rehearsal: undefined });
    expect(rp(undo({ run_tag: 'x-s1-ab12' })))
      .toEqual(['Add undo_of.request_id: the data operation request this undoes, a lower-case uuid; every undo names it.']);
    expect(rp(undo({ run_tag: 'x-s1-ab12', request_id: ID }))).toEqual([]);
    expect(rp(undo(undefined)))
      .toContain('Add undo_of.request_id: the data operation request this undoes, a lower-case uuid; every undo names it.');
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
  test('s21b (contract 5, revision 22): manifest.setup {layers}, only and always with a set-up, each step 1 to n once', () => {
    const S = { insert: { object: 'Gift', file: 'g.csv', sha256: 'c'.repeat(64) } };
    const withSetup = (n) => precheck({ rehearsal: { ...precheck().rehearsal, setup: Array(n).fill(S) } });
    const three = withSetup(3);
    const at = (r, setup) => manifestProblems({ ...r, manifest: { ...simManifest(r), setup } });
    for (const layers of [[[1, 2, 3]], [[1], [2], [3]], [[2], [1, 3]]]) expect(at(three, { layers })).toEqual([]);
    expect(manifestProblems(whole(three))).toEqual([]);
    const bad = [/^Fix manifest: setup must be \{layers: \[\[step numbers\], \.\.\.\]\}: non-empty layers, each step 1 to 3 exactly once;/];
    for (const s of [undefined, {}, { layers: [] }, { layers: [[1, 2]] }, { layers: [[1, 2, 2, 3]] }, { layers: [[1, 2], []] }, { layers: [[0, 1, 2]] },
      { layers: [[1, 2, 4]] }, { layers: [[1, 2, 3.5]] }, { layers: [['1', 2, 3]] }, { layers: [[1, 2, 3]], extra: 1 }, { layers: [1, 2, 3] }]) {
      const p = at(three, s);
      expect(p).toHaveLength(1);
      expect(p[0]).toMatch(bad[0]);
    }
    // Without a set-up the manifest is unchanged, and a setup in it is refused.
    expect(at(precheck(), { layers: [[1]] })).toEqual([expect.stringMatching(/^Fix manifest: leave out setup: only a request with rehearsal\.setup has one;/)]);
    // The same rule for a correction's base_manifest and a data operation's rerun_manifest.
    const c = { ...three, page: 'correction', base_steps: three.steps, steps: [{ code: 'create_test' }] };
    expect(manifestProblems(whole(c))).toEqual([]);
    const w = whole(c);
    expect(manifestProblems({ ...w, base_manifest: { ...w.base_manifest, setup: undefined } })[0]).toMatch(/^Fix base_manifest: setup must be/);
    const d = whole(dataop({ rehearsal: three.rehearsal }));
    expect(manifestProblems(d)).toEqual([]);
    expect(manifestProblems({ ...d, rerun_manifest: { ...d.rerun_manifest, setup: { layers: [[1]] } } })[0]).toMatch(/^Fix rerun_manifest: setup must be/);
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
    expect(precheckCodes(dataop({ selected_by: { kind: 'soql', text: 'x', where: 'A__c = 1' } })))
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
    // A delete's correction reruns no rehearse_undo; s51b: and its three knock-on counts after save_backup. 7b.1 s6 (contract 1):
    // a WHERE change reruns the pre-check in full.
    expect(rerunSteps('records_filter', { operation: { kind: 'delete' } })).toEqual(['count_listed', 'count_filter', 'login_can_delete', 'list_automation', 'save_backup',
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
    expect(whatChanges(op({ kind: 'update', values: { one: { fields: { Stage__c: 'Paid' } } } }))).toBe('Sets Stage__c to "Paid" on 4 records of Pledge (Pledge__c).');
    expect(whatChanges(op({ kind: 'update', values: { one: { fields: { Stage__c: 'Paid', EndDate: null } } } })))
      .toBe('Sets Stage__c to "Paid" and EndDate to blank on 4 records of Pledge (Pledge__c).');
    expect(whatChanges(op({ kind: 'update', values: { per_row: { file: 'rows.csv', columns: ['Id', 'Stage__c'], sha256: 'a'.repeat(64) } } })))
      .toBe('Sets Stage__c from rows.csv, row by row, on 4 records of Pledge (Pledge__c).');
    expect(whatChanges(op({ kind: 'insert', file: 'p.csv' }))).toBe('Creates 4 records of Pledge (Pledge__c) from p.csv.');
    expect(whatChanges(op({ kind: 'upsert', external_id: 'Ref__c' }, { update: 3, create: 1, total: 4 }))).toBe('Updates 3 and creates 1 record of Pledge (Pledge__c), matched by Ref__c.');
    expect(whatChanges(op({ kind: 'delete' }))).toBe('Deletes 4 records of Pledge (Pledge__c) to the recycle bin.');
    // s51: an undelete is no longer offered.
    expect(whatChanges(op({ kind: 'undelete' }))).toBe('No longer offered: the module refuses this kind of run. Nothing runs.');
    expect(whatChanges(op({ kind: 'logic', writes: [{ object: 'Pledge__c', operation: 'update', fields: ['Stage__c'] }], class: { name: 'PledgeFix' } }))).toBe('On up to 4 records of Pledge (Pledge__c), the reviewed class PledgeFix sets Stage__c on them.');
    expect(whatChanges({ ...op({ kind: 'update' }), page: 'undo', undo_of: { run_tag: 'x-s1-ab12' }, counts: { expected: 4, undo_up_to: 4 } }))
      .toBe('Puts back up to 4 records of Pledge (Pledge__c) from the latest backup of run x-s1-ab12.');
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

// 7b.1 s9 (contract 11): the review names the full commit and points at {path, line}; the files come from the
// desktop helper's diff.
const FULL = 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678';
const ADDED_PATCH = 'diff --git a/force-app/classes/GiftFix.cls b/force-app/classes/GiftFix.cls\n--- /dev/null\n+++ b/force-app/classes/GiftFix.cls\n@@ -0,0 +1,3 @@\n+a\n+b\n+c\n';
const diffOf = (files, commit = FULL) => ({ repo: 'r', commit, base_commit: '0'.repeat(40), git_version: 'git version 2.47.0', files });

describe('code review problems', () => {
  const cr = (over = {}) => ({
    repo: 'C:\\Users\\Alex\\projects\\actblue\\example',
    commit: 'a1b2c3d4e5f6',
    commit_full: FULL,
    findings: { fixed_by_cli: [{ id: 'f1', text: 'Removed a debug line.' }], for_you: [{ id: 'y1', text: 'Check the batch size.', path: 'force-app/classes/GiftFix.cls', line: 2 }] },
    notes: [{ path: 'force-app/classes/GiftFix.cls', line: 1, problem_label: 'P1a', text: 'New class for P1a.' }],
    ...over,
  });
  test('a whole review has none, before and after its diff', () => {
    expect(codeReviewProblems(cr())).toEqual([]);
    expect(codeReviewProblems(cr({ diff: diffOf([{ path: 'force-app/classes/GiftFix.cls', status: 'added', patch: ADDED_PATCH }]) }))).toEqual([]);
  });
  test('the full commit is required, starting with commit', () => {
    expect(codeReviewProblems(cr({ commit_full: undefined }))).toEqual([expect.stringMatching(/^Add commit_full/)]);
    expect(codeReviewProblems(cr({ commit_full: 'f'.repeat(40) }))).toEqual([expect.stringMatching(/^Add commit_full/)]);
    expect(codeReviewProblems(cr({ commit: 'a1b2c' })).join(' ')).toMatch(/^Add commit:/);
  });
  test('s13 (item 5): repo is required, 1 to 240 characters; an answered review without one is still shown', () => {
    const ADD_REPO = [expect.stringMatching(/^Add repo: the client repo's absolute folder/)];
    for (const repo of [undefined, null, '', '   ', 7, 'x'.repeat(241)]) expect(codeReviewProblems(cr({ repo }))).toEqual(ADD_REPO);
    expect(codeReviewProblems(cr({ repo: 'x'.repeat(240) }))).toEqual([]);
    expect(codeReviewProblems(cr({ repo: undefined, status: 'open' }))).toEqual(ADD_REPO);
    for (const status of ['reviewed', 'changes_required', 'superseded']) expect(codeReviewProblems(cr({ repo: undefined, status }))).toEqual([]);
  });
  test('files, old_text and new_text are refused: the text comes from the diff', () => {
    expect(codeReviewProblems(cr({ files: [] }))).toEqual([expect.stringMatching(/^Leave out files, old_text and new_text/)]);
    expect(codeReviewProblems(cr({ notes: [{ path: 'x.cls', line: 1, problem_label: 'P1', text: 'x', new_text: 'a' }] })))
      .toEqual([expect.stringMatching(/^Leave out files, old_text and new_text/)]);
  });
  test('notes and for_you findings point at {path, line}; duplicate finding ids are refused', () => {
    expect(codeReviewProblems(cr({ notes: [{ file: 'x.cls', start_line: 1, end_line: 1, problem_label: 'P1', text: 'x' }] })))
      .toEqual([expect.stringMatching(/notes\[0\]: it needs path and line/)]);
    expect(codeReviewProblems(cr({ findings: { fixed_by_cli: [], for_you: [{ id: 'y1', text: 'b', path: 'x.cls', line: 0 }] } })))
      .toEqual([expect.stringMatching(/for_you\[0\]: a finding that points at code has path and line/)]);
    expect(codeReviewProblems(cr({ findings: { fixed_by_cli: [{ id: 'f1', text: 'a' }], for_you: [{ id: 'f1', text: 'b' }] } })))
      .toEqual([expect.stringMatching(/an id no other finding has/)]);
  });
  test("a diff at another commit or with no files is refused; a note whose file isn't in the diff is shown apart", () => {
    const other = 'b'.repeat(40);
    expect(codeReviewProblems(cr({ diff: diffOf([{ path: 'force-app/classes/GiftFix.cls', status: 'added', patch: ADDED_PATCH }], other) })))
      .toEqual([`The desktop helper's diff is at ${other}, not the reviewed commit ${FULL}; it can't be shown.`]);
    expect(codeReviewProblems(cr({ diff: diffOf([]) }))).toEqual([expect.stringMatching(/has no changed files/)]);
    expect(codeReviewProblems(cr({ diff: { ...diffOf([]), files: 'x' } }))).toEqual([expect.stringMatching(/has no changed files/)]);
    const missing = cr({ diff: diffOf([{ path: 'other.cls', status: 'added', patch: ADDED_PATCH }]) });
    expect(codeReviewProblems(missing)).toEqual([]);
    expect(notesOffChange(missing).map((o) => o.why)).toEqual(["force-app/classes/GiftFix.cls isn't in the diff."]);
    expect(notesOffChange(cr({}))).toEqual([]);
  });
  test("fileProblemLabels: a file's labels come from its notes", () => {
    expect(fileProblemLabels(cr({ notes: [{ path: 'a', line: 1, problem_label: 'P2' }, { path: 'a', line: 3, problem_label: 'P1' }, { path: 'a', line: 4, problem_label: 'P2' }, { path: 'b', line: 1, problem_label: 'P9' }] }), 'a'))
      .toEqual(['P2', 'P1']);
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
  const MOD = 'diff --git a/A.cls b/A.cls\n--- a/A.cls\n+++ b/A.cls\n@@ -1,3 +1,3 @@\n a\n-b\n+B\n c\n';
  const review = (note) => ({
    repo: 'r', commit: 'abc1234', commit_full: `abc1234${'0'.repeat(33)}`,
    findings: { fixed_by_cli: [], for_you: [] }, notes: [{ path: 'A.cls', problem_label: 'P1', text: 'Why b changed.', ...note }],
    diff: diffOf([{ path: 'A.cls', status: 'modified', patch: MOD }], `abc1234${'0'.repeat(33)}`),
  });
  test('on a changed line it is placed; on an unchanged line it is shown apart, not refused (the diff comes later)', () => {
    expect(codeReviewProblems(review({ line: 2 }))).toEqual([]);
    expect(notesOffChange(review({ line: 2 }))).toEqual([]);
    expect(codeReviewProblems(review({ line: 1 }))).toEqual([]);
    expect(notesOffChange(review({ line: 1 })).map((o) => o.why)).toEqual(["Line 1 of A.cls isn't a changed line."]);
  });
  test("an added file's note is one line", () => {
    const full = `abc1234${'0'.repeat(33)}`;
    const fresh = { commit: 'abc1234', commit_full: full, findings: { fixed_by_cli: [], for_you: [] },
      notes: [{ path: 'force-app/classes/GiftFix.cls', line: 1, problem_label: 'P1', text: 'one\ntwo' }],
      diff: diffOf([{ path: 'force-app/classes/GiftFix.cls', status: 'added', patch: ADDED_PATCH }], full) };
    expect(codeReviewProblems(fresh).join(' ')).toMatch(/a note on an added file is one line/);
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
  test('keptTestLines sums every set not yet deleted, by sandbox and object, children first; else the run\'s; malformed sets left out', () => {
    const set = (count, over = {}) => ({ run_id: 'r', run_tag: 't', object: 'Gift__c', count, sandbox: 'example-dev1', position: 0, left_after_stop: false,
      recorded_at: '2026-11-27T10:00:00Z', deleted_by: null, ...over });
    const kept = (...lines) => ({ kept: lines, left: [] });
    expect(keptTestLines(keeping({ kept_test_records: [set(4)] }))).toEqual(kept('4 TEST records of Gift__c kept in example-dev1.'));
    expect(keptTestLines(keeping({ kept_test_records: [set(4), set(3, { run_id: 's' })] }))).toEqual(kept('7 TEST records of Gift__c kept in example-dev1.'));
    expect(keptTestLines(keeping({ kept_test_records: [set(1)] }))).toEqual(kept('1 TEST record of Gift__c kept in example-dev1.'));
    expect(keptTestLines(keeping({ kept_test_records: [set(1200), set(3, { deleted_by: 'x' }), set(0), set(2.5), { count: 2 }] })))
      .toEqual(kept('1,200 TEST records of Gift__c kept in example-dev1.'));
    expect(keptTestLines(keeping({ kept_test_records: [set(2), set(3, { sandbox: 'other-dev' })] })))
      .toEqual(kept('2 TEST records of Gift__c kept in example-dev1.', '3 TEST records of Gift__c kept in other-dev.'));
    // Per object, merged across runs, children first (each run's own order), whatever order they were recorded in.
    expect(keptTestLines(keeping({ kept_test_records: [set(1, { object: 'Account', position: 1 }), set(2, { object: 'Case', position: 0 }),
      set(3, { run_id: 's', object: 'Account', position: 1 })] })))
      .toEqual(kept('2 TEST records of Case kept in example-dev1.', '4 TEST records of Account kept in example-dev1.'));
    // A set recorded before M2b (no object) counts as the request's operation object.
    expect(keptTestLines(keeping({ kept_test_records: [{ run_id: 'o', count: 2, sandbox: 'example-dev1', deleted_by: null }] })))
      .toEqual(kept(`2 TEST records of ${keeping().operation.object} kept in example-dev1.`));
    // The run's own kept_test_records, revision 24's shape only, when nothing is recorded.
    expect(keptTestLines(keeping(), { kept_test_records: { sandbox: 'example-dev1', objects: [{ object: 'Case', count: 2 }, { object: 'Gift__c', count: 3 }] } }))
      .toEqual(kept('2 TEST records of Case kept in example-dev1.', '3 TEST records of Gift__c kept in example-dev1.'));
    expect(keptTestLines(keeping(), { kept_test_records: { count: 5, sandbox: 'example-dev1' } })).toBeNull();
    expect(keptTestLines(keeping())).toBeNull();
    expect(keptTestLines(dataop({ kept_test_records: [set(4)] }))).toBeNull();
    // Cold review: once every recorded set is deleted, the run's own set never brings the line back.
    expect(keptTestLines(keeping({ kept_test_records: [set(4, { deleted_by: 'd' })] }),
      { kept_test_records: { sandbox: 'example-dev1', objects: [{ object: 'Gift__c', count: 4 }] } })).toBeNull();
  });
  test('2.rp1 Q50: what a stop at the rehearsal left reads "left after the stop", apart from what was kept on purpose', () => {
    const set = (object, count, position, left) => ({ run_id: 'r', run_tag: 't', object, count, sandbox: 'example-dev1', position, left_after_stop: left,
      recorded_at: '2026-11-27T10:00:00Z', deleted_by: null });
    expect(keptTestLines(precheck({ kept_test_records: [set('Gift__c', 2, 0, true), set('Account', 1, 1, true)] }))).toEqual({
      kept: [], left: ['2 TEST records of Gift__c left after the stop in example-dev1.', '1 TEST record of Account left after the stop in example-dev1.'] });
    expect(keptTestLines(keeping({ kept_test_records: [set('Gift__c', 4, 0, false), { ...set('Gift__c', 2, 0, true), run_id: 's' }] }))).toEqual({
      kept: ['4 TEST records of Gift__c kept in example-dev1.'], left: ['2 TEST records of Gift__c left after the stop in example-dev1.'] });
    // The run's own, on a pre-check without keep_test_records: left after the stop.
    expect(keptTestLines(precheck(), { kept_test_records: { sandbox: 'example-dev1', objects: [{ object: 'Gift__c', count: 2 }] } })).toEqual({
      kept: [], left: ['2 TEST records of Gift__c left after the stop in example-dev1.'] });
  });
  test('2.rp1 Q57: keptByObject merges by object, children first, as switchboard_kept_by_object; keptBodyOk is revision 24\'s shape', () => {
    const s = (object, count, position, over = {}) => ({ run_id: 'r', object, count, sandbox: 'sb', position, deleted_by: null, ...over });
    // The migration's smoke check, the same sets and the same answer.
    expect(keptByObject([s('Account', 1, 1), s('Gift__c', 2, 0), s('Gift__c', 3, 0, { run_id: 'b' }), s('Gift__c', 9, 0, { deleted_by: 'x' }),
      { run_id: 'd', count: 4, sandbox: 'sb', deleted_by: null }], 'Opportunity'))
      .toEqual([{ object: 'Gift__c', count: 5 }, { object: 'Account', count: 1 }, { object: 'Opportunity', count: 4 }]);
    expect(keptByObject(null, 'Gift__c')).toEqual([]);
    // Cold review: a parent alone at position 0 in a later run still comes after the child an earlier run cleaned up first.
    expect(keptByObject([s('Gift__c', 2, 0), s('Account', 1, 1), s('Account', 1, 0, { run_id: 'b' })], 'Gift__c'))
      .toEqual([{ object: 'Gift__c', count: 2 }, { object: 'Account', count: 2 }]);
    // Children first through a chain across runs: Case before Gift__c (run b), Gift__c before Account (run a).
    expect(keptByObject([s('Gift__c', 1, 0), s('Account', 1, 1), s('Case', 1, 0, { run_id: 'b' }), s('Gift__c', 1, 1, { run_id: 'b' })], 'Gift__c'))
      .toEqual([{ object: 'Case', count: 1 }, { object: 'Gift__c', count: 2 }, { object: 'Account', count: 1 }]);
    // Runs in opposite orders: the name decides.
    expect(keptByObject([s('Gift__c', 1, 0), s('Account', 1, 1), s('Account', 1, 0, { run_id: 'b' }), s('Gift__c', 1, 1, { run_id: 'b' })], 'Gift__c'))
      .toEqual([{ object: 'Account', count: 2 }, { object: 'Gift__c', count: 2 }]);
    // A position that is not a whole number gives no order; deleted_by counts as deleted unless null or missing, as `is null`.
    expect(keptByObject([s('Gift__c', 1, 0.5), s('Account', 1, 1), s('Case', 1, 0, { deleted_by: '' })], 'Gift__c'))
      .toEqual([{ object: 'Account', count: 1 }, { object: 'Gift__c', count: 1 }]);
    expect(keptBodyOk({ sandbox: 'sb', objects: [{ object: 'Case', count: 1 }] })).toBe(true);
    for (const bad of [{ count: 4, sandbox: 'sb' }, { sandbox: 'sb', objects: [] }, { sandbox: 'sb', objects: [{ object: 'A', count: 1 }, { object: 'a', count: 1 }] },
      { sandbox: 'sb', objects: [{ object: 'A', count: 0 }] }, { sandbox: ' ', objects: [{ object: 'A', count: 1 }] }, { sandbox: 'sb', objects: [{ object: 'A', count: 1, x: 1 }] }]) {
      expect(keptBodyOk(bad)).toBe(false);
    }
  });
});

describe('s34 (O24): the delete sandbox test data page', () => {
  const SB = { alias: 'example-dev1', org_type: 'sandbox', role: 'target' };
  const del = (over = {}) => ({
    page: 'delete_test_data', project_code: 'demo-x1y', run_tag: 'demo-x1y-s9-ab12', headline: 'DELETE SANDBOX TEST DATA',
    problem: { label: 'P1a', sentence: 'The rehearsal kept its TEST records.' }, side_effects: 'None.',
    orgs: [SB], operation: { kind: 'delete', object: 'Gift__c', object_label: 'Gift' }, counts: { expected: 7, by_object: [{ object: 'Gift__c', count: 7 }] },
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
  test('2.rp1 Q57: counts.by_object, by object, children first, adding up to counts.expected; only on a delete page', () => {
    const add = 'Add counts.by_object: [{object, count}], 1 to 10 objects, each once, children first, each count a whole number from 1 to 999,999,999, the TEST records the pre-check kept by object.';
    for (const bo of [undefined, [], [{ object: 'Gift__c', count: 0 }], [{ object: 'Gift__c', count: 2.5 }], [{ object: ' ', count: 7 }],
      [{ object: 'Gift__c', count: 7, x: 1 }], [{ object: 'Gift__c', count: 3 }, { object: 'gift__c', count: 4 }], { Gift__c: 7 },
      Array.from({ length: 11 }, (_, i) => ({ object: `O${i}`, count: 1 }))]) {
      expect(rp(del({ counts: { expected: 7, by_object: bo } }))).toContain(add);
    }
    expect(rp(del({ counts: { expected: 7, by_object: [{ object: 'Case', count: 3 }, { object: 'Gift__c', count: 3 }] } })))
      .toContain('Fix counts.by_object: its counts add up to counts.expected.');
    const two = del({ counts: { expected: 7, by_object: [{ object: 'Case', count: 3 }, { object: 'Gift__c', count: 4 }] } });
    expect(rp(two)).toEqual([]);
    expect(deleteObjectsView(two)).toEqual([{ object: 'Case', count: 3 }, { object: 'Gift__c', count: 4 }]);
    expect(whatChanges(two)).toBe('Deletes up to 7 TEST records of Case and Gift__c that pre-check run demo-x1y-s3-ef56 kept in example-dev1.');
    // Cold review: one object that is not the operation's is named as by_object names it.
    expect(whatChanges(del({ counts: { expected: 7, by_object: [{ object: 'Account', count: 7 }] } })))
      .toBe('Deletes up to 7 TEST records of Account that pre-check run demo-x1y-s3-ef56 kept in example-dev1.');
    expect(deleteObjectsView(precheck())).toBeNull();
    expect(rp(precheck({ counts: { expected: 7, by_object: [{ object: 'Gift__c', count: 7 }] } })))
      .toContain('Leave counts.by_object out: only a delete page counts the kept TEST records by object.');
  });
  test('its words: sandbox banner only, "up to", the label, the undo line, the phase header, after you approve', () => {
    expect(bannerLines(del())).toEqual({ production: null, sandbox: 'This deletes up to 7 TEST records. Nothing else changes.' });
    expect(countSentence(del())).toBe('This deletes up to 7 TEST records of Gift (Gift__c) in example-dev1.');
    // s27 fix 1: several objects, each with its count, children first; one other object by its own name.
    expect(countSentence(del({ counts: { expected: 4, by_object: [{ object: 'Case', count: 1 }, { object: 'Gift__c', count: 2 }, { object: 'Account', count: 1 }] } })))
      .toBe('This deletes up to 4 TEST records (1 of Case, then 2 of Gift__c, then 1 of Account) in example-dev1.');
    expect(countSentence(del({ counts: { expected: 1, by_object: [{ object: 'Account', count: 1 }] } })))
      .toBe('This deletes up to 1 TEST record of Account in example-dev1.');
    // Cold review: a malformed or missing by_object falls back to the label form.
    for (const by of [[], [{ object: 'Gift__c', count: 0 }], undefined]) {
      expect(countSentence(del({ counts: { expected: 7, by_object: by } }))).toBe('This deletes up to 7 TEST records of Gift (Gift__c) in example-dev1.');
    }
    expect(phaseWord('fail')).toBe('finished: FAIL');
  });
  test('2.rp1 s28: kept or left after the stop, from the preview\'s test_data_sets; a mix names each object', () => {
    const set = (object, count, left, over = {}) => ({ run_id: 'r', object, count, sandbox: 'example-dev1', position: 0, left_after_stop: left, ...over });
    // No sets from the preview: today's words.
    expect(deleteLeftWording(del())).toBeNull();
    expect(deleteStatesView(del({ test_data_sets: [] }))).toBeNull();
    expect(selectedByText(del())).toBe('The TEST records pre-check run demo-x1y-s3-ef56 kept, by the Ids saved on your PC.');
    // All kept; a set from before M2b (no object, no flag) is the operation's object, kept.
    const kept = del({ test_data_sets: [set('Gift__c', 4, false), { run_id: 'o', object: null, count: 3, sandbox: 'example-dev1', position: null, left_after_stop: false }] });
    expect(deleteStatesView(kept)).toEqual([{ object: 'Gift__c', count: 7, kept: 7, left: 0 }]);
    expect(countSentence(kept)).toBe('This deletes up to 7 TEST records of Gift (Gift__c) kept in example-dev1.');
    // All left after the stop.
    const left = del({ test_data_sets: [set('Gift__c', 7, true)] });
    expect(countSentence(left)).toBe('This deletes up to 7 TEST records of Gift (Gift__c) left after the stop in example-dev1.');
    expect(whatChanges(left)).toBe('Deletes up to 7 TEST records of Gift (Gift__c) that pre-check run demo-x1y-s3-ef56 left after the stop in example-dev1.');
    expect(selectedByText(left)).toBe('The TEST records pre-check run demo-x1y-s3-ef56 left after the stop, by the Ids saved on your PC.');
    // One object, a mix: its two counts.
    const mix = del({ test_data_sets: [set('Gift__c', 4, false), set('Gift__c', 3, true, { run_id: 's' })] });
    expect(countSentence(mix)).toBe('This deletes up to 7 TEST records of Gift (Gift__c), 4 kept and 3 left after the stop, in example-dev1.');
    expect(whatChanges(mix)).toBe('Deletes up to 7 TEST records of Gift (Gift__c) that pre-check run demo-x1y-s3-ef56 kept or left after the stop in example-dev1: 4 kept and 3 left after the stop.');
    expect(selectedByText(mix)).toBe('The TEST records pre-check run demo-x1y-s3-ef56 kept or left after the stop (4 kept and 3 left after the stop), by the Ids saved on your PC.');
    // Two objects, each its own: named each.
    const two = del({ counts: { expected: 7, by_object: [{ object: 'Case', count: 3 }, { object: 'Gift__c', count: 4 }] },
      test_data_sets: [set('Case', 3, true), set('Gift__c', 4, false, { position: 1 })] });
    expect(countSentence(two)).toBe('This deletes up to 7 TEST records (3 of Case left after the stop, then 4 of Gift__c kept) in example-dev1.');
    // Another page never has them.
    expect(deleteStatesView(precheck({ test_data_sets: [set('Gift__c', 4, true)] }))).toBeNull();
    // Cold review: a set of an object the page doesn't name, or an object with no set: today's words.
    expect(deleteStatesView(del({ test_data_sets: [set('Gift__c', 4, false), set('Account', 1, true)] }))).toBeNull();
    expect(deleteStatesView(del({ counts: { expected: 7, by_object: [{ object: 'Case', count: 3 }, { object: 'Gift__c', count: 4 }] },
      test_data_sets: [set('Gift__c', 4, false)] }))).toBeNull();
    // Malformed sets are skipped; none left: today's words.
    expect(deleteStatesView(del({ test_data_sets: [5, { object: 'Gift__c', count: 2.5 }] }))).toBeNull();
    // A two-object mix: no brackets inside brackets.
    const mix2 = del({ counts: { expected: 4, by_object: [{ object: 'Gift__c', count: 3 }, { object: 'Account', count: 1 }] },
      test_data_sets: [set('Gift__c', 1, true), set('Gift__c', 2, false, { run_id: 's' }), set('Account', 1, false, { run_id: 's', position: 1 })] });
    expect(countSentence(mix2)).toBe('This deletes up to 4 TEST records (3 of Gift__c: 2 kept and 1 left after the stop; then 1 of Account kept) in example-dev1.');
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
  test('on a delete or undelete a file is refused, with the reason; an update by file uses values.per_row (7b.1 s6)', () => {
    expect(rp(precheck({ selected_by: byFile }))).toEqual(['Fix operation.values: an update selected by a file uses per_row.']);
    expect(rp(precheck({ selected_by: byFile, operation: { kind: 'delete', object: 'Gift' } }))).toContain('Fix selected_by.kind: a file of rows selects only for an insert, upsert, update (values.per_row) or multi; a delete picks records that exist, so use soql or ids.');
    // s51: an undelete is refused for what it is.
    expect(rp(precheck({ selected_by: byFile, operation: { kind: 'undelete', object: 'Gift' } }))).toContain(NO_UNDELETE);
  });
  test('"Add selected_by" names file only where a file is allowed', () => {
    expect(rp(insert({}, { selected_by: undefined }))).toContain('Add selected_by: kind soql, ids or file, and its text.');
    expect(rp(precheck({ selected_by: undefined, operation: { kind: 'delete', object: 'Gift' }, undo: { cannot_undo: ['x.'] } })))
      .toContain('Add selected_by: kind soql or ids, and its text.');
  });
  test('a file selection needs its text, the file and the hash; sandbox_text is gone', () => {
    expect(rp(insert({}, { selected_by: { kind: 'file' } }))).toContain('Add selected_by.text: the rows the file holds, in words.');
    expect(rp(insert({ file: undefined, file_sha256: undefined }))).toEqual(['Add operation.file: the file of rows on the PC.', `Add operation.file_sha256: ${SHA_FIX}.`]);
    expect(rp(insert({ kind: 'upsert', external_id: 'R__c', file: undefined }, { counts: { expected: 12, total: 12, update: 2, create: 10 } })))
      .toEqual(['Add operation.file: the file of rows on the PC that selects the rows.']);
    // A file selection with no operation kind is told only to add the kind.
    expect(rp(insert({ kind: undefined })).filter((p) => /selected_by|operation\.kind/.test(p))).toEqual([expect.stringMatching(/^Add operation\.kind/)]);
    expect(rp(insert({ file_sha256: undefined }))).toEqual([`Add operation.file_sha256: ${SHA_FIX}.`]);
    expect(rp(insert({}, { selected_by: { ...byFile, sandbox_text: 'x' } })))
      .toEqual(['Leave selected_by.sandbox_text out: the rehearsal finds its TEST records by rehearsal.test_records.']);
  });
  test('file_sha256 in any other shape is refused, with the fix named', () => {
    for (const bad of [SHA.toUpperCase(), SHA.slice(1), `${SHA}0`, `${SHA.slice(1)}g`, ` ${SHA.slice(1)}`, 42, null]) {
      expect(rp(insert({ file_sha256: bad }))).toEqual([`Fix operation.file_sha256: ${SHA_FIX}.`]);
    }
    // An Id-list insert may send the hash; its shape is checked all the same, and a hash with no file is refused.
    expect(rp(insert({ file_sha256: 'abc' }, { selected_by: precheck().selected_by }))).toEqual([`Fix operation.file_sha256: ${SHA_FIX}.`]);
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
    const d = (sk, keep = false) => ({ operation: { kind: 'delete', object: 'Gift' },
      selected_by: { kind: sk, text: 'x', ...(sk === 'ids' ? { ids: ['a0B000000000001'] } : { where: 'A__c = 1' }) }, ...(keep ? { keep_test_records: true } : {}) });
    const KNOCK = ['count_children', 'check_blanked_links', 'check_blocking_links'];
    expect(rerunSteps('records', d('ids'))).toEqual(['count_listed', 'save_backup', ...KNOCK]);
    // 7b.1 s6 (contract 1): a WHERE change reruns the pre-check in full.
    const FULL = ['count_filter', 'login_can_delete', 'list_automation', 'save_backup', ...KNOCK, 'create_test', 'rehearse_operation'];
    expect(rerunSteps('records_filter', d('soql'))).toEqual([...FULL, 'delete_test']);
    expect(rerunSteps('records_filter', d('soql', true))).toEqual([...FULL, 'keep_test']);
    expect(rerunSteps('records_filter', d('soql'))).toEqual(precheckCodes(d('soql')));
    expect(rerunSteps('wording', d('ids'))).toEqual([]);
    // An update's lists are unchanged.
    expect(rerunSteps('records', { operation: { kind: 'update' }, selected_by: { kind: 'ids' } })).toEqual(['count_listed', 'count_filter', 'save_backup']);
    // Each list is a whole correction pages accepts.
    const changed = (edit_kind) => ({ edit_kind, reason: 'r', items: [{ what: 'w', old: 'a', new: 'b' }] });
    for (const [kind, sk, keep] of [['records', 'ids', false], ['records_filter', 'soql', false], ['records_filter', 'soql', true]]) {
      const base = del({ selected_by: d(sk).selected_by, ...(keep ? { keep_test_records: true } : {}) });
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
    page: 'undo', operation: op, counts, undo: undefined, undo_of: { run_tag: 'demo_gifts-x1y-s5-cd34', request_id: ID }, rehearsal: undefined,
    steps: ['skip_edited', 'login_can_write', 'automation_unchanged', 'type_count', 'write', 'read_back', 'save_results'].map((code) => ({ code })),
  });
  test('an update: puts back from the backup, as before', () => {
    expect(whatChanges(undo(dataop().operation))).toBe('Puts back up to 12 records of Gift from the latest backup of run demo_gifts-x1y-s5-cd34.');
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
    expect(whatChanges(r)).toBe('Puts back up to 30 updated Gift records from the latest backup of run demo_gifts-x1y-s5-cd34, and deletes up to 15 it created.');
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
  // 7b.1 s6: simulation.js's scenarios still use the old shapes, which s7 moves; until then these tests convert them.
  const REH = { test_records: [{ object: 'Gift__c', soql: "SELECT Id, Name FROM Gift__c WHERE Name LIKE 'TEST-%'" }], expect: { key_field: 'Name', pick: ['TEST-1'], skip: [] } };
  const to7b = (req) => {
    const x = JSON.parse(JSON.stringify(req));
    const o = x.operation ?? {};
    if (x.selected_by?.kind === 'filter') x.selected_by = { ...x.selected_by, kind: 'soql', where: "Stage__c = 'Open'" };
    if (x.selected_by?.kind === 'ids' && !x.selected_by.ids && !x.selected_by.ids_file) x.selected_by.ids = ['a0B000000000001'];
    if (x.selected_by) delete x.selected_by.sandbox_text;
    if ('field' in o || 'value' in o) {
      o.values = { one: { fields: { [o.field ?? 'X__c']: o.value ?? null } } };
      delete o.field; delete o.value;
    }
    if (Array.isArray(o.fields)) { o.writes = [{ object: o.object, operation: 'update', fields: o.fields }]; delete o.fields; }
    if (o.kind === 'logic' && ['precheck', 'dataop', 'correction'].includes(x.page)) x.batch_size = { size: 200, why: 'The default scope.' };
    if (['precheck', 'correction'].includes(x.page) && (x.steps ?? []).some((s) => s.code === 'rehearse_operation') && !x.rehearsal) x.rehearsal = REH;
    if (x.page === 'undo' && x.undo_of && !x.undo_of.request_id) x.undo_of.request_id = ID;
    return x;
  };
  const built = (name) => { const s = SCENARIOS[name].build(NOW); return { ...s, request: to7b(s.request) }; };
  const pre = () => built('pretend-precheck-logic').request;
  const op = (input = 'ids') => built(input === 'ids' ? 'pretend-dataop-logic-ids' : 'pretend-dataop-logic-search').request;
  const rem = () => built('pretend-remove-temp-code').request;
  const remFile = () => built('pretend-remove-temp-code-file-only').request;
  const texts = (r) => Object.fromEntries(groupedSteps(r).flatMap((g) => g.steps).map((s) => [s.code, s.text]));

  test('the scenarios are whole requests', () => {
    for (const r of [pre(), op('ids'), op('search'), rem()]) expect(rp(r)).toEqual([]);
  });
  test('O31: what changes, in the agreed words; 7b.1 s8 (item a): each write by its own object and operation', () => {
    expect(whatChanges(op())).toBe('On up to 1,240 records of Gift (Gift__c), the reviewed class GiftStageFixBatch sets Stage__c and Closed_Reason__c on them.');
    const several = built('pretend-precheck-logic-writes').request;
    expect(whatChanges({ ...op(), operation: several.operation })).toBe('On up to 1,240 records of Gift (Gift__c), the reviewed class GiftStageFixBatch sets Stage__c and Closed_Reason__c on them, '
      + 'creates Payment_Allocation__c records (setting Gift__c and Amount__c) and deletes Pledge_Reminder__c records.');
  });
  test('7b.1 s6 (contract 7): soql or ids, never a file; ids only with class.input ids', () => {
    expect(rp({ ...pre(), selected_by: { kind: 'ids', text: 'x', ids: ['a0B000000000001'] } })).toEqual([]);
    expect(rp({ ...op('search'), selected_by: { kind: 'ids', text: 'x', ids: ['a0B000000000001'] } }))
      .toContain('Fix selected_by.kind: with operation.class.input search the class finds its records by its own query, so select by soql.');
    expect(rp({ ...pre(), selected_by: { kind: 'file', text: 'x' } }))
      .toContain('Fix selected_by.kind: a logic run selects by soql or ids, never a file.');
  });
  test('7b.1 s6 (contracts 3, 7): operation.writes and batch_size are checked; the old fields are left out', () => {
    const r = pre();
    // W0 names the fields the scenario's prediction names.
    const W0 = r.operation.writes[0];
    const w = (writes) => rp({ ...r, operation: { ...r.operation, writes } });
    expect(w([W0, { object: 'Task', operation: 'insert', fields: ['Subject'] }, { object: 'Allocation__c', operation: 'delete' }])).toEqual([]);
    expect(w([W0, ...Array.from({ length: 19 }, (_, i) => ({ object: `O${i}__c`, operation: 'update', fields: ['A__c'] }))])).toEqual([]);
    const add = 'Add operation.writes: [{object, operation, fields}], 1 to 20 entries, every object, operation and field the class writes.';
    for (const bad of [undefined, [], [W0, ...Array.from({ length: 20 }, (_, i) => ({ object: `O${i}__c`, operation: 'update', fields: ['A__c'] }))]]) {
      expect(w(bad)).toContain(add);
    }
    const fix = (i) => `Fix operation.writes[${i}]: {object (an API name), operation insert, update or delete, fields (1 to 100 API names, none twice; none for a delete)}, nothing else.`;
    for (const bad of [{ object: 'Gift__c', operation: 'upsert', fields: ['A__c'] }, { object: 'Gift__c', operation: 'update', fields: [] },
      { object: 'Gift__c', operation: 'update' }, { object: 'Gift__c', operation: 'delete', fields: ['A__c'] }, { object: 'bad name', operation: 'update', fields: ['A__c'] },
      { object: 'Gift__c', operation: 'update', fields: ['A__c', 'A__c'] }, { object: 'Gift__c', operation: 'update', fields: Array.from({ length: 101 }, (_, i) => `F${i}__c`) },
      { object: 'Gift__c', operation: 'update', fields: ['A__c'], extra: 1 }]) {
      expect(w([W0, { ...bad, object: bad.object === 'Gift__c' ? 'Other__c' : bad.object }])).toEqual([fix(1)]);
    }
    expect(w([W0, { ...W0, fields: ['B__c'] }])).toEqual([`Fix operation.writes: ${W0.object} update is named twice.`]);
    expect(rp({ ...r, operation: { ...r.operation, fields: ['Stage__c'] } }))
      .toContain('Leave operation.fields out of a logic run: the class does the write, on what operation.writes declares.');
    expect(rp({ ...r, operation: { ...r.operation, field: 'Stage__c' } })).toContain("Leave operation.field and operation.value out: an update's values are operation.values.");
    expect(rp({ ...r, batch_size: undefined })).toEqual(["Add batch_size: {size, why}, the batch scope 1 to 200 and diagnosis's reason."]);
    expect(rp({ ...r, batch_size: { size: 1, why: 'One at a time: the trigger reprocesses each.' } })).toEqual([]);
    for (const b of [{ size: 0, why: 'w' }, { size: 201, why: 'w' }, { size: 1.5, why: 'w' }, { size: 1 }, { size: 1, why: 'w'.repeat(301) }, { size: 1, why: 'w', x: 1 }, 50]) {
      expect(rp({ ...r, batch_size: b })).toEqual(['Fix batch_size: {size (a whole number 1 to 200), why (1 to 300 characters)}, nothing else.']);
    }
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
    expect(rp({ ...built('dataop-update').request, code_review: r.code_review })).toContain('Leave code_review out: only a logic run has it.');
  });
  test('O33: the pre-check codes, in order; no rehearse_undo; 7b.1 s8 (item d): no check_search_count on ids input', () => {
    const IDS_PRE = logicPrecheckSteps('ids');
    expect(IDS_PRE).toEqual(LOGIC_PRECHECK_STEPS.filter((c) => c !== 'check_search_count'));
    expect(logicPrecheckSteps('search')).toEqual(LOGIC_PRECHECK_STEPS);
    expect(pre().steps.map((s) => s.code)).toEqual(IDS_PRE);
    expect(rp({ ...pre(), steps: LOGIC_PRECHECK_STEPS.map((code) => ({ code })) }).join(' ')).toMatch(/a logic run's pre-check with ids input is count_filter/);
    const swapped = [...IDS_PRE]; [swapped[4], swapped[5]] = [swapped[5], swapped[4]];
    expect(rp({ ...pre(), steps: swapped.map((code) => ({ code })) }).join(' ')).toMatch(/a logic run's pre-check with ids input is count_filter/);
    const withUndo = [...IDS_PRE.slice(0, -1), 'rehearse_undo', 'delete_test'];
    expect(rp({ ...pre(), steps: withUndo.map((code) => ({ code })) })).toContain('Fix steps[10]: a logic run has no rehearse_undo; its rehearsal ends with rehearse_remove.');
    // Logic codes on any other run are refused.
    const upd = built('precheck-ids').request;
    expect(rp({ ...upd, steps: [...upd.steps, { code: 'rehearse_remove' }] })).toContain('Fix steps[8]: rehearse_remove is for a logic run only.');
  });
  test('O33, O38, 7b.1 s8: the data operation codes in three phases; count_ids or count_search in Deploy and count', () => {
    expect(logicDataopPhases('ids')).toEqual({
      deploy_count: ['still_match_backup', 'login_can_write', 'automation_unchanged', 'validate_class', 'deploy_class', 'confirm_reviewed_code', 'count_ids'],
      start: ['type_count', 'upload_ids', 'write'],
      check_results: ['read_back', 'remove_class', 'delete_id_file', 'save_results'] });
    expect(logicDataopSteps('search')).toEqual(['still_match_backup', 'login_can_write', 'automation_unchanged', 'validate_class', 'deploy_class', 'confirm_reviewed_code',
      'count_search', 'type_count', 'write', 'read_back', 'remove_class', 'save_results']);
    expect(rp({ ...op('ids'), steps: logicDataopSteps('search').map((code) => ({ code })) }).join(' ')).toMatch(/with ids input is .*upload_ids/);
    expect(logicPhaseGroup('count_ids', 'ids')).toBe('Deploy and count');
    expect(logicPhaseGroup('upload_ids', 'ids')).toBe('Start');
    expect(logicPhaseGroup('delete_id_file', 'ids')).toBe('Check results');
    expect(logicPhaseGroup('delete_id_file', 'search')).toBeNull();
    // count_ids is a logic run's only.
    const upd = built('dataop-update').request;
    expect(rp({ ...upd, steps: [...upd.steps, { code: 'count_ids' }] }).join(' ')).toMatch(/count_ids is for a logic run only/);
  });
  test('O33: every step on a logic page is in its group, with a pill (s50: the words are the module\'s)', () => {
    // s40b: the Id file has its own step, on ids input only.
    expect(Object.keys(texts(op('ids')))).toContain('delete_id_file');
    expect(texts(op('search')).delete_id_file).toBeUndefined();
    // Every step on a logic page is in its group, with a pill.
    expect(groupedSteps(pre()).map((g) => g.group)).toEqual(['Production pre-check', 'Sandbox rehearsal']);
    // 7b.1 s8 (contract 7): grouped by the three requests.
    expect(groupedSteps(op()).map((g) => [g.group, g.steps.length])).toEqual([['Deploy and count', 7], ['Start', 3], ['Check results', 4]]);
  });
  test('O34: the prediction, at the rehearsal and at the read-back; a malformed one refused', () => {
    expect(predictedView(pre()).records[0]).toEqual({ label: 'TEST gift 1, paid in full', fields: [
      { name: 'Stage__c', before: 'Pledged', after: 'Received' }, { name: 'Closed_Reason__c', before: '(empty)', after: 'Paid in full' }] });
    expect(predictedView(op()).counts).toBe('Predicted counts: 1,240 before the run, 1,240 at the goal after it, 310 knock-on changes.');
    expect(predictedView({ ...op(), steps: op().steps.filter((s) => s.code !== 'read_back') })).toBeNull();
    const r = pre();
    expect(rp({ ...r, predicted: { ...r.predicted, test_records: [{ label: 'x', before: { Name: 'a' }, after: { Name: 'b' } }] } }).join(' ')).toMatch(/naming only fields operation\.writes names/);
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
    // 7b.1 s9 (slip a): a started logic run's Id file is deleted by Check results, the removal page the fallback.
    expect(idFileLeftLine(s.request, s.outcome)).toBe('the Id file dataop-ids:GiftStageFixBatch:demo_gift_campaign-x1y-s4-ab12 is still in production; Check results deletes it (or "Remove the temporary code", as its own run).');
    expect(idFileLeftLine(s.request, s.outcome, { status: 'succeeded', finished_at: '2026-12-04T10:00:00Z', ok: true, pass: true, found: {} }))
      .toMatch(/is still in production: Check results couldn't delete it; it still needs deleting, by "Remove the temporary code", as its own run\.$/);
    expect(idFileLeftLine(s.request, { ...s.outcome, job: undefined })).toMatch(/was left in production; it still needs deleting, by its own run\.$/);
    const left = built('pretend-logic-id-file-left');
    expect(idFileLeftLine(left.request, left.outcome)).toMatch(/^the Id file dataop-ids:GiftStageFixBatch:/);
    // 7b.1 s8: Start leaves the class in production for its job, so it shows as left until Check results removes it.
    expect(classKeptLine(left.request, left.outcome)).toMatch(/^temporary class GiftStageFixBatch and its test class are still in production; Check results removes them/);
    expect(classKeptLine(left.request, { ...left.outcome, job: undefined })).toBeNull();
    expect(idFileLeftLine(left.request, { ...left.outcome, id_file: 'deleted' })).toBeNull();
    expect(outcomeView(left.outcome).id_file).toBe('left');
    expect(classKeptLine(s.request, { ...s.outcome, class_kept: { name: 'X' } })).toBeNull();
    expect(classKeptLine(built('dataop-update').request, s.outcome)).toBeNull();
    const v = outcomeView(s.outcome);
    expect(v.job).toEqual({ id: '7075g00000XyZ12AAB', started_at: s.outcome.job.started_at, batches_done: 2, batches: 7, errors: 1 });
    expect(v.input).toBe('ids');
    expect(outcomeView({ job: { batches_done: 8, batches: 7, errors: 0 } })).toBeNull();
    // 7b.1 s8 (contract 7): the job {id, started_at} Start records; an Id that isn't one is left out.
    expect(outcomeView({ job: { id: '7075g00000XyZ12AAB', started_at: '2026-12-04T10:00:00Z' } }).job)
      .toEqual({ id: '7075g00000XyZ12AAB', started_at: '2026-12-04T10:00:00Z', batches_done: null, batches: null, errors: null });
    expect(outcomeView({ job: { id: 'not an id', started_at: 'x' } })).toBeNull();
  });
  test('O37: backup only, at least one cannot_undo, and no undo page', () => {
    expect(rp({ ...op(), undo: { ...op().undo, level: 'standard' } })).toContain('Fix undo.level: backup_only; a logic run is undone from the backup on your PC.');
    expect(rp({ ...op(), undo: { level: 'backup_only' } }).join(' ')).toMatch(/a logic run always has some/);
    const { undo: _u, ...u } = op();
    expect(rp({ ...u, page: 'undo', undo_of: { run_tag: 'x' }, steps: [{ code: 'write' }] }))
      .toContain('Fix page: a logic run has no undo page. Its undo is backup only: the backup on your PC, put back as a new request. No link was issued.');
  });
  test('O37: a code correction reruns the sandbox tests, the six rehearsal steps and the code review; a value edit is refused', () => {
    expect(rerunSteps('code', pre())).toEqual(['confirm_sandbox_code', 'run_sandbox_tests', ...logicPrecheckSteps('ids').slice(-5)]);
    expect(rerunSteps('code', op('search'))).toEqual(['confirm_sandbox_code', 'run_sandbox_tests', ...LOGIC_PRECHECK_STEPS.slice(-6)]);
    const fix = { ...pre(), page: 'correction', version: 2, steps: rerunSteps('code', pre()).map((code) => ({ code })),
      changed: { edit_kind: 'code', from_version: 1, reason: 'The batch skipped gifts with a trailing space.', items: [{ what: 'Code', old: 'a', new: 'b' }] } };
    expect(rp(fix)).toEqual([]);
    expect(rp({ ...fix, steps: [...fix.steps, { code: 'save_backup' }] })).toContain("Fix steps[7]: a code edit doesn't run save_backup again.");
    expect(rp({ ...fix, changed: { ...fix.changed, edit_kind: 'value' }, steps: [{ code: 'create_test' }] }))
      .toContain('Fix changed.edit_kind: a logic run has no value edit; the class sets the fields, on what its selection matches.');
    // s40b: a field edit is a code correction.
    expect(rp({ ...fix, changed: { ...fix.changed, edit_kind: 'field' }, steps: [{ code: 'create_test' }] }))
      .toContain('Fix changed.edit_kind: a logic run has no field edit; changing the fields changes the class, so it is a code correction (edit_kind code), with a new code review.');
  });
  test('s40b: a field edit on any other run is still a correction', () => {
    const upd = built('correction-field').request;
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
    // 7b.1 s6 (contract 1): a WHERE change reruns the pre-check in full, bar the sandbox tests (the code is unchanged).
    expect(rerunSteps('records_filter', pre())).toEqual(['count_filter', 'login_can_change', 'list_automation', 'save_backup', ...logicPrecheckSteps('ids').slice(-5)]);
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
  test('O38, 7b.1 s6 (contract 7): diagnosis chooses ids or search, at any count; the page says which', () => {
    expect(classInputLine(op('ids'))).toBe("The class is given the pre-check's 1,240 Ids.");
    expect(classInputLine(op('search'))).toBe('The class finds its own records; the run counts them first and stops unless the count is 62,000. A record changed since the pre-check stops the run.');
    expect(rp({ ...op('ids'), counts: { expected: 500_001, total: 500_001 } }).join(' ')).not.toMatch(/class\.input/);
    expect(rp({ ...op('search'), counts: { expected: 1, total: 1 } }).join(' ')).not.toMatch(/class\.input/);
  });
  test('O39: the write needs the sandbox tests and the code review in use', () => {
    expect(writeChecks(op())).toEqual([...WRITE_CHECKS, 'tests', 'code_review']);
    expect(writeChecks(built('dataop-update').request)).toEqual(WRITE_CHECKS);
    expect(statusFromEvidence(op()).phases[0].state).toBe('passed');
    expect(statusFromEvidence({ ...op(), evidence: op().evidence.filter((e) => e.check !== 'tests') }).phases[0].state).toBe('waiting');
  });
  test('the rerun of a logic run\'s pre-check is its own pre-check', () => {
    expect(precheckCodes(op())).toEqual(logicPrecheckSteps('ids'));
    expect(precheckCodes(op('search'))).toEqual(LOGIC_PRECHECK_STEPS);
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
    expect(rp({ ...built('dataop-update').request, removal_of: r.removal_of }))
      .toContain('Leave removal_of out: only a removal page names the logic run whose temporary code it removes.');
    expect(rp({ ...built('dataop-update').request, operation: r.operation }).join(' ')).toMatch(/remove_class is the removal page's/);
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

describe('7b.1 s7: what a run page shows of contract sections 1 to 8', () => {
  const NOW = Date.parse('2026-12-04T12:00:00Z');
  const ended = { consumed_at: '2026-12-04T11:00:00Z', picked_up_at: '2026-12-04T11:01:00Z', finished_at: '2026-12-04T11:05:00Z', status: 'succeeded', ok: true, pass: false };
  const H = 'b'.repeat(64);
  test('selectionView: the WHERE in full, the Ids inline, or the Id file; nothing on an undo or a malformed selection', () => {
    expect(selectionView(precheck({ selected_by: { kind: 'soql', text: 'Spring', where: "Source__c = 'Spring'\n AND Amount__c > 0" } })))
      .toEqual({ kind: 'soql', object: 'Gift', where: "Source__c = 'Spring'\n AND Amount__c > 0" });
    expect(selectionView(precheck())).toEqual({ kind: 'ids', ids: ['a0B000000000001AAA', 'a0B000000000002'] });
    expect(selectionView(precheck({ selected_by: { kind: 'ids', text: 'x', ids_file: { path: 'ids.csv', sha256: H, count: 12400 } } })))
      .toEqual({ kind: 'ids_file', path: 'ids.csv', count: 12400, sha256: H });
    expect(selectionView(precheck({ selected_by: { kind: 'soql', text: 'x', where: 'SELECT Id FROM Gift' } }))).toBeNull();
    expect(selectionView(precheck({ page: 'undo' }))).toBeNull();
    expect(selectionView(precheck({ selected_by: { kind: 'file', text: 'rows' } }))).toBeNull();
  });
  test('valuesView: values.one with null as blank, or per_row with its file, columns, row count and checksum', () => {
    expect(valuesView(precheck({ operation: { kind: 'update', object: 'Gift', values: { one: { fields: { A__c: 'x', B__c: null, C__c: 3, D__c: false } } } } })))
      .toEqual({ one: [{ field: 'A__c', value: '"x"', blank: false }, { field: 'B__c', value: 'blank', blank: true },
        { field: 'C__c', value: '3', blank: false }, { field: 'D__c', value: 'false', blank: false }] });
    expect(valuesView(dataop({ operation: { kind: 'update', object: 'Gift', values: { per_row: { file: 'rows.csv', columns: ['Id', 'A__c'], sha256: H } } },
      selected_by: { kind: 'file', text: 'rows' } }))).toEqual({ per_row: { file: 'rows.csv', columns: ['Id', 'A__c'], rows: 45, sha256: H } });
    expect(valuesView(precheck({ operation: { kind: 'insert', object: 'Gift', file: 'p.csv' } }))).toBeNull();
    expect(valuesView(precheck({ operation: { kind: 'update', object: 'Gift', values: { one: { fields: {} } } } }))).toBeNull();
  });
  test('checkView: read-back by default, or the separate query and its reason; none on an undo, a delete or a multi', () => {
    expect(checkView(dataop())).toEqual({ mode: 'read_back', default: true });
    expect(checkView(dataop({ check: { mode: 'read_back' } }))).toEqual({ mode: 'read_back', default: false });
    expect(checkView(dataop({ check: { mode: 'separate', query: 'SELECT COUNT() FROM Gift', reason: ' A trigger rewrites it. ' } })))
      .toEqual({ mode: 'separate', query: 'SELECT COUNT() FROM Gift', reason: 'A trigger rewrites it.' });
    expect(checkView(dataop({ check: { mode: 'separate', query: 'DELETE x', reason: 'r' } }))).toBeNull();
    expect(checkView(dataop({ page: 'undo' }))).toBeNull();
    expect(checkView(dataop({ operation: { kind: 'delete', object: 'Gift' } }))).toBeNull();
  });
  test('rehearsalView: set-up steps, the TEST records query and expect', () => {
    const tr = [{ object: 'Gift', soql: 'SELECT Id, Name FROM Gift' }, { object: 'Account', soql: 'SELECT Id FROM Account' }];
    expect(rehearsalView(precheck({ rehearsal: { setup: [{ insert: { object: 'Account', file: 'a.csv', sha256: H } }], test_records: tr,
      expect: { key_field: 'Name', pick: ['T1', 2], skip: [] } } }))).toEqual({ setup: [{ object: 'Account', file: 'a.csv', sha256: H }],
      test_records: tr, key_field: 'Name', pick: ['T1', '2'], skip: [] });
    expect(rehearsalView(precheck()).setup).toEqual([]);
    expect(rehearsalView(precheck({ rehearsal: { test_records: 'x', expect: {} } }))).toBeNull();
    // s21b (revision 22): the single SELECT no longer draws.
    expect(rehearsalView(precheck({ rehearsal: { ...precheck().rehearsal, test_records: 'SELECT Id, Name FROM Gift' } }))).toBeNull();
    expect(rehearsalView(precheck({ page: 'undo' }))).toBeNull();
  });
  const logic = (over = {}) => precheck({
    operation: { kind: 'logic', object: 'Gift__c', writes: [{ object: 'Gift__c', operation: 'update', fields: ['Stage__c', 'Closed__c'] },
      { object: 'Reminder__c', operation: 'delete' }] },
    batch_size: { size: 1, why: ' Not bulk-safe. ' }, ...over,
  });
  test("writesView and batchScopeLine: a logic run's writes and its scope line", () => {
    expect(writesView(logic())).toEqual(['Gift__c: update Stage__c and Closed__c', 'Reminder__c: delete']);
    expect(batchScopeLine(logic())).toBe('1 record per batch. Not bulk-safe.');
    expect(batchScopeLine(logic({ batch_size: { size: 200, why: 'Full batches.' } }))).toBe('200 records per batch. Full batches.');
    expect(batchScopeLine(logic({ batch_size: { size: 201, why: 'x' } }))).toBeNull();
    expect(writesView(precheck())).toBeNull();
    expect(batchScopeLine(precheck({ batch_size: { size: 1, why: 'x' } }))).toBeNull();
  });
  test('undoScopeLine names the request an undo undoes', () => {
    const u = (undoOf) => dataop({ page: 'undo', counts: { expected: 45, undo_up_to: 45 }, undo_of: { run_tag: 'r-s5', request_id: ID, ...undoOf } });
    expect(undoScopeLine(u({}))).toMatch(new RegExp(`^Undoes request ${ID}, run r-s5: up to 45 records\\.`));
    expect(undoScopeLine(u({ stopped: true, changed: 20 }))).toMatch(new RegExp(`^Run r-s5 \\(request ${ID}, stopped before it finished\\), so this undo covers only the 20 records`));
  });
  test('freshRetry (option B): a data operation stopped at the fresh count, nothing changed, checks in date', () => {
    const r = dataop({ evidence: [{ check: 'count', passed_at: '2026-12-04T09:00:00Z' }] });
    const out = (fresh, extra = {}) => ({ changed: 0, stopped: { already_changed: 0, fresh, ...extra } });
    expect(freshRetry(r, ended, out({ count: 47, inside_tolerance: true }), NOW)).toEqual({ count: 47, inside_tolerance: true });
    expect(freshRetry(r, ended, out({ count: 61, inside_tolerance: false }), NOW)).toEqual({ count: 61, inside_tolerance: false });
    expect(freshRetry(r, ended, out({ count: 47, inside_tolerance: true }, { already_changed: 3 }), NOW)).toBeNull();
    expect(freshRetry(r, ended, out({ count: 4.5, inside_tolerance: true }), NOW)).toBeNull();
    expect(freshRetry(r, ended, out({ count: 47 }), NOW)).toBeNull();
    expect(freshRetry(r, { ...ended, finished_at: null }, out({ count: 47, inside_tolerance: true }), NOW)).toBeNull();
    expect(freshRetry({ ...r, page: 'precheck' }, ended, out({ count: 47, inside_tolerance: true }), NOW)).toBeNull();
    expect(freshRetry(r, ended, out({ count: 47, inside_tolerance: true }), Date.parse('2026-12-06T12:00:00Z'))).toBeNull();
  });
  describe('2.rp1: the left-out list, a resend\'s outcome, the resend link\'s stop and the stop\'s reason', () => {
    const X = { Id: 'a0B5e00000AbCdEAA1', kind: 'edited', changed_by: 'Jo Smith', changed_at: '2026-11-23T14:02:11Z' };
    test('leftOutProblem keeps exactly {Id, kind, changed_by, changed_at}, at most LEFT_OUT_MAX', () => {
      expect(leftOutProblem([])).toBeNull();
      expect(leftOutProblem([X, { ...X, Id: 'a0B5e00000AbCdE', kind: 'gone' }, { ...X, kind: 'new' }, { ...X, kind: 'unknown', changed_at: '2026-11-23T14:02:11.123+01:00' }])).toBeNull();
      expect(LEFT_OUT_KINDS).toEqual(['gone', 'edited', 'new', 'unknown']);
      // s18c (Alex): Salesforce's +HHMM offset as well as Z and +HH:MM; a time it can't read is still refused.
      expect(leftOutProblem([{ ...X, changed_at: '2026-11-23T14:02:11.000+0000' }, { ...X, changed_at: '2026-11-23T14:02:11-0530' }])).toBeNull();
      expect(Date.parse('2026-11-23T14:02:11.000+0000')).toBe(Date.parse('2026-11-23T14:02:11Z'));
      // The page gets the strict form every browser parses (Safari may not read +0000 or 4 to 6 fraction digits).
      expect(isoStrict('2026-11-23T14:02:11.000+0000')).toBe('2026-11-23T14:02:11.000+00:00');
      expect(isoStrict('2026-11-23T14:02:11.123456-0530')).toBe('2026-11-23T14:02:11.123-05:30');
      expect(isoStrict('2026-11-23T14:02:11.5Z')).toBe('2026-11-23T14:02:11.500Z');
      expect(isoStrict('2026-11-23T14:02:11+05:30')).toBe('2026-11-23T14:02:11+05:30');
      expect(outcomeView({ stopped: { left_out: [{ ...X, changed_at: '2026-11-23T14:02:11.000+0000' }] } }).stopped.left_out[0].changed_at)
        .toBe('2026-11-23T14:02:11.000+00:00');
      expect(outcomeView({ resend: { backup_retaken: true, count: 1, left_out: [{ ...X, changed_at: '2026-11-23T14:02:11+0000' }] } }).resend.left_out[0].changed_at)
        .toBe('2026-11-23T14:02:11+00:00');
      for (const at of ['2026-11-23T14:02:11+000', '2026-11-23T14:02:11+00:0', '2026-11-23 14:02:11+0000', '2026-13-23T14:02:11+0000']) {
        expect(leftOutProblem([{ ...X, changed_at: at }])).toMatch(/^left_out\[0\]/);
      }
      expect(leftOutProblem('x')).toMatch(/^left_out must be a list of at most 10,000 records\.$/);
      expect(leftOutProblem(new Array(LEFT_OUT_MAX + 1).fill(X))).toMatch(/at most 10,000/);
      for (const bad of [{ ...X, Id: 'short' }, { ...X, Id: 'a0B5e00000AbCdE1' },{ ...X, kind: 'changed' }, { ...X, changed_by: ' ' }, { ...X, changed_by: 'x'.repeat(121) },
        { ...X, changed_at: 'yesterday' }, { ...X, Name: 'Gift' }, { Id: X.Id, kind: 'gone', changed_by: 'Jo' }, null]) {
        expect(leftOutProblem([X, bad], 'w.left_out')).toMatch(/^w\.left_out\[1\] must be \{Id/);
      }
    });
    test('outcomeView draws a left-out list whole or not at all, and a resend\'s outcome', () => {
      const stop = (leftOut) => outcomeView({ changed: 0, stopped: { already_changed: 0, fresh: { count: 43, inside_tolerance: true }, left_out: leftOut } }).stopped;
      expect(stop([X]).left_out).toEqual([X]);
      expect(stop([X, { ...X, Name: 'x' }]).left_out).toEqual([]);
      expect(outcomeView({ stopped: { left_out: [X] } }).stopped.left_out).toEqual([X]);
      expect(outcomeView({ changed: 43, resend: { backup_retaken: true, count: 43, left_out: [X] } }).resend).toEqual({ backup_retaken: true, count: 43, left_out: [X] });
      expect(outcomeView({ resend: { backup_retaken: false, count: 43, left_out: [] } }).resend).toEqual({ backup_retaken: false, count: 43, left_out: [] });
      for (const bad of [{ backup_retaken: 'yes', count: 43, left_out: [] }, { backup_retaken: true, count: -1, left_out: [] },
        { backup_retaken: true, count: 43 }, { backup_retaken: true, count: 43, left_out: [], extra: 1 }]) {
        expect(outcomeView({ resend: bad })).toBeNull();
        expect(resendResultProblem(bad)).toMatch(/^resend/);
      }
      expect(resendResultProblem({ backup_retaken: true, count: 43, left_out: [X] })).toBeNull();
    });
    test('resendStop: a resend link\'s stop, current only while it is the request\'s stop', () => {
      const outcome = { changed: 0, stopped: { already_changed: 0, fresh: { count: 43, inside_tolerance: false }, left_out: [X] } };
      expect(resendStop({ action_id: 'a', outcome, current: true })).toEqual({ count: 43, inside_tolerance: false, left_out: [X], current: true });
      expect(resendStop({ action_id: 'a', outcome, current: false }).current).toBe(false);
      expect(resendStop({ action_id: 'a', outcome: null, current: false })).toBeNull();
      expect(resendStop({ action_id: 'a', outcome: { stopped: { ...outcome.stopped, already_changed: 2 } }, current: true })).toBeNull();
      expect(resendStop(null)).toBeNull();
    });
    test('s18d resendShown: the fresh count in counts, the manifest, the type_count and write words and the headline', () => {
      const steps = [{ code: 'type_count', text: 'You type the count, 1,245, in the terminal.', group: 'Write' },
        { code: 'write', text: 'Write the 1,245 records of 11,245 seen; not 1,2450.', group: 'Write' },
        { code: 'read_back', text: 'Read back the 1,245 records.', group: 'After' }];
      const r = { page: 'dataop', headline: 'UPDATES 1,245 LIVE GIFTS', counts: { expected: 1245, total: 1245 },
        manifest: { counts: { records: 1245, update: 1245 }, steps } };
      const s = resendShown(r, 1203);
      expect(s.counts).toEqual({ expected: 1203, total: 1203 });
      expect(s.manifest.counts).toEqual({ records: 1203, update: 1245 });
      expect(s.manifest.steps.map((x) => x.text)).toEqual(['You type the count, 1,203, in the terminal.',
        'Write the 1,203 records of 11,245 seen; not 1,2450.', 'Read back the 1,245 records.']);
      expect(s.headline).toBe('UPDATES 1,203 LIVE GIFTS');
      expect(s.resend_shown).toBe(true);
      // The stored request is never changed, and a count that isn't one leaves it as it is.
      expect(r.counts.total).toBe(1245);
      expect(resendShown(r, null)).toBe(r);
      expect(resendShown(r, -1)).toBe(r);
      // s18d review: a number touching a letter, a hyphen, a colon or a decimal point is not the count; one ending a
      // sentence is.
      const t = (text) => resendShown({ counts: { total: 45 }, manifest: { steps: [{ code: 'write', text }] } }, 43).manifest.steps[0].text;
      expect(t('Write the 45 records at 10:45, ref tix-45a, prod45, 3.45 or 45.5; the count, 45.')).toBe('Write the 43 records at 10:45, ref tix-45a, prod45, 3.45 or 45.5; the count, 43.');
      expect(resendShown({ counts: { total: 45, expected: 44 }, headline: 'UPDATES 44 OF 45' }, 43).headline).toBe('UPDATES 43 OF 43');
      expect(afterApproveLines(s).join(' ')).toMatch(/asks you to type the count you typed here, 1,203\./);
      expect(afterApproveLines(r).join(' ')).toMatch(/asks you to type the count, 1,245\./);
    });
    test('stopReason: neutral words, naming the changed records only when the stop lists them', () => {
      // s18e (hub m65): the neutral sentence inside and outside the tolerance, with or without a list.
      expect(stopReason({ count: 43, inside_tolerance: true }, [X]))
        .toBe('Some records changed after the pre-check, so the count no longer matches. They are listed below. The checks found 43 records now, inside the failure tolerance.');
      expect(stopReason({ count: 1, inside_tolerance: false }, []))
        .toBe('Some records changed after the pre-check, so the count no longer matches. The checks found 1 record now, OUTSIDE the failure tolerance.');
      expect(stopReason({ count: 61, inside_tolerance: false }, [X])).toMatch(/^Some records changed after the pre-check, so the count no longer matches\. They are listed below\./);
      expect(stopReason(null, [X])).toBeNull();
      expect(stopReason({ count: 61, inside_tolerance: false }, [X])).not.toMatch(/diagnosis/);
      // Cold review s18e: no list, or not an array, says nothing about a list.
      expect(stopReason({ count: 2, inside_tolerance: true }, undefined)).not.toMatch(/listed below/);
      expect(stopReason({ count: 2, inside_tolerance: true }, 'x')).not.toMatch(/listed below/);
      // The resend's +0000 time reaches the page in the strict form (V8 reads +0000 anyway, so the page test can't see this).
      expect(outcomeView({ resend: { backup_retaken: true, count: 43, left_out: [X, { ...X, kind: 'new', changed_at: '2026-11-23T14:09:02.000+0000' }] } })
        .resend.left_out[1].changed_at).toBe('2026-11-23T14:09:02.000+00:00');
    });
  });
  test('checkResultsOffer and checkResultsFound (contract 7)', () => {
    const r = logic({ page: 'dataop' });
    // 7b.1 s8: Check results reads the job by its Id; a job with counts only isn't enough.
    const job = { job: { id: '7075g00000XyZ12AAB', started_at: '2026-12-04T11:02:00Z' } };
    expect(checkResultsOffer(r, ended, job, null)).toBe('offer');
    expect(checkResultsOffer(r, ended, { job: { batches_done: 7, batches: 7, errors: 0 } }, null)).toBeNull();
    expect(checkResultsOffer(r, ended, { changed: 0 }, null)).toBeNull();
    expect(checkResultsOffer(precheck({ page: 'dataop' }), ended, job, null)).toBeNull();
    expect(checkResultsOffer(r, null, job, null)).toBeNull();
    expect(checkResultsOffer(r, ended, job, { consumed_at: new Date(Date.now() - 60 * 1000).toISOString() })).toBeNull();
    expect(checkResultsOffer(r, ended, job, { ...ended, pass: true })).toBeNull();
    // Review (s8): one that finished with no pass may be asked again, as consume allows.
    expect(checkResultsOffer(r, ended, job, { ...ended, ok: true, pass: undefined })).toBe('again');
    expect(checkResultsOffer(r, ended, job, { ...ended, status: 'failed', ok: false })).toBe('again');
    expect(checkResultsOffer(r, ended, job, { consumed_at: '2026-12-04T10:00:00Z', failure_reason: 'expired_not_picked_up' })).toBe('again');
    const found = { job: { status: 'Completed', batches_done: 7, batches: 7, errors: 0 }, read_back: { checked: 9, matched: 8 }, removed: ['A', 'ATest'], id_file: 'deleted' };
    expect(checkResultsFound(found)).toEqual(found);
    expect(checkResultsFound({ job: { status: 'Nope', batches_done: 1, batches: 1, errors: 0 } })).toBeNull();
    expect(checkResultsFound({ read_back: { checked: 2, matched: 2 } })).toEqual({ job: null, read_back: { checked: 2, matched: 2 }, removed: null, id_file: null });
    expect(checkResultsFound(null)).toBeNull();
  });
  test('the result lines for a retyped count and for Check results', () => {
    expect(runRetriedLine(ID, 47, false)).toBe(`run ${ID} resent at count 47`);
    expect(runRetriedLine(ID, 47, true)).toBe(`SIMULATION run ${ID} resent at count 47`);
    expect(runCheckResultsLine(ID, false)).toBe(`run ${ID} check results`);
    expect(() => runCheckResultsLine('L1', false)).toThrow('not a link id');
    expect(runDeployCountLine(ID, false)).toBe(`run ${ID} deploy and count`);
    expect(runDeployCountLine(ID, true)).toBe(`SIMULATION run ${ID} deploy and count`);
  });
});

describe('7b.1 s8: the logic run in three phases, the backup retaken, and Check results marking what it removed gone', () => {
  const done = { consumed_at: '2026-12-04T11:00:00Z', picked_up_at: '2026-12-04T11:01:00Z', finished_at: '2026-12-04T11:05:00Z', status: 'succeeded', ok: true };
  const CLS = { name: 'GiftFix', test_class: 'GiftFixTest', input: 'ids' };
  const r = precheck({ page: 'dataop', counts: { expected: 1240, total: 1240 },
    operation: { kind: 'logic', object: 'Gift__c', writes: [{ object: 'Gift__c', operation: 'update', fields: ['Stage__c'] }], class: CLS } });
  const checks = [{ check: 'on_github', pass: true }, { check: 'class', pass: false, detail: 'Line 4 differs.' }, { check: 'meta_xml', pass: true }];
  test('deployCountFound: the count and the code checks, in their words; unknown checks left out', () => {
    expect(deployCountFound({ count: 1240, checks: [...checks, { check: 'other', pass: true }] })).toEqual({ count: 1240, deployed: false, checks: [
      { check: 'on_github', words: 'The reviewed commit is on GitHub, not only on your PC', pass: true, detail: null },
      // s8b: worded by its result.
      { check: 'class', words: "The class read back from production doesn't match the class at the reviewed commit", pass: false, detail: 'Line 4 differs.' },
      { check: 'meta_xml', words: "The class's -meta.xml read back (API version, status) matches the one at the reviewed commit", pass: true, detail: null }] });
    expect(deployCountFound({ count: 1, deployed: true, checks: [{ check: 'on_github', pass: false }, { check: 'meta_xml', pass: false }] })).toEqual({ count: 1, deployed: true, checks: [
      { check: 'on_github', words: 'The reviewed commit is not on GitHub', pass: false, detail: null },
      { check: 'meta_xml', words: "The class's -meta.xml read back (API version, status) doesn't match the one at the reviewed commit", pass: false, detail: null }] });
    expect(deployCountFound({ count: -1, checks: [] })).toBeNull();
    expect(deployCountFound(null)).toBeNull();
  });
  test('logicPhase: Deploy and count first, then Start once it passed; nothing while it runs; a moved count offers no Start', () => {
    expect(logicPhase(r, null)).toEqual({ phase: 'deploy', again: false });
    expect(logicPhase(r, { consumed_at: new Date(Date.now() - 60 * 1000).toISOString() })).toEqual({ phase: 'deploy_waiting' });
    expect(logicPhase(r, { ...done, finished_at: null })).toEqual({ phase: 'deploy_waiting' });
    expect(logicPhase(r, { ...done, pass: false, found: { count: 1240, checks } })).toEqual({ phase: 'deploy', again: true });
    expect(logicPhase(r, { ...done, status: 'failed', ok: false })).toEqual({ phase: 'deploy', again: true });
    expect(logicPhase(r, { consumed_at: '2026-12-04T10:00:00Z', failure_reason: 'expired_not_picked_up' })).toEqual({ phase: 'deploy', again: true });
    const passed = checks.map((c) => ({ ...c, pass: true }));
    expect(logicPhase(r, { ...done, pass: true, found: { count: 1240, checks: passed } })).toEqual({ phase: 'start', count: 1240, moved: false });
    expect(logicPhase(r, { ...done, pass: true, found: { count: 1251, checks: passed } })).toEqual({ phase: 'start', count: 1251, moved: true });
    // Review (s8): a pass with a failed or missing code check is no pass, as consume refuses Start; no count is moved.
    expect(logicPhase(r, { ...done, pass: true, found: { count: 1240, checks } })).toEqual({ phase: 'deploy', again: true });
    expect(logicPhase(r, { ...done, pass: true, found: { count: 1240, checks: passed.slice(1) } })).toEqual({ phase: 'deploy', again: true });
    expect(logicPhase(r, { ...done, pass: true, found: { checks: passed } })).toEqual({ phase: 'start', count: null, moved: true });
    // A plain simulation records no Deploy and count run, so it goes to Start; a pretend one doesn't.
    expect(logicPhase({ ...r, simulation: true }, null)).toEqual({ phase: 'start', count: 1240, moved: false });
    expect(logicPhase({ ...r, simulation: true, pretend: { scenario: 'x' } }, null)).toEqual({ phase: 'deploy', again: false });
    expect(logicPhase(dataop(), null)).toBeNull();
    expect(logicPhase({ ...r, page: 'precheck' }, null)).toBeNull();
  });
  test('s8b (hub m4) deployCountClassLine: a class Deploy and count deployed, until an outcome is recorded', () => {
    const passed = checks.map((c) => ({ ...c, pass: true }));
    const dc = { ...done, pass: true, found: { count: 1240, deployed: true, checks: passed } };
    const lead = 'temporary class GiftFix and its test class were deployed to production by Deploy and count, and stay there until removed';
    expect(deployCountClassLine(r, null, dc)).toBe(`${lead}: Start runs the batch with them; if it doesn't, they need removing, by "Remove the temporary code", as its own run.`);
    // Review (s8b): a FAIL (deployed, then read back) or a moved count offers no Start, so the line says so.
    const noStart = `${lead}: Start isn't offered, so they need removing, by "Remove the temporary code", as its own run (or Deploy and count again, if it is offered).`;
    expect(deployCountClassLine(r, null, { ...done, pass: false, found: { count: 1240, deployed: true, checks } })).toBe(noStart);
    expect(deployCountClassLine(r, null, { ...dc, found: { count: 1251, deployed: true, checks: passed } })).toBe(noStart);
    expect(deployCountClassLine(r, null, { ...dc, found: { count: 1240, checks: passed } })).toBeNull();
    expect(deployCountClassLine(r, null, null)).toBeNull();
    expect(deployCountClassLine(r, { job: { id: '7075g00000XyZ12AAB', started_at: '2026-12-04T10:00:00Z' } }, dc)).toBeNull();
    expect(deployCountClassLine(dataop(), null, dc)).toBeNull();
  });
  test('s8b afterApproveLines: a logic data operation is three requests, the count typed at Start', () => {
    expect(afterApproveLines(r)[1]).toMatch(/^Three requests, each by its own button\. Deploy and count first: .*nothing is written\. Then Start: you type the count, 1,240, and the batch job starts; .* Then Check results, once the batch job's email arrives\.$/);
  });
  test('backupRetakenLine: a data operation resent at a count says its backup was retaken', () => {
    expect(backupRetakenLine(dataop(), { ...done, pass: true, count: 47 })).toBe('Sent again at count 47, so the backup was retaken: the run backed up every record selected then, just before the write, and the undo restores from that latest backup.');
    // Review (s8): until the run passes it may still stop before the backup, so the line says it retakes it.
    expect(backupRetakenLine(dataop(), { ...done, count: 47 })).toBe('Sent again at count 47: this run retakes the backup of every record selected then, just before the write, and the undo restores from that latest backup.');
    expect(backupRetakenLine(dataop(), { consumed_at: new Date().toISOString(), count: 47 })).toMatch(/^Sent again at count 47: this run retakes the backup/);
    expect(backupRetakenLine(dataop(), done)).toBeNull();
    expect(backupRetakenLine(precheck(), { ...done, count: 47 })).toBeNull();
  });
  test('checkResultsGone: a passed Check results marks the class (with its test) and the Id file gone, each on its own', () => {
    const cr = (found, over = {}) => ({ ...done, pass: true, found, ...over });
    const outcome = { job: { id: '7075g00000XyZ12AAB', started_at: '2026-12-04T10:00:00Z' }, id_file: 'left' };
    expect(checkResultsGone(r, cr({ removed: ['GiftFix', 'GiftFixTest'], id_file: 'deleted' }))).toEqual({ class: true, id_file: true });
    expect(checkResultsGone(r, cr({ removed: ['GiftFix'], id_file: 'left' }))).toEqual({ class: false, id_file: false });
    expect(checkResultsGone(r, cr({ removed: ['GiftFix', 'GiftFixTest'], id_file: 'deleted' }, { pass: false }))).toEqual({ class: false, id_file: false });
    expect(checkResultsGone(r, null)).toEqual({ class: false, id_file: false });
    // The lines: both left before Check results; after a partial one, only what failed.
    expect(classKeptLine(r, outcome)).toMatch(/^temporary class GiftFix and its test class are still in production/);
    expect(idFileLeftLine(r, outcome)).toMatch(/^the Id file dataop-ids:GiftFix:/);
    const partial = cr({ removed: [], id_file: 'deleted' });
    expect(classKeptLine(r, outcome, partial)).not.toBeNull();
    expect(idFileLeftLine(r, outcome, partial)).toBeNull();
    const whole = cr({ removed: ['GiftFix', 'GiftFixTest'], id_file: 'deleted' });
    expect(classKeptLine(r, { ...outcome, class_kept: { name: 'GiftFix', why: 'stopped' } }, whole)).toBeNull();
    expect(idFileLeftLine(r, outcome, whole)).toBeNull();
  });
});
