import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import RunPage from './RunPage';
import { scenarioNames, simSource, withManifests } from './simulation';
import { BUTTON } from './look';
import { manifestView, resendShown, resendStop } from './runContract';

jest.mock('../../supabaseClient', () => ({ supabaseUrl: 'https://db.example', supabaseAnonKey: 'anon', supabase: { auth: {} } }));

const HOUR = 60 * 60 * 1000;
const open = async (name, opts) => {
  const source = simSource(name, opts);
  const view = render(<RunPage source={source} />);
  await screen.findByTestId('run-desktop');
  await waitFor(() => expect(screen.getByTestId('run-desktop')).not.toHaveTextContent('Checking'));
  return { source, ...view };
};
/** The red bar and the page's action button (Approve, the rerun or the resend): shown together or not at all. */
const together = () => expect(Boolean(screen.queryByTestId('run-approval-required'))).toBe(Boolean(document.querySelector('[data-action]')));

beforeEach(() => { global.fetch = jest.fn(); });
afterEach(() => expect(global.fetch).not.toHaveBeenCalled());

describe('the run page, on sample data', () => {
  test('the data operation page shows parts 1-16 in the agreed order', async () => {
    await open('dataop-update');
    const order = ['run-simulation', 'run-approval-required', 'run-banner-production', 'run-headline', 'run-phase-header', 'run-client-org',
      'run-count-sentence', 'run-problem', 'run-status', 'run-sample', 'run-undo', 'run-reads-writes', 'run-will', 'run-desktop', 'run-after', 'run-details', 'run-approve'];
    const nodes = order.map((id) => screen.getByTestId(id));
    nodes.slice(1).forEach((node, i) => {
      // eslint-disable-next-line no-bitwise
      expect(nodes[i].compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
    expect(screen.getByLabelText('Reason for not running (optional)')).toBeInTheDocument();
    expect(screen.getByTestId('run-count-sentence')).toHaveTextContent('This changes 45 live records of Gift (Gift__c) in example-prod.');
    expect(screen.getByTestId('run-banner-production')).toHaveTextContent('This changes 45 live records.');
    expect(screen.queryByTestId('run-banner-sandbox')).toBeNull();
    expect(screen.getByTestId('run-approve')).toHaveTextContent('Approve this run on PRODUCTION');
    expect(screen.getByTestId('run-undo')).toHaveTextContent('Undo: standard. Sets each campaign back to empty from the backup.');
    expect(screen.getAllByTestId('run-group').map((g) => g.querySelector('h3').textContent)).toEqual(['Before the write', 'Write', 'After the write']);
    expect(screen.getByTestId('run-stops')).toHaveTextContent('The run stops at the first step that fails.');
    expect(screen.getByTestId('run-details')).not.toHaveAttribute('open');
    expect(screen.queryByTestId('run-check-again')).toBeNull();
    expect(screen.queryByText('Approve', { exact: true })).toBeNull();
    expect(screen.queryByTestId('run-changed')).toBeNull();
  });

  test('the pre-check page: both banners, no count sentence, no sample, the two groups, pills by org', async () => {
    await open('precheck-ids');
    expect(screen.getByTestId('run-banner-production')).toHaveTextContent('Read only, nothing changes.');
    expect(screen.getByTestId('run-banner-sandbox')).toHaveTextContent('Sandbox, test records only');
    // eslint-disable-next-line no-bitwise
    expect(screen.getByTestId('run-banner-production').compareDocumentPosition(screen.getByTestId('run-banner-sandbox')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByTestId('run-org')).toHaveTextContent('example-dev1 (sandbox rehearsal)');
    expect(screen.queryByTestId('run-count-sentence')).toBeNull();
    expect(screen.queryByTestId('run-sample')).toBeNull();
    expect(screen.getByTestId('run-phase-header')).toHaveTextContent('Pre-check and rehearsal prior to data operation');
    const groups = screen.getAllByTestId('run-group');
    expect(groups.map((g) => g.querySelector('h3').textContent)).toEqual(['Production pre-check', 'Sandbox rehearsal']);
    expect([...groups[0].querySelectorAll('[data-testid="run-pill"]')].every((p) => p.dataset.org === 'production')).toBe(true);
    expect([...groups[1].querySelectorAll('[data-testid="run-pill"]')].every((p) => p.dataset.org === 'sandbox')).toBe(true);
    expect(screen.getByTestId('run-valid-until')).toHaveTextContent('No checks have passed yet');
    expect(screen.getByTestId('run-approve')).toHaveTextContent('Approve this run on PRODUCTION and SANDBOX');
  });

  test("7b.1 s7: a rehearsal's set-up, TEST records and expect; the WHERE in full; no sandbox filter or Not rehearsed line", async () => {
    await open('precheck-rehearsal-setup');
    expect(screen.getByTestId('run-selection')).toHaveAttribute('data-kind', 'soql');
    expect(screen.getByTestId('run-where').textContent).toBe("Source__c = 'Spring import'\n  AND CreatedDate < 2026-11-20T00:00:00Z\n  AND Campaign__c = null");
    expect(screen.queryByTestId('run-not-rehearsed')).toBeNull();
    const setup = screen.getByTestId('run-rehearsal-setup');
    expect(setup).toHaveTextContent('Insert Account from test-donors.csv');
    expect(setup).toHaveTextContent('Insert Gift__c from test-gifts.csv');
    expect(screen.getByTestId('run-rehearsal-test-records')).toHaveTextContent("WHERE Name LIKE 'TEST-%'");
    // s21b (contract 5, revision 22): one line per object, the object then its SELECT.
    const rows = screen.getAllByTestId('run-rehearsal-test-records-row');
    expect(rows.map((x) => x.getAttribute('data-object'))).toEqual(['Gift__c', 'Account']);
    expect(rows[1]).toHaveTextContent("AccountSELECT Id, Name FROM Account WHERE Name LIKE 'TEST-%'");
    expect(screen.getByTestId('run-rehearsal-expect')).toHaveTextContent(/Name.*TEST-1, TEST-2.*TEST-3 \(created after the cutoff\), TEST-4 \(has a campaign\)/);
    expect(screen.getAllByTestId('run-step')[0]).toHaveTextContent("Count what the filter matches now, against diagnosis's expected 45.");
  });

  test('kept sandbox data and temporary code are on the status line', async () => {
    await open('dataop-update-kept');
    expect(screen.getByTestId('run-kept-sandbox')).toHaveTextContent('3 TEST gifts');
    expect(screen.getByTestId('run-kept-code')).toHaveTextContent('GiftCampaignFixBatch');
  });

  test('the project mark stays; a simulation never carries a run-id mark or the extension status block', async () => {
    const { container } = await open('dataop-update');
    const mark = container.querySelector('[data-switchboard-project]');
    expect(mark).toHaveAttribute('data-switchboard-project', 'demo_gift_campaign-x1y');
    expect(mark).toHaveAttribute('data-switchboard-kind', 'simulation');
    fireEvent.click(screen.getByTestId('run-approve'));
    await screen.findByTestId('run-sent');
    expect(container.querySelector('[data-switchboard-run-id]')).toBeNull();
    expect(container.querySelector('[data-switchboard-status]')).toBeNull();
    // A write approval: the bare line, no outcome word (s12b).
    // s32b: the sent line's note now ends "…from the tile." (SIM_WAKE_LINE_NOTE).
    expect(screen.getByTestId('run-result-line')).toHaveTextContent(/tile\.SIMULATION run sim-dataop-update$/);
  });
});

describe('s34: kept TEST records (O18) and the delete sandbox test data page (O24)', () => {
  // A finished run: the link is used, so the page shows no desktop line.
  const openUsed = async (name) => { render(<RunPage source={simSource(name)} />); await screen.findByTestId('run-used'); };
  test('a pre-check that keeps its TEST records: keep_test, the kept banner, and the kept count on the status line', async () => {
    await openUsed('precheck-keep-test');
    const steps = screen.getAllByTestId('run-step').map((s) => s.dataset.code);
    expect(steps).toContain('keep_test');
    expect(steps).not.toContain('delete_test');
    expect(screen.getAllByTestId('run-step').find((s) => s.dataset.code === 'keep_test')).toHaveTextContent('Keep the TEST records in the sandbox for later.');
    expect(screen.getByTestId('run-banner-sandbox')).toHaveTextContent('TEST records are created and changed, and kept for later. Nothing else changes.');
    expect(screen.getByTestId('run-kept-test')).toHaveTextContent('4 TEST records of Gift__c kept in example-dev1.');
    expect(screen.queryByTestId('run-left-test')).toBeNull();
    expect(screen.getByTestId('run-used')).toHaveAttribute('data-end', 'pass');
  });

  test('two kept sets: the status line sums them by object', async () => {
    await openUsed('precheck-keep-test-two-sets');
    expect(screen.getByTestId('run-kept-test')).toHaveTextContent(/^7 TEST records of Gift__c kept in example-dev1\.$/);
  });

  test('2.rp1 Q50: a pre-check that stopped at the rehearsal shows what it left, by object, children first, as left after the stop', async () => {
    await openUsed('precheck-left-after-stop');
    expect(screen.queryByTestId('run-kept-test')).toBeNull();
    expect(screen.getAllByTestId('run-left-test').map((p) => p.textContent)).toEqual([
      '2 TEST records of Gift__c left after the stop in example-dev1.', '1 TEST record of Account left after the stop in example-dev1.']);
    expect(screen.getByTestId('run-used')).toHaveAttribute('data-end', 'fail');
  });

  test('2.rp1 Q57: a delete page for two objects lists them in delete order, children first', async () => {
    await open('delete-test-data-two-objects');
    const rows = screen.getAllByTestId('run-delete-object-row');
    expect(rows.map((r) => r.dataset.object)).toEqual(['Gift__c', 'Account']);
    expect(rows.map((r) => r.textContent)).toEqual(['2 TEST records of Gift__c', '1 TEST record of Account']);
    expect(screen.getByTestId('run-what-changes')).toHaveTextContent('Deletes up to 3 TEST records of Gift__c and Account that pre-check run');
    // s27 fix 1: the opening line names every object, children first; s28: all of them left after the stop.
    expect(screen.getByTestId('run-count-sentence')).toHaveTextContent('This deletes up to 3 TEST records (2 of Gift__c, then 1 of Account) left after the stop in example-dev1.');
    expect(screen.getByTestId('run-what-changes')).toHaveTextContent(`Deletes up to 3 TEST records of Gift__c and Account that pre-check run demo_gift_campaign-x1y-s3-ef56 left after the stop in example-dev1.`);
    expect(screen.getByTestId('run-selected-by')).toHaveTextContent('The TEST records pre-check run demo_gift_campaign-x1y-s3-ef56 left after the stop, by the Ids saved on your PC.');
    expect(screen.getByTestId('run-what-changes')).not.toHaveTextContent(' kept ');
    // s27 fix 2: what the run reads and writes names every object, children first.
    expect(screen.getByTestId('run-reads-writes')).toHaveTextContent('Reads in example-dev1: Gift__c and Account records');
    expect(screen.getByTestId('run-reads-writes')).toHaveTextContent('Writes in example-dev1: deletes Gift__c and Account records to the recycle bin');
    // s27 fix 4: its pre-check stopped at the rehearsal, so that phase reads FAIL, not passed.
    const pre = screen.getAllByTestId('run-phase')[0];
    expect(pre).toHaveAttribute('data-state', 'fail');
    expect(pre).toHaveTextContent('Pre-check and rehearsal: finished: FAIL');
    expect(screen.getAllByTestId('run-phase')[1]).toHaveTextContent('Delete sandbox test data: waiting');
  });

  test('2.rp1 s28: a mix of kept and left-after-the-stop records names each object, in all three places', async () => {
    await open('delete-test-data-mixed');
    const parts = '3 of Gift__c: 2 kept and 1 left after the stop; then 1 of Account kept';
    expect(screen.getByTestId('run-count-sentence')).toHaveTextContent(`This deletes up to 4 TEST records (${parts}) in example-dev1.`);
    expect(screen.getByTestId('run-what-changes')).toHaveTextContent(
      `Deletes up to 4 TEST records of Gift__c and Account that pre-check run demo_gift_campaign-x1y-s3-ef56 kept or left after the stop in example-dev1: ${parts}.`);
    expect(screen.getByTestId('run-selected-by')).toHaveTextContent(
      `The TEST records pre-check run demo_gift_campaign-x1y-s3-ef56 kept or left after the stop (${parts}), by the Ids saved on your PC.`);
  });

  test('a pre-check that keeps nothing has no kept line and keeps its own banner', async () => {
    await open('precheck-ids');
    expect(screen.queryByTestId('run-kept-test')).toBeNull();
    expect(screen.getByTestId('run-banner-sandbox')).toHaveTextContent('TEST records are created, changed and deleted. Nothing else changes.');
  });

  test('the delete page: the sandbox banner only, "up to", its four steps in our wording, no expiry, no sample', async () => {
    await open('delete-test-data');
    expect(screen.queryByTestId('run-banner-production')).toBeNull();
    expect(screen.getByTestId('run-banner-sandbox')).toHaveTextContent('This deletes up to 7 TEST records. Nothing else changes.');
    expect(screen.getByTestId('run-phase-header')).toHaveTextContent('Delete sandbox test data');
    // s28: every set was kept on purpose.
    expect(screen.getByTestId('run-count-sentence')).toHaveTextContent('This deletes up to 7 TEST records of Gift (Gift__c) kept in example-dev1.');
    expect(screen.getByTestId('run-what-changes')).toHaveTextContent(`Deletes up to 7 TEST records of Gift (Gift__c) that pre-check run demo_gift_campaign-x1y-s3-ef56 kept in example-dev1.`);
    expect(screen.getByTestId('run-selected-by')).toHaveTextContent('The TEST records pre-check run demo_gift_campaign-x1y-s3-ef56 kept, by the Ids saved on your PC.');
    expect(screen.getByTestId('run-count')).toHaveTextContent('Up to 7');
    expect(screen.getByTestId('run-undo')).toHaveTextContent('Undo: none. Deleted TEST records are not restored; the rehearsal made them.');
    expect(screen.getAllByTestId('run-group').map((g) => g.querySelector('h3').textContent)).toEqual(['Sandbox clean-up']);
    const steps = screen.getAllByTestId('run-step');
    expect(steps.map((s) => s.dataset.code)).toEqual(['find_kept_test', 'type_count', 'delete_kept_test', 'confirm_gone']);
    expect(steps.map((s) => s.querySelector('[data-testid="run-pill"]').dataset.org)).toEqual(['sandbox', 'sandbox', 'sandbox', 'sandbox']);
    expect(screen.queryByTestId('run-valid-until')).toBeNull();
    expect(screen.queryByTestId('run-sample')).toBeNull();
    expect(screen.queryByTestId('run-expired')).toBeNull();
    expect(screen.getByTestId('run-after')).toHaveTextContent('asks you to type the number it finds');
    expect(screen.getByTestId('run-approve')).toHaveTextContent('Delete the TEST records in SANDBOX');
  });

  test('a delete page naming a production org is not drawn, and offers nothing', async () => {
    const base = simSource('delete-test-data');
    const page = await base.load();
    const source = { ...base, load: async () => ({ ...page, request: { ...page.request, orgs: [...page.request.orgs, { alias: 'example-prod', org_type: 'production', role: 'rehearsal' }] } }) };
    render(<RunPage source={source} />);
    expect(await screen.findByTestId('run-error')).toHaveTextContent('not its one sandbox');
    expect(document.querySelector('[data-action]')).toBeNull();
  });

  test("the delete page's outcome is drawn as a write's", async () => {
    const base = simSource('delete-test-data');
    const page = await base.load();
    const now = Date.now();
    const at = (m) => new Date(now - m * 60 * 1000).toISOString();
    const source = { ...base, load: async () => ({ ...page, run: { consumed_at: at(20), picked_up_at: at(19), finished_at: at(15), status: 'succeeded', ok: true, pass: true },
      outcome: { changed: 6, rows: [{ label: 'TEST records already gone', before: 1, goal: 1, after: 1 }] } }) };
    render(<RunPage source={source} />);
    expect(await screen.findByTestId('run-outcome-changed')).toHaveTextContent('Changed: 6 records');
  });
});

describe("s38 (O25, O26): a delete's and an undelete's pre-check", () => {
  const openUsed = async (name) => { render(<RunPage source={simSource(name)} />); await screen.findByTestId('run-used'); };
  const UPDATE_WORDS = /may change|doing the update|confirm each one changed/i;
  test("a delete's pre-check: its own steps, no update wording, and what the undo can't put back before Approve", async () => {
    await open('precheck-delete', { desktop: ['running'] });
    const steps = screen.getAllByTestId('run-step');
    // s50: the module's order; s48d: no rehearse_undo.
    expect(steps.map((s) => s.dataset.code)).toEqual(['count_listed', 'login_can_delete', 'list_automation', 'save_backup', 'count_children',
      'check_blanked_links', 'check_blocking_links', 'create_test', 'rehearse_operation', 'delete_test']);
    expect(document.body.textContent).not.toMatch(UPDATE_WORDS);
    // s48d: a delete's restore is by hand.
    expect(screen.getByTestId('run-undo')).toHaveTextContent('Restore: A rare restore is done by Alex by hand in the Salesforce Recycle Bin');
    const cu = screen.getByTestId('run-cannot-undo');
    // s52: a delete has no undo run; its restore is by hand.
    expect(cu).toHaveTextContent("A restore by hand can't put back:");
    expect(cu).not.toHaveTextContent("The undo can't put back:");
    expect(cu).toHaveTextContent('The 3 links on other records the delete leaves blank stay blank after a restore.');
    // eslint-disable-next-line no-bitwise
    expect(cu.compareDocumentPosition(screen.getByTestId('run-approve')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
  test('the data operation delete page shows its cannot_undo before Approve too, with no update wording', async () => {
    await open('dataop-delete', { desktop: ['running'] });
    expect(screen.getByTestId('run-cannot-undo')).toHaveTextContent('Rollup totals on the donors recalculate on delete');
    expect(document.body.textContent).not.toMatch(UPDATE_WORDS);
  });
  test('pretend, finished: what the pre-check read, in plain words; s51 (s48d): the recycle bin date is for a restore by hand', async () => {
    await openUsed('pretend-precheck-delete');
    expect(screen.getAllByTestId('run-reads-knock-on').map((e) => e.textContent)).toEqual([
      '11 child records would be deleted with them.', '3 links on other records would be left blank.', '0 links on other records would stop the delete.']);
    expect(screen.getByTestId('run-reads-undo-until')).toHaveTextContent(/^The recycle bin keeps them until .+, for a restore by hand\.$/);
    expect(screen.queryByTestId('run-reads-days-left')).toBeNull();
    // For the walk later: the page text, as Alex will see it.
    // eslint-disable-next-line no-console
    console.log(`PAGE TEXT pretend-precheck-delete:\n${pageText()}`);
  });
});

describe('s51 (6.pg2c): the restores are gone', () => {
  test("a delete's undo queued before: no longer offered, with no buttons, red bar, steps or desktop line", async () => {
    for (const desktop of [['running'], ['not_running']]) {
      const view = render(<RunPage source={simSource('undo-closed', { desktop })} />);
      await screen.findByTestId('run-undo-closed');
      expect(screen.getByTestId('run-undo-closed')).toHaveTextContent('Not offered');
      expect(screen.getByTestId('run-undo-closed')).toHaveTextContent('No longer offered: the module refuses this kind of run. Nothing runs.');
      expect(screen.getByTestId('run-what-changes')).toHaveTextContent('No longer offered: the module refuses this kind of run. Nothing runs.');
      expect(screen.queryByRole('button')).toBeNull();
      expect(screen.queryByTestId('run-approval-required')).toBeNull();
      expect(screen.queryByTestId('run-desktop-not-ready')).toBeNull();
      expect(screen.queryByTestId('run-will')).toBeNull();
      expect(screen.queryByTestId('run-after')).toBeNull();
      expect(screen.getByTestId('run-banner-production')).toHaveTextContent('Nothing changes: this kind of run is no longer offered.');
      view.unmount();
    }
  });
  test.each([
    ['the data operation has already written: a rerun would replace the backup its undo puts back from; nothing ran', 'written', true],
    ['nothing ran: its rerun_manifest\'s step 2 (login_can_change) isn\'t the module\'s; run sb manifest again', 'nothing_ran', false],
  ])('a finished rerun that failed shows how it ended, with the module\'s refusal (spec 17.30.5 B): %s', async (summary, kind, noRerun) => {
    const base = simSource('dataop-update-expired', { desktop: ['running'] });
    const page = await base.load();
    const at = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const rerunRun = { consumed_at: at, picked_up_at: at, finished_at: at, status: 'failed', ok: false, summary, rerun: true };
    render(<RunPage source={{ ...base, load: async () => ({ ...page, rerun_run: rerunRun }) }} />);
    await screen.findByTestId('run-rerun-end');
    expect(screen.getByTestId('run-rerun-end')).toHaveTextContent(/^The pre-check and rehearsal, run again: failed, /);
    expect(screen.getByTestId('run-rerun-end-reason')).toHaveTextContent(`Reason: ${summary}`);
    expect(screen.getByTestId('run-rerun-end-refused')).toHaveAttribute('data-refusal', kind);
    // After "already written" no rerun is offered; after a manifest refusal it still is (the thread corrects it).
    await waitFor(() => expect(screen.getByTestId('run-headline')).toHaveAttribute('data-settled', 'true'));
    expect(Boolean(screen.queryByTestId('run-rerun'))).toBe(!noRerun);
  });
  test("a stored undelete: no longer offered, the same way", async () => {
    const base = simSource('dataop-delete', { desktop: ['running'] });
    const page = await base.load();
    const request = { ...page.request, operation: { kind: 'undelete', object: 'Gift__c', object_label: 'Gift', days_left: 9 } };
    render(<RunPage source={{ ...base, load: async () => ({ ...page, request }) }} />);
    await screen.findByTestId('run-undo-closed');
    expect(screen.getByTestId('run-undo-closed')).toHaveTextContent('No longer offered: the module refuses this kind of run. Nothing runs.');
    expect(screen.queryByRole('button')).toBeNull();
    expect(document.body.textContent).not.toMatch(/days left/);
  });
  test("a delete's data operation: backup only, the restore by hand (H1), and no undo deadline", async () => {
    await open('dataop-delete', { desktop: ['running'] });
    expect(screen.getByTestId('run-undo')).toHaveTextContent('Restore: A rare restore is done by Alex by hand in the Salesforce Recycle Bin; a delete still saves its full backup to his PC.');
    expect(document.body.textContent).not.toMatch(/Undo possible until|days left/);
    // s52 (Alex's walk): its cannot-undo list says a restore by hand, its fixture words are a delete's.
    expect(screen.getByTestId('run-cannot-undo')).toHaveTextContent("A restore by hand can't put back:");
    expect(screen.getAllByTestId('run-step').find((s) => s.dataset.code === 'read_back'))
      .toHaveTextContent('Confirm each record is in the recycle bin, and recount the children deleted with them that step 1 found.');
    expect(screen.getByTestId('run-reads-writes')).toHaveTextContent('Writes in example-prod: deletes Gift__c records to the recycle bin');
    expect(screen.getByTestId('run-side-effects')).toHaveTextContent('Deleting a gift deletes its 11 payment allocations with it');
  });
  test("s52 (Alex's walk): a delete pre-check's rehearsal deletes its TEST records to the recycle bin", async () => {
    await open('precheck-delete', { desktop: ['running'] });
    expect(screen.getByTestId('run-reads-writes')).toHaveTextContent('Writes in example-dev1: creates TEST Gift__c records and deletes them to the recycle bin');
    expect(screen.getByTestId('run-reads-writes')).not.toHaveTextContent('creates and changes');
  });
  test("s52 (Alex's walk): a retired page drops its old headline and its Undoes row", async () => {
    render(<RunPage source={simSource('undo-closed', { desktop: ['running'] })} />);
    await screen.findByTestId('run-undo-closed');
    expect(screen.getByTestId('run-headline')).toHaveTextContent(/^NO LONGER OFFERED$/);
    expect(screen.queryByTestId('run-undo-scope')).toBeNull();
    expect(document.body.textContent).not.toMatch(/RESTORES UP TO/);
  });
  test("s52: an update's cannot-undo list keeps its heading", async () => {
    const base = simSource('dataop-update', { desktop: ['running'] });
    const page = await base.load();
    render(<RunPage source={{ ...base, load: async () => ({ ...page, request: { ...page.request, undo: { ...page.request.undo, cannot_undo: ['A formula field keeps no history.'] } } }) }} />);
    await waitFor(() => expect(screen.getByTestId('run-headline')).toHaveAttribute('data-settled', 'true'));
    expect(screen.getByTestId('run-cannot-undo')).toHaveTextContent("The undo can't put back:");
  });
});

describe("s39 (data runs' w24, O6, O7): the undo page worded by what it undoes, and a run across objects with links and a pause", () => {
  const what = () => screen.getByTestId('run-what-changes').textContent;
  test.each([
    ['undo', 'Puts back up to 45 records of Gift (Gift__c) from the latest backup of run demo_gift_campaign-x1y-s5-cd34.'],
    ['pretend-undo-insert', 'Deletes up to 12 records of Gift (Gift__c) that run demo_gift_campaign-x1y-s5-cd34 created, by the Ids it saved.'],
    ['pretend-undo-upsert', 'Puts back up to 30 updated Gift (Gift__c) records from the latest backup of run demo_gift_campaign-x1y-s5-cd34, and deletes up to 15 it created.'],
  ])('%s: "What changes"', async (name, text) => {
    await open(name, { desktop: ['running'] });
    expect(what()).toContain(text);
    if (name.startsWith('pretend-')) {
      // For the walk: the page text, as Alex will see it.
      // eslint-disable-next-line no-console
      console.log(`PAGE TEXT ${name}:\n${pageText()}`);
    }
  });
  test('pretend run across three objects: one write step per object (s50: in the module\'s words)', async () => {
    await open('pretend-dataop-multi-refs', { desktop: ['running'] });
    expect(stepText('write_step')).toHaveLength(3);
    // eslint-disable-next-line no-console
    console.log(`PAGE TEXT pretend-dataop-multi-refs:\n${pageText()}`);
  });
});

describe('s40 (O31 to O40): a logic run and the removal of its kept class', () => {
  /** A used page shows no desktop line, so wait for the headline to settle instead. */
  const settle = async (name) => {
    render(<RunPage source={simSource(name, { desktop: ['running'] })} />);
    await waitFor(() => expect(screen.getByTestId('run-headline')).toHaveAttribute('data-settled', 'true'));
  };
  const codes = () => screen.getAllByTestId('run-step').map((e) => e.getAttribute('data-code'));
  test('the pre-check: its steps in order, the class input, the temporary class and the prediction', async () => {
    await open('pretend-precheck-logic', { desktop: ['running'] });
    // 7b.1 s8 (item d): its input is an Id file, so no check_search_count.
    expect(codes()).toEqual(['count_filter', 'login_can_change', 'list_automation', 'save_backup', 'confirm_sandbox_code', 'run_sandbox_tests',
      'create_test', 'rehearse_operation', 'check_predicted', 'rehearse_remove', 'delete_test']);
    expect(screen.getByTestId('run-temp-code')).toHaveTextContent('Temporary class GiftStageFixBatch: removed after the run.');
    expect(screen.getAllByTestId('run-predicted-record')).toHaveLength(2);
    // s40b (O34): beside the rehearsal's check_predicted step, inside it.
    expect(document.querySelector('[data-code="check_predicted"] [data-testid="run-predicted"]')).toBeInTheDocument();
    expect(screen.getAllByTestId('run-predicted')).toHaveLength(1);
    expect(screen.getByTestId('run-approve')).toHaveTextContent('Approve this run on PRODUCTION and SANDBOX');
    // eslint-disable-next-line no-console
    console.log(`PAGE TEXT pretend-precheck-logic:\n${pageText()}`);
  });
  test('the data operation, ids input: nothing goes to production before the count is typed', async () => {
    await open('pretend-dataop-logic-ids', { desktop: ['running'] });
    const c = codes();
    expect(c.indexOf('upload_ids')).toBe(c.indexOf('type_count') + 1);
    expect(c).not.toContain('count_search');
    expect(screen.getByTestId('run-what-changes')).toHaveTextContent('On up to 1,240 records of Gift (Gift__c), the reviewed class GiftStageFixBatch sets Stage__c and Closed_Reason__c on them.');
    // 7b.1 s8 (contract 7): its steps under the three requests, and Deploy and count is the one action offered first.
    expect([...document.querySelectorAll('h3')].map((h) => h.textContent)).toEqual(expect.arrayContaining(['Deploy and count', 'Start', 'Check results']));
    expect([...document.querySelectorAll('[data-action]')].map((b) => b.dataset.testid)).toEqual(['run-deploy-count']);
    expect(screen.getByTestId('run-deploy-count')).toHaveTextContent(/^Deploy and count$/);
    expect(screen.getByTestId('run-class-input')).toHaveTextContent("The class is given the pre-check's 1,240 Ids.");
    expect(screen.getByTestId('run-predicted-counts')).toHaveTextContent('Predicted counts: 1,240 before the run, 1,240 at the goal after it, 310 knock-on changes.');
    expect(screen.getByTestId('run-undo')).toHaveTextContent('Undo: backup only.');
    expect(screen.getByTestId('run-cannot-undo')).toBeInTheDocument();
    // eslint-disable-next-line no-console
    console.log(`PAGE TEXT pretend-dataop-logic-ids:\n${pageText()}`);
  });
  test('the data operation, search input: counted first, and a change since the pre-check stops it', async () => {
    await open('pretend-dataop-logic-search', { desktop: ['running'] });
    expect(codes()).toContain('count_search');
    expect(codes()).not.toContain('upload_ids');
    expect(screen.getByTestId('run-class-input')).toHaveTextContent('A record changed since the pre-check stops the run.');
  });
  test('a stopped run that kept its class and its Id file: both status lines', async () => {
    await settle('pretend-logic-stopped');
    expect(screen.getByTestId('run-class-kept')).toHaveTextContent(
      'temporary class GiftStageFixBatch kept: the batch job stopped at batch 3 of 7 on a row error; it still needs removing, by its own run (validated with GiftTriggerHandlerTest, then quick-deployed).');
    expect(screen.getByTestId('run-id-file-left')).toHaveTextContent(
      'the Id file dataop-ids:GiftStageFixBatch:demo_gift_campaign-x1y-s4-ab12 is still in production; Check results deletes it (or "Remove the temporary code", as its own run).');
    expect(screen.getByTestId('run-outcome-job')).toHaveTextContent(/^Batch job 7075g00000XyZ12AAB, started .+: 2 of 7 batches done, 1 error\.$/);
    expect(screen.getByTestId('run-outcome-input')).toHaveTextContent("The class was given the pre-check's Ids.");
    // 7b.1 s7 (contract 7): its batch job ran, so Check results is the one action; the removal page stays the fallback.
    expect([...document.querySelectorAll('[data-action]')].map((b) => b.dataset.testid)).toEqual(['run-check-results-button']);
    // eslint-disable-next-line no-console
    console.log(`STATUS LINE pretend-logic-stopped:\n${screen.getByTestId('run-status').textContent}`);
  });
  test('s40b: a logic run that passed but left its Id file never reads clean', async () => {
    await settle('pretend-logic-id-file-left');
    expect(screen.getByTestId('run-id-file-left')).toHaveTextContent('is still in production; Check results deletes it (or "Remove the temporary code", as its own run).');
    // 7b.1 s8 (contract 7): Start leaves the class for its job, so until Check results removes it, it reads as left too.
    expect(screen.getByTestId('run-class-kept')).toHaveTextContent('temporary class GiftStageFixBatch and its test class are still in production; Check results removes them');
    expect(screen.getAllByTestId('run-phase')[1]).toHaveTextContent('Data operation: finished: PASS, Id file left');
    expect(screen.getByTestId('run-outcome-id-file')).toHaveTextContent('Id file: left');
    // eslint-disable-next-line no-console
    console.log(`STATUS LINE pretend-logic-id-file-left:\n${screen.getByTestId('run-status').textContent}`);
  });
  test('the removal page: one production org, its seven steps, no record changes', async () => {
    await open('pretend-remove-temp-code', { desktop: ['running'] });
    expect(codes()).toEqual(['find_kept_class', 'validate_removal', 'type_count', 'remove_class', 'delete_id_file', 'confirm_gone', 'save_results']);
    expect(screen.getByTestId('run-count-sentence')).toHaveTextContent('This removes temporary code from example-prod. No record changes.');
    expect(screen.queryByTestId('run-valid-until')).toBeNull();
    expect(screen.queryByTestId('run-banner-sandbox')).toBeNull();
    expect(screen.getByTestId('run-approve')).toHaveTextContent('Remove the temporary code from PRODUCTION');
    // eslint-disable-next-line no-console
    console.log(`PAGE TEXT pretend-remove-temp-code:\n${pageText()}`);
  });
  test('the removal page with only the Id file left', async () => {
    await open('pretend-remove-temp-code-file-only', { desktop: ['running'] });
    expect(codes()).toEqual(['find_kept_class', 'type_count', 'delete_id_file', 'confirm_gone', 'save_results']);
    expect(document.body.textContent).not.toMatch(/GiftTriggerHandlerTest/);
    // eslint-disable-next-line no-console
    console.log(`PAGE TEXT pretend-remove-temp-code-file-only:\n${pageText()}`);
  });
  test('s41d: the removal page with no Id file left has no delete_id_file', async () => {
    await open('pretend-remove-temp-code-class-only', { desktop: ['running'] });
    expect(codes()).toEqual(['find_kept_class', 'validate_removal', 'type_count', 'remove_class', 'confirm_gone', 'save_results']);
    expect(document.body.textContent).not.toMatch(/dataop-ids:/);
  });
  test('s9 (slips b, c): the removal page says it reads and removes the class, its test class and the Id file, and how its count is found', async () => {
    await settle('pretend-remove-temp-code');
    const rw = screen.getByTestId('run-reads-writes');
    expect(rw).toHaveTextContent('Reads in example-prod: whether the class GiftStageFixBatch, its test class GiftStageFixBatchTest and the Id file dataop-ids:GiftStageFixBatch:demo_gift_campaign-x1y-s4-ab12 are still there');
    expect(rw).toHaveTextContent('Writes in example-prod: removes the class GiftStageFixBatch, its test class GiftStageFixBatchTest and the Id file dataop-ids:GiftStageFixBatch:demo_gift_campaign-x1y-s4-ab12; it changes no record');
    expect(rw).not.toHaveTextContent(/Gift__c records/);
    const count = screen.getAllByTestId('run-step').find((s) => s.dataset.code === 'type_count');
    expect(count).toHaveTextContent('You type how many of them are still in production, at most 3 (the class GiftStageFixBatch, its test class GiftStageFixBatchTest and the Id file');
    expect(count).not.toHaveTextContent('?');
  });
  test('s13 (item 1): the removal page names its first two steps in plain words, never their codes', async () => {
    await settle('pretend-remove-temp-code');
    const step = (code) => screen.getAllByTestId('run-step').find((s) => s.dataset.code === code);
    expect(step('find_kept_class')).toHaveTextContent('Check production for the class GiftStageFixBatch, its test class GiftStageFixBatchTest and the Id file');
    expect(step('find_kept_class')).toHaveTextContent('and list any that are already gone.');
    expect(step('validate_removal')).toHaveTextContent('Check that removing the class GiftStageFixBatch and its test class GiftStageFixBatchTest would succeed in production, running the named tests. Nothing is removed yet.');
    expect(document.body.textContent).not.toMatch(/Find kept class|Validate removal|find_kept_class/);
  });

  test('s41d: a removal whose delete_id_file failed reads "finished: PASS, Id file left", with the left-file line', async () => {
    await settle('pretend-remove-temp-code-id-file-left');
    expect(screen.getAllByTestId('run-phase')[1]).toHaveTextContent('Remove the temporary code: finished: PASS, Id file left');
    expect(screen.getByTestId('run-id-file-left')).toHaveTextContent(
      'the Id file dataop-ids:GiftStageFixBatch:demo_gift_campaign-x1y-s4-ab12 was left in production; it still needs deleting, by its own run.');
    expect(screen.queryByTestId('run-class-kept')).toBeNull();
    expect(document.querySelector('[data-action]')).toBeNull();
    // eslint-disable-next-line no-console
    console.log(`STATUS LINE pretend-remove-temp-code-id-file-left:\n${screen.getByTestId('run-status').textContent}`);
  });
  test('s41d: an ids-input run that stopped before upload_ids: its class kept, no Id file left (s42b: "Id file: none")', async () => {
    await settle('pretend-logic-stopped-before-upload');
    expect(screen.getByTestId('run-class-kept')).toHaveTextContent('temporary class GiftStageFixBatch kept: the run stopped at the typed count, after deploy_class;');
    expect(screen.queryByTestId('run-id-file-left')).toBeNull();
    expect(screen.getByTestId('run-outcome-id-file')).toHaveTextContent('Id file: none');
    // eslint-disable-next-line no-console
    console.log(`STATUS LINE pretend-logic-stopped-before-upload:\n${screen.getByTestId('run-status').textContent}`);
  });
  test('s43b: a removal that found everything already gone reads "Already gone: …" beside "Removed: nothing"', async () => {
    await settle('pretend-remove-temp-code-already-gone');
    expect(screen.getAllByTestId('run-phase')[1]).toHaveTextContent('Remove the temporary code: finished: PASS');
    expect(screen.queryByTestId('run-id-file-left')).toBeNull();
    expect(screen.getByTestId('run-outcome-remove')).toHaveTextContent('Removed: nothing');
    expect(screen.getByTestId('run-outcome-already-gone')).toHaveTextContent(
      'Already gone: GiftStageFixBatch, GiftStageFixBatchTest, dataop-ids:GiftStageFixBatch:demo_gift_campaign-x1y-s4-ab12');
    expect(screen.getByTestId('run-outcome-remove')).toHaveTextContent('Tests run in the validation: 0');
    expect(screen.getByTestId('run-outcome-remove')).toHaveTextContent('Id file: none');
    // eslint-disable-next-line no-console, testing-library/no-node-access
    console.log(`WHAT THE RUN DID pretend-remove-temp-code-already-gone:\n${[...screen.getByTestId('run-outcome').querySelectorAll('h2, li')].map((e) => e.textContent).join('\n')}`);
    // eslint-disable-next-line no-console
    console.log(`PAGE TEXT pretend-remove-temp-code-already-gone:\n${pageText()}`);
  });
  test('s43b: a file-only removal that found the file gone reads "Already gone" and no file left; a removal that removed reads no Already gone', async () => {
    await settle('pretend-remove-temp-code-file-already-gone');
    expect(screen.getByTestId('run-outcome-remove')).toHaveTextContent('Removed: nothing');
    expect(screen.getByTestId('run-outcome-already-gone')).toHaveTextContent('Already gone: dataop-ids:GiftStageFixBatch:demo_gift_campaign-x1y-s4-ab12');
    expect(screen.queryByTestId('run-id-file-left')).toBeNull();
    cleanup();
    await settle('pretend-remove-temp-code-id-file-left');
    expect(screen.queryByTestId('run-outcome-already-gone')).toBeNull();
  });
  test('s43b (w33): a logic pre-check refused for its rehearsal commit shows the runner\'s reason', async () => {
    await settle('pretend-precheck-logic-rehearsal-no-commit');
    expect(screen.getByTestId('run-end-reason')).toHaveTextContent('the rehearsal check must carry commit: operation.class.commit (4f9c2ab71d03e5c8)');
    // eslint-disable-next-line no-console
    console.log(`REFUSAL pretend-precheck-logic-rehearsal-no-commit: ${screen.getByTestId('run-end-reason').textContent}`);
  });
  test('s43b: the count sentence, the delete page\'s and the login steps name the object as label (API name)', async () => {
    await open('pretend-dataop-logic-ids', { desktop: ['running'] });
    // eslint-disable-next-line no-console
    console.log(`COUNT SENTENCE pretend-dataop-logic-ids: ${screen.getByTestId('run-count-sentence').textContent}`);
    expect(screen.getByTestId('run-count-sentence')).toHaveTextContent('This changes 1,240 live records of Gift (Gift__c) in example-prod.');
  });
  test('s42b: What changes on a logic run and an update name the object as label (API name)', async () => {
    await open('pretend-dataop-logic-ids', { desktop: ['running'] });
    // eslint-disable-next-line no-console
    console.log(`WHAT CHANGES pretend-dataop-logic-ids: ${screen.getByTestId('run-what-changes').textContent}`);
    expect(screen.getByTestId('run-what-changes')).toHaveTextContent('records of Gift (Gift__c), the reviewed class GiftStageFixBatch sets');
    cleanup();
    await open('pretend-precheck', { desktop: ['running'] });
    // eslint-disable-next-line no-console
    console.log(`WHAT CHANGES pretend-precheck: ${screen.getByTestId('run-what-changes').textContent}`);
    expect(screen.getByTestId('run-what-changes')).toHaveTextContent(/^Sets \S+ to .+ records of Gift \(Gift__c\)\.$/);
  });
  test('s41d: a logic records_filter correction runs no sandbox tests, and the tests stay in use', async () => {
    await open('pretend-logic-correction-records-filter', { desktop: ['running'] });
    // 7b.1 s6: a WHERE change reruns the pre-check in full, the login and automation checks included.
    expect(codes()).toEqual(['count_filter', 'login_can_change', 'list_automation', 'save_backup', 'create_test', 'rehearse_operation', 'check_predicted',
      'rehearse_remove', 'delete_test']);
    expect(codes()).not.toContain('run_sandbox_tests');
  });
  test('a removal page naming a sandbox is not drawn', async () => {
    const source = simSource('pretend-remove-temp-code');
    const page = await source.load();
    render(<RunPage source={{ ...source, load: async () => ({ ...page, request: { ...page.request, orgs: [{ alias: 'x', org_type: 'sandbox', role: 'target' }] } }) }} />);
    expect(await screen.findByTestId('run-error')).toHaveTextContent('This removal page names an org that is not its one production org, so it is not shown. Nothing was approved.');
  });
});

/** The page's visible text, one block per line, for the report. */
const pageText = () => [...document.querySelectorAll('p, li, dt, dd, h1, h2, button, [data-testid="run-step"]')]
  .filter((e) => !e.querySelector('p, li, dt, dd') && e.textContent.trim()).map((e) => e.textContent.trim()).join('\n');

describe('the red bar and the Approve button always appear together', () => {
  // These offer no buttons at all (closed, used, or a rerun already asked for); their own tests are below.
  const approvable = scenarioNames().filter((n) => !['undo-closed', 'run-picked-up', 'run-finished', 'run-finished-outcome', 'run-stopped-outcome',
    'run-stopped-detail', 'check-finished-outcome', 'dataop-update-rerun-waiting', 'precheck-keep-test', 'precheck-keep-test-two-sets',
    // 2.rp1 M2b: a finished pre-check that stopped at the rehearsal, like the keep-test ones.
    'precheck-left-after-stop',
    // s38: finished pretend pre-checks, like the keep-test ones.
    'pretend-precheck-delete',
    // s40: a finished logic run that kept its class.
    'pretend-logic-stopped', 'pretend-logic-id-file-left',
    // s41d: a logic run that stopped before upload_ids, and a removal that left its Id file, both finished.
    'pretend-logic-stopped-before-upload', 'pretend-remove-temp-code-id-file-left',
    // s42b: a removal that found everything already gone, finished.
    'pretend-remove-temp-code-already-gone',
    // s43b: a file-only removal that found the file gone, and a pre-check the runner refused, both finished.
    'pretend-remove-temp-code-file-already-gone', 'pretend-precheck-logic-rehearsal-no-commit',
    // s50: no manifest, or a rerun_manifest of other steps: nothing is offered (their own tests are below).
    'dataop-no-manifest', 'dataop-update-expired-bad-rerun-manifest',
    // sb3_runpages-w4p (D10): an expired logic run is offered no rerun (its own tests are below).
    'dataop-logic-expired',
    // 7b.1 s7: a used link offering only option B's retyped count or Check results (their own tests are below).
    'dataop-stopped-fresh', 'dataop-stopped-fresh-outside', 'pretend-logic-check-results', 'pretend-logic-check-results-done',
    // 7b.1 s8: a resend waiting, Deploy and count waiting, a moved count, a used link after Check results, and Start,
    // which waits for the typed count; s8b: Start ended, offering only Check results (their own tests are below).
    'dataop-resent-new-count', 'pretend-logic-deploy-waiting', 'pretend-logic-started', 'pretend-logic-count-moved',
    'pretend-logic-check-results-partial', 'pretend-logic-deploy-passed',
    // 2.rp1: stops, the stopped page once resent, and resend links: only a resend link's typed count (own tests below).
    'dataop-stopped-left-out', 'dataop-stopped-resent', 'dataop-stopped-resent-done', 'dataop-resend-link', 'dataop-resend-link-replaced', 'dataop-resend-done', 'dataop-resend-link-done'].includes(n));
  test.each(approvable)('%s, desktop ready, then approved', async (name) => {
    await open(name, { desktop: ['running'] });
    together();
    // The action is Approve, the rerun (checks expired) or the resend (not started).
    const action = document.querySelector('[data-action]');
    expect(action).toBeInTheDocument();
    fireEvent.click(action);
    await screen.findByTestId('run-sent');
    together();
    expect(document.querySelector('[data-action]')).toBeNull();
  });

  test.each(approvable)('%s, desktop not ready', async (name) => {
    await open(name, { desktop: ['not_running'] });
    together();
    expect(screen.queryByTestId('run-approve')).toBeNull();
    expect(screen.getByTestId('run-dont')).toBeInTheDocument();
  });

  test("after Don't run", async () => {
    await open('dataop-update');
    fireEvent.change(screen.getByLabelText('Reason for not running (optional)'), { target: { value: 'Wait for Monday' } });
    fireEvent.click(screen.getByTestId('run-dont'));
    await screen.findByTestId('run-cancelled');
    together();
    expect(screen.getByTestId('run-result-line')).toHaveTextContent('SIMULATION run sim-dataop-update cancelled: Wait for Monday');
  });

  test('checks expired: no Approve, no red bar', async () => {
    await open('dataop-update', { now: Date.now() - 25 * HOUR });
    together();
    expect(screen.queryByTestId('run-approve')).toBeNull();
    expect(screen.getByTestId('run-expired')).toBeInTheDocument();
  });

  test('checks that expire while the page is open: the click approves nothing, and both go', async () => {
    // The scenario's oldest evidence is 3 hours before `now`: 23 hours 59 minutes ago here.
    const { source } = await open('dataop-update', { now: Date.now() - 21 * HOUR + 60 * 1000 });
    expect(screen.getByTestId('run-approve')).toBeInTheDocument();
    const approve = jest.spyOn(source, 'approve');
    const now = jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 2 * HOUR);
    await act(async () => { fireEvent.click(screen.getByTestId('run-approve')); });
    now.mockRestore();
    together();
    expect(screen.queryByTestId('run-approve')).toBeNull();
    expect(screen.getByTestId('run-expired')).toBeInTheDocument();
    expect(approve).not.toHaveBeenCalled();
  });

  test('a recheck that passes says "checked just now"', async () => {
    await open('dataop-update');
    expect(screen.getByTestId('run-desktop')).toHaveTextContent('(checked when this page opened)');
    fireEvent.click(screen.getByTestId('run-approve'));
    await screen.findByTestId('run-sent');
    expect(screen.getByTestId('run-desktop')).toHaveTextContent('Desktop ready: Switchboard panel and helper running (checked just now)');
  });

  test('each desktop answer has its own words, and none says reload this page', async () => {
    for (const [answer, words] of [['no_extension', 'Approve from Chrome on your desktop.'], ['helper_down', "The helper isn't running"],
      ['no_answer', "didn't answer"]]) {
      const view = await open('dataop-update', { desktop: [answer] });
      expect(screen.getByTestId('run-desktop')).toHaveTextContent(words);
      expect(screen.getByTestId('run-desktop')).not.toHaveTextContent('reload this page');
      view.unmount();
    }
  });

  test('an error at the click keeps the page and says nothing was approved', async () => {
    const { source } = await open('dataop-update');
    jest.spyOn(source, 'approve').mockRejectedValue(new Error('The runner did not answer.'));
    await act(async () => { fireEvent.click(screen.getByTestId('run-approve')); });
    expect(screen.getByTestId('run-note')).toHaveTextContent('The runner did not answer. Nothing was approved.');
    expect(screen.getByTestId('run-problem')).toBeInTheDocument();
    together();
  });

  test('the desktop is asked again at the click; if it is not ready, nothing is approved, both go, and Check again is offered', async () => {
    const { source } = await open('dataop-update', { desktop: ['running', 'not_running'] });
    const approve = jest.spyOn(source, 'approve');
    await act(async () => { fireEvent.click(screen.getByTestId('run-approve')); });
    await waitFor(() => expect(screen.queryByTestId('run-approve')).toBeNull());
    together();
    expect(approve).not.toHaveBeenCalled();
    expect(screen.queryByTestId('run-sent')).toBeNull();
    expect(screen.getByTestId('run-desktop')).toHaveTextContent("The Switchboard panel and the helper aren't running. Start Switchboard on your desktop. (checked just now)");
    expect(screen.getByTestId('run-desktop-not-ready')).toContainElement(screen.getByTestId('run-check-again'));
  });
});

describe('the desktop states', () => {
  const OPENED = '(checked when this page opened)';
  test.each([
    ['not_running', `The Switchboard panel and the helper aren't running. Start Switchboard on your desktop. ${OPENED}`],
    ['panel_down', `The Switchboard panel isn't running. Start Switchboard on your desktop. ${OPENED}`],
    ['helper_down', `The helper isn't running. Start Switchboard on your desktop. ${OPENED}`],
    ['no_extension', `No Alfred extension in this browser. Approve from Chrome on your desktop. ${OPENED}`],
    ['no_answer', `The Alfred extension didn't answer. Reload it, then Check again. ${OPENED}`],
  ])('%s draws the "Desktop not ready" section and no Approve button', async (answer, reason) => {
    await open('dataop-update', { desktop: [answer] });
    together();
    expect(screen.queryByTestId('run-approve')).toBeNull();
    const section = screen.getByTestId('run-desktop-not-ready');
    expect(section.className).toMatch(/bg-red-50/);
    expect(section.className).toMatch(/border-red-600/);
    expect(section.querySelector('h2')).toHaveTextContent(/^Desktop not ready$/);
    expect(screen.getByTestId('run-desktop')).toHaveTextContent(reason);
    expect(screen.getByTestId('run-desktop')).toHaveAttribute('data-answer', answer);
    expect(section).toContainElement(screen.getByTestId('run-desktop'));
    // Heading, then the reason, then Check again in the primary style; the section sits above Don't run.
    const check = screen.getByTestId('run-check-again');
    expect(section.lastElementChild).toBe(check);
    expect(check.className).toBe(BUTTON);
    // eslint-disable-next-line no-bitwise
    expect(section.compareDocumentPosition(screen.getByTestId('run-dont')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  test('when the desktop is ready: the plain line, Approve, and no not-ready section', async () => {
    await open('dataop-update');
    expect(screen.queryByTestId('run-desktop-not-ready')).toBeNull();
    expect(screen.getByTestId('run-desktop')).toHaveTextContent(`Desktop ready: Switchboard panel and helper running ${OPENED}`);
    // eslint-disable-next-line no-bitwise
    expect(screen.getByTestId('run-desktop').compareDocumentPosition(screen.getByTestId('run-after')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByTestId('run-approve')).toBeInTheDocument();
  });

  test('Check again asks once; when the desktop is now running, Approve and the red bar come back together', async () => {
    const { source } = await open('dataop-update', { desktop: ['no_answer', 'running'] });
    const ask = jest.spyOn(source, 'checkDesktop');
    await act(async () => { fireEvent.click(screen.getByTestId('run-check-again')); });
    expect(ask).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('run-desktop')).toHaveTextContent('Desktop ready: Switchboard panel and helper running (checked just now)');
    expect(screen.queryByTestId('run-check-again')).toBeNull();
    expect(screen.getByTestId('run-approve')).toBeInTheDocument();
    together();
  });

  test('the desktop scenarios give their own answers: not running, then running after Check again', async () => {
    await open('desktop-not-running');
    expect(screen.getByTestId('run-desktop')).toHaveAttribute('data-answer', 'not_running');
    await act(async () => { fireEvent.click(screen.getByTestId('run-check-again')); });
    expect(screen.getByTestId('run-approve')).toBeInTheDocument();
    together();
  });

  test('a desktop check that throws at the Approve click approves nothing; both go and Check again is offered', async () => {
    const { source } = await open('dataop-update');
    jest.spyOn(source, 'checkDesktop').mockRejectedValue(new Error('gone'));
    const approve = jest.spyOn(source, 'approve');
    await act(async () => { fireEvent.click(screen.getByTestId('run-approve')); });
    expect(approve).not.toHaveBeenCalled();
    together();
    expect(screen.queryByTestId('run-approve')).toBeNull();
    expect(screen.getByTestId('run-desktop')).toHaveAttribute('data-answer', 'no_answer');
    expect(screen.getByTestId('run-check-again')).toBeInTheDocument();
  });

  test('a double click approves once and asks the desktop once', async () => {
    const { source } = await open('dataop-update');
    const ask = jest.spyOn(source, 'checkDesktop');
    const approve = jest.spyOn(source, 'approve');
    await act(async () => {
      const button = screen.getByTestId('run-approve');
      fireEvent.click(button);
      fireEvent.click(button);
    });
    expect(ask).toHaveBeenCalledTimes(1);
    expect(approve).toHaveBeenCalledTimes(1);
  });

  test('Approve and Check again never show at once; while a Check again is in flight the section stays, its button disabled', async () => {
    const { source } = await open('dataop-update', { desktop: ['no_answer'] });
    expect(screen.queryByTestId('run-approve')).toBeNull();
    let answer;
    jest.spyOn(source, 'checkDesktop').mockImplementation(() => new Promise((res) => { answer = res; }));
    await act(async () => { fireEvent.click(screen.getByTestId('run-check-again')); });
    expect(screen.queryByTestId('run-approve')).toBeNull();
    expect(screen.getByTestId('run-check-again')).toBeDisabled();
    expect(screen.getByTestId('run-desktop')).toHaveTextContent('Checking the desktop');
    await act(async () => { answer({ answer: 'running', panel: true, helper: true }); });
    expect(screen.getByTestId('run-approve')).toBeInTheDocument();
    expect(screen.queryByTestId('run-check-again')).toBeNull();
  });

  test('Check again that still fails keeps the state and the button', async () => {
    await open('dataop-update', { desktop: ['no_extension', 'helper_down'] });
    await act(async () => { fireEvent.click(screen.getByTestId('run-check-again')); });
    expect(screen.getByTestId('run-desktop')).toHaveTextContent("The helper isn't running. Start Switchboard on your desktop. (checked just now)");
    expect(screen.getByTestId('run-check-again')).toBeInTheDocument();
    together();
  });

  test('the page asks nothing by itself: one ask at open, none while it sits', async () => {
    jest.useFakeTimers();
    try {
      const source = simSource('dataop-update', { desktop: ['not_running'] });
      const ask = jest.spyOn(source, 'checkDesktop');
      render(<RunPage source={source} />);
      await act(async () => { await Promise.resolve(); });
      await act(async () => { jest.advanceTimersByTime(10 * 60 * 1000); });
      expect(ask).toHaveBeenCalledTimes(1);
      expect(jest.getTimerCount()).toBe(0);
    } finally {
      jest.useRealTimers();
    }
  });

  test('no Check again after Don\'t run, or on a closed undo; checks expired still offers it, for the rerun', async () => {
    const only = (text) => {
      expect(screen.queryByTestId('run-check-again')).toBeNull();
      expect(screen.queryByTestId('run-desktop-not-ready')).toBeNull();
      expect(screen.getAllByTestId('run-desktop')).toHaveLength(1);
      expect(screen.getByTestId('run-desktop')).toHaveTextContent(text);
    };
    // Expired: the rerun needs the desktop too, so the not-ready section stands in for it.
    const view = await open('dataop-update-expired', { desktop: ['no_answer'] });
    expect(screen.getByTestId('run-desktop-not-ready')).toBeInTheDocument();
    expect(screen.queryByTestId('run-rerun')).toBeNull();
    together();
    view.unmount();
    await open('dataop-update', { desktop: ['not_running'] });
    fireEvent.click(screen.getByTestId('run-dont'));
    await screen.findByTestId('run-cancelled');
    only("Desktop not ready: the Switchboard panel and the helper aren't running. (checked when this page opened)");
  });

  test('while the desktop has not answered yet: one Checking line, no section, no Approve, no red bar', async () => {
    const source = simSource('dataop-update');
    source.checkDesktop = () => new Promise(() => {});
    render(<RunPage source={source} />);
    await screen.findByTestId('run-desktop');
    expect(screen.getAllByTestId('run-desktop')).toHaveLength(1);
    expect(screen.getByTestId('run-desktop')).toHaveTextContent('Checking the desktop…');
    expect(screen.queryByTestId('run-desktop-not-ready')).toBeNull();
    expect(screen.queryByTestId('run-approve')).toBeNull();
    together();
  });

  test('a Check again that throws keeps the section, as no answer, with the button usable again', async () => {
    const { source } = await open('dataop-update', { desktop: ['not_running'] });
    jest.spyOn(source, 'checkDesktop').mockRejectedValue(new Error('gone'));
    await act(async () => { fireEvent.click(screen.getByTestId('run-check-again')); });
    expect(screen.getByTestId('run-desktop-not-ready')).toBeInTheDocument();
    expect(screen.getByTestId('run-desktop')).toHaveAttribute('data-answer', 'no_answer');
    expect(screen.getByTestId('run-check-again')).toBeEnabled();
    together();
  });

  test('focus: to Check again when the section appears after the Approve click, to Approve when a check succeeds', async () => {
    await open('dataop-update', { desktop: ['running', 'not_running', 'running'] });
    await act(async () => { fireEvent.click(screen.getByTestId('run-approve')); });
    await waitFor(() => expect(screen.getByTestId('run-check-again')).toHaveFocus());
    await act(async () => { fireEvent.click(screen.getByTestId('run-check-again')); });
    await waitFor(() => expect(screen.getByTestId('run-approve')).toHaveFocus());
  });
});

const stepText = (code) => screen.getAllByTestId('run-step').filter((s) => s.dataset.code === code).map((s) => s.textContent.trim());

describe('s50 (6.pg2b): the module\'s words, and what the run reads and writes, from request.manifest', () => {
  // A request of a retired kind draws no steps (s51).
  const known = scenarioNames().filter((n) => !['dataop-no-manifest', 'undo-closed'].includes(n));
  test.each(known)('%s: every step in the manifest\'s words, word for word, under its heading; the section before Approve', async (name) => {
    const source = simSource(name, { desktop: ['running'] });
    const page = await source.load();
    // s18d: a resend link shows its fresh count in the module's words (resendShown), every other word as they are.
    const count = page.resend ? resendStop(page.resend)?.count ?? page.run?.count ?? null : null;
    const request = count !== null ? resendShown(page.request, count) : page.request;
    render(<RunPage source={source} />);
    await waitFor(() => expect(screen.getByTestId('run-headline')).toHaveAttribute('data-settled', 'true'));
    const shown = screen.getByTestId('run-will');
    const steps = [...shown.querySelectorAll('[data-testid="run-step"]')];
    expect(steps.map((s) => s.dataset.code)).toEqual(request.manifest.steps.map((s) => s.code));
    // The pill, then the words (a logic step may carry its prediction after them).
    steps.forEach((s, i) => expect(s.textContent.replace(/^\S+ /, '').startsWith(request.manifest.steps[i].text)).toBe(true));
    expect([...shown.querySelectorAll('h3')].map((h) => h.textContent)).toEqual([...new Set(request.manifest.steps.map((s) => s.group))]);
    const section = screen.getByTestId('run-reads-writes');
    expect([...section.querySelectorAll('li')].map((l) => l.textContent)).toEqual(manifestView(request));
    // eslint-disable-next-line no-bitwise
    expect(section.compareDocumentPosition(shown) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByTestId('run-no-manifest')).toBeNull();
  });
  test('a request queued without a manifest: why, never an empty section, and no Approve, rerun or resend', async () => {
    await open('dataop-no-manifest', { desktop: ['running'] });
    expect(screen.getByTestId('run-no-manifest')).toHaveTextContent('This request has no reads-and-writes section from the module.');
    // The tool's sentence without its fix for the thread or its "No link was issued." (cold review).
    expect([...screen.getByTestId('run-no-manifest').querySelectorAll('li')].map((l) => l.textContent)).toEqual([
      'Add manifest: the page shows the steps and what the run reads and writes from it.']);
    expect(screen.getByTestId('run-no-manifest-offer')).toHaveTextContent('Nothing can be approved here until the thread corrects the request.');
    expect(screen.queryByTestId('run-reads-writes')).toBeNull();
    expect(document.querySelector('[data-action]')).toBeNull();
    expect(screen.queryByTestId('run-approval-required')).toBeNull();
    // Its steps are shown by code only, with no words of the page's own.
    expect(screen.getAllByTestId('run-step').map((s) => s.textContent.replace(/^\S+ /, ''))).toEqual(
      ['still_match_backup', 'login_can_write', 'automation_unchanged', 'type_count', 'write', 'read_back', 'save_results']);
  });
  test('checks expired with a rerun_manifest of other steps: the rerun is not offered, and the page says why', async () => {
    await open('dataop-update-expired-bad-rerun-manifest', { desktop: ['running'] });
    expect(screen.getByTestId('run-expired')).toBeInTheDocument();
    expect(screen.getByTestId('run-no-rerun-manifest')).toHaveTextContent('"Run the pre-check and rehearsal again" isn\'t offered');
    // s50b: its steps are a data operation's, not a pre-check's.
    expect(screen.getByTestId('run-no-rerun-manifest')).toHaveTextContent("rerun_manifest: Fix steps[0]: still_match_backup doesn't belong on a precheck page.");
    expect(document.querySelector('[data-action]')).toBeNull();
  });
  test.each([
    ['nothing ran: the request has no rerun_manifest (request.rerun_manifest, from sb manifest)', 'nothing_ran', 'Nothing ran: the run was refused before its first step.'],
    // The helper's real shape (cold review).
    ["sf_run 1a2b3c4d: failed: nothing ran: its rerun_manifest's step 2 (login_can_change) isn't the module's; run sb manifest again", 'nothing_ran',
      'Nothing ran: the run was refused before its first step.'],
    ['the data operation has already written: a rerun would replace the backup its undo puts back from; nothing ran', 'written',
      'Nothing ran: the data operation has already written, so "Run the pre-check and rehearsal again" is never offered for it; a rerun would replace the backup its undo puts back from.'],
  ])('s50b (s48g items 3, 4): a run the module refused before step 1 says so beside its reason: %s', async (summary, kind, line) => {
    const source = simSource('run-finished');
    const load = source.load;
    source.load = async () => { const p = await load(); return { ...p, run: { ...p.run, status: 'failed', ok: false, pass: null, summary } }; };
    render(<RunPage source={source} />);
    await screen.findByTestId('run-used');
    expect(screen.getByTestId('run-end-reason')).toHaveTextContent(`Reason: ${summary}`);
    expect(screen.getByTestId('run-end-refused')).toHaveAttribute('data-refusal', kind);
    expect(screen.getByTestId('run-end-refused')).toHaveTextContent(line);
  });
  test('s50b (s48g item 4): once the data operation has written, an expired page offers no rerun', async () => {
    const source = simSource('dataop-update-expired', { desktop: ['running'] });
    const load = source.load;
    source.load = async () => ({ ...(await load()), outcome: { changed: 45 } });
    render(<RunPage source={source} />);
    await waitFor(() => expect(screen.getByTestId('run-headline')).toHaveAttribute('data-settled', 'true'));
    expect(screen.queryByTestId('run-rerun')).toBeNull();
    expect(screen.queryByTestId('run-rerun-will')).toBeNull();
  });
  test('checks expired with a whole rerun_manifest: the rerun lists rerun_manifest\'s steps, in the module\'s order', async () => {
    const source = simSource('dataop-update-expired', { desktop: ['running'] });
    const { request } = await source.load();
    await open('dataop-update-expired', { desktop: ['running'] });
    const will = screen.getByTestId('run-rerun-will');
    expect([...will.querySelectorAll('[data-testid="run-step"]')].map((s) => s.textContent.replace(/^\S+ /, ''))).toEqual(request.rerun_manifest.steps.map((s) => s.text));
    expect([...will.querySelectorAll('[data-testid="run-step"]')].map((s) => s.dataset.code)).toEqual(
      ['count_listed', 'login_can_change', 'list_automation', 'save_backup', 'create_test', 'rehearse_operation', 'rehearse_undo', 'delete_test']);
  });
  test('a data operation on a sandbox target: no production pill, banner, label or After you approve line', async () => {
    const base = simSource('dataop-update', { desktop: ['running'] });
    const page = await base.load();
    const orgs = [{ alias: 'actblue', org_type: 'sandbox', role: 'target' }];
    const request = withManifests({ ...page.request, orgs });
    render(<RunPage source={{ ...base, load: async () => ({ ...page, request }) }} />);
    await waitFor(() => expect(screen.getByTestId('run-headline')).toHaveAttribute('data-settled', 'true'));
    expect([...document.querySelectorAll('[data-testid="run-pill"]')].every((p) => p.dataset.org === 'sandbox')).toBe(true);
    expect(screen.getByTestId('run-approve')).toHaveTextContent('Approve this run on SANDBOX');
    expect(screen.queryByTestId('run-banner-production')).toBeNull();
    expect(screen.getByTestId('run-reads-writes')).not.toHaveTextContent(/production/i);
  });
});

describe('screen b: the other operations', () => {
  test('insert: its file of rows and one sample row to be created', async () => {
    await open('dataop-insert');
    expect(screen.getByTestId('run-what-changes')).toHaveTextContent('Creates 12 records of Gift (Gift__c) from gifts-to-create.csv.');
    expect(screen.getAllByTestId('run-sample-record')).toHaveLength(1);
    expect(screen.getByTestId('run-sample-role')).toHaveTextContent('To create:');
    expect(screen.getByTestId('run-count-sentence')).toHaveTextContent('This changes 12 live records of Gift (Gift__c) in example-prod.');
    // s50 (item 7): the file's full path, from the manifest.
    expect(screen.getByTestId('run-reads-writes')).toHaveTextContent('the file of rows read from C:\\Users\\you\\Switchboard\\files\\gifts-to-create.csv');
  });

  test('upsert: the update and create split, one sample of each, the total typed', async () => {
    await open('dataop-upsert');
    expect(screen.getByTestId('run-count')).toHaveTextContent('45: 30 to update, 15 to create');
    expect(screen.getAllByTestId('run-sample-role').map((e) => e.textContent)).toEqual(['To update:', 'To create:']);
    expect(screen.getByTestId('run-reads-writes')).toHaveTextContent('Known before you approve: records to change: 45; to update: 30; to create: 15');
  });

  test('delete: the knock-on counts are the manifest\'s (s50), a sample with its child count, the restore by hand (s48d)', async () => {
    await open('dataop-delete');
    expect(screen.queryByTestId('run-knock-on')).toBeNull();
    expect(screen.getByTestId('run-reads-writes')).toHaveTextContent('children deleted with them: 11; links cleared: 3; links blocking the delete: 0');
    expect(screen.getByTestId('run-sample-children')).toHaveTextContent('2 child records deleted with it.');
    expect(screen.getByTestId('run-undo')).toHaveTextContent('Restore: A rare restore is done by Alex by hand in the Salesforce Recycle Bin; a delete still saves its full backup to his PC.');
  });

  test('several objects: one step each, the total, backup-only undo', async () => {
    await open('dataop-multi');
    expect(stepText('write_step')).toHaveLength(3);
    expect(screen.getByTestId('run-count')).toHaveTextContent('90 in all: 20 Accounts, 35 Contacts, 35 Opportunities');
    expect(screen.getByTestId('run-count-sentence')).toHaveTextContent('This changes 90 live records of Accounts (Account), Contacts (Contact) and Opportunities (Opportunity) in example-prod.');
    expect(screen.getByTestId('run-undo')).toHaveTextContent(/^Undo: backup only\./);
  });
});

describe('screen c: the undo page', () => {
  test('Approve this UNDO, up to N, the count typed after skips, an undo has no undo', async () => {
    await open('undo');
    expect(screen.getByTestId('run-approve')).toHaveTextContent('Approve this UNDO on PRODUCTION');
    expect(screen.getByTestId('run-count-sentence')).toHaveTextContent('This changes up to 45 live records of Gift (Gift__c) in example-prod.');
    expect(screen.getByTestId('run-count')).toHaveTextContent('Up to 45');
    expect(screen.getByTestId('run-undo-scope')).toHaveTextContent('Records edited since the run are skipped and listed with who changed them and when.');
    expect(screen.getByTestId('run-undo')).toHaveTextContent('Undo: none. An undo has no undo. A further change is a new request through diagnosis.');
    expect(screen.getByTestId('run-phase-header')).toHaveTextContent('Undo of a data operation');
  });

  test('after a stopped run, only what that run changed', async () => {
    await open('undo-stopped');
    expect(screen.getByTestId('run-undo-scope')).toHaveTextContent(
      'Run demo_gift_campaign-x1y-s5-cd34 (request 9e5f1a4c-2b3d-4e5f-8a6b-7c8d9e0f1a2b, stopped before it finished), so this undo covers only the 20 records it changed.');
    expect(screen.getByTestId('run-count-sentence')).toHaveTextContent('This changes up to 20 live records');
  });

  test("s51: a delete's stored undo reads as nothing that could run: no desktop line, count sentence or expired note", async () => {
    render(<RunPage source={simSource('undo-closed', { now: Date.now() - 2 * 24 * HOUR })} />);
    await screen.findByTestId('run-undo-closed');
    expect(screen.queryByTestId('run-expired')).toBeNull();
    expect(screen.queryByTestId('run-desktop')).toBeNull();
    expect(screen.queryByTestId('run-count-sentence')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });

  test("the undo page's What changes describes the undo, not the original run", async () => {
    await open('undo');
    expect(screen.getByTestId('run-what-changes')).toHaveTextContent('Puts back up to 45 records of Gift (Gift__c) from the latest backup of run demo_gift_campaign-x1y-s5-cd34.');
  });

});

describe('s6 fixes from Alex', () => {
  test('an undo has no 24-hour expiry: no "Checks valid until", and still approvable days later', async () => {
    await open('undo', { now: Date.now() - 3 * 24 * HOUR });
    expect(screen.queryByTestId('run-valid-until')).toBeNull();
    expect(screen.queryByTestId('run-expired')).toBeNull();
    expect(screen.getByTestId('run-approve')).toHaveTextContent('Approve this UNDO on PRODUCTION');
  });

  test("an undo has no deadline (s51: a delete has no undo page at all)", async () => {
    await open('undo');
    expect(screen.getByTestId('run-undo-scope')).not.toHaveTextContent('Undo possible until');
  });

  test('the stopped-run undo selects only what that run changed', async () => {
    await open('undo-stopped');
    expect(screen.getByTestId('run-selected-by')).toHaveTextContent(/^The 20 records the stopped run changed\.$/);
  });

  test('the multi-object undo line', async () => {
    await open('dataop-multi');
    expect(screen.getByTestId('run-undo')).toHaveTextContent(/^Undo: backup only\. The Ids of everything created are saved on your PC\. Undoing across several objects isn't in this version\.$/);
  });
});

describe('A5: screen d, the correction page', () => {
  test('version up by one, the changed block, only the rerun checks, then Still valid with times', async () => {
    await open('correction-field');
    expect(screen.getByTestId('run-version')).toHaveTextContent(/^Request version 2, corrected /);
    const changed = screen.getByTestId('run-changed');
    expect(changed).toHaveTextContent('Campaign__c');
    expect(changed).toHaveTextContent('Appeal__c');
    expect(changed).toHaveTextContent("Why: The Spring appeal report reads Appeal__c, not Campaign__c; diagnosis named the wrong field.");
    // A field edit reruns the rehearsal, the login check and the backup (Alex, s7).
    expect(screen.getAllByTestId('run-step').map((s) => s.dataset.code)).toEqual(['login_can_change', 'save_backup', 'create_test', 'rehearse_operation', 'rehearse_undo', 'delete_test']);
    // ...and the sample record (Alex, s8b), so it leaves "Still valid".
    expect(screen.getAllByTestId('run-still-valid-check').map((e) => e.textContent.split(',')[0])).toEqual(['Count', 'Triggers and flows']);
    // eslint-disable-next-line no-bitwise
    expect(screen.getByTestId('run-will').compareDocumentPosition(screen.getByTestId('run-still-valid')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByTestId('run-approve')).toHaveTextContent('Approve this run on PRODUCTION and SANDBOX');
  });

  test('a correction Approve runs its reruns: its result line is "run <id> reruns" (s12b)', async () => {
    await open('correction-field');
    fireEvent.click(screen.getByTestId('run-approve'));
    await screen.findByTestId('run-sent');
    expect(screen.getByTestId('run-result-line')).toHaveTextContent(/tile\.SIMULATION run sim-correction-field reruns$/);
  });

  test('a wording-only edit has no page of its own: the next page carries the block', async () => {
    await open('dataop-update-wording');
    expect(screen.getByTestId('run-phase-header')).toHaveTextContent('Data operation');
    expect(screen.getByTestId('run-changed')).toHaveTextContent('Side effects');
    expect(screen.queryByTestId('run-still-valid')).toBeNull();
  });
});

describe('A5: not started, checks expired, check what happened', () => {
  test.each(['not-started-marked', 'not-started-worked-out'])('%s: "Not started. Nothing ran." and Try again resends with the same link id', async (name) => {
    const { source } = await open(name);
    expect(screen.getByTestId('run-not-started')).toHaveTextContent('Not started. Nothing ran.');
    expect(screen.queryByTestId('run-approve')).toBeNull();
    const resend = jest.spyOn(source, 'resend');
    fireEvent.click(screen.getByTestId('run-resend'));
    await screen.findByTestId('run-sent');
    expect(resend).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('run-result-line')).toHaveTextContent(`SIMULATION run sim-${name} resent`);
  });

  test('approved under 15 minutes ago and not picked up: waiting, no buttons', async () => {
    const source = simSource('dataop-update');
    const load = source.load;
    source.load = async () => ({ ...(await load()), run: { consumed_at: new Date(Date.now() - 5 * 60 * 1000).toISOString(), picked_up_at: null } });
    render(<RunPage source={source} />);
    await screen.findByTestId('run-waiting');
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByTestId('run-not-started')).toBeNull();
    together();
  });

  test('checks expired: no Approve; the rerun is the approval, with its steps in full beneath it', async () => {
    const { source } = await open('dataop-update-expired');
    expect(screen.queryByTestId('run-approve')).toBeNull();
    const rerun = screen.getByTestId('run-rerun');
    expect(rerun).toHaveTextContent('Run the pre-check and rehearsal again');
    together();
    const will = screen.getByTestId('run-rerun-will');
    // eslint-disable-next-line no-bitwise
    expect(rerun.compareDocumentPosition(will) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect([...will.querySelectorAll('[data-testid="run-step"]')].map((s) => s.dataset.code))
      .toEqual(['count_listed', 'login_can_change', 'list_automation', 'save_backup', 'create_test', 'rehearse_operation', 'rehearse_undo', 'delete_test']);
    const spy = jest.spyOn(source, 'rerun');
    const approve = jest.spyOn(source, 'approve');
    fireEvent.click(rerun);
    await screen.findByTestId('run-sent');
    expect(spy).toHaveBeenCalledTimes(1);
    expect(approve).not.toHaveBeenCalled();
    expect(screen.getByTestId('run-sent')).toHaveTextContent('Once they pass, this same page offers the data operation.');
  });

  test('in rerun mode, the banners and "After you approve" describe the pre-check, not the write', async () => {
    await open('dataop-update-expired');
    expect(screen.getByTestId('run-banner-production')).toHaveTextContent('Read only, nothing changes.');
    expect(screen.getByTestId('run-after')).toHaveTextContent('runs the production pre-check first, read only, then the sandbox rehearsal');
    expect(screen.getByTestId('run-after')).not.toHaveTextContent('type the count');
  });

  test.each([['run-picked-up', 'Picked up'], ['run-finished', 'Finished']])('%s: the link is used; the page only reports', async (name, words) => {
    render(<RunPage source={simSource(name)} />);
    await screen.findByTestId('run-used');
    expect(screen.getByTestId('run-used')).toHaveTextContent(words);
    expect(screen.queryByRole('button')).toBeNull();
    together();
  });

  test('s17: the outcome, below the status: the changed count, then Before, Goal and After with knock-on rows last', async () => {
    render(<RunPage source={simSource('run-finished-outcome')} />);
    const box = await screen.findByTestId('run-outcome');
    expect(screen.getByTestId('run-outcome-changed')).toHaveTextContent('Changed: 45 records');
    const rows = screen.getAllByTestId('run-outcome-row');
    expect(rows.map((r) => r.dataset.knockOn)).toEqual(['false', 'false', 'true']);
    expect(rows.map((r) => [...r.querySelectorAll('td')].map((td) => td.textContent))).toEqual([
      ['Gifts in the list with no campaign', '45', '0', '0'],
      ['Gifts in the list on another campaign', '0', '0', '0'],
      ['Knock-on: Donor rollups recalculated', '0', '12', '12'],
    ]);
    // Only the named parts: nothing else in the outcome is shown, and no stop block.
    expect(box).not.toHaveTextContent('exit_code');
    expect(screen.queryByTestId('run-outcome-stopped')).toBeNull();
    // Below the status line.
    const status = screen.getByTestId('run-status');
    expect(status.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  test('s17: a stopped run: what already changed and what is saved on the PC', async () => {
    render(<RunPage source={simSource('run-stopped-outcome')} />);
    const stopped = await screen.findByTestId('run-outcome-stopped');
    expect(stopped).toHaveTextContent('Stopped. Already changed: 20 records');
    expect([...stopped.querySelectorAll('li')].map((li) => li.textContent)).toEqual([
      'data-ops/demo_gift_campaign-x1y/2026-11-23/backup.csv', 'data-ops/demo_gift_campaign-x1y/2026-11-23/results.csv']);
  });

  test('s32 (item d): a stop says where it stopped and what to do next, and what was skipped, one row each', async () => {
    render(<RunPage source={simSource('run-stopped-detail')} />);
    const stopped = await screen.findByTestId('run-outcome-stopped');
    expect(stopped).toHaveTextContent('Stopped. Already changed: 20 records');
    expect(screen.getByTestId('run-outcome-by-step')).toHaveTextContent('Stopped at Write on Gift__c');
    expect(screen.getByTestId('run-outcome-next')).toHaveTextContent('Next: Open the check page for this run before anything else.');
    expect([...screen.getByTestId('run-outcome-skipped').querySelectorAll('li')].map((li) => li.textContent))
      .toEqual(['Skipped, edited since the backup: 3 records', 'Skipped, locked: 1 record']);
  });

  test('s32 (item e): a check page shows its stored result: the job state and the three counts', async () => {
    render(<RunPage source={simSource('check-finished-outcome')} />);
    const box = await screen.findByTestId('run-outcome');
    expect(box).toHaveTextContent('What the check found');
    expect(screen.getByTestId('run-outcome-job')).toHaveTextContent('Job: Aborted');
    expect([...screen.getByTestId('run-outcome-check').querySelectorAll('li')].map((li) => li.textContent))
      .toEqual(['At the goal: 20 records', 'Back as the backup had them: 25 records', 'Neither: 0 records']);
    expect(screen.queryByTestId('run-outcome-changed')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });

  test('s32 (item e): a check page with no result, or a malformed one, shows none', async () => {
    const { unmount } = render(<RunPage source={simSource('check')} />);
    await screen.findByTestId('run-headline');
    expect(screen.queryByTestId('run-outcome')).toBeNull();
    unmount();
    const bad = simSource('check-finished-outcome');
    const page = await bad.load();
    const source = { ...bad, load: async () => ({ ...page, outcome: { check: { job: 'Running', at_goal: 1, at_backup: 0, neither: 0 } } }) };
    render(<RunPage source={source} />);
    await screen.findByTestId('run-used');
    expect(screen.queryByTestId('run-outcome')).toBeNull();
  });

  test('s17: no outcome, or none on a page that writes nothing: nothing shown', async () => {
    const { unmount } = render(<RunPage source={simSource('run-finished')} />);
    await screen.findByTestId('run-used');
    expect(screen.queryByTestId('run-outcome')).toBeNull();
    unmount();
    render(<RunPage source={simSource('precheck-ids')} />);
    await screen.findByTestId('run-headline');
    expect(screen.queryByTestId('run-outcome')).toBeNull();
  });

  test('a rerun already asked for: no second rerun, no expired note', async () => {
    render(<RunPage source={simSource('dataop-update-rerun-waiting')} />);
    await screen.findByTestId('run-rerun-waiting');
    expect(screen.queryByTestId('run-rerun')).toBeNull();
    expect(screen.queryByTestId('run-expired')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    together();
  });

  test('waiting for pickup with the checks expired: no expired note', async () => {
    const source = simSource('dataop-update-expired');
    const load = source.load;
    source.load = async () => ({ ...(await load()), run: { consumed_at: new Date(Date.now() - 5 * 60 * 1000).toISOString(), picked_up_at: null } });
    render(<RunPage source={source} />);
    await screen.findByTestId('run-waiting');
    expect(screen.queryByTestId('run-expired')).toBeNull();
  });

  test('not started and expired: the link counts as unused, so the rerun is offered and runs (no dead end)', async () => {
    const { source } = await open('not-started-expired');
    expect(screen.getByTestId('run-not-started')).toBeInTheDocument();
    // The not-started text says the checks expired; no second expired note.
    expect(screen.queryByTestId('run-expired')).toBeNull();
    expect(screen.getByTestId('run-not-started-rerun')).toHaveTextContent('This link counts as unused because the run never started');
    expect(screen.queryByTestId('run-resend')).toBeNull();
    together();
    const rerun = jest.spyOn(source, 'rerun');
    fireEvent.click(screen.getByTestId('run-rerun'));
    await screen.findByTestId('run-sent');
    expect(rerun).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('run-result-line')).toHaveTextContent('SIMULATION run sim-not-started-expired');
  });

  // sb3_runpages-w4p (D10): a logic data operation is never offered the rerun.
  const LOGIC_NO_RERUN = "A logic run's pre-check isn't run again from this page: queue a new pre-check, with its tests and code review, from the chat.";
  test('D10: an expired logic data operation has no rerun button, and the notice stands in its place', async () => {
    await open('dataop-logic-expired', { desktop: ['running'] });
    await waitFor(() => expect(screen.getByTestId('run-headline')).toHaveAttribute('data-settled', 'true'));
    expect(screen.queryByTestId('run-rerun')).toBeNull();
    expect(screen.queryByTestId('run-rerun-will')).toBeNull();
    expect(screen.queryByTestId('run-approve')).toBeNull();
    expect(document.body.textContent).not.toMatch(/Run the pre-check and rehearsal again/);
    expect(screen.getByTestId('run-logic-no-rerun')).toHaveTextContent(LOGIC_NO_RERUN);
    expect(screen.getByTestId('run-expired')).toHaveTextContent("The checks have expired: they last 24 hours from the oldest one. This logic run can't be approved now.");
    expect(screen.getByTestId('run-dont')).toBeInTheDocument();
    together();
  });
  test('D10: its correction page has no rerun either', async () => {
    const base = simSource('dataop-logic-expired', { desktop: ['running'] });
    const page = await base.load();
    render(<RunPage source={{ ...base, load: async () => ({ ...page, request: { ...page.request, page: 'correction', base_page: 'dataop' } }) }} />);
    await waitFor(() => expect(screen.getByTestId('run-headline')).toHaveAttribute('data-settled', 'true'));
    expect(screen.queryByTestId('run-rerun')).toBeNull();
    expect(screen.getByTestId('run-logic-no-rerun')).toHaveTextContent(LOGIC_NO_RERUN);
  });
  test('D10: a logic run approved, never picked up, its checks since expired: the Not started line says it, once', async () => {
    const base = simSource('dataop-logic-expired', { desktop: ['running'] });
    const page = await base.load();
    const at = new Date(Date.now() - 3 * HOUR).toISOString();
    render(<RunPage source={{ ...base, load: async () => ({ ...page, run: { consumed_at: at, picked_up_at: null, failure_reason: 'expired_not_picked_up' } }) }} />);
    await screen.findByTestId('run-not-started');
    expect(screen.getByTestId('run-not-started-logic')).toHaveTextContent(`The checks have since expired, so it can't be resent. ${LOGIC_NO_RERUN}`);
    expect(screen.queryByTestId('run-not-started-rerun')).toBeNull();
    expect(screen.queryByTestId('run-logic-no-rerun')).toBeNull();
    expect(screen.queryByTestId('run-rerun')).toBeNull();
    expect(screen.queryByTestId('run-resend')).toBeNull();
  });
  test('D10: a non-logic data operation with expired checks still has the rerun button, and no logic notice', async () => {
    await open('dataop-update-expired', { desktop: ['running'] });
    expect(screen.getByTestId('run-rerun')).toHaveTextContent('Run the pre-check and rehearsal again');
    expect(screen.getByTestId('run-expired')).toHaveTextContent('The data operation can\'t be approved until the pre-check and rehearsal run again');
    expect(screen.queryByTestId('run-logic-no-rerun')).toBeNull();
    together();
  });

  // After the rerun from a not-started link: the stored run is still the old one; a later rerun_at supersedes it.
  const afterRerun = (passed) => {
    const source = simSource('not-started-expired');
    const load = source.load;
    source.load = async () => {
      const page = await load();
      const at = new Date(Date.now() - (passed ? 40 : 5) * 60 * 1000).toISOString();
      const evidence = passed
        ? page.request.evidence.map((e) => ({ ...e, passed_at: new Date(Date.now() - 30 * 60 * 1000).toISOString() }))
        : page.request.evidence;
      return { ...page, request: { ...page.request, rerun_at: at, evidence } };
    };
    return source;
  };

  test('not started, then the rerun asked for: no second rerun, no resend', async () => {
    render(<RunPage source={afterRerun(false)} />);
    await screen.findByTestId('run-rerun-waiting');
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByTestId('run-not-started')).toBeNull();
    together();
  });

  test('not started, then the rerun passed: the page offers the data operation, not Try again', async () => {
    render(<RunPage source={afterRerun(true)} />);
    expect(await screen.findByTestId('run-approve')).toHaveTextContent('Approve this run on PRODUCTION');
    expect(screen.queryByTestId('run-resend')).toBeNull();
    expect(screen.queryByTestId('run-not-started')).toBeNull();
    together();
  });

  test('after the rerun passed, the same page offers the data operation', async () => {
    await open('dataop-update-rerun-passed');
    expect(screen.getByTestId('run-approve')).toHaveTextContent('Approve this run on PRODUCTION');
    expect(screen.getAllByTestId('run-phase')[0]).toHaveTextContent('Pre-check and rehearsal: passed (run again)');
  });

  test('check what happened: read only, the three steps, the interrupted run, the job state and three counts back', async () => {
    await open('check');
    expect(screen.getByTestId('run-banner-production')).toHaveTextContent('Read only, nothing changes.');
    expect(screen.queryByTestId('run-count-sentence')).toBeNull();
    expect(screen.queryByTestId('run-sample')).toBeNull();
    expect(screen.queryByTestId('run-undo')).toBeNull();
    expect(screen.getByTestId('run-what-changes')).toHaveTextContent('Nothing: this page only reads.');
    expect(screen.getByTestId('run-interrupted')).toHaveTextContent('Write, after about 20 of 45 records');
    expect(screen.getAllByTestId('run-group').map((g) => g.querySelector('h3').textContent)).toEqual(['What happened']);
    expect(screen.getAllByTestId('run-step').map((s) => s.dataset.code)).toEqual(['job_state', 'compare_records', 'find_temp_code']);
    expect(screen.getByTestId('run-after')).toHaveTextContent('Back to Alfred: the job state and three counts');
    expect(screen.getByTestId('run-approve')).toHaveTextContent('Check what happened on PRODUCTION');
  });
});

describe('A7 fixes', () => {
  const settled = async (name, opts) => {
    render(<RunPage source={simSource(name, opts)} />);
    await waitFor(() => expect(screen.getByTestId('run-headline')).toHaveAttribute('data-settled', 'true'));
  };

  test('s51: a stored delete undo: "Undo: not offered." in the status line, and no "This run will:"', async () => {
    await settled('undo-closed');
    expect(screen.getByTestId('run-status')).toHaveTextContent('Undo: not offered.');
    // It replaces the waiting Undo phase: no "Undo: waiting" above it.
    expect(screen.getByTestId('run-status')).not.toHaveTextContent('waiting');
    expect(screen.getAllByTestId('run-phase').map((p) => p.textContent)).toEqual([expect.stringMatching(/^Data operation: passed/)]);
    expect(screen.queryByTestId('run-will')).toBeNull();
  });

  test.each([['run-picked-up', 'running', 'Data operation: running, picked up'], ['run-finished', 'finished', 'Data operation: finished, ']])(
    '%s: the status line says %s, not waiting', async (name, state, words) => {
      await settled(name);
      const phase = screen.getAllByTestId('run-phase').find((p) => p.textContent.startsWith('Data operation'));
      // The phase keeps its state; data-live says what the stored run shows.
      expect(phase).toHaveAttribute('data-live', state);
      expect(phase).toHaveTextContent(words);
      expect(screen.getByTestId('run-status')).not.toHaveTextContent('waiting');
    },
  );

  // s21b: was "stopped"; a failed run now reads "failed", with its reason (runEnd.test.jsx has every end).
  test('a finished run with a failure reads "failed", not "finished"', async () => {
    const source = simSource('run-finished');
    const load = source.load;
    source.load = async () => { const p = await load(); return { ...p, run: { ...p.run, failure_reason: 'stopped_at_step' } }; };
    render(<RunPage source={source} />);
    await screen.findByTestId('run-used');
    expect(screen.getByTestId('run-used')).toHaveTextContent(/^Failed /);
    expect(screen.getByTestId('run-end-reason')).toHaveTextContent('Reason: stopped_at_step');
    expect(screen.getAllByTestId('run-phase').find((p) => p.textContent.startsWith('Data operation'))).toHaveAttribute('data-live', 'failed');
  });

  test('a page not offered has one "Undo:" line, in the status line', async () => {
    await settled('undo-closed');
    expect(screen.queryByTestId('run-undo')).toBeNull();
  });

  test('run pages keep max-w-3xl', async () => {
    await open('dataop-update');
    expect(screen.getByTestId('run-card').className).toMatch(/max-w-3xl/);
  });

  test('check what happened: no "nothing expires" line', async () => {
    await open('check');
    expect(screen.queryByTestId('run-valid-until')).toBeNull();
  });

  test.each([
    ['correction-value', ['create_test', 'rehearse_operation', 'rehearse_undo', 'delete_test'], ['Count', 'Login check', 'Triggers and flows', 'Backup', 'Sample record'], 'Approve this run on SANDBOX'],
    ['correction-records', ['count_listed', 'save_backup'], ['Login check', 'Triggers and flows', 'Sandbox rehearsal'], 'Approve this run on PRODUCTION'],
    // 7b.1 s6: a WHERE change reruns the whole pre-check, so nothing is still valid.
    ['correction-records-filter', ['count_filter', 'login_can_change', 'list_automation', 'save_backup', 'create_test', 'rehearse_operation', 'rehearse_undo', 'delete_test'], [], 'Approve this run on PRODUCTION and SANDBOX'],
    ['correction-sandbox-filter', ['create_test', 'rehearse_operation', 'rehearse_undo', 'delete_test'], ['Count', 'Login check', 'Triggers and flows', 'Backup', 'Sample record'], 'Approve this run on SANDBOX'],
    ['correction-code', ['create_test', 'rehearse_operation', 'rehearse_undo', 'delete_test'], ['Count', 'Login check', 'Triggers and flows', 'Backup', 'Sample record'], 'Approve this run on SANDBOX'],
  ])('%s: only what the edit reruns, the rest still valid, and the button names the orgs it touches', async (name, steps, still, label) => {
    await open(name);
    expect(screen.getByTestId('run-changed')).toBeInTheDocument();
    expect(screen.getAllByTestId('run-step').map((s) => s.dataset.code)).toEqual(steps);
    expect(screen.queryAllByTestId('run-still-valid-check').map((e) => e.textContent.split(',')[0])).toEqual(still);
    expect(screen.getByTestId('run-approve')).toHaveTextContent(new RegExp(`^${label}$`));
  });
});

describe('7b.1 s7: the run page shows contract sections 1 to 8', () => {
  test('selection: a WHERE in full, Ids inline, or the Id file by path, count and checksum', async () => {
    await open('precheck-soql');
    expect(screen.getByTestId('run-selection')).toHaveAttribute('data-kind', 'soql');
    expect(screen.getByTestId('run-selection')).toHaveTextContent('Records of Gift__c where:');
    expect(screen.getByTestId('run-where')).toHaveTextContent("Source__c = 'Spring import' AND CreatedDate < 2026-11-20T00:00:00Z AND Campaign__c = null");
    cleanup();
    await open('precheck-ids');
    expect(screen.getByTestId('run-selection')).toHaveTextContent('45 Ids listed:');
    expect(screen.getByTestId('run-ids').textContent.split(', ')).toHaveLength(45);
    cleanup();
    await open('precheck-ids-file');
    expect(screen.getByTestId('run-ids-file')).toHaveTextContent('12,400 Ids in the file data-ops/demo_gift_campaign-x1y/2026-11-23/ids.csv, SHA-256');
    expect(screen.queryByTestId('run-ids')).toBeNull();
  });
  test('values: values.one with null shown as blank; values.per_row by file, columns, rows and checksum', async () => {
    await open('dataop-check-separate');
    const vals = screen.getAllByTestId('run-value');
    expect(vals.map((v) => v.textContent)).toEqual(['Campaign__c: "Spring 2026 Appeal"', 'Gift_Aid_Claimed__c: blank']);
    expect(vals.map((v) => v.dataset.blank)).toEqual(['false', 'true']);
    expect(screen.getByTestId('run-what-changes')).toHaveTextContent('Gift_Aid_Claimed__c to blank');
    cleanup();
    await open('dataop-per-row');
    expect(screen.getByTestId('run-values')).toHaveAttribute('data-kind', 'per_row');
    expect(screen.getByTestId('run-values')).toHaveTextContent('Row by row from gift-campaigns.csv, 45 rows');
    expect(screen.getByTestId('run-values-columns')).toHaveTextContent('Columns: Id, Campaign__c, Appeal__c');
  });
  test('the success check: read-back by default, or the separate query and its reason in full', async () => {
    await open('dataop-update');
    expect(screen.getByTestId('run-check')).toHaveAttribute('data-mode', 'read_back');
    expect(screen.getByTestId('run-check')).toHaveTextContent('(the default)');
    cleanup();
    await open('dataop-check-separate');
    expect(screen.getByTestId('run-check')).toHaveAttribute('data-mode', 'separate');
    expect(screen.getByTestId('run-check-reason')).toHaveTextContent('Why: The campaign rollup trigger rewrites Campaign__c on save');
    expect(screen.getByTestId('run-check-query')).toHaveTextContent("SELECT COUNT() FROM Gift__c WHERE Source__c = 'Spring import'");
  });
  test("a logic run: its writes, the scope line from batch_size, and class.input", async () => {
    await open('pretend-precheck-logic-writes', { desktop: ['running'] });
    expect(screen.getAllByTestId('run-write').map((w) => w.textContent)).toEqual([
      'Gift__c: update Stage__c and Closed_Reason__c', 'Payment_Allocation__c: insert Gift__c and Amount__c', 'Pledge_Reminder__c: delete']);
    expect(screen.getByTestId('run-batch-scope')).toHaveTextContent('1 record per batch. Each gift closes its pledge reminders in a flow that is not bulk-safe, so one gift per batch.');
    expect(screen.getByTestId('run-selection')).toHaveAttribute('data-kind', 'ids_file');
    expect(screen.getByTestId('run-class-input')).toBeInTheDocument();
  });
  test('undo pages name the request they undo, and show no rehearsal or check', async () => {
    for (const name of ['undo', 'pretend-undo-insert', 'pretend-undo-upsert']) {
      await open(name);
      expect(screen.getByTestId('run-undo-scope')).toHaveTextContent('request 9e5f1a4c-2b3d-4e5f-8a6b-7c8d9e0f1a2b');
      expect(screen.queryByTestId('run-rehearsal')).toBeNull();
      expect(screen.queryByTestId('run-check')).toBeNull();
      expect(screen.queryByTestId('run-selection')).toBeNull();
      cleanup();
    }
  });
});

describe('7b.1 s7: option B (contract 6) and Check results (contract 7)', () => {
  const openExtra = async (name, testid, desktop = ['running']) => {
    const source = simSource(name, { desktop });
    render(<RunPage source={source} />);
    await screen.findByTestId(testid);
    return source;
  };
  test('2.rp1: a stop before the write shows the fresh count and takes no count; it says to ask Claude for a resend link', async () => {
    await openExtra('dataop-stopped-fresh', 'run-resend-ask');
    expect(screen.getByTestId('run-outcome-fresh')).toHaveTextContent('The checks found 47 records now, inside the failure tolerance.');
    expect(screen.getByTestId('run-resend-ask')).toHaveTextContent('ask Claude for a resend link; you type the count there.');
    expect(screen.getByTestId('run-resend-ask')).toHaveAttribute('data-resent', 'false');
    expect(screen.queryByTestId('run-retry')).toBeNull();
    expect(screen.queryByTestId('run-retry-count')).toBeNull();
    expect(document.querySelector('[data-action]')).toBeNull();
  });
  test('2.rp1 (hub m65): outside the tolerance, neutral words; changed records are named and listed', async () => {
    // s18e (hub m65): the neutral sentence inside and outside the tolerance; a resend is offered outside it too, as
    // the contract (section 6) and switchboard_resend_stop allow.
    await openExtra('dataop-stopped-fresh-outside', 'run-resend-ask');
    expect(screen.getByTestId('run-outcome-fresh')).toHaveTextContent(
      'Some records changed after the pre-check, so the count no longer matches. The checks found 61 records now, OUTSIDE the failure tolerance.');
    expect(screen.queryByText(/diagnosis allowed/)).toBeNull();
    expect(screen.getByTestId('run-resend-ask')).toHaveAttribute('data-resent', 'false');
    // Cold review s18e: the sentence appears once.
    expect(screen.getByTestId('run-outcome-fresh').textContent.split('Some records changed after the pre-check').length).toBe(2);
    cleanup();
    await openExtra('dataop-stopped-fresh', 'run-resend-ask');
    expect(screen.getByTestId('run-outcome-fresh')).toHaveTextContent(
      'Some records changed after the pre-check, so the count no longer matches. The checks found 47 records now, inside the failure tolerance.');
    cleanup();
    await openExtra('dataop-stopped-left-out', 'run-outcome-left-out');
    expect(screen.getByTestId('run-outcome-fresh')).toHaveTextContent(
      'Some records changed after the pre-check, so the count no longer matches. They are listed below. The checks found 43 records now, inside the failure tolerance.');
    // The sentence comes before the list.
    // eslint-disable-next-line no-bitwise
    expect(screen.getByTestId('run-outcome-fresh').compareDocumentPosition(screen.getByTestId('run-outcome-left-out')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const rows = screen.getAllByTestId('run-left-out-row');
    expect(rows.map((x) => x.getAttribute('data-kind'))).toEqual(['edited', 'gone']);
    expect(rows[0]).toHaveTextContent('a0B5e00000AbCdEAA1');
    expect(rows[0]).toHaveTextContent('Jo Smith');
    expect(screen.getByTestId('run-outcome-left-out')).toHaveTextContent('2 records');
  });
  test('2.rp1: once a resend link of it was used, the stopped page says it is closed', async () => {
    await openExtra('dataop-stopped-resent', 'run-resend-ask');
    expect(screen.getByTestId('run-resend-ask')).toHaveAttribute('data-resent', 'true');
    expect(screen.getByTestId('run-resend-ask')).toHaveTextContent('Resent on its own link');
    expect(document.querySelector('[data-action]')).toBeNull();
    cleanup();
    // Cold review s18b: after the resend recorded its own outcome, this page has none, and still says it was resent.
    await openExtra('dataop-stopped-resent-done', 'run-resend-ask');
    expect(screen.getByTestId('run-resend-ask')).toHaveAttribute('data-resent', 'true');
    expect(screen.queryByTestId('run-outcome')).toBeNull();
  });
  test('2.rp1: an unused resend link shows no "After you approve" once nothing can be resent', async () => {
    await openExtra('dataop-resend-link-replaced', 'run-resend-gone');
    expect(screen.queryByTestId('run-after')).toBeNull();
  });
  test('2.rp1: a resend link shows the stop and what it leaves out; the button waits for the fresh count typed, then resends', async () => {
    const source = await openExtra('dataop-resend-link', 'run-retry-button');
    const sentCounts = [];
    const retry = source.retryCount;
    source.retryCount = async (count) => { sentCounts.push(count); return retry(count); };
    expect(screen.getByTestId('run-retry-fresh')).toHaveTextContent('The last run stopped before the write: nothing changed. Some records changed after the pre-check, so the count no longer matches. They are listed below. The checks found 43 records now, inside the failure tolerance.');
    expect(screen.getByTestId('run-retry-fresh').textContent.split('Some records changed after the pre-check').length).toBe(2);
    // Cold review s18e: the sentence comes before the list here too.
    // eslint-disable-next-line no-bitwise
    expect(screen.getByTestId('run-retry-fresh').compareDocumentPosition(screen.getByTestId('run-retry-left-out')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByTestId('run-retry-left-out')).toHaveTextContent('The resend leaves out: 2 records');
    // No Approve and no Don't run: consume refuses Approve on a resend link.
    expect(screen.queryByTestId('run-approve')).toBeNull();
    expect(screen.queryByTestId('run-dont')).toBeNull();
    const button = screen.getByTestId('run-retry-button');
    expect(button).toHaveTextContent('Run the data operation again at 43');
    expect(button).toBeDisabled();
    fireEvent.change(screen.getByTestId('run-retry-count'), { target: { value: '45' } });
    expect(button).toBeDisabled();
    fireEvent.change(screen.getByTestId('run-retry-count'), { target: { value: '43' } });
    expect(button).toBeEnabled();
    together();
    fireEvent.click(button);
    const sent = await screen.findByTestId('run-sent');
    expect(sent).toHaveAttribute('data-mode', 'retry_count');
    expect(sentCounts).toEqual([43]);
    expect(screen.getAllByTestId('run-sent')).toHaveLength(1);
    expect(screen.getByTestId('run-result-line')).toHaveTextContent('SIMULATION run sim-dataop-resend-link resent at count 43');
    expect(document.querySelector('[data-action]')).toBeNull();
  });
  test('s18d: a resend link shows the fresh count, 43, everywhere, and no approve wording; the original page still shows 45', async () => {
    await openExtra('dataop-resend-link', 'run-retry-button');
    // The selection still lists its 45 Ids (the resend leaves 2 out), and the shell's red bar (look.js, the extension's
    // cue that the page waits on a click, as on Check results) is outside the card; everything else says 43.
    const card = screen.getByTestId('run-card');
    const selection = screen.getByTestId('run-selection').textContent;
    const page = card.textContent.replace(selection, '').replace(/The 45 Ids diagnosis listed from the import log\./, '');
    expect(page).not.toMatch(/(?<!\d|\d,)45(?!\d|,\d)/);
    expect(page).not.toMatch(/approv/i);
    expect(screen.getByTestId('run-headline')).toHaveTextContent('UPDATES 43 LIVE GIFTS');
    const steps = screen.getAllByTestId('run-step');
    expect(steps.find((s) => s.getAttribute('data-code') === 'type_count')).toHaveTextContent('You type the count, 43, in the terminal');
    expect(steps.find((s) => s.getAttribute('data-code') === 'write')).toHaveTextContent('Write the 43 records.');
    expect(screen.getByTestId('run-reads-writes')).toHaveTextContent('Known before you send: records to change: 43');
    const after = screen.getByTestId('run-after');
    expect(after).toHaveTextContent('After you send');
    expect(after).toHaveTextContent('runs the checks before the write again, then asks you to type the count you typed here, 43.');
    cleanup();
    await openExtra('dataop-update', 'run-approve');
    const steps45 = screen.getAllByTestId('run-step');
    expect(steps45.find((s) => s.getAttribute('data-code') === 'type_count')).toHaveTextContent('You type the count, 45, in the terminal');
    expect(steps45.find((s) => s.getAttribute('data-code') === 'write')).toHaveTextContent('Write the 45 records.');
    expect(screen.getByTestId('run-reads-writes')).toHaveTextContent('Known before you approve: records to change: 45');
    expect(screen.getByTestId('run-after')).toHaveTextContent('After you approve');
    expect(screen.getByTestId('run-after')).toHaveTextContent('asks you to type the count, 45.');
  });
  test('2.rp1: a resend link whose stop another run replaced offers nothing', async () => {
    await openExtra('dataop-resend-link-replaced', 'run-resend-gone');
    expect(screen.getByTestId('run-resend-gone')).toHaveTextContent('another run replaced the stop it resends');
    expect(screen.queryByTestId('run-retry-count')).toBeNull();
    expect(document.querySelector('[data-action]')).toBeNull();
  });
  test("2.rp1 (Q42): a used resend link shows the resend's own outcome", async () => {
    await openExtra('dataop-resend-done', 'run-outcome-resend');
    const out = screen.getByTestId('run-outcome-resend');
    expect(out).toHaveAttribute('data-backup-retaken', 'true');
    expect(out).toHaveTextContent('Resent at count 43. The backup was retaken just before the write.');
    expect(screen.getByTestId('run-outcome-resend-left-out')).toHaveTextContent('Left out of the resend: 2 records');
    expect(document.querySelector('[data-action]')).toBeNull();
  });
  test('s18e: the finished resend link page lists three kinds, and the +0000 time shows as a time', async () => {
    await openExtra('dataop-resend-link-done', 'run-outcome-resend');
    const list = screen.getByTestId('run-outcome-resend-left-out');
    expect(list).toHaveTextContent('Left out of the resend: 3 records');
    expect(new Set([...list.querySelectorAll('[data-kind]')].map((e) => e.getAttribute('data-kind')))).toEqual(new Set(['edited', 'gone', 'new']));
    expect(list).toHaveTextContent('Sam Ortiz');
    expect(list.textContent).not.toContain('+0000');
    const when = list.querySelector('[data-kind="new"]').querySelectorAll('td')[3].textContent;
    expect(when).toMatch(/\d/);
    expect(when).not.toMatch(/Invalid|2026-11-23T/);
    expect(document.querySelector('[data-action]')).toBeNull();
  });
  test('desktop not ready on a resend link: Check again in place of the button', async () => {
    await openExtra('dataop-resend-link', 'run-desktop-not-ready', ['not_running']);
    expect(screen.queryByTestId('run-retry-button')).toBeNull();
    expect(screen.getAllByTestId('run-check-again')).toHaveLength(1);
  });
  test('a finished logic run offers Check results; the click sends it, with its own line', async () => {
    await openExtra('pretend-logic-check-results', 'run-check-results-button');
    const will = screen.getByTestId('run-check-results-will');
    expect(will).toHaveTextContent('Read the batch job by its Id');
    expect(will).toHaveTextContent('Remove the temporary class GiftStageFixBatch and its test class GiftStageFixBatchTest from example-prod.');
    expect(will).toHaveTextContent('Delete the Id file the run uploaded.');
    together();
    fireEvent.click(screen.getByTestId('run-check-results-button'));
    await screen.findByTestId('run-sent');
    expect(screen.getByTestId('run-result-line')).toHaveTextContent('SIMULATION run sim-pretend-logic-check-results check results');
  });
  test('after Check results: what it found, and nothing more offered', async () => {
    render(<RunPage source={simSource('pretend-logic-check-results-done', { desktop: ['running'] })} />);
    const cr = await screen.findByTestId('run-check-results-run');
    expect(cr).toHaveAttribute('data-state', 'pass');
    const found = screen.getByTestId('run-check-results-found');
    expect(found).toHaveTextContent('Batch job: Completed, 7 of 7 batches done, 0 errors');
    expect(found).toHaveTextContent('Read back: 1,240 of 1,240 records as declared');
    expect(found).toHaveTextContent('Removed: GiftStageFixBatch, GiftStageFixBatchTest');
    expect(found).toHaveTextContent('Id file: deleted');
    expect(screen.queryByTestId('run-check-results-button')).toBeNull();
    expect(document.querySelector('[data-action]')).toBeNull();
    // 7b.1 s8 (contract 7): a passed Check results marked the class and the Id file gone.
    expect(screen.queryByTestId('run-class-kept')).toBeNull();
    expect(screen.queryByTestId('run-id-file-left')).toBeNull();
  });
});

describe('7b.1 s8b: Alex\'s test of s8, and the class Deploy and count left (hub m4)', () => {
  const settled = async (name, desktop = ['running']) => {
    render(<RunPage source={simSource(name, { desktop })} />);
    await waitFor(() => expect(screen.getByTestId('run-headline')).toHaveAttribute('data-settled', 'true'));
  };
  test('item 1: after Start, the batch job by Id and start time, and Check results offered', async () => {
    await settled('pretend-logic-started');
    expect(screen.getByTestId('run-outcome-job')).toHaveTextContent('Batch job 7075g00000XyZ12AAB, started');
    expect(screen.getByTestId('run-check-results-button')).toBeInTheDocument();
    expect(screen.getByTestId('run-outcome-id-file')).toHaveTextContent('Id file: left');
    expect(screen.getByTestId('run-outcome-class')).toHaveTextContent('Temporary class GiftStageFixBatch: still in production');
  });
  test('item 2: a passed Check results shows the Id file deleted and the class removed in "What the run did"', async () => {
    await settled('pretend-logic-check-results-done');
    expect(screen.getByTestId('run-outcome-id-file')).toHaveTextContent('Id file: deleted, by Check results');
    expect(screen.getByTestId('run-outcome-class')).toHaveTextContent('Temporary class GiftStageFixBatch: removed with its test class, by Check results');
    expect(screen.queryByTestId('run-class-kept')).toBeNull();
    cleanup();
    await settled('pretend-logic-check-results-partial');
    expect(screen.getByTestId('run-outcome-id-file')).toHaveTextContent('Id file: deleted, by Check results');
    expect(screen.getByTestId('run-outcome-class')).toHaveTextContent('Temporary class GiftStageFixBatch: still in production');
    cleanup();
    // Before Check results, the Id file is still left.
    await settled('pretend-logic-check-results');
    expect(screen.getByTestId('run-outcome-id-file')).toHaveTextContent('Id file: left');
  });
  test('item 3: "After you approve" names the three requests, and the count typed at Start', async () => {
    await settled('pretend-dataop-logic-ids');
    const after = screen.getByTestId('run-after');
    expect(after).toHaveTextContent('Three requests, each by its own button. Deploy and count first');
    expect(after).toHaveTextContent('Then Start: you type the count, 1,240');
    expect(after).toHaveTextContent('Then Check results');
    expect(after).not.toHaveTextContent('deploys the reviewed class, then asks you to type the count');
  });
  test('item 4: a failed code check says it doesn\'t match', async () => {
    await settled('pretend-logic-code-check-failed');
    const cls = screen.getAllByTestId('run-code-check').find((c) => c.dataset.check === 'class');
    expect(cls).toHaveTextContent("FAIL: The class read back from production doesn't match the class at the reviewed commit.");
    expect(cls).not.toHaveTextContent('FAIL: The class read back from production matches');
  });
  test('hub m4: a class Deploy and count deployed, with no Start, reads as in production', async () => {
    await settled('pretend-logic-count-moved');
    expect(screen.getByTestId('run-class-deployed')).toHaveTextContent('temporary class GiftStageFixBatch and its test class were deployed to production by Deploy and count, and stay there until removed: Start isn\'t offered');
    cleanup();
    await settled('pretend-logic-deploy-passed');
    expect(screen.getByTestId('run-class-deployed')).toHaveTextContent('stay there until removed: Start runs the batch with them');
    cleanup();
    await settled('pretend-logic-code-check-failed');
    expect(screen.getByTestId('run-class-deployed')).toHaveTextContent('Start isn\'t offered, so they need removing');
    cleanup();
    await settled('pretend-logic-deploy-waiting');
    expect(screen.queryByTestId('run-class-deployed')).toBeNull();
    cleanup();
    // Once Start recorded an outcome, the outcome's own line applies instead.
    await settled('pretend-logic-started');
    expect(screen.queryByTestId('run-class-deployed')).toBeNull();
    expect(screen.getByTestId('run-class-kept')).toBeInTheDocument();
  });
  test('hub m4: the removal page for a class Deploy and count left removes the class and its test, no Id file', async () => {
    await settled('pretend-remove-temp-code-after-deploy');
    expect(screen.getByTestId('run-headline')).toHaveTextContent('REMOVES GiftStageFixBatch FROM example-prod');
    expect(screen.getByTestId('run-approve')).toBeInTheDocument();
  });
});

describe('7b.1 s8: the logic run in three phases (contract 7), the backup retaken (contract 6), and items a to e', () => {
  const settled = async (name, desktop = ['running']) => {
    render(<RunPage source={simSource(name, { desktop })} />);
    await waitFor(() => expect(screen.getByTestId('run-headline')).toHaveAttribute('data-settled', 'true'));
  };
  const actions = () => [...document.querySelectorAll('[data-action]')].map((b) => b.dataset.testid);
  test('Deploy and count is offered first; the click sends it with its own line, and nothing is written', async () => {
    await settled('pretend-dataop-logic-ids');
    expect(actions()).toEqual(['run-deploy-count']);
    expect(screen.queryByTestId('run-deploy-count-run')).toBeNull();
    together();
    fireEvent.click(screen.getByTestId('run-deploy-count'));
    const sent = await screen.findByTestId('run-sent');
    expect(sent).toHaveAttribute('data-mode', 'deploy_count');
    expect(sent).toHaveTextContent('Deploy and count sent to the desktop helper');
    expect(sent).toHaveTextContent('Nothing is written yet');
    expect(screen.getByTestId('run-result-line')).toHaveTextContent('SIMULATION run sim-pretend-dataop-logic-ids deploy and count');
  });
  test('while Deploy and count waits, no action is offered', async () => {
    await settled('pretend-logic-deploy-waiting');
    expect(screen.getByTestId('run-deploy-count-run')).toHaveAttribute('data-state', 'waiting');
    expect(actions()).toEqual([]);
    expect(screen.getByTestId('run-dont')).toBeInTheDocument();
  });
  test('Deploy and count passed: three code checks PASS and the count; Start waits for the count typed', async () => {
    await settled('pretend-logic-deploy-passed');
    const run = screen.getByTestId('run-deploy-count-run');
    expect(run).toHaveAttribute('data-state', 'pass');
    expect(screen.getAllByTestId('run-code-check').map((c) => [c.dataset.check, c.dataset.pass])).toEqual([['on_github', 'true'], ['class', 'true'], ['meta_xml', 'true']]);
    expect(screen.getAllByTestId('run-code-check')[1]).toHaveTextContent('PASS: The class read back from production matches the class at the reviewed commit.');
    expect(screen.getByTestId('run-deploy-count-found')).toHaveTextContent('Count: 1,240 records (this page: 1,240).');
    const start = screen.getByTestId('run-approve');
    expect(start).toHaveTextContent('Start: run the batch on 1,240 records');
    expect(start).toBeDisabled();
    fireEvent.change(screen.getByTestId('run-start-count'), { target: { value: '1204' } });
    expect(start).toBeDisabled();
    fireEvent.change(screen.getByTestId('run-start-count'), { target: { value: '1240' } });
    expect(start).toBeEnabled();
    together();
    fireEvent.click(start);
    const sent = await screen.findByTestId('run-sent');
    expect(sent).toHaveAttribute('data-mode', 'approve');
    expect(screen.getByTestId('run-result-line')).toHaveTextContent('SIMULATION run sim-pretend-logic-deploy-passed');
  });
  test('a code check failed: FAIL with its detail, nothing written, Start not offered; Deploy and count again is', async () => {
    await settled('pretend-logic-code-check-failed');
    const run = screen.getByTestId('run-deploy-count-run');
    expect(run).toHaveAttribute('data-state', 'fail');
    const cls = screen.getAllByTestId('run-code-check').find((c) => c.dataset.check === 'class');
    expect(cls).toHaveAttribute('data-pass', 'false');
    expect(cls).toHaveTextContent("FAIL: The class read back from production doesn't match the class at the reviewed commit. Line 41 differs");
    expect(run).toHaveTextContent("Nothing was written. Start isn't offered until Deploy and count passes.");
    expect(actions()).toEqual(['run-deploy-count']);
    expect(screen.getByTestId('run-deploy-count')).toHaveTextContent('Deploy and count again');
    expect(screen.queryByTestId('run-start-count')).toBeNull();
  });
  test('a count that moved since the page offers no Start', async () => {
    await settled('pretend-logic-count-moved');
    expect(screen.getByTestId('run-start-moved')).toHaveTextContent("Deploy and count found 1,251 records, not this page's 1,240, so Start isn't offered.");
    expect(actions()).toEqual([]);
  });
  test('Start sent and running: no action; then a partial Check results leaves only the class as left', async () => {
    await settled('pretend-logic-started');
    // s8b (Alex's test): Start ended with the job recorded, so its Id and start time show, and Check results is offered.
    expect(screen.getByTestId('run-outcome-job')).toHaveTextContent(/^Batch job 7075g00000XyZ12AAB, started .+\.$/);
    expect(actions()).toEqual(['run-check-results-button']);
    cleanup();
    await settled('pretend-logic-check-results-partial');
    expect(screen.getByTestId('run-check-results-found')).toHaveTextContent('Removed: nothing');
    // Review (s8): Check results passed and isn't offered again, so the line points at the removal run.
    expect(screen.getByTestId('run-class-kept')).toHaveTextContent("temporary class GiftStageFixBatch or its test class is still in production: Check results couldn't remove it");
    expect(screen.queryByTestId('run-id-file-left')).toBeNull();
    expect(screen.getAllByTestId('run-phase')[1]).toHaveTextContent('Data operation: finished: PASS');
    expect(screen.getAllByTestId('run-phase')[1]).not.toHaveTextContent('Id file left');
  });
  test('a resend at a new count says the backup was retaken', async () => {
    await settled('dataop-resent-new-count');
    // Review (s8): the resent run is still waiting, so the page says it retakes the backup, not that it did.
    expect(screen.getByTestId('run-backup-retaken')).toHaveTextContent('Sent again at count 47: this run retakes the backup');
  });
  test('items b and c: Reads in / Writes in name every object; the set-up rehearsal lists its inserts and its clean-up', async () => {
    await settled('pretend-precheck-logic-writes');
    const rw = screen.getByTestId('run-reads-writes');
    expect(rw).toHaveTextContent('Reads in example-prod: Gift__c, Payment_Allocation__c and Pledge_Reminder__c records');
    // s21b (contract 5, revision 22): no set-up on a logic run, so no Account here; the set-up is on precheck-rehearsal-setup.
    expect(rw).toHaveTextContent('Reads in example-dev1: TEST Gift__c, Payment_Allocation__c and Pledge_Reminder__c records');
    expect(rw).toHaveTextContent('Writes in example-dev1: creates and changes TEST Gift__c, Payment_Allocation__c and Pledge_Reminder__c records');
    const step = (code) => document.querySelector(`[data-code="${code}"]`);
    expect(step('create_test')).not.toHaveTextContent('set-up');
    expect(step('delete_test')).toHaveTextContent('Delete the TEST records.');
    expect(step('check_search_count')).toBeNull();
    cleanup();
    await settled('precheck-rehearsal-setup');
    expect(step('create_test')).toHaveTextContent("Insert the set-up's TEST records, in order: Account from test-donors.csv and Gift__c from test-gifts.csv");
    expect(step('delete_test')).toHaveTextContent('Delete everything the TEST-records queries find, children before parents');
    expect(screen.getByTestId('run-reads-writes')).toHaveTextContent('Reads in example-dev1: TEST Gift__c and Account records');
    cleanup();
    await settled('pretend-logic-deploy-passed');
    expect(screen.getByTestId('run-reads-writes')).toHaveTextContent('Writes in example-prod: updates Gift__c records');
  });
  test('item e: no page shows an sf command', async () => {
    for (const name of ['pretend-dataop-logic-ids', 'pretend-logic-deploy-passed', 'pretend-precheck-logic-writes', 'pretend-logic-check-results-done']) {
      await settled(name);
      expect(document.body.textContent).not.toMatch(/\bsf (project|apex|data|org)\b/);
      cleanup();
    }
  });
});
