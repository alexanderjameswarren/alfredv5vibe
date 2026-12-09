// sb3_pages-h6v A1: the contract the Switchboard 3 run pages read (docs/technical-spec-sb3_pages-h6v.md part 4).
// A PROPOSAL until the design thread reconciles it with the data runs thread. Pure functions only: no React, no
// network, so the simulation, the pages and later the queue tool's checks can share the same rules.

// The extension lets the mcp Edge Function (Deno) and node load this file too: one copy of the rules (sb3 B3).
import { noteOnChange } from './codeDiff.js';

export const PAGES = ['precheck', 'dataop', 'undo', 'correction', 'check', 'delete_test_data', 'remove_temp_code'];
/** s34 (O24, spec 17.2): the page that deletes the TEST records a pre-check kept, on one sandbox only. */
export const DELETE_TEST_PAGE = 'delete_test_data';
export const DELETE_TEST_STEPS = ['find_kept_test', 'type_count', 'delete_kept_test', 'confirm_gone'];
/**
 * s40 (data runs' slice 4): the page that removes a temporary class a logic run kept, on one production org. Its name,
 * its steps and removal_of are the only places the name lives. s40b: data runs' shape, remove_temp_code, operation kind
 * remove_class, removal_of {request_id, run_tag}. The whole removal, or only the Id file when that is all that is left.
 */
export const REMOVE_CLASS_PAGE = 'remove_temp_code';
export const REMOVE_CLASS_STEPS = ['find_kept_class', 'validate_removal', 'type_count', 'remove_class', 'delete_id_file', 'confirm_gone', 'save_results'];
/** s40b: the class and its test class are gone already; only the Id file is left. */
export const REMOVE_FILE_ONLY_STEPS = ['find_kept_class', 'type_count', 'delete_id_file', 'confirm_gone', 'save_results'];
/** s40b: a search-input run has no Id file, so its kept class is removed without delete_id_file. */
const REMOVE_CLASS_ONLY_STEPS = REMOVE_CLASS_STEPS.filter((c) => c !== 'delete_id_file');
export const OPERATIONS = ['update', 'insert', 'upsert', 'delete', 'multi', 'logic', 'remove_class'];
/**
 * s51 (6.pg2c, spec 17.28.1 item 8, data runs' s48d): the restores are gone. The module refuses an undelete and a
 * delete's undo before step 1; pages refuses to queue either, and a stored one's page offers nothing.
 */
export const NO_UNDELETE = "An undelete is no longer offered: a restore is done by hand in the Salesforce Recycle Bin, and the delete's full backup is on your PC. No link was issued.";
export const NO_DELETE_UNDO = "A delete has no undo run: a restore is done by hand in the Salesforce Recycle Bin, and the delete's full backup is on your PC. No link was issued.";
export const NO_LONGER_OFFERED = 'No longer offered: the module refuses this kind of run. Nothing runs.';
/** s51c (data runs' s48h): a field edit on a delete. */
export const NO_DELETE_FIELD_EDIT = "A field edit doesn't apply to a delete: a delete changes no fields, so there is nothing to correct. No link was issued.";
/** 'undelete' or 'delete_undo' for a request of a kind the module no longer runs, else null. */
export const retiredKind = (r) => (r?.operation?.kind === 'undelete' ? 'undelete'
  : r?.page === 'undo' && r?.operation?.kind === 'delete' ? 'delete_undo' : null);
export const isRemovalPage = (r) => r?.page === REMOVE_CLASS_PAGE;
/** s40b: the removal page removes the class (and maybe the file) or only the file, by its steps. */
const removesClass = (r) => (Array.isArray(r?.steps) ? r.steps : []).some((s) => s?.code === 'remove_class');
const removesFile = (r) => (Array.isArray(r?.steps) ? r.steps : []).some((s) => s?.code === 'delete_id_file');
/** s40 (O33): a logic run's pre-check and data operation steps, in order; count_search and upload_ids by input (O38). */
export const LOGIC_PRECHECK_STEPS = ['count_filter', 'login_can_change', 'list_automation', 'save_backup', 'confirm_sandbox_code', 'run_sandbox_tests',
  'create_test', 'rehearse_operation', 'check_predicted', 'check_search_count', 'rehearse_remove', 'delete_test'];
/** 7b.1 s8 (item d): a pre-check of a run given an Id file has no search to count, so no check_search_count. */
export const logicPrecheckSteps = (input) => (input === 'ids' ? LOGIC_PRECHECK_STEPS.filter((c) => c !== 'check_search_count') : LOGIC_PRECHECK_STEPS);
const LOGIC_ONLY_STEPS = ['confirm_sandbox_code', 'run_sandbox_tests', 'check_predicted', 'check_search_count', 'rehearse_remove',
  'validate_class', 'deploy_class', 'confirm_reviewed_code', 'count_search', 'count_ids', 'upload_ids', 'remove_class', 'delete_id_file'];
/**
 * 7b.1 s8 (contract 7): a logic data operation is three requests, each its own page phase: Deploy and count (the fresh
 * checks, the class deployed and read back, the count), Start (the typed count, the Id file, the batch) and Check
 * results (the read-back, the class and the Id file removed). The phase names are the step groups. A proposal to 7b.2.
 * s40b: the Id file is a ContentVersion, which the destructive deploy can't remove, so delete_id_file is its own step.
 */
export const LOGIC_PHASES = [
  { phase: 'deploy_count', group: 'Deploy and count' },
  { phase: 'start', group: 'Start' },
  { phase: 'check_results', group: 'Check results' },
];
export function logicDataopPhases(input) {
  const ids = input === 'ids';
  return {
    deploy_count: ['still_match_backup', 'login_can_write', 'automation_unchanged', 'validate_class', 'deploy_class', 'confirm_reviewed_code', ids ? 'count_ids' : 'count_search'],
    start: ['type_count', ...(ids ? ['upload_ids'] : []), 'write'],
    check_results: ['read_back', 'remove_class', ...(ids ? ['delete_id_file'] : []), 'save_results'],
  };
}
export function logicDataopSteps(input) {
  const p = logicDataopPhases(input);
  return [...p.deploy_count, ...p.start, ...p.check_results];
}
/** 7b.1 s8: a logic data operation step's phase group ("Deploy and count", "Start", "Check results"), or null. */
export function logicPhaseGroup(code, input) {
  const p = logicDataopPhases(input);
  const hit = LOGIC_PHASES.find((x) => p[x.phase].includes(code));
  return hit ? hit.group : null;
}
/** s40b: "dataop-ids:<Class>:<run key>", the run key the logic run's tag (the removal page's removal_of.run_tag). */
export const idFileName = (r) => `dataop-ids:${r?.operation?.class?.name ?? '?'}:${(r?.page === REMOVE_CLASS_PAGE ?r?.removal_of?.run_tag : r?.run_tag) ?? '?'}`;
// 7b.1 s6 (docs/7b-run-contract.md): the limits that refuse only a malformed request, each in the queue function too.
// The 50,000-Id rule for a logic run is gone: diagnosis chooses operation.class.input.
export const SELECT_KINDS = ['soql', 'ids', 'file'];
export const WHERE_MAX = 90_000;
export const IDS_INLINE_MAX = 10_000;
export const QUERY_MAX = 20_000;
export const VALUES_FIELDS_MAX = 100;
export const PER_ROW_COLUMNS_MAX = 100;
export const BATCH_SIZE_MAX = 200;
export const WHY_MAX = 300;
export const SETUP_STEPS_MAX = 10;
export const WRITES_MAX = 20;
export const WRITE_FIELDS_MAX = 100;
export const WRITE_OPERATIONS = ['insert', 'update', 'delete'];
/** A Salesforce Id, 15 or 18 characters. */
export const SF_ID = /^[a-zA-Z0-9]{15}([a-zA-Z0-9]{3})?$/;
const API_NAME = /^[A-Za-z][A-Za-z0-9_]{0,79}$/;
export const isLogic = (r) => r?.operation?.kind === 'logic';
export const ORG_TYPES = ['production', 'sandbox'];
// 2.rp1 s27: fail, a phase whose run finished FAIL (a pre-check stopped at the rehearsal), worded as runEnd words it.
export const PHASE_STATES = ['passed', 'waiting', 'not_started', 'interrupted', 'fail'];
export const UNDO_LEVELS = ['standard', 'backup_only', 'none'];
export const CHECK_VALID_MS = 24 * 60 * 60 * 1000;
/** Today's chat lines cap a reason at 200 characters (the extension's POST_LINE); so do these. */
export const LINE_TEXT_MAX = 200;
/** The code review text box; the full text is kept on the review, the chat line carries the first 200. */
export const REVIEW_TEXT_MAX = 1000;

/** The agreed group headers, in order, per page. */
export const GROUPS = {
  precheck: ['Production pre-check', 'Sandbox rehearsal'],
  correction: ['Production pre-check', 'Sandbox rehearsal'],
  dataop: ['Before the write', 'Write', 'After the write'],
  undo: ['Before the write', 'Write', 'After the write'],
  check: ['What happened'],
  delete_test_data: ['Sandbox clean-up'],
  [REMOVE_CLASS_PAGE]: ['Production removal'],
};
export const STOPS_AT_FIRST_FAILURE = 'The run stops at the first step that fails.';

/**
 * Which checks each kind of correction runs again (the doc's table). 'new_request' means the edit is refused: it
 * needs a new request through diagnosis. An empty list means nothing runs, so the edit has no page of its own and the
 * next page carries the "Changed since you last approved" block.
 */
export const EDIT_RERUNS = {
  wording: [],
  allows: [],
  value: ['rehearsal'],
  file: ['rehearsal'],
  // Alex (s7, s8b): a different field means a different backup, and so a new sample record, too.
  field: ['rehearsal', 'login', 'backup', 'sample'],
  records: ['count', 'backup', 'sample'],
  // 7b.1 s6 (contract 1): a change to the WHERE reruns the pre-check in full.
  records_filter: ['count', 'login', 'automation', 'backup', 'sample', 'rehearsal'],
  // 7b.1 s6: the rehearsal's set-up, TEST records and expect (rehearsal), which reruns the rehearsal.
  sandbox_filter: ['rehearsal'],
  code: ['rehearsal', 'code_review'],
  object: 'new_request',
  operation: 'new_request',
};

/**
 * The step codes behind each check name in EDIT_RERUNS; evidence uses the same check names. The code review has no
 * step on a run page: it is its own page.
 */
export const CHECK_STEPS = {
  count: ['count_listed', 'count_filter'],
  backup: ['save_backup'],
  sample: ['save_backup'],
  login: ['login_can_change'],
  automation: ['list_automation'],
  rehearsal: ['create_test', 'rehearse_operation', 'rehearse_undo', 'delete_test'],
  code_review: [],
  // s40 (O39): a logic run's sandbox tests, with the sandbox's code they ran on.
  tests: ['confirm_sandbox_code', 'run_sandbox_tests'],
};
/** s40 (O33): a logic run's rehearsal is its pre-check from create_test on; it has no rehearse_undo. 7b.1 s8: by input. */
const logicRehearsal = (r) => { const s = logicPrecheckSteps(classOf(r).input); return s.slice(s.indexOf('create_test')); };
/**
 * s40 (O37): what a logic run's correction runs again, by edit kind. A code edit reruns the rehearsal and the code
 * review, and the sandbox tests, since they ran on the old commit (validate_class compares their count). The edits a
 * logic run can't have are refused (logicEditProblem).
 */
const LOGIC_EDIT_RERUNS = { code: ['tests', 'rehearsal', 'code_review'] };
const LOGIC_EDIT_REFUSED = ['value', 'file', 'records', 'field'];
/** The step codes a correction of `kind` runs again on this request. */
const correctionCodes = (r, kind) => {
  const reruns = (isLogic(r) && LOGIC_EDIT_RERUNS[kind]) || EDIT_RERUNS[kind];
  if (!Array.isArray(reruns)) return [];
  const out = [...new Set(reruns.flatMap((c) => (isLogic(r) && c === 'rehearsal' ? logicRehearsal(r) : CHECK_STEPS[c] ?? [])))];
  // A logic run's count step is count_filter even when it selects by ids (7b.2 to revisit). s48d: a delete rehearses no restore.
  const kept = isLogic(r) ? out.filter((c) => c !== 'count_listed')
    : r?.operation?.kind === 'delete' ? deleteCodes(r, reruns, out) : out;
  // s50 (spec 17.28.3): in the module's order, as its pre-check runs them.
  const order = isLogic(r) ? LOGIC_PRECHECK_STEPS : PRECHECK_ORDER[r?.operation?.kind] ?? PRECHECK_ORDER.default;
  const at = (c) => { const i = order.indexOf(isLogic(r) ? c : orderSlot(c)); return i < 0 ? order.length : i; };
  return [...kept].sort((a, b) => at(a) - at(b));
};
/**
 * s38 (O25): the steps only a delete's pre-check lists (the data runs thread's codes). A delete checks
 * login_can_delete in place of login_can_change.
 */
export const DELETE_PRECHECK_STEPS = ['count_children', 'check_blanked_links', 'check_blocking_links', 'login_can_delete'];
/** s38: the check each of those codes reruns with, for a correction (count, or login). */
const KIND_STEP_CHECKS = {
  count_children: 'count', check_blanked_links: 'count', check_blocking_links: 'count', login_can_delete: 'login',
};
/**
 * s51b (data runs' correction.mjs and s48f2): a delete's correction, as the module runs it. Its count is the
 * selection's one (count_listed for a list, count_filter for a filter; both when the request isn't known), with its
 * three knock-on counts after save_backup; no rehearse_undo; keep_test where it keeps its TEST records. records:
 * count, save_backup, then the three; records_filter: those, then the rehearsal. (s51c: a field edit on a delete is
 * refused outright by requestProblems, NO_DELETE_FIELD_EDIT, 17.31.5.)
 */
function deleteCodes(r, reruns, codes) {
  const sk = r?.selected_by?.kind;
  const drop = sk === 'soql' ? 'count_listed' : sk === 'ids' || sk === 'file' ? 'count_filter' : null;
  // 7b.1 s6: a full rerun (records_filter) checks a delete's login as login_can_delete.
  const out = codes.filter((c) => c !== 'rehearse_undo' && c !== drop)
    .map((c) => (c === 'delete_test' && keepsTestRecords(r) ? 'keep_test' : c === 'login_can_change' ? 'login_can_delete' : c));
  // Only the three knock-on counts (s48f2), with the count check; the login stays as the module lists it.
  const extra = Object.entries(KIND_STEP_CHECKS).filter(([code, check]) => check === 'count' && reruns.includes(check) && !out.includes(code)).map(([code]) => code);
  return [...out, ...extra];
}
/** The steps a correction runs again, as codes, for its "This run will:"; s40: a logic request's (`r`) its own. */
export const rerunSteps = (editKind, r) => correctionCodes(r, editKind);

const n = (v) => (typeof v === 'number' ? v.toLocaleString('en-US') : '?');
const plural = (v, one, many = `${one}s`) => (v === 1 ? one : many);
const recs = (v) => `${n(v)} ${plural(v, 'record')}`;
/** "A, B and C". */
const andList = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
/** s43b: a multi step's object by the same rule, from its plural label: "Gifts (Gift__c)", or the API name alone. */
const stepObjectName = (s) => (typeof s?.label_plural === 'string' && s.label_plural.trim() && s.label_plural.trim() !== s.object
  ? `${s.label_plural.trim()} (${s.object ?? '?'})` : s?.object ?? '?');
/** A step's or operation's object as people say it, plural ("Accounts"); the API name when there is none. */
const pluralLabel = (o) => o?.label_plural ?? o?.object ?? '?';
/**
 * s39 (O6, data runs' chain.mjs LINK): a reference column "<Field>@<step>", the field a later step's rows fill from an
 * earlier step's new Ids, that step by its number (1-based).
 */
export const REF_COLUMN = /^([A-Za-z][A-Za-z0-9_]*)@([1-9][0-9]?)$/;
/** s40 (O31): a logic run's fields as people read them ("Stage__c and Amount__c"), its class, its removal test. */
// 7b.1 s6: a logic run's fields are every field operation.writes names; an update's, its values' fields.
const writeFields = (op) => [...new Set((Array.isArray(op?.writes) ? op.writes : []).flatMap((w) => (Array.isArray(w?.fields) ? w.fields : [])))];
const valueFields = (op) => {
  const v = isPlain(op?.values) ? op.values : {};
  if (isPlain(v.one?.fields)) return Object.keys(v.one.fields);
  return Array.isArray(v.per_row?.columns) ? v.per_row.columns.slice(1) : [];
};
const fieldWords = (op) => (writeFields(op).length ? andList(writeFields(op)) : '?');
/** 7b.1 s8 (item a): one declared write in words: "sets X and Y on A records", "creates B records (setting Z)". */
const writeWords = (w, main) => {
  const f = Array.isArray(w.fields) && w.fields.length ? andList(w.fields) : '?';
  const them = w.object === main ? 'them' : `${w.object ?? '?'} records`;
  if (w.operation === 'insert') return `creates ${w.object ?? '?'} records (setting ${f})`;
  if (w.operation === 'delete') return `deletes ${them}`;
  return `sets ${f} on ${them}`;
};
const classOf = (r) => (isPlain(r?.operation?.class) ? r.operation.class : {});
const className = (r) => classOf(r).name ?? '?';
const removalTest = (r) => r?.temp_code?.removal_test ?? '?';
const shortCommit = (c) => (typeof c === 'string' ? c.slice(0, 7) : '?');
/**
 * Every step code, the group and org it belongs to. s50 (6.pg2b, spec 17.28.1 item 2): the step's words and heading
 * are the module's, from request.manifest.steps; pages words no step. The group and org stay here for requestProblems'
 * checks of which page a code belongs on, and for the org pill (orgWord). Each step's org is 'production' for the
 * target and 'sandbox' for the rehearsal, as the module labels them; orgWord maps the target's to its org_type.
 */
export const STEPS = {
  // Pre-check page: the target's reads, then the sandbox rehearsal.
  count_listed: { group: 'Production pre-check', org: 'production' },
  count_filter: { group: 'Production pre-check', org: 'production' },
  login_can_change: { group: 'Production pre-check', org: 'production' },
  // s38 (O25): a delete's pre-check (the data runs thread's codes).
  count_children: { group: 'Production pre-check', org: 'production' },
  check_blanked_links: { group: 'Production pre-check', org: 'production' },
  check_blocking_links: { group: 'Production pre-check', org: 'production' },
  login_can_delete: { group: 'Production pre-check', org: 'production' },
  list_automation: { group: 'Production pre-check', org: 'production' },
  save_backup: { group: 'Production pre-check', org: 'production' },
  create_test: { group: 'Sandbox rehearsal', org: 'sandbox' },
  rehearse_operation: { group: 'Sandbox rehearsal', org: 'sandbox' },
  rehearse_undo: { group: 'Sandbox rehearsal', org: 'sandbox' },
  delete_test: { group: 'Sandbox rehearsal', org: 'sandbox' },
  // s34 (O18): in place of delete_test when the request keeps them.
  keep_test: { group: 'Sandbox rehearsal', org: 'sandbox' },
  // s40 (O33, O34, O39): a logic run's own pre-check steps, on the sandbox.
  confirm_sandbox_code: { group: 'Sandbox rehearsal', org: 'sandbox' },
  run_sandbox_tests: { group: 'Sandbox rehearsal', org: 'sandbox' },
  check_predicted: { group: 'Sandbox rehearsal', org: 'sandbox' },
  check_search_count: { group: 'Sandbox rehearsal', org: 'sandbox' },
  rehearse_remove: { group: 'Sandbox rehearsal', org: 'sandbox' },
  // Data operation and undo pages.
  still_match_backup: { group: 'Before the write', org: 'production' },
  login_can_write: { group: 'Before the write', org: 'production' },
  automation_unchanged: { group: 'Before the write', org: 'production' },
  skip_edited: { group: 'Before the write', org: 'production' },
  validate_class: { group: 'Before the write', org: 'production' },
  deploy_class: { group: 'Before the write', org: 'production' },
  confirm_reviewed_code: { group: 'Before the write', org: 'production' },
  type_count: { group: 'Write', org: 'production' },
  count_search: { group: 'Before the write', org: 'production' },
  // 7b.1 s8: Deploy and count's count of a run given an Id file: how many of its Ids the selection still finds.
  count_ids: { group: 'Before the write', org: 'production' },
  upload_ids: { group: 'Write', org: 'production' },
  write: { group: 'Write', org: 'production' },
  write_step: { group: 'Write', org: 'production' },
  read_back: { group: 'After the write', org: 'production' },
  remove_class: { group: 'After the write', org: 'production' },
  delete_id_file: { group: 'After the write', org: 'production' },
  save_results: { group: 'After the write', org: 'production' },
  // Check what happened page, read only.
  job_state: { group: 'What happened', org: 'production' },
  compare_records: { group: 'What happened', org: 'production' },
  find_temp_code: { group: 'What happened', org: 'production' },
  // s34 (O24): the delete page, sandbox only. Its type_count is in PAGE_STEPS.
  find_kept_test: { group: 'Sandbox clean-up', org: 'sandbox' },
  delete_kept_test: { group: 'Sandbox clean-up', org: 'sandbox' },
  confirm_gone: { group: 'Sandbox clean-up', org: 'sandbox' },
};

/** s34: a step code whose group and org differ on one page (the delete page's type_count is the sandbox's). */
const PAGE_STEPS = {
  delete_test_data: { type_count: { group: 'Sandbox clean-up', org: 'sandbox' } },
  // s40b: the removal page, production only.
  [REMOVE_CLASS_PAGE]: Object.fromEntries(REMOVE_CLASS_STEPS.map((code) => [code, { group: 'Production removal', org: 'production' }])),
};
/**
 * s48d (data runs): codes the module no longer runs. An undelete's three pre-check reads went with the restores; a
 * delete's rehearsal no longer rehearses a restore (rehearse_undo). A request listing one is refused.
 */
export const DROPPED_STEPS = ['check_in_bin', 'check_parents_exist', 'check_unique_unused'];
/** A step code's definition on a page: the page's own where it has one, else the shared one. */
export const stepDef = (code, page) => PAGE_STEPS[page]?.[code] ?? STEPS[code];

/** "What changes", built from the request's operation, never typed. */
/** s42b: an object as an approval page names it: "Pledge (Pledge__c)" with its label, "Pledge__c" without one. */
export function objectName(o) {
  const api = typeof o?.object === 'string' && o.object.trim() ? o.object : '?';
  const label = typeof o?.object_label === 'string' && o.object_label.trim() ? o.object_label.trim() : null;
  // s43b: a label that is the API name says it once.
  return label && label !== api ? `${label} (${api})` : api;
}

