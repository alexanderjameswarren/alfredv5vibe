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
export const OPERATIONS = ['update', 'insert', 'upsert', 'delete', 'undelete', 'multi', 'logic', 'remove_class'];
export const isRemovalPage = (r) => r?.page === REMOVE_CLASS_PAGE;
/** s40b: the removal page removes the class (and maybe the file) or only the file, by its steps. */
const removesClass = (r) => (Array.isArray(r?.steps) ? r.steps : []).some((s) => s?.code === 'remove_class');
const removesFile = (r) => (Array.isArray(r?.steps) ? r.steps : []).some((s) => s?.code === 'delete_id_file');
/** s40 (O33): a logic run's pre-check and data operation steps, in order; count_search and upload_ids by input (O38). */
export const LOGIC_PRECHECK_STEPS = ['count_filter', 'login_can_change', 'list_automation', 'save_backup', 'confirm_sandbox_code', 'run_sandbox_tests',
  'create_test', 'rehearse_operation', 'check_predicted', 'check_search_count', 'rehearse_remove', 'delete_test'];
const LOGIC_ONLY_STEPS = ['confirm_sandbox_code', 'run_sandbox_tests', 'check_predicted', 'check_search_count', 'rehearse_remove',
  'validate_class', 'deploy_class', 'confirm_reviewed_code', 'count_search', 'upload_ids', 'remove_class', 'delete_id_file'];
// s40b: the Id file is a ContentVersion, which the destructive deploy can't remove, so delete_id_file is its own step.
export function logicDataopSteps(input) {
  return ['still_match_backup', 'login_can_write', 'automation_unchanged', 'validate_class', 'deploy_class', 'confirm_reviewed_code', 'type_count',
    ...(input === 'search' ? ['count_search'] : []), ...(input === 'ids' ? ['upload_ids'] : []), 'write', 'read_back', 'remove_class',
    ...(input === 'ids' ? ['delete_id_file'] : []), 'save_results'];
}
/** s40b: "dataop-ids:<Class>:<run key>", the run key the logic run's tag (the removal page's removal_of.run_tag). */
export const idFileName = (r) => `dataop-ids:${r?.operation?.class?.name ?? '?'}:${(r?.page === REMOVE_CLASS_PAGE ?r?.removal_of?.run_tag : r?.run_tag) ?? '?'}`;
/** s40 (O38): the most records a logic run hands its class as Ids; above it the class finds its own. */
export const LOGIC_IDS_MAX = 50_000;
export const isLogic = (r) => r?.operation?.kind === 'logic';
export const ORG_TYPES = ['production', 'sandbox'];
export const PHASE_STATES = ['passed', 'waiting', 'not_started', 'interrupted'];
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
  records_filter: ['count', 'backup', 'sample', 'rehearsal'],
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
  rehearsal: ['create_test', 'rehearse_operation', 'rehearse_undo', 'delete_test'],
  code_review: [],
  // s40 (O39): a logic run's sandbox tests, with the sandbox's code they ran on.
  tests: ['confirm_sandbox_code', 'run_sandbox_tests'],
};
/** s40 (O33): a logic run's rehearsal is the last six of its pre-check; it has no rehearse_undo. */
const LOGIC_REHEARSAL = LOGIC_PRECHECK_STEPS.slice(-6);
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
  const out = [...new Set(reruns.flatMap((c) => (isLogic(r) && c === 'rehearsal' ? LOGIC_REHEARSAL : CHECK_STEPS[c] ?? [])))];
  // A logic run selects by a filter only, so it never counts a list (cold review).
  return isLogic(r) ? out.filter((c) => c !== 'count_listed') : out;
};
/**
 * s38 (O25): the steps only a delete's or an undelete's pre-check lists (the data runs thread's codes). A delete
 * checks login_can_delete in place of login_can_change; an undelete keeps login_can_change, in a restore's words.
 */
export const DELETE_PRECHECK_STEPS = ['count_children', 'check_blanked_links', 'check_blocking_links', 'login_can_delete'];
export const UNDELETE_PRECHECK_STEPS = ['check_in_bin', 'check_parents_exist', 'check_unique_unused'];
/** s38: the check each of those codes reruns with, for a correction (count, or login). */
const KIND_STEP_CHECKS = {
  count_children: 'count', check_blanked_links: 'count', check_blocking_links: 'count', login_can_delete: 'login',
  check_in_bin: 'count', check_parents_exist: 'count', check_unique_unused: 'count',
};
/** The steps a correction runs again, as codes, for its "This run will:"; s40: a logic request's (`r`) its own. */
export const rerunSteps = (editKind, r) => correctionCodes(r, editKind);

const n = (v) => (typeof v === 'number' ? v.toLocaleString('en-US') : '?');
const plural = (v, one, many = `${one}s`) => (v === 1 ? one : many);
const recs = (v) => `${n(v)} ${plural(v, 'record')}`;
/** "A, B and C". */
const andList = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
/** s38: the operation's records as people say them. s43b (the hub's rule): "Gift (Gift__c) records". */
const objectWords = (r) => `${objectOr(r?.operation, 'these')} records`;
/** s43b: objectName, or `none` when the operation names no object at all. */
const objectOr = (o, none) => (typeof o?.object === 'string' && o.object.trim() ? objectName(o) : none);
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
/** "Fills AccountId from step 1 (Accounts) and Contact__c from step 2 (Contacts), by the Id map on your PC.", or ''. */
function refLinks(refs, steps) {
  if (!Array.isArray(refs) || !refs.length || !refs.every((x) => typeof x === 'string' && REF_COLUMN.test(x))) return '';
  const parts = refs.map((x) => {
    const [, field, k] = REF_COLUMN.exec(x);
    return `${field} from step ${k} (${pluralLabel(Array.isArray(steps) ? steps[Number(k) - 1] : undefined)})`;
  });
  return `Fills ${andList(parts)}, by the Id map on your PC.`;
}
/** s40 (O31): a logic run's fields as people read them ("Stage__c and Amount__c"), its class, its removal test. */
const fieldWords = (op) => (Array.isArray(op?.fields) && op.fields.length ? andList(op.fields) : '?');
const classOf = (r) => (isPlain(r?.operation?.class) ? r.operation.class : {});
const className = (r) => classOf(r).name ?? '?';
const removalTest = (r) => r?.temp_code?.removal_test ?? '?';
const shortCommit = (c) => (typeof c === 'string' ? c.slice(0, 7) : '?');
// upsert_undo: an upsert's undo deletes what it created and puts the updated records back.
const LOGIN_VERBS = { update: 'update', insert: 'create', upsert: 'create and update', delete: 'delete', undelete: 'restore', upsert_undo: 'delete and update' };
/** "Before the write", the first step: what must still be true depends on the operation, with the request's counts. */
function firstBeforeWrite(r) {
  const c = r?.counts ?? {};
  switch (r?.operation?.kind) {
    case 'insert':
    case 'multi': return 'Confirm none of the rows already exists.';
    case 'upsert': return `Confirm the ${recs(c.update)} to update still ${plural(c.update, 'matches', 'match')} the backup, and the ${n(c.create)} to create still ${plural(c.create, "doesn't", "don't")} exist.`;
    case 'undelete': return `Confirm the ${recs(c.expected)} ${plural(c.expected, 'is', 'are')} still in the recycle bin.`;
    default: return 'Confirm the records still match the backup.';
  }
}

/**
 * "Before the write": the login check names the field an update changes, what the other kinds do, and in a run
 * across several objects each object, grouped by what is done to it ("create Accounts, Contacts and Opportunities").
 */
/** What an undo does, by the run's operation: it puts an update back, restores a delete, deletes what was created. */
const UNDO_KINDS = { update: 'update', delete: 'undelete', undelete: 'delete', insert: 'delete', upsert: 'upsert_undo' };
function loginCanWrite(op) {
  if (op?.kind === 'multi') {
    const byVerb = new Map();
    (Array.isArray(op.steps) ? op.steps : []).forEach((s) => {
      const verb = LOGIN_VERBS[s?.kind] ?? 'update';
      const list = byVerb.get(verb) ?? [];
      if (!list.includes(stepObjectName(s))) list.push(stepObjectName(s));
      byVerb.set(verb, list);
    });
    return `Confirm the login can still ${[...byVerb].map(([verb, objs]) => `${verb} ${andList(objs)}`).join(', and ') || 'write'}.`;
  }
  if (op?.kind === 'logic') return `Confirm the login can still update ${fieldWords(op)} on ${objectOr(op, 'these')} records.`;
  return op?.field && (op.kind ?? 'update') === 'update'
    ? `Confirm the login can still update the ${op.field} field.`
    : `Confirm the login can still ${LOGIN_VERBS[op?.kind] ?? 'update'} ${objectOr(op, 'these')} records.`;
}

