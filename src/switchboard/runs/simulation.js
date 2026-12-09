// sb3_pages-h6v A2: the simulated source behind /run-sim/:scenario (dev server only). Invented values, no Supabase
// client, no network: every answer is made up here. A page reading through it carries the SIMULATION strip, because
// RunShell draws the strip unless the source's kind is exactly 'real'.

import { structuredPatch } from 'diff';
import { ANSWERS, simulatedState } from './desktopCheck';
import {
  DELETE_TEST_STEPS, EDIT_RERUNS, RECORDS_QUERY, REMOVE_CLASS_STEPS, REMOVE_FILE_ONLY_STEPS, logicDataopSteps, logicPhaseGroup, logicPrecheckSteps,
  deleteObjectsView, idFileName, precheckCodes, rehearsalOrg, rerunSteps, stepDef, targetOrg,
} from './runContract';

// ---------------------------------------------------------------------------
// s50 (6.pg2b, spec 17.28.1 item 1): each scenario's request.manifest, hand-written in the module's shape after data
// runs' two examples. Scenarios are never queued, so the module never builds theirs; on a real request the module's
// own manifest is the only source of the step texts.
// ---------------------------------------------------------------------------

const num = (v) => (typeof v === 'number' ? v.toLocaleString('en-US') : '?');
/** The made-up step words, the module's where its examples give them (a delete's pre-check, W6a's undo; s48d's). */
const SIM_TEXTS = {
  count_listed: (r) => `Count how many of the ${num(r.counts?.expected)} records listed still exist.`,
  count_filter: (r) => `Count what the filter matches now, against diagnosis's expected ${num(r.counts?.expected)}.`,
  login_can_change: (r) => `Check the login doing the run may change ${r.operation?.object ?? 'these'} records.`,
  login_can_delete: (r) => `Check the login doing the delete may delete ${r.operation?.object ?? 'these'} records.`,
  list_automation: () => 'List the triggers and flows that fire on save. It also saves automation.json on your PC.',
  save_backup: (r) => (r.operation?.kind === 'delete'
    ? "Save a full copy of every record and its children to your PC, count the records that point at them: deleted with them, blocking the delete, or links cleared, work out until when the recycle bin keeps them for a restore by hand (Salesforce's fixed 15 days, not read from the org), and send one sample record to Alfred. It also reads the integration users; saves backup.csv, children-<object>.csv, delete-reads.json, ids.csv and integrations.json on your PC."
    : "Save the records' current values to your PC as the backup, and send one sample record to Alfred. It also saves backup.csv on your PC."),
  count_children: (r) => `Count the child records that would be deleted with the ${num(r.counts?.expected)} records. It also reads the records that point at them.`,
  check_blanked_links: () => 'Count the links on other records that the delete would leave blank. It also reads the records that point at them.',
  check_blocking_links: () => 'Count the links on other records that would stop the delete. It also reads the records that point at them.',
  // 7b.1 s8 (item c, contract 5): with a set-up, its inserts in order; the org's triggers build the rest.
  create_test: (r) => (setupInserts(r).length
    ? `Insert the set-up's TEST records, in order: ${andList(setupInserts(r).map((s) => `${s.object} from ${s.file ?? '?'}`))}, so the sandbox's triggers build the records the operation needs. It also saves rehearsal-ids.csv on your PC.`
    : 'Create 3 TEST records like the sample. It also saves rehearsal-ids.csv on your PC.'),
  rehearse_operation: (r) => (r.operation?.kind === 'delete'
    ? 'Run the same delete and confirm each one is in the recycle bin. It also reads the records in the sandbox.'
    : 'Run the same operation and confirm each one changed. It also reads the records in the sandbox.'),
  rehearse_undo: () => 'Run the standard undo and confirm each one is back.',
  delete_test: (r) => (r.operation?.kind === 'delete'
    ? "Delete any TEST record still live (for a filter, the 1 that doesn't match) and confirm none is; the rest stay in the sandbox's recycle bin until Salesforce empties it."
    : setupInserts(r).length ? 'Delete everything the TEST-records queries find, children before parents, and confirm none is left.'
      : 'Delete the TEST records.'),
  // s21b (revision 22): set-up and keep_test_records are refused together, so keep_test has one wording.
  keep_test: () => 'Keep the TEST records in the sandbox for later.',
  // 7b.1 s8 (contract 7): a logic data operation's three requests, in plain words.
  validate_class: (r) => `Validate ${r.operation?.class?.name ?? 'the class'} and its test class against production, running the named tests; nothing is deployed yet.`,
  deploy_class: () => 'Deploy the class and its test class, each file taken at the reviewed commit, never from the working copy.',
  confirm_reviewed_code: () => 'Read the class and its -meta.xml back from production and compare each with the file at the reviewed commit: PASS or FAIL.',
  count_search: () => "Count the records the class's own query finds now.",
  count_ids: (r) => `Count how many of the Id file's ${num(r.selected_by?.ids_file?.count ?? r.counts?.expected)} records still exist.`,
  upload_ids: () => "Upload the Id file for the class to read.",
  skip_edited: () => 'Skip any record edited since the run, and list who changed it and when. It also saves changed-since.csv on your PC.',
  // s52: a delete's step 1 also counts what points at them, which its read_back recounts (cold review).
  still_match_backup: (r) => (r.operation?.kind === 'delete'
    ? 'Confirm the records still match the backup, and count the records that point at them: deleted with them, blocking the delete, or links cleared.'
    : 'Confirm the records still match the backup.'),
  login_can_write: (r) => `Confirm the login can still ${r.operation?.kind === 'delete' ? 'delete' : 'write'} ${r.operation?.object ?? 'these'} records.`,
  automation_unchanged: () => 'Confirm the triggers and flows are the same as when the pre-check read them. If they differ, the run stops with nothing changed.',
  // 7b.1 s9 (Alex's slip c): a removal page has no record count; its count is what it removes, found by find_kept_class.
  type_count: (r) => (r.page === 'remove_temp_code'
    ? `You type how many of them are still in production, at most ${removalParts(r).length} (${andList(removalParts(r))}), in the terminal. The first step lists any already gone; any other number stops with nothing changed.`
    : `You type the count, ${num(r.counts?.total ?? r.counts?.undo_up_to ?? r.counts?.expected)}, in the terminal; anything else stops with nothing changed.`),
  // s52: a delete's data operation in a delete's words (W6a's undo, a delete, is the module's example).
  write: (r) => (r.operation?.kind === 'delete'
    ? `Delete the ${num(r.counts?.total ?? r.counts?.expected)} records to the recycle bin (a bulk job), with their cascade children, and clear links to them. It also saves progress.json, write.csv, written.csv and failures.csv on your PC.`
    : r.operation?.kind === 'logic'
      ? "Start the class's batch job and record its job Id. Its email to you, when it finishes, is your cue for Check results."
      : `Write the ${num(r.counts?.total ?? r.counts?.undo_up_to ?? r.counts?.expected)} records. It also saves progress.json, write.csv, written.csv and failures.csv on your PC.`),
  read_back: (r) => (r.operation?.kind === 'delete'
    ? 'Confirm each record is in the recycle bin, and recount the children deleted with them that step 1 found.'
    : r.operation?.kind === 'logic'
      ? 'Read the batch job by its Id (status, batches, errors), then read back what the Writes row declares.'
      : 'Read each record back and confirm the goal, and that nothing else changed.'),
  save_results: () => "Save the run's results to your PC and to Alfred. It also saves results.json on your PC.",
  // 7b.1 s13 (item 1): a removal page's first two steps in plain words, not their codes.
  find_kept_class: (r) => `Check production for ${andList(removalParts(r)) || 'what this run removes'}, and list any that are already gone.`,
  validate_removal: (r) => `Check that removing the class ${r.operation?.class?.name ?? '?'} and its test class ${r.operation?.class?.test_class ?? '?'} would succeed in production, running the named tests. Nothing is removed yet.`,
  // s57 (data runs' s52d, the start marker): a removal page's two clean-up steps, in the module's words. Elsewhere
  // (a logic data operation's delete_id_file, a delete page's confirm_gone) they keep the code's words.
  delete_id_file: (r) => (r.page === 'remove_temp_code'
    ? `Delete the Id file ${idFileName(r)} and the class's start marker from production.` : codeWords('delete_id_file')),
  confirm_gone: (r) => {
    if (r.page !== 'remove_temp_code') return codeWords('confirm_gone');
    return (r.steps ?? []).some((s) => s.code === 'delete_id_file')
      ? 'Confirm the class and its test class are gone, and, on its own, that the Id file is gone.'
      : "Confirm the class and its test class are gone, then delete the class's start marker.";
  },
};
const codeWords = (code) => `${code.charAt(0).toUpperCase()}${code.slice(1).replace(/_/g, ' ')}.`;
const andList = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
/** 7b.1 s8 (contract 5): the rehearsal set-up's inserts, {object, file}, in order. */
const setupInserts = (r) => (Array.isArray(r.rehearsal?.setup) ? r.rehearsal.setup : []).map((s) => s?.insert).filter((x) => x && typeof x.object === 'string');
/** 7b.1 s8 (contract 7): a logic run's declared writes. */
const logicWrites = (r) => (r.operation?.kind === 'logic' && Array.isArray(r.operation.writes) ? r.operation.writes.filter((w) => w && typeof w.object === 'string') : []);
const WRITE_VERBS = { insert: 'creates', update: 'updates', delete: 'deletes' };
/** 7b.1 s9 (slips b, c): what a removal page removes: the class and its test class, and the Id file, by its steps. */
const removalParts = (r) => {
  const codes = (r.steps ?? []).map((s) => s.code);
  const c = r.operation?.class ?? {};
  return [...(codes.includes('remove_class') ? [`the class ${c.name ?? '?'}`, `its test class ${c.test_class ?? '?'}`] : []),
    ...(codes.includes('delete_id_file') ? [`the Id file ${idFileName(r)}`] : [])];
};

/** A scenario request's manifest, version 1. */
export function simManifest(r) {
  const t = targetOrg(r);
  const sbx = rehearsalOrg(r);
  const prod = (r.orgs ?? []).some((o) => o.org_type === 'production');
  const obj = r.operation?.object ?? 'the records';
  // 7b.1 s8 (item b): every object the run reads or writes: a logic run's writes, and the set-up's inserts in the sandbox.
  const lw = logicWrites(r);
  // 2.rp1 s27: a delete page reads and deletes every object of the kept sets, children first (counts.by_object).
  const delObjects = deleteObjectsView(r)?.map((x) => x.object) ?? null;
  const targetObjects = delObjects ?? [...new Set([obj, ...lw.map((w) => w.object)])];
  const sandboxObjects = [...new Set([...targetObjects, ...setupInserts(r).map((s) => s.object)])];
  // 7b.1 s8 (contract 7): a logic data operation's steps are grouped by its three requests.
  const phaseGroup = (code) => (r.page === 'dataop' && r.operation?.kind === 'logic' ? logicPhaseGroup(code, r.operation.class?.input) : null);
  const steps = (r.steps ?? []).map((s) => {
    const g = phaseGroup(s.code) ?? stepDef(s.code, r.page)?.group ?? 'Steps';
    const text = (SIM_TEXTS[s.code]?.(r) ?? (s.code === 'write_step' ? `${s.object ?? '?'}: ${s.kind ?? '?'} ${num(s.count)} records.` : codeWords(s.code)));
    // The module never says production on a run on sandboxes only (share item 6).
    return { code: s.code, group: prod ? g : g.replace(/^Production /, 'Target '), text: prod ? text : text.replace(/production/gi, 'the target') };
  });
  const codes = steps.map((s) => s.code);
  const pre = ['precheck', 'correction'].includes(r.page);
  const writes = ['dataop', 'undo', 'delete_test_data', 'remove_temp_code'].includes(r.page);
  const del = r.operation?.kind === 'delete';
  const c = r.counts ?? {};
  const total = r.page === 'undo' ? c.undo_up_to ?? c.expected : c.total ?? c.expected;
  // 7b.1 s9 (Alex's slip b): a removal page changes no record; it reads and removes code and the Id file.
  if (r.page === 'remove_temp_code') {
    const parts = andList(removalParts(r));
    return {
      version: 1,
      orgs: (r.orgs ?? []).map(({ alias, role, org_type }) => ({ alias, role, org_type })),
      identity_line: `Before its first step on each org, the run reads the org's identity (its org Id against orgs.json, and the login's user): ${(r.orgs ?? []).map((o) => `${o.alias} (target, ${o.org_type})`).join(', ')}.`,
      steps,
      reads: [{ org: t?.alias ?? '?', what: `whether ${parts} are still there` }],
      writes: [{ org: t?.alias ?? '?', what: `removes ${parts}; it changes no record` }],
      counts: {},
      pc: { files: ['results.json'], file_of_rows: null },
      alfred: ['the counts and pass or fail of each step', 'what it removed and what it found already gone', 'where it stopped and why, if it stops (names and counts only)'],
    };
  }
  return {
    version: 1,
    orgs: (r.orgs ?? []).map(({ alias, role, org_type }) => ({ alias, role, org_type })),
    identity_line: `Before its first step on each org, the run reads the org's identity (its org Id against orgs.json, and the login's user) and ${targetObjects.length > 1 ? "each object's" : "the object's"} description: ${(r.orgs ?? []).map((o) => `${o.alias} (${o.role === 'rehearsal' ? 'rehearsal' : 'target'}, ${o.org_type})`).join(', ')}.`,
    steps,
    reads: [{ org: t?.alias ?? '?', what: `${andList(targetObjects)} records` }, ...(pre && sbx ? [{ org: sbx.alias, what: `TEST ${andList(sandboxObjects)} records` }] : [])],
    // s52: a delete deletes to the recycle bin, and its rehearsal deletes its TEST records there.
    writes: [...(writes ? [{ org: t?.alias ?? '?', what: del ? `deletes ${andList(delObjects ?? [obj])} records to the recycle bin`
      : lw.length ? andList(lw.map((w) => `${WRITE_VERBS[w.operation] ?? 'writes'} ${w.object} records`)) : `writes ${obj} records` }] : []),
      ...(pre && sbx ? [{ org: sbx.alias, what: del ? `creates TEST ${obj} records and deletes them to the recycle bin` : `creates and changes TEST ${andList(sandboxObjects)} records` }] : [])],
    counts: {
      ...(Number.isInteger(total) ? { records: total } : {}),
      ...(Number.isInteger(c.update) ? { update: c.update } : {}), ...(Number.isInteger(c.create) ? { create: c.create } : {}),
      ...(r.page === 'dataop' && Number.isInteger(c.children) ? { children_deleted: c.children, links_blanked: c.links_blanked ?? 0, links_blocking: c.links_blocking ?? 0 } : {}),
    },
    pc: { files: [...(codes.includes('save_backup') ? ['backup.csv'] : []), 'results.json'], file_of_rows: r.operation?.file ? `C:\\Users\\you\\Switchboard\\files\\${r.operation.file}` : null },
    alfred: ['the counts and pass or fail of each step', ...(codes.includes('save_backup') ? ['one sample record (its fields named in the window), kept 24 hours'] : []),
      'where it stopped and why, if it stops (names and counts only)'],
    // Contract 5 (revision 22): the set-up's layers, one step per layer (a step's rows may name the step before).
    ...(Array.isArray(r.rehearsal?.setup) && r.rehearsal.setup.length
      ? { setup: { layers: r.rehearsal.setup.map((_, i) => [i + 1]) } } : {}),
  };
}
/** A scenario's request with its manifests: its own; a data operation's rerun_manifest; a correction's base_manifest. */
export function withManifests(r) {
  if (!r || typeof r !== 'object') return r;
  return {
    ...r, manifest: simManifest(r),
    // s50b: the module's whole pre-check, as `sb manifest` prints a data operation's rerun_manifest.
    ...(r.page === 'dataop' ? { rerun_manifest: simManifest({ ...r, page: 'precheck', steps: precheckCodes(r).map((code) => ({ code })) }) } : {}),
    ...(r.page === 'correction' ? { base_manifest: simManifest({ ...r, steps: r.base_steps ?? r.steps }) } : {}),
  };
}