export function whatChanges(r) {
  const o = r?.operation ?? {};
  const c = r?.counts ?? {};
  // s42b (the hub's rule): the label with the API name once in brackets, "Pledge (Pledge__c)", since two objects can
  // share a label; the API name alone without a label.
  const obj = objectName(o);
  // s51: an undelete and a delete's undo are no longer run.
  if (retiredKind(r)) return NO_LONGER_OFFERED;
  // The undo page changes the records back, whatever the original operation did.
  if (r?.page === 'undo') {
    const up = c.undo_up_to ?? c.expected;
    const run = r.undo_of?.run_tag ?? '?';
    // s39 (data runs' w24): worded by the kind of run it undoes. A multi has no undo page (requestProblems).
    switch (o.kind) {
      case 'insert': return `Deletes up to ${recs(up)} of ${obj} that run ${run} created, by the Ids it saved.`;
      // 7b.1 s8 (contract 8): the latest backup, a resend's fresh one when it took one (contract 6).
      case 'upsert': return `Puts back up to ${n(c.update)} updated ${obj} ${plural(c.update, 'record')} from the latest backup of run ${run}, and deletes up to ${n(c.create)} it created.`;
      case 'multi': return `Nothing: a run across several objects has no undo page. ${MULTI_UNDO}`;
      default: return `Puts back up to ${recs(up)} of ${obj} from the latest backup of run ${run}.`;
    }
  }
  if (r?.page === 'check') return 'Nothing: this page only reads.';
  if (r?.page === DELETE_TEST_PAGE) {
    const objs = deleteObjectsView(r);
    // One object as the operation's own keeps its label; otherwise the objects by_object names, children first.
    const of = objs && !(objs.length === 1 && objs[0].object === r.operation?.object) ? andList(objs.map((x) => x.object)) : obj;
    // 2.rp1 s28: kept on purpose, or left after the stop; a mix names each object.
    const w = deleteLeftWording(r);
    return `Deletes up to ${n(c.expected)} TEST ${plural(c.expected, 'record')} of ${of} that pre-check run ${r.test_data_of?.run_tag ?? '?'} ${w?.word ?? 'kept'} in ${targetOrg(r)?.alias ?? '?'}${w?.parts ? `: ${w.parts}` : ''}.`;
  }
  if (r?.page === REMOVE_CLASS_PAGE) return `${removalWords(r)} from ${targetOrg(r)?.alias ?? '?'}, which logic run ${r.removal_of?.run_tag ?? '?'} left. No record changes.`;
  switch (o.kind) {
    // 7b.1 s6: by operation.values; s7: null is "blank".
    case 'update': {
      const one = o.values?.one?.fields;
      if (isPlain(one) && Object.keys(one).length) {
        return `Sets ${andList(Object.entries(one).map(([f, v]) => `${f} to ${valueWords(v)}`))} on ${recs(c.expected)} of ${obj}.`;
      }
      if (valueFields(o).length) return `Sets ${andList(valueFields(o))} from ${o.values.per_row.file ?? '?'}, row by row, on ${recs(c.expected)} of ${obj}.`;
      return `Sets ? on ${recs(c.expected)} of ${obj}.`;
    }
    case 'insert': return `Creates ${recs(c.expected)} of ${obj} from ${o.file ?? '?'}.`;
    case 'upsert': return `Updates ${n(c.update)} and creates ${recs(c.create)} of ${obj}, matched by ${o.external_id ?? '?'}.`;
    case 'delete': return `Deletes ${recs(c.expected)} of ${obj} to the recycle bin.`;
    // s40 (O31). 7b.1 s8 (item a): each write by its own object and operation, as operation.writes declares it.
    case 'logic': {
      const ws = Array.isArray(o.writes) ? o.writes.filter(isPlain) : [];
      if (!ws.length) return `Sets ${fieldWords(o)} on up to ${recs(c.expected)} of ${obj} by the reviewed class ${className(r)}.`;
      return `On up to ${recs(c.expected)} of ${obj}, the reviewed class ${className(r)} ${andList(ws.map((w) => writeWords(w, o.object)))}.`;
    }
    case 'multi': {
      const steps = Array.isArray(o.steps) ? o.steps : [];
      // s42b (cold review): the hub's rule here too, by each step's plural label: "Gifts (Gift__c)".
      return `Runs ${steps.length} ${plural(steps.length, 'step')} across ${andList([...new Set(steps.map(stepObjectName))]) || '?'}: ${recs(c.total)} in all.`;
    }
    default: return '?';
  }
}

/** s40b: what the removal page removes: the class and its test class, with or without the Id file, or only the file. */
function removalWords(r) {
  if (!removesClass(r)) return `Deletes the Id file ${idFileName(r)}`;
  return `Removes the temporary class ${className(r)} and its test class ${classOf(r).test_class ?? '?'}${removesFile(r) ? `, and deletes the Id file ${idFileName(r)},` : ''}`;
}

/** The target and rehearsal orgs. */
export const targetOrg = (r) => (r?.orgs ?? []).find((o) => o.role === 'target') ?? null;
export const rehearsalOrg = (r) => (r?.orgs ?? []).find((o) => o.role === 'rehearsal') ?? null;
/**
 * s50 (spec 17.28.1 item 6): "production" only from the target's org_type. targetWord is the target's type; orgWord
 * maps a step's or a check's 'production' (the module's label for the target) to it. A rehearsal step stays sandbox.
 */
export const targetWord = (r) => (targetOrg(r)?.org_type === 'sandbox' ? 'sandbox' : 'production');
export const orgWord = (org, r) => (org === 'production' ? targetWord(r) : org);
// A correction touches only the orgs its rerun steps run on (a sandbox filter edit never reads production).
// s50b: a data operation, undo or check names the rehearsal sandbox for its rerun, but runs on its target only.
const touches = (r, type) => (r?.page === 'correction'
  ? (r.steps ?? []).some((s) => orgWord(stepDef(s?.code, r.page)?.org, r) === type)
  : ['dataop', 'undo', 'check'].includes(r?.page) ? targetOrg(r)?.org_type === type
    : (r?.orgs ?? []).some((o) => o.org_type === type));

/** The total a write page shows (the count sentence and detail): undo_up_to or expected on an undo, else total or expected. */
export function shownTotal(r) {
  const c = r?.counts ?? {};
  return r?.page === 'undo' ? c.undo_up_to ?? c.expected : c.total ?? c.expected;
}

/** The large count sentence: only on pages that write (data operation, undo). Null elsewhere. */
export function countSentence(r) {
  // s34 (O24): the terminal asks for the number it finds, so the delete page promises only "up to".
  if (r?.page === DELETE_TEST_PAGE) {
    const e = r.counts?.expected;
    const objs = deleteObjectsView(r);
    // 2.rp1 s27: several objects, each with its count, children first; one object keeps the label form.
    const w = deleteLeftWording(r);
    // 2.rp1 s28: kept on purpose, or left after the stop, after the objects; a mix names each object.
    const of = objs?.length > 1 ? ` (${w?.parts ?? objs.map((x) => `${n(x.count)} of ${x.object}`).join(', then ')})`
      : ` of ${objs && objs[0].object !== r.operation?.object ? objs[0].object : objectName(r.operation)}${w?.parts ? `, ${w.parts},` : ''}`;
    return `This deletes up to ${n(e)} TEST ${plural(e, 'record')}${of}${w && !w.parts ? ` ${w.word}` : ''} in ${targetOrg(r)?.alias ?? '?'}.`;
  }
  if (r?.page === REMOVE_CLASS_PAGE) return `This removes temporary code from ${targetOrg(r)?.alias ?? '?'}. No record changes.`;
  if (!r || !['dataop', 'undo'].includes(r.page)) return null;
  const t = targetOrg(r);
  const live = t?.org_type === 'sandbox' ? 'sandbox' : 'live';
  const c = r.counts ?? {};
  const total = r.page === 'undo' ? c.undo_up_to ?? c.expected : c.total ?? c.expected;
  // s43b (the hub's rule): "Gift (Gift__c)", the API name alone without a label. Several objects: each, by plural label.
  const obj = r.operation?.kind === 'multi'
    ? andList([...new Set((r.operation.steps ?? []).map(stepObjectName))])
    : objectName(r.operation);
  return `This changes ${r.page === 'undo' ? 'up to ' : ''}${n(total)} ${live} ${plural(total, 'record')} of ${obj} in ${t?.alias ?? '?'}.`;
}

/** The banners' second lines: { production, sandbox }, each a sentence or null when the page doesn't touch it. */
export function bannerLines(r) {
  const t = targetOrg(r);
  const writes = ['dataop', 'undo'].includes(r?.page);
  const c = r?.counts ?? {};
  const total = r?.page === 'undo' ? c.undo_up_to ?? c.expected : c.total ?? c.expected;
  // s34 (O24): the delete page has the sandbox banner only.
  if (r?.page === DELETE_TEST_PAGE) {
    return { production: null, sandbox: `This deletes up to ${n(c.expected)} TEST ${plural(c.expected, 'record')}. Nothing else changes.` };
  }
  if (r?.page === REMOVE_CLASS_PAGE) return { production: 'This removes temporary code. No record changes.', sandbox: null };
  return {
    production: touches(r, 'production')
      ? (writes && t?.org_type === 'production' ? `This changes ${r.page === 'undo' ? 'up to ' : ''}${recs(total).replace('record', 'live record')}.` : 'Read only, nothing changes.')
      : null,
    sandbox: touches(r, 'sandbox')
      ? (writes && t?.org_type === 'sandbox' ? `This changes ${r.page === 'undo' ? 'up to ' : ''}${recs(total)}.`
        : keepsTestRecords(r) ? 'TEST records are created and changed, and kept for later. Nothing else changes.'
          : 'TEST records are created, changed and deleted. Nothing else changes.')
      : null,
  };
}

/** The Approve button's label. */
export function approveLabel(r) {
  if (r?.page === 'undo') return `Approve this UNDO on ${targetWord(r).toUpperCase()}`;
  if (r?.page === 'check') return `Check what happened on ${targetWord(r).toUpperCase()}`;
  if (r?.page === DELETE_TEST_PAGE) return 'Delete the TEST records in SANDBOX';
  if (r?.page === REMOVE_CLASS_PAGE) return 'Remove the temporary code from PRODUCTION';
  const p = touches(r, 'production');
  const s = touches(r, 'sandbox');
  if (p && s) return 'Approve this run on PRODUCTION and SANDBOX';
  return s ? 'Approve this run on SANDBOX' : 'Approve this run on PRODUCTION';
}

export const MULTI_UNDO = "Undo: backup only. The Ids of everything created are saved on your PC. Undoing across several objects isn't in this version.";
export const DELETE_RESTORE = 'Restore: A rare restore is done by Alex by hand in the Salesforce Recycle Bin; a delete still saves its full backup to his PC.';
const UNDO_WORDS ={ standard: 'standard', backup_only: 'backup only', none: 'none' };
/**
 * The undo line: level, mechanics and deadline only. An undo page has no undo, and says a further change is a new
 * request through diagnosis.
 */
export function undoLine(r) {
  if (r?.page === 'undo') return 'Undo: none. An undo has no undo. A further change is a new request through diagnosis.';
  if (r?.page === 'check') return null;
  if (r?.page === DELETE_TEST_PAGE) return 'Undo: none. Deleted TEST records are not restored; the rehearsal made them.';
  if (r?.page === REMOVE_CLASS_PAGE) return 'Undo: none. The code was temporary; putting it back is a new request with its own code review.';
  // Across several objects the undo is always backup only, whatever the request says.
  if (r?.operation?.kind === 'multi') return MULTI_UNDO;
  // s48d (data runs' words, spec 17.29.7 item 4): a delete has no undo run; a restore is by hand.
  if (r?.operation?.kind === 'delete') return DELETE_RESTORE;
  const u = r?.undo;
  if (!u || !UNDO_LEVELS.includes(u.level)) return null;
  const parts = [`Undo: ${UNDO_WORDS[u.level]}.`];
  if (typeof u.mechanics === 'string' && u.mechanics.trim()) parts.push(u.mechanics.trim());
  if (typeof u.deadline === 'string' && u.deadline.trim()) parts.push(`Until ${u.deadline.trim()}.`);
  return parts.join(' ');
}

/** "Client · org (type)" under the phase header: the target first, then the rehearsal sandbox. */
export function clientOrgLine(r) {
  const orgs = [targetOrg(r), rehearsalOrg(r)].filter(Boolean).map((o) => `${o.alias} (${o.org_type})`);
  return [r?.client, ...orgs].filter(Boolean).join(' · ');
}

const PHASE_WORDS = { passed: 'passed', waiting: 'waiting', not_started: 'not started', interrupted: 'interrupted', fail: 'finished: FAIL' };
export const phaseWord = (state) => PHASE_WORDS[state] ?? 'not started';

/** "After you approve", one statement per line. The 15-minute pickup is plumbing's; the page only says it. */
export function afterApproveLines(r) {
  const lines = ['The desktop helper must pick the run up within 15 minutes; if it doesn\'t, the page says "Not started. Nothing ran." and offers "Try again: resend this run".'];
  if (r?.page === 'precheck' || r?.page === 'correction') {
    // A correction reruns only some checks: say only what its steps do.
    const codes = new Set((r.steps ?? []).map((s) => s?.code));
    // s50: the target's reads are worded by its org_type (a sandbox target's pre-check never says production).
    const tw = targetWord(r);
    const prod = [...codes].some((c) => stepDef(c, r.page)?.org === 'production');
    const sandbox = [...codes].some((c) => stepDef(c, r.page)?.org === 'sandbox');
    lines.push(prod && sandbox
      ? `A terminal window on your desktop runs the ${tw} pre-check first, read only, then the sandbox rehearsal.`
      : prod ? `A terminal window on your desktop runs the ${tw} checks, read only.` : 'A terminal window on your desktop runs the sandbox rehearsal.');
    lines.push(tw === 'production' ? 'Nothing in production changes.' : `Nothing in ${targetOrg(r)?.alias ?? 'the target sandbox'} changes.`);
    lines.push(codes.has('save_backup')
      ? 'Back to Alfred: the counts, pass or fail for each step, and one sample record, held for at most 24 hours. The backup stays on your PC.'
      : 'Back to Alfred: pass or fail for each step.');
  } else if (r?.page === 'dataop' && r.resend_shown) {
    // s18d: a resend link (resendShown). The module refuses a sent count that isn't the stop's fresh count before any
    // org, then its type_count asks for that same count in the terminal (switchboard sb/lib/sfrun.mjs, write.mjs).
    lines.push(`A terminal window on your desktop runs the checks before the write again, then asks you to type the count you typed here, ${n(r.counts?.total ?? r.counts?.expected)}. Anything else stops it with nothing changed.`);
    lines.push('Back to Alfred: the counts and pass or fail for each step. The run\'s results are saved on your PC and in Alfred.');
  } else if (r?.page === 'dataop' || r?.page === 'undo') {
    lines.push(r.page === 'undo'
      ? 'A terminal window on your desktop runs the checks before the write, lists any records skipped, then asks you to type the exact count left. Anything else stops it with nothing changed.'
      // s40: a logic run's class is in production before the count, so a wrong count stops it before any record changes.
      // s8b (contract 7): a logic run is three requests, each by its own button; the count is typed at Start.
      : isLogic(r) ? `Three requests, each by its own button. Deploy and count first: a terminal window on your desktop runs the checks before the write, deploys the reviewed class, checks it against the reviewed commit and counts the records; nothing is written. Then Start: you type the count, ${n(r.counts?.total ?? r.counts?.expected)}, and the batch job starts; anything else stops it before any record changes. Then Check results, once the batch job's email arrives.`
      : `A terminal window on your desktop runs the checks before the write, then asks you to type the count, ${n(r.counts?.total ?? r.counts?.expected)}. Anything else stops it with nothing changed.`);
    lines.push('Back to Alfred: the counts and pass or fail for each step. The run\'s results are saved on your PC and in Alfred.');
  } else if (r?.page === 'check') {
    lines.push('A terminal window on your desktop reads, and changes nothing.');
    lines.push('Back to Alfred: the job state and three counts: records at the goal, at the backup, and neither.');
  } else if (r?.page === DELETE_TEST_PAGE) {
    lines.push(`A terminal window on your desktop confirms ${targetOrg(r)?.alias ?? '?'} is a sandbox, finds the kept TEST records by the Ids saved on your PC, lists any already gone, then asks you to type the number it finds. Anything else stops it with nothing deleted.`);
    lines.push('Back to Alfred: the counts and pass or fail for each step. Nothing in production is touched.');
  } else if (r?.page === REMOVE_CLASS_PAGE) {
    lines.push(removesClass(r)
      ? `A terminal window on your desktop finds what is left in production, validates removing it, check-only, with ${removalTest(r)}, asks you to type the number of components it found, then quick-deploys exactly what was validated${removesFile(r) ? ' and deletes the Id file' : ''}. If the validation fails or the number is wrong, nothing is removed.`
      : 'A terminal window on your desktop finds the Id file, asks you to type the number of components it found, then deletes the file. Anything else stops it with nothing deleted.');
    lines.push('Back to Alfred: pass or fail for each step, what was removed, and whether the Id file was deleted.');
  }
  return lines;
}

/** The Problem box's Count: the total, with an upsert's split or a multi-object run's steps. */
export function countDetail(r) {
  const c = r?.counts ?? {};
  const total = r?.page === 'undo' ? c.undo_up_to ?? c.expected : c.total ?? c.expected;
  if (r?.page === 'undo') return `Up to ${n(total)}`;
  if (r?.page === DELETE_TEST_PAGE) return `Up to ${n(c.expected)}`;
  if (r?.page === REMOVE_CLASS_PAGE) return 'None: no record changes';
  if (r?.operation?.kind === 'upsert') return `${n(total)}: ${n(c.update)} to update, ${n(c.create)} to create`;
  if (r?.operation?.kind === 'multi') {
    return `${n(total)} in all: ${(r.operation.steps ?? []).map((s) => `${n(s.count)} ${pluralLabel(s)}`).join(', ')}`;
  }
  return n(total);
}

/** A delete's knock-on counts, read by the pre-check: children deleted with it, links blanked, links blocking. */
export function knockOnLines(r) {
  // s50 (spec 17.28.1 item 4): a data operation's counts come from manifest.counts only, in its reads-and-writes section.
  if (r?.operation?.kind !== 'delete' || r?.page === 'dataop') return [];
  const c = r.counts ?? {};
  return [
    typeof c.children === 'number' && `${recs(c.children)} deleted with ${plural(c.expected, 'its parent', 'their parents')}`,
    typeof c.links_blanked === 'number' && `${n(c.links_blanked)} ${plural(c.links_blanked, 'link')} on other records blanked`,
    typeof c.links_blocking === 'number' && `${n(c.links_blocking)} ${plural(c.links_blocking, 'link')} blocking the delete`,
  ].filter(Boolean);
}

/** "Selected by": diagnosis's words, except a stopped run's undo, which selects only what that run changed (built). */
export function selectedByText(r) {
  if (r?.page === 'undo' && r.undo_of?.stopped) return `The ${recs(r.undo_of.changed ?? r.counts?.undo_up_to)} the stopped run changed.`;
  if (r?.page === DELETE_TEST_PAGE) {
    // 2.rp1 s28: kept on purpose, or left after the stop; a mix names each object.
    const w = deleteLeftWording(r);
    return `The TEST records pre-check run ${r.test_data_of?.run_tag ?? '?'} ${w?.word ?? 'kept'}${w?.parts ? ` (${w.parts})` : ''}, by the Ids saved on your PC.`;
  }
  if (r?.page === REMOVE_CLASS_PAGE) {
    const what = removesClass(r) ? `${className(r)} and its test class${removesFile(r) ? ', and the Id file' : ''}` : 'only its Id file';
    return `What logic run ${r.removal_of?.run_tag ?? '?'} left in production: ${what}.`;
  }
  // s37 (O29): a file selection in plain words, never as a records query.
  if (r?.selected_by?.kind === 'file') {
    const t = r.selected_by.text ?? '';
    // s37b (O30): a multi names each step's file.
    if (r.operation?.kind === 'multi') {
      const fs = (Array.isArray(r.operation.steps) ? r.operation.steps : []).map((s) => s?.file).filter(text);
      if (fs.length > 1) return `${t} The rows come from ${fs.slice(0, -1).join(', ')} and ${fs.at(-1)}, files of rows on your PC, not from a query of records.`.trim();
      if (fs.length === 1) return `${t} The rows come from ${fs[0]}, a file of rows on your PC, not from a query of records.`.trim();
    }
    // s50 (spec 17.28.1 item 7): the full path, from the module's manifest, when it is valid.
    // s54: the row's own manifest (a rerun row's is its rerun_manifest).
    const full = goodManifest(r)?.pc.file_of_rows ?? null;
    const f = r.operation?.kind === 'multi' ? null : full ?? r.operation?.file;
    return `${t} The rows come from ${f ? `${f}, ` : ''}a file of rows on your PC, not from a query of records.`.trim();
  }
  return r?.selected_by?.text ?? '';
}

/** The undo page: which run it undoes, and after a stopped run, only what that run changed. */
export function undoScopeLine(r) {
  if (r?.page !== 'undo') return null;
  const u = r.undo_of ?? {};
  const c = r.counts ?? {};
  const skips = 'Records edited since the run are skipped and listed with who changed them and when.';
  // 7b.1 s7 (contract 8): the data operation request it undoes, by its id.
  const req = typeof u.request_id === 'string' ? `request ${u.request_id}, ` : '';
  if (u.stopped) {
    return `Run ${u.run_tag ?? '?'} (${req}stopped before it finished), so this undo covers only the ${recs(u.changed ?? c.undo_up_to)} it changed. ${skips}`;
  }
  return `Undoes ${req}run ${u.run_tag ?? '?'}: up to ${recs(c.undo_up_to ?? c.expected)}. ${skips}`;
}

/**
 * s51 (6.pg2c): why a stored request's page offers nothing at all, or null. Only an undelete or a delete's undo, which
 * the module no longer runs; with no delete undo there is no undo deadline either. An undo never expires (Alex, s6).
 */
export const notOfferedReason = (r) => (retiredKind(r) ? NO_LONGER_OFFERED : null);

/** The 24-hour expiry, for every page but the undo page, which has none. */
export const pageExpired = (r, now = Date.now()) => r?.page !== 'undo' && checksExpired(r?.evidence, now);

/** The helper must pick an approved run up within this; plumbing's pickup refuses anything older. */
export const PICKUP_MS = 15 * 60 * 1000;
/**
 * "Not started. Nothing ran.": plumbing marks failure_reason 'expired_not_picked_up' (spec 4.5); until it does, the
 * page works it out at load from the stored times: consumed, never picked up, approved over 15 minutes ago.
 */
export function notStarted(run, now = Date.now()) {
  if (!run) return false;
  if (run.failure_reason === 'expired_not_picked_up') return true;
  const t = Date.parse(run.consumed_at ?? '');
  return !Number.isNaN(t) && !run.picked_up_at && !run.finished_at && now - t > PICKUP_MS;
}

const FAILURE_WORDS = { stopped: 'The run stopped partway.' };
/**
 * s21b: how a finished run ended, from the preview's run (status, ok, pass, summary, failure_reason; spec 14.8), or
 * null while it hasn't finished or never started. A failed run (status failed, ok false or a failure_reason) is
 * failed, with its reason, never finished. A succeeded run is PASS or FAIL by pass; once the result is pruned pass is
 * null and it reads plain finished. A run row finished while its action isn't yet succeeded (the runner still
 * recording its evidence) hasn't ended: null, so the page reads running. A sample run with no status counts as
 * succeeded. The helper posts the done and failed lines, so the page draws none.
 */
export function runEnd(run) {
  if (!run?.finished_at || notStarted(run)) return null;
  if (run.status === 'failed' || run.ok === false || run.failure_reason) {
    const summary = typeof run.summary === 'string' ? run.summary.trim() : '';
    const reason = summary || FAILURE_WORDS[run.failure_reason] || run.failure_reason || 'No reason was recorded.';
    return { state: 'failed', word: 'failed', reason };
  }
  if (typeof run.status === 'string' && run.status !== 'succeeded') return null;
  if (run.pass === true) return { state: 'pass', word: 'finished: PASS' };
  if (run.pass === false) return { state: 'fail', word: 'finished: FAIL' };
  return { state: 'finished', word: 'finished' };
}

/**
 * s50 (spec 17.28.3): a pre-check's steps in the module's order, by kind (its PRECHECK_STEPS, which orderProblem
 * enforces). 'count' is count_listed or count_filter, by the selection; 'end' is delete_test or keep_test. s48d: a
 * delete's rehearsal has no rehearse_undo. A logic run's is LOGIC_PRECHECK_STEPS.
 */
