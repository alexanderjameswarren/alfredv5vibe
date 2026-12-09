import { createElement as h } from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { codeReviewProblems, keptByObject, leftOutProblem, requestProblems, resendResultProblem } from './runContract';
import { DESKTOP_ANSWERS, SCENARIOS, reviewScenarioNames, reviewSimSource, scenarioNames, simManifest, simSource } from './simulation';
import { ANSWERS, simulatedState } from './desktopCheck';
import RunSimulation from './RunSimulation';

/** The page's one action button (Approve, the rerun or the resend), as RunPage.test.jsx finds it. */
// The action's label changes with the page, so it is found by its data-action mark rather than by role and name.
// eslint-disable-next-line testing-library/no-node-access
const hasAction = () => Boolean(document.querySelector('[data-action]'));

jest.mock('../../supabaseClient', () => ({ supabaseUrl: 'https://db.example', supabaseAnonKey: 'anon', supabase: { auth: {} } }));

/**
 * s6b: every scenario renders whole through the dev route, as the browser opens it, with the desktop ready and not
 * ready. Any render error, or any error React logs, fails the test, so a page that can't render is caught here.
 */
describe('every scenario renders through /run-sim/:scenario', () => {
  let errors;
  beforeEach(() => {
    errors = jest.spyOn(console, 'error').mockImplementation(() => {});
    global.fetch = jest.fn();
  });
  afterEach(() => {
    const logged = errors.mock.calls.length;
    const fetched = global.fetch.mock.calls.length;
    errors.mockRestore();
    delete global.fetch;
    expect(logged).toBe(0);
    expect(fetched).toBe(0);
  });
  const at = (path) => render(h(MemoryRouter, { initialEntries: [path] },
    h(Routes, null, h(Route, { path: '/run-sim/:scenario', element: h(RunSimulation) }))));

  test.each(scenarioNames().flatMap((name) => [[name, ''], [name, '?desktop=not_running']]))('%s%s', async (name, query) => {
    at(`/run-sim/${name}${query}`);
    // Settled on every page: the request and the desktop's first answer are both in.
    await waitFor(() => expect(screen.getByTestId('run-headline')).toHaveAttribute('data-settled', 'true'));
    expect(screen.getByTestId('run-simulation')).toBeInTheDocument();
    expect(screen.getByTestId('run-problem')).toBeInTheDocument();
    // "This run will:" on every page but one not offered (s51), which runs nothing and says why instead.
    expect(Boolean(screen.queryByTestId('run-will')) || Boolean(screen.queryByTestId('run-undo-closed'))).toBe(true);
    // The action and the red bar together, or neither; with the desktop not ready, never an action.
    expect(Boolean(screen.queryByTestId('run-approval-required'))).toBe(hasAction());
    expect(Boolean(query) && hasAction()).toBe(false);
  });

  test('an unknown scenario shows the list', async () => {
    at('/run-sim/list');
    expect(await screen.findByTestId('run-sim-list')).toBeInTheDocument();
    expect(screen.getByTestId('review-sim-list')).toBeInTheDocument();
  });

  // s9: the waiting and wrong-commit scenarios show no files; they have their own tests below.
  const SHOWN = reviewScenarioNames().filter((n) => !['review-waiting-for-diff', 'review-wrong-commit'].includes(n));
  test.each(SHOWN.flatMap((name) => [[name, ''], [name, '?desktop=not_running']]))('code review %s%s', async (name, query) => {
    at(`/run-sim/${name}${query}`);
    await waitFor(() => expect(screen.getByTestId('run-headline')).toHaveAttribute('data-settled', 'true'));
    expect(screen.getByTestId('review-findings')).toBeInTheDocument();
    expect(screen.getAllByTestId('review-file').length).toBeGreaterThan(0);
    expect(screen.queryByTestId('review-problems')).toBeNull();
    expect(Boolean(screen.queryByTestId('run-approval-required'))).toBe(hasAction());
    expect(Boolean(query) && hasAction()).toBe(false);
  });

  test("review-waiting-for-diff: says it waits for the helper's diff, shows no code, and Reviewed stays off", async () => {
    at('/run-sim/review-waiting-for-diff');
    await waitFor(() => expect(screen.getByTestId('run-headline')).toHaveAttribute('data-settled', 'true'));
    expect(screen.getByTestId('review-waiting')).toHaveTextContent("Waiting for the desktop helper's diff");
    expect(screen.queryByTestId('review-file')).toBeNull();
    expect(screen.queryByTestId('review-reviewed')).toBeNull();
    expect(hasAction()).toBe(false);
    expect(screen.getByTestId('review-commit')).toHaveTextContent(/^4f9c2ab71d03e5c8a1b2c3d4e5f60718293a4b5c$/);
  });

  test('review-wrong-commit: refused, saying the diff is at another commit', async () => {
    at('/run-sim/review-wrong-commit');
    expect(await screen.findByTestId('review-problems')).toHaveTextContent("The desktop helper's diff is at 9d8c7b6a5f4e3d2c1b0a99887766554433221100, not the reviewed commit 4f9c2ab71d03e5c8a1b2c3d4e5f60718293a4b5c");
    expect(screen.queryByTestId('review-file')).toBeNull();
    expect(hasAction()).toBe(false);
  });

  test('review-diff-statuses: one file of each status, labelled, with the rename naming its old path', async () => {
    at('/run-sim/review-diff-statuses');
    await waitFor(() => expect(screen.getByTestId('run-headline')).toHaveAttribute('data-settled', 'true'));
    const files = screen.getAllByTestId('review-file');
    expect(files.map((f) => f.getAttribute('data-status'))).toEqual(['added', 'modified', 'deleted', 'renamed']);
    expect(files.map((f) => within(f).getByTestId('review-file-labels').textContent)).toEqual([
      'Added file', 'Changed file · P3', 'Deleted file · P1a', 'Renamed from force-app/main/default/classes/GiftRerunTest.cls · P1a']);
    // A deleted file's note is on its old line.
    expect(within(files[2]).getByTestId('review-note')).toHaveTextContent("Claude's note, P1a, old line 3");
  });
});