/**
 * Every step code, the group and org it belongs to, and its fixed statement. The request sends codes; the tool and
 * the page turn them into these sentences, so no step text is ever typed. Each is a statement, never a question.
 */
export const STEPS = {
  // Pre-check page, production reads.
  count_listed: { group: 'Production pre-check', org: 'production', text: (s, r) => `Count how many of the ${recs(r.counts?.expected)} listed still exist.` },
  count_filter: { group: 'Production pre-check', org: 'production', text: (s, r) => `Count what the filter matches now, against diagnosis's expected ${n(r.counts?.expected)}.` },
  // s38 (O25): never the update's words on a delete or an undelete.
  login_can_change: { group: 'Production pre-check', org: 'production', text: (s, r) => {
    const k = r.operation?.kind;
    if (k === 'delete') return `Check the login doing the delete may delete ${objectWords(r)}.`;
    if (k === 'undelete') return `Check the login doing the restore may restore ${objectWords(r)} from the recycle bin.`;
    if (k === 'logic') return `Check the login doing the run may change ${fieldWords(r.operation)} on ${objectWords(r)}.`;
    return `Check the login doing the update may change ${r.operation?.field ?? 'the field'}.`;
  } },
  // s38 (O25): a delete's pre-check (the data runs thread's codes), each in its own words.
  count_children: { group: 'Production pre-check', org: 'production', text: (s, r) => `Count the child records that would be deleted with the ${recs(r.counts?.expected)}.` },
  check_blanked_links: { group: 'Production pre-check', org: 'production', text: () => 'Count the links on other records that the delete would leave blank.' },
  check_blocking_links: { group: 'Production pre-check', org: 'production', text: () => 'Count the links on other records that would stop the delete.' },
  login_can_delete: { group: 'Production pre-check', org: 'production', text: (s, r) => `Check the login doing the delete may delete ${objectWords(r)}.` },
  // s38 (O25): an undelete's pre-check.
  check_in_bin: { group: 'Production pre-check', org: 'production', text: (s, r) => `Confirm the ${recs(r.counts?.expected)} ${plural(r.counts?.expected, 'is', 'are')} still in the recycle bin, and read the days left before Salesforce empties it.` },
  check_parents_exist: { group: 'Production pre-check', org: 'production', text: () => 'Confirm the parent record each one points at still exists, so it can come back.' },
  check_unique_unused: { group: 'Production pre-check', org: 'production', text: () => 'Confirm no live record now holds a unique value one of them had, which would stop the restore.' },
  list_automation: { group: 'Production pre-check', org: 'production', text: () => 'List the triggers and flows that fire on save.' },
  save_backup: { group: 'Production pre-check', org: 'production', text: () => "Save the records' current values to your PC as the backup, and send one sample record to Alfred." },
  // Pre-check page, sandbox rehearsal.
  create_test: { group: 'Sandbox rehearsal', org: 'sandbox', text: (s, r) => {
    const made = isFilter(r) ? "Create 3 TEST records that match the filter and 1 that doesn't" : 'Create 3 TEST records like the sample';
    // s38: an undelete rehearses on records in the recycle bin.
    return r.operation?.kind === 'undelete' ? `${made}, and delete them to the recycle bin.` : `${made}.`;
  } },
  rehearse_operation: { group: 'Sandbox rehearsal', org: 'sandbox', text: (s, r) => {
    const k = r.operation?.kind;
    // s38 (O25): a delete or undelete says what it does, not "changed".
    if (k === 'delete') return isFilter(r) ? "Run the same delete and confirm each of the 3 is in the recycle bin and the 1 isn't." : 'Run the same delete and confirm each one is in the recycle bin.';
    if (k === 'undelete') return isFilter(r) ? "Run the same restore and confirm each of the 3 is back and the 1 is still in the recycle bin." : 'Run the same restore and confirm each one is back.';
    // s40 (O31): a logic run rehearses its class.
    if (k === 'logic') return `Run the class ${className(r)} as a batch job in the sandbox and confirm each of the 3 changed and the 1 didn't.`;
    return isFilter(r) ? "Run the same operation and confirm each of the 3 changed and the 1 didn't." : 'Run the same operation and confirm each one changed.';
  } },
  rehearse_undo: { group: 'Sandbox rehearsal', org: 'sandbox', text: (s, r) => (r.operation?.kind === 'undelete'
    ? 'Run the standard undo and confirm each one is back in the recycle bin.'
    : 'Run the standard undo and confirm each one is back.') },
  delete_test: { group: 'Sandbox rehearsal', org: 'sandbox', text: () => 'Delete the TEST records.' },
  // s34 (O18): in place of delete_test when the request keeps them (the data runs thread's wording).
  keep_test: { group: 'Sandbox rehearsal', org: 'sandbox', text: () => 'Keep the TEST records in the sandbox for later.' },
  // s40 (O33, O34, O39): a logic run's own pre-check steps, on the sandbox.
  confirm_sandbox_code: { group: 'Sandbox rehearsal', org: 'sandbox', text: (s, r) => `Confirm the sandbox holds the reviewed class ${className(r)} and its test ${classOf(r).test_class ?? '?'}, at commit ${shortCommit(classOf(r).commit)}.` },
  run_sandbox_tests: { group: 'Sandbox rehearsal', org: 'sandbox', text: (s, r) => `Run ${classOf(r).test_class ?? '?'} in the sandbox and record how many tests passed, for production's validation to match.` },
  check_predicted: { group: 'Sandbox rehearsal', org: 'sandbox', text: (s, r) => `Compare ${fieldWords(r.operation)} on each TEST record, before and after, with the prediction below.` },
  check_search_count: { group: 'Sandbox rehearsal', org: 'sandbox', text: () => "Confirm the class's own search finds the same records as the filter, and no others." },
  rehearse_remove: { group: 'Sandbox rehearsal', org: 'sandbox', text: (s, r) => `Rehearse removing the class, its test class and the Id file from the sandbox, validated first with ${removalTest(r)}.` },
  // Data operation and undo pages.
  still_match_backup: { group: 'Before the write', org: 'production', text: (s, r) => firstBeforeWrite(r) },
  login_can_write: { group: 'Before the write', org: 'production', text: (s, r) => (r?.page === 'undo'
    // The undo does the opposite of the run: a delete's undo restores (A7).
    ? loginCanWrite({ ...r.operation, kind: UNDO_KINDS[r.operation?.kind] ?? r.operation?.kind })
    : loginCanWrite(r.operation)) },
  automation_unchanged: { group: 'Before the write', org: 'production', text: (s, r) => (r?.page === 'undo'
    // Agreed with the hub (s6b).
    ? 'Confirm the triggers and flows are the same as when the run was recorded. If they differ, the undo stops with nothing changed.'
    : 'Confirm the triggers and flows are unchanged.') },
  skip_edited: { group: 'Before the write', org: 'production', text: () => 'Skip any record edited since the run, and list who changed it and when.' },
  // s40 (O33, O39): a logic run's class goes into production before the write, exactly as reviewed.
  validate_class: { group: 'Before the write', org: 'production', text: () => "Validate the class and its test in production, check-only: the test count must match the sandbox's." },
  deploy_class: { group: 'Before the write', org: 'production', text: () => 'Quick-deploy exactly what was validated.' },
  confirm_reviewed_code: { group: 'Before the write', org: 'production', text: (s, r) => `Confirm production now holds exactly the reviewed commit ${shortCommit(classOf(r).commit)} of ${className(r)} and ${classOf(r).test_class ?? '?'}.` },
  type_count: { group: 'Write', org: 'production', text: (s, r) => (r.page === 'undo'
    ? 'You type the exact count left after skips in the terminal; anything else stops with nothing changed.'
    // s40: a logic run's class is already in production here; no record has changed.
    : isLogic(r) ? `You type the count, ${n(r.counts?.total ?? r.counts?.expected)}, in the terminal; anything else stops before any record changes.`
      : `You type the count, ${n(r.counts?.total ?? r.counts?.expected)}, in the terminal; anything else stops with nothing changed.`) },
  // s40 (O38): search input counts first; ids input uploads the pre-check's Ids, only after the count is typed.
  count_search: { group: 'Write', org: 'production', text: (s, r) => `The class counts what its own search finds; anything but ${n(r.counts?.expected)} stops the run before any record changes.` },
  upload_ids: { group: 'Write', org: 'production', text: (s, r) => `Upload the pre-check's ${n(r.counts?.expected)} Ids to production as the file dataop-ids:${className(r)}:${r.run_tag ?? '?'}; the class checks it holds exactly ${n(r.counts?.expected)} before writing anything.` },
  write: { group: 'Write', org: 'production', text: (s, r) => writeStatement(r) },
  write_step: { group: 'Write', org: 'production', text: (s, r) => {
    // The last write step has no next step to stop before.
    const ws = (r?.steps ?? []).filter((x) => x?.code === 'write_step');
    const last = ws.at(-1) === s;
    // s39 (O6): the operation step this write_step matches names the earlier steps its rows link to.
    const os = Array.isArray(r?.operation?.steps) ? r.operation.steps[ws.indexOf(s)] : undefined;
    const links = refLinks(os?.refs, r?.operation?.steps);
    // s39 (O7): a pause asks for this step's own count before it runs.
    const pause = s.pause_before === true ? `Pause before this: you type its count, ${n(s.count)}, before it runs. ` : '';
    return `${pause}${pluralLabel(s)}: ${LOGIN_VERBS[s.kind] ?? s.kind ?? '?'} ${recs(s.count)}.${links ? ` ${links}` : ''}${last ? '' : ' A failed row stops the run before the next step.'}`;
  } },
  read_back: { group: 'After the write', org: 'production', text: (s, r) => (isLogic(r)
    ? 'Read each record back and confirm the counts predicted below, and that nothing else changed.'
    : 'Read each record back and confirm the goal, and that nothing else changed.') },
  // s40b: the Id file is deleted by its own step, since the destructive deploy can't remove a ContentVersion.
  remove_class: { group: 'After the write', org: 'production', text: (s, r) => `Remove the class and its test class, validated first with ${removalTest(r)}, unless the setting keeps the class.` },
  delete_id_file: { group: 'After the write', org: 'production', text: (s, r) => `Delete the Id file ${idFileName(r)} from production.` },
  save_results: { group: 'After the write', org: 'production', text: () => "Save the run's results to your PC and to Alfred." },
  // Check what happened page, read only.
  job_state: { group: 'What happened', org: 'production', text: () => "Read Salesforce's job state." },
  compare_records: { group: 'What happened', org: 'production', text: () => 'Compare each record with the backup and with the goal.' },
  find_temp_code: { group: 'What happened', org: 'production', text: () => 'Look for temporary code left in production.' },
  // s34 (O24): the delete page, sandbox only. Its type_count is in PAGE_STEPS.
  find_kept_test: { group: 'Sandbox clean-up', org: 'sandbox', text: (s, r) => `Confirm ${targetOrg(r)?.alias ?? '?'} is a sandbox, then find the TEST records the pre-check kept, by the Ids saved on your PC. Any already gone are counted and listed.` },
  delete_kept_test: { group: 'Sandbox clean-up', org: 'sandbox', text: () => "Delete those TEST records, and only those. A record that isn't a TEST record stops the run with nothing deleted." },
  confirm_gone: { group: 'Sandbox clean-up', org: 'sandbox', text: () => 'Confirm none of them is left.' },
};