const HOUR = 60 * 60 * 1000;
const iso = (t) => new Date(t).toISOString();
const hash = (n) => `${String(n).repeat(6)}9c2a7be104d55c86a1e0f2b7c943d1a8e65f02c47b9d13e5a0c8f6b2d71e94`.slice(0, 64);

const PROD = { alias: 'example-prod', org_type: 'production', role: 'target' };
const SANDBOX = { alias: 'example-dev1', org_type: 'sandbox', role: 'rehearsal' };
const CODE = 'demo_gift_campaign-x1y';
/** 7b.1 s7: `count` made-up 18-character Gift Ids, the `seed` keeping two lists apart. */
const simIds = (count, seed = 0) => Array.from({ length: count }, (_, i) => `a0B5g0000${seed}${String(i).padStart(5, '0')}AAV`);
const IDS_SOQL = "SELECT Id, Campaign__c FROM Gift__c\nWHERE Id IN ('a0B5g0000000000AAV', 'a0B5g0000000001AAV', ...)";
// s30 (16.2): a fixed cutoff, never a relative date, so the count can't move between the pre-check and the write.
// 7b.1 s7 (contract 1): the WHERE alone; the code adds SELECT and FROM.
const FILTER_WHERE = "Source__c = 'Spring import'\n  AND CreatedDate < 2026-11-20T00:00:00Z\n  AND Campaign__c = null";
const FILTER_TEXT = "Source__c = 'Spring import', created before 20 November 2026, with no campaign.";
const soqlQueries = (where) => [{ label: RECORDS_QUERY, soql: `SELECT Id, Campaign__c FROM Gift__c\nWHERE ${where}` }];
/** Contract 5: how the rehearsal finds its TEST records, and which of them the selection must pick and skip. */
const REHEARSAL = {
  // Contract 5 (revision 22): one {object, soql} per object.
  test_records: [{ object: 'Gift__c', soql: "SELECT Id, Name, Campaign__c FROM Gift__c WHERE Name LIKE 'TEST-%'" }],
  expect: { key_field: 'Name', pick: ['TEST-1', 'TEST-2'], skip: ['TEST-3'] },
};
const VALUES_ONE = (fields) => ({ one: { fields } });

const base = (over) => ({
  simulation: true,
  project_code: CODE,
  run_tag: `${CODE}-s4-ab12`,
  client: 'Example Charity',
  problem: { label: 'P1a', sentence: 'Gifts imported on 3 November were saved with no campaign, so the Spring appeal report shows them as unattributed.' },
  side_effects: "Saving a gift recalculates its donor's campaign rollups, and the Gift After Save flow sends no email for this field.",
  operation: { kind: 'update', object: 'Gift__c', object_label: 'Gift', values: VALUES_ONE({ Campaign__c: 'Spring 2026 Appeal' }) },
  selected_by: { kind: 'ids', text: 'The 45 Ids diagnosis listed from the import log.', ids: simIds(45) },
  counts: { expected: 45, total: 45 },
  rehearsal: REHEARSAL,
  ...over,
});
/** The request without the parts only a pre-check, data operation or correction carries. */
const withoutRunParts = ({ rehearsal: _h, check: _c, batch_size: _b, ...r }) => r;

const PRECHECK_STEPS = ['count_listed', 'login_can_change', 'list_automation', 'save_backup', 'create_test', 'rehearse_operation', 'rehearse_undo', 'delete_test'];
const PRECHECK_FILTER_STEPS = ['count_filter', ...PRECHECK_STEPS.slice(1)];
const DATAOP_STEPS = ['still_match_backup', 'login_can_write', 'automation_unchanged', 'type_count', 'write', 'read_back', 'save_results'];
const codes = (list) => list.map((code) => ({ code }));

/** The evidence of a passed pre-check, `hoursAgo` hours before now. */
const passedEvidence = (now, hoursAgo) => ['count', 'login', 'automation', 'backup', 'sample', 'rehearsal']
  .map((check, i) => ({ check, org: check === 'rehearsal' ? 'sandbox' : 'production', passed_at: iso(now - hoursAgo * HOUR + i * 60 * 1000) }));


/** A data operation page on the update scenario's frame, with its own operation, counts, undo and sample. */
function dataop(now, over, records) {
  const s = SCENARIOS['dataop-update'].build(now);
  // 2.rp1 s29b (revision 25): an insert, an upsert or a multi (every step an insert) carries no rehearsal block.
  const { rehearsal: _h, ...noRehearsal } = s.request;
  const frame = ['insert', 'upsert', 'multi'].includes(over.operation?.kind) ? noRehearsal : s.request;
  return { request: { ...frame, ...over }, sample: { records } };
}

const UNDO_STEPS = ['skip_edited', 'login_can_write', 'automation_unchanged', 'type_count', 'write', 'read_back', 'save_results'];
/**
 * The undo page, 1 hour after the run. An undo restores from the backup on the PC and has no deadline, and no
 * 24-hour expiry. s51: a delete has no undo run (`base: 'dataop-delete'` makes the stored, retired one).
 */
// s39 (data runs' w24): each undo page's headline, by the kind of run it undoes.
const UNDO_HEADLINES = {
  delete: (up) => `UNDO ${CODE}: RESTORES UP TO ${up} LIVE GIFTS IN example-prod FROM THE RECYCLE BIN`,
  insert: (up) => `UNDO ${CODE}: DELETES UP TO ${up} GIFTS THE RUN CREATED IN example-prod`,
  upsert: (up, c) => `UNDO ${CODE}: PUTS BACK UP TO ${c.update} UPDATED GIFTS AND DELETES UP TO ${c.create} CREATED IN example-prod`,
};
/** 7b.1 s7 (option B): a data operation whose run stopped at the fresh count, before the write, changing nothing. */
// 2.rp1 (contract 6, Q52): records changed since the pre-check, which a resend leaves out.
const LEFT_OUT = [
  { Id: 'a0B5e00000AbCdEAA1', kind: 'edited', changed_by: 'Jo Smith', changed_at: '2026-11-23T14:02:11Z' },
  { Id: 'a0B5e00000AbCdEAA2', kind: 'gone', changed_by: 'Integration User', changed_at: '2026-11-23T14:05:40Z' },
];
function freshStop(now, count, inside, leftOut = []) {
  return {
    ...SCENARIOS['dataop-update'].build(now),
    run: { consumed_at: iso(now - 20 * MIN), picked_up_at: iso(now - 19 * MIN), finished_at: iso(now - 17 * MIN), status: 'succeeded', ok: true, pass: false,
      summary: `The fresh count was ${count}, not the 45 approved, so the run stopped before the write with nothing changed.` },
    outcome: { changed: 0, stopped: { already_changed: 0, fresh: { count, inside_tolerance: inside },
      ...(leftOut.length ? { left_out: leftOut } : {}),
      saved_on_pc: [`data-ops/${CODE}/2026-11-23/backup.csv`], next: 'Ask Claude for a resend link to run it again at the fresh count, or to correct the request.' } },
  };
}
/** 2.rp1 (contract revision 19): an unused resend link of a stop; current false once another run replaced that stop. */
function resendLinkOf(now, count, inside, leftOut, current = true) {
  const stop = freshStop(now, count, inside, leftOut);
  return { ...SCENARIOS['dataop-update'].build(now), resend: { action_id: 'sim-stopped-action', outcome: stop.outcome, current } };
}
const UNDONE_REQUEST_ID ='9e5f1a4c-2b3d-4e5f-8a6b-7c8d9e0f1a2b';
const GONE_AGAIN = (label) => ({ role: 'record', id_label: label, fields: [{ name: 'IsDeleted', now: 'false', after: 'true' }] });
function undoPage(now, undoOf, base = 'dataop-update') {
  const s = SCENARIOS[base].build(now);
  const kind = s.request.operation.kind;
  const up = undoOf.changed ?? s.request.counts.expected;
  // 7b.1 s7 (contract 8): an undo carries no rehearsal or check; it names its request.
  const { undo, ...rest } = withoutRunParts(s.request);
  // An upsert's undo puts back the updated and deletes the created, so it keeps both counts.
  const split = kind === 'upsert' ? { update: s.request.counts.update, create: s.request.counts.create } : {};
  const updated = { role: 'update', id_label: 'Gift G-000123', fields: [
    { name: 'Campaign__c', now: 'Spring 2026 Appeal', after: '(empty)' }, { name: 'Amount__c', now: '50.00', after: '50.00' },
  ] };
  const sample = {
    delete: [{ role: 'record', id_label: 'Gift G-000777', deleted_by: `run ${CODE}-s5-cd34`, deleted_at: iso(now - HOUR), fields: [{ name: 'IsDeleted', now: 'true', after: 'false' }] }],
    insert: [GONE_AGAIN('Gift G-000901, created by the run')],
    // Two records: the one put back from the backup and the one deleted again, each as a record the undo changes.
    upsert: [{ ...updated, role: 'record', id_label: 'Gift G-000123, updated by the run' }, GONE_AGAIN('Gift G-000902 (Import_Ref__c IMP-0107), created by the run')],
  }[kind] ?? [{ ...updated, role: 'record' }];
  return {
    request: {
      ...rest,
      page: 'undo',
      headline: (UNDO_HEADLINES[kind] ?? ((n) => `UNDO ${CODE}: PUTS BACK UP TO ${n} LIVE GIFTS IN example-prod FROM THE BACKUP`))(up, split),
      counts: { expected: s.request.counts.expected, undo_up_to: up, ...split },
      undo_of: { run_tag: `${CODE}-s5-cd34`, request_id: UNDONE_REQUEST_ID, ...undoOf },
      steps: codes(UNDO_STEPS),
      phases: [{ name: 'Data operation', state: undoOf.stopped ? 'interrupted' : 'passed', at: iso(now - HOUR) }, { name: 'Undo', state: 'waiting' }],
    },
    sample: { records: sample },
  };
}

const MIN = 60 * 1000;

/**
 * A correction page (screen d), version 2, 10 minutes after the edit: its steps are exactly what the edit kind reruns,
 * the evidence those checks made is voided, and "Still valid" lists the rest.
 */
function correction(now, kind, over, reason, items) {
  const reruns = EDIT_RERUNS[kind];
  const evidence = passedEvidence(now, 2).map((e) => (reruns.includes(e.check) ? { ...e, voided: true } : e));
  return {
    request: base({
      page: 'correction', version: 2, corrected_at: iso(now - 10 * MIN), orgs: [PROD, SANDBOX],
      headline: `CORRECTED REQUEST ${CODE}: RUNS AGAIN WHAT THE ${kind.toUpperCase().replace('_', ' ')} EDIT TOUCHES`,
      // The count step that fits the selection: listed Ids or a WHERE.
      steps: codes(rerunSteps(kind).filter((c) => c !== (over.selected_by?.kind === 'soql' ? 'count_listed' : 'count_filter'))),
      evidence,
      phases: [{ name: 'Pre-check and rehearsal', state: 'waiting' }, { name: 'Data operation', state: 'not_started' }],
      changed: {
        edit_kind: kind, from_version: 1, reason, items,
        still_valid: evidence.filter((e) => !e.voided).map(({ check, passed_at }) => ({ check, passed_at })),
      },
      details: { run_folder: `data-ops/${CODE}/2026-11-23`, hashes: [{ name: 'request.json', sha256: hash(6) }], queries: [{ label: RECORDS_QUERY, soql: IDS_SOQL }] },
      ...over,
    }),
  };
}

const KEPT_RUN_1 = '7a1c2e3f-4b5d-4e6f-8a9b-0c1d2e3f4a5b';
const KEPT_RUN_2 = '8b2d3f4a-5c6e-4f70-9b0c-1d2e3f4a5b6c';
const PRECHECK_ID = '3f2b8c1a-4d5e-4f60-8a7b-9c0d1e2f3a4b';
const KEEP_STEPS = [...PRECHECK_STEPS.slice(0, -1), 'keep_test'];

/** A recorded set, one object of one run (2.rp1 M2b: per object, its clean-up position, kept or left after a stop). */
const keptRow = (runId, object, count, position, at, left = false) => ({
  run_id: runId, run_tag: `${CODE}-s3-ef56`, object, count, sandbox: SANDBOX.alias, position, left_after_stop: left, recorded_at: at, deleted_by: null,
});

/** 2.rp1 s28: a delete page's request.test_data_sets, as switchboard_run_preview returns its pre-check's sets. */
const previewSets = (rows) => rows.map(({ run_id: runId, object, count, sandbox, position, left_after_stop: left }) => (
  { run_id: runId, object, count, sandbox, position, left_after_stop: left }));

/** s34 (O18): the Id-list pre-check, keeping its TEST records, its run finished with a PASS and `kept` recorded. */
function keptPrecheck(now, kept) {
  const s = SCENARIOS['precheck-ids'].build(now);
  const lastRun = kept[kept.length - 1].run_id;
  return {
    ...s,
    request: { ...s.request, keep_test_records: true, steps: codes(KEEP_STEPS), kept_test_records: kept },
    run: { consumed_at: iso(now - 40 * MIN), picked_up_at: iso(now - 39 * MIN), finished_at: iso(now - 30 * MIN), status: 'succeeded', ok: true, pass: true,
      // Contract 5 (revision 24): what the runner sends, the last run's objects in clean-up order.
      kept_test_records: { sandbox: SANDBOX.alias, objects: kept.filter((k) => k.run_id === lastRun).map((k) => ({ object: k.object, count: k.count })) } },
  };
}

/**
 * 2.rp1 M2b (Q50): the set-up pre-check without keep_test_records, stopped at the rehearsal: its clean-up left 2 TEST
 * gifts (children, deleted first) and 1 TEST donor, recorded per object as left after the stop.
 */
const LEFT_RUN = '9c3e4f5a-6d7f-4a81-8c1d-2e3f4a5b6c7d';
const LEFT_PRECHECK_ID = '4a3c9d2b-5e6f-4a71-9b8c-0d1e2f3a4b5c';
function leftPrecheck(now) {
  const s = SCENARIOS['precheck-rehearsal-setup'].build(now);
  const at = iso(now - 30 * MIN);
  return {
    ...s,
    request: { ...s.request, kept_test_records: [keptRow(LEFT_RUN, 'Gift__c', 2, 0, at, true), keptRow(LEFT_RUN, 'Account', 1, 1, at, true)],
      phases: [{ name: 'Pre-check and rehearsal', state: 'waiting' }, { name: 'Data operation', state: 'not_started' }] },
    run: { consumed_at: iso(now - 40 * MIN), picked_up_at: iso(now - 39 * MIN), finished_at: at, status: 'succeeded', ok: true, pass: false, failed_check: 'rehearsal',
      kept_test_records: { sandbox: SANDBOX.alias, objects: [{ object: 'Gift__c', count: 2 }, { object: 'Account', count: 1 }] } },
  };
}