export const PRECHECK_ORDER = {
  default: ['count', 'login_can_change', 'list_automation', 'save_backup', 'create_test', 'rehearse_operation', 'rehearse_undo', 'end'],
  delete: ['count', 'login_can_delete', 'list_automation', 'save_backup', 'count_children', 'check_blanked_links', 'check_blocking_links',
    'create_test', 'rehearse_operation', 'end'],
};
const orderSlot = (code) => (['count_listed', 'count_filter'].includes(code) ? 'count' : ['delete_test', 'keep_test'].includes(code) ? 'end' : code);
/** s50: the step codes out of the module's order on a non-logic pre-check or correction, or null when in order. */
function precheckOrderProblem(r, codes) {
  const kind = r?.operation?.kind;
  if (kind === 'logic') return null;
  const order = PRECHECK_ORDER[kind] ?? PRECHECK_ORDER.default;
  const at = codes.map((c) => order.indexOf(orderSlot(c))).filter((i) => i >= 0);
  return at.every((v, i) => i === 0 || v > at[i - 1]) ? null
    : `Fix steps: the module runs ${kind === 'delete' ? "a delete's" : 'this'} pre-check in this order: ${order.join(', ')} (count is count_listed or count_filter; end is delete_test or keep_test).`;
}
/**
 * s50b: a whole pre-check's codes in the module's order, for this request's kind. Pages builds no rerun from it: it
 * is what a scenario's (and a test's) made-up rerun_manifest lists, as `sb manifest` would.
 */
export function precheckCodes(r) {
  const kind = r?.operation?.kind;
  // s40 (O33): a logic run's pre-check, in its own order.
  if (kind === 'logic') return logicPrecheckSteps(classOf(r).input).map((c) => (c === 'delete_test' && keepsTestRecords(r) ? 'keep_test' : c));
  const slot = { count: r?.selected_by?.kind === 'soql' ? 'count_filter' : 'count_listed', end: keepsTestRecords(r) ? 'keep_test' : 'delete_test' };
  return (PRECHECK_ORDER[kind] ?? PRECHECK_ORDER.default).map((c) => slot[c] ?? c);
}

/**
 * s48g (pages' Q4): a rerun row, page "precheck" with base_page "dataop", reruns that data operation's pre-check. The
 * module checks its manifest in rerun_manifest, not manifest (its ownField), so a rerun row keeps both as the data
 * operation has them.
 */
export const isRerunRow = (r) => r?.page === 'precheck' && r?.base_page === 'dataop';

/**
 * The pre-check and rehearsal that "Run the pre-check and rehearsal again" runs, listed in full beneath it.
 * s50b (data runs' s48g item 1): its steps are rerun_manifest.steps' codes, never pages' own list. s54 (data runs'
 * s53 find): it is the module's rerun row: page precheck, base_page dataop, rerun_manifest kept as the data
 * operation's, and manifest the data operation's own. Null when the request has no rerun_manifest with a steps list
 * (the rerun isn't offered then).
 */
export function rerunRequest(r) {
  const rm = r?.rerun_manifest;
  if (!isPlain(rm) || !Array.isArray(rm.steps)) return null;
  return { ...r, page: 'precheck', base_page: 'dataop', steps: rm.steps.map((s) => ({ code: s?.code })) };
}

/**
 * s54: the row the runner hands the helper for a data operation's rerun (its link's rerun_action_id), as the module
 * reads a row: row.request plus the row's own columns (page, base_page, ...). Page precheck at both levels, base_page
 * dataop, steps from rerun_manifest, manifest and rerun_manifest as stored. Any other row is returned as it is.
 */
export function rerunRunRow(row) {
  if (!isPlain(row) || row.page !== 'dataop' || row.base_page !== 'dataop' || !isPlain(row.request)) return row;
  const rerun = rerunRequest({ ...row.request, base_page: 'dataop' });
  if (!rerun) return { ...row, page: 'precheck', request: { ...row.request, page: 'precheck' } };
  const { base_page: _b, ...request } = rerun;
  return { ...row, page: 'precheck', request };
}
export const RERUN_LABEL = 'Run the pre-check and rehearsal again';

/**
 * s50b (data runs' s48c and s48g items 3 and 4): a run's reason that is the module's refusal before step 1, with
 * nothing run: 'written' when its data operation has already written (no rerun, ever), 'nothing_ran' for the rest
 * ("nothing ran: …", a missing or differing manifest, rerun_manifest or base_manifest), else null.
 */
export function moduleRefusal(reason) {
  if (typeof reason !== 'string') return null;
  if (/the data operation has already written/.test(reason)) return 'written';
  // Anywhere in the helper's summary ("sf_run <id>: failed: <why>", the why cut at 160 characters).
  return /\bnothing ran\b/.test(reason) ? 'nothing_ran' : null;
}
export const MODULE_REFUSAL_LINES = {
  nothing_ran: 'Nothing ran: the run was refused before its first step.',
  written: 'Nothing ran: the data operation has already written, so "Run the pre-check and rehearsal again" is never offered for it; a rerun would replace the backup its undo puts back from.',
};

/** The correction page's "Still valid, not run again": [{ check, passed_at }]. */
export const stillValid = (r) => (r?.page === 'correction' && Array.isArray(r.changed?.still_valid) ? r.changed.still_valid : []);

/** The checks a data operation's write needs, each passed and in use (as switchboard_consume_run_link holds them). */
export const WRITE_CHECKS = ['count', 'login', 'automation', 'backup', 'rehearsal'];
/** s40 (O32, O39): a logic run's write also needs its sandbox tests and its code review. */
export const writeChecks = (r) => (isLogic(r) ? [...WRITE_CHECKS, 'tests', 'code_review'] : WRITE_CHECKS);

/**
 * B4 (spec 10d item 3): the status a real page shows, built from the request's evidence, which only the database
 * writes, never from what the chat sent. On a pre-check, data operation or correction page, the phases and (on a
 * correction) "Still valid" are rebuilt from the evidence in use: the pre-check and rehearsal passed when every write
 * check is in use, at the newest of them, "(run again)" when that came after a rerun was asked for; the correction's
 * still-valid list is every check in use with its own time. An undo or check page is left as it is: its phases report
 * the earlier run, which has no evidence here. The expiry is validUntil(evidence) already.
 */
export function statusFromEvidence(r) {
  if (!r || typeof r !== 'object' || !['precheck', 'dataop', 'correction'].includes(r.page)) return r;
  const inUse = (Array.isArray(r.evidence) ? r.evidence : [])
    .filter((e) => e && !e.voided && typeof e.passed_at === 'string' && !Number.isNaN(Date.parse(e.passed_at)));
  const passed = r.page !== 'correction' && writeChecks(r).every((c) => inUse.some((e) => e.check === c));
  const newest = inUse.length ? new Date(Math.max(...inUse.map((e) => Date.parse(e.passed_at)))).toISOString() : null;
  const rerun = passed && Boolean(r.rerun_at) && Date.parse(newest) > Date.parse(r.rerun_at);
  const first = passed
    ? { name: 'Pre-check and rehearsal', state: 'passed', at: newest, ...(rerun ? { rerun: true } : {}) }
    : { name: 'Pre-check and rehearsal', state: 'waiting' };
  const second = { name: 'Data operation', state: r.page === 'dataop' && passed ? 'waiting' : 'not_started' };
  const out = { ...r, phases: [first, second] };
  if (r.page === 'correction') {
    // Only what passed before the correction: a check that has since passed again was run again.
    const since = Date.parse(r.corrected_at ?? '');
    out.changed = { ...(r.changed ?? {}), still_valid: inUse
      .filter((e) => Number.isNaN(since) || Date.parse(e.passed_at) <= since)
      .map(({ check, passed_at }) => ({ check, passed_at })) };
  }
  return out;
}
const CHECK_WORDS = { count: 'Count', login: 'Login check', automation: 'Triggers and flows', backup: 'Backup', sample: 'Sample record', rehearsal: 'Sandbox rehearsal',
  tests: 'Sandbox tests', code_review: 'Code review' };
export const checkWord = (check) => CHECK_WORDS[check] ?? check;

const SAMPLE_ROLES = { update: 'To update', create: 'To create' };
/** An upsert's two samples are labelled; a single record isn't. */
export const sampleRoleLabel = (role) => SAMPLE_ROLES[role] ?? null;

/** The phase header. */
export const PHASE_HEADERS = {
  precheck: 'Pre-check and rehearsal prior to data operation',
  dataop: 'Data operation',
  undo: 'Undo of a data operation',
  correction: 'Corrected request: checks to run again',
  check: 'Check what happened after an interrupted run',
  delete_test_data: 'Delete sandbox test data',
  [REMOVE_CLASS_PAGE]: 'Remove temporary code from production',
};

/** s34 (O18): the request keeps its TEST records (only the value true; a pre-check or its correction). */
export const keepsTestRecords = (r) => r?.keep_test_records === true;
const wholeCount = (c) => Number.isInteger(c) && c >= 1 && c <= 999_999_999;
/**
 * A recorded set (the database's kept_test_records, one per object per run since 2.rp1 M2b): count 1 to 999,999,999,
 * sandbox a name; object, position and left_after_stop when recorded after M2b.
 */
const keptSet = (k) => isPlain(k) && wholeCount(k.count) && typeof k.sandbox === 'string' && k.sandbox.trim() !== '';
/**
 * Contract 5 (revision 24): the runner's kept_test_records, {sandbox, objects: [{object, count}]} in clean-up order,
 * 1 to 10 objects, each once (case ignored). The old {count, sandbox} is not one.
 */
export function keptBodyOk(k) {
  if (!isPlain(k) || Object.keys(k).some((x) => x !== 'sandbox' && x !== 'objects')) return false;
  if (typeof k.sandbox !== 'string' || !k.sandbox.trim() || !Array.isArray(k.objects)) return false;
  const o = k.objects;
  return o.length >= 1 && o.length <= 10
    && o.every((x) => isPlain(x) && Object.keys(x).every((y) => y === 'object' || y === 'count') && text(x.object) && wholeCount(x.count))
    && new Set(o.map((x) => x.object.toLowerCase())).size === o.length;
}
/**
 * 2.rp1 M2b (Q57), as the database's switchboard_kept_by_object: the sets not yet deleted, merged by object across
 * runs, children first across all of them, [{object, count}]: an object comes after every object some run cleaned up
 * before it (a lower position in the same run); among those free to go next, by name, case ignored, then as written;
 * when runs disagree, by name alone. A set recorded before M2b (no object, no position) counts as `object`.
 */
export function keptByObject(sets, object) {
  const open = (Array.isArray(sets) ? sets : []).filter((k) => keptSet(k) && k.deleted_by == null)
    .map((k) => ({
      run: typeof k.run_id === 'string' ? k.run_id : null,
      object: typeof k.object === 'string' ? k.object : object,
      pos: Number.isInteger(k.position) && Math.abs(k.position) <= 999_999_999 ? k.position : null,
      count: k.count,
    }))
    .filter((k) => typeof k.object === 'string');
  const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  const byName = (a, b) => cmp(a.toLowerCase(), b.toLowerCase()) || cmp(a, b);
  const names = [...new Set(open.map((k) => k.object))];
  const done = new Set();
  const out = [];
  while (done.size < names.length) {
    const left = names.filter((o) => !done.has(o));
    const after = (o) => open.some((b) => b.object === o && open.some((a) => a.object !== o && !done.has(a.object)
      && a.run !== null && a.run === b.run && a.pos !== null && b.pos !== null && a.pos < b.pos));
    const free = left.filter((o) => !after(o));
    const next = (free.length ? free : left).sort(byName)[0];
    done.add(next);
    out.push({ object: next, count: open.filter((k) => k.object === next).reduce((s, k) => s + k.count, 0) });
  }
  return out;
}
/**
 * s34 (O18, spec 17.1), 2.rp1 M2b (Q50, Q57): what a pre-check's runs kept, and apart what a stop at the rehearsal
 * left, by sandbox and object, children first: {kept: ["N TEST records of <object> kept in <sandbox>."],
 * left: ["N TEST records of <object> left after the stop in <sandbox>."]}, from every set not yet deleted
 * (request.kept_test_records), or the run's own kept_test_records when the request has none recorded. Null when
 * there are none.
 */
export function keptTestLines(r, run) {
  if (!['precheck', 'correction'].includes(r?.page)) return null;
  // The run's own sets only when the database has recorded none: a recorded set that was deleted stays deleted.
  const recorded = Array.isArray(r.kept_test_records) && r.kept_test_records.length > 0;
  const own = run?.kept_test_records;
  const sets = recorded ? r.kept_test_records.filter((k) => keptSet(k) && k.deleted_by == null)
    : keptBodyOk(own) ? own.objects.map((o, i) => ({ ...o, run_id: 'this run', sandbox: own.sandbox, position: i, left_after_stop: !keepsTestRecords(r) })) : [];
  if (!sets.length) return null;
  const lines = (left) => {
    const mine = sets.filter((k) => (k.left_after_stop === true) === left);
    return [...new Set(mine.map((k) => k.sandbox))].flatMap((sb) => keptByObject(mine.filter((k) => k.sandbox === sb), r.operation?.object)
      .map(({ object: o, count: c }) => `${n(c)} TEST ${plural(c, 'record')} of ${o} ${left ? 'left after the stop' : 'kept'} in ${sb}.`));
  };
  return { kept: lines(false), left: lines(true) };
}
/**
 * 2.rp1 M2b (Q57): a delete page's counts.by_object, [{object, count}] children first, when well formed (1 to 10
 * objects, each once, each count whole); else null.
 */
export function deleteObjectsView(r) {
  if (r?.page !== DELETE_TEST_PAGE) return null;
  const b = r.counts?.by_object;
  return byObjectOk(b) ? b.map(({ object: o, count }) => ({ object: o, count })) : null;
}
/**
 * 2.rp1 s28 (contract 5 revision 24's last sentence): a delete page's objects, children first, each with how many of
 * its TEST records were kept on purpose and how many were left after the stop, [{object, count, kept, left}], from
 * request.test_data_sets (the preview's: its pre-check's sets this page deletes). A set from before M2b counts as
 * operation.object, kept. Null on any other page, or when the preview gave no sets.
 */
export function deleteStatesView(r) {
  if (r?.page !== DELETE_TEST_PAGE || !Array.isArray(r.test_data_sets)) return null;
  const op = r.operation?.object;
  const sets = r.test_data_sets.filter((k) => isPlain(k) && wholeCount(k.count));
  if (!sets.length) return null;
  const objs = deleteObjectsView(r) ?? (typeof op === 'string' && wholeCount(r.counts?.expected) ? [{ object: op, count: r.counts.expected }] : []);
  const of = (k) => (typeof k.object === 'string' ? k.object : op);
  const sum = (o, left) => sets.filter((k) => of(k) === o && (k.left_after_stop === true) === left).reduce((s, k) => s + k.count, 0);
  // Cold review: a set of an object the page doesn't name, or an object with no set, gives no words (today's).
  const names = new Set(objs.map((o) => o.object));
  if (!objs.length || sets.some((k) => !names.has(of(k)))) return null;
  const out = objs.map((o) => ({ ...o, kept: sum(o.object, false), left: sum(o.object, true) }));
  return out.every((o) => o.kept + o.left > 0) ? out : null;
}
const LEFT_WORDS = 'left after the stop';
/**
 * 2.rp1 s28: how a delete page words its records: {word} when every object's were kept ("kept") or every object's
 * left after the stop; for a mix, word "kept or left after the stop" and parts naming each object (one object: its
 * two counts). Null when the preview gave no sets (the page then says "kept", as before). One pre-check's sets share
 * one left_after_stop (keep_test_records never changes on a request), so a mix is a defensive path.
 */
export function deleteLeftWording(r) {
  const states = deleteStatesView(r);
  if (!states) return null;
  const state = (o) => (o.left > 0 && o.kept > 0 ? 'mixed' : o.left > 0 ? 'left' : 'kept');
  const all = [...new Set(states.map(state))];
  if (all.length === 1 && all[0] !== 'mixed') return { word: all[0] === 'left' ? LEFT_WORDS : 'kept' };
  const two = (o) => `${n(o.kept)} kept and ${n(o.left)} ${LEFT_WORDS}`;
  return {
    word: `kept or ${LEFT_WORDS}`,
    // Cold review: no brackets inside brackets; an object with both says its two counts after a colon, and then ';'.
    parts: states.length === 1 ? two(states[0])
      : states.map((o) => `${n(o.count)} of ${o.object}${state(o) === 'mixed' ? `: ${two(o)}` : ` ${state(o) === 'left' ? LEFT_WORDS : 'kept'}`}`)
        .join(states.some((o) => state(o) === 'mixed') ? '; then ' : ', then '),
  };
}
const byObjectOk = (b) => Array.isArray(b) && b.length >= 1 && b.length <= 10
  && b.every((x) => isPlain(x) && Object.keys(x).every((y) => y === 'object' || y === 'count') && text(x.object) && wholeCount(x.count))
  && new Set(b.map((x) => x.object.toLowerCase())).size === b.length;
/**
 * s38 (O26): what the undo can't put back, diagnosis's sentences, for its own line before Approve; empty when there
 * are none, on any other page, or when the list is malformed (requestProblems refuses that at queue time).
 */
export function cannotUndoLines(r) {
  const cu = r?.undo?.cannot_undo;
  if (!['precheck', 'dataop', 'correction'].includes(r?.page) || !Array.isArray(cu) || !cu.every(text)) return [];
  return cu.map((s) => s.trim());
}

/** s38 (O25): the keys of a pre-check's result.reads, and of its knock_on_counts. s49 (6.pg2a): an upsert's blank_fields. */
export const READS_KEYS = ['knock_on_counts', 'undo_until', 'blank_fields'];
/** s49 (6.pg2a): a field's API name in an upsert's reads.blank_fields, and how many fields it may name. */
const API_FIELD = /^[A-Za-z][A-Za-z0-9_]{0,79}$/;
export const BLANK_FIELDS_MAX = 800;
export const KNOCK_ON_KEYS = ['children', 'links_blanked', 'links_blocking'];
/** The recycle bin keeps a record 15 days (Salesforce's fixed period): a delete's undo_until, for a restore by hand. */
export const RECYCLE_BIN_DAYS = 15;
const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
/** The date part names a real day (Date.parse rolls 2026-02-30 over to 2 March). */
const realDate = (s) => {
  const [y, m, d] = s.slice(0, 10).split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
};

/**
 * s38 (O25): why a pre-check's result.reads can't be kept, or null. Its shape, by the operation (kind):
 * a delete reads {knock_on_counts: {children, links_blanked, links_blocking}, undo_until}, each count a whole number
 * 0 or more and undo_until an ISO date and time with its zone (s48d: until when the recycle bin keeps them, for a
 * restore by hand). s49 (6.pg2a, data runs' Q6): an upsert reads exactly {blank_fields: {field: n}}, each field an API
 * name and n the records whose empty cell would clear a value the org holds, 1 or more; no field names none. Nothing
 * else, and only from a delete's or an upsert's pre-check. s51: no undelete, so no days_left (the helper refuses it).
 */
export function readsProblem(reads, kind) {
  if (!['delete', 'upsert'].includes(kind)) return "reads come only from a delete's or an upsert's pre-check; leave them out.";
  if (!isPlain(reads)) return 'reads must be an object: {knock_on_counts, undo_until} on a delete, {blank_fields} on an upsert.';
  if (kind === 'upsert') {
    const extra = Object.keys(reads).filter((k) => k !== 'blank_fields');
    if (extra.length) return `reads on an upsert has blank_fields only; leave out ${extra.join(', ')}.`;
    const b = reads.blank_fields;
    if (b === undefined) return 'reads on an upsert needs blank_fields.';
    const fields = isPlain(b) ? Object.keys(b) : [];
    if (!isPlain(b) || fields.length > BLANK_FIELDS_MAX || !fields.every((f) => API_FIELD.test(f) && Number.isInteger(b[f]) && b[f] >= 1 && b[f] <= 999_999_999)) {
      return `reads.blank_fields must be {field: count}: each field an API name, each count a whole number from 1 to 999,999,999; at most ${BLANK_FIELDS_MAX} fields.`;
    }
    return null;
  }
  const want = ['knock_on_counts', 'undo_until'];
  const extra = Object.keys(reads).filter((k) => !want.includes(k));
  if (extra.length) return `reads on a delete has ${want.join(' and ')} only; leave out ${extra.join(', ')}.`;
  const lacking = want.filter((k) => reads[k] === undefined);
  if (lacking.length) return `reads on a delete needs ${lacking.join(' and ')}.`;
  const k = reads.knock_on_counts;
  if (!isPlain(k) || Object.keys(k).length !== KNOCK_ON_KEYS.length || !KNOCK_ON_KEYS.every((x) => count0(k[x]))) {
    return 'reads.knock_on_counts must be exactly {children, links_blanked, links_blocking}, each a whole number, 0 or more.';
  }
  if (typeof reads.undo_until !== 'string' || !ISO_TIME.test(reads.undo_until) || Number.isNaN(Date.parse(reads.undo_until)) || !realDate(reads.undo_until)) {
    return 'reads.undo_until must be an ISO date and time with its zone, e.g. 2026-12-12T09:30:00Z: until when the recycle bin keeps them.';
  }
  return null;
}

/**
 * s38 (O25): what a pre-check read, for its page, from its run's result.reads: {knock_on: [sentences], undo_until
 * (an ISO time, which the page writes in local time: until when the recycle bin keeps them, for a restore by hand)},
 * or null when there are none, the page isn't a pre-check or correction, or the reads are malformed (never half drawn).
 */
export function readsView(r, run) {
  if (!['precheck', 'correction'].includes(r?.page) || run?.reads === undefined) return null;
  const kind = r.operation?.kind;
  // s49 (6.pg2a): an upsert's blank_fields reach the page through manifest.counts (6.pg2b), never drawn here.
  if (kind === 'upsert' || readsProblem(run.reads, kind)) return null;
  const x = run.reads;
  const k = x.knock_on_counts;
  return {
    knock_on: [
      `${n(k.children)} child ${plural(k.children, 'record')} would be deleted with them.`,
      `${n(k.links_blanked)} ${plural(k.links_blanked, 'link')} on other records would be left blank.`,
      `${n(k.links_blocking)} ${plural(k.links_blocking, 'link')} on other records would stop the delete.`,
    ],
    undo_until: x.undo_until,
  };
}

/** s34 (O24): why a delete page can't be drawn: any org other than its one sandbox. Null when it can. */
export function deletePageOrgProblem(r) {
  if (r?.page !== DELETE_TEST_PAGE) return null;
  const orgs = Array.isArray(r.orgs) ? r.orgs : [];
  return orgs.length === 1 && orgs[0]?.org_type === 'sandbox' && orgs[0]?.role === 'target' ? null
    : 'This delete page names an org that is not its one sandbox, so it is not shown. Nothing was approved.';
}

/** s40: why a removal page can't be drawn: any org other than its one production org. Null when it can. */
export function removePageOrgProblem(r) {
  if (r?.page !== REMOVE_CLASS_PAGE) return null;
  const orgs = Array.isArray(r.orgs) ? r.orgs : [];
  return orgs.length === 1 && orgs[0]?.org_type === 'production' && orgs[0]?.role === 'target' ? null
    : 'This removal page names an org that is not its one production org, so it is not shown. Nothing was approved.';
}

// s40 (O31 to O40): the logic run's own lines. Each is null where the page doesn't show it or the request is
// malformed (requestProblems refuses that at queue time), never half drawn.
const LOGIC_LINE_PAGES = ['precheck', 'dataop', 'correction'];
/** O35: "Temporary class X: removed after the run." or "…: kept after the run (<reason>)." */
export function tempCodeLine(r) {
  if (!isLogic(r) || !LOGIC_LINE_PAGES.includes(r.page) || tempCodeProblem(r.temp_code, r)) return null;
  const t = r.temp_code;
  return t.delete_after
    ? `Temporary class ${className(r)}: removed after the run.`
    : `Temporary class ${className(r)}: kept after the run (${text(t.reason) ? t.reason.trim() : "the client's setting"}).`;
}
/** O38: how the class gets its records, and on search input that a change since the pre-check stops the run. */
export function classInputLine(r) {
  if (!isLogic(r) || !LOGIC_LINE_PAGES.includes(r.page)) return null;
  const input = classOf(r).input;
  const e = n(r.counts?.expected);
  if (input === 'ids') return `The class is given the pre-check's ${e} Ids.`;
  if (input === 'search') {
    return `The class finds its own records; the run counts them first and stops unless the count is ${e}. A record changed since the pre-check stops the run.`;
  }
  return null;
}
/**
 * O34: the prediction, at the rehearsal (a pre-check or correction listing check_predicted) and at the read-back (a
 * data operation listing read_back): {records: [{label, fields: [{name, before, after}]}], counts: sentence}.
 */