/** s34: a step code whose group, org and text differ on one page (the delete page's type_count is the sandbox's). */
const PAGE_STEPS = {
  delete_test_data: {
    type_count: { group: 'Sandbox clean-up', org: 'sandbox', text: () => 'You type the number of TEST records the terminal finds; anything else stops with nothing deleted.' },
  },
  // s40b: the removal page (data runs' words), production only; it removes only what find_kept_class finds left.
  [REMOVE_CLASS_PAGE]: {
    // s41d (data runs' words): "Confirm …", naming only what is left, by the page's steps.
    find_kept_class: { group: 'Production removal', org: 'production', text: (s, r) => (removesClass(r)
      ? (removesFile(r) ? 'Confirm the class, its test class and the Id file are still in production, at the reviewed commit.'
        : 'Confirm the class and its test class are still in production, at the reviewed commit.')
      : `Confirm the Id file ${idFileName(r)} is still in production.`) },
    validate_removal: { group: 'Production removal', org: 'production', text: (s, r) => `Validate removing them, check-only, with ${removalTest(r)}.` },
    type_count: { group: 'Production removal', org: 'production', text: () => 'You type the number of components the terminal finds to remove; anything else stops with nothing removed.' },
    remove_class: { group: 'Production removal', org: 'production', text: () => 'Quick-deploy exactly what was validated.' },
    delete_id_file: { group: 'Production removal', org: 'production', text: (s, r) => `Delete the Id file ${idFileName(r)} from production.` },
    confirm_gone: { group: 'Production removal', org: 'production', text: (s, r) => (removesClass(r)
      ? `Confirm the class and its test class are gone${removesFile(r) ? ', and, on its own, that the Id file is gone' : ''}.`
      : 'Confirm the Id file is gone.') },
    save_results: { group: 'Production removal', org: 'production', text: () => "Save the run's results to your PC and to Alfred." },
  },
};
/** A step code's definition on a page: the page's own where it has one, else the shared one. */
export const stepDef = (code, page) => PAGE_STEPS[page]?.[code] ?? STEPS[code];

/**
 * s45 (data runs, approved by the hub): a step's words for one kind on one page, where the shared words are an
 * update's and misstate the run. Keyed kind -> page -> code; "precheck" also covers a correction page (its steps are
 * the pre-check's reruns), and the rerun of expired checks (rerunRequest's page is precheck). Every other kind, page and code keeps its shared words; the group and org never change.
 */
const KIND_STEP_TEXTS = {
  multi: {
    precheck: {
      count_listed: () => "Read each step's file of rows: well formed, no byte order mark, every reference to an earlier step's row; and count how many rows already exist.",
      login_can_change: () => 'Check that the login may create the records of every step.',
      list_automation: () => "List the triggers and flows that fire on save, for every step's object.",
      save_backup: () => "Copy each step's file into the run folder on your PC, and send one sample to Alfred covering the whole chain.",
      create_test: () => 'Make TEST rows from the first rows of every step, their references kept.',
      rehearse_operation: () => 'Create them in the sandbox, step by step through the Id map, and confirm each one.',
      rehearse_undo: () => 'Delete them, last step first, and confirm each one is gone.',
      delete_test: () => 'Confirm no TEST record is left.',
    },
    dataop: {
      automation_unchanged: () => "Confirm the triggers and flows of every step's object are unchanged.",
    },
  },
  delete: {
    precheck: {
      save_backup: () => 'Save a full copy of every record and its children to your PC, read how long the recycle bin keeps them, and send one sample record to Alfred.',
    },
    undo: {
      skip_edited: () => 'Skip any record no longer in the recycle bin, or whose parent is gone, and list it.',
    },
  },
  insert: {
    precheck: {
      count_listed: () => 'Read the file of rows: well formed, with no byte order mark; and count how many rows already exist.',
      login_can_change: (s, r) => `Check the login doing the insert may create ${objectName(r.operation)} records.`,
      save_backup: () => 'Copy the file into the run folder on your PC, and send one sample row to Alfred.',
      create_test: () => "Make 3 TEST rows from the file's first rows.",
      rehearse_operation: () => "Create them in the sandbox and confirm each one holds the file's values.",
      rehearse_undo: () => 'Delete them by the Ids the rehearsal saved, and confirm each one is gone.',
      delete_test: () => 'Confirm no TEST record is left.',
    },
  },
  undelete: {
    precheck: {
      save_backup: () => 'Save a copy of each record as the recycle bin holds it, with who deleted it and when, and send one sample record to Alfred.',
      delete_test: () => "Confirm the TEST records are in the recycle bin, and delete any that aren't.",
    },
  },
  upsert: {
    precheck: {
      count_listed: () => 'Read the file of rows: well formed, with no byte order mark; confirm the external Id is unique in the file and in the org; and count how many rows update and how many create.',
      login_can_change: (s, r) => `Check the login doing the upsert may create and update ${objectName(r.operation)} records.`,
      save_backup: () => 'Copy the file into the run folder, back up the records it updates, and send one update and one create to Alfred.',
      create_test: () => "Create 3 TEST records like the sample's update.",
      rehearse_operation: () => 'Upsert 4 TEST rows, 3 that update those and 1 that creates, and confirm each one.',
      rehearse_undo: () => 'Put the 3 back and delete the 1 created, and confirm each one.',
    },
  },
};
/** s45: a step's words on this request: its kind's own for this page when it has them, else the shared ones. */
export function stepText(s, r) {
  const page = r?.page === 'correction' ? 'precheck' : r?.page;
  const own = KIND_STEP_TEXTS[r?.operation?.kind]?.[page]?.[s?.code];
  if (own) return own(s, r);
  return stepDef(s?.code, r?.page)?.text(s, r);
}