/** s34 (O24): the delete page for the two kept sets: one sandbox org, no selection, the summed count, its four steps. */
function deleteTestPage(now) {
  const { selected_by: _s, ...frame } = withoutRunParts(base({}));
  return {
    request: {
      ...frame,
      page: 'delete_test_data', version: 1,
      orgs: [{ alias: SANDBOX.alias, org_type: 'sandbox', role: 'target' }],
      headline: `DELETE SANDBOX TEST DATA ${CODE}: DELETES UP TO 7 TEST GIFTS IN ${SANDBOX.alias}`,
      side_effects: 'None: the rehearsal made these TEST records, and nothing else points at them.',
      operation: { kind: 'delete', object: 'Gift__c', object_label: 'Gift' },
      // 2.rp1 M2b (Q57): by object, children first, as the database merges the pre-check's sets.
      counts: { expected: 7, by_object: [{ object: 'Gift__c', count: 7 }] },
      test_data_of: { request_id: PRECHECK_ID, run_tag: `${CODE}-s3-ef56` },
      // 2.rp1 s28: the preview's sets, the two kept runs of 'precheck-keep-test-two-sets'.
      test_data_sets: previewSets([keptRow(KEPT_RUN_1, 'Gift__c', 4, 0, iso(now - 3 * HOUR)), keptRow(KEPT_RUN_2, 'Gift__c', 3, 0, iso(now - 30 * MIN))]),
      steps: codes(DELETE_TEST_STEPS), evidence: [],
      phases: [{ name: 'Pre-check and rehearsal', state: 'passed', at: iso(now - 30 * MIN) }, { name: 'Delete sandbox test data', state: 'waiting' }],
      details: { run_folder: `data-ops/${CODE}/2026-11-23`, hashes: [{ name: 'rehearsal-ids.csv', sha256: hash(7) }] },
    },
  };
}

// s38 (O25, O26): a delete's pre-check, with its own codes, its undo's limits and, once run, what it read (result.reads).
const DELETE_CANNOT_UNDO = [
  'The 3 links on other records the delete leaves blank stay blank after a restore.',
  'Rollup totals on the donors recalculate on delete, and again on restore, so their history shows both.',
];
// s50 (spec 17.28.3): the module's order; s48d: no rehearse_undo on a delete.
const DELETE_PRECHECK = ['count_listed', 'login_can_delete', 'list_automation', 'save_backup', 'count_children', 'check_blanked_links',
  'check_blocking_links', 'create_test', 'rehearse_operation', 'delete_test'];
/** s45: the pre-check of a data operation scenario (insert, upsert, multi): its request on the pre-check page, pretend. */
function filePrecheck(now, name, scenario, headline) {
  const { evidence: _e, sample: _s, ...r } = SCENARIOS[name].build(now).request;
  return {
    request: {
      ...r, page: 'precheck', version: 1, orgs: [PROD, SANDBOX], headline,
      steps: codes(PRECHECK_STEPS), evidence: [],
      phases: [{ name: 'Pre-check and rehearsal', state: 'waiting' }, { name: 'Data operation', state: 'not_started' }],
      pretend: { scenario },
    },
  };
}
/** A delete's pre-check, waiting, or (`reads`) finished with a PASS and what it read. s51: no undelete any more. */
function deletePrecheck(now, reads) {
  const s = SCENARIOS['dataop-delete'].build(now).request;
  return {
    request: base({
      page: 'precheck', version: 1, orgs: [PROD, SANDBOX],
      headline: `PRE-CHECK AND REHEARSAL ${CODE}: READS 8 GIFTS IN example-prod BEFORE A DELETE, REHEARSES ON example-dev1`,
      operation: s.operation,
      selected_by: s.selected_by,
      problem: { label: 'P2', sentence: 'The Spring import created 8 duplicate gifts, so those donors are thanked and counted twice.' },
      side_effects: "Deleting a gift deletes its 11 payment allocations with it and blanks 3 links to it; each donor's rollups recalculate.",
      // 259's queue compares the counts too: a delete's pre-check carries the data operation's knock-on counts.
      counts: s.counts,
      undo: { cannot_undo: DELETE_CANNOT_UNDO },
      steps: codes(DELETE_PRECHECK), evidence: reads ? passedEvidence(now, 0.5) : [],
      phases: [{ name: 'Pre-check and rehearsal', state: reads ? 'passed' : 'waiting', ...(reads ? { at: iso(now - 30 * MIN) } : {}) },
        { name: 'Data operation', state: 'not_started' }],
      details: { run_folder: `data-ops/${CODE}/2026-11-28`, hashes: [{ name: 'request.json', sha256: hash(8) }], queries: [{ label: RECORDS_QUERY, soql: IDS_SOQL }] },
    }),
    ...(reads ? { run: { consumed_at: iso(now - 40 * MIN), picked_up_at: iso(now - 39 * MIN), finished_at: iso(now - 30 * MIN), status: 'succeeded', ok: true, pass: true, reads } } : {}),
  };
}
const DELETE_READS = (now) => ({ knock_on_counts: { children: 11, links_blanked: 3, links_blocking: 0 }, undo_until: new Date(now + 15 * 24 * HOUR).toISOString() });

// s40 (O31 to O40): a logic run, a re-run of logic by a temporary batch class, on gifts a filter matches.
const LOGIC_COMMIT = '4f9c2ab71d03e5c8';
const LOGIC_REVIEW_ID = '5c3d9e2a-6b7f-4a81-9c0d-2e3f4a5b6c7d';
const LOGIC_REQUEST_ID = '6d4e0f3b-7c80-4b92-8d1e-3f4a5b6c7d8e';
const LOGIC_CLASS = (input) => ({
  name: 'GiftStageFixBatch', test_class: 'GiftStageFixBatchTest', commit: LOGIC_COMMIT, input,
  files: ['force-app/main/default/classes/GiftStageFixBatch.cls', 'force-app/main/default/classes/GiftStageFixBatchTest.cls'],
});
// 7b.1 s7 (contract 7): operation.writes in place of fields: every object, operation and field the class writes.
const LOGIC_WRITES = [{ object: 'Gift__c', operation: 'update', fields: ['Stage__c', 'Closed_Reason__c'] }];
const LOGIC_OPERATION = (input, writes = LOGIC_WRITES) => ({ kind: 'logic', object: 'Gift__c', object_label: 'Gift', writes, class: LOGIC_CLASS(input) });
const LOGIC_WHERE = "Stage__c = 'Pledged'\n  AND Last_Payment_Date__c < 2026-11-01";
const LOGIC_SOQL = `SELECT Id, Stage__c, Closed_Reason__c FROM Gift__c\nWHERE ${LOGIC_WHERE}`;
const LOGIC_TEXT = 'Gifts at Stage Pledged whose last payment was before 1 November 2026.';
// Contract 3: the batch scope, and diagnosis's reason for it.
const LOGIC_BATCH = { size: 200, why: 'Each gift saves on its own and touches one donor, so a full batch stays inside the limits.' };
/** Contract 1: ids input lists its 1,240 Ids in a file on the PC; search selects by its WHERE. */
const logicSelection = (input) => (input === 'ids'
  ? { kind: 'ids', text: 'The 1,240 pledged gifts diagnosis listed from the payments report.', ids_file: { path: `data-ops/${CODE}/2026-11-28/ids.csv`, sha256: hash(3), count: 1240 } }
  : { kind: 'soql', text: LOGIC_TEXT, where: LOGIC_WHERE });
const LOGIC_TEMP_CODE = { delete_after: true, from: 'client', removal_test: 'GiftTriggerHandlerTest' };
const LOGIC_PREDICTED = {
  test_records: [
    { label: 'TEST gift 1, paid in full', before: { Stage__c: 'Pledged', Closed_Reason__c: null }, after: { Stage__c: 'Received', Closed_Reason__c: 'Paid in full' } },
    { label: 'TEST gift 4, not matching the filter', before: { Stage__c: 'Pledged' }, after: { Stage__c: 'Pledged' } },
  ],
  counts: { before: 1240, goal: 1240, knock_on: 310 },
};
/** A logic run's request: ids input up to 50,000 records (1,240 here), search above (62,000). */
function logicRequest(now, page, input) {
  const e = input === 'ids' ? 1240 : 62000;
  const words = input === 'ids' ? '1,240' : '62,000';
  return base({
    page, version: 1,
    operation: LOGIC_OPERATION(input),
    problem: { label: 'P4', sentence: 'Pledged gifts paid in full before November were never moved to Received, so the pledge report counts them as still owed.' },
    side_effects: "Saving a gift recalculates its donor's rollups (310 donors); the Gift After Save flow sends no email for a stage change.",
    selected_by: logicSelection(input),
    counts: { expected: e, total: e },
    batch_size: LOGIC_BATCH,
    temp_code: LOGIC_TEMP_CODE,
    predicted: { ...LOGIC_PREDICTED, counts: { ...LOGIC_PREDICTED.counts, before: e, goal: e } },
    undo: { level: 'backup_only', mechanics: 'Puts Stage__c and Closed_Reason__c back from the backup on your PC, as a new request.',
      cannot_undo: ["The donors' rollups recalculate on the write, and again on any put-back, so their history shows both."] },
    headline: page === 'precheck'
      ? `PRE-CHECK AND REHEARSAL ${CODE}: READS ${words} GIFTS IN example-prod, REHEARSES GiftStageFixBatch ON example-dev1`
      : `DATA OPERATION ${CODE}: SETS 2 FIELDS ON UP TO ${words} LIVE GIFTS IN example-prod BY GiftStageFixBatch`,
    details: { run_folder: `data-ops/${CODE}/2026-11-28`, hashes: [{ name: 'request.json', sha256: hash(4) }], queries: [{ label: RECORDS_QUERY, soql: LOGIC_SOQL }] },
  });
}
function logicPrecheck(now) {
  // 7b.1 s8 (item d): an Id file's pre-check has no check_search_count.
  return { request: { ...logicRequest(now, 'precheck', 'ids'), orgs: [PROD, SANDBOX], steps: codes(logicPrecheckSteps('ids')), evidence: [],
    phases: [{ name: 'Pre-check and rehearsal', state: 'waiting' }, { name: 'Data operation', state: 'not_started' }],
    pretend: { scenario: 'logic_precheck_ok' } } };
}
function logicDataop(now, input) {
  const evidence = [...passedEvidence(now, 2),
    { check: 'tests', org: 'sandbox', count: 14, passed_at: iso(now - 2 * HOUR + 7 * MIN) },
    { check: 'code_review', passed_at: iso(now - 3 * HOUR), commit: LOGIC_COMMIT }];
  return {
    // s50b: a data operation names its pre-check's rehearsal sandbox, where its rerun rehearses.
    request: { ...logicRequest(now, 'dataop', input), orgs: [PROD, SANDBOX], steps: codes(logicDataopSteps(input)), evidence,
      code_review: { review_id: LOGIC_REVIEW_ID, commit: LOGIC_COMMIT },
      phases: [{ name: 'Pre-check and rehearsal', state: 'passed', at: iso(now - 2 * HOUR + 7 * MIN) }, { name: 'Data operation', state: 'waiting' }],
      pretend: { scenario: input === 'ids' ? 'logic_ids_ok' : 'logic_search_ok' } },
    sample: { records: [{ role: 'record', id_label: 'Gift G-004410', fields: [
      { name: 'Stage__c', now: 'Pledged', after: 'Received' }, { name: 'Closed_Reason__c', now: '(empty)', after: 'Paid in full' },
    ] }] },
  };
}
const LOGIC_KEPT = { name: 'GiftStageFixBatch', why: 'the batch job stopped at batch 3 of 7 on a row error' };
/** 7b.1 s8 (contract 7): the job Id Start records on the outcome, which Check results reads. */
const LOGIC_JOB = (now) => ({ id: '7075g00000XyZ12AAB', started_at: iso(now - 69 * MIN) });
/** 7b.1 s8: the Deploy and count run (the preview's deploy_count): waiting, pass, or fail (the class read back differs). */
function deployCountRun(now, state, count = 1240) {
  const at = { action_id: 'd4e5f6a7-b8c9-4d0e-8f1a-2b3c4d5e6f70', consumed_at: iso(now - (state === 'waiting' ? 3 : 30) * MIN) };
  if (state === 'waiting') return { ...at, picked_up_at: null, finished_at: null, status: 'consumed', not_started: false, found: null };
  const fail = state === 'fail';
  // A count other than the page's still passes its code checks; the page offers no Start for it.
  return { ...at, picked_up_at: iso(now - 29 * MIN), finished_at: iso(now - 25 * MIN), status: 'succeeded', ok: true, pass: !fail,
    failure_reason: null, not_started: false,
    summary: fail ? 'The class read back from production is not the class at the reviewed commit, so the run stopped before Start. Nothing was written.'
      : count === 1240 ? null : `The count found ${count.toLocaleString('en-US')} records, not the 1,240 approved.`,
    // s8b (hub m4): both deployed the class (a FAIL is the class read back after its deploy), so it is in production.
    found: { count, deployed: true, checks: [{ check: 'on_github', pass: true }, fail
      ? { check: 'class', pass: false, detail: 'Line 41 differs: the deployed class sets Closed_Reason__c to "Paid", the commit to "Paid in full".' }
      : { check: 'class', pass: true }, { check: 'meta_xml', pass: true }] } };
}
/** 7b.1 s8: a passed Check results run that removed `removed` and left the Id file `idFile`. */
const checkResultsRun = (now, removed, idFile, summary = 'The batch job completed, every declared write read back as predicted, and the class and Id file are gone.') => ({
  action_id: 'c7d8e9f0-1a2b-4c3d-8e4f-5a6b7c8d9e0f', consumed_at: iso(now - 20 * MIN), picked_up_at: iso(now - 19 * MIN),
  finished_at: iso(now - 15 * MIN), status: 'succeeded', ok: true, pass: true, failure_reason: null, not_started: false, summary,
  found: { job: { status: 'Completed', batches_done: 7, batches: 7, errors: 0 }, read_back: { checked: 1240, matched: 1240 }, removed, id_file: idFile } });
/**
 * s40b: the removal page, data runs' shape: the whole removal, or (`file`) only the Id file left. s41d: or (`class`)
 * no Id file left (the logic run deleted it, never uploaded it, or ran on search input): delete_id_file left out.
 */