export function predictedView(r) {
  if (!isLogic(r) || predictedProblem(r.predicted, r)) return null;
  const codes = (Array.isArray(r.steps) ? r.steps : []).map((s) => s?.code);
  // s40b: shown beside its step: the rehearsal's check_predicted on a pre-check, the read-back on a data operation.
  const at = r.page === 'dataop' ? 'read_back' : ['precheck', 'correction'].includes(r.page) ? 'check_predicted' : null;
  if (!at || !codes.includes(at)) return null;
  const p = r.predicted;
  const cell = (v) => (v === null ? '(empty)' : String(v));
  return {
    at,
    records: p.test_records.map((t) => ({
      label: t.label,
      fields: [...new Set([...Object.keys(t.before), ...Object.keys(t.after)])].map((name) => ({ name, before: cell(t.before[name] ?? null), after: cell(t.after[name] ?? null) })),
    })),
    counts: `Predicted counts: ${n(p.counts.before)} before the run, ${n(p.counts.goal)} at the goal after it, ${n(p.counts.knock_on)} knock-on ${plural(p.counts.knock_on, 'change')}.`,
  };
}
/**
 * O36: a stopped or failed logic run that kept its class: "temporary class X kept: <why>; it still needs removing, as
 * its own run, validated first with <removal test>, then quick-deployed." From the outcome's class_kept; null otherwise.
 */
export function classKeptLine(r, outcome, cr = null) {
  if (!isLogic(r) || r.page !== 'dataop') return null;
  // 7b.1 s8 (contract 7): a passed Check results that removed the class and its test.
  if (checkResultsGone(r, cr).class) return null;
  const k = isPlain(outcome) ? outcome.class_kept : undefined;
  // 7b.1 s8: Start leaves the class in production for its batch job; it is left until Check results removes it.
  if (k === undefined && outcomeView(outcome)?.job?.id) {
    // Once a Check results run passed (and so isn't offered again) without removing them, only a removal run is left.
    const passed = runEnd(cr)?.state === 'pass';
    return passed
      ? `temporary class ${className(r)} or its test class is still in production: Check results couldn't remove it; it still needs removing, by "Remove the temporary code", as its own run.`
      : `temporary class ${className(r)} and its test class are still in production; Check results removes them (or "Remove the temporary code", as its own run).`;
  }
  if (classKeptProblem(k) || k.name !== className(r)) return null;
  return `temporary class ${k.name} kept: ${k.why.trim()}; it still needs removing, by its own run (validated with ${removalTest(r)}, then quick-deployed).`;
}
export const ID_FILE_STATES = ['deleted', 'left', 'none'];
/** s40b: the Id file a logic data operation (write.id_file) or a removal page (write.remove.id_file) reported. */
const idFileOf = (r, outcome) => {
  if (!isPlain(outcome)) return null;
  if (isLogic(r) && r.page === 'dataop') return outcome.id_file;
  if (isRemovalPage(r)) return isPlain(outcome.remove) ? outcome.remove.id_file : null;
  return null;
};
/**
 * s40b: a file left behind never reads clean: "the Id file dataop-ids:<Class>:<run key> was left in production; it still
 * needs deleting, by its own run." Null unless the run reported id_file "left". 7b.1 s9 (Alex's slip a): on a started
 * logic run (outcome.job.id), Check results deletes it, with the removal page as the fallback, as classKeptLine says.
 */
export function idFileLeftLine(r, outcome, cr = null) {
  if (idFileOf(r, outcome) !== 'left') return null;
  const logicOp = isLogic(r) && r.page === 'dataop';
  // 7b.1 s8: a passed Check results that deleted it.
  if (logicOp && checkResultsGone(r, cr).id_file) return null;
  if (logicOp && outcomeView(outcome)?.job?.id) {
    return runEnd(cr)?.state === 'pass'
      ? `the Id file ${idFileName(r)} is still in production: Check results couldn't delete it; it still needs deleting, by "Remove the temporary code", as its own run.`
      : `the Id file ${idFileName(r)} is still in production; Check results deletes it (or "Remove the temporary code", as its own run).`;
  }
  return `the Id file ${idFileName(r)} was left in production; it still needs deleting, by its own run.`;
}
/**
 * 7b.1 s8 (contract 7): what a passed Check results run (the preview's check_results) marked gone: the class, once it
 * and its test class read back as absent (both in found.removed), and the Id file, once deleted. Anything whose removal
 * failed is not in them, so it still shows as left. switchboard_check_results_gone is the database's same rule.
 */
export function checkResultsGone(r, cr) {
  const found = isPlain(cr) && runEnd(cr)?.state === 'pass' ? checkResultsFound(cr.found) : null;
  const c = classOf(r);
  return {
    class: Boolean(found?.removed && typeof c.name === 'string' && typeof c.test_class === 'string'
      && found.removed.includes(c.name) && found.removed.includes(c.test_class)),
    id_file: found?.id_file === 'deleted',
  };
}

const APEX_NAME = /^[A-Za-z][A-Za-z0-9_]{0,39}$/;
const REPO_PATH = /^(?!\/)(?!.*(^|\/)\.\.(\/|$))[A-Za-z0-9_./-]+$/;
const COMMIT_HASH = /^[0-9a-f]{7,40}$/;
const scalar = (v) => v === null || ['string', 'number', 'boolean'].includes(typeof v);
/** O31: the problems with a logic run's operation.class, each a sentence. */
// s40b: a removal page's class has no input; it names what the logic run left.
function classProblems(c, removal = false) {
  const keys = removal ? ['name', 'test_class', 'files', 'commit'] : ['name', 'test_class', 'files', 'commit', 'input'];
  if (!isPlain(c)) {
    return [removal ? 'Add operation.class: {name, test_class, files, commit}, the class the logic run left in production.'
      : 'Add operation.class: {name, test_class, files, commit, input}, the reviewed class that does the write.'];
  }
  const out = [];
  const extra = Object.keys(c).filter((k) => !keys.includes(k));
  if (extra.length) out.push(`Fix operation.class: leave out ${extra.join(', ')}; it has ${andList(keys)} only.`);
  if (!(typeof c.name === 'string' && APEX_NAME.test(c.name))) out.push("Fix operation.class.name: the class's Apex name, a letter then letters, digits or underscores.");
  if (!(typeof c.test_class === 'string' && APEX_NAME.test(c.test_class))) out.push("Fix operation.class.test_class: its test class's Apex name.");
  else if (c.test_class === c.name) out.push('Fix operation.class.test_class: the test class is its own class, not the class it tests.');
  if (!(Array.isArray(c.files) && c.files.length && c.files.every((f) => typeof f === 'string' && REPO_PATH.test(f)))) {
    out.push("Fix operation.class.files: the class's files as repo paths, e.g. force-app/main/default/classes/X.cls, one or more.");
  }
  if (!(typeof c.commit === 'string' && COMMIT_HASH.test(c.commit))) out.push('Fix operation.class.commit: the reviewed commit hash, 7 to 40 lower-case hex characters.');
  if (!removal && !['ids', 'search'].includes(c.input)) out.push('Fix operation.class.input: ids or search.');
  return out;
}
/** O35, O40: why temp_code can't be kept, or null. */
function tempCodeProblem(t, r) {
  if (!isPlain(t)) return 'Add temp_code: {delete_after, from, reason?, removal_test}, what happens to the class after the run.';
  if (Object.keys(t).some((k) => !['delete_after', 'from', 'reason', 'removal_test'].includes(k))) return 'Fix temp_code: delete_after, from, reason and removal_test only.';
  if (typeof t.delete_after !== 'boolean') return 'Fix temp_code.delete_after: true to remove the class after the run, false to keep it.';
  if (!['client', 'request'].includes(t.from)) return "Fix temp_code.from: client (the client's setting) or request (this request's own).";
  if (t.from === 'request' && !text(t.reason)) return 'Add temp_code.reason: why this request sets its own, in words.';
  if (t.reason !== undefined && !(text(t.reason) && t.reason.length <= 200)) return 'Fix temp_code.reason: text of at most 200 characters, or leave it out.';
  if (!(typeof t.removal_test === 'string' && APEX_NAME.test(t.removal_test))) {
    return 'Add temp_code.removal_test: an existing production test class that the removal is validated with.';
  }
  const c = classOf(r);
  if (t.removal_test === c.test_class || t.removal_test === c.name) {
    return "Fix temp_code.removal_test: another production test class, not the class's own test_class, which the removal deletes.";
  }
  return null;
}
/** O34: why predicted can't be kept, or null. */
function predictedProblem(p, r) {
  const shape = 'Fix predicted: {test_records: [{label, before: {field: value}, after: {field: value}}], counts: {before, goal, knock_on}}';
  if (!isPlain(p) || Object.keys(p).some((k) => !['test_records', 'counts'].includes(k))) return `${shape}.`;
  const fields = writeFields(r?.operation);
  const fieldMap = (m) => isPlain(m) && Object.keys(m).length > 0 && Object.entries(m).every(([k, v]) => fields.includes(k) && scalar(v));
  if (!(Array.isArray(p.test_records) && p.test_records.length && p.test_records.every((t) => isPlain(t) && text(t.label)
    && Object.keys(t).every((k) => ['label', 'before', 'after'].includes(k)) && fieldMap(t.before) && fieldMap(t.after)))) {
    return `${shape}: one TEST record or more, each before and after naming only fields operation.writes names, each value text, a number, true, false or null.`;
  }
  const c = p.counts;
  if (!(isPlain(c) && Object.keys(c).length === 3 && ['before', 'goal', 'knock_on'].every((k) => count0(c[k])))) {
    return 'Fix predicted.counts: {before, goal, knock_on}, each a whole number, 0 or more.';
  }
  return null;
}
/** O36: why a class_kept can't be shown, or null: {name, why}. */
function classKeptProblem(k) {
  return isPlain(k) && Object.keys(k).length === 2 && typeof k.name === 'string' && APEX_NAME.test(k.name) && text(k.why) && k.why.length <= 200
    ? null : 'class_kept must be {name, why}: the class left in production and why, in at most 200 characters.';
}
/**
 * s40b: why a removal page's remove {removed: [names], test_count, id_file} can't be kept, or null. s43b (263):
 * already_gone too, optional, the names find_kept_class found already gone, a list like removed; never a name in both.
 */
const nameList = (xs) => Array.isArray(xs) && xs.length <= 50 && xs.every((x) => typeof x === 'string' && x.trim() && x.length <= 120);
function removeResultProblem(m) {
  const keys = isPlain(m) ? Object.keys(m) : [];
  const shape = isPlain(m) && ['removed', 'test_count', 'id_file'].every((k) => keys.includes(k))
    && keys.every((k) => ['removed', 'already_gone', 'test_count', 'id_file'].includes(k))
    && nameList(m.removed) && (m.already_gone === undefined || nameList(m.already_gone))
    && count0(m.test_count) && ID_FILE_STATES.includes(m.id_file);
  if (!shape) {
    return 'remove must be exactly {removed, already_gone?, test_count, id_file}: removed the names removed and already_gone the names found already gone (each at most 50), test_count a whole number, id_file deleted, left or none.';
  }
  if ((m.already_gone ?? []).some((x) => m.removed.includes(x))) return 'remove names each thing once: in removed or in already_gone, never both.';
  return null;
}
export { classKeptProblem, removeResultProblem };

/**
 * 24 hours from the oldest evidence still in use (not voided), as an ISO string; null when there is none (a pre-check
 * link has no expiry). The database computes this for real links; the page and the simulation use the same rule.
 */
export function validUntil(evidence) {
  const times = (Array.isArray(evidence) ? evidence : [])
    .filter((e) => !e?.voided && typeof e?.passed_at === 'string')
    .map((e) => Date.parse(e.passed_at))
    .filter((t) => !Number.isNaN(t));
  return times.length ? new Date(Math.min(...times) + CHECK_VALID_MS).toISOString() : null;
}
export const checksExpired = (evidence, now = Date.now()) => {
  const v = validUntil(evidence);
  return v !== null && Date.parse(v) <= now;
};

// ---------------------------------------------------------------------------
// s50 (6.pg2b, spec 17.28.1): request.manifest, the module's own account of the run (data runs' share, version 1)
// ---------------------------------------------------------------------------

export const MANIFEST_KEYS = ['version', 'orgs', 'identity_line', 'steps', 'reads', 'writes', 'counts', 'pc', 'alfred'];
export const MANIFEST_COUNT_KEYS = ['records', 'update', 'create', 'children_deleted', 'links_blanked', 'links_blocking', 'fields_blanked'];
const SB_MANIFEST = 'run `sb manifest <request.json>` on the request and put its output in';
/** Every string anywhere in a value, for "says production anywhere". */
const strings = (v) => (typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(strings) : isPlain(v) ? Object.values(v).flatMap(strings) : []);
const onlyKeys = (o, keys) => isPlain(o) && Object.keys(o).every((k) => keys.includes(k)) && keys.every((k) => Object.hasOwn(o, k));
const orgsEqual = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length
  && a.every((o, i) => onlyKeys(o, ['alias', 'role', 'org_type']) && o.alias === b[i]?.alias && o.role === b[i]?.role && o.org_type === b[i]?.org_type);

/** manifest.setup's layers: a non-empty list of non-empty lists, every step 1 to n exactly once. */
export function setupLayersOk(s, n) {
  if (!onlyKeys(s, ['layers']) || !Array.isArray(s.layers) || !s.layers.length) return false;
  if (s.layers.some((l) => !Array.isArray(l) || !l.length || l.some((x) => !Number.isInteger(x) || x < 1 || x > n))) return false;
  const all = s.layers.flat();
  return all.length === n && new Set(all).size === n;
}
/**
 * Why `m` isn't a version 1 manifest of request `r` (the share's refusal list), one sentence each; [] when it is.
 * `key` names it in the sentences: manifest, rerun_manifest or base_manifest.
 */
export function manifestShapeProblems(m, r, key = 'manifest') {
  const fix = (what) => `Fix ${key}: ${what}; ${SB_MANIFEST} request.${key}. ${NO_LINK}`;
  if (!isPlain(m)) return [`Add ${key}: ${SB_MANIFEST} request.${key}; the page shows the steps and what the run reads and writes from it. ${NO_LINK}`];
  const out = [];
  if (m.version !== 1) out.push(fix('version must be 1'));
  const extra = Object.keys(m).filter((k) => !MANIFEST_KEYS.includes(k) && k !== 'setup');
  if (extra.length) out.push(fix(`leave out ${extra.join(', ')}: version 1 has only ${MANIFEST_KEYS.join(', ')}, and setup with a set-up`));
  // Contract 5 (revision 22): setup {layers: [[step numbers], ...]}, only and always when the request has set-up.
  const steps = Array.isArray(r?.rehearsal?.setup) ? r.rehearsal.setup.length : 0;
  if (!steps && m.setup !== undefined) out.push(fix('leave out setup: only a request with rehearsal.setup has one'));
  else if (steps && !setupLayersOk(m.setup, steps)) {
    out.push(fix(`setup must be {layers: [[step numbers], ...]}: non-empty layers, each step 1 to ${steps} exactly once`));
  }
  if (!orgsEqual(m.orgs, r?.orgs)) out.push(fix("orgs must be the request's orgs, {alias, role, org_type}, in the same order"));
  if (!text(m.identity_line)) out.push(fix('identity_line must be the line shown before step 1'));
  const want = (Array.isArray(r?.steps) ? r.steps : []).map((s) => s?.code);
  const ms = Array.isArray(m.steps) ? m.steps : null;
  if (!ms || ms.length !== want.length || ms.some((s, i) => !onlyKeys(s, ['code', 'group', 'text']) || s.code !== want[i])) {
    out.push(fix(`steps must be one {code, group, text} per request step, in order: ${want.join(', ') || 'none'}`));
  } else if (ms.some((s) => !text(s.text) || !text(s.group))) out.push(fix('every step needs its text and its group'));
  const aliases = (Array.isArray(r?.orgs) ? r.orgs : []).map((o) => o?.alias);
  for (const k of ['reads', 'writes']) {
    if (!Array.isArray(m[k]) || m[k].some((x) => !onlyKeys(x, ['org', 'what']) || !aliases.includes(x.org) || !text(x.what))) {
      out.push(fix(`${k} must be a list of {org, what}, each org one of the request's aliases and what its words`));
    }
  }
  const c = m.counts;
  const countsOk = isPlain(c) && Object.entries(c).every(([k, v]) => (k === 'fields_blanked'
    ? isPlain(v) && Object.values(v).every(count0) : MANIFEST_COUNT_KEYS.includes(k) && count0(v)));
  if (!countsOk) out.push(fix(`counts must be an object of whole numbers of 0 or more, keyed ${MANIFEST_COUNT_KEYS.slice(0, -1).join(', ')}, and fields_blanked {field: n}`));
  const pc = m.pc;
  if (!onlyKeys(pc, ['files', 'file_of_rows']) || !Array.isArray(pc.files) || !pc.files.every((f) => typeof f === 'string')
    || !(pc.file_of_rows === null || typeof pc.file_of_rows === 'string')) {
    out.push(fix('pc must be {files, file_of_rows}: files a list of names, file_of_rows a full path or null'));
  }
  if (!Array.isArray(m.alfred) || !m.alfred.length || !m.alfred.every(text)) out.push(fix('alfred must list at least one thing the run sends to Alfred'));
  // Share item 6: never "production" for a run on sandboxes only.
  // The request's own names (its object, fields and the file's path) don't count: Production_Line__c is a name, not a
  // claim about the org (cold review).
  const prodOrg = (Array.isArray(r?.orgs) ? r.orgs : []).some((o) => o?.org_type === 'production');
  const op = isPlain(r?.operation) ? r.operation : {};
  const names = [op.object, ...valueFields(op), ...writeFields(op), ...(Array.isArray(op.writes) ? op.writes.map((w) => w?.object) : [])]
    .filter((x) => typeof x === 'string' && x.length);
  const said = isPlain(pc) ? strings({ ...m, pc: { files: pc.files } }) : strings(m);
  if (!prodOrg && said.some((s) => /production/i.test(names.reduce((t, x) => t.split(x).join(''), s)))) {
    out.push(fix('it says production, but no org in the request is production'));
  }
  return out;
}
/** A correction's request as it returns to its base page: its own steps back (switchboard_record_run_evidence). */
const baseOf = (r) => ({ ...r, steps: Array.isArray(r?.base_steps) ? r.base_steps : r?.steps });
/**
 * s50 (spec 17.28.1 item 1, 17.28.2, 17.28.3, 17.29.7 item 5): every problem with a request's manifests, [] when none.
 * - manifest, of the request itself. A pretend request may leave it out (the module builds one; 17.29.4 item 1).
 * - rerun_manifest, on a data operation only: the manifest of rerunRequest(r), the run "Run the pre-check and
 *   rehearsal again" asks for (s48g).
 * - base_manifest, on a correction only: the manifest of the page it returns to, with its own steps (base_steps).
 */
