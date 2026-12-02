import { createElement as h } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { codeReviewProblems, requestProblems } from './runContract';
import { DESKTOP_ANSWERS, SCENARIOS, reviewScenarioNames, reviewSimSource, scenarioNames, simSource } from './simulation';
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

  test.each(reviewScenarioNames().flatMap((name) => [[name, ''], [name, '?desktop=not_running']]))('code review %s%s', async (name, query) => {
    at(`/run-sim/${name}${query}`);
    await waitFor(() => expect(screen.getByTestId('run-headline')).toHaveAttribute('data-settled', 'true'));
    expect(screen.getByTestId('review-findings')).toBeInTheDocument();
    expect(screen.getAllByTestId('review-file').length).toBeGreaterThan(0);
    expect(screen.queryByTestId('review-problems')).toBeNull();
    expect(Boolean(screen.queryByTestId('run-approval-required'))).toBe(hasAction());
    expect(Boolean(query) && hasAction()).toBe(false);
  });
});

describe('code review scenarios', () => {
  test.each(reviewScenarioNames())('%s passes codeReviewProblems, every note on changed lines', async (name) => {
    const { review } = await reviewSimSource(name).load();
    expect(codeReviewProblems(review)).toEqual([]);
    expect(review.simulation).toBe(true);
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

  test('s40: the logic scenarios are pretend runs, each on its own scenario name, and touch nothing', async () => {
    const names = ['pretend-precheck-logic', 'pretend-dataop-logic-ids', 'pretend-dataop-logic-search', 'pretend-logic-stopped', 'pretend-logic-id-file-left'];
    const seen = new Set();
    for (const name of names) {
      const s = simSource(name, { now: Date.parse('2026-11-28T12:00:00Z') });
      expect(s.kind).toBe('pretend');
      const { request } = await s.load();
      expect(request.operation.kind).toBe('logic');
      seen.add(request.pretend.scenario);
      // The search one is over 50,000 records; the others are by Ids.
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
    expect(corr.evidence.filter((e) => e.voided).map((e) => e.check).sort()).toEqual(['backup', 'count', 'rehearsal', 'sample']);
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

  test('s30 (16.2): every filter scenario carries its labelled queries with a fixed cutoff, never a relative date', async () => {
    const now = Date.parse('2026-11-23T12:00:00Z');
    const filters = [];
    for (const name of scenarioNames()) {
      const { request } = await simSource(name, { now }).load();
      if (request.selected_by?.kind === 'filter') filters.push([name, request]);
    }
    expect(filters.map(([n]) => n)).toEqual(expect.arrayContaining(['precheck-filter', 'precheck-filter-differs', 'correction-records-filter', 'correction-sandbox-filter']));
    for (const [name, r] of filters) {
      const labels = r.details.queries.map((q) => q.label);
      expect([name, labels]).toEqual([name, r.selected_by.sandbox_text ? ['records', 'sandbox records'] : ['records']]);
      for (const q of r.details.queries) expect(q.soql).not.toMatch(/LAST_N_DAYS|TODAY/);
    }
    const plain = filters.find(([n]) => n === 'precheck-filter')[1];
    expect(plain.details.queries[0].soql).toMatch(/CreatedDate < 2026-11-20T00:00:00Z/);
    expect(plain.selected_by.text).toMatch(/created before 20 November 2026/);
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
    // The delete page's count is every kept set of its pre-check, summed.
    expect(del.counts.expected).toBe(two.kept_test_records.reduce((a, k) => a + k.count, 0));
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