const REMOVE_STEPS_BY_SHAPE = { whole: REMOVE_CLASS_STEPS, file: REMOVE_FILE_ONLY_STEPS, class: REMOVE_CLASS_STEPS.filter((c) => c !== 'delete_id_file') };
function removeTempCode(now, shape = 'whole') {
  const fileOnly = shape === 'file';
  const { selected_by: _s, counts: _c, undo: _u, predicted: _p, temp_code: _t, operation, ...frame } = withoutRunParts(logicRequest(now, 'dataop', 'ids'));
  const { input: _i, ...cls } = operation.class;
  // (operation.writes stays with the logic run: the removal page names only the class.)
  return {
    request: {
      ...frame,
      page: 'remove_temp_code', orgs: [PROD],
      headline: fileOnly
        ? `REMOVE TEMPORARY CODE ${CODE}: DELETES THE ID FILE LEFT IN example-prod, CHANGES NO RECORD`
        : shape === 'class' ? `REMOVE TEMPORARY CODE ${CODE}: REMOVES GiftStageFixBatch FROM example-prod, CHANGES NO RECORD`
          : `REMOVE TEMPORARY CODE ${CODE}: REMOVES GiftStageFixBatch AND ITS ID FILE FROM example-prod, CHANGES NO RECORD`,
      side_effects: fileOnly ? 'None on records: the Id file holds only Ids, and nothing reads it now.'
        : shape === 'class' ? 'None on records: the class and its test class go, and nothing else calls them.'
          : 'None on records: the class, its test class and the Id file go, and nothing else calls them.',
      operation: { kind: 'remove_class', object: operation.object, object_label: operation.object_label, class: cls },
      // The logic data operation's own run tag, its Id file's run key (cold review: one source for both pages).
      run_tag: `${CODE}-s6-ef78`,
      removal_of: { request_id: LOGIC_REQUEST_ID, run_tag: `${CODE}-s4-ab12` },
      ...(fileOnly ? {} : { temp_code: { removal_test: LOGIC_TEMP_CODE.removal_test } }),
      steps: codes(REMOVE_STEPS_BY_SHAPE[shape]), evidence: [],
      phases: [{ name: 'Data operation', state: fileOnly ? 'passed' : 'interrupted', at: iso(now - HOUR) }, { name: 'Remove the temporary code', state: 'waiting' }],
      details: { run_folder: `data-ops/${CODE}/2026-11-28`, hashes: [{ name: 'removal-manifest.xml', sha256: hash(6) }] },
      pretend: { scenario: { whole: 'remove_class_ok', file: 'remove_id_file_ok', class: 'remove_class_no_file_ok' }[shape] },
    },
  };
}

