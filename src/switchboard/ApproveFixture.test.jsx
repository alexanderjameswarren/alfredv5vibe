import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { supabase } from '../supabaseClient';
import App from '../App';

// dataops_alfred-d4x s6b: the dev-only fixture route. It renders the real ApprovePage with a sample payload, never
// calls fetch or Supabase, and is absent when NODE_ENV is production. 7b.1 C3: only the sf_dataquery fixture is left.

jest.mock('../supabaseClient', () => ({
  supabaseUrl: 'https://db.example',
  supabaseAnonKey: 'anon',
  supabase: { auth: { getSession: jest.fn(), signInWithOAuth: jest.fn() } },
}));
jest.mock('../Alfred', () => () => 'ALFRED HOME');
jest.mock('../OAuthConsent', () => () => 'CONSENT');

const ENV = process.env.NODE_ENV;

/**
 * The real App at the fixture's address, rendered with NODE_ENV as given. App checks NODE_ENV when it renders the
 * route as well as when it loads, so production can be shown here without loading a second copy of React. That the
 * build itself drops the route and its import is checked on the build output (s6b report).
 */
function appAt(path, env = ENV) {
  window.history.pushState({}, '', path);
  process.env.NODE_ENV = env;
  return render(<App />);
}

beforeEach(() => {
  global.fetch = jest.fn(() => { throw new Error('the fixture must never call fetch'); });
  supabase.auth.getSession.mockReset();
});
afterEach(() => {
  process.env.NODE_ENV = ENV;
  window.history.pushState({}, '', '/');
});

// dataop_link-k7d s6: the sf_dataquery fixture.
test('dev server: /approve-fixture/sf_dataquery shows the export link with manifest and undo, and nothing is fetched', async () => {
  appAt('/approve-fixture/sf_dataquery');
  expect(await screen.findByTestId('approve-production-read')).toHaveTextContent(/production, read only/i);
  expect(screen.getByTestId('approve-fixture-bar')).toHaveTextContent('nothing here reaches Supabase or the runner');
  expect(screen.getByTestId('approve-production-read-mode')).toHaveTextContent('Bulk exports');
  expect(screen.getAllByTestId('approve-dataquery-query').map((li) => li.getAttribute('data-step'))).toEqual(['manifest', 'undo']);
  expect(screen.getByText(/EXPORT demo_link_installments-x1y ON demo-prod: 2 QUERIES \(manifest, undo\), READ ONLY/)).toBeInTheDocument();
  expect(global.fetch).not.toHaveBeenCalled();
  expect(supabase.auth.getSession).not.toHaveBeenCalled();
});

test('the sf_dataquery choices: a leading newline kept, a count link, and the 100,000-character export', async () => {
  appAt('/approve-fixture/sf_dataquery');
  await screen.findByTestId('approve-dataquery');
  fireEvent.change(screen.getByTestId('approve-fixture-dataquery'), { target: { value: 'newline' } });
  await waitFor(() => expect(screen.getAllByTestId('approve-dataquery-query')).toHaveLength(1));
  expect(screen.getByTestId('approve-dataquery-soql').textContent.startsWith('\n\n    SELECT Id')).toBe(true);
  fireEvent.change(screen.getByTestId('approve-fixture-dataquery'), { target: { value: 'count' } });
  await waitFor(() => expect(screen.getByTestId('approve-production-read-mode')).toHaveTextContent('Counts'));
  expect(screen.getAllByTestId('approve-dataquery-query')).toHaveLength(3);
  expect(screen.getAllByTestId('approve-dataquery-source')[0]).toHaveTextContent('Rule Installments with no plan link');
  fireEvent.change(screen.getByTestId('approve-fixture-dataquery'), { target: { value: 'long' } });
  await waitFor(() => expect(screen.getByTestId('approve-dataquery-soql').textContent.length).toBeGreaterThan(99000));
  expect(screen.getByTestId('approve-dataquery-soql').textContent.length).toBeLessThanOrEqual(100000);
  expect(global.fetch).not.toHaveBeenCalled();
});