const isFilter = (r) => r?.selected_by?.kind === 'filter';

/** The Write group's statement for the operation. */
function writeStatement(r) {
  const o = r.operation ?? {};
  const c = r.counts ?? {};
  if (r.page === 'undo') {
    const up = c.undo_up_to ?? c.expected;
    // s39: the undo does the opposite of what the run did (data runs' w24).
    switch (o.kind) {
      case 'delete': return `Restore up to ${recs(up)} from the recycle bin.`;
      case 'insert': return `Delete up to ${recs(up)} that the run created, by the Ids saved on your PC.`;
      case 'upsert': return `Put back up to ${n(c.update)} updated ${plural(c.update, 'record')} from the backup, and delete up to ${n(c.create)} the run created.`;
      case 'undelete': return `Delete again, to the recycle bin, up to ${recs(up)} the run restored.`;
      default: return `Put back up to ${recs(up)} from the backup.`;
    }
  }
  switch (o.kind) {
    case 'update': return `Update the ${recs(c.expected)}.`;
    case 'insert': return `Create ${recs(c.expected)} from ${o.file ?? 'the file of rows'} on your PC.`;
    case 'upsert': return `Update ${n(c.update)} and create ${recs(c.create)}, matched by ${o.external_id ?? 'the external Id'}.`;
    case 'delete': return `Delete the ${recs(c.expected)} to the recycle bin.`;
    case 'undelete': return `Restore the ${recs(c.expected)} from the recycle bin.`;
    case 'logic': return `Run ${className(r)} as a batch job on the ${recs(c.expected)}, setting ${fieldWords(o)}.`;
    default: return 'Write the records.';
  }
}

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
  // The undo page changes the records back, whatever the original operation did.
  if (r?.page === 'undo') {
    const up = c.undo_up_to ?? c.expected;
    const run = r.undo_of?.run_tag ?? '?';
    // s39 (data runs' w24): worded by the kind of run it undoes. A multi has no undo page (requestProblems).
    switch (o.kind) {
      case 'delete': return `Restores up to ${recs(up)} of ${obj} from the recycle bin, undoing run ${run}.`;
      case 'insert': return `Deletes up to ${recs(up)} of ${obj} that run ${run} created, by the Ids it saved.`;
      case 'upsert': return `Puts back up to ${n(c.update)} updated ${obj} ${plural(c.update, 'record')} from the backup of run ${run}, and deletes up to ${n(c.create)} it created.`;
      case 'undelete': return `Deletes again, to the recycle bin, up to ${recs(up)} of ${obj} that run ${run} restored.`;
      case 'multi': return `Nothing: a run across several objects has no undo page. ${MULTI_UNDO}`;
      default: return `Puts back up to ${recs(up)} of ${obj} from the backup of run ${run}.`;
    }
  }
  if (r?.page === 'check') return 'Nothing: this page only reads.';
  if (r?.page === DELETE_TEST_PAGE) {
    return `Deletes up to ${n(c.expected)} TEST ${plural(c.expected, 'record')} of ${obj} that pre-check run ${r.test_data_of?.run_tag ?? '?'} kept in ${targetOrg(r)?.alias ?? '?'}.`;
  }
  if (r?.page === REMOVE_CLASS_PAGE) return `${removalWords(r)} from ${targetOrg(r)?.alias ?? '?'}, which logic run ${r.removal_of?.run_tag ?? '?'} left. No record changes.`;
  switch (o.kind) {
    case 'update': return `Sets ${o.field ?? '?'} to ${JSON.stringify(o.value ?? null)} on ${recs(c.expected)} of ${obj}.`;
    case 'insert': return `Creates ${recs(c.expected)} of ${obj} from ${o.file ?? '?'}.`;
    case 'upsert': return `Updates ${n(c.update)} and creates ${recs(c.create)} of ${obj}, matched by ${o.external_id ?? '?'}.`;
    case 'delete': return `Deletes ${recs(c.expected)} of ${obj} to the recycle bin.`;
    case 'undelete': return `Restores ${recs(c.expected)} of ${obj} from the recycle bin.`;
    // s40 (O31): the agreed words.
    case 'logic': return `Sets ${fieldWords(o)} on up to ${recs(c.expected)} of ${obj} by the reviewed class ${className(r)}.`;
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
// A correction touches only the orgs its rerun steps run on (a sandbox filter edit never reads production).
const touches = (r, type) => (r?.page === 'correction'
  ? (r.steps ?? []).some((s) => stepDef(s?.code, r.page)?.org === type)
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
    return `This deletes up to ${n(e)} TEST ${plural(e, 'record')} of ${objectName(r.operation)} in ${targetOrg(r)?.alias ?? '?'}.`;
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
  if (r?.page === 'undo') return 'Approve this UNDO on PRODUCTION';
  if (r?.page === 'check') return 'Check what happened on PRODUCTION';
  if (r?.page === DELETE_TEST_PAGE) return 'Delete the TEST records in SANDBOX';
  if (r?.page === REMOVE_CLASS_PAGE) return 'Remove the temporary code from PRODUCTION';
  const p = touches(r, 'production');
  const s = touches(r, 'sandbox');
  if (p && s) return 'Approve this run on PRODUCTION and SANDBOX';
  return s ? 'Approve this run on SANDBOX' : 'Approve this run on PRODUCTION';
}

export const MULTI_UNDO = "Undo: backup only. The Ids of everything created are saved on your PC. Undoing across several objects isn't in this version.";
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

const PHASE_WORDS = { passed: 'passed', waiting: 'waiting', not_started: 'not started', interrupted: 'interrupted' };
export const phaseWord = (state) => PHASE_WORDS[state] ?? 'not started';

/** "After you approve", one statement per line. The 15-minute pickup is plumbing's; the page only says it. */
export function afterApproveLines(r) {
  const lines = ['The desktop helper must pick the run up within 15 minutes; if it doesn\'t, the page says "Not started. Nothing ran." and offers "Try again: resend this run".'];
  if (r?.page === 'precheck' || r?.page === 'correction') {
    // A correction reruns only some checks: say only what its steps do.
    const codes = new Set((r.steps ?? []).map((s) => s?.code));
    const prod = [...codes].some((c) => stepDef(c, r.page)?.org === 'production');
    const sandbox = [...codes].some((c) => stepDef(c, r.page)?.org === 'sandbox');
    lines.push(prod && sandbox
      ? 'A terminal window on your desktop runs the production pre-check first, read only, then the sandbox rehearsal.'
      : prod ? 'A terminal window on your desktop runs the production checks, read only.' : 'A terminal window on your desktop runs the sandbox rehearsal.');
    lines.push('Nothing in production changes.');
    lines.push(codes.has('save_backup')
      ? 'Back to Alfred: the counts, pass or fail for each step, and one sample record, held for at most 24 hours. The backup stays on your PC.'
      : 'Back to Alfred: pass or fail for each step.');
  } else if (r?.page === 'dataop' || r?.page === 'undo') {
    lines.push(r.page === 'undo'
      ? 'A terminal window on your desktop runs the checks before the write, lists any records skipped, then asks you to type the exact count left. Anything else stops it with nothing changed.'
      // s40: a logic run's class is in production before the count, so a wrong count stops it before any record changes.
      : isLogic(r) ? `A terminal window on your desktop runs the checks before the write and deploys the reviewed class, then asks you to type the count, ${n(r.counts?.total ?? r.counts?.expected)}. Anything else stops it before any record changes.`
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
  if (r?.operation?.kind !== 'delete') return [];
  const c = r.counts ?? {};
  return [
    typeof c.children === 'number' && `${recs(c.children)} deleted with ${plural(c.expected, 'its parent', 'their parents')}`,
    typeof c.links_blanked === 'number' && `${n(c.links_blanked)} ${plural(c.links_blanked, 'link')} on other records blanked`,
    typeof c.links_blocking === 'number' && `${n(c.links_blocking)} ${plural(c.links_blocking, 'link')} blocking the delete`,
  ].filter(Boolean);
}

/** An undelete: the days left before Salesforce empties the recycle bin. */
export function daysLeftLine(r) {
  const d = r?.operation?.days_left;
  // s39: an undelete's undo deletes the restored records again; the days left were read before the restore.
  if (r?.operation?.kind !== 'undelete' || typeof d !== 'number' || r?.page === 'undo') return null;
  return `${n(d)} ${plural(d, 'day')} left before Salesforce empties the recycle bin.`;
}

/** "Selected by": diagnosis's words, except a stopped run's undo, which selects only what that run changed (built). */
export function selectedByText(r) {
  if (r?.page === 'undo' && r.undo_of?.stopped) return `The ${recs(r.undo_of.changed ?? r.counts?.undo_up_to)} the stopped run changed.`;
  if (r?.page === DELETE_TEST_PAGE) return `The TEST records pre-check run ${r.test_data_of?.run_tag ?? '?'} kept, by the Ids saved on your PC.`;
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
    const f = r.operation?.kind === 'multi' ? null : r.operation?.file;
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
  if (u.stopped) {
    return `Run ${u.run_tag ?? '?'} stopped before it finished, so this undo covers only the ${recs(u.changed ?? c.undo_up_to)} it changed. ${skips}`;
  }
  return `Undoes run ${u.run_tag ?? '?'}: up to ${recs(c.undo_up_to ?? c.expected)}. ${skips}`;
}

/**
 * Only an undo of a delete has a deadline (the recycle bin's 15 days); an update's undo restores from the backup on the
 * PC and never closes. An undo has no 24-hour expiry of its own (Alex, s6).
 */
export const undoHasDeadline = (r) => r?.page === 'undo' && r.operation?.kind === 'delete';

/** The undo page after its deadline: why no undo is offered, or null while it can still run. */
export function undoClosedReason(r, now = Date.now()) {
  if (!undoHasDeadline(r)) return null;
  // No readable deadline counts as passed: a delete's undo is never offered without one.
  const t = Date.parse(r.undo_of?.deadline ?? '');
  if (!Number.isNaN(t) && t > now) return null;
  return `No undo is offered: ${r.undo_of?.deadline_reason ?? 'its deadline has passed'}. A further change is a new request through diagnosis.`;
}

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

/** The pre-check and rehearsal that "Run the pre-check and rehearsal again" runs, listed in full beneath it. */
export function rerunRequest(r) {
  const count = r?.selected_by?.kind === 'filter' ? 'count_filter' : 'count_listed';
  // s38 (O25): a delete's or an undelete's pre-check lists its own codes.
  const kind = r?.operation?.kind;
  // s40 (O33): a logic run's pre-check, in its own order.
  if (kind === 'logic') {
    const codes = LOGIC_PRECHECK_STEPS.map((c) => (c === 'delete_test' && keepsTestRecords(r) ? 'keep_test' : c));
    return { ...r, page: 'precheck', steps: codes.map((code) => ({ code })) };
  }
  const reads = kind === 'delete' ? [...DELETE_PRECHECK_STEPS.slice(0, 3), 'login_can_delete']
    : kind === 'undelete' ? [...UNDELETE_PRECHECK_STEPS, 'login_can_change'] : ['login_can_change'];
  // s39: an undelete counts with check_in_bin (in reads), never count_listed or count_filter.
  const codes = [...(kind === 'undelete' ? [] : [count]), ...reads, 'list_automation', 'save_backup', 'create_test', 'rehearse_operation', 'rehearse_undo',
    keepsTestRecords(r) ? 'keep_test' : 'delete_test'];
  return { ...r, page: 'precheck', steps: codes.map((code) => ({ code })) };
}
export const RERUN_LABEL = 'Run the pre-check and rehearsal again';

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
/** A kept set as the runner reports it, {count, sandbox}: count 1 to 999,999,999, sandbox a name. */
const keptSet = (k) => isPlain(k) && Number.isInteger(k.count) && k.count >= 1 && k.count <= 999_999_999
  && typeof k.sandbox === 'string' && k.sandbox.trim() !== '';
/**
 * s34 (O18, spec 17.1): "N TEST records kept in <sandbox>." on a pre-check page, summing every kept set not yet
 * deleted (request.kept_test_records, which the database keeps, one per run), by sandbox; the run's own
 * kept_test_records when the request has none recorded. Null when nothing is kept.
 */
export function keptTestLine(r, run) {
  if (!['precheck', 'correction'].includes(r?.page)) return null;
  // The run's own set only when the database has recorded none: a recorded set that was deleted stays deleted.
  const recorded = Array.isArray(r.kept_test_records) && r.kept_test_records.length > 0;
  const sets = recorded ? r.kept_test_records.filter((k) => keptSet(k) && !k.deleted_by)
    : keptSet(run?.kept_test_records) ? [run.kept_test_records] : [];
  if (!sets.length) return null;
  const by = new Map();
  sets.forEach((k) => by.set(k.sandbox, (by.get(k.sandbox) ?? 0) + k.count));
  return [...by].map(([sb, c]) => `${n(c)} TEST ${plural(c, 'record')} kept in ${sb}.`).join(' ');
}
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
export const READS_KEYS = ['knock_on_counts', 'undo_until', 'days_left', 'blank_fields'];
/** s49 (6.pg2a): a field's API name in an upsert's reads.blank_fields, and how many fields it may name. */
const API_FIELD = /^[A-Za-z][A-Za-z0-9_]{0,79}$/;
export const BLANK_FIELDS_MAX = 800;
export const KNOCK_ON_KEYS = ['children', 'links_blanked', 'links_blocking'];
/** The recycle bin keeps a record 15 days, so an undelete has 0 to 15 days left. */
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
 * 0 or more and undo_until an ISO date and time with its zone (when the recycle bin empties); an undelete reads
 * {days_left}, a whole number 0 to 15. s49 (6.pg2a, data runs' Q6): an upsert reads exactly {blank_fields: {field: n}},
 * each field an API name and n the records whose empty cell would clear a value the org holds, 1 or more; no field
 * names none. Nothing else, and only from a delete's, an undelete's or an upsert's pre-check.
 */
export function readsProblem(reads, kind) {
  if (!['delete', 'undelete', 'upsert'].includes(kind)) return "reads come only from a delete's, an undelete's or an upsert's pre-check; leave them out.";
  if (!isPlain(reads)) return 'reads must be an object: {knock_on_counts, undo_until} on a delete, {days_left} on an undelete, {blank_fields} on an upsert.';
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
  const want = kind === 'delete' ? ['knock_on_counts', 'undo_until'] : ['days_left'];
  const extra = Object.keys(reads).filter((k) => !want.includes(k));
  if (extra.length) return `reads on ${kind === 'delete' ? 'a delete' : 'an undelete'} has ${want.join(' and ')} only; leave out ${extra.join(', ')}.`;
  const lacking = want.filter((k) => reads[k] === undefined);
  if (lacking.length) return `reads on ${kind === 'delete' ? 'a delete' : 'an undelete'} needs ${lacking.join(' and ')}.`;
  if (kind === 'delete') {
    const k = reads.knock_on_counts;
    if (!isPlain(k) || Object.keys(k).length !== KNOCK_ON_KEYS.length || !KNOCK_ON_KEYS.every((x) => count0(k[x]))) {
      return 'reads.knock_on_counts must be exactly {children, links_blanked, links_blocking}, each a whole number, 0 or more.';
    }
    if (typeof reads.undo_until !== 'string' || !ISO_TIME.test(reads.undo_until) || Number.isNaN(Date.parse(reads.undo_until)) || !realDate(reads.undo_until)) {
      return 'reads.undo_until must be an ISO date and time with its zone, e.g. 2026-12-12T09:30:00Z: when the recycle bin empties.';
    }
    return null;
  }
  const d = reads.days_left;
  return Number.isInteger(d) && d >= 0 && d <= RECYCLE_BIN_DAYS ? null : `reads.days_left must be a whole number from 0 to ${RECYCLE_BIN_DAYS}.`;
}

/**
 * s38 (O25): what a pre-check read, for its page, from its run's result.reads: {knock_on: [sentences], undo_until
 * (an ISO time, which the page writes in local time), days_left (a sentence)}, or null when there are none, the page
 * isn't a pre-check or correction, or the reads are malformed (never half drawn).
 */
export function readsView(r, run) {
  if (!['precheck', 'correction'].includes(r?.page) || run?.reads === undefined) return null;
  const kind = r.operation?.kind;
  // s49 (6.pg2a): an upsert's blank_fields reach the page through manifest.counts (6.pg2b), never drawn here.
  if (kind === 'upsert' || readsProblem(run.reads, kind)) return null;
  const x = run.reads;
  if (kind === 'undelete') {
    return { knock_on: [], undo_until: null, days_left: `${n(x.days_left)} ${plural(x.days_left, 'day')} left before Salesforce empties the recycle bin.` };
  }
  const k = x.knock_on_counts;
  return {
    knock_on: [
      `${n(k.children)} child ${plural(k.children, 'record')} would be deleted with them.`,
      `${n(k.links_blanked)} ${plural(k.links_blanked, 'link')} on other records would be left blank.`,
      `${n(k.links_blocking)} ${plural(k.links_blocking, 'link')} on other records would stop the delete.`,
    ],
    undo_until: x.undo_until,
    days_left: null,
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
export function classKeptLine(r, outcome) {
  if (!isLogic(r) || r.page !== 'dataop') return null;
  const k = isPlain(outcome) ? outcome.class_kept : undefined;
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
 * needs deleting, by its own run." Null unless the run reported id_file "left".
 */
export function idFileLeftLine(r, outcome) {
  if (idFileOf(r, outcome) !== 'left') return null;
  return `the Id file ${idFileName(r)} was left in production; it still needs deleting, by its own run.`;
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
  const fields = Array.isArray(r?.operation?.fields) ? r.operation.fields : [];
  const fieldMap = (m) => isPlain(m) && Object.keys(m).length > 0 && Object.entries(m).every(([k, v]) => fields.includes(k) && scalar(v));
  if (!(Array.isArray(p.test_records) && p.test_records.length && p.test_records.every((t) => isPlain(t) && text(t.label)
    && Object.keys(t).every((k) => ['label', 'before', 'after'].includes(k)) && fieldMap(t.before) && fieldMap(t.after)))) {
    return `${shape}: one TEST record or more, each before and after naming only operation.fields, each value text, a number, true, false or null.`;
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

/** "This run will:" as [{ group, steps: [{ code, org, text }] }], in the agreed group order; unknown codes are dropped. */
export function groupedSteps(r) {
  const groups = GROUPS[r?.page] ?? [];
  const steps = (Array.isArray(r?.steps) ? r.steps : []).map((s) => {
    const def = stepDef(s?.code, r.page);
    // The org comes from the step code alone, so a rehearsal step can never show a Production pill.
    // s45: the kind's own words where it has them (stepText), the group and org always the code's.
    return def ? { code: s.code, group: def.group, org: def.org, text: stepText(s, r) } : null;
  }).filter(Boolean);
  return groups.map((group) => ({ group, steps: steps.filter((s) => s.group === group) })).filter((g) => g.steps.length);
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

/** s28 (O17): the details.queries label that carries an Id list's Ids, or a filter's production query (s30). */
export const RECORDS_QUERY = 'records';
/** s30 (16.2): the label of a filter's sandbox query, there exactly when selected_by.sandbox_text is. */
export const SANDBOX_RECORDS_QUERY = 'sandbox records';

/** s37 (O29): the operations a file of rows may select for; update, delete and undelete pick existing records. */
export const FILE_SELECT_KINDS = ['insert', 'upsert', 'multi'];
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

// s30 (16.2): a filter's WHERE clause is comparisons joined by AND, nothing else, so the count can't move between the
// pre-check and the write. Tokens: a quoted string, an operator, a bracket, a word (fields, values, keywords), or any
// other one character (a comma in the SELECT list; inside the WHERE clause it breaks a comparison).
const SOQL_TOKEN = /\s*('(?:\\.|[^'\\])*'|<=|>=|!=|<>|=|<|>|\(|\)|[A-Za-z0-9_.:+-]+|[^\s'])/y;
const SOQL_END = /^(ORDER|LIMIT|GROUP|OFFSET|FOR|WITH)$/i;
const SOQL_REFUSED = /^(OR|NOT|IN|LIKE|INCLUDES|EXCLUDES)$/i;
const SOQL_FIELD = /^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)*$/;
const SOQL_OPS = ['=', '!=', '<>', '<', '<=', '>', '>='];
const SOQL_VALUE = /^('(?:\\.|[^'\\])*'|-?\d+(\.\d+)?|true|false|null|\d{4}-\d{2}-\d{2}|\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?(Z|[+-]\d{2}:?\d{2}))$/i;
// Salesforce's relative date literals: TODAY, YESTERDAY, TOMORROW, THIS_WEEK, LAST_N_DAYS:30, NEXT_90_DAYS and the like.
const SOQL_RELATIVE = /^(TODAY|YESTERDAY|TOMORROW|(THIS|LAST|NEXT)_[A-Z0-9_]+(:\d+)?|N_[A-Z_]+_AGO:\d+)$/i;
const FILTER_RULE = 'only comparisons <field> <op> <value> joined by AND (op = != < <= > >=; value a quoted string, a number, true, false, null, or an ISO date or datetime)';

/**
 * s30 (16.2): the one problem with a filter query's WHERE clause, as a sentence starting `Fix details.queries "<label>"`,
 * or null when it is comparisons joined by AND. Quoted strings are skipped, so an AND inside quotes isn't a join.
 */
export function filterQueryProblem(label, soql) {
  const fix = (why) => `Fix details.queries "${label}": ${why}.`;
  if (typeof soql !== 'string' || !soql.trim()) return fix('its soql, the query, as text');
  const tokens = [];
  let pos = 0;
  for (;;) {
    SOQL_TOKEN.lastIndex = pos;
    const m = SOQL_TOKEN.exec(soql);
    if (!m) break;
    tokens.push(m[1]);
    pos = SOQL_TOKEN.lastIndex;
  }
  // An unclosed quote is the one thing left over.
  if (soql.slice(pos).trim()) return fix(`${FILTER_RULE}; it has an unclosed quote`);
  const start = tokens.findIndex((t) => /^WHERE$/i.test(t));
  if (start < 0) return fix(`a WHERE clause of ${FILTER_RULE}`);
  const end = tokens.findIndex((t, i) => i > start && SOQL_END.test(t));
  const where = tokens.slice(start + 1, end < 0 ? undefined : end);
  // What follows ORDER BY, LIMIT and the like is checked too (s30 cold review), so nothing slips in after them; WITH
  // is only a security or user mode, never WITH DATA CATEGORY (a filter of its own).
  const after = end < 0 ? [] : tokens.slice(end);
  const bad = [...where, ...after].find((t) => SOQL_REFUSED.test(t));
  if (bad) return fix(`${FILTER_RULE}; it has ${bad.toUpperCase()}`);
  if ([...where, ...after].some((t) => t === '(' || t === ')')) return fix(`${FILTER_RULE}; it has brackets`);
  const w = after.findIndex((t) => /^WITH$/i.test(t));
  if (w >= 0 && !/^(SECURITY_ENFORCED|USER_MODE|SYSTEM_MODE)$/i.test(after[w + 1] ?? '')) return fix(`${FILTER_RULE}; it has WITH ${after[w + 1] ?? ''}`.trimEnd());
  const groups = [[]];
  where.forEach((t) => (/^AND$/i.test(t) ? groups.push([]) : groups[groups.length - 1].push(t)));
  // A relative date is a value: only the token after an operator, so a field such as Last_Name__c isn't one.
  const rel = groups.map(([, op, v]) => (SOQL_OPS.includes(op) && SOQL_RELATIVE.test(v ?? '') ? v : null)).find(Boolean);
  if (rel) return fix(`no relative date such as ${rel}: a moving filter changes the count between the pre-check and the write; use a fixed date or datetime`);
  const whole = groups.every(([f, op, v, ...more]) => !more.length && SOQL_FIELD.test(f ?? '') && SOQL_OPS.includes(op) && SOQL_VALUE.test(v ?? ''));
  return whole ? null : fix(FILTER_RULE);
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
  if (r.operation?.kind === 'update' && !text(r.operation?.field)) out.push('Add operation.field: the field the update changes.');
  if (r.operation?.kind === 'insert' && !text(r.operation?.file)) out.push('Add operation.file: the file of rows on the PC.');
  if (r.operation?.kind === 'upsert' && !text(r.operation?.external_id)) out.push('Add operation.external_id.');
  if (r.operation?.kind === 'multi' && !(Array.isArray(r.operation?.steps) && r.operation.steps.length)) out.push('Add operation.steps: each object, its operation and count.');
  const del = r.page === DELETE_TEST_PAGE;
  const rem = r.page === REMOVE_CLASS_PAGE;
  // s37 (O29): a file of rows selects only for an insert, upsert or multi; it needs the file and its hash (O27).
  const sk = r.selected_by?.kind;
  const fileOk = FILE_SELECT_KINDS.includes(r.operation?.kind);
  if (r.page !== 'check' && !del && !rem) {
    // s40 (O31): the class runs on what a filter matches; a list of Ids or a file is refused.
    if (isLogic(r) && sk !== 'filter') {
      out.push(`Fix selected_by.kind: a logic run selects by a filter only${['ids', 'file'].includes(sk) ? `, never by ${sk}` : ''}; the class runs on what the filter matches.`);
    } else if (sk === 'file' && !fileOk && OPERATIONS.includes(r.operation?.kind)) {
      const k = r.operation.kind;
      out.push(`Fix selected_by.kind: a file of rows selects only for an insert, upsert or multi; ${k === 'delete' ? 'a' : 'an'} ${k} picks records that exist, so use ids or filter.`);
    } else if (!(sk === 'file' && !OPERATIONS.includes(r.operation?.kind)) && !['ids', 'filter', ...(fileOk ? ['file'] : [])].includes(sk)) {
      // (A file with no known operation kind: "Add operation.kind" above is the whole fix.)
      out.push(fileOk ? 'Add selected_by: kind ids, filter or file, and its text.' : 'Add selected_by: kind ids or filter, and its text.');
    }
  }
  if (sk === 'file' && fileOk) {
    if (!text(r.selected_by.text)) out.push('Add selected_by.text: the rows the file holds, in words.');
    // s37b (O30): a multi has no file on the operation; its files are on its steps.
    if (r.operation.kind === 'upsert' && !text(r.operation.file)) out.push('Add operation.file: the file of rows on the PC that selects the rows.');
    if (r.selected_by.sandbox_text !== undefined) out.push("Leave selected_by.sandbox_text out: only a filter has the sandbox's filter in words.");
  }
  const fileMulti = sk === 'file' && r.operation?.kind === 'multi';
  if (r.operation?.kind === 'multi' && (r.operation.file !== undefined || r.operation.file_sha256 !== undefined)) {
    out.push("Leave operation.file and operation.file_sha256 out of a multi: each step names its own file and file_sha256.");
  } else {
    const opHash = fileHashProblem(r.operation, 'operation', sk === 'file' && fileOk && !fileMulti);
    if (opHash) out.push(opHash);
  }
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
  // s28 (O17): an Id list's Ids are the details.queries entry labelled "records", exactly one.
  const qs = Array.isArray(r.details?.queries) ? r.details.queries : [];
  const labelled = (label) => qs.filter((q) => q?.label === label);
  if (r.selected_by?.kind === 'ids') {
    const n = labelled(RECORDS_QUERY).length;
    if (n !== 1) out.push(`Add details.queries: exactly one entry labelled "${RECORDS_QUERY}", the query that lists the Ids (it has ${n}).`);
    if (labelled(SANDBOX_RECORDS_QUERY).length) out.push(`Leave out details.queries "${SANDBOX_RECORDS_QUERY}": only a filter has a sandbox query.`);
  }
  // s37 (O29): a file selects its rows itself, so it needs no "records" query, and a sandbox query is a filter's.
  if (sk === 'file' && labelled(SANDBOX_RECORDS_QUERY).length) out.push(`Leave out details.queries "${SANDBOX_RECORDS_QUERY}": only a filter has a sandbox query.`);
  // s30 (16.2): a filter's production query is "records"; its sandbox query is "sandbox records", there exactly when
  // selected_by.sandbox_text is. Each one's WHERE clause is comparisons joined by AND.
  if (r.selected_by?.kind === 'filter') {
    const sel = r.selected_by;
    const rec = labelled(RECORDS_QUERY);
    if (rec.length !== 1) out.push(`Add details.queries: exactly one entry labelled "${RECORDS_QUERY}", the filter's query on production (it has ${rec.length}).`);
    if (sel.sandbox_text !== undefined && !text(sel.sandbox_text)) out.push("Fix selected_by.sandbox_text: the sandbox's filter in words, or leave it out.");
    const sb = labelled(SANDBOX_RECORDS_QUERY);
    if (text(sel.sandbox_text) && sb.length !== 1) out.push(`Add details.queries: exactly one entry labelled "${SANDBOX_RECORDS_QUERY}", the filter's query on the sandbox, since selected_by.sandbox_text is set (it has ${sb.length}).`);
    if (!text(sel.sandbox_text) && sb.length) out.push(`Leave out details.queries "${SANDBOX_RECORDS_QUERY}", or add selected_by.sandbox_text: a sandbox query goes with the sandbox's filter in words.`);
    for (const q of [...rec, ...sb]) {
      const p = filterQueryProblem(q.label, q.soql);
      if (p) out.push(p);
    }
  }
  // s28 (O5): undo_of.request_id names the data operation an undo undoes; the queue checks it is the caller's own.
  if (isPlain(r.undo_of) && Object.hasOwn(r.undo_of, 'request_id')) {
    if (r.page !== 'undo') out.push('Leave undo_of.request_id out: only an undo names the data operation it undoes.');
    else if (typeof r.undo_of.request_id !== 'string' || !LOWER_UUID.test(r.undo_of.request_id)) {
      out.push("Fix undo_of.request_id: the data operation request's id, a lower-case uuid.");
    }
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
  if (undoHasDeadline(r) && (Number.isNaN(Date.parse(r.undo_of?.deadline ?? '')) || !text(r.undo_of?.deadline_reason))) {
    out.push("Add undo_of.deadline and deadline_reason: a delete's undo ends when the records leave the recycle bin.");
  }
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
  if (r.page === 'undo' && !undoHasDeadline(r) && (r.undo_of?.deadline !== undefined || r.undo_of?.deadline_reason !== undefined)) {
    out.push("Leave undo_of.deadline out: only a delete's undo has a deadline; this one restores from the backup on the PC.");
  }
  const c = r.counts ?? {};
  if (r.operation?.kind === 'upsert' && r.page !== 'undo' && (c.update ?? 0) + (c.create ?? 0) !== (c.total ?? c.expected)) {
    out.push('Fix counts: an upsert\'s update and create must add up to the total you type.');
  }
  if (r.operation?.kind === 'multi' && Array.isArray(r.operation?.steps) && r.operation.steps.reduce((a, s) => a + (s?.count ?? 0), 0) !== (c.total ?? c.expected)) {
    out.push("Fix counts: the steps' counts must add up to the total you type.");
  }
  if (r.page === 'dataop' && r.operation?.kind === 'delete' && !text(r.undo?.deadline)) out.push('Add undo.deadline: the date the deleted records leave the recycle bin, read by the pre-check.');
  if (r.page === 'dataop' && r.operation?.kind === 'undelete' && typeof r.operation?.days_left !== 'number') out.push('Add operation.days_left: the days before the recycle bin is emptied, read by the pre-check.');
  if (r.operation?.kind === 'multi' && Array.isArray(r.operation?.steps) && r.operation.steps.some((s) => !text(s?.object) || !OPERATIONS.includes(s?.kind) || s.kind === 'multi')) {
    out.push('Fix operation.steps: each needs an object and an operation (update, insert, upsert, delete or undelete).');
  }
  if (['dataop', 'undo'].includes(r.page) && r.undo && !UNDO_LEVELS.includes(r.undo.level)) out.push(`Fix undo.level: one of ${UNDO_LEVELS.join(', ')}.`);
  const steps = Array.isArray(r.steps) ? r.steps : [];
  if (!steps.length) out.push('Add steps: the step codes this run will take.');
  const groups = GROUPS[r.page] ?? [];
  // s34 (O18): keep_test replaces delete_test exactly when the request keeps its TEST records.
  const codesHere = steps.map((s) => s?.code);
  if (keepsTestRecords(r) && codesHere.includes('delete_test')) out.push('Fix steps: a request that keeps its TEST records lists keep_test, not delete_test.');
  if (!keepsTestRecords(r) && codesHere.includes('keep_test')) out.push('Fix steps: keep_test needs keep_test_records true; otherwise the rehearsal lists delete_test.');
  if (keepsTestRecords(r) && r.page === 'precheck' && !codesHere.includes('keep_test')) out.push('Add the keep_test step: a request that keeps its TEST records says so in its rehearsal.');
  // s38 (O25): a delete's and an undelete's own pre-check codes, only on that operation; its pre-check lists them all.
  const opKind = r.operation?.kind;
  steps.forEach((s, i) => {
    if (DELETE_PRECHECK_STEPS.includes(s?.code) && opKind !== 'delete') out.push(`Fix steps[${i}]: ${s.code} is for a delete's pre-check only.`);
    if (UNDELETE_PRECHECK_STEPS.includes(s?.code) && opKind !== 'undelete') out.push(`Fix steps[${i}]: ${s.code} is for an undelete's pre-check only.`);
    // s39 (O25 as closed at data runs' s13b): the records are in the recycle bin, so check_in_bin is the count.
    if (opKind === 'undelete' && ['precheck', 'correction'].includes(r.page) && ['count_listed', 'count_filter'].includes(s?.code)) {
      out.push(`Fix steps[${i}]: an undelete's pre-check counts with check_in_bin, not ${s.code}: the records are in the recycle bin.`);
    }
  });
  if (r.page === 'precheck' && opKind === 'delete') {
    const missing = DELETE_PRECHECK_STEPS.filter((c) => !codesHere.includes(c));
    if (missing.length) out.push(`Add the delete's pre-check steps: ${andList(missing)}.`);
  }
  if (r.page === 'precheck' && opKind === 'undelete') {
    const missing = UNDELETE_PRECHECK_STEPS.filter((c) => !codesHere.includes(c));
    if (missing.length) out.push(`Add the undelete's pre-check steps: ${andList(missing)}.`);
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
  steps.forEach((s, i) => {
    const def = stepDef(s?.code, r.page);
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
    // s38 (O25): a delete's or an undelete's own codes rerun with the count or the login check.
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
    return out;
  }
  // The removal page carries the logic run's operation; removePageProblems checks it.
  if (r.page === REMOVE_CLASS_PAGE) return out;
  const o = r.operation;
  if (!(Array.isArray(o.fields) && o.fields.length && o.fields.every((f) => typeof f === 'string' && /^[A-Za-z][A-Za-z0-9_]{0,79}$/.test(f)))) {
    out.push('Add operation.fields: the fields the class writes, one or more API names.');
  } else if (new Set(o.fields).size !== o.fields.length) out.push('Fix operation.fields: a field is named twice.');
  const stray = ['field', 'value', 'file', 'file_sha256', 'external_id', 'steps', 'match_field'].filter((k) => o[k] !== undefined);
  if (stray.length) out.push(`Leave operation.${stray.join(', operation.')} out of a logic run: the class does the write, on operation.fields.`);
  out.push(...classProblems(o.class));
  const c = classOf(r);
  const e = r.counts?.expected;
  // O38: Ids up to 50,000 records, else the class's own search.
  if (['ids', 'search'].includes(c.input) && Number.isInteger(e)) {
    const want = e <= LOGIC_IDS_MAX ? 'ids' : 'search';
    if (c.input !== want) {
      out.push(`Fix operation.class.input: ${want}, since the run has ${n(e)} records; the class is given Ids up to ${n(LOGIC_IDS_MAX)}, and finds its own records above that.`);
    }
  }
  if (!Number.isInteger(e) || e < 1) out.push('Add counts.expected: the records the filter matches, a whole number of 1 or more.');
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
  if (r.page === 'precheck' && codes.join() !== keep(LOGIC_PRECHECK_STEPS).join()) {
    out.push(`Fix steps: a logic run's pre-check is ${andList(keep(LOGIC_PRECHECK_STEPS))}, in that order.`);
  }
  if (r.page === 'dataop' && ['ids', 'search'].includes(c.input) && codes.join() !== logicDataopSteps(c.input).join()) {
    out.push(`Fix steps: a logic run's data operation with ${c.input} input is ${andList(logicDataopSteps(c.input))}, in that order.`);
  }
  if (r.page === 'correction') {
    const kind = r.changed?.edit_kind;
    // s40b: the class writes the fields, so changing them changes the class: a code correction.
    if (kind === 'field') out.push('Fix changed.edit_kind: a logic run has no field edit; changing the fields changes the class, so it is a code correction (edit_kind code), with a new code review.');
    else if (LOGIC_EDIT_REFUSED.includes(kind)) out.push(`Fix changed.edit_kind: a logic run has no ${kind} edit; the class sets the fields, on what the filter matches.`);
    // In the pre-check's order.
    const order = keep(LOGIC_PRECHECK_STEPS);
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

/** Every problem with a code review, each one sentence. Empty when it can be shown. */
export function codeReviewProblems(cr) {
  if (!cr || typeof cr !== 'object') return ['The code review is missing.'];
  const out = [];
  if (!/^[0-9a-f]{7,40}$/.test(String(cr.commit ?? ''))) out.push('Add commit: the reviewed commit hash.');
  const files = Array.isArray(cr.files) ? cr.files : [];
  if (!files.length) out.push('Add files: each changed file.');
  const byPath = new Map();
  files.forEach((f, i) => {
    if (!text(f?.path)) out.push(`Fix files[${i}]: it needs a path.`);
    else byPath.set(f.path, f);
    if (!['new', 'modified', 'deleted'].includes(f?.status)) out.push(`Fix files[${i}].status: new, modified or deleted.`);
    if (f?.status !== 'deleted' && typeof f?.new_text !== 'string') out.push(`Add files[${i}].new_text: the whole file after the change.`);
    if (f?.status !== 'new' && typeof f?.old_text !== 'string') out.push(`Add files[${i}].old_text: the whole file before the change.`);
  });
  const ids = new Set();
  for (const part of ['fixed_by_cli', 'for_you']) {
    const list = cr.findings?.[part];
    if (!Array.isArray(list)) { out.push(`Add findings.${part}: a list, empty if there are none.`); continue; }
    list.forEach((f, i) => {
      if (!text(f?.id) || ids.has(f.id)) out.push(`Fix findings.${part}[${i}]: it needs an id no other finding has.`);
      else ids.add(f.id);
      if (!text(f?.text)) out.push(`Fix findings.${part}[${i}]: it needs its text.`);
    });
  }
  (Array.isArray(cr.notes) ? cr.notes : []).forEach((note, i) => {
    const f = byPath.get(note?.file);
    if (!f) { out.push(`Fix notes[${i}]: its file isn't in files.`); return; }
    const lines = typeof f.new_text === 'string' ? f.new_text.split('\n').length : 0;
    if (!Number.isInteger(note.start_line) || !Number.isInteger(note.end_line) || note.start_line < 1 || note.end_line < note.start_line || note.end_line > lines) {
      out.push(`Fix notes[${i}]: lines ${note.start_line}-${note.end_line} aren't in ${note.file}.`);
    } else if (!noteOnChange(f, note)) {
      // A6: a note sits on the change it explains.
      out.push(`Fix notes[${i}]: lines ${note.start_line}-${note.end_line} of ${note.file} aren't changed lines; a note sits on the change it explains.`);
    }
    if (!text(note.problem_label) || !text(note.text)) out.push(`Fix notes[${i}]: it needs a problem label and its text.`);
    else if (f.status === 'new' && /\n/.test(note.text.trim())) out.push(`Fix notes[${i}]: a note on a new file is one line.`);
    if (text(note.problem_label) && Array.isArray(f.problem_labels) && !f.problem_labels.includes(note.problem_label)) {
      out.push(`Fix notes[${i}]: ${note.problem_label} isn't one of ${note.file}'s problem labels.`);
    }
  });
  if (text(cr.superseded_by) && !/^[0-9a-f]{7,40}$/.test(cr.superseded_by)) out.push('Fix superseded_by: the newer commit hash.');
  return out;
}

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
 * Counts and names only, never field values. Null when there is nothing to show.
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
  const stopped = s && (count(s.already_changed) !== null || saved.length || next || byStep)
    ? { already_changed: count(s.already_changed), saved_on_pc: saved, next, by_step: byStep } : null;
  const skipped = (Array.isArray(outcome.skipped) ? outcome.skipped : [])
    .filter((k) => isPlain(k) && short(k.kind) && count(k.count) !== null)
    .map((k) => ({ kind: k.kind, count: k.count }));
  // s40 (O36): a logic run's batch job, how its class got its records, and a class it kept after a stop or failure.
  const j = isPlain(outcome.job) ? outcome.job : null;
  const job = j && ['batches_done', 'batches', 'errors'].every((k) => count(j[k]) !== null) && j.batches_done <= j.batches
    ? { batches_done: j.batches_done, batches: j.batches, errors: j.errors } : null;
  const input = ['ids', 'search'].includes(outcome.input) ? outcome.input : null;
  const classKept = classKeptProblem(outcome.class_kept) === null ? { name: outcome.class_kept.name, why: outcome.class_kept.why.trim() } : null;
  // s40b: the Id file's state on a logic write, and a removal page's remove {removed, test_count, id_file}.
  const idFile = ID_FILE_STATES.includes(outcome.id_file) ? outcome.id_file : null;
  const rm = isPlain(outcome.remove) ? outcome.remove : null;
  // s43b: and what find_kept_class found already gone (263), empty when the run didn't say.
  const remove = rm && removeResultProblem(rm) === null
    ? { removed: [...rm.removed], already_gone: [...(rm.already_gone ?? [])], test_count: rm.test_count, id_file: rm.id_file } : null;
  if (changed === null && !ordered.length && !stopped && !skipped.length && !job && !input && !classKept && !idFile && !remove) return null;
  return { changed, rows: ordered, stopped, skipped, job, input, class_kept: classKept, id_file: idFile, remove };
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