export function manifestProblems(r) {
  return [...ownManifestProblems(r), ...rerunManifestProblems(r)];
}
/** manifestProblems without the rerun's: whether the page can show this request's steps and section at all. */
export function ownManifestProblems(r) {
  if (!isPlain(r)) return [];
  // s54 (data runs' s48g): a rerun row is checked on its rerun_manifest, in the module's words when it has none.
  if (isRerunRow(r)) {
    if (!isPlain(r.rerun_manifest)) return [`Add rerun_manifest: the request has no rerun_manifest (request.rerun_manifest, from sb manifest). ${NO_LINK}`];
    return manifestShapeProblems(r.rerun_manifest, r, 'rerun_manifest');
  }
  const out = [];
  // A data operation's correction keeps its rerun_manifest for when it returns (checked there by the correction tool).
  if (r.rerun_manifest !== undefined && !['dataop', 'correction'].includes(r.page)) {
    out.push(`Leave rerun_manifest out: only a data operation, or its correction, carries one. ${NO_LINK}`);
  }
  if (r.base_manifest !== undefined && r.page !== 'correction') out.push(`Leave base_manifest out: only a correction carries one. ${NO_LINK}`);
  const pretend = isPretendRequest(r);
  if (pretend && r.manifest === undefined) return out;
  out.push(...manifestShapeProblems(r.manifest, r));
  // The module drops each missing extra manifest of a pretend request on its own (cold review).
  if (r.page === 'correction' && !(pretend && r.base_manifest === undefined)) {
    out.push(...manifestShapeProblems(r.base_manifest, baseOf(r), 'base_manifest'));
  }
  return out;
}
/** A data operation's rerun_manifest problems: without a valid one, "Run the pre-check and rehearsal again" isn't offered. */
export function rerunManifestProblems(r) {
  if (!isPlain(r) || r.page !== 'dataop' || (isPretendRequest(r) && (r.manifest === undefined || r.rerun_manifest === undefined))) return [];
  const out = [];
  // s50b (data runs' question a): the rerun runs the pre-check's rehearsal, so the data operation names the rehearsal
  // sandbox, as its pre-check did (the queue tool checks it is the same one).
  if (!rehearsalOrg(r) || rehearsalOrg(r).org_type !== 'sandbox') {
    out.push(`Add the rehearsal sandbox to orgs (role rehearsal, org_type sandbox), the one its pre-check named: "Run the pre-check and rehearsal again" rehearses there. ${NO_LINK}`);
  }
  const rerun = rerunRequest(r);
  if (!rerun) return [...out, ...manifestShapeProblems(r.rerun_manifest, r, 'rerun_manifest')];
  out.push(...manifestShapeProblems(r.rerun_manifest, rerun, 'rerun_manifest'));
  // Its steps are the module's whole pre-check, in its order: the pre-check page's own step rules, as rerun_manifest's.
  const stepRule = /^(Fix steps|Add steps|Add the delete's pre-check steps|Add the keep_test step)/;
  const stepProblems = requestProblems(rerun, { manifest: false }).filter((p) => stepRule.test(p)).map((p) => `rerun_manifest: ${p}`);
  out.push(...stepProblems);
  // Whole: the module refuses a rerun that isn't its whole pre-check (cold review). Checked against its list, never
  // used to build the rerun's steps. A logic run's own rules already say so.
  const want = precheckCodes(r);
  if (!stepProblems.length && r.operation?.kind !== 'logic' && rerun.steps.map((s) => s.code).join() !== want.join()) {
    out.push(`Fix rerun_manifest: its steps must be the module's whole pre-check, ${want.join(', ')}; run sb manifest again. ${NO_LINK}`);
  }
  return out;
}
/** The manifest when it is valid for this request, else null. */
// s54: a rerun row's own manifest is its rerun_manifest (the module's ownField).
const ownManifestOf = (r) => (isRerunRow(r) ? r.rerun_manifest : r?.manifest);
const goodManifest = (r) => (manifestShapeProblems(ownManifestOf(r), r).length ? null : ownManifestOf(r));

/**
 * "What this run reads and writes" (share item 3), in the module's words and order, or null without a valid manifest
 * (the page then says why, never an empty section). The count words are the module's manifestLines words.
 */
const COUNT_WORDS = { records: 'records to change', update: 'to update', create: 'to create', children_deleted: 'children deleted with them',
  links_blanked: 'links cleared', links_blocking: 'links blocking the delete' };
export function manifestView(r) {
  const m = goodManifest(r);
  if (!m) return null;
  const counts = Object.entries(m.counts).map(([k, v]) => (k === 'fields_blanked'
    ? `fields an empty cell blanks: ${Object.entries(v).map(([f, x]) => `${f} on ${n(x)}`).join(', ') || 'none'}` : `${COUNT_WORDS[k]}: ${n(v)}`));
  return [
    ...m.reads.map((x) => `Reads in ${x.org}: ${x.what}`),
    ...m.writes.map((x) => `Writes in ${x.org}: ${x.what}`),
    ...(counts.length ? [`Known before you ${r.resend_shown ? 'send' : 'approve'}: ${counts.join('; ')}`] : []),
    `On your PC: ${m.pc.files.join(', ')}${m.pc.file_of_rows ? `; the file of rows read from ${m.pc.file_of_rows}` : ''}`,
    `To Alfred: ${m.alfred.join('; ')}`,
    m.identity_line,
  ];
}

/**
 * "This run will:" as [{ group, steps: [{ code, org, text }] }]. s50: each step's text and heading are the module's,
 * manifest.steps[i] word for word, the groups in the order the steps reach them. The org pill comes from the code
 * alone (a rehearsal step can never show a target pill), worded by the target's org_type. Without a valid manifest
 * there are no step texts: text is null, under pages' own group names (a pretend request with no manifest).
 */
export function groupedSteps(r) {
  const m = goodManifest(r);
  const steps = (Array.isArray(r?.steps) ? r.steps : []).map((s, i) => {
    const def = stepDef(s?.code, r.page);
    if (!def) return null;
    // 7b.1 s8: without a manifest, a logic data operation's steps fall under its three requests' names.
    const own = isLogic(r) && r.page === 'dataop' ? logicPhaseGroup(s.code, classOf(r).input) : null;
    return { code: s.code, org: orgWord(def.org, r), group: m ? m.steps[i].group : own ?? def.group, text: m ? m.steps[i].text : null };
  }).filter(Boolean);
  const groups = [...new Set(steps.map((s) => s.group))];
  return groups.map((group) => ({ group, steps: steps.filter((s) => s.group === group) }));
}

// ---------------------------------------------------------------------------
// validation: a request is refused before any link, with what to add
// ---------------------------------------------------------------------------

const text = (v) => typeof v === 'string' && v.trim().length > 0;
const NO_LINK = 'No link was issued.';
const isPlain = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const count0 = (v) => Number.isInteger(v) && v >= 0;
const LOWER_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** s28: request.pretend's scenario name, as the queue checks it (256): a name, never a path. */
export const PRETEND_SCENARIO = /^[a-z0-9_-]{1,40}$/;
/** s28: a pretend request (256): request.pretend = {scenario}, only on a simulation. */
export const isPretendRequest = (r) => r?.simulation === true && isPlain(r?.pretend);

/** s28 (item c): why an undo page has no sample record. */
export const UNDO_NO_SAMPLE = 'No sample record here: an undo has no pre-check. The terminal shows a fresh sample before it counts.';

/**
 * s28 (O17), s30: the details.queries labels a filter's or an Id list's queries carried. 7b.1 s6: no longer checked
 * (the structured filter is gone); kept only for simulation.js's scenarios until s7 moves them to the new shapes.
 */
export const RECORDS_QUERY = 'records';
export const SANDBOX_RECORDS_QUERY = 'sandbox records';

/** s37 (O29): the operations a file of rows may select for; 7b.1 s6: an update too, by values.per_row. */
export const FILE_SELECT_KINDS = ['insert', 'upsert', 'update', 'multi'];
/** s37 (O27): a file's SHA-256, 64 lower-case hex characters. */
export const FILE_SHA256 = /^[0-9a-f]{64}$/;
const SHA_FIX = "64 lower-case hex characters (0-9 and a-f), the file's SHA-256 (Get-FileHash's, lower-cased)";

/**
 * s37 (O27): the problem with a file's hash on the operation or on one multi step (where 'operation.steps[i]'), or
 * null. `needed`: the hash must be there (the operation's, when a file selects; a step's, whenever it has a file).
 */
function fileHashProblem(o, where, needed) {
  if (!isPlain(o)) return null;
  if (o.file_sha256 === undefined) return needed ? `Add ${where}.file_sha256: ${SHA_FIX}.` : null;
  // Where the hash is needed, the missing file is the problem, and its own line says to add it.
  if (!text(o.file)) return needed ? null : `Leave ${where}.file_sha256 out, or add ${where}.file: the hash is the file's.`;
  return typeof o.file_sha256 === 'string' && FILE_SHA256.test(o.file_sha256) ? null : `Fix ${where}.file_sha256: ${SHA_FIX}.`;
}

/**
 * 7b.1 s6 (contract 1): what a WHERE clause says outside its quoted strings and brackets, so a subquery's own SELECT and
 * FROM aren't the clause's. The queue function's switchboard_where_top_level is the same walk.
 */
export function whereTopLevel(where) {
  let out = '';
  let depth = 0;
  let quoted = false;
  for (let i = 0; i < where.length; i += 1) {
    const ch = where[i];
    if (quoted) {
      if (ch === '\\') i += 1;
      else if (ch === "'") quoted = false;
      continue;
    }
    if (ch === "'") { quoted = true; out += ' '; } else if (ch === '(') { depth += 1; out += ' '; } else if (ch === ')') {
      depth = Math.max(0, depth - 1); out += ' ';
    } else if (depth === 0) out += ch;
  }
  return out;
}
// 2.rp1 (contract 1 and 14, revisions 12 and 13): every clause SOQL puts after the WHERE, and WITH. The queue
// function's switchboard_where_own_clause takes the same words.
const OWN_CLAUSE = /(^|[^A-Za-z0-9_])(SELECT|FROM|LIMIT|ORDER\s+BY|OFFSET|GROUP\s+BY|HAVING|FOR\s+(?:UPDATE|VIEW|REFERENCE)|UPDATE\s+(?:TRACKING|VIEWSTAT)|WITH)([^A-Za-z0-9_]|$)/i;
export const OWN_CLAUSE_WORDS = 'SELECT, FROM, LIMIT, ORDER BY, OFFSET, GROUP BY, HAVING, FOR UPDATE, FOR VIEW, FOR REFERENCE, UPDATE TRACKING, UPDATE VIEWSTAT or WITH';
/** The first clause word (OWN_CLAUSE_WORDS) a WHERE clause has of its own, upper-cased, one space, or null. */
export const whereOwnClause = (where) => {
  const m = OWN_CLAUSE.exec(whereTopLevel(where));
  return m ? m[2].toUpperCase().replace(/\s+/g, ' ') : null;
};
const isSelect = (q) => typeof q === 'string' && /^\s*select\s/i.test(q) && q.length <= QUERY_MAX;
const whyText = (v) => typeof v === 'string' && v.trim() !== '' && v.length <= WHY_MAX;
/** 7b.1 s6 (contract 1): the selection's own problems, by its kind. */
function selectionProblems(r) {
  const out = [];
  const s = r.selected_by;
  if (!isPlain(s)) return out;
  if (s.sandbox_text !== undefined) out.push('Leave selected_by.sandbox_text out: the rehearsal finds its TEST records by rehearsal.test_records.');
  if (s.kind !== 'soql' && s.where !== undefined) out.push('Leave selected_by.where out: only kind soql has a WHERE clause.');
  if (s.kind !== 'ids' && (s.ids !== undefined || s.ids_file !== undefined)) out.push('Leave selected_by.ids and ids_file out: only kind ids lists Ids.');
  if (s.kind === 'soql') {
    if (!text(s.text)) out.push("Add selected_by.text: why these records, in diagnosis's words.");
    if (typeof s.where !== 'string' || !s.where.trim()) out.push("Add selected_by.where: diagnosis's WHERE clause, as text.");
    else if (s.where.length > WHERE_MAX) out.push(`Fix selected_by.where: at most ${n(WHERE_MAX)} characters (it has ${n(s.where.length)}).`);
    else {
      const own = whereOwnClause(s.where);
      if (own) out.push(`Fix selected_by.where: no ${OWN_CLAUSE_WORDS} of its own (it has ${own}); only the condition goes here, the code adds the rest.`);
    }
  }
  if (s.kind === 'ids') {
    const inline = s.ids !== undefined;
    const file = s.ids_file !== undefined;
    if (inline === file) out.push(`Add selected_by.ids or selected_by.ids_file: the Ids, inline (up to ${n(IDS_INLINE_MAX)}) or in a file, not both.`);
    if (inline) {
      if (!Array.isArray(s.ids) || !s.ids.length || s.ids.length > IDS_INLINE_MAX) {
        out.push(`Fix selected_by.ids: a list of 1 to ${n(IDS_INLINE_MAX)} Salesforce Ids; more go in ids_file.`);
      } else {
        const bad = s.ids.findIndex((x) => typeof x !== 'string' || !SF_ID.test(x));
        if (bad >= 0) out.push(`Fix selected_by.ids[${bad}]: a 15 or 18 character Salesforce Id.`);
        else if (new Set(s.ids).size !== s.ids.length) out.push('Fix selected_by.ids: an Id is listed twice.');
      }
    }
    const f = s.ids_file;
    if (file && (!isPlain(f) || Object.keys(f).some((k) => !['path', 'sha256', 'count'].includes(k)) || !text(f.path)
      || typeof f.sha256 !== 'string' || !FILE_SHA256.test(f.sha256) || !Number.isInteger(f.count) || f.count < 1)) {
      out.push('Fix selected_by.ids_file: {path, sha256, count}: the file on the PC, its SHA-256 (64 lower-case hex) and its Id count, a whole number of 1 or more.');
    }
  }
  return out;
}

/** 7b.1 s6 (contract 2): an update's values; operation.field and operation.value are gone. */
function valuesProblems(r) {
  const out = [];
  const o = r.operation;
  if (!isPlain(o) || r.page === 'check') return out;
  if (o.field !== undefined || o.value !== undefined) out.push("Leave operation.field and operation.value out: an update's values are operation.values.");
  const v = o.values;
  if (o.kind !== 'update') {
    if (v !== undefined) out.push('Leave operation.values out: only an update has values.');
    return out;
  }
  // An undo puts back from the backup: it names no values.
  if (v === undefined) return WRITE_PAGES.includes(r.page) ? [...out, 'Add operation.values: one {fields} or per_row {file, columns, sha256}.'] : out;
  if (!isPlain(v) || Object.keys(v).length !== 1 || !['one', 'per_row'].includes(Object.keys(v)[0])) {
    return [...out, 'Fix operation.values: exactly one of one {fields} or per_row {file, columns, sha256}.'];
  }
  if (v.one !== undefined) {
    const f = isPlain(v.one) ? v.one.fields : undefined;
    const keys = isPlain(f) ? Object.keys(f) : [];
    if (!isPlain(v.one) || Object.keys(v.one).some((k) => k !== 'fields') || !isPlain(f) || !keys.length || keys.length > VALUES_FIELDS_MAX
      || keys.some((k) => !API_NAME.test(k) || !scalar(f[k]))) {
      out.push(`Fix operation.values.one: {fields: {Field: value}}, 1 to ${VALUES_FIELDS_MAX} fields, each an API name with text, a number, true, false or null (null blanks it).`);
    }
    if (r.selected_by?.kind === 'file') out.push('Fix operation.values: an update selected by a file uses per_row.');
  } else {
    const p = v.per_row;
    const cols = isPlain(p) ? p.columns : undefined;
    if (!isPlain(p) || Object.keys(p).some((k) => !['file', 'columns', 'sha256'].includes(k)) || !text(p.file)
      || typeof p.sha256 !== 'string' || !FILE_SHA256.test(p.sha256) || !Array.isArray(cols) || cols.length < 2 || cols.length > PER_ROW_COLUMNS_MAX
      || cols[0] !== 'Id' || cols.some((c) => typeof c !== 'string' || !API_NAME.test(c)) || new Set(cols).size !== cols.length) {
      out.push(`Fix operation.values.per_row: {file, columns, sha256}: the file on the PC, columns Id first then 1 to ${PER_ROW_COLUMNS_MAX - 1} fields (API names, none twice), and its SHA-256 (64 lower-case hex).`);
    }
    if (r.selected_by?.kind !== 'file') out.push("Fix selected_by.kind: values.per_row selects by its file's Ids, so use kind file.");
  }
  return out;
}

/** The pages that write, or rehearse a write: where check and rehearsal go. */
const WRITE_PAGES = ['precheck', 'dataop', 'correction'];

/** 7b.1 s6 (contracts 3, 4 and 5): batch_size, check and rehearsal. */
function runPartsProblems(r) {
  const out = [];
  const b = r.batch_size;
  if (b !== undefined && !isLogic(r)) out.push('Leave batch_size out: only a logic run has a batch size.');
  else if (isLogic(r) && LOGIC_LINE_PAGES.includes(r.page)) {
    if (b === undefined) out.push("Add batch_size: {size, why}, the batch scope 1 to 200 and diagnosis's reason.");
    else if (!isPlain(b) || Object.keys(b).some((k) => !['size', 'why'].includes(k)) || !Number.isInteger(b.size) || b.size < 1 || b.size > BATCH_SIZE_MAX || !whyText(b.why)) {
      out.push(`Fix batch_size: {size (a whole number 1 to ${BATCH_SIZE_MAX}), why (1 to ${WHY_MAX} characters)}, nothing else.`);
    }
  }
  const c = r.check;
  if (c !== undefined) {
    if (!WRITE_PAGES.includes(r.page)) out.push('Leave check out: only a pre-check, a data operation or a correction says how success is checked.');
    else if (!checkOk(c)) {
      out.push(`Fix check: {mode: read_back}, or {mode: separate, query (a SELECT of at most ${n(QUERY_MAX)} characters), reason (1 to ${WHY_MAX} characters)}.`);
    }
  }
  const h = r.rehearsal;
  const codes = (Array.isArray(r.steps) ? r.steps : []).map((s) => s?.code);
  // Revision 25 (hub m93): an insert, an upsert, or a multi of only those selects no records, so carries no rehearsal.
  const ms = r.operation?.steps;
  const inserting = ['insert', 'upsert'].includes(r.operation?.kind) || (r.operation?.kind === 'multi' && Array.isArray(ms)
    && ms.length > 0 && ms.every((s) => isPlain(s) && ['insert', 'upsert'].includes(s.kind)));
  if (h !== undefined && !WRITE_PAGES.includes(r.page)) {
    out.push('Leave rehearsal out: only a pre-check, a data operation or a correction carries the rehearsal.');
  } else if (h !== undefined && inserting) {
    out.push('Leave rehearsal out: an insert or an upsert carries no rehearsal block.');
  } else if (h === undefined && ['precheck', 'correction'].includes(r.page) && codes.includes('rehearse_operation') && !inserting) {
    out.push('Add rehearsal: {test_records, expect}, how the rehearsal finds its TEST records and which the selection must pick.');
  } else if (h !== undefined) out.push(...rehearsalShapeProblems(h, r));
  return out;
}

/** Contract 4: a whole check, {mode: read_back} or {mode: separate, query, reason}. */
const checkOk = (c) => isPlain(c) && ((c.mode === 'read_back' && Object.keys(c).length === 1)
  || (c.mode === 'separate' && Object.keys(c).every((k) => ['mode', 'query', 'reason'].includes(k)) && isSelect(c.query) && whyText(c.reason)));

/** A set-up file: a bare file name in the client repo's data-ops/<project code>/ folder (no slash, backslash or ..). */
// White space as the database's [ \t\n\r\f\v] reads it (ASCII only), and ASCII lower case, so lengths keep.
const SQL_SPACE = /[ \t\n\r\f\v]+/g;
const asciiLower = (s) => s.replace(/[A-Z]/g, (c) => c.toLowerCase());
const bareFile = (f) => typeof f === 'string' && /[^ \t\n\r\f\v]/.test(f) && !/[\\/]/.test(f) && !f.includes('..');
/**
 * Contract 5 (revision 22): a test_records SOQL read as switchboard_run_request_shape_problem reads it. Brackets
 * (subqueries) are dropped, white space made one space; then "select <fields> from <Object>". Returns the field list
 * (lower case) and the object, or null.
 */
export function testRecordsSelect(soql) {
  if (typeof soql !== 'string') return null;
  let s = soql;
  for (let prev = null; prev !== s;) { prev = s; s = s.replace(/\([^()]*\)/g, ''); }
  const n = s.replace(SQL_SPACE, ' ').replace(/^ | $/g, '');
  const l = asciiLower(n);
  const at = l.indexOf(' from ');
  if (!l.startsWith('select ') || at < 7) return null;
  const m = /^([A-Za-z][A-Za-z0-9_]*)( |$)/.exec(n.slice(at + 6));
  if (!m) return null;
  // As 274's btrim: spaces only (SQL_SPACE made the rest of ASCII white space one space); a no-break space stays.
  return { fields: l.slice(7, at).split(',').map((f) => f.replace(/^ +| +$/g, '')), object: m[1] };
}
/**
 * Contract 5 (revision 22): the rehearsal's own problems, {setup?, test_records, expect}, in
 * switchboard_run_request_shape_problem's words and order (it returns the first).
 */
function rehearsalShapeProblems(h, r = {}) {
  if (!isPlain(h) || Object.keys(h).some((k) => !['setup', 'test_records', 'expect'].includes(k))) return ['Fix rehearsal: {setup?, test_records, expect}, nothing else.'];
  const out = [];
  const st = h.setup;
  const setupBad = st !== undefined && (!Array.isArray(st) || !st.length || st.length > SETUP_STEPS_MAX || st.some((x) => !isPlain(x) || Object.keys(x).join() !== 'insert'
    || !isPlain(x.insert) || Object.keys(x.insert).some((k) => !['object', 'file', 'sha256'].includes(k)) || typeof x.insert.object !== 'string'
    || !API_NAME.test(x.insert.object) || !bareFile(x.insert.file) || typeof x.insert.sha256 !== 'string' || !FILE_SHA256.test(x.insert.sha256)));
  if (setupBad) {
    out.push(`Fix rehearsal.setup: 1 to ${SETUP_STEPS_MAX} steps, each {insert: {object, file, sha256}}: file a bare file name (no folder), sha256 64 lower-case hex.`);
  }
  if (st !== undefined && r.operation?.kind === 'logic') out.push('Leave rehearsal.setup out of a logic run: set-up is not taken on a logic run yet.');
  if (st !== undefined && r.keep_test_records !== undefined) out.push('Leave rehearsal.setup out, or keep_test_records: set-up and kept TEST records are not taken together yet.');
  const t = h.test_records;
  const objs = Array.isArray(t) ? t.map((x) => (isPlain(x) && typeof x.object === 'string' ? x.object.toLowerCase() : null)) : [];
  if (!Array.isArray(t) || !t.length || t.some((x) => !isPlain(x) || Object.keys(x).some((k) => !['object', 'soql'].includes(k))
    || typeof x.object !== 'string' || !API_NAME.test(x.object) || typeof x.soql !== 'string') || new Set(objs).size !== objs.length) {
    out.push('Fix rehearsal.test_records: a list of {object, soql}, one entry per object, no object twice.');
  } else {
    const bad = t.findIndex((x) => { const q = testRecordsSelect(x.soql); return !q || q.object.toLowerCase() !== x.object.toLowerCase() || !q.fields.includes('id'); });
    if (bad >= 0) out.push(`Fix rehearsal.test_records[${bad}]: soql must be a SELECT that includes Id, FROM ${t[bad].object}.`);
    // A set-up's objects count only once the set-up itself is whole.
    const need = [r.operation?.object, ...(st !== undefined && !setupBad ? st.map((x) => x.insert.object) : [])].filter((o) => typeof o === 'string' && o);
    const missing = need.find((o) => !objs.includes(o.toLowerCase()));
    if (missing) out.push(`Add rehearsal.test_records: an entry for ${missing}; the operation's object and every set-up step's object need one.`);
    const key = h.expect?.key_field;
    const own = t.find((x) => typeof r.operation?.object === 'string' && x.object.toLowerCase() === r.operation.object.toLowerCase());
    const ownQ = own && testRecordsSelect(own.soql);
    if (bad < 0 && ownQ && typeof key === 'string' && API_NAME.test(key) && !ownQ.fields.includes(key.toLowerCase())) {
      out.push(`Fix rehearsal.test_records: the ${own.object} entry's SELECT must include the key field ${key}.`);
    }
  }
  const e = h.expect;
  const vals = (xs) => Array.isArray(xs) && xs.every((x) => (typeof x === 'string' && x.trim() !== '') || Number.isFinite(x));
  if (!isPlain(e) || Object.keys(e).some((k) => !['key_field', 'pick', 'skip'].includes(k)) || typeof e.key_field !== 'string' || !API_NAME.test(e.key_field)
    || !vals(e.pick) || !vals(e.skip) || e.pick.length + e.skip.length < 1) {
    out.push('Fix rehearsal.expect: {key_field (an API name), pick, skip (lists of values)}, naming at least one TEST record.');
  } else {
    // Q58: each key value once, across pick and skip together (compared as text, as the database does).
    const all = [...e.pick, ...e.skip].map(String);
    if (new Set(all).size !== all.length) out.push('Fix rehearsal.expect: each key value once, across pick and skip together.');
  }
  return out;
}

// ---------------------------------------------------------------------------
// 7b.1 s7: what a run page shows of contract sections 1 to 7. Each is null where the page doesn't show it or the
// request is malformed (requestProblems refuses that at queue time), never half drawn.
// ---------------------------------------------------------------------------

/** Contract 1: {kind: soql, object, where} in full, {kind: ids, ids} inline, or {kind: ids_file, path, count, sha256}. */
export function selectionView(r) {
  const s = r?.selected_by;
  if (!isPlain(s) || r.page === 'undo' || selectionProblems(r).length) return null;
  if (s.kind === 'soql') return { kind: 'soql', object: r.operation?.object ?? '?', where: s.where };
  if (s.kind === 'ids' && Array.isArray(s.ids)) return { kind: 'ids', ids: [...s.ids] };
  if (s.kind === 'ids' && isPlain(s.ids_file)) return { kind: 'ids_file', path: s.ids_file.path, count: s.ids_file.count, sha256: s.ids_file.sha256 };
  return null;
}

/** A value as the page shows it: null is "blank", text in quotes, a number or true and false as they are. */
const valueWords = (v) => (v === null ? 'blank' : typeof v === 'string' ? JSON.stringify(v) : String(v));
/**
 * Contract 2: {one: [{field, value, blank}]}, or {per_row: {file, columns, rows, sha256}}, rows the count of records
 * (one row each).
 */
export function valuesView(r) {
  const o = r?.operation;
  if (!isPlain(o) || o.kind !== 'update' || !isPlain(o.values) || valuesProblems(r).length) return null;
  if (isPlain(o.values.one)) {
    return { one: Object.entries(o.values.one.fields).map(([field, v]) => ({ field, value: valueWords(v), blank: v === null })) };
  }
  const p = o.values.per_row;
  return { per_row: { file: p.file, columns: [...p.columns], rows: shownTotal(r), sha256: p.sha256 } };
}

/** Contract 4: {mode: read_back, default} or {mode: separate, query, reason}, on a page that writes or rehearses one. */
export function checkView(r) {
  if (!WRITE_PAGES.includes(r?.page) || ['delete', 'multi'].includes(r.operation?.kind)) return null;
  if (r.check === undefined) return { mode: 'read_back', default: true };
  if (!checkOk(r.check)) return null;
  return r.check.mode === 'read_back' ? { mode: 'read_back', default: false } : { mode: 'separate', query: r.check.query, reason: r.check.reason.trim() };
}

/** Contract 5 (revision 22): {setup: [{object, file, sha256}], test_records: [{object, soql}], key_field, pick, skip}. */
export function rehearsalView(r) {
  const h = r?.rehearsal;
  if (!WRITE_PAGES.includes(r?.page) || h === undefined || rehearsalShapeProblems(h, r).length) return null;
  return {
    setup: (h.setup ?? []).map((s) => ({ object: s.insert.object, file: s.insert.file, sha256: s.insert.sha256 })),
    test_records: h.test_records.map((t) => ({ object: t.object, soql: t.soql })),
    key_field: h.expect.key_field, pick: h.expect.pick.map(String), skip: h.expect.skip.map(String),
  };
}

/** Contract 7: a logic run's writes, one line each: "Gift__c: update Stage__c and Closed_Reason__c", "Allocation__c: delete". */
export function writesView(r) {
  if (!isLogic(r) || !LOGIC_LINE_PAGES.includes(r.page) || !isPlain(r.operation) || writesProblems(r.operation).length) return null;
  return r.operation.writes.map((w) => `${w.object}: ${w.operation}${Array.isArray(w.fields) ? ` ${andList(w.fields)}` : ''}`);
}

/** Contract 3: a logic run's scope line, "1 record per batch. <why>". */
export function batchScopeLine(r) {
  const b = r?.batch_size;
  if (!isLogic(r) || !LOGIC_LINE_PAGES.includes(r.page) || !isPlain(b) || Object.keys(b).some((k) => !['size', 'why'].includes(k))
    || !Number.isInteger(b.size) || b.size < 1 || b.size > BATCH_SIZE_MAX || !whyText(b.why)) return null;
  return `${n(b.size)} ${plural(b.size, 'record')} per batch. ${b.why.trim()}`;
}

/** 7b.1 s6 (contract 7): a logic run's declaration of every object, operation and field its class writes. */
function writesProblems(o) {
  const w = o.writes;
  if (!Array.isArray(w) || !w.length || w.length > WRITES_MAX) {
    return [`Add operation.writes: [{object, operation, fields}], 1 to ${WRITES_MAX} entries, every object, operation and field the class writes.`];
  }
  const out = [];
  w.forEach((x, i) => {
    const del = x?.operation === 'delete';
    const f = x?.fields;
    if (!isPlain(x) || Object.keys(x).some((k) => !['object', 'operation', 'fields'].includes(k)) || typeof x.object !== 'string' || !API_NAME.test(x.object)
      || !WRITE_OPERATIONS.includes(x.operation)
      || (del ? f !== undefined : !(Array.isArray(f) && f.length && f.length <= WRITE_FIELDS_MAX && f.every((y) => typeof y === 'string' && API_NAME.test(y)) && new Set(f).size === f.length))) {
      out.push(`Fix operation.writes[${i}]: {object (an API name), operation insert, update or delete, fields (1 to ${WRITE_FIELDS_MAX} API names, none twice; none for a delete)}, nothing else.`);
    }
  });
  const seen = new Set();
  for (const x of w) {
    const k = isPlain(x) ? `${x.object} ${x.operation}` : null;
    if (k && seen.has(k)) { out.push(`Fix operation.writes: ${k} is named twice.`); break; }
    if (k) seen.add(k);
  }
  return out;
}

/** s28 (O2): the allowed modes of the structured allows. */
export const ALLOWS_MODES = ['frozen', 'moving'];
const ALLOWS_KEYS = ['mode', 'kinds', 'integrations', 'failure_tolerance'];

/**
 * s28 (O2): every problem with a top-level `allows`, each one sentence naming the key; empty when it is absent or
 * whole. Its shape: {mode: frozen | moving, kinds: [{kind, limit, reason}], integrations: {allowed, reason},
 * failure_tolerance: {rows, reason}}, every key present and nothing else.
 */
export function allowsProblems(a) {
  if (a === undefined) return [];
  if (!isPlain(a)) return ['Fix allows: {mode, kinds, integrations, failure_tolerance}, or leave it out.'];
  const out = [];
  const extra = Object.keys(a).filter((k) => !ALLOWS_KEYS.includes(k));
  if (extra.length) out.push(`Fix allows: leave out ${extra.join(', ')}; it has mode, kinds, integrations and failure_tolerance only.`);
  if (!ALLOWS_MODES.includes(a.mode)) out.push(`Fix allows.mode: ${ALLOWS_MODES.join(' or ')}.`);
  if (!Array.isArray(a.kinds)) out.push('Fix allows.kinds: a list of {kind, limit, reason}, empty if there are none.');
  else {
    a.kinds.forEach((k, i) => {
      if (!isPlain(k) || !text(k.kind) || !count0(k.limit) || !text(k.reason) || Object.keys(k).some((x) => !['kind', 'limit', 'reason'].includes(x))) {
        out.push(`Fix allows.kinds[${i}]: {kind, limit (a whole number, 0 or more), reason}, nothing else.`);
      }
    });
  }
  const ig = a.integrations;
  if (!isPlain(ig) || typeof ig.allowed !== 'boolean' || !text(ig.reason) || Object.keys(ig).some((x) => !['allowed', 'reason'].includes(x))) {
    out.push('Fix allows.integrations: {allowed (true or false), reason}, nothing else.');
  }
  const ft = a.failure_tolerance;
  if (!isPlain(ft) || !count0(ft.rows) || !text(ft.reason) || Object.keys(ft).some((x) => !['rows', 'reason'].includes(x))) {
    out.push('Fix allows.failure_tolerance: {rows (a whole number, 0 or more), reason}, nothing else.');
  }
  return out;
}

/** s28 (O2): the structured allows to draw, or null when it is absent or malformed (never half drawn). */
export const allowsView = (a) => (a !== undefined && allowsProblems(a).length === 0 ? a : null);

/**
 * Every problem with a request, each one sentence saying what to add or fix. Empty when it can be shown.
 * opts.real: the request came from the real source, so a simulation mark is refused.
 */
export function requestProblems(r, opts = {}) {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return [`The request is missing. ${NO_LINK}`];
  const out = [];
  if (opts.real && r.simulation) out.push(`This request is marked as a simulation, so it can't reach a real page. ${NO_LINK}`);
  // s51 (6.pg2c): the restores are gone, each refused in its own words and alone, since nothing else would help (cold review).
  if (retiredKind(r)) return [...out, retiredKind(r) === 'undelete' ? NO_UNDELETE : NO_DELETE_UNDO];
  // s51c (data runs' decision, s48h): a delete changes no fields, so a field edit has nothing to correct; refused alone.
  if (r.changed?.edit_kind === 'field' && r.operation?.kind === 'delete') return [...out, NO_DELETE_FIELD_EDIT];
  if (!PAGES.includes(r.page)) out.push(`Add page: one of ${PAGES.join(', ')}.`);
  if (!text(r.project_code)) out.push('Add project_code.');
  if (!text(r.problem?.label) || !text(r.problem?.sentence)) {
    out.push(`Add the problem: its label (P1, P1a) and the problem in diagnosis's words, then queue again. ${NO_LINK}`);
  }
  if (!text(r.side_effects)) {
    out.push(`Add side_effects: the side effects in diagnosis's words, then queue again. ${NO_LINK}`);
  }
  const orgs = Array.isArray(r.orgs) ? r.orgs : [];
  if (!orgs.length) out.push('Add orgs: the target org, and the rehearsal sandbox where there is one.');
  orgs.forEach((o, i) => {
    if (!text(o?.alias) || !ORG_TYPES.includes(o?.org_type) || !['target', 'rehearsal'].includes(o?.role)) {
      out.push(`Fix orgs[${i}]: it needs alias, org_type production or sandbox, and role target or rehearsal.`);
    }
  });
  if (!targetOrg(r) && orgs.length) out.push('Add the target org (role target).');
  if (r.page !== 'check' && !OPERATIONS.includes(r.operation?.kind)) out.push(`Add operation.kind: one of ${OPERATIONS.join(', ')}.`);
  if (r.page !== 'check' && !text(r.operation?.object) && r.operation?.kind !== 'multi') out.push('Add operation.object.');
  if (r.operation?.kind === 'insert' && !text(r.operation?.file)) out.push('Add operation.file: the file of rows on the PC.');
  if (r.operation?.kind === 'upsert' && !text(r.operation?.external_id)) out.push('Add operation.external_id.');
  if (r.operation?.kind === 'multi' && !(Array.isArray(r.operation?.steps) && r.operation.steps.length)) out.push('Add operation.steps: each object, its operation and count.');
  const del = r.page === DELETE_TEST_PAGE;
  const rem = r.page === REMOVE_CLASS_PAGE;
  // s37 (O29): a file of rows selects for an insert, upsert, multi or (7b.1 s6) an update by values.per_row; an insert's
  // and an upsert's file needs its hash (O27). 7b.1 s6: the kinds are soql, ids and file; the structured filter is gone.
  const sk = r.selected_by?.kind;
  const fileOk = FILE_SELECT_KINDS.includes(r.operation?.kind);
  if (r.page !== 'check' && !del && !rem) {
    if (sk === 'filter') {
      out.push('Fix selected_by.kind: the structured filter is gone; select by soql (selected_by.where), ids or file.');
    } else if (isLogic(r) && sk === 'file') {
      out.push('Fix selected_by.kind: a logic run selects by soql or ids, never a file.');
    } else if (isLogic(r) && sk === 'ids' && classOf(r).input === 'search') {
      out.push('Fix selected_by.kind: with operation.class.input search the class finds its records by its own query, so select by soql.');
    } else if (sk === 'file' && !fileOk && OPERATIONS.includes(r.operation?.kind)) {
      const k = r.operation.kind;
      out.push(`Fix selected_by.kind: a file of rows selects only for an insert, upsert, update (values.per_row) or multi; ${k === 'delete' ? 'a' : 'an'} ${k} picks records that exist, so use soql or ids.`);
    } else if (!(sk === 'file' && !OPERATIONS.includes(r.operation?.kind)) && !['ids', 'soql', ...(fileOk && !isLogic(r) ? ['file'] : [])].includes(sk)) {
      // (A file with no known operation kind: "Add operation.kind" above is the whole fix.)
      out.push(fileOk && !isLogic(r) ? 'Add selected_by: kind soql, ids or file, and its text.' : 'Add selected_by: kind soql or ids, and its text.');
    }
    // An undo selects what its run changed, from the backup: it lists no Ids and has no WHERE of its own.
    if (r.page !== 'undo') out.push(...selectionProblems(r));
  }
  if (sk === 'file' && fileOk) {
    if (!text(r.selected_by.text)) out.push('Add selected_by.text: the rows the file holds, in words.');
    // s37b (O30): a multi has no file on the operation; its files are on its steps.
    if (r.operation.kind === 'upsert' && !text(r.operation.file)) out.push('Add operation.file: the file of rows on the PC that selects the rows.');
  }
  const fileMulti = sk === 'file' && r.operation?.kind === 'multi';
  if (r.operation?.kind === 'multi' && (r.operation.file !== undefined || r.operation.file_sha256 !== undefined)) {
    out.push("Leave operation.file and operation.file_sha256 out of a multi: each step names its own file and file_sha256.");
  } else {
    const opHash = fileHashProblem(r.operation, 'operation', sk === 'file' && ['insert', 'upsert'].includes(r.operation?.kind));
    if (opHash) out.push(opHash);
  }
  out.push(...valuesProblems(r), ...runPartsProblems(r));
  if (r.operation?.kind === 'multi' && Array.isArray(r.operation?.steps)) {
    r.operation.steps.forEach((s, i) => {
      const where = `operation.steps[${i}]`;
      if (isPlain(s) && s.file !== undefined && !text(s.file)) out.push(`Fix ${where}.file: the file of rows on the PC, or leave it out.`);
      const p = fileHashProblem(s, where, isPlain(s) && text(s.file));
      if (p) out.push(p);
      // s37b (O30): a step may name the field its rows are matched by, and its records' plural label.
      for (const k of ['match_field', 'label_plural']) {
        if (isPlain(s) && s[k] !== undefined && !text(s[k])) out.push(`Fix ${where}.${k}: text, or leave it out.`);
      }
      // s37b, s39 (O30 as closed at data runs' s13b): across several objects every step is an insert, for now.
      // (A nested multi is refused below, by "each needs an object and an operation".)
      if (isPlain(s) && OPERATIONS.includes(s.kind) && !['insert', 'multi'].includes(s.kind)) {
        out.push(`Fix ${where}.kind: across several objects each step is an insert, for now; ${s.kind === 'delete' ? 'a' : 'an'} ${s.kind} step needs its own request.`);
      }
      // s39 (O28): an insert step from a file of rows names the field its rows are matched by.
      if (isPlain(s) && s.kind === 'insert' && text(s.file) && s.match_field === undefined) {
        out.push(`Add ${where}.match_field: the field each row of ${s.file} is matched by; an insert needs one.`);
      }
      // s39 (O6): a reference column "<Field>@<step>" names an earlier step, by its number.
      if (isPlain(s) && s.refs !== undefined) {
        if (!Array.isArray(s.refs)) out.push(`Fix ${where}.refs: a list of reference columns "<Field>@<step>", or leave it out.`);
        else if (i === 0 && s.refs.length) out.push(`Leave ${where}.refs out: the first step has no earlier step to link to.`);
        else {
          s.refs.forEach((x, j) => {
            const m = typeof x === 'string' ? REF_COLUMN.exec(x) : null;
            if (!m || Number(m[2]) > i) {
              out.push(`Fix ${where}.refs[${j}]: "<Field>@<step>" with an earlier step's number, ${i === 1 ? 'step 1' : `1 to ${i}`}; step ${i + 1} can't link to itself or a later step.`);
            }
          });
          const fields = s.refs.map((x) => (typeof x === 'string' ? REF_COLUMN.exec(x)?.[1] : undefined)).filter(Boolean);
          if (new Set(fields).size !== fields.length) out.push(`Fix ${where}.refs: each field links to one step only; a field is named twice.`);
        }
      }
      // s39 (O7): a pause asks for the step's own count before it runs.
      if (isPlain(s) && s.pause_before !== undefined && s.pause_before !== true) out.push(`Fix ${where}.pause_before: true, or leave it out.`);
    });
    if (fileMulti && r.operation.steps.length && !r.operation.steps.some((s) => isPlain(s) && text(s.file))) {
      out.push('Add a file to operation.steps: a multi selected by a file of rows names, on each step, its file and file_sha256.');
    }
  }
  // s34 (O18, spec 17.1): keep_test_records, true only, on a pre-check (or its correction); keep_test goes with it.
  if (r.keep_test_records !== undefined) {
    if (!['precheck', 'correction'].includes(r.page)) out.push('Leave keep_test_records out: only a pre-check keeps its TEST records.');
    else if (r.keep_test_records !== true) out.push('Fix keep_test_records: true, or leave it out.');
    else if (!(Array.isArray(r.orgs) && r.orgs.some((o) => o?.role === 'rehearsal' && o?.org_type === 'sandbox'))) {
      out.push('Add the rehearsal sandbox (role rehearsal, org_type sandbox): keep_test_records keeps the TEST records there.');
    }
  }
  // s34 (O24, spec 17.2): the delete page, one sandbox, the pre-check it cleans up after, the count, its four steps.
  if (r.test_data_of !== undefined && !del) out.push('Leave test_data_of out: only a delete page names the pre-check whose TEST records it deletes.');
  if (isPlain(r.counts) && r.counts.by_object !== undefined && !del) out.push('Leave counts.by_object out: only a delete page counts the kept TEST records by object.');
  if (del) {
    const o = Array.isArray(r.orgs) ? r.orgs : [];
    if (!(o.length === 1 && o[0]?.org_type === 'sandbox' && o[0]?.role === 'target')) {
      out.push(`Fix orgs: a delete page runs on one sandbox only: one org, org_type sandbox, role target. ${NO_LINK}`);
    }
    if (r.operation?.kind !== 'delete') out.push('Fix operation.kind: a delete page deletes.');
    const t = r.test_data_of;
    if (!isPlain(t) || typeof t.request_id !== 'string' || !LOWER_UUID.test(t.request_id) || !text(t.run_tag)) {
      out.push("Add test_data_of: {request_id, run_tag}, the pre-check whose kept TEST records this deletes (its id a lower-case uuid).");
    }
    const ce = r.counts?.expected;
    if (!(Number.isInteger(ce) && ce >= 1)) out.push('Add counts.expected: the TEST records the pre-check kept, a whole number of 1 or more.');
    if (r.counts?.total !== undefined) out.push('Leave counts.total out: a delete page counts only what the pre-check kept.');
    // 2.rp1 M2b (Q57): by object, children first; the database checks it against the recorded sets.
    const bo = r.counts?.by_object;
    if (!byObjectOk(bo)) {
      out.push('Add counts.by_object: [{object, count}], 1 to 10 objects, each once, children first, each count a whole number from 1 to 999,999,999, the TEST records the pre-check kept by object.');
    } else if (Number.isInteger(ce) && bo.reduce((a, x) => a + x.count, 0) !== ce) {
      out.push('Fix counts.by_object: its counts add up to counts.expected.');
    }
    const extra = ['selected_by', 'undo_of', 'interrupted', 'pre_check_request_id', 'sample', 'undo'].filter((k) => r[k] !== undefined);
    if (extra.length) out.push(`Leave ${extra.join(', ')} out of a delete page.`);
    const sc = (Array.isArray(r.steps) ? r.steps : []).map((s) => s?.code);
    if (sc.join() !== DELETE_TEST_STEPS.join()) out.push(`Fix steps: a delete page's steps are ${DELETE_TEST_STEPS.join(', ')}, in that order.`);
  }
  if (r.diagnosis_allows !== undefined && !(Array.isArray(r.diagnosis_allows) && r.diagnosis_allows.every(text))) {
    out.push("Fix diagnosis_allows: a list of sentences in diagnosis's words, or leave it out.");
  }
  // s28 (O2): the structured allows beside the sentences.
  out.push(...allowsProblems(r.allows));
  // s28: pretend, as the queue checks it (256).
  if (r.pretend !== undefined) {
    const p = r.pretend;
    if (!isPlain(p) || Object.keys(p).some((k) => k !== 'scenario') || typeof p.scenario !== 'string' || !PRETEND_SCENARIO.test(p.scenario)) {
      out.push(`Fix pretend: {"scenario": "<name>"}, the name 1 to 40 lower-case letters, digits, hyphens or underscores, and nothing else. ${NO_LINK}`);
    } else if (r.simulation !== true) {
      out.push(`Fix pretend: it needs simulation true, since a pretend run is a simulation whose data the helper makes up. ${NO_LINK}`);
    }
  }
  // s28 (O5): undo_of.request_id names the data operation an undo undoes; the queue checks it is the caller's own.
  // 7b.1 s6 (contract 8): every undo names it.
  if (isPlain(r.undo_of) && Object.hasOwn(r.undo_of, 'request_id')) {
    if (r.page !== 'undo') out.push('Leave undo_of.request_id out: only an undo names the data operation it undoes.');
    else if (typeof r.undo_of.request_id !== 'string' || !LOWER_UUID.test(r.undo_of.request_id)) {
      out.push("Fix undo_of.request_id: the data operation request's id, a lower-case uuid.");
    }
  } else if (r.page === 'undo') {
    out.push('Add undo_of.request_id: the data operation request this undoes, a lower-case uuid; every undo names it.');
  }
  // s30 (O23): interrupted.request_id names the data operation the interrupted run was; the queue (s31) checks it.
  if (isPlain(r.interrupted) && Object.hasOwn(r.interrupted, 'request_id')) {
    if (r.page !== 'check') out.push('Leave interrupted.request_id out: only a check names the data operation that was interrupted.');
    else if (typeof r.interrupted.request_id !== 'string' || !LOWER_UUID.test(r.interrupted.request_id)) {
      out.push("Fix interrupted.request_id: the interrupted data operation request's id, a lower-case uuid.");
    }
  }
  if (r.page === 'precheck' && r.sample) out.push('Leave the sample out of a pre-check: the pre-check reads it.');
  if (r.page === 'check' && !text(r.interrupted?.run_tag)) out.push('Add interrupted: the run_tag of the interrupted run, when, and where it stopped.');
  if (r.page === 'check' && r.sample) out.push('Leave the sample out of a check: it only reads.');
  if (r.page === 'undo' && !text(r.undo_of?.run_tag)) out.push('Add undo_of: the run_tag of the run this undoes, and whether it stopped.');
  // The database sets the version (4.1); when both are sent, they must agree.
  if (r.page === 'correction' && typeof r.version === 'number' && typeof r.changed?.from_version === 'number' && r.version !== r.changed.from_version + 1) {
    out.push('Fix version: a correction is one version up from changed.from_version.');
  }
  // s39 (O28): an insert names the field its rows are matched by.
  if (['precheck', 'dataop', 'correction'].includes(r.page) && r.operation?.kind === 'insert' && !text(r.operation.match_field)) {
    out.push('Add operation.match_field: the field each row is matched by; an insert needs one.');
  }
  // s39 (data runs' w24): an undo is worded by the kind it undoes; across several objects there is none.
  if (r.page === 'undo' && r.operation?.kind === 'multi') {
    out.push(`Fix page: a run across several objects has no undo page. Its undo is backup only: the Ids of everything created are saved on your PC. ${NO_LINK}`);
  }
  if (r.page === 'undo' && r.operation?.kind === 'upsert') {
    const cc = r.counts ?? {};
    // Each is an upper bound ("up to"), so after a stopped run they may add up to more than undo_up_to.
    if (!Number.isInteger(cc.update) || !Number.isInteger(cc.create)) {
      out.push("Add counts.update and counts.create on an upsert's undo: the records the run updated, which the undo puts back from the backup, and those it created, which it deletes. Without both the page can't say what it undoes.");
    }
  }
  if (r.page === 'undo' && (r.undo_of?.deadline !== undefined || r.undo_of?.deadline_reason !== undefined)) {
    out.push('Leave undo_of.deadline out: an undo has no deadline; it restores from the backup on the PC.');
  }
  const c = r.counts ?? {};
  if (r.operation?.kind === 'upsert' && r.page !== 'undo' && (c.update ?? 0) + (c.create ?? 0) !== (c.total ?? c.expected)) {
    out.push('Fix counts: an upsert\'s update and create must add up to the total you type.');
  }
  if (r.operation?.kind === 'multi' && Array.isArray(r.operation?.steps) && r.operation.steps.reduce((a, s) => a + (s?.count ?? 0), 0) !== (c.total ?? c.expected)) {
    out.push("Fix counts: the steps' counts must add up to the total you type.");
  }
  // s51 (H1): a delete's undo is backup only, its restore by hand (the "Restore:" line).
  // On a data operation the level is required, so a missing one gets this fix too (cold review), not the generic one.
  const deleteLevel = r.operation?.kind === 'delete' && isPlain(r.undo) && r.undo.level !== 'backup_only'
    && (r.page === 'dataop' || (['precheck', 'correction'].includes(r.page) && r.undo.level !== undefined));
  if (deleteLevel) {
    out.push("Fix undo.level: a delete's undo is backup_only: a restore is done by hand in the Salesforce Recycle Bin, from the backup on your PC.");
  }
  if (r.operation?.kind === 'multi' && Array.isArray(r.operation?.steps) && r.operation.steps.some((s) => !text(s?.object) || !OPERATIONS.includes(s?.kind) || s.kind === 'multi')) {
    out.push('Fix operation.steps: each needs an object and an operation (update, insert, upsert or delete).');
  }
  if (['dataop', 'undo'].includes(r.page) && r.undo && !UNDO_LEVELS.includes(r.undo.level) && !deleteLevel) out.push(`Fix undo.level: one of ${UNDO_LEVELS.join(', ')}.`);
  const steps = Array.isArray(r.steps) ? r.steps : [];
  if (!steps.length) out.push('Add steps: the step codes this run will take.');
  const groups = GROUPS[r.page] ?? [];
  // s34 (O18): keep_test replaces delete_test exactly when the request keeps its TEST records.
  const codesHere = steps.map((s) => s?.code);
  if (keepsTestRecords(r) && codesHere.includes('delete_test')) out.push('Fix steps: a request that keeps its TEST records lists keep_test, not delete_test.');
  if (!keepsTestRecords(r) && codesHere.includes('keep_test')) out.push('Fix steps: keep_test needs keep_test_records true; otherwise the rehearsal lists delete_test.');
  if (keepsTestRecords(r) && r.page === 'precheck' && !codesHere.includes('keep_test')) out.push('Add the keep_test step: a request that keeps its TEST records says so in its rehearsal.');
  // s38 (O25): a delete's own pre-check codes, only on a delete; its pre-check lists them all.
  const opKind = r.operation?.kind;
  steps.forEach((s, i) => {
    if (DELETE_PRECHECK_STEPS.includes(s?.code) && opKind !== 'delete') out.push(`Fix steps[${i}]: ${s.code} is for a delete's pre-check only.`);
  });
  if (r.page === 'precheck' && opKind === 'delete') {
    const missing = DELETE_PRECHECK_STEPS.filter((c) => !codesHere.includes(c));
    if (missing.length) out.push(`Add the delete's pre-check steps: ${andList(missing)}.`);
  }
  if (['precheck', 'correction'].includes(r.page) && opKind === 'delete' && codesHere.includes('login_can_change')) {
    out.push("Fix steps: a delete's pre-check checks login_can_delete, not login_can_change.");
  }
  // s38 (O26): what the undo can't put back, in diagnosis's words; a delete always has some.
  const cu = r.undo?.cannot_undo;
  const CU_PAGES = ['precheck', 'dataop', 'correction'];
  if (cu !== undefined && !CU_PAGES.includes(r.page)) {
    out.push("Leave undo.cannot_undo out: only a pre-check, a data operation or a correction says what its undo can't put back.");
  } else if (cu !== undefined && !(Array.isArray(cu) && cu.length && cu.every(text))) {
    // s39: one sentence or more, as 260's correct requires; an empty list is left out instead.
    out.push("Fix undo.cannot_undo: one or more sentences in diagnosis's words, each what the undo can't put back, or leave it out.");
  } else if (CU_PAGES.includes(r.page) && opKind === 'delete' && !(Array.isArray(cu) && cu.length)) {
    out.push("Add undo.cannot_undo: at least one sentence in diagnosis's words saying what the undo can't put back; a delete always has some.");
  }
  // s48d (data runs): the codes the module dropped, and a delete's rehearsed restore.
  steps.forEach((s, i) => {
    if (DROPPED_STEPS.includes(s?.code)) out.push(`Fix steps[${i}]: the module no longer runs ${s.code}; leave it out.`);
    if (s?.code === 'rehearse_undo' && opKind === 'delete') out.push(`Fix steps[${i}]: a delete's rehearsal has no rehearse_undo (a delete has no undo run); leave it out.`);
  });
  // s50 (spec 17.28.3): a non-logic pre-check, or correction, lists its steps in the module's order.
  if (['precheck', 'correction'].includes(r.page)) {
    const p = precheckOrderProblem(r, codesHere);
    if (p) out.push(p);
  }
  steps.forEach((s, i) => {
    const def = stepDef(s?.code, r.page);
    if (!def && DROPPED_STEPS.includes(s?.code)) return;
    if (!def) out.push(`Fix steps[${i}]: ${JSON.stringify(s?.code ?? null)} is not a known step code.`);
    else if (groups.length && !groups.includes(def.group)) out.push(`Fix steps[${i}]: ${s.code} doesn't belong on a ${r.page} page.`);
    else if (s.code === 'skip_edited' && r.page !== 'undo') out.push(`Fix steps[${i}]: skip_edited is for the undo page only.`);
    if (def && s?.org !== undefined && s.org !== def.org) out.push(`Fix steps[${i}]: ${s.code} always runs on ${def.org}; leave org out.`);
  });
  // A run across several objects: each write_step matches operation.steps, in order. s37b: only where the page
  // writes (a data operation, or any page listing write_step); a pre-check has no write_step to match.
  const ws = steps.filter((s) => s?.code === 'write_step');
  if (r.operation?.kind === 'multi' && Array.isArray(r.operation?.steps) && (r.page === 'dataop' || ws.length)) {
    const os = r.operation.steps;
    if (ws.length !== os.length || ws.some((s, i) => s.object !== os[i]?.object || s.kind !== os[i]?.kind || s.count !== os[i]?.count)) {
      out.push('Fix steps: each write_step must match operation.steps, in order (object, kind and count).');
    } else if (ws.some((s, i) => (s.pause_before === true) !== (os[i]?.pause_before === true))) {
      // s39 (O7): the page says the pause where the helper takes it, so both carry it or neither does.
      out.push('Fix steps: a write_step has pause_before exactly when its operation.steps entry does.');
    }
  }
  ws.forEach((s) => {
    if (s.pause_before !== undefined && s.pause_before !== true) out.push(`Fix steps[${steps.indexOf(s)}].pause_before: true, or leave it out.`);
  });
  // A correction lists only the checks its edit runs again; a wording or allowance edit has no page of its own.
  if (r.page === 'correction' && Array.isArray(EDIT_RERUNS[r.changed?.edit_kind])) {
    const reruns = (isLogic(r) && LOGIC_EDIT_RERUNS[r.changed.edit_kind]) || EDIT_RERUNS[r.changed.edit_kind];
    if (!reruns.length) out.push(`A ${r.changed.edit_kind} edit runs nothing, so it has no page: the next page carries the change. ${NO_LINK}`);
    // s40: a logic run's rehearsal is its own six steps.
    const allowed = new Set(correctionCodes(r, r.changed.edit_kind));
    // s34: a rehearsal that keeps its TEST records ends with keep_test where it would delete them.
    if (allowed.has('delete_test')) allowed.add('keep_test');
    // s38 (O25): a delete's own codes rerun with the count or the login check.
    Object.entries(KIND_STEP_CHECKS).forEach(([code, check]) => { if (reruns.includes(check)) allowed.add(code); });
    steps.forEach((s, i) => {
      if (STEPS[s?.code] && reruns.length && !allowed.has(s.code)) out.push(`Fix steps[${i}]: a ${r.changed.edit_kind} edit doesn't run ${s.code} again.`);
    });
  }
  if (r.changed !== undefined) {
    const kind = r.changed?.edit_kind;
    if (!Object.hasOwn(EDIT_RERUNS, kind)) out.push(`Fix changed.edit_kind: one of ${Object.keys(EDIT_RERUNS).join(', ')}.`);
    else if (EDIT_RERUNS[kind] === 'new_request') out.push(`A change to the ${kind} needs a new request through diagnosis, not a correction. ${NO_LINK}`);
    if (!text(r.changed?.reason)) out.push("Add changed.reason, in diagnosis's words.");
    if (!(Array.isArray(r.changed?.items) && r.changed.items.length)) out.push('Add changed.items: what changed, old and new.');
  }
  if (r.page === 'correction' && r.changed === undefined) out.push('Add changed: a correction page shows what changed.');
  out.push(...logicProblems(r), ...removePageProblems(r));
  // s50 (spec 17.28.1 item 1): the module's manifest(s). opts.manifest false: the caller checks them itself, on the
  // request as it will be stored (correct_switchboard_run_request).
  if (opts.manifest !== false) out.push(...manifestProblems(r));
  return out;
}

/** s40 (O31 to O40): every problem with a logic run's own parts, and with logic-only parts on any other request. */
function logicProblems(r) {
  const out = [];
  const steps = Array.isArray(r.steps) ? r.steps : [];
  const codes = steps.map((s) => s?.code);
  if (!isLogic(r)) {
    if (r.page === REMOVE_CLASS_PAGE) return out;
    steps.forEach((s, i) => { if (LOGIC_ONLY_STEPS.includes(s?.code)) out.push(`Fix steps[${i}]: ${s.code} is for a logic run only.`); });
    const extra = ['code_review', 'predicted', 'temp_code'].filter((k) => r[k] !== undefined);
    if (extra.length) out.push(`Leave ${extra.join(', ')} out: only a logic run has ${extra.length === 1 ? 'it' : 'them'}.`);
    if (r.operation?.writes !== undefined) out.push('Leave operation.writes out: only a logic run declares its writes.');
    return out;
  }
  // The removal page carries the logic run's operation; removePageProblems checks it.
  if (r.page === REMOVE_CLASS_PAGE) return out;
  const o = r.operation;
  // 7b.1 s6 (contract 7): operation.writes declares what the class writes; operation.fields is gone.
  out.push(...writesProblems(o));
  // (field and value: valuesProblems says to leave them out, on any run.)
  const stray = ['fields', 'file', 'file_sha256', 'external_id', 'steps', 'match_field'].filter((k) => o[k] !== undefined);
  if (stray.length) out.push(`Leave operation.${stray.join(', operation.')} out of a logic run: the class does the write, on what operation.writes declares.`);
  out.push(...classProblems(o.class));
  const c = classOf(r);
  const e = r.counts?.expected;
  // 7b.1 s6: the 50,000-Id rule is gone; diagnosis chooses class.input (ids or search).
  if (!Number.isInteger(e) || e < 1) out.push('Add counts.expected: the records the selection matches, a whole number of 1 or more.');
  // Cold review: the count you type, the Ids uploaded and the search count are one number.
  else if (r.counts?.total !== undefined && r.counts.total !== e) out.push('Fix counts.total: a logic run has one count, counts.expected; leave total out or make it the same.');
  if (r.page === 'undo') out.push(`Fix page: a logic run has no undo page. Its undo is backup only: the backup on your PC, put back as a new request. ${NO_LINK}`);
  const onPage = LOGIC_LINE_PAGES.includes(r.page);
  // O32: the code review names the class's commit.
  const cr = r.code_review;
  if (cr !== undefined || r.page === 'dataop') {
    if (!isPlain(cr) || Object.keys(cr).some((k) => !['review_id', 'commit'].includes(k)) || typeof cr.review_id !== 'string' || !LOWER_UUID.test(cr.review_id)
      || typeof cr.commit !== 'string' || !COMMIT_HASH.test(cr.commit)) {
      out.push("Add code_review: {review_id, commit}, the code review of the class (its id a lower-case uuid) and the commit it reviewed.");
    } else if (typeof c.commit === 'string' && cr.commit !== c.commit) {
      out.push(`Fix code_review.commit: it is ${shortCommit(cr.commit)}, but operation.class.commit is ${shortCommit(c.commit)}; the run deploys only the reviewed commit. ${NO_LINK}`);
    }
  }
  if (r.code !== undefined) out.push('Leave code out of a logic run: operation.class.commit and code_review name its code.');
  // O35, O40: what happens to the class after the run, and the test its removal is validated with.
  if (onPage || r.temp_code !== undefined) {
    const p = tempCodeProblem(r.temp_code, r);
    if (p) out.push(p);
  }
  // O34: the prediction, wherever the rehearsal or the read-back shows it.
  const needsPrediction = r.page === 'precheck' || (r.page === 'dataop') || (r.page === 'correction' && codes.includes('check_predicted'));
  if (needsPrediction || r.predicted !== undefined) {
    const p = r.predicted === undefined ? 'Add predicted: {test_records, counts}, what the rehearsal and the read-back compare with.' : predictedProblem(r.predicted, r);
    if (p) out.push(p);
  }
  // O37: backup only, and at least one sentence of what it can't put back.
  if (['dataop', 'precheck', 'correction'].includes(r.page) && r.undo !== undefined && r.undo?.level !== 'backup_only') {
    out.push('Fix undo.level: backup_only; a logic run is undone from the backup on your PC.');
  }
  if (r.page === 'dataop' && r.undo === undefined) out.push("Add undo: {level: backup_only, cannot_undo}; a logic run is undone from the backup on your PC.");
  if (onPage && !(Array.isArray(r.undo?.cannot_undo) && r.undo.cannot_undo.length)) {
    out.push("Add undo.cannot_undo: at least one sentence in diagnosis's words saying what the undo can't put back; a logic run always has some.");
  }
  // O33: the steps, in the agreed order.
  steps.forEach((s, i) => {
    if (s?.code === 'rehearse_undo') out.push(`Fix steps[${i}]: a logic run has no rehearse_undo; its rehearsal ends with rehearse_remove.`);
    if (['count_listed', 'write_step', 'skip_edited'].includes(s?.code)) out.push(`Fix steps[${i}]: ${s.code} isn't a logic run's step.`);
  });
  const keep = (list) => list.map((x) => (x === 'delete_test' && keepsTestRecords(r) ? 'keep_test' : x));
  // 7b.1 s8 (item d): by its input; an Id file's pre-check has no check_search_count.
  const preSteps = keep(logicPrecheckSteps(c.input));
  if (r.page === 'precheck' && codes.join() !== preSteps.join()) {
    out.push(`Fix steps: a logic run's pre-check${c.input === 'ids' ? ' with ids input' : ''} is ${andList(preSteps)}, in that order.`);
  }
  if (r.page === 'dataop' && ['ids', 'search'].includes(c.input) && codes.join() !== logicDataopSteps(c.input).join()) {
    out.push(`Fix steps: a logic run's data operation with ${c.input} input is ${andList(logicDataopSteps(c.input))}, in that order.`);
  }
  if (r.page === 'correction') {
    const kind = r.changed?.edit_kind;
    // s40b: the class writes the fields, so changing them changes the class: a code correction.
    if (kind === 'field') out.push('Fix changed.edit_kind: a logic run has no field edit; changing the fields changes the class, so it is a code correction (edit_kind code), with a new code review.');
    else if (LOGIC_EDIT_REFUSED.includes(kind)) out.push(`Fix changed.edit_kind: a logic run has no ${kind} edit; the class sets the fields, on what its selection matches.`);
    // In the pre-check's order.
    const order = preSteps;
    const idx = codes.map((x) => order.indexOf(x));
    if (idx.some((x, i) => x >= 0 && i > 0 && idx[i - 1] >= 0 && x < idx[i - 1])) out.push("Fix steps: a logic run's correction lists its steps in the pre-check's order.");
  }
  return out;
}

/**
 * s40b: the remove_temp_code page (data runs' shape): one production org; operation {kind remove_class, object,
 * object_label, class {name, test_class, files, commit}}; removal_of {request_id, run_tag}, the logic data operation that
 * left it; temp_code {removal_test} when it removes the class; its steps, for the whole removal or only the Id file.
 */
function removePageProblems(r) {
  if (r.page !== REMOVE_CLASS_PAGE) {
    const out = [];
    if (r.removal_of !== undefined) out.push('Leave removal_of out: only a removal page names the logic run whose temporary code it removes.');
    if (r.operation?.kind === 'remove_class') out.push(`Fix operation.kind: remove_class is the removal page's (page ${REMOVE_CLASS_PAGE}) only.`);
    return out;
  }
  const out = [];
  const o = Array.isArray(r.orgs) ? r.orgs : [];
  if (!(o.length === 1 && o[0]?.org_type === 'production' && o[0]?.role === 'target')) {
    out.push(`Fix orgs: a removal page runs on one production org only: one org, org_type production, role target. ${NO_LINK}`);
  }
  if (r.operation?.kind !== 'remove_class') {
    out.push(`Fix operation.kind: a removal page's operation is remove_class, with the class the logic run left; only a logic run that left its code has one. ${NO_LINK}`);
  } else {
    if (!text(r.operation.object_label)) out.push('Add operation.object_label: the object as people say it, e.g. Gift.');
    const extraOp = Object.keys(r.operation).filter((k) => !['kind', 'object', 'object_label', 'class'].includes(k));
    if (extraOp.length) out.push(`Leave operation.${extraOp.join(', operation.')} out of a removal page: its operation is {kind, object, object_label, class}.`);
    out.push(...classProblems(r.operation.class, true));
  }
  const k = r.removal_of;
  if (!isPlain(k) || Object.keys(k).some((x) => !['request_id', 'run_tag'].includes(x)) || typeof k.request_id !== 'string' || !LOWER_UUID.test(k.request_id) || !text(k.run_tag)) {
    out.push('Add removal_of: {request_id, run_tag}, the logic data operation that left the code (its id a lower-case uuid) and its run tag.');
  }
  const sc = (Array.isArray(r.steps) ? r.steps : []).map((s) => s?.code);
  const fileOnly = sc.join() === REMOVE_FILE_ONLY_STEPS.join();
  const known = [REMOVE_CLASS_STEPS, REMOVE_CLASS_ONLY_STEPS, REMOVE_FILE_ONLY_STEPS].some((l) => l.join() === sc.join());
  if (!known) {
    out.push(`Fix steps: a removal page's steps are ${REMOVE_CLASS_STEPS.join(', ')}, in that order; without delete_id_file when the run had no Id file; or, when only the Id file is left, ${REMOVE_FILE_ONLY_STEPS.join(', ')}.`);
  }
  // The removal test validates removing the class; with only the Id file left there is nothing to validate.
  if (fileOnly) {
    if (r.temp_code !== undefined) out.push('Leave temp_code out: with only the Id file left there is no removal to validate.');
  } else {
    const t = r.temp_code;
    if (!isPlain(t) || Object.keys(t).some((x) => x !== 'removal_test') || !(typeof t.removal_test === 'string' && APEX_NAME.test(t.removal_test))) {
      out.push("Add temp_code: {removal_test}, the data operation's removal test, an existing production test class.");
    } else if ([classOf(r).name, classOf(r).test_class].includes(t.removal_test)) {
      out.push("Fix temp_code.removal_test: another production test class, not the class's own test_class, which the removal deletes.");
    }
  }
  const extra = ['selected_by', 'undo_of', 'interrupted', 'test_data_of', 'pre_check_request_id', 'sample', 'undo', 'predicted', 'counts', 'keep_test_records', 'code_review', 'code', 'class_of']
    .filter((x) => r[x] !== undefined);
  if (extra.length) out.push(`Leave ${extra.join(', ')} out of a removal page: it changes no record.`);
  return out;
}

const LINE_NO = (n) => Number.isInteger(n) && n >= 1;
/** 7b.1 s13 (item 5): a code review's repo, at most this long (269's code_diff rule). */
export const REVIEW_REPO_MAX = 240;
const hasFileText = (v) => Array.isArray(v) ? v.some(hasFileText)
  : Boolean(v) && typeof v === 'object' && Object.entries(v).some(([k, x]) => k === 'old_text' || k === 'new_text' || hasFileText(x));

/**
 * Every problem with a code review, each one sentence. Empty when it can be shown. 7b.1 s9 (contract 11): the review
 * names the full commit (commit_full) and points at lines as {path, line}; the files come from the desktop helper's
 * diff at commit_full, so a review carries no files, old_text or new_text. Once the diff is there (cr.diff), it must
 * be at commit_full and list changed files; notes off a changed line are shown apart (notesOffChange), not refused.
 */
export function codeReviewProblems(cr) {
  if (!cr || typeof cr !== 'object') return ['The code review is missing.'];
  const out = [];
  const commit = String(cr.commit ?? '');
  if (!/^[0-9a-f]{7,40}$/.test(commit)) out.push("Add commit: the request's class commit hash.");
  if (!/^[0-9a-f]{40}$/.test(String(cr.commit_full ?? '')) || !String(cr.commit_full).startsWith(commit)) {
    out.push('Add commit_full: the reviewed commit, all 40 characters, starting with commit.');
  }
  // 7b.1 s13 (item 5): the repo the desktop helper diffs in, as switchboard_record_code_diff takes it. A review already
  // answered (one old row has none, s13 Q5) is still shown; a new or open one needs it.
  const answered = ['reviewed', 'changes_required', 'superseded'].includes(cr.status);
  if (!answered && !(typeof cr.repo === 'string' && cr.repo.trim() && cr.repo.length <= REVIEW_REPO_MAX)) {
    out.push(`Add repo: the client repo's absolute folder the desktop helper diffs in, 1 to ${REVIEW_REPO_MAX} characters.`);
  }
  if (cr.files !== undefined || hasFileText({ findings: cr.findings, notes: cr.notes })) {
    out.push("Leave out files, old_text and new_text: the desktop helper sends the diff at commit_full.");
  }
  const ids = new Set();
  for (const part of ['fixed_by_cli', 'for_you']) {
    const list = cr.findings?.[part];
    if (!Array.isArray(list)) { out.push(`Add findings.${part}: a list, empty if there are none.`); continue; }
    list.forEach((f, i) => {
      if (!text(f?.id) || ids.has(f.id)) out.push(`Fix findings.${part}[${i}]: it needs an id no other finding has.`);
      else ids.add(f.id);
      if (!text(f?.text)) out.push(`Fix findings.${part}[${i}]: it needs its text.`);
      if (part === 'for_you' && (f?.path !== undefined || f?.line !== undefined) && !(text(f?.path) && LINE_NO(f?.line))) {
        out.push(`Fix findings.for_you[${i}]: a finding that points at code has path and line (1 or more).`);
      }
    });
  }
  const diff = cr.diff && typeof cr.diff === 'object' ? cr.diff : null;
  if (diff && diff.commit !== cr.commit_full) {
    out.push(`The desktop helper's diff is at ${diff.commit ?? 'no commit'}, not the reviewed commit ${cr.commit_full}; it can't be shown.`);
  }
  // s9 (cold review): a diff with no changed files has nothing to review.
  if (diff && (!Array.isArray(diff.files) || diff.files.length === 0)) {
    out.push(`The desktop helper's diff against ${diff.base_commit ?? 'no base'} has no changed files; there is nothing to review.`);
  }
  const byPath = new Map((diff && Array.isArray(diff.files) ? diff.files : []).map((f) => [f?.path, f]));
  (Array.isArray(cr.notes) ? cr.notes : []).forEach((note, i) => {
    if (!text(note?.path) || !LINE_NO(note?.line)) { out.push(`Fix notes[${i}]: it needs path and line (1 or more).`); return; }
    if (!text(note.problem_label) || !text(note.text)) out.push(`Fix notes[${i}]: it needs a problem label and its text.`);
    const f = diff && byPath.get(note.path);
    // A note off a changed line is shown apart (notesOffChange), not refused: the diff arrives after the review.
    if (f && noteOnChange(f, note) && f.status === 'added' && text(note.text) && /\n/.test(note.text.trim())) {
      out.push(`Fix notes[${i}]: a note on an added file is one line.`);
    }
  });
  if (text(cr.superseded_by) && !/^[0-9a-f]{7,40}$/.test(cr.superseded_by)) out.push('Fix superseded_by: the newer commit hash.');
  return out;
}

/**
 * s9 (cold review, A6): the notes that don't sit on a changed line of the helper's diff, each with why. The diff
 * arrives after the review is recorded, so these can't be refused at record time; the page shows them apart, and
 * Claude records the review again to move them. Empty without a diff.
 */
export function notesOffChange(cr) {
  const diff = cr?.diff && typeof cr.diff === 'object' && Array.isArray(cr.diff.files) ? cr.diff : null;
  if (!diff) return [];
  const byPath = new Map(diff.files.map((f) => [f?.path, f]));
  return (Array.isArray(cr.notes) ? cr.notes : []).flatMap((note) => {
    if (!text(note?.path) || !LINE_NO(note?.line)) return [];
    const f = byPath.get(note.path);
    if (!f) return [{ note, why: `${note.path} isn't in the diff.` }];
    if (!noteOnChange(f, note)) return [{ note, why: `Line ${note.line} of ${note.path} isn't a changed line.` }];
    return [];
  });
}

/** A file's problem labels, from the notes on it, in the order they first appear (7b.1 s9: no per-file list now). */
export const fileProblemLabels = (cr, path) => [...new Set((Array.isArray(cr?.notes) ? cr.notes : [])
  .filter((n) => n?.path === path && text(n?.problem_label)).map((n) => n.problem_label))];

// ---------------------------------------------------------------------------
// result lines, in today's shape: "<word> <id>[ <outcome>][: <text>]"
// ---------------------------------------------------------------------------

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SIM_ID = /^sim-[a-z0-9-]{1,40}$/;

/** One line, at most LINE_TEXT_MAX characters, or '' for nothing. */
export const lineText = (t) => {
  const s = String(t ?? '').replace(/\s+/g, ' ').trim();
  // Cut text ends with "…", still within the cap (A7).
  return s.length <= LINE_TEXT_MAX ? s : `${s.slice(0, LINE_TEXT_MAX - 1).trimEnd()}…`;
};

// s28: `simulated` prefixes SIMULATION on a real link id too: a pretend page's lines (its link is a real one).
function line(word, id, rest = '', simulated = false) {
  const simId = SIM_ID.test(String(id));
  if (!UUID.test(String(id)) && !simId) throw new Error(`not a link id: ${id}`);
  return `${simId || simulated ? 'SIMULATION ' : ''}${word} ${id}${rest}`;
}
const withText = (lead, t) => (lineText(t) ? `${lead}: ${lineText(t)}` : lead);

export const runLine = (id, simulated) => line('run', id, '', simulated);
export const runCancelledLine = (id, reason, simulated) => line('run', id, withText(' cancelled', reason), simulated);
export const runResentLine = (id, simulated) => line('run', id, ' resent', simulated);
// 7b.1 s7: option B's resend at a retyped count, and a logic run's Check results (contract 6, 7).
export const runRetriedLine = (id, count, simulated) => line('run', id, ` resent at count ${count}`, simulated);
export const runCheckResultsLine = (id, simulated) => line('run', id, ' check results', simulated);
// 7b.1 s8: the logic run's first request; run-pages' /deploy-count line.
export const runDeployCountLine = (id, simulated) => line('run', id, ' deploy and count', simulated);
// A correction page's Approve runs its reruns, not the write (s12b): its own word. A write approval stays runLine.
export const runRerunsLine = (id, simulated) => line('run', id, ' reruns', simulated);
// s30: `simulated` as runLine's, for a pretend check run (its link is a real one).
export function checkLine(id, { job, at_goal: goal, at_backup: backup, neither }, simulated = false) {
  return line('check', id, ` done: job ${lineText(job) || 'unknown'}; ${n(goal)} at goal, ${n(backup)} at backup, ${n(neither)} neither`, simulated);
}
export const reviewReviewedLine = (id) => line('review', id, ' reviewed');
export function reviewQuestionLine(id, question) {
  if (!lineText(question)) throw new Error('a question needs its text');
  return line('review', id, withText(' question', question));
}
/**
 * s17: the parts of a write's outcome (switchboard_run_requests.outcome, 254) the page shows, and nothing else. Its
 * shape belongs to the data runs thread; a part that is missing or malformed is left out, never guessed:
 *   changed  a count (an integer, 0 or more): "Changed: N records"
 *   rows     [{label, before, goal, after, knock_on?}]: a table, knock-on rows last, each cell a number or short text
 *   stopped  {already_changed (a count), saved_on_pc (text, or a list of text), next (one sentence), by_step
 *            ({step, object}, short text)}: on a stop, what already changed, what is saved on the PC, what to do next and
 *            where it stopped (s32, item d)
 *   skipped  [{kind, count}]: kind short text, count a count; one row each (s32, item d)
 *   job, input, class_kept  a logic run's batch job {batches_done, batches, errors}, ids or search, and {name, why} (s40, O36)
 *   id_file, remove  a logic write's Id file (deleted, left, none), a removal page's {removed, test_count, id_file} (s40b)
 *   stopped.fresh, stopped.left_out  a stop before the write's fresh count (7b.1 s7) and (2.rp1, Q52) every record a
 *            resend won't write, [{Id, kind, changed_by, changed_at}] ([] when absent or malformed)
 *   resend   (2.rp1, Q42) a resend's own outcome {backup_retaken, count, left_out}
 * Counts, Ids and names only, never field values. Null when there is nothing to show.
 */
export function outcomeView(outcome) {
  if (!isPlain(outcome)) return null;
  const count = (v) => (Number.isInteger(v) && v >= 0 ? v : null);
  const cell = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v.length <= 200 ? v : null);
  const text = (v) => (typeof v === 'string' && v.trim() && v.length <= 500 ? v : null);
  const short = (v) => (typeof v === 'string' && v.trim() && v.length <= SHORT_TEXT_MAX ? v : null);
  const changed = count(outcome.changed);
  const rows = (Array.isArray(outcome.rows) ? outcome.rows : [])
    .filter((row) => row && typeof row === 'object' && text(row.label))
    .map((row) => ({ label: row.label, before: cell(row.before), goal: cell(row.goal), after: cell(row.after), knock_on: row.knock_on === true }));
  // Knock-on rows last, each group in its own order.
  const ordered = [...rows.filter((row) => !row.knock_on), ...rows.filter((row) => row.knock_on)];
  const s = isPlain(outcome.stopped) ? outcome.stopped : null;
  const saved = s ? (Array.isArray(s.saved_on_pc) ? s.saved_on_pc : [s.saved_on_pc]).map(text).filter(Boolean) : [];
  // s32 (item d): one sentence of at most 200 characters, and where it stopped; anything else is left out.
  const next = s && typeof s.next === 'string' && s.next.trim() && s.next.length <= 200 && !/\n/.test(s.next) ? s.next.trim() : null;
  const byStep = s && isPlain(s.by_step) && short(s.by_step.step) && short(s.by_step.object)
    ? { step: s.by_step.step, object: s.by_step.object } : null;
  // 7b.1 s7 (contract 6, option B): a stop before the write, with the fresh count and whether it is inside the tolerance.
  const f = s && isPlain(s.fresh) ? s.fresh : null;
  const fresh = f && count(f.count) !== null && typeof f.inside_tolerance === 'boolean' ? { count: f.count, inside_tolerance: f.inside_tolerance } : null;
  // 2.rp1 (contract 6, Q52): every record the resend won't write, with who changed it and when; drawn whole or not at all.
  const leftOut = s && leftOutProblem(s.left_out) === null ? s.left_out.map(leftOutRow) : [];
  const stopped = s && (count(s.already_changed) !== null || saved.length || next || byStep || fresh || leftOut.length)
    ? { already_changed: count(s.already_changed), saved_on_pc: saved, next, by_step: byStep, fresh, left_out: leftOut } : null;
  // 2.rp1 (contract 6, Q42): a resend's own outcome, {backup_retaken, count, left_out}.
  const rs = isPlain(outcome.resend) ? outcome.resend : null;
  const resend = rs && resendResultProblem(rs) === null
    ? { backup_retaken: rs.backup_retaken, count: rs.count, left_out: rs.left_out.map(leftOutRow) } : null;
  const skipped = (Array.isArray(outcome.skipped) ? outcome.skipped : [])
    .filter((k) => isPlain(k) && short(k.kind) && count(k.count) !== null)
    .map((k) => ({ kind: k.kind, count: k.count }));
  // s40 (O36): a logic run's batch job, how its class got its records, and a class it kept after a stop or failure.
  // 7b.1 s8 (contract 7): the Start request's job {id, started_at}, which Check results reads; the counts when given.
  const j = isPlain(outcome.job) ? outcome.job : null;
  const jobCounts = j && ['batches_done', 'batches', 'errors'].every((k) => count(j[k]) !== null) && j.batches_done <= j.batches
    ? { batches_done: j.batches_done, batches: j.batches, errors: j.errors } : null;
  const jobId = j && typeof j.id === 'string' && /^[A-Za-z0-9]{15,18}$/.test(j.id) ? { id: j.id, started_at: typeof j.started_at === 'string' && !Number.isNaN(Date.parse(j.started_at)) ? j.started_at : null } : null;
  const job = jobCounts || jobId ? { id: null, started_at: null, batches_done: null, batches: null, errors: null, ...jobId, ...jobCounts } : null;
  const input = ['ids', 'search'].includes(outcome.input) ? outcome.input : null;
  const classKept = classKeptProblem(outcome.class_kept) === null ? { name: outcome.class_kept.name, why: outcome.class_kept.why.trim() } : null;
  // s40b: the Id file's state on a logic write, and a removal page's remove {removed, test_count, id_file}.
  const idFile = ID_FILE_STATES.includes(outcome.id_file) ? outcome.id_file : null;
  const rm = isPlain(outcome.remove) ? outcome.remove : null;
  // s43b: and what find_kept_class found already gone (263), empty when the run didn't say.
  const remove = rm && removeResultProblem(rm) === null
    ? { removed: [...rm.removed], already_gone: [...(rm.already_gone ?? [])], test_count: rm.test_count, id_file: rm.id_file } : null;
  if (changed === null && !ordered.length && !stopped && !skipped.length && !job && !input && !classKept && !idFile && !remove && !resend) return null;
  return { changed, rows: ordered, stopped, skipped, job, input, class_kept: classKept, id_file: idFile, remove, resend };
}