// dataquery_fixes-v3n: the sandbox and no-org-type choices.
test('the sf_dataquery fixture: a sandbox link has the SANDBOX banner and headline; an old link says org type not recorded', async () => {
  appAt('/approve-fixture/sf_dataquery');
  await screen.findByTestId('approve-production-read');
  expect(screen.queryByTestId('approve-org-type-missing')).toBeNull();
  fireEvent.change(screen.getByTestId('approve-fixture-dataquery'), { target: { value: 'sandbox' } });
  const banner = await screen.findByTestId('approve-sandbox-read');
  expect(banner).toHaveTextContent(/sandbox, read only/i);
  expect(banner).toHaveClass('bg-sky-700');
  expect(screen.queryByTestId('approve-production-read')).toBeNull();
  expect(screen.getByText(/^SANDBOX COUNTS demo_link_installments-x1y ON demo-sandbox: 3 QUERIES \(rules\), READ ONLY$/)).toBeInTheDocument();
  fireEvent.change(screen.getByTestId('approve-fixture-dataquery'), { target: { value: 'untyped' } });
  expect(await screen.findByTestId('approve-org-type-missing')).toHaveTextContent(/org type not recorded/i);
  expect(screen.getByTestId('approve-production-read')).toHaveClass('bg-orange-400');
  expect(screen.queryByTestId('approve-sandbox-read')).toBeNull();
  expect(global.fetch).not.toHaveBeenCalled();
});

test('sf_dataquery fixture: Approve and Don\'t run answer locally', async () => {
  appAt('/approve-fixture/sf_dataquery');
  fireEvent.click(await screen.findByRole('button', { name: /^approve and run$/i }));
  expect(await screen.findByText('dataquery fixture-action')).toBeInTheDocument();
  fireEvent.change(screen.getByTestId('approve-fixture-dataquery'), { target: { value: 'count' } });
  fireEvent.change(await screen.findByLabelText(/reason for not running/i), { target: { value: 'just looking' } });
  fireEvent.click(screen.getByRole('button', { name: /don't run/i }));
  expect(await screen.findByText('dataquery fixture-action cancelled: just looking')).toBeInTheDocument();
  expect(global.fetch).not.toHaveBeenCalled();
});

test('production: the fixture route is absent, so the address falls through to Alfred', async () => {
  appAt('/approve-fixture/sf_dataquery', 'production');
  expect(await screen.findByText('ALFRED HOME')).toBeInTheDocument();
  expect(screen.queryByTestId('approve-fixture-bar')).toBeNull();
  expect(screen.queryByTestId('approve-production-read')).toBeNull();
});

test('an unknown kind says there is no fixture for it', async () => {
  appAt('/approve-fixture/git');
  expect(await screen.findByText(/No fixture for git/)).toBeInTheDocument();
  expect(screen.getByText(/\/approve-fixture\/sf_dataquery/)).toBeInTheDocument();
});

// 7b.1 s11: the sf_read fixture, SELECT queries with their tags.
test('dev server: /approve-fixture/sf_read shows each query in full with its tag, and nothing is fetched', async () => {
  appAt('/approve-fixture/sf_read');
  const org = await screen.findByTestId('approve-sf-read-org');
  expect(org).toHaveTextContent(/production, read only/i);
  expect(screen.getByText('SF READ ON demo-prod (PRODUCTION): 4 QUERIES')).toBeInTheDocument();
  expect(screen.getByTestId('approve-sf-query-1-tag')).toHaveTextContent('Counts only');
  expect(screen.getByTestId('approve-sf-query-2-tag')).toHaveTextContent('Returns record values: actblue__APIID__c');
  expect(screen.getByTestId('approve-sf-query-3-tag')).toHaveTextContent('Returns record values: CALENDAR_MONTH(CreatedDate)');
  expect(screen.getByTestId('approve-sf-query-4-tag')).toHaveTextContent('Returns record values: Name, Amount__c, Contact__r.Email');
  expect(screen.getByTestId('approve-sf-query-4-soql').textContent).toContain('\nFROM Demo_Plan__c\n');
  expect(screen.queryByText(/production full data/i)).toBeNull();
  fireEvent.change(screen.getByTestId('approve-fixture-read'), { target: { value: 'sandbox' } });
  expect(await screen.findByText('SF READ ON demo-sandbox (SANDBOX): 1 QUERY')).toBeInTheDocument();
  expect(screen.getByTestId('approve-sf-read-org')).toHaveClass('bg-sky-700');
  fireEvent.change(screen.getByTestId('approve-fixture-read'), { target: { value: 'ten' } });
  await waitFor(() => expect(screen.getByTestId('approve-sf-query-10-soql').textContent).toHaveLength(20000));
  expect(global.fetch).not.toHaveBeenCalled();
  expect(supabase.auth.getSession).not.toHaveBeenCalled();
});

test('7b.1 C3: sf_dataop and sf_datawrite have no fixture now', async () => {
  for (const kind of ['sf_dataop', 'sf_datawrite']) {
    const { unmount } = appAt(`/approve-fixture/${kind}`);
    expect(await screen.findByText(new RegExp(`No fixture for ${kind}`))).toBeInTheDocument();
    expect(screen.queryByTestId('approve-fixture-bar')).toBeNull();
    unmount();
  }
  expect(global.fetch).not.toHaveBeenCalled();
});
