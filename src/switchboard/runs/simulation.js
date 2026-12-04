// sb3_pages-h6v A2: the simulated source behind /run-sim/:scenario (dev server only). Invented values, no Supabase
// client, no network: every answer is made up here. A page reading through it carries the SIMULATION strip, because
// RunShell draws the strip unless the source's kind is exactly 'real'.

import { ANSWERS, simulatedState } from './desktopCheck';
import {
  DELETE_TEST_STEPS, EDIT_RERUNS, LOGIC_PRECHECK_STEPS, RECORDS_QUERY, REMOVE_CLASS_STEPS, REMOVE_FILE_ONLY_STEPS, SANDBOX_RECORDS_QUERY, logicDataopSteps,
  idFileName, precheckCodes, rehearsalOrg, rerunSteps, stepDef, targetOrg,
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
  create_test: () => 'Create 3 TEST records like the sample. It also saves rehearsal-ids.csv on your PC.',
  rehearse_operation: (r) => (r.operation?.kind === 'delete'
    ? 'Run the same delete and confirm each one is in the recycle bin. It also reads the records in the sandbox.'
    : 'Run the same operation and confirm each one changed. It also reads the records in the sandbox.'),
  rehearse_undo: () => 'Run the standard undo and confirm each one is back.',
  delete_test: (r) => (r.operation?.kind === 'delete'
    ? "Delete any TEST record still live (for a filter, the 1 that doesn't match) and confirm none is; the rest stay in the sandbox's recycle bin until Salesforce empties it."
    : 'Delete the TEST records.'),
  keep_test: () => 'Keep the TEST records in the sandbox for later.',
  skip_edited: () => 'Skip any record edited since the run, and list who changed it and when. It also saves changed-since.csv on your PC.',
  // s52: a delete's step 1 also counts what points at them, which its read_back recounts (cold review).
  still_match_backup: (r) => (r.operation?.kind === 'delete'
    ? 'Confirm the records still match the backup, and count the records that point at them: deleted with them, blocking the delete, or links cleared.'
    : 'Confirm the records still match the backup.'),
  login_can_write: (r) => `Confirm the login can still ${r.operation?.kind === 'delete' ? 'delete' : 'write'} ${r.operation?.object ?? 'these'} records.`,
  automation_unchanged: () => 'Confirm the triggers and flows are the same as when the pre-check read them. If they differ, the run stops with nothing changed.',
  type_count: (r) => `You type the count, ${num(r.counts?.total ?? r.counts?.undo_up_to ?? r.counts?.expected)}, in the terminal; anything else stops with nothing changed.`,
  // s52: a delete's data operation in a delete's words (W6a's undo, a delete, is the module's example).
  write: (r) => (r.operation?.kind === 'delete'
    ? `Delete the ${num(r.counts?.total ?? r.counts?.expected)} records to the recycle bin (a bulk job), with their cascade children, and clear links to them. It also saves progress.json, write.csv, written.csv and failures.csv on your PC.`
    : `Write the ${num(r.counts?.total ?? r.counts?.undo_up_to ?? r.counts?.expected)} records. It also saves progress.json, write.csv, written.csv and failures.csv on your PC.`),
  read_back: (r) => (r.operation?.kind === 'delete'
    ? 'Confirm each record is in the recycle bin, and recount the children deleted with them that step 1 found.'
    : 'Read each record back and confirm the goal, and that nothing else changed.'),
  save_results: () => "Save the run's results to your PC and to Alfred. It also saves results.json on your PC.",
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

/** A scenario request's manifest, version 1. */
export function simManifest(r) {
  const t = targetOrg(r);
  const sbx = rehearsalOrg(r);
  const prod = (r.orgs ?? []).some((o) => o.org_type === 'production');
  const obj = r.operation?.object ?? 'the records';
  const steps = (r.steps ?? []).map((s) => {
    const g = stepDef(s.code, r.page)?.group ?? 'Steps';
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
  return {
    version: 1,
    orgs: (r.orgs ?? []).map(({ alias, role, org_type }) => ({ alias, role, org_type })),
    identity_line: `Before its first step on each org, the run reads the org's identity (its org Id against orgs.json, and the login's user) and the object's description: ${(r.orgs ?? []).map((o) => `${o.alias} (${o.role === 'rehearsal' ? 'rehearsal' : 'target'}, ${o.org_type})`).join(', ')}.`,
    steps,
    reads: [{ org: t?.alias ?? '?', what: `${obj} records` }, ...(pre && sbx ? [{ org: sbx.alias, what: `TEST ${obj} records` }] : [])],
    // s52: a delete deletes to the recycle bin, and its rehearsal deletes its TEST records there.
    writes: [...(writes ? [{ org: t?.alias ?? '?', what: del ? `deletes ${obj} records to the recycle bin` : `writes ${obj} records` }] : []),
      ...(pre && sbx ? [{ org: sbx.alias, what: del ? `creates TEST ${obj} records and deletes them to the recycle bin` : `creates and changes TEST ${obj} records` }] : [])],
    counts: {
      ...(Number.isInteger(total) ? { records: total } : {}),
      ...(Number.isInteger(c.update) ? { update: c.update } : {}), ...(Number.isInteger(c.create) ? { create: c.create } : {}),
      ...(r.page === 'dataop' && Number.isInteger(c.children) ? { children_deleted: c.children, links_blanked: c.links_blanked ?? 0, links_blocking: c.links_blocking ?? 0 } : {}),
    },
    pc: { files: [...(codes.includes('save_backup') ? ['backup.csv'] : []), 'results.json'], file_of_rows: r.operation?.file ? `C:\\Users\\you\\Switchboard\\files\\${r.operation.file}` : null },
    alfred: ['the counts and pass or fail of each step', ...(codes.includes('save_backup') ? ['one sample record (its fields named in the window), kept 24 hours'] : []),
      'where it stopped and why, if it stops (names and counts only)'],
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
const IDS_SOQL = "SELECT Id, Campaign__c FROM Gift__c\nWHERE Id IN ('a0B5g00000AbCdEAAV', 'a0B5g00000AbCdFAAV', ...)";
// s30 (16.2): a fixed cutoff, never a relative date, so the count can't move between the pre-check and the write.
const FILTER_SOQL = "SELECT Id, Campaign__c FROM Gift__c\nWHERE Source__c = 'Spring import'\n  AND CreatedDate < 2026-11-20T00:00:00Z\n  AND Campaign__c = null";
const SANDBOX_FILTER_SOQL = "SELECT Id, Campaign__c FROM Gift__c\nWHERE Source__c = 'Spring import'\n  AND Campaign__c = null";
const FILTER_TEXT = "Source__c = 'Spring import', created before 20 November 2026, with no campaign.";
const filterQueries = (sandboxSoql) => [{ label: RECORDS_QUERY, soql: FILTER_SOQL },
  ...(sandboxSoql ? [{ label: SANDBOX_RECORDS_QUERY, soql: sandboxSoql }] : [])];

const base = (over) => ({
  simulation: true,
  project_code: CODE,
  run_tag: `${CODE}-s4-ab12`,
  client: 'Example Charity',
  problem: { label: 'P1a', sentence: 'Gifts imported on 3 November were saved with no campaign, so the Spring appeal report shows them as unattributed.' },
  side_effects: "Saving a gift recalculates its donor's campaign rollups, and the Gift After Save flow sends no email for this field.",
  operation: { kind: 'update', object: 'Gift__c', object_label: 'Gift', field: 'Campaign__c', value: 'Spring 2026 Appeal' },
  selected_by: { kind: 'ids', text: 'The 45 Ids diagnosis listed from the import log.' },
  counts: { expected: 45, total: 45 },
  ...over,
});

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
  return { request: { ...s.request, ...over }, sample: { records } };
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
const GONE_AGAIN = (label) => ({ role: 'record', id_label: label, fields: [{ name: 'IsDeleted', now: 'false', after: 'true' }] });
function undoPage(now, undoOf, base = 'dataop-update') {
  const s = SCENARIOS[base].build(now);
  const kind = s.request.operation.kind;
  const up = undoOf.changed ?? s.request.counts.expected;
  const { undo, ...rest } = s.request;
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
      undo_of: { run_tag: `${CODE}-s5-cd34`, ...undoOf },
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
      // The count step that fits the selection: listed Ids or a filter.
      steps: codes(rerunSteps(kind).filter((c) => c !== (over.selected_by?.kind === 'filter' ? 'count_listed' : 'count_filter'))),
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

/** s34 (O18): the Id-list pre-check, keeping its TEST records, its run finished with a PASS and `kept` recorded. */
function keptPrecheck(now, kept) {
  const s = SCENARIOS['precheck-ids'].build(now);
  const last = kept[kept.length - 1];
  return {
    ...s,
    request: { ...s.request, keep_test_records: true, steps: codes(KEEP_STEPS), kept_test_records: kept },
    run: { consumed_at: iso(now - 40 * MIN), picked_up_at: iso(now - 39 * MIN), finished_at: iso(now - 30 * MIN), status: 'succeeded', ok: true, pass: true,
      kept_test_records: { count: last.count, sandbox: last.sandbox } },
  };
}

/** s34 (O24): the delete page for the two kept sets: one sandbox org, no selection, the summed count, its four steps. */
function deleteTestPage(now) {
  const { selected_by: _s, ...frame } = base({});
  return {
    request: {
      ...frame,
      page: 'delete_test_data', version: 1,
      orgs: [{ alias: SANDBOX.alias, org_type: 'sandbox', role: 'target' }],
      headline: `DELETE SANDBOX TEST DATA ${CODE}: DELETES UP TO 7 TEST GIFTS IN ${SANDBOX.alias}`,
      side_effects: 'None: the rehearsal made these TEST records, and nothing else points at them.',
      operation: { kind: 'delete', object: 'Gift__c', object_label: 'Gift' },
      counts: { expected: 7 },
      test_data_of: { request_id: PRECHECK_ID, run_tag: `${CODE}-s3-ef56` },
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
const LOGIC_OPERATION = (input) => ({ kind: 'logic', object: 'Gift__c', object_label: 'Gift', fields: ['Stage__c', 'Closed_Reason__c'], class: LOGIC_CLASS(input) });
const LOGIC_SOQL = "SELECT Id, Stage__c, Closed_Reason__c FROM Gift__c\nWHERE Stage__c = 'Pledged'\n  AND Last_Payment_Date__c < 2026-11-01";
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
    selected_by: { kind: 'filter', text: 'Gifts at Stage Pledged whose last payment was before 1 November 2026.' },
    counts: { expected: e, total: e },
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
  return { request: { ...logicRequest(now, 'precheck', 'ids'), orgs: [PROD, SANDBOX], steps: codes(LOGIC_PRECHECK_STEPS), evidence: [],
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
/**
 * s40b: the removal page, data runs' shape: the whole removal, or (`file`) only the Id file left. s41d: or (`class`)
 * no Id file left (the logic run deleted it, never uploaded it, or ran on search input): delete_id_file left out.
 */
const REMOVE_STEPS_BY_SHAPE = { whole: REMOVE_CLASS_STEPS, file: REMOVE_FILE_ONLY_STEPS, class: REMOVE_CLASS_STEPS.filter((c) => c !== 'delete_id_file') };
function removeTempCode(now, shape = 'whole') {
  const fileOnly = shape === 'file';
  const { selected_by: _s, counts: _c, undo: _u, predicted: _p, temp_code: _t, operation, ...frame } = logicRequest(now, 'dataop', 'ids');
  const { input: _i, ...cls } = operation.class;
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
  'precheck-filter': {
    title: 'Pre-check and rehearsal, records chosen by a filter',
    build: () => ({
      request: base({
        page: 'precheck', version: 1, orgs: [PROD, SANDBOX],
        headline: `PRE-CHECK AND REHEARSAL ${CODE}: READS WHAT THE FILTER MATCHES IN example-prod, REHEARSES ON example-dev1`,
        selected_by: { kind: 'filter', text: FILTER_TEXT },
        steps: codes(PRECHECK_FILTER_STEPS), evidence: [],
        phases: [{ name: 'Pre-check and rehearsal', state: 'waiting' }, { name: 'Data operation', state: 'not_started' }],
        details: { run_folder: `data-ops/${CODE}/2026-11-23`, hashes: [{ name: 'request.json', sha256: hash(2) }, { name: 'selection.soql', sha256: hash(3) }], queries: filterQueries() },
      }),
    }),
  },
  'precheck-filter-differs': {
    title: 'Pre-check and rehearsal, a sandbox filter that must differ',
    build: () => ({
      request: base({
        page: 'precheck', version: 1, orgs: [PROD, SANDBOX],
        headline: `PRE-CHECK AND REHEARSAL ${CODE}: READS WHAT THE FILTER MATCHES IN example-prod, REHEARSES ON example-dev1`,
        selected_by: {
          kind: 'filter',
          text: FILTER_TEXT,
          sandbox_text: "Source__c = 'Spring import', with no campaign (the sandbox copy is older than the cutoff).",
          not_rehearsed: 'The CreatedDate cutoff.',
        },
        steps: codes(PRECHECK_FILTER_STEPS), evidence: [],
        phases: [{ name: 'Pre-check and rehearsal', state: 'waiting' }, { name: 'Data operation', state: 'not_started' }],
        details: { run_folder: `data-ops/${CODE}/2026-11-23`, hashes: [{ name: 'request.json', sha256: hash(4) }], queries: filterQueries(SANDBOX_FILTER_SOQL) },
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
  // A4: the other operations on screen b, each on the update page's frame.
  'dataop-insert': {
    title: 'Data operation, insert from a file of rows',
    build: (now) => dataop(now, {
      headline: `DATA OPERATION ${CODE}: CREATES 12 LIVE GIFTS IN example-prod`,
      operation: { kind: 'insert', object: 'Gift__c', object_label: 'Gift', file: 'gifts-to-create.csv', match_field: 'Import_Ref__c' },
      selected_by: { kind: 'ids', text: 'The 12 rows in gifts-to-create.csv, from the import log diagnosis read.' },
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
      operation: { kind: 'upsert', object: 'Gift__c', object_label: 'Gift', file: 'gifts-upsert.csv', external_id: 'Import_Ref__c' },
      selected_by: { kind: 'ids', text: 'The 45 rows in gifts-upsert.csv, matched by Import_Ref__c.' },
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
      selected_by: { kind: 'ids', text: 'The 8 duplicate gifts diagnosis listed.' },
      counts: { expected: 8, total: 8, children: 11, links_blanked: 3, links_blocking: 0 },
      // s51 (H1): a delete's undo is backup only; its restore is by hand.
      undo: { level: 'backup_only', cannot_undo: DELETE_CANNOT_UNDO },
    }, [{ role: 'record', id_label: 'Gift G-000777', child_count: 2, fields: [{ name: 'IsDeleted', now: 'false', after: 'true' }] }]),
  },
  'dataop-multi': {
    title: 'Data operation, a run across several objects',
    build: (now) => {
      const steps = [
        { object: 'Account', label_plural: 'Accounts', kind: 'insert', count: 20 },
        { object: 'Contact', label_plural: 'Contacts', kind: 'insert', count: 35 },
        { object: 'Opportunity', label_plural: 'Opportunities', kind: 'insert', count: 35, pause_before: true },
      ];
      return dataop(now, {
        headline: `DATA OPERATION ${CODE}: CREATES 90 LIVE RECORDS ACROSS 3 OBJECTS IN example-prod`,
        operation: { kind: 'multi', steps },
        selected_by: { kind: 'ids', text: 'The rows in households.csv, contacts.csv and pledges.csv.' },
        counts: { expected: 90, total: 90 },
        undo: { level: 'backup_only', mechanics: 'Deletes what was created, newest step first, from the backup of Ids.' },
        steps: [...codes(['still_match_backup', 'login_can_write', 'automation_unchanged', 'type_count']),
          ...steps.map((s) => ({ code: 'write_step', ...s })), ...codes(['read_back', 'save_results'])],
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
    title: 'Pretend corrected logic pre-check: the filter, so the count, backup, sample and rehearsal run again; the sandbox tests stay',
    kind: 'pretend',
    build: (now) => {
      const r = logicPrecheck(now).request;
      const reruns = EDIT_RERUNS.records_filter;
      const evidence = [...passedEvidence(now, 2), { check: 'tests', org: 'sandbox', count: 14, passed_at: iso(now - 2 * HOUR + 7 * MIN) }]
        .map((e) => (reruns.includes(e.check) ? { ...e, voided: true } : e));
      return { request: { ...r, page: 'correction', version: 2, corrected_at: iso(now - 10 * MIN),
        headline: `CORRECTED REQUEST ${CODE}: RUNS AGAIN WHAT THE RECORDS FILTER EDIT TOUCHES`,
        steps: codes(rerunSteps('records_filter', r)), evidence,
        selected_by: { kind: 'filter', text: 'Gifts at Stage Pledged whose last payment was before 15 November 2026.' },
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
        job: { batches_done: 2, batches: 7, errors: 1 },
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
        job: { batches_done: 7, batches: 7, errors: 0 }, input: 'ids', id_file: 'left' },
    }),
  },
  'pretend-remove-temp-code': {
    title: 'Pretend removal of the temporary code the stopped logic run kept: the class, its test class and the Id file',
    kind: 'pretend',
    build: (now) => removeTempCode(now),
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
          summary: 'find_kept_class found nothing left in production: the class, its test class and the Id file were already gone.' },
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
      operation: { kind: 'update', object: 'Gift__c', object_label: 'Gift', field: 'Appeal__c', value: 'Spring 2026 Appeal' },
    }, 'The Spring appeal report reads Appeal__c, not Campaign__c; diagnosis named the wrong field.', [{ what: 'Field', old: 'Campaign__c', new: 'Appeal__c' }]),
  },
  'correction-value': {
    title: 'Corrected request: the value, so the rehearsal runs again',
    build: (now) => correction(now, 'value', {
      operation: { kind: 'update', object: 'Gift__c', object_label: 'Gift', field: 'Campaign__c', value: 'Spring 2026 Appeal (Online)' },
    }, 'The online gifts belong to the online appeal; the client confirmed the campaign name.', [{ what: 'Value', old: 'Spring 2026 Appeal', new: 'Spring 2026 Appeal (Online)' }]),
  },
  'correction-records': {
    title: 'Corrected request: which records (Id list), so the count, the backup and the sample run again',
    build: (now) => correction(now, 'records', {
      selected_by: { kind: 'ids', text: 'The 48 Ids diagnosis listed from the import log, including 3 found later.' },
      counts: { expected: 48, total: 48 },
      details: { run_folder: `data-ops/${CODE}/2026-11-23`, hashes: [{ name: 'request.json', sha256: hash(7) }], queries: [{ label: RECORDS_QUERY, soql: IDS_SOQL.replace("...)", "... 48 Ids)") }] },
    }, 'Three more gifts from the same import were found in the log.', [{ what: 'Records', old: '45 listed Ids', new: '48 listed Ids' }]),
  },
  'correction-records-filter': {
    title: 'Corrected request: which records (filter), so the count, the backup, the sample and the rehearsal run again',
    build: (now) => correction(now, 'records_filter', {
      selected_by: { kind: 'filter', text: "Source__c = 'Spring import', created before 22 November 2026, with no campaign." },
      details: { run_folder: `data-ops/${CODE}/2026-11-23`, hashes: [{ name: 'request.json', sha256: hash(8) }], queries: [{ label: RECORDS_QUERY, soql: FILTER_SOQL.replace('2026-11-20T', '2026-11-22T') }] },
    }, 'The import ran until 21 November, so the 20 November cutoff missed the last batch.', [{ what: 'Filter', old: 'created before 20 November 2026', new: 'created before 22 November 2026' }]),
  },
  'correction-sandbox-filter': {
    title: 'Corrected request: the sandbox filter, so only the rehearsal runs again',
    build: (now) => correction(now, 'sandbox_filter', {
      selected_by: {
        kind: 'filter', text: FILTER_TEXT,
        sandbox_text: "Source__c = 'Spring import', with no campaign, in the 2026-11-01 sandbox refresh.", not_rehearsed: 'The CreatedDate cutoff.',
      },
      details: { run_folder: `data-ops/${CODE}/2026-11-23`, hashes: [{ name: 'request.json', sha256: hash(9) }],
        queries: filterQueries(`${SANDBOX_FILTER_SOQL}\n  AND CreatedDate < 2026-11-01T00:00:00Z`) },
    }, 'The sandbox was refreshed on 1 November, so its copy needs its own date.', [{ what: 'Sandbox filter', old: 'with no campaign', new: 'with no campaign, in the 2026-11-01 sandbox refresh' }]),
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
      request: base({
        page: 'check', version: 1, orgs: [PROD],
        headline: `CHECK WHAT HAPPENED ${CODE}: READS 45 GIFTS IN example-prod, CHANGES NOTHING`,
        interrupted: { run_tag: `${CODE}-s5-cd34`, at: iso(now - 2 * HOUR), where: 'Write, after about 20 of 45 records; the terminal window closed.' },
        steps: codes(['job_state', 'compare_records', 'find_temp_code']), evidence: [],
        phases: [{ name: 'Data operation', state: 'interrupted', at: iso(now - 2 * HOUR) }, { name: 'Check what happened', state: 'waiting' }],
        details: { run_folder: `data-ops/${CODE}/2026-11-23`, hashes: [{ name: 'backup.csv', sha256: hash(5) }], queries: [{ label: RECORDS_QUERY, soql: IDS_SOQL }] },
      }),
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
    build: (now) => keptPrecheck(now, [{ run_id: KEPT_RUN_1, run_tag: `${CODE}-s3-ef56`, count: 4, sandbox: SANDBOX.alias, recorded_at: iso(now - 30 * MIN), deleted_by: null }]),
  },
  'precheck-keep-test-two-sets': {
    title: 'Pre-check and rehearsal that keeps its TEST records, run twice: two kept sets, 7 in all',
    build: (now) => keptPrecheck(now, [
      { run_id: KEPT_RUN_1, run_tag: `${CODE}-s3-ef56`, count: 4, sandbox: SANDBOX.alias, recorded_at: iso(now - 3 * HOUR), deleted_by: null },
      { run_id: KEPT_RUN_2, run_tag: `${CODE}-s3-ef56`, count: 3, sandbox: SANDBOX.alias, recorded_at: iso(now - 30 * MIN), deleted_by: null },
    ]),
  },
  // s34 (O24): the delete page for those two sets, on the sandbox only; and the same page as a pretend run.
  'delete-test-data': {
    title: 'Delete sandbox test data: the 7 TEST records a pre-check kept',
    build: (now) => deleteTestPage(now),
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
    load: async () => ({ link_id: linkId, request: built.request, sample: built.sample ?? null, run: built.run ?? null, outcome: built.outcome ?? null }),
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

const reviewBase = (now, over) => ({
  simulation: true,
  project_code: CODE,
  repo: 'example-charity-sf',
  base_commit: 'c01d2e3f4a5b6c7d',
  commit: COMMIT,
  rehearsed_at: iso(now - 2 * HOUR),
  ...over,
});

const codeFix = (now) => reviewBase(now, {
  headline: `CODE REVIEW ${CODE}: GiftTriggerHandler, 2 CHANGES FOR P1a AND P3`,
  files: [{ path: 'force-app/main/default/classes/GiftTriggerHandler.cls', status: 'modified', old_text: HANDLER_OLD, new_text: HANDLER_NEW, problem_labels: ['P1a', 'P3'] }],
  findings: {
    fixed_by_cli: [{ id: 'f1', text: 'The source match was case-sensitive; it now trims and lowercases both sides.' }],
    for_you: [
      { id: 'y1', text: 'Inactive campaigns are now skipped. Confirm the client never assigns gifts to an inactive campaign.', file: 'force-app/main/default/classes/GiftTriggerHandler.cls', lines: '17' },
      { id: 'y2', text: "A gift that already has a campaign is left alone. That's the intended fix for P3, but it changes today's behaviour." },
    ],
  },
  notes: [
    { file: 'force-app/main/default/classes/GiftTriggerHandler.cls', start_line: 9, end_line: 11, problem_label: 'P3',
      text: "Before, every gift's campaign was overwritten on insert, even when the import had already set one (P3). The guard keeps an existing campaign and skips gifts with no source, and the lookup now uses the same trimmed, lowercased key as the map below." },
    { file: 'force-app/main/default/classes/GiftTriggerHandler.cls', start_line: 17, end_line: 18, problem_label: 'P1a',
      text: "The Spring import wrote 'spring import ' with a trailing space, so the case-sensitive match found no campaign and the gifts were saved empty (P1a). Keys are now trimmed and lowercased, and only active campaigns are matched." },
  ],
});

/** The code review scenarios, each built against `now`. */
export const REVIEW_SCENARIOS = {
  'review-logic-rerun': {
    title: 'Code review: a logic re-run with two new files',
    build: (now) => reviewBase(now, {
      headline: `CODE REVIEW ${CODE}: GiftCampaignRerun AND ITS TEST, 2 NEW FILES FOR P1a`,
      files: [
        { path: 'force-app/main/default/classes/GiftCampaignRerun.cls', status: 'new', new_text: RERUN_CLS, problem_labels: ['P1a'] },
        { path: 'force-app/main/default/classes/GiftCampaignRerunTest.cls', status: 'new', new_text: RERUN_TEST, problem_labels: ['P1a'] },
      ],
      findings: {
        fixed_by_cli: [{ id: 'f1', text: 'The batch first queried every gift; it now selects only Spring imports with no campaign.' }],
        for_you: [{ id: 'y1', text: 'The batch reuses GiftTriggerHandler.assignCampaigns, so it follows the same matching rules as new gifts.' }],
      },
      notes: [
        { file: 'force-app/main/default/classes/GiftCampaignRerun.cls', start_line: 1, end_line: 1, problem_label: 'P1a', text: 'A one-off batch that re-runs the campaign assignment for the gifts the Spring import left empty.' },
        { file: 'force-app/main/default/classes/GiftCampaignRerunTest.cls', start_line: 2, end_line: 2, problem_label: 'P1a', text: 'Proves one Spring import gift gets a campaign; deleted with the batch after the run.' },
      ],
    }),
  },
  'review-code-fix': { title: 'Code review: one class changed in two places, for P1a and P3', build: codeFix },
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
