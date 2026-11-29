// Handler tests for switchboard-runs.ts (sb3_pages-h6v B3).
//
// Run:
//   node --experimental-strip-types --test supabase/functions/_shared/tools/switchboard-runs.test.mjs

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { tmpdir } from "node:os";
import { cpSync, mkdtempSync } from "node:fs";

// As test-platform.mjs's loadTool, plus one thing: the copy lives in a temp folder, so its import of the shared
// runContract.js is pointed back at the real file (the one copy of the rules the pages use).
const SHARED = join(dirname(fileURLToPath(import.meta.url)), "..");
const CONTRACT = resolve(SHARED, "../../../src/switchboard/runs/runContract.js");
async function load() {
  const dir = mkdtempSync(join(tmpdir(), "mcp-runs-"));
  cpSync(SHARED, join(dir, "_shared"), { recursive: true, filter: (s) => !s.endsWith(".test.mjs") });
  const p = join(dir, "_shared", "platform.ts");
  const src = readFileSync(p, "utf-8").split("\n").filter((l) => !/^import .*"jsr:/.test(l)).join("\n");
  writeFileSync(p, src.replace("export function defineTool<", "function realDefineTool<") + "\nexport const defineTool = (o) => o;\n");
  const t = join(dir, "_shared", "tools", "switchboard-runs.ts");
  const tool = readFileSync(t, "utf-8");
  assert.ok(tool.includes('"../../../../src/switchboard/runs/runContract.js"'), "the tool imports the shared runContract.js");
  writeFileSync(t, tool.replace('"../../../../src/switchboard/runs/runContract.js"', JSON.stringify(pathToFileURL(CONTRACT).href)));
  return await import(pathToFileURL(t).href);
}
const m = await load();

const REQ_ID = "26f0cc8f-6ef0-4f14-81da-a915ad086e5b";
const PRE_ID = "11111111-2222-4333-8444-555555555555";
const REVIEW_ID = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";

/** rpc answers `reply`; a read of switchboard_run_requests answers `row` (the corrected request's page and base page). */
function fakeDb(reply = { data: { ok: true }, error: null }, row = { page: "dataop", base_page: "dataop" }) {
  const calls = [];
  return {
    calls,
    rpc(name, params) { calls.push([name, params]); return Promise.resolve(reply); },
    from(table) {
      const b = { select: () => b, eq: () => b, maybeSingle: () => { calls.push(["read", table]); return Promise.resolve({ data: row, error: null }); } };
      return b;
    },
  };
}
const rpcs = (db) => db.calls.filter((c) => c[0] !== "read");
const run = (tool, args, db = fakeDb()) => tool.handler(args, { db }).then((out) => ({ out, db }));
const refusal = async (tool, args, pattern) => {
  const db = fakeDb();
  await assert.rejects(tool.handler(args, { db }), pattern);
  return db;
};

const DATAOP = () => ({
  page: "dataop", project_code: "demo-x1y", headline: "UPDATES 45 GIFTS", client: "demo",
  orgs: [{ alias: "demo-prod", org_type: "production", role: "target" }, { alias: "demo-sb", org_type: "sandbox", role: "rehearsal" }],
  problem: { label: "P1", sentence: "45 gifts point at the wrong campaign." }, side_effects: "None.",
  operation: { kind: "update", object: "Gift__c", field: "Campaign__c", value: "Spring" },
  selected_by: { kind: "ids", text: "45 listed ids" }, counts: { expected: 45, total: 45 },
  // s28 (O17): an Id list's Ids are the query labelled "records".
  details: { queries: [{ label: "records", soql: "SELECT Id FROM Gift__c WHERE Id IN ('a0B000000000001AAA')" }] },
  undo: { level: "standard", mechanics: "Sets each campaign back." },
  steps: [{ code: "still_match_backup" }, { code: "login_can_write" }, { code: "automation_unchanged" }, { code: "type_count" },
    { code: "write" }, { code: "read_back" }, { code: "save_results" }],
});

const REVIEW = () => ({
  repo: "demo", commit: "abc1234", base_commit: "0000000",
  files: [{ path: "classes/A.cls", status: "modified", old_text: "a\nb\n", new_text: "a\nc\n", problem_labels: ["P1"] }],
  findings: { fixed_by_cli: [], for_you: [{ id: "F1", text: "Check this." }] },
  notes: [{ file: "classes/A.cls", start_line: 2, end_line: 2, problem_label: "P1", text: "Changed b to c." }],
});

// s40 (O31 to O40): a logic run's data operation, ids input, and the page that removes the class it kept.
const LOGIC_CLASS = { name: "GiftStageFixBatch", test_class: "GiftStageFixBatchTest", files: ["force-app/main/default/classes/GiftStageFixBatch.cls"],
  commit: "4f9c2ab71d03e5c8", input: "ids" };
const LOGIC_OP = { kind: "logic", object: "Gift__c", object_label: "Gift", fields: ["Stage__c"], class: LOGIC_CLASS };
const TEMP_CODE = { delete_after: true, from: "client", removal_test: "GiftTriggerHandlerTest" };
const LOGIC = () => ({
  ...DATAOP(), orgs: [DATAOP().orgs[0]], operation: LOGIC_OP,
  selected_by: { kind: "filter", text: "Pledged gifts paid before November." },
  details: { queries: [{ label: "records", soql: "SELECT Id FROM Gift__c WHERE Stage__c = 'Pledged'" }] },
  code_review: { review_id: REVIEW_ID, commit: LOGIC_CLASS.commit }, temp_code: TEMP_CODE,
  predicted: { test_records: [{ label: "TEST 1", before: { Stage__c: "Pledged" }, after: { Stage__c: "Received" } }], counts: { before: 45, goal: 45, knock_on: 0 } },
  undo: { level: "backup_only", cannot_undo: ["Rollups recalculate twice."] },
  steps: ["still_match_backup", "login_can_write", "automation_unchanged", "validate_class", "deploy_class", "confirm_reviewed_code", "type_count",
    "upload_ids", "write", "read_back", "remove_class", "delete_id_file", "save_results"].map((code) => ({ code })),
});
// s40b: data runs' shape for the removal page.
const { input: _input, ...REMOVED_CLASS } = LOGIC_CLASS;
const REMOVE_OP = { kind: "remove_class", object: "Gift__c", object_label: "Gift", class: REMOVED_CLASS };
const REMOVE = () => ({
  page: "remove_temp_code", project_code: "demo-x1y", headline: "REMOVES GiftStageFixBatch", client: "demo", orgs: [DATAOP().orgs[0]],
  problem: { label: "P4", sentence: "A stopped logic run left its class in production." }, side_effects: "None on records.",
  operation: REMOVE_OP, temp_code: { removal_test: TEMP_CODE.removal_test }, removal_of: { request_id: REQ_ID, run_tag: "demo-x1y-s5-cd34" },
  steps: ["find_kept_class", "validate_removal", "type_count", "remove_class", "delete_id_file", "confirm_gone", "save_results"].map((code) => ({ code })),
});

test("queue (s40): a logic data operation and a removal page reach the database unchanged", async () => {
  for (const r of [LOGIC(), REMOVE()]) {
    const { out, db } = await run(m.queueSwitchboardRunRequestTool, { request: r });
    assert.deepEqual(out, { ok: true });
    assert.equal(db.calls[0][0], "switchboard_queue_run_request");
    assert.deepEqual(db.calls[0][1].p_request.operation, r.page === "remove_temp_code" ? REMOVE_OP : LOGIC_OP);
  }
});

test("queue (s40): runContract refuses a logic run by Ids, a code review of another commit, and a removal page for an update, before the database", async () => {
  let db = await refusal(m.queueSwitchboardRunRequestTool, { request: { ...LOGIC(), selected_by: { kind: "ids", text: "x" } } },
    /a logic run selects by a filter only, never by ids/);
  assert.equal(db.calls.length, 0);
  db = await refusal(m.queueSwitchboardRunRequestTool, { request: { ...LOGIC(), code_review: { review_id: REVIEW_ID, commit: "8b1e07d4c2a95f36" } } },
    /Fix code_review\.commit: it is 8b1e07d, but operation\.class\.commit is 4f9c2ab/);
  assert.equal(db.calls.length, 0);
  db = await refusal(m.queueSwitchboardRunRequestTool, { request: { ...LOGIC(), page: "undo", undo_of: { run_tag: "x" } } }, /a logic run has no undo page/);
  assert.equal(db.calls.length, 0);
  db = await refusal(m.queueSwitchboardRunRequestTool, { request: { ...REMOVE(), operation: DATAOP().operation } },
    /only a logic run that left its code has one/);
  assert.equal(db.calls.length, 0);
  // s40b: a field edit's reason, and removal_of's id in capitals, are the page's rules, before the database.
  db = await refusal(m.queueSwitchboardRunRequestTool, { request: { ...REMOVE(), removal_of: { request_id: REQ_ID.toUpperCase(), run_tag: "x" } } }, /Add removal_of/);
  assert.equal(db.calls.length, 0);
  db = await refusal(m.queueSwitchboardRunRequestTool, { request: { ...LOGIC(), temp_code: { ...TEMP_CODE, removal_test: "GiftStageFixBatchTest" } } },
    /not the class's own test_class/);
  assert.equal(db.calls.length, 0);
});

test("tiers and declared tables", () => {
  assert.equal(m.queueSwitchboardRunRequestTool.tier, 2);
  assert.equal(m.correctSwitchboardRunRequestTool.tier, 2);
  assert.equal(m.issueSwitchboardRunLinkTool.tier, 2);
  assert.equal(m.recordSwitchboardCodeReviewTool.tier, 2);
  assert.ok(m.queueSwitchboardRunRequestTool.tables.writes.includes("switchboard_run_samples"));
});

test("queue: a good request reaches switchboard_queue_run_request unchanged, pre_check_request_id included", async () => {
  const r = { ...DATAOP(), pre_check_request_id: PRE_ID.toUpperCase() };
  const { out, db } = await run(m.queueSwitchboardRunRequestTool, { request: r });
  assert.deepEqual(out, { ok: true });
  assert.equal(db.calls.length, 1);
  assert.equal(db.calls[0][0], "switchboard_queue_run_request");
  assert.equal(db.calls[0][1].p_request.pre_check_request_id, PRE_ID);
  assert.ok(!("evidence" in db.calls[0][1].p_request) && !("sample" in db.calls[0][1].p_request));
});

test("queue: runContract's rules refuse first, naming each problem; the database is never called", async () => {
  const r = DATAOP();
  delete r.side_effects;
  r.problem = { label: "P1" };
  const db = await refusal(m.queueSwitchboardRunRequestTool, { request: r }, /refused before the database \(2 problems\): .*Add the problem.*Add side_effects/);
  assert.equal(db.calls.length, 0);
  const bad = { ...DATAOP(), steps: [{ code: "count_listed" }] };
  await refusal(m.queueSwitchboardRunRequestTool, { request: bad }, /count_listed doesn't belong on a dataop page/);
});

test("queue (s28): pretend and allows pass through to the database unchanged; undo_of.request_id is lower-cased", async () => {
  const allows = {
    mode: "frozen", kinds: [{ kind: "edited gift", limit: 1, reason: "r" }],
    integrations: { allowed: false, reason: "paused" }, failure_tolerance: { rows: 0, reason: "all or none" },
  };
  const r = { ...DATAOP(), simulation: true, pretend: { scenario: "count_ok" }, allows };
  const { db } = await run(m.queueSwitchboardRunRequestTool, { request: r });
  assert.deepEqual(db.calls[0][1].p_request.pretend, { scenario: "count_ok" });
  assert.deepEqual(db.calls[0][1].p_request.allows, allows);
  const undo = { ...DATAOP(), page: "undo", counts: { expected: 45, undo_up_to: 45 }, steps: [{ code: "skip_edited" }, { code: "write" }],
    undo_of: { run_tag: "demo-x1y-s1-ab12", request_id: PRE_ID.toUpperCase() } };
  const u = await run(m.queueSwitchboardRunRequestTool, { request: undo });
  assert.equal(u.db.calls[0][1].p_request.undo_of.request_id, PRE_ID);
});

test("queue (s28): runContract refuses a bad pretend, a bad allows, an Id list with no records query, and request_id off an undo", async () => {
  await refusal(m.queueSwitchboardRunRequestTool, { request: { ...DATAOP(), simulation: true, pretend: true } }, /Fix pretend: \{"scenario"/);
  await refusal(m.queueSwitchboardRunRequestTool, { request: { ...DATAOP(), pretend: { scenario: "ok" } } }, /Fix pretend: it needs simulation true/);
  await refusal(m.queueSwitchboardRunRequestTool, { request: { ...DATAOP(), allows: { mode: "still" } } }, /Fix allows.mode/);
  await refusal(m.queueSwitchboardRunRequestTool, { request: { ...DATAOP(), details: {} } }, /exactly one entry labelled "records"/);
  await refusal(m.queueSwitchboardRunRequestTool, { request: { ...DATAOP(), undo_of: { run_tag: "x", request_id: PRE_ID } } }, /only an undo names/);
});

// s30: a check page, and a filter data operation (16.2).
const CHECK = (interrupted = {}) => ({ ...DATAOP(), page: "check", orgs: [DATAOP().orgs[0]],
  interrupted: { run_tag: "demo-x1y-s5-cd34", at: "2026-11-23T10:00:00Z", where: "Write, after about 20 of 45.", ...interrupted },
  steps: [{ code: "job_state" }, { code: "compare_records" }, { code: "find_temp_code" }] });
const FILTER_SOQL = "SELECT Id FROM Gift__c WHERE CreatedDate < 2026-11-20T00:00:00Z AND Status__c = 'Open'";
const FILTER_OP = (over = {}) => ({ ...DATAOP(), selected_by: { kind: "filter", text: "Open gifts created before 20 November 2026." },
  details: { queries: [{ label: "records", soql: FILTER_SOQL }] }, ...over });

test("queue (s30, O23): interrupted.request_id is lower-cased on a check page; runContract refuses it malformed or off a check", async () => {
  const { db } = await run(m.queueSwitchboardRunRequestTool, { request: CHECK({ request_id: ` ${PRE_ID.toUpperCase()} ` }) });
  assert.equal(db.calls[0][1].p_request.interrupted.request_id, PRE_ID);
  const none = await run(m.queueSwitchboardRunRequestTool, { request: CHECK() });
  assert.ok(!("request_id" in none.db.calls[0][1].p_request.interrupted));
  const bad = await refusal(m.queueSwitchboardRunRequestTool, { request: CHECK({ request_id: "not-a-uuid" }) }, /Fix interrupted\.request_id: .*a lower-case uuid/);
  assert.equal(bad.calls.length, 0);
  await refusal(m.queueSwitchboardRunRequestTool, { request: { ...DATAOP(), interrupted: { run_tag: "x", request_id: PRE_ID } } }, /only a check names/);
});

// s36b (O24): the delete sandbox test data page, as runContract and 259 take it.
const DELETE_PAGE = (testDataOf = {}) => ({
  page: "delete_test_data", project_code: "cd_fixc-q8d", run_tag: "cd_fixc-q8d-s9-ab12", headline: "DELETE TEST DATA",
  problem: { label: "P1a", sentence: "The rehearsal kept its TEST records." }, side_effects: "None.",
  orgs: [{ alias: "test-sb", org_type: "sandbox", role: "target" }], operation: { kind: "delete", object: "Gift__c", object_label: "Gift" },
  counts: { expected: 7 }, test_data_of: { request_id: PRE_ID, run_tag: "cd_fixc-q8d-s3-ef56", ...testDataOf },
  steps: ["find_kept_test", "type_count", "delete_kept_test", "confirm_gone"].map((code) => ({ code })),
});

test("queue (s36b, O24): test_data_of.request_id is lower-cased before the page's rules and 259, which refuse capitals", async () => {
  const { db } = await run(m.queueSwitchboardRunRequestTool, { request: DELETE_PAGE({ request_id: ` ${PRE_ID.toUpperCase()} ` }) });
  assert.equal(db.calls[0][0], "switchboard_queue_run_request");
  assert.equal(db.calls[0][1].p_request.test_data_of.request_id, PRE_ID);
  // A delete page with a production org never reaches the database.
  const prod = await refusal(m.queueSwitchboardRunRequestTool,
    { request: { ...DELETE_PAGE(), orgs: [{ alias: "test-prod", org_type: "production", role: "target" }] } }, /a delete page runs on one sandbox only/);
  assert.equal(prod.calls.length, 0);
  // keep_test_records on a pre-check goes through (the tool lists switchboard_actions, which 259's queue reads).
  assert.ok(m.queueSwitchboardRunRequestTool.tables.reads.includes("switchboard_actions"));
});

test("correct (s36b): an echoed test_data_of.request_id in capitals is lower-cased before the database", async () => {
  const changed = { reason: "r", items: [{ what: "w", old: "o", new: "n" }] };
  const db = fakeDb({ data: { ok: true }, error: null }, { page: "delete_test_data", base_page: "delete_test_data" });
  await m.correctSwitchboardRunRequestTool.handler({ request_id: REQ_ID, edit_kind: "wording",
    request: DELETE_PAGE({ request_id: PRE_ID.toUpperCase() }), changed }, { db });
  assert.equal(rpcs(db)[0][1].p_request.test_data_of.request_id, PRE_ID);
});

// s37 (O29, O27): an insert whose rows come from a file of rows on the PC, with the file's SHA-256.
const SHA = "0123456789abcdef".repeat(4);
const BY_FILE = () => ({ ...DATAOP(), operation: { kind: "insert", object: "Gift__c", file: "gifts.csv", file_sha256: SHA, match_field: "Import_Ref__c" },
  selected_by: { kind: "file", text: "The 45 rows in gifts.csv." }, details: {} });

test("queue (s37, O29/O27): a file selection with its hash reaches the database unchanged, with no records query", async () => {
  const { db } = await run(m.queueSwitchboardRunRequestTool, { request: BY_FILE() });
  assert.equal(rpcs(db).length, 1);
  assert.deepEqual(rpcs(db)[0][1].p_request.selected_by, { kind: "file", text: "The 45 rows in gifts.csv." });
  assert.equal(rpcs(db)[0][1].p_request.operation.file_sha256, SHA);
});

test("queue (s37): a file on an update, and a hash in any other shape, are refused before the database, naming the fix", async () => {
  const onUpdate = { ...BY_FILE(), operation: DATAOP().operation };
  let db = await refusal(m.queueSwitchboardRunRequestTool, { request: onUpdate },
    /Fix selected_by\.kind: a file of rows selects only for an insert, upsert or multi; an update picks records that exist, so use ids or filter\./);
  assert.equal(db.calls.length, 0);
  const bad = BY_FILE();
  bad.operation.file_sha256 = SHA.toUpperCase();
  db = await refusal(m.queueSwitchboardRunRequestTool, { request: bad }, /Fix operation\.file_sha256: 64 lower-case hex characters/);
  assert.equal(db.calls.length, 0);
  const none = BY_FILE();
  delete none.operation.file_sha256;
  await refusal(m.queueSwitchboardRunRequestTool, { request: none }, /Add operation\.file_sha256: 64 lower-case hex characters/);
});

test("correct (s37): a file edit's new hash is checked by the page's rules before the database", async () => {
  const r = BY_FILE();
  r.operation.file_sha256 = "abc";
  const changed = { reason: "Diagnosis fixed two rows.", items: [{ what: "operation.file", old: "gifts.csv", new: "gifts-v2.csv" }] };
  const db = fakeDb();
  await assert.rejects(m.correctSwitchboardRunRequestTool.handler({ request_id: REQ_ID, edit_kind: "file", request: r, changed }, { db }),
    /Fix operation\.file_sha256/);
  assert.equal(rpcs(db).length, 0);
});

test("queue (s30, 16.2): a filter needs its records query (and sandbox records with sandbox_text), each WHERE clause ANDs only", async () => {
  const ok = await run(m.queueSwitchboardRunRequestTool, { request: FILTER_OP() });
  assert.equal(ok.db.calls[0][0], "switchboard_queue_run_request");
  const sb = FILTER_OP({ selected_by: { kind: "filter", text: "t", sandbox_text: "s" },
    details: { queries: [{ label: "records", soql: FILTER_SOQL }, { label: "sandbox records", soql: FILTER_SOQL }] } });
  assert.equal((await run(m.queueSwitchboardRunRequestTool, { request: sb })).db.calls.length, 1);
  await refusal(m.queueSwitchboardRunRequestTool, { request: FILTER_OP({ details: {} }) }, /exactly one entry labelled "records", the filter's query on production/);
  await refusal(m.queueSwitchboardRunRequestTool, { request: FILTER_OP({ selected_by: { kind: "filter", text: "t", sandbox_text: "s" } }) }, /labelled "sandbox records"/);
  await refusal(m.queueSwitchboardRunRequestTool, { request: FILTER_OP({ details: { queries: [{ label: "records", soql: "SELECT Id FROM Gift__c WHERE A__c = 1 OR B__c = 2" }] } }) }, /joined by AND .*; it has OR/);
  await refusal(m.queueSwitchboardRunRequestTool, { request: FILTER_OP({ details: { queries: [{ label: "records", soql: "SELECT Id FROM Gift__c WHERE CreatedDate = LAST_N_DAYS:30" }] } }) }, /no relative date such as LAST_N_DAYS:30/);
});

test("correct (s30): an echoed undo_of or interrupted request_id in capitals is lower-cased before the database", async () => {
  const changed = { reason: "r", items: [{ what: "w", old: "o", new: "n" }] };
  const db = fakeDb({ data: { ok: true }, error: null }, { page: "check", base_page: "check" });
  await m.correctSwitchboardRunRequestTool.handler({ request_id: REQ_ID, edit_kind: "wording",
    request: CHECK({ request_id: PRE_ID.toUpperCase() }), changed }, { db });
  assert.equal(rpcs(db)[0][1].p_request.interrupted.request_id, PRE_ID);
});

test("queue: the chat never supplies evidence or a sample; pre_check_request_id only on a data operation, a uuid", async () => {
  await refusal(m.queueSwitchboardRunRequestTool, { request: { ...DATAOP(), evidence: [] } }, /leave evidence out/);
  await refusal(m.queueSwitchboardRunRequestTool, { request: { ...DATAOP(), sample: {} } }, /leave the sample out/);
  await refusal(m.queueSwitchboardRunRequestTool, { request: { ...DATAOP(), page: "precheck", pre_check_request_id: PRE_ID } }, /only a data operation/);
  await refusal(m.queueSwitchboardRunRequestTool, { request: { ...DATAOP(), pre_check_request_id: "nope" } }, /pre_check_request_id` must be a UUID/);
  await refusal(m.queueSwitchboardRunRequestTool, { request: { ...DATAOP(), page: "correction" } }, /correct_switchboard_run_request/);
  await refusal(m.queueSwitchboardRunRequestTool, {}, /`request` must be the run request object/);
});

test("the database's refusal comes back word for word; an operational error is not called a refusal", async () => {
  const message = "switchboard_queue_run_request: the data operation differs from what its pre-check checked: the field. Queue it as the pre-check checked it, or run a new pre-check. No link was issued.";
  for (const code of ["23514", "55000", "P0002", "28000", "22023", "22P02"]) {
    const db = fakeDb({ data: null, error: { code, message } });
    await assert.rejects(m.queueSwitchboardRunRequestTool.handler({ request: DATAOP() }, { db }),
      (e) => e.message === `queue_switchboard_run_request: refused: ${message}`);
  }
  const db = fakeDb({ data: null, error: { code: "57014", message: "canceling statement due to statement timeout" } });
  await assert.rejects(m.queueSwitchboardRunRequestTool.handler({ request: DATAOP() }, { db }), (e) => !/refused/.test(e.message) && /57014/.test(e.message));
});

test("correct: the page's correction rules run first (steps within what the edit reruns), then the database", async () => {
  const changed = { reason: "Wrong value.", items: [{ what: "Value", old: "Spring", new: "Summer" }] };
  const r = { ...DATAOP(), operation: { ...DATAOP().operation, value: "Summer" },
    steps: [{ code: "create_test" }, { code: "rehearse_operation" }, { code: "rehearse_undo" }, { code: "delete_test" }] };
  const { db } = await run(m.correctSwitchboardRunRequestTool, { request_id: REQ_ID, edit_kind: "value", request: r, changed });
  assert.deepEqual(rpcs(db)[0], ["switchboard_correct_run_request", { p_request_id: REQ_ID, p_edit_kind: "value", p_request: r, p_changed: changed }]);
  const wrong = { ...r, steps: [{ code: "count_listed" }] };
  const none = await refusal(m.correctSwitchboardRunRequestTool, { request_id: REQ_ID, edit_kind: "value", request: wrong, changed },
    /a value edit doesn't run count_listed again/);
  assert.equal(rpcs(none).length, 0);
  // A wording edit keeps the request's own page and steps.
  const w = await run(m.correctSwitchboardRunRequestTool, { request_id: REQ_ID, edit_kind: "wording", request: { ...DATAOP(), headline: "NEW WORDS" }, changed });
  assert.equal(rpcs(w.db).length, 1);
});

test("correct: the base page's own rules apply: a wording edit while on the correction page; an undo's counts", async () => {
  const changed = { reason: "Clearer words.", items: [{ what: "Headline", old: "a", new: "b" }] };
  // The request is on its correction page (reruns waiting); Claude echoes page: correction.
  const onCorrection = fakeDb(undefined, { page: "correction", base_page: "dataop" });
  await m.correctSwitchboardRunRequestTool.handler({ request_id: REQ_ID, edit_kind: "wording",
    request: { ...DATAOP(), page: "correction", headline: "NEW WORDS" }, changed }, { db: onCorrection });
  assert.equal(rpcs(onCorrection).length, 1);
  // An undo of an upsert: its counts are the undo's (up to N), never the upsert's update + create sum.
  const undo = { ...DATAOP(), page: "undo", operation: { kind: "upsert", object: "Gift__c", external_id: "Ext__c" },
    undo_of: { run_tag: "demo-x1y-s5-ab12" }, counts: { expected: 45, undo_up_to: 45, update: 30, create: 15 },
    steps: [{ code: "create_test" }, { code: "rehearse_operation" }, { code: "rehearse_undo" }, { code: "delete_test" }] };
  const asUndo = fakeDb(undefined, { page: "undo", base_page: "undo" });
  await m.correctSwitchboardRunRequestTool.handler({ request_id: REQ_ID, edit_kind: "value", request: undo, changed }, { db: asUndo });
  assert.equal(rpcs(asUndo).length, 1);
  // ...and a data operation's own rules still hold under a correction: an upsert's counts must add up.
  const badUpsert = { ...undo, page: "dataop", counts: { total: 45, update: 10, create: 10 } };
  await assert.rejects(m.correctSwitchboardRunRequestTool.handler({ request_id: REQ_ID, edit_kind: "value", request: badUpsert, changed },
    { db: fakeDb() }), /upsert's update and create must add up/);
  // pre_check_request_id echoed in capitals is normalised, as the queue stores it.
  const pre = fakeDb();
  await m.correctSwitchboardRunRequestTool.handler({ request_id: REQ_ID, edit_kind: "wording",
    request: { ...DATAOP(), pre_check_request_id: PRE_ID.toUpperCase() }, changed }, { db: pre });
  assert.equal(rpcs(pre)[0][1].p_request.pre_check_request_id, PRE_ID);
});

test("correct: object and operation need a new request; unknown kinds, a missing reason and evidence are refused", async () => {
  const changed = { reason: "r", items: [{ what: "w", old: "a", new: "b" }] };
  await refusal(m.correctSwitchboardRunRequestTool, { request_id: REQ_ID, edit_kind: "object", request: DATAOP(), changed }, /needs a new request through diagnosis/);
  await refusal(m.correctSwitchboardRunRequestTool, { request_id: REQ_ID, edit_kind: "colour", request: DATAOP(), changed }, /edit_kind` must be one of/);
  await refusal(m.correctSwitchboardRunRequestTool, { request_id: REQ_ID, edit_kind: "wording", request: DATAOP(), changed: { items: changed.items } }, /Add changed.reason/);
  await refusal(m.correctSwitchboardRunRequestTool, { request_id: REQ_ID, edit_kind: "wording", request: { ...DATAOP(), evidence: [] }, changed }, /no evidence or sample/);
  await refusal(m.correctSwitchboardRunRequestTool, { request_id: "x", edit_kind: "wording", request: DATAOP(), changed }, /request_id` must be a UUID/);
});

test("issue: the link comes back whole; a review link names its review", async () => {
  const link = { link_id: REQ_ID, url: "https://alfred.example/run/" + "a".repeat(64), headline: "H", version: 1 };
  const { out, db } = await run(m.issueSwitchboardRunLinkTool, { request_id: REQ_ID }, fakeDb({ data: link, error: null }));
  assert.deepEqual(out, link);
  assert.deepEqual(db.calls[0], ["switchboard_issue_run_link", { p_request_id: REQ_ID, p_review_id: null }]);
  const r = await run(m.issueSwitchboardRunLinkTool, { request_id: REQ_ID, review_id: REVIEW_ID });
  assert.equal(r.db.calls[0][1].p_review_id, REVIEW_ID);
  await refusal(m.issueSwitchboardRunLinkTool, { request_id: REQ_ID, review_id: "x" }, /review_id` must be a UUID/);
});

test("record review: codeReviewProblems first (a note off the changed lines), then the database; Alex's side refused", async () => {
  const { db } = await run(m.recordSwitchboardCodeReviewTool, { request_id: REQ_ID, review: REVIEW() });
  assert.equal(db.calls[0][0], "switchboard_record_code_review");
  const off = REVIEW();
  off.notes[0] = { ...off.notes[0], start_line: 1, end_line: 1 };
  const none = await refusal(m.recordSwitchboardCodeReviewTool, { request_id: REQ_ID, review: off }, /aren't changed lines/);
  assert.equal(none.calls.length, 0);
  await refusal(m.recordSwitchboardCodeReviewTool, { request_id: REQ_ID, review: { ...REVIEW(), commit: "xyz" } }, /Add commit/);
  await refusal(m.recordSwitchboardCodeReviewTool, { request_id: REQ_ID, review: { ...REVIEW(), status: "reviewed" } }, /only Alex's answer/);
});