/** Every scenario: its request, the sample the page holds (not on a pre-check) and the desktop answers, in order. */
export const SCENARIOS = {
  'precheck-ids': {
    title: 'Pre-check and rehearsal, records listed by Id',
    build: () => ({
      request: base({
        page: 'precheck', version: 1, orgs: [PROD, SANDBOX],
        headline: `PRE-CHECK AND REHEARSAL ${CODE}: READS 45 GIFTS IN example-prod, REHEARSES ON example-dev1`,
        steps: codes(PRECHECK_STEPS), evidence: [],
        phases: [{ name: 'Pre-check and rehearsal', state: 'waiting' }, { name: 'Data operation', state: 'not_started' }],
        details: { run_folder: `data-ops/${CODE}/2026-11-23`, hashes: [{ name: 'request.json', sha256: hash(1) }], queries: [{ label: RECORDS_QUERY, soql: IDS_SOQL }] },
      }),
    }),
  },
  'precheck-soql': {
    title: 'Pre-check and rehearsal, records chosen by a WHERE clause, shown in full',
    build: () => ({
      request: base({
        page: 'precheck', version: 1, orgs: [PROD, SANDBOX],
        headline: `PRE-CHECK AND REHEARSAL ${CODE}: READS WHAT THE FILTER MATCHES IN example-prod, REHEARSES ON example-dev1`,
        selected_by: { kind: 'soql', text: FILTER_TEXT, where: FILTER_WHERE },
        steps: codes(PRECHECK_FILTER_STEPS), evidence: [],
        phases: [{ name: 'Pre-check and rehearsal', state: 'waiting' }, { name: 'Data operation', state: 'not_started' }],
        details: { run_folder: `data-ops/${CODE}/2026-11-23`, hashes: [{ name: 'request.json', sha256: hash(2) }, { name: 'selection.soql', sha256: hash(3) }], queries: soqlQueries(FILTER_WHERE) },
      }),
    }),
  },
  // 7b.1 s7 (contract 5): a rehearsal that inserts its own TEST records first, then names which the WHERE picks and skips.
  // s21b (revision 22): test_records one SELECT per object; the manifest's set-up in two layers, donors then gifts.
  'precheck-rehearsal-setup': {
    title: 'Pre-check and rehearsal: the rehearsal sets up TEST donors then gifts (two layers), finds them by object, and says which the WHERE must pick and skip',
    build: () => ({
      request: base({
        page: 'precheck', version: 1, orgs: [PROD, SANDBOX],
        headline: `PRE-CHECK AND REHEARSAL ${CODE}: READS WHAT THE WHERE MATCHES IN example-prod, REHEARSES ON example-dev1`,
        selected_by: { kind: 'soql', text: FILTER_TEXT, where: FILTER_WHERE },
        rehearsal: {
          setup: [{ insert: { object: 'Account', file: 'test-donors.csv', sha256: hash(5) } }, { insert: { object: 'Gift__c', file: 'test-gifts.csv', sha256: hash(6) } }],
          test_records: [
            { object: 'Gift__c', soql: "SELECT Id, Name, Source__c, CreatedDate, Campaign__c FROM Gift__c WHERE Name LIKE 'TEST-%'" },
            { object: 'Account', soql: "SELECT Id, Name FROM Account WHERE Name LIKE 'TEST-%'" },
          ],
          expect: { key_field: 'Name', pick: ['TEST-1', 'TEST-2'], skip: ['TEST-3 (created after the cutoff)', 'TEST-4 (has a campaign)'] },
        },
        steps: codes(PRECHECK_FILTER_STEPS), evidence: [],
        phases: [{ name: 'Pre-check and rehearsal', state: 'waiting' }, { name: 'Data operation', state: 'not_started' }],
        details: { run_folder: `data-ops/${CODE}/2026-11-23`, hashes: [{ name: 'request.json', sha256: hash(4) }], queries: soqlQueries(FILTER_WHERE) },
      }),
    }),
  },
  // 7b.1 s7 (contract 1): more Ids than fit inline, in a file on the PC, by its path, count and checksum.
  'precheck-ids-file': {
    title: 'Pre-check and rehearsal, 12,400 records listed by Id in a file',
    build: () => ({
      request: base({
        page: 'precheck', version: 1, orgs: [PROD, SANDBOX],
        headline: `PRE-CHECK AND REHEARSAL ${CODE}: READS 12,400 GIFTS IN example-prod, REHEARSES ON example-dev1`,
        selected_by: { kind: 'ids', text: 'The 12,400 Ids diagnosis listed from the import log.', ids_file: { path: `data-ops/${CODE}/2026-11-23/ids.csv`, sha256: hash(7), count: 12400 } },
        counts: { expected: 12400, total: 12400 },
        steps: codes(PRECHECK_STEPS), evidence: [],
        phases: [{ name: 'Pre-check and rehearsal', state: 'waiting' }, { name: 'Data operation', state: 'not_started' }],
        details: { run_folder: `data-ops/${CODE}/2026-11-23`, hashes: [{ name: 'request.json', sha256: hash(1) }, { name: 'ids.csv', sha256: hash(7) }] },
      }),
    }),
  },
  'dataop-update': {
    title: 'Data operation, update',
    build: (now) => ({
      request: base({
        // s50b: the pre-check's rehearsal sandbox too, where "Run the pre-check and rehearsal again" rehearses.
        page: 'dataop', version: 1, orgs: [PROD, SANDBOX],
        headline: `DATA OPERATION ${CODE}: UPDATES 45 LIVE GIFTS IN example-prod`,
        steps: codes(DATAOP_STEPS), evidence: passedEvidence(now, 3),
        phases: [{ name: 'Pre-check and rehearsal', state: 'passed', at: iso(now - 3 * HOUR) }, { name: 'Data operation', state: 'waiting' }],
        undo: { level: 'standard', mechanics: 'Sets each campaign back to empty from the backup.' },
        details: {
          run_folder: `data-ops/${CODE}/2026-11-23`,
          hashes: [{ name: 'request.json', sha256: hash(1) }, { name: 'backup.csv', sha256: hash(5) }],
          queries: [{ label: RECORDS_QUERY, soql: IDS_SOQL }],
        },
      }),
      sample: { records: [{ role: 'record', id_label: 'Gift G-000123', fields: [
        { name: 'Campaign__c', now: '(empty)', after: 'Spring 2026 Appeal' },
        { name: 'Amount__c', now: '50.00', after: '50.00' },
      ] }] },
    }),
  },
  'dataop-update-kept': {
    title: 'Data operation, update, with sandbox test data and temporary code kept',
    build: (now) => {
      const s = SCENARIOS['dataop-update'].build(now);
      return { ...s, request: { ...s.request, kept: { sandbox_test_data: '3 TEST gifts left in example-dev1 for the next rehearsal.', temp_code_in_production: 'GiftCampaignFixBatch, deleted after the run.' } } };
    },
  },
  // 7b.1 s7 (contract 2): an update whose values differ by record, from a file of rows, selected by that file's Ids.
  'dataop-per-row': {
    title: "Data operation, update, each record's values from a file of rows (values.per_row)",
    build: (now) => dataop(now, {
      headline: `DATA OPERATION ${CODE}: UPDATES 45 LIVE GIFTS IN example-prod FROM gift-campaigns.csv`,
      operation: { kind: 'update', object: 'Gift__c', object_label: 'Gift',
        values: { per_row: { file: 'gift-campaigns.csv', columns: ['Id', 'Campaign__c', 'Appeal__c'], sha256: hash(4) } } },
      selected_by: { kind: 'file', text: 'The 45 gifts in gift-campaigns.csv, each with the campaign and appeal the import log gave it.' },
    }, [{ role: 'record', id_label: 'Gift G-000123', fields: [
      { name: 'Campaign__c', now: '(empty)', after: 'Spring 2026 Appeal' }, { name: 'Appeal__c', now: '(empty)', after: 'Online' },
    ] }]),
  },
  // 7b.1 s7 (contract 4): success checked by its own query, not the read-back, and why.
  'dataop-check-separate': {
    title: 'Data operation, update, success checked by a separate query, with its reason',
    build: (now) => dataop(now, {
      operation: { kind: 'update', object: 'Gift__c', object_label: 'Gift', values: VALUES_ONE({ Campaign__c: 'Spring 2026 Appeal', Gift_Aid_Claimed__c: null }) },
      check: {
        mode: 'separate',
        query: "SELECT COUNT() FROM Gift__c WHERE Source__c = 'Spring import' AND Campaign__c = null AND CreatedDate < 2026-11-20T00:00:00Z",
        reason: 'The campaign rollup trigger rewrites Campaign__c on save, so reading back each record would see the trigger, not the run.',
      },
    }, [{ role: 'record', id_label: 'Gift G-000123', fields: [
      { name: 'Campaign__c', now: '(empty)', after: 'Spring 2026 Appeal' }, { name: 'Gift_Aid_Claimed__c', now: 'true', after: '(empty)' },
    ] }]),
  },
  // 7b.1 s7 (contract 6, option B): the run stopped before the write because the fresh count wasn't the approved one;
  // the page shows the fresh count, inside the tolerance or not. 2.rp1: it takes no count; a resend link does.
  'dataop-stopped-fresh': {
    title: 'Data operation stopped before the write: the fresh count is 47, inside the tolerance; ask Claude for a resend link',
    build: (now) => freshStop(now, 47, true),
  },
  'dataop-stopped-fresh-outside': {
    title: 'Data operation stopped before the write: the fresh count is 61, outside the tolerance',
    build: (now) => freshStop(now, 61, false),
  },
  // 2.rp1 (hub m65, Q52): records changed since the pre-check, listed with who changed each and when.
  'dataop-stopped-left-out': {
    title: 'Data operation stopped before the write: 2 records changed since the pre-check, listed; the fresh count is 43',
    build: (now) => freshStop(now, 43, true, LEFT_OUT),
  },
  // 2.rp1 (contract revision 19): the stopped run's page once a resend link of it was used: it is closed.
  'dataop-stopped-resent': {
    title: 'Data operation stopped before the write, since resent on its own resend link: this page is closed',
    build: (now) => ({ ...freshStop(now, 43, true, LEFT_OUT), resent_at: iso(now - 5 * MIN) }),
  },
  // Once the resend recorded its own outcome, the stopped page has none; resent_at still says it was resent.
  'dataop-stopped-resent-done': {
    title: 'Data operation stopped before the write, resent, and the resend finished: this page says it was resent',
    build: (now) => ({ ...freshStop(now, 43, true, LEFT_OUT), outcome: null, resent_at: iso(now - 5 * MIN) }),
  },
  // 2.rp1 (contract revision 19): a resend link, unused: the stop it resends, the left-out list and the typed count.
  'dataop-resend-link': {
    title: 'Resend link: the run stopped at a fresh count of 43, leaving 2 records out; type 43 to resend',
    build: (now) => resendLinkOf(now, 43, true, LEFT_OUT),
  },
  'dataop-resend-link-replaced': {
    title: 'Resend link whose stop another run replaced: nothing to resend',
    build: (now) => resendLinkOf(now, 43, true, LEFT_OUT, false),
  },
  // 2.rp1 (contract 6, Q42): a resend's own outcome: the count it was sent at, the backup, what it left out.
  'dataop-resend-done': {
    title: 'Resend link, used: the resend wrote 43 records at count 43, retook the backup and left 2 out',
    build: (now) => ({ ...SCENARIOS['dataop-update'].build(now),
      resend: { action_id: 'sim-stopped-action', outcome: null, current: false },
      run: { consumed_at: iso(now - 10 * MIN), picked_up_at: iso(now - 9 * MIN), finished_at: iso(now - 6 * MIN), status: 'succeeded', ok: true, pass: true,
        summary: 'Resent at count 43: wrote 43 records; 2 left out.', count: 43 },
      outcome: { changed: 43, resend: { backup_retaken: true, count: 43, left_out: LEFT_OUT } } }),
  },
  // s18e: the same finished resend, with a third, new record whose changed_at is Salesforce's +0000 form.
  'dataop-resend-link-done': {
    title: 'Resend link, finished: wrote 43 at count 43, retook the backup, left 3 out (edited, gone, new; one time in +0000)',
    build: (now) => ({ ...SCENARIOS['dataop-resend-done'].build(now),
      run: { ...SCENARIOS['dataop-resend-done'].build(now).run, summary: 'Resent at count 43: wrote 43 records; 3 left out.' },
      outcome: { changed: 43, resend: { backup_retaken: true, count: 43, left_out: [...LEFT_OUT,
        { Id: 'a0B5e00000AbCdEAA3', kind: 'new', changed_by: 'Sam Ortiz', changed_at: '2026-11-23T14:09:02.000+0000' }] } } }),
  },
  // 7b.1 s8 (contract 6): resent at the retyped 47, which retakes the backup; the undo restores from that latest one.
  'dataop-resent-new-count': {
    title: 'Data operation resent at the retyped count 47, waiting: the page says this run retakes the backup',
    build: (now) => ({ ...SCENARIOS['dataop-update'].build(now),
      run: { consumed_at: iso(now - 2 * MIN), picked_up_at: null, finished_at: null, status: 'consumed', count: 47 } }),
  },
  // A4: the other operations on screen b, each on the update page's frame.
  'dataop-insert': {
    title: 'Data operation, insert from a file of rows',
    build: (now) => dataop(now, {
      headline: `DATA OPERATION ${CODE}: CREATES 12 LIVE GIFTS IN example-prod`,
      operation: { kind: 'insert', object: 'Gift__c', object_label: 'Gift', file: 'gifts-to-create.csv', file_sha256: hash(2), match_field: 'Import_Ref__c' },
      selected_by: { kind: 'file', text: 'The 12 rows in gifts-to-create.csv, from the import log diagnosis read.' },
      counts: { expected: 12, total: 12 },
      undo: { level: 'standard', mechanics: 'Deletes them again.' },
    }, [{ role: 'create', id_label: 'Row 1 of gifts-to-create.csv', fields: [
      { name: 'Donor__c', now: '(new)', after: 'D-004512' }, { name: 'Amount__c', now: '(new)', after: '25.00' }, { name: 'Campaign__c', now: '(new)', after: 'Spring 2026 Appeal' },
    ] }]),
  },
  'dataop-upsert': {
    title: 'Data operation, upsert by external Id',
    build: (now) => dataop(now, {
      headline: `DATA OPERATION ${CODE}: UPDATES 30 AND CREATES 15 LIVE GIFTS IN example-prod`,
      operation: { kind: 'upsert', object: 'Gift__c', object_label: 'Gift', file: 'gifts-upsert.csv', file_sha256: hash(3), external_id: 'Import_Ref__c' },
      selected_by: { kind: 'file', text: 'The 45 rows in gifts-upsert.csv, matched by Import_Ref__c.' },
      counts: { expected: 45, total: 45, update: 30, create: 15 },
      undo: { level: 'standard', mechanics: 'Sets the 30 updated back from the backup and deletes the 15 created.' },
    }, [
      { role: 'update', id_label: 'Gift G-000123 (Import_Ref__c IMP-0042)', fields: [{ name: 'Campaign__c', now: '(empty)', after: 'Spring 2026 Appeal' }, { name: 'Amount__c', now: '50.00', after: '50.00' }] },
      { role: 'create', id_label: 'Import_Ref__c IMP-0107 (new)', fields: [{ name: 'Campaign__c', now: '(new)', after: 'Spring 2026 Appeal' }, { name: 'Amount__c', now: '(new)', after: '20.00' }] },
    ]),
  },
  'dataop-delete': {
    title: 'Data operation, delete to the recycle bin',
    build: (now) => dataop(now, {
      headline: `DATA OPERATION ${CODE}: DELETES 8 LIVE GIFTS IN example-prod TO THE RECYCLE BIN`,
      operation: { kind: 'delete', object: 'Gift__c', object_label: 'Gift' },
      // s52: a delete's side effects, as its pre-check's (the update's were carried over from dataop-update).
      side_effects: "Deleting a gift deletes its 11 payment allocations with it and blanks 3 links to it; each donor's rollups recalculate.",
      selected_by: { kind: 'ids', text: 'The 8 duplicate gifts diagnosis listed.', ids: simIds(8, 2) },
      counts: { expected: 8, total: 8, children: 11, links_blanked: 3, links_blocking: 0 },
      // s51 (H1): a delete's undo is backup only; its restore is by hand.
      undo: { level: 'backup_only', cannot_undo: DELETE_CANNOT_UNDO },
    }, [{ role: 'record', id_label: 'Gift G-000777', child_count: 2, fields: [{ name: 'IsDeleted', now: 'false', after: 'true' }] }]),
  },
  'dataop-multi': {
    title: 'Data operation, a run across several objects',
    build: (now) => {
      // 7b.1 s7 (contract 1): a run across several objects is selected by its files of rows.
      const steps = [
        { object: 'Account', label_plural: 'Accounts', kind: 'insert', count: 20, file: 'households.csv', file_sha256: hash(1), match_field: 'Ext_Key__c' },
        { object: 'Contact', label_plural: 'Contacts', kind: 'insert', count: 35, file: 'contacts.csv', file_sha256: hash(2), match_field: 'Email' },
        { object: 'Opportunity', label_plural: 'Opportunities', kind: 'insert', count: 35, file: 'pledges.csv', file_sha256: hash(3), match_field: 'Ext_Key__c', pause_before: true },
      ];
      return dataop(now, {
        headline: `DATA OPERATION ${CODE}: CREATES 90 LIVE RECORDS ACROSS 3 OBJECTS IN example-prod`,
        operation: { kind: 'multi', steps },
        selected_by: { kind: 'file', text: 'The rows in households.csv, contacts.csv and pledges.csv.' },
        counts: { expected: 90, total: 90 },
        undo: { level: 'backup_only', mechanics: 'Deletes what was created, newest step first, from the backup of Ids.' },
        steps: [...codes(['still_match_backup', 'login_can_write', 'automation_unchanged', 'type_count']),
          ...steps.map(({ object, label_plural, kind, count, pause_before }) => ({ code: 'write_step', object, label_plural, kind, count, ...(pause_before ? { pause_before } : {}) })),
          ...codes(['read_back', 'save_results'])],
      }, [{ role: 'create', id_label: 'Account row 1 of households.csv', fields: [{ name: 'Name', now: '(new)', after: 'The Example Household' }] }]);
    },
  },
  // Screen c, the undo page.
  undo: {
    title: 'Undo of the update',
    build: (now) => undoPage(now, {}),
  },
  'undo-stopped': {
    title: 'Undo after a stopped run: only what it changed',
    build: (now) => undoPage(now, { stopped: true, changed: 20 }),
  },
  // s51 (6.pg2c): a delete's undo queued before the restores went: the page says it is no longer offered, and offers nothing.
  'undo-closed': {
    title: "A delete's undo, queued before the restores went: no longer offered",
    retired: true,
    build: (now) => undoPage(now, {}, 'dataop-delete'),
  },
  // s39 (data runs' w24): the undo of an insert and an upsert, each worded by what it undoes, as pretend
  // runs. Still made up here: nothing leaves the browser.
  'pretend-undo-insert': {
    title: 'Pretend undo of the insert: deletes what the run created, by the Ids it saved',
    kind: 'pretend',
    build: (now) => {
      const s = undoPage(now, {}, 'dataop-insert');
      return { ...s, request: { ...s.request, pretend: { scenario: 'undo_insert_ok' } } };
    },
  },
  'pretend-undo-upsert': {
    title: 'Pretend undo of the upsert: puts back the updated, deletes the created',
    kind: 'pretend',
    build: (now) => {
      const s = undoPage(now, {}, 'dataop-upsert');
      return { ...s, request: { ...s.request, pretend: { scenario: 'undo_upsert_ok' } } };
    },
  },
  // s39 (O6, O7, O28, O30): a run across three objects from files of rows, each step matched by a field, the later
  // ones linking to earlier steps' new records, the last one pausing for its own count.
  'pretend-dataop-multi-refs': {
    title: 'Pretend run across three objects: reference columns, and a pause before the last step',
    kind: 'pretend',
    build: (now) => {
      const steps = [
        { object: 'Account', label_plural: 'Accounts', kind: 'insert', count: 3, file: 'accounts.csv', file_sha256: hash(1), match_field: 'Ext_Key__c' },
        { object: 'Contact', label_plural: 'Contacts', kind: 'insert', count: 4, file: 'contacts.csv', file_sha256: hash(2), match_field: 'Email', refs: ['AccountId@1'] },
        { object: 'Opportunity', label_plural: 'Opportunities', kind: 'insert', count: 2, file: 'opps.csv', file_sha256: hash(3), match_field: 'Ext_Key__c',
          refs: ['AccountId@1', 'Contact__c@2'], pause_before: true },
      ];
      const s = SCENARIOS['dataop-multi'].build(now);
      return { ...s, request: { ...s.request,
        headline: `DATA OPERATION ${CODE}: CREATES 9 LIVE RECORDS ACROSS 3 OBJECTS IN example-prod`,
        operation: { kind: 'multi', steps },
        selected_by: { kind: 'file', text: 'The rows in accounts.csv, contacts.csv and opps.csv, from the donor import.' },
        counts: { expected: 9, total: 9 },
        details: { ...s.request.details, queries: [] },
        steps: [...codes(['still_match_backup', 'login_can_write', 'automation_unchanged', 'type_count']),
          ...steps.map(({ object, label_plural, kind, count, pause_before }) => ({ code: 'write_step', object, label_plural, kind, count, ...(pause_before ? { pause_before } : {}) })),
          ...codes(['read_back', 'save_results'])],
        pretend: { scenario: 'three_object_ok' } } };
    },
  },
  // s40 (O31 to O40): a logic run's pre-check, its data operation by Ids and by its own search, one that stopped
  // and kept its class, and the page that removes that class. Pretend runs, still made up here.
  // s41d: a logic records_filter correction runs again the count, backup, sample and rehearsal, never the sandbox
  // tests, so its passing run reports no tests check and the tests evidence stays in use.
  'pretend-logic-correction-records-filter': {
    title: 'Pretend corrected logic pre-check: the WHERE, so the whole pre-check runs again; the sandbox tests stay',
    kind: 'pretend',
    build: (now) => {
      const r = logicPrecheck(now).request;
      const reruns = EDIT_RERUNS.records_filter;
      const evidence = [...passedEvidence(now, 2), { check: 'tests', org: 'sandbox', count: 14, passed_at: iso(now - 2 * HOUR + 7 * MIN) }]
        .map((e) => (reruns.includes(e.check) ? { ...e, voided: true } : e));
      return { request: { ...r, page: 'correction', version: 2, corrected_at: iso(now - 10 * MIN),
        headline: `CORRECTED REQUEST ${CODE}: RUNS AGAIN WHAT THE RECORDS FILTER EDIT TOUCHES`,
        steps: codes(rerunSteps('records_filter', r)), evidence,
        selected_by: { kind: 'soql', text: 'Gifts at Stage Pledged whose last payment was before 15 November 2026.', where: LOGIC_WHERE.replace('2026-11-01', '2026-11-15') },
        changed: { edit_kind: 'records_filter', from_version: 1, reason: 'The client moved the cutoff to 15 November.',
          items: [{ what: 'Filter', old: 'last payment before 1 November 2026', new: 'last payment before 15 November 2026' }],
          still_valid: evidence.filter((e) => !e.voided).map(({ check, passed_at }) => ({ check, passed_at })) },
        pretend: { scenario: 'logic_records_filter_ok' } } };
    },
  },
  'pretend-precheck-logic': {
    title: 'Pretend pre-check before a logic run: sandbox tests, the rehearsal of the class and of its removal',
    kind: 'pretend',
    build: (now) => logicPrecheck(now),
  },
  'pretend-dataop-logic-ids': {
    title: "Pretend logic run, ids input: the class is given the pre-check's 1,240 Ids",
    kind: 'pretend',
    build: (now) => logicDataop(now, 'ids'),
  },
  'pretend-dataop-logic-search': {
    title: 'Pretend logic run, search input: the class finds its own 62,000 records, counted first',
    kind: 'pretend',
    build: (now) => logicDataop(now, 'search'),
  },
  // sb3_runpages-w4p (D10): a logic run whose checks expired: no rerun button, the notice in its place.
  'dataop-logic-expired': {
    title: 'Logic run, checks expired: no rerun on this page; a new pre-check is queued from the chat',
    kind: 'pretend',
    build: (now) => {
      const s = logicDataop(now, 'ids');
      const evidence = [...passedEvidence(now, 26),
        { check: 'tests', org: 'sandbox', count: 14, passed_at: iso(now - 26 * HOUR + 7 * MIN) },
        { check: 'code_review', passed_at: iso(now - 27 * HOUR), commit: LOGIC_COMMIT }];
      return { ...s, request: { ...s.request, evidence,
        phases: [{ name: 'Pre-check and rehearsal', state: 'passed', at: iso(now - 26 * HOUR + 7 * MIN) }, { name: 'Data operation', state: 'waiting' }] } };
    },
  },
  'pretend-logic-stopped': {
    title: 'Pretend logic run that stopped and kept its temporary class',
    kind: 'pretend',
    build: (now) => ({
      ...logicDataop(now, 'ids'),
      request: { ...logicDataop(now, 'ids').request, pretend: { scenario: 'logic_stopped_class_kept' } },
      run: { consumed_at: iso(now - 70 * MIN), picked_up_at: iso(now - 69 * MIN), finished_at: iso(now - HOUR), status: 'failed', ok: false, failure_reason: 'stopped',
        summary: 'The batch job stopped at batch 3 of 7 on a row error.' },
      outcome: {
        changed: 400,
        rows: [{ label: 'Gifts at Pledged, paid in full', before: 1240, goal: 0, after: 840 }],
        job: { ...LOGIC_JOB(now), batches_done: 2, batches: 7, errors: 1 },
        input: 'ids',
        // s40b: the stop came before delete_id_file, so both lines show.
        id_file: 'left',
        stopped: { already_changed: 400, saved_on_pc: [`data-ops/${CODE}/2026-11-28/backup.csv`, `data-ops/${CODE}/2026-11-28/results.csv`],
          next: 'Queue the removal of GiftStageFixBatch before anything else.' },
        class_kept: LOGIC_KEPT,
      },
    }),
  },
  // s40b: a logic run that finished but left its Id file, and the removal page whole and with only the Id file left.
  'pretend-logic-id-file-left': {
    title: 'Pretend logic run that passed but left its Id file in production',
    kind: 'pretend',
    build: (now) => ({
      ...logicDataop(now, 'ids'),
      request: { ...logicDataop(now, 'ids').request, pretend: { scenario: 'logic_id_file_left' } },
      run: { consumed_at: iso(now - 70 * MIN), picked_up_at: iso(now - 69 * MIN), finished_at: iso(now - HOUR), status: 'succeeded', ok: true, pass: true },
      outcome: { changed: 1240, rows: [{ label: 'Gifts at Pledged, paid in full', before: 1240, goal: 0, after: 0 }],
        job: LOGIC_JOB(now), input: 'ids', id_file: 'left' },
    }),
  },
  // 7b.1 s7 (contracts 3 and 7): a logic pre-check whose class writes several objects, one record per batch.
  'pretend-precheck-logic-writes': {
    title: 'Pretend logic pre-check: the class writes three objects, one record per batch, and its input is the Id file',
    kind: 'pretend',
    build: (now) => {
      const s = logicPrecheck(now);
      return { request: { ...s.request,
        operation: LOGIC_OPERATION('ids', [...LOGIC_WRITES, { object: 'Payment_Allocation__c', operation: 'insert', fields: ['Gift__c', 'Amount__c'] },
          { object: 'Pledge_Reminder__c', operation: 'delete' }]),
        // s21b (contract 5, revision 22): set-up isn't taken on a logic run yet, so this rehearsal has none.
        rehearsal: REHEARSAL,
        batch_size: { size: 1, why: 'Each gift closes its pledge reminders in a flow that is not bulk-safe, so one gift per batch.' },
        pretend: { scenario: 'logic_precheck_writes_ok' } } };
    },
  },
  // 7b.1 s7 (contract 7): a logic run that ended having run its batch job, offering Check results; and after it.
  'pretend-logic-check-results': {
    title: 'Pretend logic run, finished: Check results is offered (job, read-back, class and Id file removal)',
    kind: 'pretend',
    build: (now) => ({
      ...logicDataop(now, 'ids'),
      request: { ...logicDataop(now, 'ids').request, pretend: { scenario: 'logic_check_results' } },
      deploy_count: deployCountRun(now, 'pass'),
      // The Start request: it started the batch job, recorded its Id, and kept the class and Id file for Check results.
      run: { consumed_at: iso(now - 70 * MIN), picked_up_at: iso(now - 69 * MIN), finished_at: iso(now - HOUR), status: 'succeeded', ok: true, pass: true },
      outcome: { changed: 1240, rows: [{ label: 'Gifts at Pledged, paid in full', before: 1240, goal: 0, after: 0 }],
        job: LOGIC_JOB(now), input: 'ids', id_file: 'left' },
    }),
  },
  'pretend-logic-check-results-done': {
    title: 'Pretend logic run after Check results: what it found; the class and the Id file no longer show as left',
    kind: 'pretend',
    build: (now) => ({
      ...SCENARIOS['pretend-logic-check-results'].build(now),
      check_results: checkResultsRun(now, ['GiftStageFixBatch', 'GiftStageFixBatchTest'], 'deleted'),
    }),
  },
  // 7b.1 s8 (contract 7): a passed Check results whose class removal failed: the class still shows as left, the file not.
  'pretend-logic-check-results-partial': {
    title: 'Pretend logic run after Check results that deleted the Id file but could not remove the class: the class still shows as left',
    kind: 'pretend',
    build: (now) => ({
      ...SCENARIOS['pretend-logic-check-results'].build(now),
      check_results: checkResultsRun(now, [], 'deleted', 'The batch job completed and read back as predicted, and the Id file is gone; removing the class failed: a test class ran red.'),
    }),
  },
  // 7b.1 s8 (contract 7): the logic data operation's three phases. Deploy and count, waiting for the helper.
  'pretend-logic-deploy-waiting': {
    title: 'Pretend logic run: Deploy and count asked for, waiting for the desktop helper; Start not offered yet',
    kind: 'pretend',
    build: (now) => ({ ...logicDataop(now, 'ids'), deploy_count: deployCountRun(now, 'waiting') }),
  },
  'pretend-logic-deploy-passed': {
    title: 'Pretend logic run: Deploy and count passed (three code checks PASS, 1,240 counted); Start takes the typed count',
    kind: 'pretend',
    build: (now) => ({ ...logicDataop(now, 'ids'), deploy_count: deployCountRun(now, 'pass') }),
  },
  'pretend-logic-code-check-failed': {
    title: 'Pretend logic run: a code check failed (the class read back differs from the commit); nothing written, Start not offered',
    kind: 'pretend',
    build: (now) => ({ ...logicDataop(now, 'ids'), deploy_count: deployCountRun(now, 'fail') }),
  },
  'pretend-logic-count-moved': {
    title: 'Pretend logic run: Deploy and count passed its code checks but counted 1,251, not 1,240; Start not offered',
    kind: 'pretend',
    build: (now) => ({ ...logicDataop(now, 'ids'), deploy_count: deployCountRun(now, 'pass', 1251) }),
  },
  // s8b (Alex's test): Start ended once it started the batch job and recorded outcome.job {id, started_at}; the job
  // runs on in Salesforce, so no counts yet, and the class and the Id file wait for Check results.
  'pretend-logic-started': {
    title: 'Pretend logic run: Start started the batch job (its Id and start time); Check results is offered',
    kind: 'pretend',
    build: (now) => ({ ...logicDataop(now, 'ids'), deploy_count: deployCountRun(now, 'pass'),
      run: { consumed_at: iso(now - 72 * MIN), picked_up_at: iso(now - 71 * MIN), finished_at: iso(now - 69 * MIN), status: 'succeeded', ok: true, pass: true,
        summary: 'The batch job started; its email arrives when it finishes.' },
      outcome: { job: LOGIC_JOB(now), input: 'ids', id_file: 'left' } }),
  },
  'pretend-remove-temp-code': {
    title: 'Pretend removal of the temporary code the stopped logic run kept: the class, its test class and the Id file',
    kind: 'pretend',
    build: (now) => removeTempCode(now),
  },
  // s8b (hub m4): the removal of a class Deploy and count deployed when no Start followed (no outcome): class only,
  // since Deploy and count uploads no Id file.
  'pretend-remove-temp-code-after-deploy': {
    title: 'Pretend removal of the class Deploy and count deployed when Start never ran (no outcome): the class and its test class',
    kind: 'pretend',
    build: (now) => {
      const s = removeTempCode(now, 'class');
      return { ...s, request: { ...s.request,
        phases: [{ name: 'Data operation', state: 'not_started' }, { name: 'Remove the temporary code', state: 'waiting' }] } };
    },
  },
  'pretend-remove-temp-code-file-only': {
    title: 'Pretend removal when only the Id file is left',
    kind: 'pretend',
    build: (now) => removeTempCode(now, 'file'),
  },
  // s41d (data runs): an ids-input run that stopped before upload_ids (a wrong typed count) uploaded no Id file, so
  // it reports id_file none and kept its deployed class; its removal has no delete_id_file.
  'pretend-logic-stopped-before-upload': {
    title: 'Pretend logic run, ids input, that stopped at the typed count before upload_ids: no Id file, its class kept',
    kind: 'pretend',
    build: (now) => ({
      ...logicDataop(now, 'ids'),
      request: { ...logicDataop(now, 'ids').request, pretend: { scenario: 'logic_stopped_before_upload' } },
      run: { consumed_at: iso(now - 70 * MIN), picked_up_at: iso(now - 69 * MIN), finished_at: iso(now - HOUR), status: 'succeeded', ok: true, pass: false,
        summary: 'You typed 1,204, not the 1,240 the terminal found, so the run stopped before upload_ids with nothing changed.' },
      // s42b: as 262 keeps it, id_file none (no Id file was uploaded), so still_left reads the class only.
      outcome: {
        changed: 0, input: 'ids', id_file: 'none',
        stopped: { already_changed: 0, saved_on_pc: [`data-ops/${CODE}/2026-11-28/backup.csv`], next: 'Queue the removal of GiftStageFixBatch before anything else.' },
        class_kept: { name: 'GiftStageFixBatch', why: 'the run stopped at the typed count, after deploy_class' },
        still_left: { class: true, id_file: false },
      },
    }),
  },
  'pretend-remove-temp-code-class-only': {
    title: 'Pretend removal when no Id file is left (deleted, never uploaded, or search input): the class and its test class only',
    kind: 'pretend',
    build: (now) => removeTempCode(now, 'class'),
  },
  // s42b (data runs): find_kept_class found the class, its test class and the Id file already gone, so the run passed
  // with nothing to validate: remove names what it confirmed gone, test_count 0, the Id file as found.
  'pretend-remove-temp-code-already-gone': {
    title: 'Pretend removal that found the class, its test class and the Id file already gone from production',
    kind: 'pretend',
    build: (now) => {
      const s = removeTempCode(now);
      return {
        ...s,
        request: { ...s.request, pretend: { scenario: 'remove_class_already_gone' } },
        run: { consumed_at: iso(now - 20 * MIN), picked_up_at: iso(now - 19 * MIN), finished_at: iso(now - 18 * MIN), status: 'succeeded', ok: true, pass: true,
          summary: 'Nothing was left in production: the class, its test class and the Id file were already gone.' },
        // s43b (263): nothing removed; what was found gone in already_gone; the Id file none, its name there.
        outcome: { remove: { removed: [], already_gone: ['GiftStageFixBatch', 'GiftStageFixBatchTest', 'dataop-ids:GiftStageFixBatch:demo_gift_campaign-x1y-s4-ab12'], test_count: 0, id_file: 'none' },
          still_left: { class: false, id_file: false } },
      };
    },
  },
  // s43b: the page with only the Id file left, which find_kept_class found already gone.
  'pretend-remove-temp-code-file-already-gone': {
    title: 'Pretend removal when only the Id file was left, and it was found already gone',
    kind: 'pretend',
    build: (now) => {
      const s = removeTempCode(now, 'file');
      return {
        ...s,
        request: { ...s.request, pretend: { scenario: 'remove_id_file_already_gone' } },
        run: { consumed_at: iso(now - 20 * MIN), picked_up_at: iso(now - 19 * MIN), finished_at: iso(now - 18 * MIN), status: 'succeeded', ok: true, pass: true },
        outcome: { remove: { removed: [], already_gone: ['dataop-ids:GiftStageFixBatch:demo_gift_campaign-x1y-s4-ab12'], test_count: 0, id_file: 'none' },
          still_left: { class: false, id_file: false } },
      };
    },
  },
  // s43b (data runs' w33): a logic pre-check whose rehearsal check carried no commit, refused by the runner at the
  // pre-check, so the write is never refused first at Approve.
  'pretend-precheck-logic-rehearsal-no-commit': {
    title: 'Pretend logic pre-check refused: its rehearsal check carried no commit',
    kind: 'pretend',
    build: (now) => {
      const s = logicPrecheck(now);
      return {
        ...s,
        request: { ...s.request, pretend: { scenario: 'logic_precheck_rehearsal_no_commit' } },
        run: { consumed_at: iso(now - 20 * MIN), picked_up_at: iso(now - 19 * MIN), finished_at: iso(now - 12 * MIN), status: 'failed', ok: false,
          summary: `refused by the runner: the rehearsal check must carry commit: operation.class.commit (${LOGIC_COMMIT}), the reviewed class it rehearsed; it has none. Rehearse that commit and report it as {check: rehearsal, org: sandbox, commit}.` },
      };
    },
  },
  // s41d (data runs): a removal whose delete_id_file failed still passed; it reads "finished: PASS, Id file left".
  'pretend-remove-temp-code-id-file-left': {
    title: 'Pretend removal that removed the class but failed to delete the Id file',
    kind: 'pretend',
    build: (now) => {
      const s = removeTempCode(now);
      return {
        ...s,
        request: { ...s.request, pretend: { scenario: 'remove_class_id_file_left' } },
        run: { consumed_at: iso(now - 20 * MIN), picked_up_at: iso(now - 19 * MIN), finished_at: iso(now - 15 * MIN), status: 'succeeded', ok: true, pass: true },
        outcome: { remove: { removed: ['GiftStageFixBatch', 'GiftStageFixBatchTest'], test_count: 14, id_file: 'left' }, still_left: { class: false, id_file: true } },
      };
    },
  },
  // A5: screen d, the correction page.
  // Each edit kind: the steps and the voided evidence follow EDIT_RERUNS (rerunSteps), never typed by hand.
  'correction-field': {
    title: 'Corrected request: which field, so the rehearsal, the login check, the backup and the sample record run again',
    build: (now) => correction(now, 'field', {
      operation: { kind: 'update', object: 'Gift__c', object_label: 'Gift', values: VALUES_ONE({ Appeal__c: 'Spring 2026 Appeal' }) },
    }, 'The Spring appeal report reads Appeal__c, not Campaign__c; diagnosis named the wrong field.', [{ what: 'Field', old: 'Campaign__c', new: 'Appeal__c' }]),
  },
  'correction-value': {
    title: 'Corrected request: the value, so the rehearsal runs again',
    build: (now) => correction(now, 'value', {
      operation: { kind: 'update', object: 'Gift__c', object_label: 'Gift', values: VALUES_ONE({ Campaign__c: 'Spring 2026 Appeal (Online)' }) },
    }, 'The online gifts belong to the online appeal; the client confirmed the campaign name.', [{ what: 'Value', old: 'Spring 2026 Appeal', new: 'Spring 2026 Appeal (Online)' }]),
  },
  'correction-records': {
    title: 'Corrected request: which records (Id list), so the count, the backup and the sample run again',
    build: (now) => correction(now, 'records', {
      selected_by: { kind: 'ids', text: 'The 48 Ids diagnosis listed from the import log, including 3 found later.', ids: simIds(48) },
      counts: { expected: 48, total: 48 },
      details: { run_folder: `data-ops/${CODE}/2026-11-23`, hashes: [{ name: 'request.json', sha256: hash(7) }], queries: [{ label: RECORDS_QUERY, soql: IDS_SOQL.replace("...)", "... 48 Ids)") }] },
    }, 'Three more gifts from the same import were found in the log.', [{ what: 'Records', old: '45 listed Ids', new: '48 listed Ids' }]),
  },
  'correction-records-filter': {
    title: 'Corrected request: which records (filter), so the count, the backup, the sample and the rehearsal run again',
    build: (now) => correction(now, 'records_filter', {
      selected_by: { kind: 'soql', text: "Source__c = 'Spring import', created before 22 November 2026, with no campaign.", where: FILTER_WHERE.replace('2026-11-20T', '2026-11-22T') },
      details: { run_folder: `data-ops/${CODE}/2026-11-23`, hashes: [{ name: 'request.json', sha256: hash(8) }], queries: soqlQueries(FILTER_WHERE.replace('2026-11-20T', '2026-11-22T')) },
    }, 'The import ran until 21 November, so the 20 November cutoff missed the last batch.', [{ what: 'Filter', old: 'created before 20 November 2026', new: 'created before 22 November 2026' }]),
  },
  'correction-sandbox-filter': {
    title: 'Corrected request: the rehearsal (its TEST records and what it expects), so only the rehearsal runs again',
    build: (now) => correction(now, 'sandbox_filter', {
      selected_by: { kind: 'soql', text: FILTER_TEXT, where: FILTER_WHERE },
      rehearsal: { ...REHEARSAL, expect: { key_field: 'Name', pick: ['TEST-1', 'TEST-2'], skip: ['TEST-3', 'TEST-4'] } },
      details: { run_folder: `data-ops/${CODE}/2026-11-23`, hashes: [{ name: 'request.json', sha256: hash(9) }], queries: soqlQueries(FILTER_WHERE) },
    }, 'TEST-4 has a campaign already, so the WHERE must skip it too.', [{ what: 'Rehearsal', old: 'skip TEST-3', new: 'skip TEST-3 and TEST-4' }]),
  },
  'correction-code': {
    title: 'Corrected request: the code, so the rehearsal runs again and a new code review follows',
    build: (now) => correction(now, 'code', {
      code: { commit: '8b1e07d4c2a95f36', rehearsed_at: null },
    }, 'The batch skipped gifts whose source had a trailing space; the fix trims it.', [{ what: 'Code', old: 'commit 4f9c2ab', new: 'commit 8b1e07d' }]),
  },
  'dataop-update-wording': {
    title: 'Data operation, carrying a wording-only correction (no page of its own)',
    build: (now) => {
      const s = SCENARIOS['dataop-update'].build(now);
      return { ...s, request: { ...s.request, version: 2, corrected_at: iso(now - 30 * MIN), changed: {
        edit_kind: 'wording', from_version: 1, reason: 'Diagnosis reworded the side effects after checking the flow.',
        items: [{ what: 'Side effects', old: 'Saving a gift recalculates its rollups.', new: s.request.side_effects }],
      } } };
    },
  },
  // A5: not started, both ways.
  'not-started-marked': {
    title: 'Approved, never picked up: marked by plumbing',
    build: (now) => ({ ...SCENARIOS['dataop-update'].build(now), run: { consumed_at: iso(now - 20 * MIN), picked_up_at: null, failure_reason: 'expired_not_picked_up' } }),
  },
  'not-started-worked-out': {
    title: 'Approved, never picked up: worked out from the stored times',
    build: (now) => ({ ...SCENARIOS['dataop-update'].build(now), run: { consumed_at: iso(now - 20 * MIN), picked_up_at: null, failure_reason: null } }),
  },
  'not-started-expired': {
    title: 'Approved, never picked up, and the checks have since expired',
    build: (now) => {
      const s = SCENARIOS['dataop-update-expired'].build(now);
      return { ...s, run: { consumed_at: iso(now - 3 * HOUR), picked_up_at: null, failure_reason: 'expired_not_picked_up' } };
    },
  },
  // The link is used: the page only reports.
  'run-picked-up': {
    title: 'Approved and picked up: running',
    build: (now) => ({ ...SCENARIOS['dataop-update'].build(now), run: { consumed_at: iso(now - 10 * MIN), picked_up_at: iso(now - 9 * MIN) } }),
  },
  'run-finished': {
    title: 'Approved, picked up and finished',
    build: (now) => ({ ...SCENARIOS['dataop-update'].build(now), run: { consumed_at: iso(now - 40 * MIN), picked_up_at: iso(now - 39 * MIN), finished_at: iso(now - 30 * MIN) } }),
  },
  // s17: the write's outcome, as its run recorded it (254). Only the parts the page names; knock-on rows come last.
  'run-finished-outcome': {
    title: 'Finished, with its outcome',
    build: (now) => ({
      ...SCENARIOS['run-finished'].build(now),
      outcome: {
        changed: 45,
        rows: [
          { label: 'Donor rollups recalculated', before: 0, goal: 12, after: 12, knock_on: true },
          { label: 'Gifts in the list with no campaign', before: 45, goal: 0, after: 0 },
          { label: 'Gifts in the list on another campaign', before: 0, goal: 0, after: 0 },
        ],
        // Not a part the page names: never shown.
        raw: { exit_code: 0 },
      },
    }),
  },
  'run-stopped-outcome': {
    title: 'Stopped part way, with its outcome',
    build: (now) => ({
      ...SCENARIOS['dataop-update'].build(now),
      run: { consumed_at: iso(now - 40 * MIN), picked_up_at: iso(now - 39 * MIN), finished_at: iso(now - 30 * MIN), failure_reason: 'stopped' },
      outcome: {
        changed: 20,
        rows: [{ label: 'Gifts in the list with no campaign', before: 45, goal: 0, after: 25 }],
        stopped: { already_changed: 20, saved_on_pc: [`data-ops/${CODE}/2026-11-23/backup.csv`, `data-ops/${CODE}/2026-11-23/results.csv`] },
      },
    }),
  },
  // s32 (item d): a stop that also says where it stopped, what to do next, and what it skipped.
  'run-stopped-detail': {
    title: 'Stopped part way, with where it stopped, the next step and what it skipped',
    build: (now) => {
      const s = SCENARIOS['run-stopped-outcome'].build(now);
      return { ...s, outcome: { ...s.outcome,
        stopped: { ...s.outcome.stopped, next: 'Open the check page for this run before anything else.', by_step: { step: 'Write', object: 'Gift__c' } },
        skipped: [{ kind: 'edited since the backup', count: 3 }, { kind: 'locked', count: 1 }] } };
    },
  },
  // s32 (item e): the check page after its run, with the result 258 keeps as {check}.
  'check-finished-outcome': {
    title: 'Check what happened, finished, with what it found',
    build: (now) => ({
      ...SCENARIOS.check.build(now),
      run: { consumed_at: iso(now - 20 * MIN), picked_up_at: iso(now - 19 * MIN), finished_at: iso(now - 15 * MIN) },
      outcome: { check: { job: 'Aborted', at_goal: 20, at_backup: 25, neither: 0 } },
    }),
  },
  // A5: checks expired, and the same page after the pre-check ran again.
  'dataop-update-expired': {
    title: 'Data operation, checks expired: run the pre-check and rehearsal again',
    build: (now) => {
      const s = SCENARIOS['dataop-update'].build(now);
      return { ...s, request: { ...s.request, orgs: [PROD, SANDBOX], evidence: passedEvidence(now, 26),
        phases: [{ name: 'Pre-check and rehearsal', state: 'passed', at: iso(now - 26 * HOUR) }, { name: 'Data operation', state: 'waiting' }] } };
    },
  },
  'dataop-update-rerun-waiting': {
    title: 'Data operation, checks expired, the rerun asked for and not yet passed',
    build: (now) => {
      const s = SCENARIOS['dataop-update-expired'].build(now);
      return { ...s, request: { ...s.request, rerun_at: iso(now - 5 * MIN) } };
    },
  },
  'dataop-update-rerun-passed': {
    title: 'Data operation, after the pre-check and rehearsal ran again',
    build: (now) => {
      const s = SCENARIOS['dataop-update'].build(now);
      return { ...s, request: { ...s.request, rerun_at: iso(now - 40 * MIN), evidence: passedEvidence(now, 0.5),
        phases: [{ name: 'Pre-check and rehearsal', state: 'passed', at: iso(now - 30 * MIN), rerun: true }, { name: 'Data operation', state: 'waiting' }] } };
    },
  },
  // A5: check what happened after an interrupted run.
  check: {
    title: 'Check what happened after an interrupted run',
    build: (now) => ({
      request: withoutRunParts(base({
        page: 'check', version: 1, orgs: [PROD],
        headline: `CHECK WHAT HAPPENED ${CODE}: READS 45 GIFTS IN example-prod, CHANGES NOTHING`,
        interrupted: { run_tag: `${CODE}-s5-cd34`, at: iso(now - 2 * HOUR), where: 'Write, after about 20 of 45 records; the terminal window closed.' },
        steps: codes(['job_state', 'compare_records', 'find_temp_code']), evidence: [],
        phases: [{ name: 'Data operation', state: 'interrupted', at: iso(now - 2 * HOUR) }, { name: 'Check what happened', state: 'waiting' }],
        details: { run_folder: `data-ops/${CODE}/2026-11-23`, hashes: [{ name: 'backup.csv', sha256: hash(5) }], queries: [{ label: RECORDS_QUERY, soql: IDS_SOQL }] },
      })),
    }),
  },
  // s28: a pretend pre-check: its source's kind is 'pretend', so the page carries the extension's marks with
  // SIMULATION lines and data-switchboard-pretend. Still made up here: nothing leaves the browser.
  'pretend-precheck': {
    title: 'Pretend pre-check and rehearsal: marked like a real page, its lines SIMULATION',
    kind: 'pretend',
    build: (now) => {
      const s = SCENARIOS['precheck-ids'].build(now);
      return { ...s, request: { ...s.request, pretend: { scenario: 'count_ok' } } };
    },
  },
  // s38 (O25, O26): a delete's pre-check, waiting; and as a pretend run that finished, with what it read. Still made
  // up here: nothing leaves the browser. s51: the undelete's went with the restores.
  'precheck-delete': {
    title: "Pre-check and rehearsal before a delete: its own checks, and what the undo can't put back",
    build: (now) => deletePrecheck(now, null),
  },
  // s45 (data runs' step texts): an insert's, an upsert's and a multi's pre-check, each made from its data operation,
  // pretend, waiting; their steps read in their own kind's words.
  'pretend-precheck-insert': {
    title: "Pretend pre-check before an insert from a file of rows: the file, the login to create, the rehearsal's TEST rows",
    kind: 'pretend',
    build: (now) => filePrecheck(now, 'dataop-insert', 'insert_precheck_ok', `PRE-CHECK AND REHEARSAL ${CODE}: READS gifts-to-create.csv, REHEARSES THE INSERT ON example-dev1`),
  },
  'pretend-precheck-upsert': {
    title: 'Pretend pre-check before an upsert: the file, the external Id, 4 TEST rows rehearsed',
    kind: 'pretend',
    build: (now) => filePrecheck(now, 'dataop-upsert', 'upsert_precheck_ok', `PRE-CHECK AND REHEARSAL ${CODE}: READS gifts-upsert.csv, REHEARSES THE UPSERT ON example-dev1`),
  },
  'pretend-precheck-multi': {
    title: "Pretend pre-check before a run across several objects: each step's file, the chain rehearsed step by step",
    kind: 'pretend',
    build: (now) => filePrecheck(now, 'dataop-multi', 'multi_precheck_ok', `PRE-CHECK AND REHEARSAL ${CODE}: READS 3 FILES, REHEARSES THE CHAIN ON example-dev1`),
  },
  'pretend-precheck-delete': {
    title: 'Pretend pre-check before a delete, finished: PASS, with the knock-on counts and the recycle bin date it read',
    kind: 'pretend',
    build: (now) => {
      const s = deletePrecheck(now, DELETE_READS(now));
      return { ...s, request: { ...s.request, pretend: { scenario: 'delete_precheck_ok' } } };
    },
  },
  // s34 (O18): a pre-check that keeps its TEST records, after its run: keep_test in place of delete_test, and the
  // status line's kept count from the set the database recorded for that run.
  'precheck-keep-test': {
    title: 'Pre-check and rehearsal that keeps its TEST records, finished: PASS, 4 kept',
    build: (now) => keptPrecheck(now, [keptRow(KEPT_RUN_1, 'Gift__c', 4, 0, iso(now - 30 * MIN))]),
  },
  'precheck-keep-test-two-sets': {
    title: 'Pre-check and rehearsal that keeps its TEST records, run twice: two kept sets, 7 in all',
    build: (now) => keptPrecheck(now, [keptRow(KEPT_RUN_1, 'Gift__c', 4, 0, iso(now - 3 * HOUR)), keptRow(KEPT_RUN_2, 'Gift__c', 3, 0, iso(now - 30 * MIN))]),
  },
  // 2.rp1 M2b (Q50): a pre-check without keep_test_records that stopped at the rehearsal, its leftovers by object.
  'precheck-left-after-stop': {
    title: 'Pre-check and rehearsal with set-up, stopped at the rehearsal: 2 TEST gifts and 1 TEST donor left after the stop',
    build: (now) => leftPrecheck(now),
  },
  // s34 (O24): the delete page for those two sets, on the sandbox only; and the same page as a pretend run.
  'delete-test-data': {
    title: 'Delete sandbox test data: the 7 TEST records a pre-check kept',
    build: (now) => deleteTestPage(now),
  },
  // 2.rp1 M2b (Q57): the delete page for what that stop left, two objects, children first.
  'delete-test-data-two-objects': {
    title: 'Delete sandbox test data: 3 TEST records a stopped rehearsal left, by object, gifts before donors',
    build: (now) => {
      const s = deleteTestPage(now);
      return { ...s, request: { ...s.request,
        headline: `DELETE SANDBOX TEST DATA ${CODE}: DELETES UP TO 3 TEST RECORDS (2 GIFTS, THEN 1 DONOR) LEFT AFTER A STOPPED REHEARSAL IN ${SANDBOX.alias}`,
        counts: { expected: 3, by_object: [{ object: 'Gift__c', count: 2 }, { object: 'Account', count: 1 }] },
        test_data_of: { request_id: LEFT_PRECHECK_ID, run_tag: `${CODE}-s3-ef56` },
        // 2.rp1 s28: the preview's sets, leftPrecheck's, left after the stop.
        test_data_sets: previewSets(leftPrecheck(now).request.kept_test_records),
        // 2.rp1 s27: its pre-check stopped at the rehearsal (FAIL); its sets are left_after_stop (leftPrecheck).
        phases: [{ name: 'Pre-check and rehearsal', state: 'fail', at: iso(now - 30 * MIN) }, { name: 'Delete sandbox test data', state: 'waiting' }] } };
    },
  },
  // 2.rp1 s28: a mix, the page's defensive path. Real data never makes one: a pre-check's sets share one
  // left_after_stop, since keep_test_records never changes on a request (cold review s28). Its own run ids.
  'delete-test-data-mixed': {
    title: 'Delete sandbox test data: a mix of kept and left-after-the-stop records (a shape real data does not make; the page words it anyway)',
    build: (now) => {
      const s = deleteTestPage(now);
      const sets = [keptRow('5d4e6f7a-8b9c-4d01-9e2f-3a4b5c6d7e8f', 'Gift__c', 1, 0, iso(now - 3 * HOUR), true),
        keptRow('6e5f7a8b-9c0d-4e12-8f3a-4b5c6d7e8f90', 'Gift__c', 2, 0, iso(now - 30 * MIN)),
        keptRow('6e5f7a8b-9c0d-4e12-8f3a-4b5c6d7e8f90', 'Account', 1, 1, iso(now - 30 * MIN))];
      return { ...s, request: { ...s.request,
        headline: `DELETE SANDBOX TEST DATA ${CODE}: DELETES UP TO 4 TEST RECORDS (3 GIFTS, THEN 1 DONOR), KEPT OR LEFT AFTER A STOP, IN ${SANDBOX.alias}`,
        counts: { expected: 4, by_object: [{ object: 'Gift__c', count: 3 }, { object: 'Account', count: 1 }] },
        test_data_sets: previewSets(sets) } };
    },
  },
  'delete-test-data-pretend': {
    title: 'Pretend delete sandbox test data: marked like a real page, its lines SIMULATION',
    kind: 'pretend',
    build: (now) => {
      const s = deleteTestPage(now);
      return { ...s, request: { ...s.request, pretend: { scenario: 'delete_ok' } } };
    },
  },
  // s28 (O2): the structured allows, drawn beside diagnosis's sentences.
  'dataop-allows': {
    title: 'Data operation, update, with what diagnosis allows (structured)',
    build: (now) => {
      const s = SCENARIOS['dataop-update'].build(now);
      return { ...s, request: { ...s.request,
        diagnosis_allows: ['Other gifts may change while it runs; only these 45 are written.'],
        allows: {
          mode: 'moving',
          kinds: [{ kind: 'Gift edited by a person', limit: 2, reason: 'Fundraisers edit gifts during the day; an edited gift is skipped.' }],
          integrations: { allowed: false, reason: 'The payment sync is paused for the run.' },
          failure_tolerance: { rows: 0, reason: 'Every gift must be written, or the run stops.' },
        } } };
    },
  },
  // The desktop states (A3): the scenario's own answers, one per ask. ?desktop= overrides them.
  'desktop-not-running': {
    title: 'Data operation, update, desktop not running until Check again',
    desktop: ['not_running', 'running'],
    build: (now) => SCENARIOS['dataop-update'].build(now),
  },
  'desktop-no-extension': {
    title: 'Data operation, update, opened where there is no Alfred extension',
    desktop: ['no_extension'],
    build: (now) => SCENARIOS['dataop-update'].build(now),
  },
  'desktop-no-answer': {
    title: "Data operation, update, the extension doesn't answer",
    desktop: ['no_answer'],
    build: (now) => SCENARIOS['dataop-update'].build(now),
  },
  // s50 (spec 17.28.4): a request queued before 6.pg2b, without a manifest: the page says so and offers no Approve.
  'dataop-no-manifest': {
    title: 'Data operation, update, queued without a manifest',
    noManifest: true,
    build: (now) => SCENARIOS['dataop-update'].build(now),
  },
  // s50 (spec 17.28.3): a data operation whose rerun_manifest isn't the rerun's: the rerun isn't offered.
  'dataop-update-expired-bad-rerun-manifest': {
    title: 'Data operation, update, checks expired, rerun_manifest of other steps',
    build: (now) => SCENARIOS['dataop-update-expired'].build(now),
    manifests: (r) => ({ ...withManifests(r), rerun_manifest: simManifest(r) }),
  },
};