/** 2.rp1 (contract 6, Q52): the kinds of record a resend leaves out, and the most a list may hold. */
export const LEFT_OUT_KINDS = ['gone', 'edited', 'new', 'unknown'];
export const LEFT_OUT_MAX = 10_000;
const LEFT_OUT_KEYS = ['Id', 'kind', 'changed_by', 'changed_at'];
const SF_RECORD_ID = /^[A-Za-z0-9]{15}([A-Za-z0-9]{3})?$/;
// s18c (Alex): Z, +HH:MM, or Salesforce's +HHMM (2026-11-23T14:02:11.000+0000).
const ISO_AT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:?\d{2})$/;
/**
 * 2.rp1 (contract 6, Q52): why a left-out list can't be kept, or null. A list of at most LEFT_OUT_MAX records, each
 * exactly {Id (a Salesforce Id), kind (LEFT_OUT_KINDS), changed_by (a name or a User Id, 1 to 120 characters),
 * changed_at (an ISO time)}. The runner refuses a report that breaks it; the page draws only a list that keeps it.
 */
export function leftOutProblem(list, where = 'left_out') {
  if (!Array.isArray(list) || list.length > LEFT_OUT_MAX) return `${where} must be a list of at most ${n(LEFT_OUT_MAX)} records.`;
  const i = list.findIndex((x) => !isPlain(x) || Object.keys(x).some((k) => !LEFT_OUT_KEYS.includes(k))
    || typeof x.Id !== 'string' || !SF_RECORD_ID.test(x.Id) || !LEFT_OUT_KINDS.includes(x.kind)
    || typeof x.changed_by !== 'string' || !x.changed_by.trim() || x.changed_by.length > 120
    || typeof x.changed_at !== 'string' || !ISO_AT.test(x.changed_at) || Number.isNaN(Date.parse(x.changed_at)));
  return i < 0 ? null
    : `${where}[${i}] must be {Id (a 15 or 18 character Salesforce Id), kind (gone, edited, new or unknown), changed_by (a name or a User Id, 1 to 120 characters), changed_at (an ISO time)}.`;
}
/**
 * s18c (cold review): changed_at in the strict ES form every browser parses: milliseconds as 3 digits and the offset
 * as +HH:MM, so Salesforce's .000+0000 (which V8 reads and Safari may not) shows as a time, not raw text.
 */