describe('code review scenarios', () => {
  test.each(reviewScenarioNames().filter((n) => n !== 'review-wrong-commit'))('%s passes codeReviewProblems, every note on changed lines', async (name) => {
    const { review } = await reviewSimSource(name).load();
    expect(codeReviewProblems(review)).toEqual([]);
    expect(review.simulation).toBe(true);
    expect(review.commit_full).toMatch(/^[0-9a-f]{40}$/);
  });
});

describe('simulation', () => {
  test.each(scenarioNames())('%s is a whole request, marked as a simulation, from a sim source', async (name) => {
    const s = simSource(name, { now: Date.parse('2026-11-23T12:00:00Z') });
    // s28: a pretend scenario's kind is 'pretend', and only when its request carries pretend.
    expect(s.kind).toBe(SCENARIOS[name].kind ?? 'sim');
    const page = await s.load();
    // s50: a scenario made without its manifest, or with a wrong rerun_manifest, is refused for exactly that; s51: so
    // is a retired kind (a delete's undo, queued before the restores went).
    const why = SCENARIOS[name].noManifest ? /^Add (rerun_)?manifest:/ : SCENARIOS[name].manifests ? /^(Fix )?rerun_manifest/
      : SCENARIOS[name].retired ? /^A delete has no undo run: a restore is done by hand/ : null;
    const problems = requestProblems(page.request);
    if (why) {
      expect(problems.length).toBeGreaterThan(0);
      problems.forEach((p) => expect(p).toMatch(why));
    } else expect(problems).toEqual([]);
    expect(page.request.simulation).toBe(true);
    // The real source refuses it.
    expect(requestProblems(page.request, { real: true })[0]).toMatch(/simulation/);
    expect(page.link_id).toMatch(/^sim-[a-z0-9-]{1,40}$/);
    expect(typeof SCENARIOS[name].title).toBe('string');
  });

  test("2.rp1: the stop and resend scenarios carry left-out lists and resend outcomes the runner would keep", async () => {
    const now = Date.parse('2026-11-23T12:00:00Z');
    const stop = await simSource('dataop-stopped-left-out', { now }).load();
    expect(leftOutProblem(stop.outcome.stopped.left_out)).toBeNull();
    expect(stop.outcome.stopped.left_out).toHaveLength(2);
    expect(stop.resend).toBeNull();
    const link = await simSource('dataop-resend-link', { now }).load();
    expect(link.run).toBeNull();
    expect(link.outcome).toBeNull();
    expect(link.resend.current).toBe(true);
    expect(leftOutProblem(link.resend.outcome.stopped.left_out)).toBeNull();
    expect((await simSource('dataop-resend-link-replaced', { now }).load()).resend.current).toBe(false);
    const done = await simSource('dataop-resend-done', { now }).load();
    expect(resendResultProblem(done.outcome.resend)).toBeNull();
    // s18e: the finished resend link page, with at least two kinds and one +0000 time.
    const linkDone = await simSource('dataop-resend-link-done', { now }).load();
    expect(resendResultProblem(linkDone.outcome.resend)).toBeNull();
    expect(new Set(linkDone.outcome.resend.left_out.map((r) => r.kind)).size).toBeGreaterThanOrEqual(2);
    expect(linkDone.outcome.resend.left_out.some((r) => r.changed_at.endsWith('+0000'))).toBe(true);
    expect(typeof (await simSource('dataop-stopped-resent', { now }).load()).resent_at).toBe('string');
    // A resend link's count goes back with the reply, as the real source's does.
    expect(await simSource('dataop-resend-link', { now }).retryCount(43)).toEqual(expect.objectContaining({ sent: true, resent: true, count: 43 }));
  });

  test('s40: the logic scenarios are pretend runs, each on its own scenario name, and touch nothing', async () => {
    const names = ['pretend-precheck-logic', 'pretend-dataop-logic-ids', 'pretend-dataop-logic-search', 'pretend-logic-stopped', 'pretend-logic-id-file-left'];
    const seen = new Set();
    for (const name of names) {
      const s = simSource(name, { now: Date.parse('2026-11-28T12:00:00Z') });
      expect(s.kind).toBe('pretend');
      const { request } = await s.load();
      expect(request.operation.kind).toBe('logic');
      seen.add(request.pretend.scenario);
      // 7b.1 s6: diagnosis chooses the input; the search one selects by its WHERE, the others by the Id file.
      expect(request.operation.class.input).toBe(name === 'pretend-dataop-logic-search' ? 'search' : 'ids');
    }
    expect(seen.size).toBe(5);
    // s40b: the removal page, data runs' shape, whole and with only the Id file left, each its own pretend scenario.
    for (const name of ['pretend-remove-temp-code', 'pretend-remove-temp-code-file-only']) {
      const { request } = await simSource(name).load();
      expect(request.page).toBe('remove_temp_code');
      expect(request.operation.kind).toBe('remove_class');
      seen.add(request.pretend.scenario);
    }
    expect(seen.size).toBe(7);
  });

  test('s41d: the stop before upload_ids, the class-only and failed-file removals, and the records_filter correction are pretend', async () => {
    const seen = new Set();
    for (const name of ['pretend-logic-stopped-before-upload', 'pretend-remove-temp-code-class-only', 'pretend-remove-temp-code-id-file-left',
      'pretend-logic-correction-records-filter']) {
      const s = simSource(name, { now: Date.parse('2026-11-30T12:00:00Z') });
      expect(s.kind).toBe('pretend');
      const page = await s.load();
      expect(requestProblems(page.request)).toEqual([]);
      seen.add(page.request.pretend.scenario);
    }
    expect(seen).toEqual(new Set(['logic_stopped_before_upload', 'remove_class_no_file_ok', 'remove_class_id_file_left', 'logic_records_filter_ok']));
    // The stop before upload_ids keeps no Id file (as 261 keeps it), so its removal is the class-only page.
    const stop = await simSource('pretend-logic-stopped-before-upload').load();
    // s42b: 262 keeps id_file none as it stands.
    expect(stop.outcome.id_file).toBe('none');
    expect(stop.outcome.still_left).toEqual({ class: true, id_file: false });
    const cls = await simSource('pretend-remove-temp-code-class-only').load();
    expect(cls.request.steps.map((s) => s.code)).not.toContain('delete_id_file');
    // The correction keeps its sandbox tests in use and voids what it reruns.
    const corr = (await simSource('pretend-logic-correction-records-filter').load()).request;
    expect(corr.evidence.find((e) => e.check === 'tests').voided).toBeUndefined();
    expect(corr.evidence.filter((e) => e.voided).map((e) => e.check).sort()).toEqual(['automation', 'backup', 'count', 'login', 'rehearsal', 'sample']);
  });

  test("s57 (data runs' s52d): every removal page words delete_id_file and confirm_gone as the module does, start marker included", async () => {
    const FILE_STEP = "Delete the Id file dataop-ids:GiftStageFixBatch:demo_gift_campaign-x1y-s4-ab12 and the class's start marker from production.";
    const WITH_FILE = 'Confirm the class and its test class are gone, and, on its own, that the Id file is gone.';
    const NO_FILE = "Confirm the class and its test class are gone, then delete the class's start marker.";
    const shapes = new Set();
    for (const name of scenarioNames()) {
      const r = (await simSource(name).load()).request;
      const text = (code) => (r.manifest?.steps ?? []).find((s) => s.code === code)?.text;
      if (r.page !== 'remove_temp_code') {
        if (text('delete_id_file') !== undefined) expect(text('delete_id_file')).toBe('Delete id file.');
        if (text('confirm_gone') !== undefined) expect(text('confirm_gone')).toBe('Confirm gone.');
        continue;
      }
      const hasFile = r.steps.some((s) => s.code === 'delete_id_file');
      shapes.add(hasFile);
      if (hasFile) expect(text('delete_id_file')).toBe(FILE_STEP);
      expect(text('confirm_gone')).toBe(hasFile ? WITH_FILE : NO_FILE);
    }
    expect(shapes).toEqual(new Set([true, false]));
  });

  test('s13 (item 1): every removal page words find_kept_class, validate_removal and type_count plainly, no code names', async () => {
    const FILE = 'the Id file dataop-ids:GiftStageFixBatch:demo_gift_campaign-x1y-s4-ab12';
    let seen = 0;
    for (const name of scenarioNames()) {
      const r = (await simSource(name).load()).request;
      if (r.page !== 'remove_temp_code') continue;
      seen += 1;
      const text = (code) => (r.manifest?.steps ?? []).find((s) => s.code === code)?.text;
      const hasClass = r.steps.some((s) => s.code === 'remove_class');
      expect(text('find_kept_class')).toMatch(/^Check production for .+, and list any that are already gone\.$/);
      if (hasClass) {
        expect(text('find_kept_class')).toMatch(/^Check production for the class GiftStageFixBatch(,| and) its test class GiftStageFixBatchTest/);
        expect(text('validate_removal')).toBe('Check that removing the class GiftStageFixBatch and its test class GiftStageFixBatchTest would succeed in production, running the named tests. Nothing is removed yet.');
      } else {
        expect(text('find_kept_class')).toBe(`Check production for ${FILE}, and list any that are already gone.`);
      }
      for (const s of r.manifest.steps) expect(s.text).not.toMatch(/find_kept_class|Find kept class|Validate removal/);
      expect(text('type_count')).toMatch(/^You type how many of them are still in production, at most \d/);
    }
    expect(seen).toBeGreaterThan(2);
    const gone = await simSource('pretend-remove-temp-code-already-gone').load();
    expect(gone.run.summary).toBe('Nothing was left in production: the class, its test class and the Id file were already gone.');
  });

  test('s42b: the already-gone removal is pretend, passed, with test_count 0 and nothing left', async () => {
    const s = simSource('pretend-remove-temp-code-already-gone', { now: Date.parse('2026-11-30T12:00:00Z') });
    expect(s.kind).toBe('pretend');
    const page = await s.load();
    expect(requestProblems(page.request)).toEqual([]);
    expect(page.request.pretend.scenario).toBe('remove_class_already_gone');
    expect(page.run).toMatchObject({ ok: true, pass: true });
    expect(page.outcome.remove.test_count).toBe(0);
    expect(page.outcome.still_left).toEqual({ class: false, id_file: false });
  });

  test('s43b (263): the already-gone removals report already_gone with id_file none; the refused pre-check is pretend', async () => {
    const FILE = 'dataop-ids:GiftStageFixBatch:demo_gift_campaign-x1y-s4-ab12';
    const whole = await simSource('pretend-remove-temp-code-already-gone').load();
    expect(whole.outcome.remove).toEqual({ removed: [], already_gone: ['GiftStageFixBatch', 'GiftStageFixBatchTest', FILE], test_count: 0, id_file: 'none' });
    const s = simSource('pretend-remove-temp-code-file-already-gone');
    expect(s.kind).toBe('pretend');
    const file = await s.load();
    expect(requestProblems(file.request)).toEqual([]);
    expect(file.request.steps.map((x) => x.code)).toEqual(['find_kept_class', 'type_count', 'delete_id_file', 'confirm_gone', 'save_results']);
    expect(file.outcome.remove).toEqual({ removed: [], already_gone: [FILE], test_count: 0, id_file: 'none' });
    const p = simSource('pretend-precheck-logic-rehearsal-no-commit');
    expect(p.kind).toBe('pretend');
    const pre = await p.load();
    expect(requestProblems(pre.request)).toEqual([]);
    expect(pre.run).toMatchObject({ status: 'failed', ok: false });
    expect(pre.run.summary).toMatch(/^refused by the runner: the rehearsal check must carry commit: operation\.class\.commit \(4f9c2ab71d03e5c8\)/);
  });

  test('s30 (16.2), 7b.1 s7: every soql scenario has a WHERE with a fixed date, never a relative one, and no sandbox filter', async () => {
    const now = Date.parse('2026-11-23T12:00:00Z');
    const soql = [];
    for (const name of scenarioNames()) {
      const { request } = await simSource(name, { now }).load();
      expect([name, request.selected_by?.kind]).not.toEqual([name, 'filter']);
      expect(request.selected_by?.sandbox_text).toBeUndefined();
      if (request.selected_by?.kind === 'soql') soql.push([name, request]);
    }
    expect(soql.map(([n]) => n)).toEqual(expect.arrayContaining(['precheck-soql', 'precheck-rehearsal-setup', 'correction-records-filter',
      'correction-sandbox-filter', 'pretend-dataop-logic-search', 'pretend-logic-correction-records-filter']));
    for (const [, r] of soql) expect(r.selected_by.where).not.toMatch(/LAST_N_DAYS|TODAY|THIS_|NEXT_/);
    const plain = soql.find(([n]) => n === 'precheck-soql')[1];
    expect(plain.selected_by.where).toMatch(/CreatedDate < 2026-11-20T00:00:00Z/);
    expect(plain.selected_by.text).toMatch(/created before 20 November 2026/);
  });

  test('7b.1 s7: the new scenarios carry the contract parts they show', async () => {
    const load = async (name) => simSource(name).load();
    expect((await load('precheck-ids-file')).request.selected_by.ids_file.count).toBe(12400);
    expect((await load('precheck-ids')).request.selected_by.ids).toHaveLength(45);
    expect((await load('dataop-per-row')).request.operation.values.per_row.columns[0]).toBe('Id');
    expect((await load('dataop-check-separate')).request.check.mode).toBe('separate');
    expect((await load('precheck-rehearsal-setup')).request.rehearsal.setup).toHaveLength(2);
    const writes = (await load('pretend-precheck-logic-writes')).request;
    expect(writes.operation.writes.map((w) => w.object)).toEqual(['Gift__c', 'Payment_Allocation__c', 'Pledge_Reminder__c']);
    expect(writes.batch_size.size).toBe(1);
    expect((await load('dataop-stopped-fresh')).outcome.stopped.fresh).toEqual({ count: 47, inside_tolerance: true });
    expect((await load('dataop-stopped-fresh-outside')).outcome.stopped.fresh).toEqual({ count: 61, inside_tolerance: false });
    expect((await load('pretend-logic-check-results')).check_results).toBeNull();
    expect((await load('pretend-logic-check-results-done')).check_results.found.read_back).toEqual({ checked: 1240, matched: 1240 });
    for (const name of ['undo', 'undo-stopped', 'pretend-undo-insert', 'pretend-undo-upsert']) {
      const r = (await load(name)).request;
      expect([name, r.undo_of.request_id, r.rehearsal, r.check]).toEqual([name, '9e5f1a4c-2b3d-4e5f-8a6b-7c8d9e0f1a2b', undefined, undefined]);
    }
  });

  test('s34: the kept-records and delete page scenarios', async () => {
    const now = Date.parse('2026-11-23T12:00:00Z');
    const one = (await simSource('precheck-keep-test', { now }).load()).request;
    expect(one.keep_test_records).toBe(true);
    expect(one.steps.map((s) => s.code).at(-1)).toBe('keep_test');
    expect(one.kept_test_records).toHaveLength(1);
    const two = (await simSource('precheck-keep-test-two-sets', { now }).load()).request;
    expect(two.kept_test_records.map((k) => k.count)).toEqual([4, 3]);
    const del = (await simSource('delete-test-data', { now }).load()).request;
    // The delete page's count is every kept set of its pre-check, summed; by object, as the database merges them.
    expect(del.counts.expected).toBe(two.kept_test_records.reduce((a, k) => a + k.count, 0));
    expect(del.counts.by_object).toEqual(keptByObject(two.kept_test_records, two.operation.object));
    expect(requestProblems(del)).toEqual([]);
    // 2.rp1 M2b (Q50, Q57): the stopped pre-check's leftovers, and the two-object delete page for them.
    const left = (await simSource('precheck-left-after-stop', { now }).load()).request;
    expect(left.keep_test_records).toBeUndefined();
    expect(left.kept_test_records.every((k) => k.left_after_stop)).toBe(true);
    const del2 = (await simSource('delete-test-data-two-objects', { now }).load()).request;
    expect(del2.counts.by_object).toEqual(keptByObject(left.kept_test_records, left.operation.object));
    expect(del2.counts.expected).toBe(3);
    expect(requestProblems(del2)).toEqual([]);
    // s27 fix 4: consistent with its pre-check, which stopped at the rehearsal (FAIL).
    expect(del2.phases[0]).toMatchObject({ name: 'Pre-check and rehearsal', state: 'fail' });
    expect((await simSource('precheck-left-after-stop', { now }).load()).run).toMatchObject({ ok: true, pass: false, failed_check: 'rehearsal' });
    // s27 fix 2: the manifest reads and deletes every object, children first.
    // s28: the preview's sets are the pre-check's, by object as the page's counts.
    expect(del2.test_data_sets.every((k) => k.left_after_stop === true)).toBe(true);
    expect(keptByObject(del2.test_data_sets.map((k) => ({ ...k, deleted_by: null })), del2.operation.object)).toEqual(del2.counts.by_object);
    expect(del.test_data_sets.every((k) => k.left_after_stop === false)).toBe(true);
    expect(keptByObject(del.test_data_sets, del.operation.object)).toEqual(del.counts.by_object);
    const mix = (await simSource('delete-test-data-mixed', { now }).load()).request;
    expect(requestProblems(mix)).toEqual([]);
    expect(keptByObject(mix.test_data_sets, mix.operation.object)).toEqual(mix.counts.by_object);
    expect(mix.test_data_sets.map((k) => k.left_after_stop)).toEqual([true, false, false]);
    expect(mix.test_data_sets.every((k) => Object.keys(k).sort().join() === 'count,left_after_stop,object,position,run_id,sandbox')).toBe(true);
    const m2 = del2.manifest ?? simManifest(del2);
    expect(m2.identity_line).toContain("each object's description");
    expect(m2.reads).toEqual([{ org: 'example-dev1', what: 'Gift__c and Account records' }]);
    expect(m2.writes).toEqual([{ org: 'example-dev1', what: 'deletes Gift__c and Account records to the recycle bin' }]);
    expect(del.orgs).toEqual([{ alias: 'example-dev1', org_type: 'sandbox', role: 'target' }]);
    expect(del.selected_by).toBeUndefined();
    expect(simSource('delete-test-data-pretend').kind).toBe('pretend');
    expect((await simSource('delete-test-data-pretend', { now }).load()).request.pretend).toEqual({ scenario: 'delete_ok' });
  });

  test('an unknown scenario has no source', () => expect(simSource('nope')).toBeNull());

  test('desktop answers come in order, one per ask, the last repeating', async () => {
    const s = simSource('dataop-update', { desktop: ['no_extension', 'running'] });
    expect((await s.checkDesktop()).answer).toBe('no_extension');
    expect((await s.checkDesktop()).answer).toBe('running');
    expect((await s.checkDesktop()).answer).toBe('running');
    expect((await simSource('dataop-update').checkDesktop())).toEqual({ answer: 'running', panel: true, helper: true });
  });

  test('nothing leaves the browser', async () => {
    global.fetch = jest.fn();
    const s = simSource('dataop-update');
    await s.load();
    await s.checkDesktop();
    await s.approve();
    await s.cancel('x');
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test('every made-up answer has the same shape as a real one', async () => {
    for (const answer of DESKTOP_ANSWERS) {
      expect(await simSource('dataop-update', { desktop: [answer] }).checkDesktop()).toEqual(simulatedState(answer));
    }
    expect(DESKTOP_ANSWERS).toEqual(ANSWERS);
  });
});

describe("s38: a delete's pretend pre-check could back its data operation, as 259's queue compares them", () => {
  // 259 (switchboard_queue_run_request): the operation, the selection minus its sandbox filter, and the counts minus
  // total, expected, skipped and undo_up_to must all match; nulls count as left out.
  const strip = (o, keys) => Object.fromEntries(Object.entries(o ?? {}).filter(([k, v]) => !keys.includes(k) && v !== null && v !== undefined));
  test.each([['pretend-precheck-delete', 'dataop-delete']])('%s backs %s', (pre, op) => {
    const now = Date.now();
    const p = SCENARIOS[pre].build(now).request;
    const d = SCENARIOS[op].build(now).request;
    expect(strip(p.operation, [])).toEqual(strip(d.operation, []));
    expect(strip(p.selected_by, ['sandbox_text', 'not_rehearsed'])).toEqual(strip(d.selected_by, ['sandbox_text', 'not_rehearsed']));
    const cnt = ['total', 'expected', 'skipped', 'undo_up_to'];
    // A delete's knock-on counts too: until a migration lets them differ, the pre-check carries the data operation's.
    expect(strip(p.counts, cnt)).toEqual(strip(d.counts, cnt));
  });
});
