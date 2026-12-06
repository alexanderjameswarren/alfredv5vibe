import { useState } from 'react';
import { useParams } from 'react-router-dom';
import ApprovePage from './ApprovePage';

// DEV SERVER ONLY (dataops_alfred-d4x s6b). /approve-fixture/:kind renders the real ApprovePage with a sample payload
// and a fake runner and session, so a production link's page can be looked at without queueing a real run.
// Nothing here reaches Supabase or the runner: Approve and Don't run answer locally. App.js mounts the route only when
// process.env.NODE_ENV !== 'production', so a build never contains it.
// 7b.1 C3: the sf_dataop and sf_datawrite fixtures are removed with their pages; sf_dataquery stays.

// dataop_link-k7d s6: sf_dataquery samples. Invented values; the hashes are placeholders, not real SHA-256s.
const DQ_CODE = 'demo_link_installments-x1y';
const DQ_SELECTION = "SELECT Id, Demo_Plan__c, Paid__c\nFROM Demo_Installment__c\nWHERE Source__c = 'Demo Import'\n" +
  '  AND CreatedDate >= 2026-10-01T00:00:00Z\n  AND CreatedDate < 2026-11-18T00:00:00Z\n  AND Demo_Plan__c = null\n';
const DQ_BASE = {
  alias: 'demo-prod', org_type: 'production', repo: 'C:\\Users\\Alex\\projects\\demo-client', run: `data-ops/${DQ_CODE}/link-2026-11-19`,
  run_tag: `${DQ_CODE}-s6-k2p9`, request_sha256: '9b1e4c07d2a35f68e0c4b19a7d3e52f6a81c0d4e97b2f35a6c8d01e4b7a29f53',
};
const hashOf = (n) => `${String(n).repeat(4)}a7c19e04d8b2f6`.repeat(4).slice(0, 64);
export const SAMPLE_DATAQUERIES = {
  export: { ...DQ_BASE, queries: [
    { step: 'manifest', soql: DQ_SELECTION, sha256: hashOf(1), file: 'selection.soql' },
    { step: 'undo', soql: DQ_SELECTION, sha256: hashOf(1), file: 'selection.soql' },
  ] },
  newline: { ...DQ_BASE, queries: [
    { step: 'manifest', soql: `\n\n    ${DQ_SELECTION}`, sha256: hashOf(2), file: 'selection.soql' },
  ] },
  count: { ...DQ_BASE, queries: [
    { step: 'rules', soql: "SELECT COUNT() FROM Demo_Installment__c WHERE Source__c = 'Demo Import' AND Demo_Plan__c = null",
      sha256: hashOf(3), label: 'Installments with no plan link' },
    { step: 'rules', soql: 'SELECT COUNT() FROM Demo_Plan__c WHERE Rollup_Pending__c = true', sha256: hashOf(4),
      label: 'Plans whose totals are still updating' },
    { step: 'rules', soql: "SELECT COUNT() FROM Demo_Installment__c WHERE Source__c = 'Demo Import' AND Demo_Plan__c = null AND CreatedDate > 2026-11-18T00:00:00Z",
      sha256: hashOf(5), label: 'Installments with no plan link: new since the freeze' },
  ] },
  // The export cap: one query of 100,000 characters, to check the layout holds.
  long: { ...DQ_BASE, queries: [
    { step: 'before', soql: `SELECT Id, Name FROM Demo_Installment__c WHERE Name != '${'x'.repeat(100000 - 61)}'`, sha256: hashOf(6), label: 'broad snapshot' },
  ] },
};
// dataquery_fixes-v3n: a sandbox count link, and an old link with no org_type.
SAMPLE_DATAQUERIES.sandbox = { ...SAMPLE_DATAQUERIES.count, alias: 'demo-sandbox', org_type: 'sandbox' };
SAMPLE_DATAQUERIES.untyped = (({ org_type: _o, ...p }) => p)(SAMPLE_DATAQUERIES.export);
const dqHeadline = (p) => {
  const steps = [...new Set(p.queries.map((q) => q.step))];
  const n = p.queries.length;
  return `${p.org_type === 'sandbox' ? 'SANDBOX' : 'PRODUCTION'} ${['manifest', 'before', 'undo'].includes(steps[0]) ? 'EXPORT' : 'COUNTS'} ${DQ_CODE} ON ${p.alias}: ` +
    `${n} QUER${n === 1 ? 'Y' : 'IES'} (${steps.join(', ')}), READ ONLY`;
};

// 7b.1 s11: sf_read samples, {alias, production, queries: [{label, soql}]}. Invented objects and values.
// s13 (contract revision 5): the IWH duplicates and the by-month count select a grouped field, so both read
// "Returns record values"; only the plain COUNT() is Counts only.
const IWH_DUPLICATES = 'SELECT actblue__APIID__c, COUNT(Id) FROM Opportunity WHERE actblue__APIID__c != null ' +
  'GROUP BY actblue__APIID__c HAVING COUNT(Id) > 1';