export function isoStrict(at) {
  const m = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d{1,6}))?(Z|[+-]\d{2}:?\d{2})$/.exec(at);
  if (!m) return at;
  const ms = m[2] ? `.${m[2].padEnd(3, '0').slice(0, 3)}` : '';
  const off = m[3] === 'Z' ? 'Z' : `${m[3].slice(0, 3)}:${m[3].slice(-2)}`;
  return `${m[1]}${ms}${off}`;
}
const leftOutRow = (x) => ({ ...x, changed_at: isoStrict(x.changed_at) });
/** 2.rp1 (contract 6, Q42): why a resend's outcome {backup_retaken, count, left_out} can't be kept, or null. */
export function resendResultProblem(r, where = 'resend') {
  if (!isPlain(r) || Object.keys(r).some((k) => !['backup_retaken', 'count', 'left_out'].includes(k))
      || typeof r.backup_retaken !== 'boolean' || !checkCount(r.count)) {
    return `${where} must be {backup_retaken (true or false), count (the count it was sent at, a whole number), left_out (the records it left out)}.`;
  }
  return leftOutProblem(r.left_out, `${where}.left_out`);
}

/**
 * 7b.1 s7 (contract 6): the fresh count a data operation's stop before the write reported: {count, inside_tolerance},
 * else null. Only on a data operation whose run ended and changed nothing, and while its checks are in date. 2.rp1
 * (contract revision 19): the stopped run's page no longer takes the count; it says a resend link takes it.
 */