/** The made-up desktop answers a scenario can give: the same four states the real check gives. */
export const DESKTOP_ANSWERS = ANSWERS;

/** The scenario names, in order, for the index page. */
export const scenarioNames = () => Object.keys(SCENARIOS);

/**
 * The simulated source for one scenario. `desktop` overrides the made-up desktop answers, one per ask (page open,
 * each Check again, the Approve click), the last repeating; the default is "running". It stands in for desktopCheck's
 * askDesktop until plumbing ships the extension's reply. Everything resolves locally; nothing leaves the browser.
 */
export function simSource(name, { now = Date.now(), desktop } = {}) {
  const scenario = SCENARIOS[name];
  if (!scenario) return null;
  const made = scenario.build(now);
  // s50: every scenario's request carries its manifests, but one made to show a request without.
  const built = scenario.noManifest ? made : { ...made, request: (scenario.manifests ?? withManifests)(made.request) };
  const answers = [...(desktop ?? scenario.desktop ?? ['running'])];
  const linkId = `sim-${name}`.slice(0, 44);
  return {
    // s28: a pretend scenario's kind is 'pretend' (still a simulation: RunShell draws the strip).
    kind: scenario.kind ?? 'sim',
    name,
    load: async () => ({ link_id: linkId, request: built.request, sample: built.sample ?? null, run: built.run ?? null, outcome: built.outcome ?? null,
      check_results: built.check_results ?? null, deploy_count: built.deploy_count ?? null,
      resend: built.resend ?? null, resent_at: built.resent_at ?? null }),
    checkDesktop: async () => {
      return simulatedState(answers.length > 1 ? answers.shift() : answers[0]);
    },
    // A write's correction Approve is its reruns, as the database records it (251: as_rerun); a pre-check's isn't.
    approve: async () => ({
      sent: true, link_id: linkId,
      ...(built.request?.page === 'correction' && built.request?.base_page !== 'precheck' ? { as_rerun: true } : {}),
    }),
    // Checks expired: the rerun click is its own approval (spec part 5, rerun mode).
    rerun: async () => ({ sent: true, rerun: true, link_id: linkId }),
    // Not started: resend the same run, same link id (spec 4.5).
    resend: async () => ({ sent: true, resent: true, link_id: linkId }),
    // 7b.1 s7: option B's resend at the retyped count (contract 6; 2.rp1: on a resend link), and a logic run's Check
    // results (contract 7).
    retryCount: async (count) => ({ sent: true, resent: true, count, link_id: linkId }),
    checkResults: async () => ({ sent: true, check_results: true, link_id: linkId }),
    // 7b.1 s8: a logic run's Deploy and count (contract 7).
    deployCount: async () => ({ sent: true, deploy_count: true, link_id: linkId }),
    cancel: async (reason) => ({ cancelled: true, reason: String(reason ?? '').trim() }),
  };
}