export const SAMPLE_READS = {
  production: { alias: 'demo-prod', production: true, queries: [
    { label: 'Unlinked installments', soql: "SELECT COUNT() FROM Demo_Installment__c WHERE Source__c = 'Demo Import' AND Demo_Plan__c = null" },
    { label: 'Duplicate API ids', soql: IWH_DUPLICATES },
    { label: 'Plans by month', soql: 'SELECT CALENDAR_MONTH(CreatedDate) m, COUNT(Id) n FROM Demo_Plan__c GROUP BY CALENDAR_MONTH(CreatedDate)' },
    { label: 'Five failed plans', soql: "SELECT Id, Name, Amount__c, Contact__r.Email\nFROM Demo_Plan__c\nWHERE Status__c = 'Failed'\nORDER BY CreatedDate DESC\nLIMIT 5" },
  ] },
  sandbox: { alias: 'demo-sandbox', production: false, queries: [
    { label: 'Contacts', soql: 'SELECT COUNT() FROM Contact' },
  ] },
  // The query cap: ten queries, the last one 20,000 characters, to check the layout holds.
  ten: { alias: 'demo-prod', production: true, queries: Array.from({ length: 10 }, (_, i) => (i < 9
    ? { label: `Query ${i + 1}`, soql: `SELECT COUNT() FROM Demo_Plan__c WHERE Batch__c = ${i + 1}` }
    : { label: 'Long one', soql: `SELECT Id FROM Contact WHERE Name = '${'x'.repeat(20000 - 38)}'` })) },
};
const readHeadline = (p) => `SF READ ON ${p.alias} (${p.production ? 'PRODUCTION' : 'SANDBOX'}): ${p.queries.length} ` +
  `${p.queries.length === 1 ? 'QUERY' : 'QUERIES'}`;

const FIXTURES = { sf_dataquery: true, sf_read: true };

// Module-level, so ApprovePage's load effect sees the same functions on every render.
const fakeSession = () => Promise.resolve({ data: { session: { access_token: 'fixture' } } });

function fakeRunnerFor(payload, kind) {
  return async (route, body) => {
    if (route === 'preview') {
      const read = kind === 'sf_read';
      return { status: 200, body: { ok: true, kind, action_id: 'fixture-action', fingerprint: 'fixture-fp',
        project_code: read ? `sf-${payload.alias}` : DQ_CODE, expires_at: new Date(Date.now() + 30 * 60000).toISOString(),
        headline: read ? readHeadline(payload) : dqHeadline(payload), payload } };
    }
    if (route === 'approve') return { status: 200, body: { ok: true, action_id: 'fixture-action', sent: true } };
    if (route === 'cancel') return { status: 200, body: { ok: true, action_id: 'fixture-action', cancelled: true, reason: body?.reason ?? '' } };
    return { status: 409, body: { ok: false, error: `the fixture has no ${route}.` } };
  };
}
const RUNNERS = new Map();
const runnerFor = (key, payload, kind) => {
  if (!RUNNERS.has(key)) RUNNERS.set(key, fakeRunnerFor(payload, kind));
  return RUNNERS.get(key);
};

const READ_CHOICES = [['production', 'Production: counts and record values'], ['sandbox', 'Sandbox: one count'],
  ['ten', 'Ten queries, one of 20,000 characters']];

function ReadFixture() {
  const [which, setWhich] = useState('production');
  return (
    <div>
      <div data-testid="approve-fixture-bar" className="bg-gray-800 text-white text-sm px-4 py-2 flex flex-wrap gap-x-4 gap-y-1 items-center">
        <span className="font-bold">Dev fixture: nothing here reaches Supabase or the runner.</span>
        <label className="inline-flex items-center gap-2 min-h-[44px]">
          Read
          <select data-testid="approve-fixture-read" value={which} onChange={(e) => setWhich(e.target.value)}
            className="text-black rounded px-2 py-1 min-h-[36px]">
            {READ_CHOICES.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
          </select>
        </label>
      </div>
      <ApprovePage key={`read-${which}`} runner={runnerFor(`read-${which}`, SAMPLE_READS[which], 'sf_read')} session={fakeSession} />
    </div>
  );
}

const DQ_CHOICES = [['export', 'Export: manifest and undo'], ['newline', 'Export: leading newline'], ['count', 'Count link'],
  ['long', 'Export: 100,000 characters'], ['sandbox', 'Sandbox count link'], ['untyped', 'Old link: no org type']];

function DataqueryFixture() {
  const [which, setWhich] = useState('export');
  return (
    <div>
      <div data-testid="approve-fixture-bar" className="bg-gray-800 text-white text-sm px-4 py-2 flex flex-wrap gap-x-4 gap-y-1 items-center">
        <span className="font-bold">Dev fixture: nothing here reaches Supabase or the runner.</span>
        <label className="inline-flex items-center gap-2 min-h-[44px]">
          Link
          <select data-testid="approve-fixture-dataquery" value={which} onChange={(e) => setWhich(e.target.value)}
            className="text-black rounded px-2 py-1 min-h-[36px]">
            {DQ_CHOICES.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
          </select>
        </label>
      </div>
      <ApprovePage key={`dq-${which}`} runner={runnerFor(`dq-${which}`, SAMPLE_DATAQUERIES[which], 'sf_dataquery')} session={fakeSession} />
    </div>
  );
}

export default function ApproveFixture() {
  const { kind } = useParams();
  if (!FIXTURES[kind]) {
    return <p className="p-4 text-dark">No fixture for {kind}. Try /approve-fixture/sf_dataquery or /approve-fixture/sf_read.</p>;
  }
  return kind === 'sf_read' ? <ReadFixture /> : <DataqueryFixture />;
}