export function freshRetry(r, run, outcome, now = Date.now()) {
  if (r?.page !== 'dataop' || !runEnd(run) || pageExpired(r, now)) return null;
  const s = outcomeView(outcome)?.stopped;
  if (!s?.fresh || (s.already_changed !== null && s.already_changed !== 0)) return null;
  return s.fresh;
}

/**
 * 2.rp1 (contract revision 19): a resend link's stop, from the preview's resend {action_id, outcome, current}:
 * {count, inside_tolerance, left_out, current}, or null when it is no resend link or its stop isn't one that may be
 * resent. current is false once another run replaced that stop (switchboard_resend_stop), and then nothing is offered.
 */
export function resendStop(resend) {
  if (!isPlain(resend)) return null;
  const s = outcomeView(resend.outcome)?.stopped;
  if (!s?.fresh || (s.already_changed !== null && s.already_changed !== 0)) return null;
  return { ...s.fresh, left_out: s.left_out, current: resend.current === true };
}

/**
 * s18d: a resend link's request as its page shows it: every count is the stop's fresh count, not the approved one, so
 * the page never says the count Alex must not type. counts, the manifest's records count and the type_count and write
 * steps' words take it (the module's own resend words wait on 2.sw7); resend_shown makes "Known before you send" and
 * "After you send". Display only: the page's checks and its fingerprint use the stored request.
 */
export function resendShown(r, count) {
  if (!isPlain(r) || !checkCount(count)) return r;
  // The number on its own: not inside a longer one ("145", "1,450", "3.45", "10:45", "tix-45a"), though a comma or a
  // full stop may follow it ("count, 45, in", "the count, 45."). Both total and expected, when they differ.
  const olds = [...new Set([r.counts?.total, r.counts?.expected].filter(Number.isInteger))];
  const at = olds.length ? new RegExp(`(?<![\\w.:-]|\\d,)(?:${olds.map(n).join('|')})(?![\\w:-]|[.,]\\d)`, 'g') : null;
  const swap = (t) => (at && typeof t === 'string' ? t.replace(at, n(count)) : t);
  const counts = isPlain(r.counts) ? { ...r.counts, expected: count, ...(r.counts.total !== undefined ? { total: count } : {}) } : r.counts;
  const m = isPlain(r.manifest) ? r.manifest : null;
  const manifest = m ? { ...m,
    ...(isPlain(m.counts) && m.counts.records !== undefined ? { counts: { ...m.counts, records: count } } : {}),
    ...(Array.isArray(m.steps) ? { steps: m.steps.map((s) => (isPlain(s) && ['type_count', 'write'].includes(s.code) ? { ...s, text: swap(s.text) } : s)) } : {}) } : r.manifest;
  // The headline names the count too ("UPDATES 45 LIVE GIFTS"); the selection's own words (the Ids listed) stay.
  return { ...r, headline: swap(r.headline), counts, manifest, resend_shown: true };
}

/**
 * 2.rp1 (hub m65): why a stop before the write stopped, in neutral words, inside the tolerance or not: some records
 * changed after the pre-check, so the count no longer matches (never who changed them; the list, when there is one,
 * says that, and comes after this), then the fresh count against the tolerance.
 */
export const STOP_CHANGED = 'Some records changed after the pre-check, so the count no longer matches.';
export function stopReason(fresh, leftOut) {
  if (!fresh) return null;
  const found = `The checks found ${n(fresh.count)} ${fresh.count === 1 ? 'record' : 'records'} now, ${fresh.inside_tolerance ? 'inside' : 'OUTSIDE'} the failure tolerance.`;
  const listed = Array.isArray(leftOut) && leftOut.length ? ' They are listed below.' : '';
  return `${STOP_CHANGED}${listed} ${found}`;
}

/**
 * 7b.1 s7 (contract 7): the logic run's third request, "Check results": read the job by Id, read back what
 * operation.writes declared, remove the class and its test, delete the Id file. Its run comes back in the preview as
 * check_results {consumed_at, picked_up_at, finished_at, status, ok, pass, summary, failure_reason, not_started,
 * found}, found being the result's check_results {job: {status, batches_done, batches, errors}, read_back: {checked,
 * matched}, removed: [names], id_file}. 7b.2 supplies found; until it does the page shows how the run ended only.
 */
export function checkResultsFound(found) {
  if (!isPlain(found)) return null;
  const count = (v) => Number.isInteger(v) && v >= 0;
  const j = isPlain(found.job) ? found.job : null;
  const job = j && CHECK_JOBS.includes(j.status) && ['batches_done', 'batches', 'errors'].every((k) => count(j[k])) ? { ...j } : null;
  const rb = isPlain(found.read_back) && count(found.read_back.checked) && count(found.read_back.matched)
    ? { checked: found.read_back.checked, matched: found.read_back.matched } : null;
  const removed = Array.isArray(found.removed) && found.removed.every((x) => text(x) && x.length <= 120) ? [...found.removed] : null;
  const idFile = ID_FILE_STATES.includes(found.id_file) ? found.id_file : null;
  return job || rb || removed || idFile ? { job, read_back: rb, removed, id_file: idFile } : null;
}

/**
 * Whether a logic data operation's page offers "Check results": its run ended having started the batch (its outcome
 * has a job), and no Check results run is waiting, running or has passed. 'offer', 'again' (the last one failed or
 * never started), or null.
 */
export function checkResultsOffer(r, run, outcome, cr) {
  // 7b.1 s8: Check results reads the job by its Id (outcome.job.id), as the database requires.
  if (!isLogic(r) || r?.page !== 'dataop' || !runEnd(run) || !outcomeView(outcome)?.job?.id) return null;
  if (!cr) return 'offer';
  if (notStarted(cr)) return 'again';
  const end = runEnd(cr);
  if (!end) return null;
  // Only a pass ends it, as consume refuses only after one; a run that finished with no pass may be asked again.
  return end.state === 'pass' ? null : 'again';
}

/**
 * 7b.1 s8 (contract 7): the code checks Deploy and count reports, PASS or FAIL each, before anything writes: the
 * commit on GitHub (before the deploy), then the class and its -meta.xml read back against the files at the commit.
 */
export const CODE_CHECKS = {
  on_github: { pass: 'The reviewed commit is on GitHub, not only on your PC', fail: 'The reviewed commit is not on GitHub' },
  class: { pass: 'The class read back from production matches the class at the reviewed commit',
    fail: "The class read back from production doesn't match the class at the reviewed commit" },
  meta_xml: { pass: "The class's -meta.xml read back (API version, status) matches the one at the reviewed commit",
    fail: "The class's -meta.xml read back (API version, status) doesn't match the one at the reviewed commit" },
};
/**
 * What the Deploy and count run found, the preview's deploy_count.found (its result.deploy_count; 7b.2 supplies it):
 * {count, checks: [{check: on_github | class | meta_xml, pass, detail?}]}, or null. Unknown checks are left out.
 */
export function deployCountFound(found) {
  if (!isPlain(found)) return null;
  const count = checkCount(found.count) ? found.count : null;
  const checks = (Array.isArray(found.checks) ? found.checks : [])
    .filter((c) => isPlain(c) && Object.hasOwn(CODE_CHECKS, c.check) && typeof c.pass === 'boolean')
    // s8b: worded by its result, so a FAIL never reads "matches".
    .map((c) => ({ check: c.check, words: CODE_CHECKS[c.check][c.pass ? 'pass' : 'fail'], pass: c.pass, detail: text(c.detail) && c.detail.length <= 300 ? c.detail.trim() : null }));
  // s8b (hub m4): deployed, the class went to production (true only when the run says so).
  return count !== null || checks.length ? { count, checks, deployed: found.deployed === true } : null;
}
/**
 * 7b.1 s8b (hub m4): a Deploy and count that deployed the class while no outcome is recorded (no Start ended): the
 * class and its test are in production until removed. switchboard_deploy_count_deployed is the database's same rule.
 * Null once an outcome is recorded (classKeptLine applies) or on any other page. The page can't see a removal page's
 * run, so it says "until removed"; what comes next follows logicPhase (Start offered, or not).
 */
export function deployCountClassLine(r, outcome, dc) {
  if (!isLogic(r) || r?.page !== 'dataop' || outcomeView(outcome) || !deployCountFound(dc?.found)?.deployed) return null;
  const lead = `temporary class ${className(r)} and its test class were deployed to production by Deploy and count, and stay there until removed`;
  const step = logicPhase(r, dc);
  return step?.phase === 'start' && !step.moved
    ? `${lead}: Start runs the batch with them; if it doesn't, they need removing, by "Remove the temporary code", as its own run.`
    : `${lead}: Start isn't offered, so they need removing, by "Remove the temporary code", as its own run (or Deploy and count again, if it is offered).`;
}
/**
 * 7b.1 s8 (contract 7): where an unused logic data operation's link stands, from its Deploy and count run (the
 * preview's deploy_count): {phase: 'deploy', again} offers Deploy and count (none yet, or the last didn't pass or never
 * started); {phase: 'deploy_waiting'} while it waits or runs; {phase: 'start', count, moved} once it passed, when Start
 * takes the typed count (moved: the count found isn't the page's, or none was found, so Start isn't offered). A pass
 * counts only with every code check reported and passed, as consume requires. A plain simulation records no run, so
 * it goes straight to Start, as the database lets it. Null on any other page.
 */
export function logicPhase(r, dc) {
  if (!isLogic(r) || r?.page !== 'dataop') return null;
  if (r.simulation === true && !isPretendRequest(r)) return { phase: 'start', count: shownTotal(r), moved: false };
  if (!isPlain(dc) || notStarted(dc)) return { phase: 'deploy', again: isPlain(dc) };
  const end = runEnd(dc);
  if (!end) return { phase: 'deploy_waiting' };
  const found = deployCountFound(dc.found);
  const checksPass = Object.keys(CODE_CHECKS).every((k) => found?.checks.some((c) => c.check === k && c.pass))
    && !found?.checks.some((c) => !c.pass);
  if (end.state !== 'pass' || !checksPass) return { phase: 'deploy', again: true };
  const count = found?.count ?? null;
  return { phase: 'start', count, moved: count === null || count !== shownTotal(r) };
}
/**
 * 7b.1 s8 (contract 6, option B): a data operation resent at a new count took a fresh backup in the same request; the
 * page says so, from the link's run's count (the resend's payload): retaken once the run passed, until then that it
 * retakes it (it may still stop before the backup). Null otherwise.
 */
export function backupRetakenLine(r, run) {
  if (r?.page !== 'dataop' || !Number.isInteger(run?.count)) return null;
  if (runEnd(run)?.state === 'pass') {
    return `Sent again at count ${n(run.count)}, so the backup was retaken: the run backed up every record selected then, just before the write, and the undo restores from that latest backup.`;
  }
  return `Sent again at count ${n(run.count)}: this run retakes the backup of every record selected then, just before the write, and the undo restores from that latest backup.`;
}

/** s32 (item d): the longest short text an outcome name may be (a step, an object, a kind of skip). */
export const SHORT_TEXT_MAX = 80;
/** s32 (item e): Salesforce's job states, and none for a small run with no job (258 takes the same list). */
export const CHECK_JOBS = ['Queued', 'Preparing', 'Processing', 'Holding', 'InProgress', 'Completed', 'Failed', 'Aborted', 'none'];
/** s32 (item e): the largest count a check reports, as 258's nine-digit rule. */
export const CHECK_COUNT_MAX = 999_999_999;
const checkCount = (v) => Number.isInteger(v) && v >= 0 && v <= CHECK_COUNT_MAX;

/**
 * s32 (item e): why a check's result {job, at_goal, at_backup, neither} can't be kept, or null. job one of CHECK_JOBS;
 * each count a whole number, 0 to CHECK_COUNT_MAX; nothing else. The runner refuses it before anything is stored, and
 * 258's switchboard_record_run_outcome refuses the same shapes.
 */
export function checkResultProblem(c) {
  const keys = ['job', 'at_goal', 'at_backup', 'neither'];
  if (!isPlain(c) || Object.keys(c).length !== keys.length || !keys.every((k) => Object.hasOwn(c, k))) {
    return 'check must be {job, at_goal, at_backup, neither}, nothing else.';
  }
  if (!CHECK_JOBS.includes(c.job)) return `check.job must be one of ${CHECK_JOBS.join(', ')}.`;
  if (!['at_goal', 'at_backup', 'neither'].every((k) => checkCount(c[k]))) {
    return `check.at_goal, at_backup and neither must each be a whole number from 0 to ${CHECK_COUNT_MAX.toLocaleString('en-US')}.`;
  }
  return null;
}

/** s32 (item e): a check page's stored outcome {check: {...}} to draw, or null when it is absent or malformed. */
export const checkOutcomeView = (outcome) =>
  (isPlain(outcome) && Object.keys(outcome).length === 1 && checkResultProblem(outcome.check) === null ? { ...outcome.check } : null);

export function reviewChangesLine(id, change) {
  if (!lineText(change)) throw new Error('changes required needs the change');
  return line('review', id, withText(' changes required', change));
}