// ---------------------------------------------------------------------------
// A6: code reviews (screen f), on invented Apex
// ---------------------------------------------------------------------------

const COMMIT = '4f9c2ab71d03e5c8';
const NEWER = '8b1e07d4c2a95f36';
const RERUN_CLS = `public with sharing class GiftCampaignRerun implements Database.Batchable<SObject> {
    public Database.QueryLocator start(Database.BatchableContext bc) {
        return Database.getQueryLocator(
            'SELECT Id FROM Gift__c WHERE Source__c = \\'Spring import\\' AND Campaign__c = null'
        );
    }

    public void execute(Database.BatchableContext bc, List<Gift__c> scope) {
        GiftTriggerHandler.assignCampaigns(scope);
        update scope;
    }

    public void finish(Database.BatchableContext bc) {}
}
`;
const RERUN_TEST = `@IsTest
private class GiftCampaignRerunTest {
    @IsTest
    static void assignsTheSpringCampaign() {
        insert new Campaign__c(Name = 'Spring 2026 Appeal');
        insert new Gift__c(Source__c = 'Spring import', Amount__c = 50);
        Test.startTest();
        Database.executeBatch(new GiftCampaignRerun());
        Test.stopTest();
        System.assertNotEquals(null, [SELECT Campaign__c FROM Gift__c LIMIT 1].Campaign__c);
    }
}
`;
const HANDLER_OLD = `public with sharing class GiftTriggerHandler {
    public static void beforeInsert(List<Gift__c> gifts) {
        assignCampaigns(gifts);
    }

    public static void assignCampaigns(List<Gift__c> gifts) {
        Map<String, Id> bySource = campaignsBySource();
        for (Gift__c g : gifts) {
            g.Campaign__c = bySource.get(g.Source__c);
        }
    }

    static Map<String, Id> campaignsBySource() {
        Map<String, Id> out = new Map<String, Id>();
        for (Campaign__c c : [SELECT Id, Source__c FROM Campaign__c]) {
            out.put(c.Source__c, c.Id);
        }
        return out;
    }

    public static void afterInsert(List<Gift__c> gifts) {
        RollupService.recalculate(gifts);
    }
}
`;
const HANDLER_NEW = `public with sharing class GiftTriggerHandler {
    public static void beforeInsert(List<Gift__c> gifts) {
        assignCampaigns(gifts);
    }

    public static void assignCampaigns(List<Gift__c> gifts) {
        Map<String, Id> bySource = campaignsBySource();
        for (Gift__c g : gifts) {
            if (g.Campaign__c == null && g.Source__c != null) {
                g.Campaign__c = bySource.get(g.Source__c.trim().toLowerCase());
            }
        }
    }

    static Map<String, Id> campaignsBySource() {
        Map<String, Id> out = new Map<String, Id>();
        for (Campaign__c c : [SELECT Id, Source__c FROM Campaign__c WHERE IsActive__c = true]) {
            out.put(c.Source__c.trim().toLowerCase(), c.Id);
        }
        return out;
    }

    public static void afterInsert(List<Gift__c> gifts) {
        RollupService.recalculate(gifts);
    }
}
`;

// 7b.1 s9 (contract 11): the review names the full commit; the files come from the desktop helper's diff at it.
const COMMIT_FULL = `${COMMIT}a1b2c3d4e5f60718293a4b5c`;
const BASE_FULL = 'c01d2e3f4a5b6c7d8e9f00112233445566778899';
const OTHER_FULL = '9d8c7b6a5f4e3d2c1b0a99887766554433221100';
const HANDLER = 'force-app/main/default/classes/GiftTriggerHandler.cls';

/** A patch as git diff -U10 writes it, built from the two texts (jsdiff), so the simulation's patches are real ones. */
const gitPatch = (path, oldText, newText, { oldPath = path } = {}) => {
  const p = structuredPatch(oldPath, path, oldText, newText, '', '', { context: 10 });
  const head = `diff --git a/${oldPath} b/${path}\n--- ${oldText ? `a/${oldPath}` : '/dev/null'}\n+++ ${newText ? `b/${path}` : '/dev/null'}\n`;
  // An empty side starts at 0, as git writes it.
  return head + p.hunks.map((h) => `@@ -${h.oldLines ? h.oldStart : 0},${h.oldLines} +${h.newLines ? h.newStart : 0},${h.newLines} @@\n${h.lines.join('\n')}\n`).join('');
};

/** The helper's diff of these files at the review's commit. */
const helperDiff = (files, commit = COMMIT_FULL) => ({ repo: 'example-charity-sf', commit, base_commit: BASE_FULL, git_version: 'git version 2.47.0.windows.1', files });

const reviewBase = (now, over) => ({
  simulation: true,
  project_code: CODE,
  repo: 'example-charity-sf',
  commit: COMMIT,
  commit_full: COMMIT_FULL,
  rehearsed_at: iso(now - 2 * HOUR),
  diff_at: iso(now - HOUR),
  ...over,
});

const handlerDiff = { path: HANDLER, status: 'modified', patch: gitPatch(HANDLER, HANDLER_OLD, HANDLER_NEW) };

const codeFix = (now) => reviewBase(now, {
  headline: `CODE REVIEW ${CODE}: GiftTriggerHandler, 2 CHANGES FOR P1a AND P3`,
  diff: helperDiff([handlerDiff]),
  findings: {
    fixed_by_cli: [{ id: 'f1', text: 'The source match was case-sensitive; it now trims and lowercases both sides.' }],
    for_you: [
      { id: 'y1', text: 'Inactive campaigns are now skipped. Confirm the client never assigns gifts to an inactive campaign.', path: HANDLER, line: 17 },
      { id: 'y2', text: "A gift that already has a campaign is left alone. That's the intended fix for P3, but it changes today's behaviour." },
    ],
  },
  notes: [
    { path: HANDLER, line: 9, problem_label: 'P3',
      text: "Before, every gift's campaign was overwritten on insert, even when the import had already set one (P3). The guard keeps an existing campaign and skips gifts with no source, and the lookup now uses the same trimmed, lowercased key as the map below." },
    { path: HANDLER, line: 17, problem_label: 'P1a',
      text: "The Spring import wrote 'spring import ' with a trailing space, so the case-sensitive match found no campaign and the gifts were saved empty (P1a). Keys are now trimmed and lowercased, and only active campaigns are matched." },
  ],
});

const RERUN_PATH = 'force-app/main/default/classes/GiftCampaignRerun.cls';
const RERUN_TEST_PATH = 'force-app/main/default/classes/GiftCampaignRerunTest.cls';
const OLD_BATCH_PATH = 'force-app/main/default/classes/GiftSpringFixBatch.cls';
const OLD_BATCH = `public with sharing class GiftSpringFixBatch implements Database.Batchable<SObject> {
    public Database.QueryLocator start(Database.BatchableContext bc) {
        return Database.getQueryLocator('SELECT Id FROM Gift__c');
    }
    public void execute(Database.BatchableContext bc, List<Gift__c> scope) {}
    public void finish(Database.BatchableContext bc) {}
}
`;

/** The code review scenarios, each built against `now`. */
export const REVIEW_SCENARIOS = {
  'review-logic-rerun': {
    title: 'Code review: a logic re-run with two new files',
    build: (now) => reviewBase(now, {
      headline: `CODE REVIEW ${CODE}: GiftCampaignRerun AND ITS TEST, 2 NEW FILES FOR P1a`,
      diff: helperDiff([
        { path: RERUN_PATH, status: 'added', patch: gitPatch(RERUN_PATH, '', RERUN_CLS) },
        { path: RERUN_TEST_PATH, status: 'added', patch: gitPatch(RERUN_TEST_PATH, '', RERUN_TEST) },
      ]),
      findings: {
        fixed_by_cli: [{ id: 'f1', text: 'The batch first queried every gift; it now selects only Spring imports with no campaign.' }],
        for_you: [{ id: 'y1', text: 'The batch reuses GiftTriggerHandler.assignCampaigns, so it follows the same matching rules as new gifts.' }],
      },
      notes: [
        { path: RERUN_PATH, line: 1, problem_label: 'P1a', text: 'A one-off batch that re-runs the campaign assignment for the gifts the Spring import left empty.' },
        { path: RERUN_TEST_PATH, line: 2, problem_label: 'P1a', text: 'Proves one Spring import gift gets a campaign; deleted with the batch after the run.' },
      ],
    }),
  },
  'review-code-fix': { title: 'Code review: one class changed in two places, for P1a and P3', build: codeFix },
  // s9: each status git reports, added, modified, deleted and renamed (a rename with one line changed).
  'review-diff-statuses': {
    title: 'Code review: a file added, one changed, one deleted and one renamed',
    build: (now) => reviewBase(now, {
      headline: `CODE REVIEW ${CODE}: FOUR FILES, ONE OF EACH KIND OF CHANGE`,
      diff: helperDiff([
        { path: RERUN_PATH, status: 'added', patch: gitPatch(RERUN_PATH, '', RERUN_CLS) },
        handlerDiff,
        { path: OLD_BATCH_PATH, status: 'deleted', patch: gitPatch(OLD_BATCH_PATH, OLD_BATCH, '') },
        { path: RERUN_TEST_PATH, old_path: 'force-app/main/default/classes/GiftRerunTest.cls', status: 'renamed',
          patch: gitPatch(RERUN_TEST_PATH, RERUN_TEST.replace('GiftCampaignRerunTest', 'GiftRerunTest'), RERUN_TEST, { oldPath: 'force-app/main/default/classes/GiftRerunTest.cls' }) },
      ]),
      findings: {
        fixed_by_cli: [],
        for_you: [{ id: 'y1', text: 'GiftSpringFixBatch is deleted: it queried every gift and was never run.', path: OLD_BATCH_PATH, line: 3 }],
      },
      notes: [
        { path: HANDLER, line: 9, problem_label: 'P3', text: 'An existing campaign is kept (P3).' },
        { path: OLD_BATCH_PATH, line: 3, problem_label: 'P1a', text: 'The old batch selected every gift; the new one selects only the Spring imports.' },
        { path: RERUN_TEST_PATH, line: 2, problem_label: 'P1a', text: 'Renamed to match the class it tests.' },
      ],
    }),
  },
  // s9: the desktop helper hasn't sent its diff yet, so there is nothing to review and Reviewed stays off.
  'review-waiting-for-diff': {
    title: "Code review waiting for the desktop helper's diff",
    build: (now) => ({ ...codeFix(now), diff: null, diff_at: null }),
  },
  // s9: a diff at another commit than the reviewed one: the database refuses it, and the page shows why.
  'review-wrong-commit': {
    title: 'Code review whose diff is at another commit (refused)',
    build: (now) => ({ ...codeFix(now), diff: helperDiff([handlerDiff], OTHER_FULL) }),
  },
  'review-superseded': {
    title: 'Code review superseded by a newer commit',
    build: (now) => ({ ...codeFix(now), superseded_by: NEWER }),
  },
  'review-all-acknowledged': {
    title: 'Code review with every finding already acknowledged',
    build: (now) => ({ ...codeFix(now), acknowledged: { y1: { note: 'Checked with the client: inactive campaigns never take gifts.' }, y2: { note: '' } } }),
  },
};

export const reviewScenarioNames = () => Object.keys(REVIEW_SCENARIOS);

/** The simulated source for one code review; like simSource, nothing leaves the browser. */
export function reviewSimSource(name, { now = Date.now(), desktop } = {}) {
  const scenario = REVIEW_SCENARIOS[name];
  if (!scenario) return null;
  const review = scenario.build(now);
  const answers = [...(desktop ?? ['running'])];
  const linkId = `sim-${name}`.slice(0, 44);
  return {
    kind: 'sim',
    name,
    load: async () => ({ link_id: linkId, review }),
    checkDesktop: async () => simulatedState(answers.length > 1 ? answers.shift() : answers[0]),
    reviewed: async (acks) => ({ done: 'reviewed', acks }),
    // The ticks and notes come with every answer, so the real source keeps them on the review (B2).
    question: async (text, acks) => ({ asked: true, text: String(text ?? '').trim(), acks }),
    changes: async (text, acks) => ({ done: 'changes', text: String(text ?? '').trim(), acks }),
  };
}
